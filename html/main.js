import { CPU, resetCPU, loadProgramFromText, stepCPU } from "./cpu.js";
import {
  renderAll,
  setStatus,
  logLine,
  initEditorResizer,
  initLineNumbers
} from "./ui.js";
import {
  startRun,
  stopRunLoop,
  updateRunSpeed,
  isRunning
} from "./runner.js";

function initUI() {
  const btnLoad      = document.getElementById("btn-load");
  const btnStep      = document.getElementById("btn-step");
  const btnRun       = document.getElementById("btn-run");
  const btnReset     = document.getElementById("btn-reset");
  const speedSelect  = document.getElementById("speed-select");
  const programInput = document.getElementById("program-input");

  // Helper to sync the Run/Pause button text
  const updateRunButtonUI = () => {
    if (!btnRun) return;
    if (isRunning()) {
      btnRun.textContent = "Pause";
    } else {
      btnRun.textContent = "Run";
    }
  };

  // Initial Program Setup
  if (programInput && !programInput.value) {
    programInput.value = `# Virtual Geyser – RISC-V Emulator
addi x1 x0 10
addi x2 x0 0
addi x3 x0 0

loop:
add x3 x3 x2
addi x2 x2 1
bne x1 x2 loop`;
  }

  initLineNumbers();
  initEditorResizer();

  // Program Load Logic
  btnLoad?.addEventListener("click", () => {
    stopRunLoop();
    loadProgramFromText(programInput.value);
    setStatus("Loaded");
    logLine("Program loaded and ready.");
    updateRunButtonUI();
    renderAll();
  });

  // Step Logic
  btnStep?.addEventListener("click", () => {
    if (isRunning()) stopRunLoop();
    
    if (CPU.halted) {
      logLine("Cannot step: CPU is halted. Reset to run again.");
      return;
    }

    stepCPU();
    setStatus("Paused");
    updateRunButtonUI();
    renderAll();
  });

  // Run/Pause Logic
  btnRun?.addEventListener("click", () => {
    if (CPU.halted) {
      logLine("CPU is halted. Please reset.");
      return;
    }

    if (!isRunning()) {
      startRun();
      setStatus("Running");
      logLine("Execution started.");
    } else {
      stopRunLoop();
      setStatus("Paused");
      logLine("Execution paused.");
    }
    updateRunButtonUI();
  });

  // Reset Logic
  btnReset?.addEventListener("click", () => {
    stopRunLoop();
    resetCPU();
    setStatus("Reset");
    logLine("System reset.");
    updateRunButtonUI();
    renderAll();
  });

  // Speed Control
  if (speedSelect) {
    const handleSpeedChange = () => {
      const speed = Number(speedSelect.value);
      updateRunSpeed(speed);
      
      const label = (speed == -1) ? "Unlimited" : `${speed} Hz`;
      logLine(`Speed set to ${label}.`);
    };

    speedSelect.addEventListener("change", handleSpeedChange);
    handleSpeedChange(); // Set initial speed
  }

  // Since the runner.js handles the execution loop, we check every frame if the CPU halted while we weren't looking.
  function syncUIState() {
    if (!isRunning() && btnRun?.textContent === "Pause") {
      updateRunButtonUI();
    }
    requestAnimationFrame(syncUIState);
  }
  requestAnimationFrame(syncUIState);

  resetCPU();
  renderAll();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initUI);
} else {
  initUI();
}