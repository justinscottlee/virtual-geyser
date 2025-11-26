/**
 * Parsed instruction:
 * {
 *   instruction: string,        // e.g. "addi"
 *   rd: string | null,          // "x1" or null
 *   rs1: string | null,         // "x2" or null
 *   rs2: string | null,         // "x3" or null
 *   immediate: number | null,   // PC-relative offset, imm, etc.
 *   raw: string,                // original (comment-stripped) line
 *   line: number,               // 1-based line number
 *   labels: string[],           // labels defined on this line
 *   targetLabel: string | null, // for branches/jumps that reference a label
 *   resolvedTargetIndex: number | null // instruction index of target if resolved
 * }
 */

const R_TYPE = new Set([
  "add", "sub", "and", "or", "xor",
  "sll", "srl", "sra",
  "slt", "sltu",
  "mul", "mulh", "mulhsu", "mulhu"
]);

const I_TYPE = new Set([
  "addi", "andi", "ori", "xori",
  "slti", "sltiu",
  "slli", "srli", "srai"
]);

const LOAD = new Set([
  "lb", "lh", "lw", "lbu", "lhu"
]);

const STORE = new Set([
  "sb", "sh", "sw"
]);

const BRANCH = new Set([
  "beq", "bne", "blt", "bge", "bltu", "bgeu"
]);

const JUMP = new Set([
  "jal", "jalr"
]);

function stripComment(line) {
  // Support both "#" and "//" comments
  const hashIdx = line.indexOf("#");
  const slashIdx = line.indexOf("//");

  let cutIdx = -1;
  if (hashIdx !== -1 && slashIdx !== -1) {
    cutIdx = Math.min(hashIdx, slashIdx);
  } else if (hashIdx !== -1) {
    cutIdx = hashIdx;
  } else if (slashIdx !== -1) {
    cutIdx = slashIdx;
  }

  if (cutIdx !== -1) {
    return line.slice(0, cutIdx);
  }
  return line;
}

function parseRegister(token) {
  if (!token) return null;
  const t = token.trim().toLowerCase();
  if (/^x([0-9]|[12][0-9]|3[01])$/.test(t)) {
    return t;
  }
  return null;
}

function parseImmediate(token) {
  if (!token) return null;
  const t = token.trim();
  const value = Number.parseInt(t, 0);
  if (Number.isNaN(value)) return null;
  return value | 0;
}

function parseLoadStoreOperands(mnemonic, operandTokens) {
  if (operandTokens.length !== 2) {
    return { rd: null, rs1: null, rs2: null, immediate: null, targetLabel: null };
  }

  const opA = operandTokens[0].trim();
  const opB = operandTokens[1].trim();

  const m = /^(-?\d+)\(([^)]+)\)$/.exec(opB);
  if (!m) {
    return { rd: null, rs1: null, rs2: null, immediate: null, targetLabel: null };
  }

  const offsetStr = m[1];
  const baseRegStr = m[2];

  const offset = parseImmediate(offsetStr);
  const baseReg = parseRegister(baseRegStr);

  if (LOAD.has(mnemonic)) {
    return {
      rd: parseRegister(opA),
      rs1: baseReg,
      rs2: null,
      immediate: offset,
      targetLabel: null
    };
  }

  if (STORE.has(mnemonic)) {
    return {
      rd: null,
      rs1: baseReg,
      rs2: parseRegister(opA),
      immediate: offset,
      targetLabel: null
    };
  }

  return { rd: null, rs1: null, rs2: null, immediate: null, targetLabel: null };
}

function parseRTypeOperands(operandTokens) {
  const [rdTok, rs1Tok, rs2Tok] = operandTokens;
  return {
    rd: parseRegister(rdTok),
    rs1: parseRegister(rs1Tok),
    rs2: parseRegister(rs2Tok),
    immediate: null,
    targetLabel: null
  };
}

function parseITypeOperands(operandTokens) {
  const [rdTok, rs1Tok, immTok] = operandTokens;
  return {
    rd: parseRegister(rdTok),
    rs1: parseRegister(rs1Tok),
    rs2: null,
    immediate: parseImmediate(immTok),
    targetLabel: null
  };
}

function parseBranchOperands(mnemonic, operandTokens) {
  if (operandTokens.length !== 3) {
    return { rd: null, rs1: null, rs2: null, immediate: null, targetLabel: null };
  }

  const [rs1Tok, rs2Tok, offOrLabelTok] = operandTokens;
  const rs1 = parseRegister(rs1Tok);
  const rs2 = parseRegister(rs2Tok);

  const imm = parseImmediate(offOrLabelTok);
  if (imm !== null) {
    return {
      rd: null,
      rs1,
      rs2,
      immediate: imm,
      targetLabel: null
    };
  }

  return {
    rd: null,
    rs1,
    rs2,
    immediate: null,
    targetLabel: offOrLabelTok.trim()
  };
}

function parseJumpOperands(mnemonic, operandTokens) {
  let rd = "x1";
  let offOrLabelTok = null;

  if (operandTokens.length === 1) {
    offOrLabelTok = operandTokens[0];
  } else if (operandTokens.length === 2) {
    rd = parseRegister(operandTokens[0]) || rd;
    offOrLabelTok = operandTokens[1];
  } else {
    return { rd: null, rs1: null, rs2: null, immediate: null, targetLabel: null };
  }

  const imm = parseImmediate(offOrLabelTok);
  if (imm !== null) {
    return {
      rd,
      rs1: null,
      rs2: null,
      immediate: imm,
      targetLabel: null
    };
  }

  return {
    rd,
    rs1: null,
    rs2: null,
    immediate: null,
    targetLabel: offOrLabelTok.trim()
  };
}

function parseGenericOperands(operandTokens) {
  const [a, b, c] = operandTokens;
  let rd = null, rs1 = null, rs2 = null, immediate = null;

  if (a) rd = parseRegister(a);
  if (b) {
    const asReg = parseRegister(b);
    if (asReg !== null) rs1 = asReg;
    else immediate = parseImmediate(b);
  }
  if (c) {
    const asReg = parseRegister(c);
    if (asReg !== null) rs2 = asReg;
    else if (immediate === null) immediate = parseImmediate(c);
  }

  return { rd, rs1, rs2, immediate, targetLabel: null };
}

export function assembleToInstructions(text) {
  const lines = text.split(/\r?\n/);

  const instructions = [];
  const errors = [];
  const labelToIndex = Object.create(null);

  let instrIndex = 0;

  for (let i = 0; i < lines.length; i++) {
    const lineNumber = i + 1;
    const rawLine = lines[i];

    let stripped = stripComment(rawLine).trim();
    if (!stripped) continue;

    const labelsHere = [];

    while (true) {
      const labelMatch = /^([A-Za-z_][A-Za-z0-9_]*)\s*:(.*)$/.exec(stripped);
      if (!labelMatch) break;

      const label = labelMatch[1];
      stripped = labelMatch[2].trim();

      if (labelToIndex[label] !== undefined) {
        errors.push({
          line: lineNumber,
          raw: rawLine,
          error: `Duplicate label '${label}'`
        });
      } else {
        labelToIndex[label] = instrIndex;
      }
      labelsHere.push(label);
      if (!stripped) break;
    }

    if (!stripped) {
      continue;
    }

    const firstSpaceIdx = stripped.search(/\s/);
    let mnemonic, operandPart;
    if (firstSpaceIdx === -1) {
      mnemonic = stripped;
      operandPart = "";
    } else {
      mnemonic = stripped.slice(0, firstSpaceIdx);
      operandPart = stripped.slice(firstSpaceIdx + 1);
    }

    mnemonic = mnemonic.toLowerCase();

    const operandTokens = operandPart
      .replace(/,/g, " ")
      .split(/\s+/)
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    let rd = null, rs1 = null, rs2 = null, immediate = null, targetLabel = null;

    try {
      if (R_TYPE.has(mnemonic) && operandTokens.length === 3) {
        ({ rd, rs1, rs2, immediate, targetLabel } =
          parseRTypeOperands(operandTokens));
      } else if (I_TYPE.has(mnemonic) && operandTokens.length === 3) {
        ({ rd, rs1, rs2, immediate, targetLabel } =
          parseITypeOperands(operandTokens));
      } else if (LOAD.has(mnemonic) || STORE.has(mnemonic)) {
        ({ rd, rs1, rs2, immediate, targetLabel } =
          parseLoadStoreOperands(mnemonic, operandTokens));
      } else if (BRANCH.has(mnemonic)) {
        ({ rd, rs1, rs2, immediate, targetLabel } =
          parseBranchOperands(mnemonic, operandTokens));
      } else if (JUMP.has(mnemonic)) {
        ({ rd, rs1, rs2, immediate, targetLabel } =
          parseJumpOperands(mnemonic, operandTokens));
      } else {
        ({ rd, rs1, rs2, immediate, targetLabel } =
          parseGenericOperands(operandTokens));
      }
    } catch (e) {
      errors.push({
        line: lineNumber,
        raw: rawLine,
        error: String(e)
      });
      continue;
    }

    instructions.push({
      instruction: mnemonic,
      rd,
      rs1,
      rs2,
      immediate,
      raw: stripped,
      line: lineNumber,
      labels: labelsHere,
      targetLabel,
      resolvedTargetIndex: null
    });

    instrIndex++;
  }

  for (let i = 0; i < instructions.length; i++) {
    const instr = instructions[i];
    if (!instr.targetLabel) continue;

    const targetIdx = labelToIndex[instr.targetLabel];
    if (targetIdx === undefined) {
      errors.push({
        line: instr.line,
        raw: instr.raw,
        error: `Unknown label '${instr.targetLabel}'`
      });
      continue;
    }
    
    const nextInstrPC = (i + 1) * 4;
    const targetInstrPC = targetIdx * 4;
    const immBytes = (targetInstrPC - nextInstrPC) | 0;

    instr.immediate = immBytes;
    instr.resolvedTargetIndex = targetIdx;
  }

  return { instructions, errors, labelToIndex };
}
