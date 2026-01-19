import { CPU } from "./cpu.js";

function renderRegfile() {
  const tbody = document.getElementById("regfile-body");
  if (!tbody) return;

  tbody.innerHTML = "";
  for (let i = 0; i < 32; i++) {
    const tr = document.createElement("tr");
    if (i === 0) tr.style.opacity = 0.6; // x0 never changes (hardwired 0) -> give a faded appearance
    const dec = BigInt.asIntN(32, CPU.regfile[i]);
    const hex = BigInt.asUintN(32, dec).toString(16).padStart(8, "0");
    tr.innerHTML = `
      <td>x${i}</td>
      <td>${dec}</td>
      <td>0x${hex}</td>
    `;
    tbody.appendChild(tr);
  }
}

function renderMemory() {
  const tbody = document.getElementById("memory-body");
  if (!tbody) return;

  tbody.innerHTML = "";

  const wordsToShow = 512;

  for (let i = 0; i < wordsToShow; i++) {
    if (i >= CPU.memory.length) break;

    const addr = i << 2;
    const dec = (CPU.memory[addr + 3] << 24) | (CPU.memory[addr + 2] << 16) | (CPU.memory[addr + 1] << 8) | (CPU.memory[addr]);
    const hex = (dec >>> 0).toString(16).padStart(8, "0");
    const tr = document.createElement("tr");

    if ((CPU.pc >> 2n) == i) {
      tr.classList.add("current");
    }

    tr.innerHTML = `
      <td>0x${addr.toString(16).padStart(8, "0")}</td>
      <td>${dec}</td>
      <td>0x${hex}</td>
    `;
    tbody.appendChild(tr);
  }
}

function renderMeta() {
  const pcEl = document.getElementById("meta-pc");
  const cyclesEl = document.getElementById("meta-cycles");
  const haltedEl = document.getElementById("meta-halted");

  if (pcEl) {
    pcEl.textContent = "0x" + (CPU.pc >> 0n).toString(16).padStart(8, "0");
  }
  if (cyclesEl) {
    cyclesEl.textContent = CPU.cycles;
  }
  if (haltedEl) {
    haltedEl.textContent = String(CPU.halted);
  }
}

// public render function to render all objects
export function renderAll() {
  renderRegfile();
  renderMemory();
  renderMeta();
  if (typeof window.__updateLineNumbers === "function") {
    window.__updateLineNumbers();
  }
}

export function setStatus(text) {
  const statusText = document.getElementById("status-text");
  const statusChip = document.getElementById("status-chip");
  if (statusText) statusText.textContent = text;
  if (statusChip) statusChip.textContent = text;
}

export function logLine(msg) {
  const log = document.getElementById("log");
  if (!log) return;

  const line = document.createElement("div");
  line.className = "log-line";
  const time = new Date().toLocaleTimeString();
  line.innerHTML = `<span class="time">[${time}]</span>${msg}`;
  log.appendChild(line);
}

export function initEditorResizer() {
  const container  = document.getElementById("editor-log-container");
  const editorPane = document.getElementById("editor-pane");
  const logPane    = document.getElementById("log-pane");
  const resizer    = document.getElementById("editor-resizer");

  if (!container || !editorPane || !logPane || !resizer) return;

  let isDragging = false;
  let startY = 0;
  let startEditorHeight = 0;
  let totalHeight = 0;

  const MIN_EDITOR = 200;
  const MIN_LOG    = 100;

  let editorRatio = 0.7;
  let logRatio    = 0.3;

  const applyRatiosToCSS = () => {
    if (editorRatio < 0) editorRatio = 0;
    if (editorRatio > 1) editorRatio = 1;
    logRatio = 1 - editorRatio;

    container.style.setProperty("--editor-ratio", String(editorRatio));
    container.style.setProperty("--log-ratio", String(logRatio));
  };

  const startDrag = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();

    isDragging = true;

    const editorRect = editorPane.getBoundingClientRect();
    const logRect    = logPane.getBoundingClientRect();

    startY = e.clientY;
    startEditorHeight = editorRect.height;
    totalHeight = editorRect.height + logRect.height;
  };

  const stopDrag = () => {
    if (!isDragging) return;
    isDragging = false;
  };

  const doDrag = (e) => {
    if (!isDragging) return;
    if (totalHeight <= 0) return;

    const deltaY = e.clientY - startY;
    let newEditorHeight = startEditorHeight + deltaY;

    if (newEditorHeight < MIN_EDITOR) newEditorHeight = MIN_EDITOR;
    if (newEditorHeight > totalHeight - MIN_LOG) {
      newEditorHeight = totalHeight - MIN_LOG;
    }

    editorRatio = newEditorHeight / totalHeight;
    logRatio = 1 - editorRatio;
    applyRatiosToCSS();
  };

  resizer.addEventListener("mousedown", startDrag);
  window.addEventListener("mousemove", doDrag);
  window.addEventListener("mouseup", stopDrag);
}

export function initLineNumbers() {
  const textarea = document.getElementById("program-input");
  const gutter = document.getElementById("line-numbers");
  if (!textarea || !gutter) return;

  const getCurrentSourceLine = () => {
    const idx = Number(CPU.pc >> 2n);
    const ln = CPU.program?.[idx].metadata.lineNumber;
    if (typeof ln === "number") {
      return ln;
    } else {
      return 0;
    }
  }

  const update = () => {
    const text = textarea.value || "";
    const lineCount = text.split(/\r\n|\r|\n/).length || 1;
    const activeLine = getCurrentSourceLine();
    let buf = "";
    for (let i = 1; i <= lineCount; i++) {
      const cls = (activeLine === i) ? "ln active" : "ln";
      buf += `<div class="${cls}">${i}</div>`;
    }
    gutter.innerHTML = buf;
  };

  // callback update function to re-render line numbers any time text changes.
  textarea.addEventListener("input", update);

  // callback set line numbers scroll to match textarea
  textarea.addEventListener("scroll", () => {
    gutter.scrollTop = textarea.scrollTop;
  });

  update();

  window.__updateLineNumbers = update;
}
