import { CPU, resetCPU, loadProgramFromText, stepCPU } from "./cpu.js";
import {
  renderAll,
  setStatus,
  logLine,
  initEditorResizer,
  initLineNumbers
} from "./ui.js";
import {
  setStepCallback,
  startRun,
  stopRunLoop,
  updateRunSpeed,
  isRunning
} from "./runner.js";

function handleCPUInfo(info) {
  if (!info) return;
  if (info.message) logLine(info.message);
  if (info.status) setStatus(info.status);
  renderAll();
}

function initUI() {
  const btnLoad = document.getElementById("btn-load");
  const btnStep = document.getElementById("btn-step");
  const btnRun  = document.getElementById("btn-run");
  const btnReset= document.getElementById("btn-reset");
  const speedSelect = document.getElementById("speed-select");
  const programInput = document.getElementById("program-input");

  if (programInput) {
    programInput.value =
`# Virtual Geyser – RISC-V Emulator
addi x1 x0 10  # save 10 to x1
addi x2 x0 0   # initialize x2 to 0
addi x3 x0 0   # initialize x3 to 0

loop:
addi x3 x3 x2  # raise x3 by x2
addi x2 x2 1   # increment x2
bne x1 x2 loop # branch back to loop until x2 equals x1`;
  }

  initLineNumbers();

  if (btnLoad && programInput) {
    btnLoad.addEventListener("click", () => {
      const info = loadProgramFromText(programInput.value);
      handleCPUInfo(info);
    });
  }

  if (btnStep) {
    btnStep.addEventListener("click", () => {
      stopRunLoop();
      if (btnRun) btnRun.textContent = "Run";
      const info = stepCPU();
      handleCPUInfo(info);
    });
  }

  if (btnRun) {
    btnRun.addEventListener("click", () => {
      if (!isRunning()) {
        startRun();
        btnRun.textContent = "Pause";
        setStatus("Running");
      } else {
        stopRunLoop();
        btnRun.textContent = "Run";
        if (!CPU.halted) setStatus("Paused");
      }
    });
  }

  if (btnReset) {
    btnReset.addEventListener("click", () => {
      stopRunLoop();
      if (btnRun) btnRun.textContent = "Run";
      const info = resetCPU();
      handleCPUInfo(info);
    });
  }

  if (speedSelect) {
    const initialMs = Number(speedSelect.value);
    updateRunSpeed(initialMs);
    logLine(
      initialMs === 0
        ? "Run speed set to unlimited (best effort)."
        : `Run speed set to ${(1000 / initialMs).toFixed(1)} steps/sec.`
    );

    speedSelect.addEventListener("change", (e) => {
      const ms = Number(e.target.value);
      if (!Number.isNaN(ms) && ms >= 0) {
        updateRunSpeed(ms);
        if (ms === 0) {
          logLine("Run speed set to unlimited (best effort).");
        } else {
          logLine(`Run speed set to ${(1000 / ms).toFixed(1)} steps/sec.`);
        }
      }
    });
  }

  initEditorResizer();

  setStepCallback(handleCPUInfo);

  const info = resetCPU();
  handleCPUInfo(info);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initUI);
} else {
  initUI();
}
