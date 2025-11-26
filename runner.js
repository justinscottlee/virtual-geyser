import { CPU, stepCPU } from "./cpu.js";

let runIntervalMs = 100;
let running = false;
let intervalId = null;

let stepCallback = null;

export function setStepCallback(cb) {
  stepCallback = cb || null;
}

function runTick() {
  if (CPU.halted) {
    stopRunLoop();
    return;
  }

  const info = stepCPU();
  if (stepCallback) stepCallback(info);
}

export function startRun() {
  if (running || CPU.halted) return;

  running = true;
  intervalId = setInterval(runTick, runIntervalMs);
}

export function stopRunLoop() {
  if (intervalId !== null) {
    clearInterval(intervalId);
    intervalId = null;
  }
  running = false;
}

export function updateRunSpeed(newMs) {
  runIntervalMs = newMs;

  if (running) {
    clearInterval(intervalId);
    intervalId = setInterval(runTick, runIntervalMs);
  }
}

export function isRunning() {
  return running;
}

export function getRunIntervalMs() {
  return runIntervalMs;
}
