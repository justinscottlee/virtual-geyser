import { CPU, stepCPU } from "./cpu.js";
import { renderAll, setStatus } from "./ui.js";

let running = false;
let animationFrameId = null;
let lastTimestamp = 0;
let accumulator = 0;

let runSpeed = 10; 

function runLoop(timestamp) {
  if (!running) return;

  // Calculate time passed since last frame
  const deltaTime = timestamp - lastTimestamp;
  lastTimestamp = timestamp;

  if (CPU.halted) {
    stopRunLoop();
    setStatus("Halted");
    renderAll();
    return;
  }

  if (runSpeed == -1) {
    // --- UNLIMITED MODE ---
    const start = performance.now();
    // Execute for a max of 12ms to keep UI responsive
    while (performance.now() - start < 12) {
      stepCPU();
      if (CPU.halted) break;
    }
  } else {
    // --- TIMED MODE (1Hz, 10Hz, etc) ---
    const msPerStep = 1000 / runSpeed;
    accumulator += deltaTime;

    // "Consume" the accumulated time--this handles cases where deltaTime might be longer than msPerStep
    while (accumulator >= msPerStep) {
      stepCPU();
      accumulator -= msPerStep;
      if (CPU.halted) break;
    }
  }

  // Render once per frame
  renderAll();

  animationFrameId = requestAnimationFrame(runLoop);
}

export function startRun() {
  if (running || CPU.halted) return;
  running = true;
  lastTimestamp = performance.now(); // Reset timer
  accumulator = 0;
  animationFrameId = requestAnimationFrame(runLoop);
}

export function stopRunLoop() {
  running = false;
  if (animationFrameId !== null) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }
}

export function updateRunSpeed(speed) {
  runSpeed = speed;
  // Clear accumulator when speed changes
  accumulator = 0;
}

export function isRunning() { return running; }