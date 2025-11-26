import { CPU } from "./cpu.js";

function renderRegisters() {
  const tbody = document.getElementById("reg-body");
  if (!tbody) return;

  tbody.innerHTML = "";
  for (let i = 0; i < 32; i++) {
    const tr = document.createElement("tr");
    if (i === 0) tr.style.opacity = 0.6;
    const dec = CPU.regs[i] | 0;
    const hex = (dec >>> 0).toString(16).padStart(8, "0");
    tr.innerHTML = `
      <td>x${i}</td>
      <td>${dec}</td>
      <td>0x${hex}</td>
    `;
    tbody.appendChild(tr);
  }
}

function renderMemory() {
  const tbody = document.getElementById("mem-body");
  const baseEl = document.getElementById("mem-base");
  if (!tbody) return;

  tbody.innerHTML = "";

  const wordsToShow = 512;
  const baseAddr = 0;

  if (baseEl) {
    baseEl.textContent = "0x" + baseAddr.toString(16).padStart(8, "0");
  }

  for (let i = 0; i < wordsToShow; i++) {
    const wordIndex = (baseAddr >>> 2) + i;
    if (wordIndex >= CPU.mem.length) break;

    const addr = wordIndex * 4;
    const word = CPU.mem[wordIndex] | 0;
    const hex = (word >>> 0).toString(16).padStart(8, "0");
    const tr = document.createElement("tr");

    if ((CPU.pc >>> 2) === wordIndex) {
      tr.classList.add("current");
    }

    tr.innerHTML = `
      <td>0x${addr.toString(16).padStart(8, "0")}</td>
      <td>0x${hex}</td>
      <td>${word}</td>
    `;
    tbody.appendChild(tr);
  }
}

function renderMeta() {
  const pcEl = document.getElementById("meta-pc");
  const cyclesEl = document.getElementById("meta-cycles");
  const haltedEl = document.getElementById("meta-halted");

  if (pcEl) {
    pcEl.textContent = "0x" + (CPU.pc >>> 0).toString(16).padStart(8, "0");
  }
  if (cyclesEl) {
    cyclesEl.textContent = CPU.cycles;
  }
  if (haltedEl) {
    haltedEl.textContent = String(CPU.halted);
  }
}

export function renderAll() {
  renderRegisters();
  renderMemory();
  renderMeta();
}

export function setStatus(text) {
  const statusText = document.getElementById("status-text");
  const statusChip = document.getElementById("status-chip");
  if (statusText) statusText.textContent = text;
  if (statusChip) statusChip.textContent = text || "Idle";
}

export function logLine(msg) {
  const log = document.getElementById("log");
  if (!log) return;

  const line = document.createElement("div");
  line.className = "log-line";
  const time = new Date().toLocaleTimeString();
  line.innerHTML = `<span class="time">[${time}]</span>${msg}`;
  log.appendChild(line);

  const autoScrollCheckbox = document.getElementById("chk-autoscroll");
  if (!autoScrollCheckbox || autoScrollCheckbox.checked) {
    log.scrollTop = log.scrollHeight;
  }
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

  const MIN_EDITOR = 400;
  const MIN_LOG    = 150;

  let editorRatio = 0.7;
  let logRatio    = 0.3;

  const applyRatiosToCSS = () => {
    if (editorRatio < 0) editorRatio = 0;
    if (editorRatio > 1) editorRatio = 1;
    logRatio = 1 - editorRatio;

    container.style.setProperty("--editor-ratio", String(editorRatio));
    container.style.setProperty("--log-ratio", String(logRatio));
  };

  const computeInitialRatiosFromLayout = () => {
    const editorRect = editorPane.getBoundingClientRect();
    const logRect    = logPane.getBoundingClientRect();
    const total      = editorRect.height + logRect.height;

    if (total > 0) {
      editorRatio = editorRect.height / total;
    } else {
      editorRatio = 0.7;
    }
    logRatio = 1 - editorRatio;
    applyRatiosToCSS();
  };

  const startDrag = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();

    isDragging = true;
    document.body.classList.add("resizing");

    const editorRect = editorPane.getBoundingClientRect();
    const logRect    = logPane.getBoundingClientRect();

    startY = e.clientY;
    startEditorHeight = editorRect.height;
    totalHeight = editorRect.height + logRect.height;
  };

  const stopDrag = () => {
    if (!isDragging) return;
    isDragging = false;
    document.body.classList.remove("resizing");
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

  computeInitialRatiosFromLayout();
}

export function initLineNumbers() {
  const textarea = document.getElementById("program-input");
  const gutter = document.getElementById("line-numbers");
  if (!textarea || !gutter) return;

  const update = () => {
    const text = textarea.value || "";
    const lineCount = text.split(/\r\n|\r|\n/).length || 1;
    let buf = "";
    for (let i = 1; i <= lineCount; i++) {
      buf += i + "\n";
    }
    gutter.textContent = buf;
  };

  textarea.addEventListener("input", update);
  textarea.addEventListener("change", update);

  textarea.addEventListener("scroll", () => {
    gutter.scrollTop = textarea.scrollTop;
  });

  update();
}
