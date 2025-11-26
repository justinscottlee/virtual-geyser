import { assembleToInstructions } from "./assembler.js";

export const CPU = {
  pc: 0,
  regs: new Int32Array(32),
  mem: new Int32Array(512),
  cycles: 0,
  halted: false,
  programLoaded: false
};

export function resetCPU() {
  CPU.pc = 0;
  CPU.regs.fill(0);
  CPU.mem.fill(0);
  CPU.cycles = 0;
  CPU.halted = false;
  CPU.programLoaded = false;

  return {
    type: "reset",
    status: "Idle",
    message: "CPU reset."
  };
}

export function loadProgramFromText(text) {
  const { instructions, errors } = assembleToInstructions(text);
  console.log(instructions);

  CPU.mem.fill(0);

  CPU.pc = 0;
  CPU.cycles = 0;
  CPU.halted = false;
  CPU.programLoaded = instructions.length > 0;

  if (!CPU.programLoaded) {
    return {
      type: "noprog",
      status: "Idle",
      message: "No instructions assembled."
    };
  }

  return {
    type: "load",
    status: "Program loaded",
    message: `Program loaded (${instructions.length} lines).`
  };
}

export function stepCPU() {
  if (!CPU.programLoaded) {
    return {
      type: "noprog",
      status: "Idle",
      message: "No program loaded."
    };
  }

  if (CPU.halted) {
    return {
      type: "already-halted",
      status: "Halted",
      message: "CPU already halted."
    };
  }

  const index = (CPU.pc >>> 2) | 0;
  const instruction = CPU.mem[index] || 0;
  CPU.pc = (CPU.pc + 4) | 0;
  CPU.cycles++;

  if (instruction === 0) {
    CPU.halted = true;
    return {
      type: "halt",
      status: "Halted",
      message: "CPU halted (stub)."
    };
  } else {
    return {
      type: "step",
      status: "Running",
      message: `Cycle ${CPU.cycles}: pc=0x${CPU.pc.toString(16).padStart(8, "0")}`
    };
  }
}
