import { assembleToInstructions } from "./assembler.js";
import { logLine } from "./ui.js";
import { abs } from "./bigintmath.js";

export const CPU = {
  pc: 0n,
  regfile: new BigInt64Array(32),
  memory: new Uint8Array(2048),
  program: null,
  cycles: 0,
  halted: false,
  programLoaded: false,
  status: "Idle"
};

export function resetCPU() {
  CPU.pc = 0n;
  CPU.regfile.fill(0n);
  CPU.memory.fill(0);
  CPU.program = null;
  CPU.cycles = 0;
  CPU.halted = false;
  CPU.programLoaded = false;

  logLine("CPU Reset.");
  CPU.status = "Idle";
}

export function loadProgramFromText(text) {
  const { instructions, errors } = assembleToInstructions(text);
  console.log(instructions);
  console.log(errors);
  CPU.program = instructions;

  CPU.memory.fill(0); // TODO: generate machine code for instructions and load into memory (not technically required for cpu operation)

  CPU.pc = 0n;
  CPU.cycles = 0;
  CPU.halted = false;
  CPU.programLoaded = instructions.length > 0;

  if (!CPU.programLoaded) {
    logLine("No instructions assembled.");
    CPU.status = "Idle";
  }

  CPU.status = "Program loaded.";
  logLine(`Loaded ${instructions.length} lines`);
}

export function stepCPU() {
  if (!CPU.programLoaded) {
    logLine("No program loaded.");
    CPU.status = "Idle";
    return;
  }

  if (CPU.halted) {
    logLine("CPU halted.");
    CPU.status = "Halted";
    return;
  }

  const index = CPU.pc >> 2n;
  const instruction = CPU.program[index];
  logLine(`Cycle ${CPU.cycles}: pc=0x${CPU.pc.toString(16).padStart(8, "0")} ${instruction.instruction}`)

  // convert registers to integers and instruction operands into convenient datatypes.
  let rd;
  if (instruction.rd)
    rd = parseInt(instruction.rd.slice(1), 10);
  let rd_data;

  let rs1;
  let rs1_data;
  let rs1_datau;
  if (instruction.rs1) {
    rs1 = parseInt(instruction.rs1.slice(1), 10);
    rs1_data = BigInt.asIntN(32, CPU.regfile[rs1]);
    rs1_datau = BigInt.asUintN(32, CPU.regfile[rs1]);
  }

  let rs2;
  let rs2_data;
  let rs2_datau;
  if (instruction.rs2) {
    rs2 = parseInt(instruction.rs2.slice(1), 10);
    rs2_data = BigInt.asIntN(32, CPU.regfile[rs2]);
    rs2_datau = BigInt.asUintN(32, CPU.regfile[rs2]);
  }
  
  let imm_U;
  let imm_J;
  let imm_I;
  let imm_B;
  let imm_S;
  if (instruction.immediate != null) {
    imm_U = (instruction.immediate & 0xFFFFFn) << 12n;
    imm_J = (abs(instruction.immediate) & 0xFFFCn) * ((instruction.immediate < 0n) ? -1n : 1n); // NOTE: 0xFFFE is technically more appropriate here since is it multiples of 2-bytes. However, I believe this isn't necessary since I won't be using 16-bit compressed instructions?
    imm_I = (abs(instruction.immediate) & 0x7FFn) * ((instruction.immediate < 0n) ? -1n : 1n);
    imm_B = (abs(instruction.immediate) & 0x7FEn) * ((instruction.immediate < 0n) ? -1n : 1n);
    imm_S = imm_I;
  }

  let jumped = false;

  // execute instruction
  switch (instruction.instruction) {
    case "lui": {
      CPU.regfile[rd] = imm_U;
      break;
    }
    case "auipc": {
      CPU.regfile[rd] = CPU.pc + imm_U;
      break;
    }
    case "jal": {
      CPU.regfile[rd] = CPU.pc + 4n;
      CPU.pc = CPU.pc + imm_J;
      jumped = true;
      break;
    }
    case "jalr": {
      CPU.regfile[rd] = CPU.pc + 4n;
      CPU.pc = (rs1_data + imm_I) & 0xFFFFFFFEn;
      jumped = true;
      break;
    }
    case "beq": {
      if (rs1_data == rs2_data) {
        CPU.pc = CPU.pc + imm_B;
        jumped = true;
      }
      break;
    }
    case "bne": {
      if (rs1_data != rs2_data) {
        CPU.pc = CPU.pc + imm_B;
        jumped = true;
      }
      break;
    }
    case "blt": {
      if (rs1_data < rs2_data) {
        CPU.pc = CPU.pc + imm_B;
        jumped = true;
      }
      break;
    }
    case "bltu": {
      if (rs1_datau < rs2_datau) {
        CPU.pc = CPU.pc + imm_B;
        jumped = true;
      }
      break;
    }
    case "bge": {
      if (rs1_data >= rs2_data) {
        CPU.pc = CPU.pc + imm_B;
        jumped = true;
      }
      break;
    }
    case "bgeu": {
      if (rs1_datau >= rs2_datau   ) {
        CPU.pc = CPU.pc + imm_B;
        jumped = true;
      }
      break;
    }
    case "lb": {
      let addr = Number(CPU.regfile[rs1] + imm_I);
      CPU.regfile[rd] = ((BigInt(CPU.memory[addr]) & 0xFFn) << 24n) >> 24n;
      break;
    }
    case "lbu": {
      let addr = Number(CPU.regfile[rs1] + imm_I);
      CPU.regfile[rd] = ((BigInt(CPU.memory[addr]) & 0xFFn) << 24n) >> 24n;
      break;
    }
    case "lh": {
      let addr = Number(CPU.regfile[rs1] + imm_I);
      CPU.regfile[rd] = (((BigInt(CPU.memory[addr+1]) & 0xFFn) << 24n) >> 16n) | (BigInt(CPU.memory[addr]) & 0xFFn);
      break;
    }
    case "lhu": {
      let addr = Number(CPU.regfile[rs1] + imm_I);
      CPU.regfile[rd] = (((BigInt(CPU.memory[addr+1]) & 0xFFn) << 24n) >> 16n) | (BigInt(CPU.memory[addr]) & 0xFFn);
      break;
    }
    case "lw": {
      let addr = Number(CPU.regfile[rs1] + imm_I);
      CPU.regfile[rd] = ((BigInt(CPU.memory[addr+3]) & 0xFFn) << 24n) | (((BigInt(CPU.memory[addr+2]) & 0xFFn) << 24n) >> 8n) | (((BigInt(CPU.memory[addr+1]) & 0xFFn) << 24n) >> 16n) | (BigInt(CPU.memory[addr]) & 0xFFn);
      break;
    }
    case "sb": {
      let addr = Number(CPU.regfile[rs1] + imm_S);
      CPU.memory[addr] = Number(CPU.regfile[rs2] & 0xFFn);
      break;
    }
    case "sh": {
      let addr = Number(CPU.regfile[rs1] + imm_S);
      CPU.memory[addr] = Number(CPU.regfile[rs2] & 0xFFn);
      CPU.memory[addr+1] = Number((CPU.regfile[rs2] >> 8n) & 0xFFn);
      break;
    }
    case "sw": {
      let addr = Number(CPU.regfile[rs1] + imm_S);
      CPU.memory[addr] = Number(CPU.regfile[rs2] & 0xFFn);
      CPU.memory[addr+1] = Number((CPU.regfile[rs2] >> 8n) & 0xFFn);
      CPU.memory[addr+2] = Number((CPU.regfile[rs2] >> 16n) & 0xFFn);
      CPU.memory[addr+3] = Number((CPU.regfile[rs2] >> 24n) & 0xFFn);
      break;
    }
    case "addi": {
      CPU.regfile[rd] = CPU.regfile[rs1] + imm_I;
      break;
    }
    case "slti": {
      CPU.regfile[rd] = (CPU.regfile[rs1] < imm_I) ? 1n : 0n;
      break;
    }
    case "sltiu": {
      CPU.regfile[rd] = (CPU.regfile[rs1] < imm_I) ? 1n : 0n;
      break;
    }
    case "xori": {
      CPU.regfile[rd] = CPU.regfile[rs1] ^ imm_I;
      break;
    }
    case "ori": {
      CPU.regfile[rd] = CPU.regfile[rs1] | imm_I;
      break;
    }
    case "andi": {
      CPU.regfile[rd] = CPU.regfile[rs1] & imm_I;
      break;
    }
    case "slli": {
      CPU.regfile[rd] = CPU.regfile[rs1] << (imm_I & 0x1Fn);
      break;
    }
    case "srli": {
      CPU.regfile[rd] = CPU.regfile[rs1] >> (imm_I & 0x1Fn);
      break;
    }
    case "srai": {
      CPU.regfile[rd] = rs1_data >> (imm_I & 0x1Fn);
      break;
    }
    case "add": {
      CPU.regfile[rd] = CPU.regfile[rs1] + CPU.regfile[rs2];
      break;
    }
    case "sub": {
      CPU.regfile[rd] = CPU.regfile[rs1] - CPU.regfile[rs2];
      break;
    }
    case "slt": {
      CPU.regfile[rd] = (CPU.regfile[rs1] < CPU.regfile[rs2]) ? 1n : 0n;
      break;
    }
    case "sltu": {
      CPU.regfile[rd] = (CPU.regfile[rs1]< CPU.regfile[rs2]) ? 1n : 0n;
      break;
    }
    case "xor": {
      CPU.regfile[rd] = CPU.regfile[rs1] ^ CPU.regfile[rs2];
      break;
    }
    case "or": {
      CPU.regfile[rd] = CPU.regfile[rs1] | CPU.regfile[rs2];
      break;
    }
    case "and": {
      CPU.regfile[rd] = CPU.regfile[rs1] & CPU.regfile[rs2];
      break;
    }
    case "sll": {
      CPU.regfile[rd] = CPU.regfile[rs1] << (CPU.regfile[rs2] & 0x1Fn);
      break;
    }
    case "srl": {
      CPU.regfile[rd] = CPU.regfile[rs1] >> (CPU.regfile[rs2] & 0x1Fn);
      break;
    }
    case "sra": {
      CPU.regfile[rd] = CPU.regfile[rs1] >> (CPU.regfile[rs2] & 0x1Fn);
      break;
    }
    case "mul": {
      CPU.regfile[rd] = (CPU.regfile[rs1] * CPU.regfile[rs2]) & 0xFFFFFFFFn;
      break;
    }
    case "mulh": {
      const prod = BigInt.asIntN(32, CPU.regfile[rs1]) * BigInt.asIntN(32, CPU.regfile[rs2]);
      CPU.regfile[rd] = (prod >> 32n) & 0xFFFFFFFFn;
      break;
    }
    case "mulhsu": {
      const prod = BigInt.asIntN(32, CPU.regfile[rs1]) * BigInt.asUintN(32, CPU.regfile[rs2]);
      CPU.regfile[rd] = (prod >> 32n) & 0xFFFFFFFFn;
      break;
    }
    case "mulhu": {
      const prod = BigInt.asUintN(32, CPU.regfile[rs1]) * BigInt.asUintN(32, CPU.regfile[rs2]);
      CPU.regfile[rd] = (prod >> 32n) & 0xFFFFFFFFn;
      break;
    }
    case "div": {
      if (CPU.regfile[rs2] == 0n) {
        CPU.regfile[rd] = 0xFFFFFFFFn;
        break;
      }
      const div = BigInt.asIntN(32, CPU.regfile[rs1]) / BigInt.asIntN(32, CPU.regfile[rs2]);
      CPU.regfile[rd] = div & 0xFFFFFFFFn;
      break;
    }
    case "divu": {
      if (CPU.regfile[rs2] == 0n) {
        CPU.regfile[rd] = 0xFFFFFFFFn;
        break;
      }
      const divu = BigInt.asUintN(32, CPU.regfile[rs1]) / BigInt.asUintN(32, CPU.regfile[rs2]);
      CPU.regfile[rd] = divu & 0xFFFFFFFFn;
      break;
    }
    case "rem": {
      if (CPU.regfile[rs2] == 0n) {
        CPU.regfile[rd] = CPU.regfile[rs1];
        break;
      }
      const div = BigInt.asIntN(32, CPU.regfile[rs1]) / BigInt.asIntN(32, CPU.regfile[rs2]);
      const rem = CPU.regfile[rs1] - BigInt.asIntN(32, CPU.regfile[rs2]) * div;
      CPU.regfile[rd] = rem & 0xFFFFFFFFn;
      break;
    }
    case "remu": {
      if (CPU.regfile[rs2] == 0n) {
        CPU.regfile[rd] = CPU.regfile[rs1];
        break;
      }
      const divu = BigInt.asUintN(32, CPU.regfile[rs1]) / BigInt.asUintN(32, CPU.regfile[rs2]);
      const remu = CPU.regfile[rs1] - BigInt.asUintN(32, CPU.regfile[rs2]) * divu;
      CPU.regfile[rd] = remu & 0xFFFFFFFFn;
      break;
    }
  }

  CPU.regfile[0] = 0n; // Force x0 to 0 in case an instruction tried to write to it.
  
  if (!jumped)
    CPU.pc = CPU.pc + 4n;
  CPU.cycles++;
  
  if (index == CPU.program.length - 1 && !jumped) {
    CPU.halted = true;
    CPU.status = "Halted";
    logLine("Program complete. CPU Halted.");
  } else {
    CPU.status = "Running";
  }
}
