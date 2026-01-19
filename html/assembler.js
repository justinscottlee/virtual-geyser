class Instruction {
  constructor() {
    this.instruction = null;
    this.rd = null;
    this.rs1 = null;
    this.rs2 = null;
    this.immediate = null;
    this.rs3 = null;
    this.rm = null;
    this.metadata = {
      line: null,
      lineNumber: null,
      labels: null,
      targetLabel: null,
      targetIndex: null
    }
  }
}

// A mnemonic group is a group of instruction mnemonics that share a similar structure for operand parsing.
const MNEMONIC_GROUP = {
  UPPER_IMMEDIATE: new Set([
    "lui", "auipc"
  ]),

  JAL: new Set([
    "jal"
  ]),

  JALR: new Set([
    "jalr"
  ]),

  BRANCH: new Set([
    "beq", "bne", "blt", "bge", "bltu", "bgeu"
  ]),

  LOAD: new Set([
    "lb", "lh", "lw", "lbu", "lhu"
  ]),

  STORE: new Set([
    "sb", "sh", "sw"
  ]),

  ALU_IMM: new Set([
    "addi", "slti", "sltiu", "xori", "ori", "andi", "slli", "srli", "srai"
  ]),

  ALU_REG: new Set([
    "add", "sub", "sll", "slt", "sltu", "xor", "srl", "sra", "or", "and"
  ]),

  IGNORED: new Set([
    "fence", "fence.tso", "ecall", "ebreak"
  ]),

  RV32M: new Set([
    "mul", "mulh", "mulhsu", "mulhu", "div", "divu", "rem", "remu"
  ]),

  LOAD_RESERVED: new Set([
    "lr.w"
  ]),

  STORE_CONDITIONAL: new Set([
    "sc.w"
  ]),

  AMO: new Set([
    "amoswap.w", "amoadd.w", "amoxor.w", "amoand.w", "amoor.w",
    "amomin.w", "amomax.w", "amominu.w", "amomaxu.w"
  ]),

  FLOAT_LOAD: new Set([
    "flw"
  ]),

  FLOAT_STORE: new Set([
    "fsw"
  ]),

  FLOAT_MAC: new Set([
    "fmadd.s", "fmsub.s", "fnmsub.s", "fnmadd.s"
  ]),

  FLOAT_FPU: new Set([
    "fadd.s", "fsub.s", "fmul.s", "fdiv.s"
  ]),

  FLOAT_SQRT: new Set([
    "fsqrt.s"
  ]),

  FLOAT_SGN: new Set([
    "fsgnj.s", "fsgnjn.s", "fsgnjx.s"
  ]),

  FLOAT_MINMAX: new Set([
    "fmin.s", "fmax.s"
  ]),

  FLOAT_CONVERT: new Set([
    "fcvt.w.s", "fcvt.wu.s", "fcvt.s.w", "fcvt.s.wu"
  ]),

  FLOAT_MV: new Set([
    "fmv.x.w", "fmv.w.x"
  ]),

  FLOAT_COMPARE: new Set([
    "feq.s", "flt.s", "fle.s"
  ]),

  FLOAT_CLASS: new Set([
    "fclass.s"
  ]),
};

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

const REG_ABI_MAP = {
  zero: "x0",
  ra: "x1",
  sp: "x2",
  gp: "x3",
  tp: "x4",
  t0: "x5",
  t1: "x6",
  t2: "x7",

  s0: "x8", fp: "x8",
  s1: "x9",

  a0: "x10",
  a1: "x11",
  a2: "x12",
  a3: "x13",
  a4: "x14",
  a5: "x15",
  a6: "x16",
  a7: "x17",

  s2: "x18",
  s3: "x19",
  s4: "x20",
  s5: "x21",
  s6: "x22",
  s7: "x23",
  s8: "x24",
  s9: "x25",
  s10: "x26",
  s11: "x27",

  t3: "x28",
  t4: "x29",
  t5: "x30",
  t6: "x31"
};

function parseRegister(token) {
  if (!token) return null;
  const t = token.trim().toLowerCase();
  if (/^x([0-9]|[12][0-9]|3[01])$/.test(t)) {
    return t;
  }
  const mapped = REG_ABI_MAP[token];
  if (mapped) {
    return mapped;
  }
  return null;
}

function parseImmediate(token) {
  if (!token) return null;
  const t = token.trim();
  try {
    return BigInt(t);
  } catch {
    return null;
  }
}

function parseOffsetRegister(token) {
  if (!token) return null;
  const match = /^(.+)\((.+)\)$/.exec(token);
  if (!match) {
    throw new Error(`Invalid memory operand '${token}' (expected imm(rs))`);
  }
  const immToken = match[1].trim();
  const rsToken = match[2].trim();
  const rs = parseRegister(rsToken);
  const imm = parseImmediate(immToken);
  return { rs, imm };
}

function parseRoundingMode(token) {
  if (!token) return null;
  const rm = token.trim().toLowerCase();
  switch(rm) {
    case "rne": {
      return rm;
    }
    case "rtz": {
      return rm;
    }
    case "rdn": {
      return rm;
    }
    case "rup": {
      return rm;
    }
    case "rmm": {
      return rm;
    }
    case "dyn": {
      return rm;
    }
  }
  throw new Error(`Unrecognized rounding mode ${token}`);
}

export function assembleToInstructions(text) {
  const lines = text.split(/\r?\n/); // split lines of code into array

  const instructions = [];
  const errors = [];
  const labelToIndex = Object.create(null); // dictionary to translate label to instruction index

  let instructionIndex = 0; // instruction index in-memory (ignoring comments/labels)

  for (let i = 0; i < lines.length; i++) { // iterate over lines of code
    const lineNumber = i + 1; // line number is 1-indexed
    let line = stripComment(lines[i]).trim(); // remove comment from line
    if (!line) continue; // if line was only a comment, continue

    const labels = []; // list of labels for this instruction

    // extract labels for this instruction
    while (true) {
      const labelMatch = /^([A-Za-z_][A-Za-z0-9_]*)\s*:(.*)$/.exec(line); // matches "label1: addi x1 x0 10" to ["label1: addix1 x0 10", "label1", "addi x1 x0 10"]
      if (!labelMatch) break; // if not a label (should be an instruction), break out of trying to find labels

      const labelName = labelMatch[1];
      line = labelMatch[2].trim(); // update line to exclude found label (allows recursion)

      if (labelToIndex[labelName] !== undefined) { // create an error if a label with this name already exists
        errors.push({
          lineNumber: lineNumber,
          line: lines[i],
          error: `Duplicate label '${labelName}'`
        });
      } else {
        labelToIndex[labelName] = instructionIndex;
      }
      labels.push(labelName);
      if (!line) break; // if line is empty, there is no more to recurse over
    }

    if (!line) { // if line is empty, the line only had label(s)
      continue; 
    }

    // split the instruction mnemonic from the operands
    const firstSpaceIdx = line.search(/\s/);
    let mnemonic, operands;
    if (firstSpaceIdx === -1) {
      mnemonic = line;
      operands = "";
    } else {
      mnemonic = line.slice(0, firstSpaceIdx);
      operands = line.slice(firstSpaceIdx + 1);
    }

    const instruction = new Instruction();

    mnemonic = mnemonic.toLowerCase();
    instruction.instruction = mnemonic;
    instruction.metadata.lineNumber = lineNumber;

    // split the operands into an array of tokens
    const operandTokens = operands
      .replace(/,/g, " ")
      .split(/\s+/)
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    try {
      let validInstruction = false;
      for (let mnemonic_group in MNEMONIC_GROUP) { // MNEMONIC_GROUP has groups of mnemonics that share a pattern for operands
        if (MNEMONIC_GROUP[mnemonic_group].has(mnemonic)) { // if this mnemonic group has this instruction's mnemonic, we have a match
          validInstruction = true;
          switch(mnemonic_group) { // parse operands depending on mnemonic
            case "UPPER_IMMEDIATE": {
              if (operandTokens.length !== 2) {
                throw new Error("Wrong number of operands.");
              }
              instruction.rd = parseRegister(operandTokens[0]);
              instruction.immediate = parseImmediate(operandTokens[1]);
              break;
            }
            case "JAL": {
              if (operandTokens.length !== 2) {
                throw new Error("Wrong number of operands.");
              }
              instruction.rd = parseRegister(operandTokens[0]);
              if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(operandTokens[1])) {
                instruction.metadata.targetLabel = operandTokens[1];
              } else {
                instruction.immediate = parseImmediate(operandTokens[1]);
              }
              break;
            }
            case "JALR": {
              if (operandTokens.length !== 2) {
                throw new Error("Wrong number of operands.");
              }
              instruction.rd = parseRegister(operandTokens[0]);
              const { rs, imm } = parseOffsetRegister(operandTokens[1]);
              instruction.rs1 = rs;
              instruction.immediate = imm;
              break;
            }
            case "BRANCH": {
              if (operandTokens.length !== 3) {
                throw new Error("Wrong number of operands.");
              }
              instruction.rs1 = parseRegister(operandTokens[0]);
              instruction.rs2 = parseRegister(operandTokens[1]);
              if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(operandTokens[2])) {
                instruction.metadata.targetLabel = operandTokens[2];
              } else {
                instruction.immediate = parseImmediate(operandTokens[2]);
              }
              break;
            }
            case "LOAD": {
              if (operandTokens.length !== 2) {
                throw new Error("Wrong number of operands.");
              }
              instruction.rd = parseRegister(operandTokens[0]);
              const { rs, imm } = parseOffsetRegister(operandTokens[1]);
              instruction.rs1 = rs;
              instruction.immediate = imm;
              break;
            }
            case "STORE": {
              if (operandTokens.length !== 2) {
                throw new Error("Wrong number of operands.");
              }
              instruction.rs2 = parseRegister(operandTokens[0]);
              const { rs, imm } = parseOffsetRegister(operandTokens[1]);
              instruction.rs1 = rs;
              instruction.immediate = imm;
              break;
            }
            case "ALU_IMM": {
              if (operandTokens.length !== 3) {
                throw new Error("Wrong number of operands.");
              }
              instruction.rd = parseRegister(operandTokens[0]);
              instruction.rs1 = parseRegister(operandTokens[1]);
              instruction.immediate = parseImmediate(operandTokens[2]);
              break;
            }
            case "ALU_REG": {
              if (operandTokens.length !== 3) {
                throw new Error("Wrong number of operands.");
              }
              instruction.rd = parseRegister(operandTokens[0]);
              instruction.rs1 = parseRegister(operandTokens[1]);
              instruction.rs2 = parseRegister(operandTokens[2]);
              break;
            }
            case "IGNORED": {
              instruction.instruction = "addi";
              instruction.rd = parseRegister("x0");
              instruction.rs1 = parseRegister("x0");
              instruction.immediate = parseImmediate("0");
              break;
            }
            case "RV32M": {
              if (operandTokens.length !== 3) {
                throw new Error("Wrong number of operands.");
              }
              instruction.rd = parseRegister(operandTokens[0]);
              instruction.rs1 = parseRegister(operandTokens[1]);
              instruction.rs2 = parseRegister(operandTokens[2]);
              break;
            }
            case "LOAD_RESERVED": {
              if (operandTokens.length !== 2) {
                throw new Error("Wrong number of operands.");
              }
              instruction.rd = parseRegister(operandTokens[0]);
              const { rs, imm } = parseOffsetRegister(operandTokens[1]);
              instruction.rs1 = rs;
              instruction.immediate = imm;
              break;
            }
            case "STORE_CONDITIONAL": {
              if (operandTokens.length !== 3) {
                throw new Error("Wrong number of operands.");
              }
              instruction.rd = parseRegister(operandTokens[0]);
              instruction.rs2 = parseRegister(operandTokens[1]);
              const { rs, imm } = parseOffsetRegister(operandTokens[2]);
              instruction.rs1 = rs;
              instruction.immediate = imm;
              break;
            }
            case "AMO": {
              if (operandTokens.length !== 3) {
                throw new Error("Wrong number of operands.");
              }
              instruction.rd = parseRegister(operandTokens[0]);
              instruction.rs2 = parseRegister(operandTokens[1]);
              const { rs, imm } = parseOffsetRegister(operandTokens[2]);
              instruction.rs1 = rs;
              break;
            }
            case "FLOAT_LOAD": {
              if (operandTokens.length !== 2) {
                throw new Error("Wrong number of operands.");
              }
              instruction.rd = parseRegister(operandTokens[0]);
              const { rs, imm } = parseOffsetRegister(operandTokens[1]);
              instruction.rs1 = rs;
              instruction.immediate = imm;
              break;
            }
            case "FLOAT_STORE": {
              if (operandTokens.length !== 2) {
                throw new Error("Wrong number of operands.");
              }
              instruction.rs2 = parseRegister(operandTokens[0]);
              const { rs, imm } = parseOffsetRegister(operandTokens[1]);
              instruction.rs1 = rs;
              instruction.immediate = imm;
              break;
            }
            case "FLOAT_MAC": {
              if (operandTokens.length === 4) {
                instruction.rm = "dyn";
                instruction.rd = parseRegister(operandTokens[0]);
                instruction.rs1 = parseRegister(operandTokens[1]);
                instruction.rs2 = parseRegister(operandTokens[2]);
                instruction.rs3 = parseRegister(operandTokens[3]);
              } else if (operandTokens.length === 5) {
                instruction.rd = parseRegister(operandTokens[0]);
                instruction.rs1 = parseRegister(operandTokens[1]);
                instruction.rs2 = parseRegister(operandTokens[2]);
                instruction.rs3 = parseRegister(operandTokens[3]);
                instruction.rm = parseRoundingMode(operandTokens[4]);
              } else {
                throw new Error("Wrong number of operands.");
              }
              break;
            }
            case "FLOAT_FPU": {
              if (operandTokens.length === 3) {
                instruction.rm = "dyn";
                instruction.rd = parseRegister(operandTokens[0]);
                instruction.rs1 = parseRegister(operandTokens[1]);
                instruction.rs2 = parseRegister(operandTokens[2]);
              } else if (operandTokens.length === 4) {
                instruction.rd = parseRegister(operandTokens[0]);
                instruction.rs1 = parseRegister(operandTokens[1]);
                instruction.rs2 = parseRegister(operandTokens[2]);
                instruction.rm = parseRoundingMode(operandTokens[3]);
              } else {
                throw new Error("Wrong number of operands.");
              }
              break;
            }
            case "FLOAT_SQRT": {
              if (operandTokens.length === 2) {
                instruction.rm = "dyn";
                instruction.rd = parseRegister(operandTokens[0]);
                instruction.rs1 = parseRegister(operandTokens[1]);
              } else if (operandTokens.length === 3) {
                instruction.rd = parseRegister(operandTokens[0]);
                instruction.rs1 = parseRegister(operandTokens[1]);
                instruction.rm = parseRoundingMode(operandTokens[2]);
              } else {
                throw new Error("Wrong number of operands.");
              }
              break;
            }
            case "FLOAT_SGN": {
              if (operandTokens.length !== 3) {
                throw new Error("Wrong number of operands.");
              }
              instruction.rd = parseRegister(operandTokens[0]);
              instruction.rs1 = parseRegister(operandTokens[1]);
              instruction.rs2 = parseRegister(operandTokens[2]);
              break;
            }
            case "FLOAT_MINMAX": {
              if (operandTokens.length !== 3) {
                throw new Error("Wrong number of operands.");
              }
              instruction.rd = parseRegister(operandTokens[0]);
              instruction.rs1 = parseRegister(operandTokens[1]);
              instruction.rs2 = parseRegister(operandTokens[2]);
              break;
            }
            case "FLOAT_CONVERT": {
              if (operandTokens.length === 2) {
                instruction.rm = "dyn";
                instruction.rd = parseRegister(operandTokens[0]);
                instruction.rs1 = parseRegister(operandTokens[1]);
              } else if (operandTokens.length === 3) {
                instruction.rd = parseRegister(operandTokens[0]);
                instruction.rs1 = parseRegister(operandTokens[1]);
                instruction.rm = parseRoundingMode(operandTokens[2]);
              } else {
                throw new Error("Wrong number of operands.");
              }
              break;
            }
            case "FLOAT_MV": {
              if (operandTokens.length !== 2) {
                throw new Error("Wrong number of operands.");
              }
              instruction.rd = parseRegister(operandTokens[0]);
              instruction.rs1 = parseRegister(operandTokens[1]);
              break;
            }
            case "FLOAT_COMPARE": {
              if (operandTokens.length !== 3) {
                throw new Error("Wrong number of operands.");
              }
              instruction.rd = parseRegister(operandTokens[0]);
              instruction.rs1 = parseRegister(operandTokens[1]);
              instruction.rs2 = parseRegister(operandTokens[2]);
              break;
            }
            case "FLOAT_CLASS": {
              if (operandTokens.length !== 2) {
                throw new Error("Wrong number of operands.");
              }
              instruction.rd = parseRegister(operandTokens[0]);
              instruction.rs1 = parseRegister(operandTokens[1]);
              break;
            }
          }
        }
      }
      if (validInstruction == false) {
        throw new Error("Unknown instruction.");
      }
    } catch (e) {
      errors.push({
        lineNumber: lineNumber,
        line: lines[i],
        error: String(e)
      })
      continue;
    }

    instructions.push(
      instruction
    );

    instructionIndex++;
  }

  // after all lines are parsed, go back and resolve target index for any labels
  for (let i = 0; i < instructions.length; i++) {
    const instr = instructions[i];
    if (!instr.metadata.targetLabel) continue; // if instruction doesn't have a targetLabel, continue

    const targetIndex = labelToIndex[instr.metadata.targetLabel];
    if (targetIndex === undefined) {
      errors.push({
        lineNumber: instr.metadata.lineNumber,
        line: instr.metadata.line,
        error: `Unknown label '${instr.metadata.targetLabel}'`
      });
      continue;
    }
    
    const thisInstrPC = i * 4;
    const targetInstrPC = targetIndex * 4;
    const offset = (targetInstrPC - thisInstrPC) | 0;

    instr.immediate = BigInt(offset);
    instr.metadata.targetIndex = targetIndex;
  }

  return { instructions, errors };
}
