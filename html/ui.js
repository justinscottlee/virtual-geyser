import { CPU } from "./cpu.js";

// --- State & Caches ---
// Store references to DOM elements here so we don't query document.getElementById every cycle.
const CACHE = {
  regfile: { initialized: false, rows: [] },
  memory: { initialized: false, rows: [], lastPcIndex: -1 },
  meta: { pc: null, cycles: null, halted: null },
  lines: { gutter: null, textarea: null, divCache: [], lastActiveLine: -1 },
  elements: {} // Generic ID cache
};

// Helper to get element by ID with caching
function getEl(id) {
  if (CACHE.elements[id]) return CACHE.elements[id];
  const el = document.getElementById(id);
  if (el) CACHE.elements[id] = el;
  return el;
}

// --- Register File ---

export function renderRegfile() {
  const tbody = getEl("regfile-body");
  if (!tbody) return;

  // One-time Initialization
  if (!CACHE.regfile.initialized) {
    tbody.innerHTML = "";
    for (let i = 0; i < 32; i++) {
      const tr = document.createElement("tr");
      if (i === 0) tr.style.opacity = "0.6";

      const nameTd = document.createElement("td");
      nameTd.textContent = `x${i}`;
      const decTd = document.createElement("td");
      const hexTd = document.createElement("td");

      tr.append(nameTd, decTd, hexTd);
      tbody.appendChild(tr);

      // Cache the cells we need to update
      CACHE.regfile.rows.push({ decTd, hexTd });
    }
    CACHE.regfile.initialized = true;
  }

  // Surgical Update
  for (let i = 0; i < 32; i++) {
    const val = CPU.regfile[i];
    
    // Optimization: You could add a check here to see if val changed, but register updates are cheap enough to do blindly usually.
    const dec = BigInt.asIntN(32, val);
    const hex = BigInt.asUintN(32, dec).toString(16).padStart(8, "0");

    const row = CACHE.regfile.rows[i];
    row.decTd.textContent = dec.toString();
    row.hexTd.textContent = "0x" + hex;
  }
}

// --- Memory ---

export function renderMemory() {
  const tbody = getEl("memory-body");
  if (!tbody) return;

  const wordsToShow = 512;
  const currentPcIndex = Number(CPU.pc >> 2n);

  // One-time Initialization
  if (!CACHE.memory.initialized) {
    tbody.innerHTML = "";
    for (let i = 0; i < wordsToShow; i++) {
      // Check bounds immediately just for init
      if (i * 4 >= CPU.memory.length) break;

      const tr = document.createElement("tr");
      const addrTd = document.createElement("td");
      const decTd = document.createElement("td");
      const hexTd = document.createElement("td");
      
      // Set Address immediately (it never changes)
      const addr = i << 2;
      addrTd.textContent = "0x" + addr.toString(16).padStart(8, "0");

      tr.append(addrTd, decTd, hexTd);
      tbody.appendChild(tr);

      CACHE.memory.rows.push({ 
        tr, 
        decTd, 
        hexTd, 
        addr, 
        lastValue: null // To track dirty state
      });
    }
    CACHE.memory.initialized = true;
  }

  // Surgical Update
  // Only update text content if the memory value actually changed.
  for (let i = 0; i < CACHE.memory.rows.length; i++) {
    const rowData = CACHE.memory.rows[i];
    const addr = rowData.addr;

    // Read 32-bit word
    const val = (CPU.memory[addr + 3] << 24) | 
                (CPU.memory[addr + 2] << 16) | 
                (CPU.memory[addr + 1] << 8) | 
                (CPU.memory[addr]);
    
    // Dirty check: Only touch DOM if value changed
    if (val !== rowData.lastValue) {
      rowData.decTd.textContent = val;
      rowData.hexTd.textContent = "0x" + (val >>> 0).toString(16).padStart(8, "0");
      rowData.lastValue = val;
    }
  }

  // Handle Active Class (The "Current" Row)
  // Remove class from old row
  if (CACHE.memory.lastPcIndex !== -1 && CACHE.memory.lastPcIndex < CACHE.memory.rows.length) {
    CACHE.memory.rows[CACHE.memory.lastPcIndex].tr.classList.remove("current");
  }
  // Add class to new row
  if (currentPcIndex >= 0 && currentPcIndex < CACHE.memory.rows.length) {
    CACHE.memory.rows[currentPcIndex].tr.classList.add("current");
    CACHE.memory.lastPcIndex = currentPcIndex;
  } else {
    CACHE.memory.lastPcIndex = -1;
  }
}

// --- Meta Data ---

function renderMeta() {
  if (!CACHE.meta.pc) {
    CACHE.meta.pc = document.getElementById("meta-pc");
    CACHE.meta.cycles = document.getElementById("meta-cycles");
    CACHE.meta.halted = document.getElementById("meta-halted");
  }

  if (CACHE.meta.pc) {
    CACHE.meta.pc.textContent = "0x" + (CPU.pc >> 0n).toString(16).padStart(8, "0");
  }
  if (CACHE.meta.cycles) {
    CACHE.meta.cycles.textContent = CPU.cycles.toString();
  }
  if (CACHE.meta.halted) {
    CACHE.meta.halted.textContent = String(CPU.halted);
  }
}

export function renderAll() {
  renderRegfile();
  renderMemory();
  renderMeta();
  if (typeof window.__updateLineNumbers === "function") {
    window.__updateLineNumbers();
  }
}

export function setStatus(text) {
  const statusText = getEl("status-text");
  const statusChip = getEl("status-chip");
  if (statusText) statusText.textContent = text;
  if (statusChip) statusChip.textContent = text;
}

const LOG_QUEUE = [];
let isLogFlushPending = false;
const MAX_LOG_LINES = 100;

// Cache the element once
let _logContainer = null;

function flushLogQueue() {
  if (!_logContainer) _logContainer = document.getElementById("log");
  if (!_logContainer) return;

  // Build a single HTML string
  // String concatenation is much faster than DOM node creation
  let htmlBuffer = "";
  const count = LOG_QUEUE.length;
  
  for (let i = 0; i < count; i++) {
    const entry = LOG_QUEUE[i];
    // Hard-coding the HTML structure avoids overhead of createElement/className
    htmlBuffer += `<div class="log-line"><span class="time">[${entry.time}]</span>${entry.msg}</div>`;
  }

  // Clear queue immediately
  LOG_QUEUE.length = 0;

  // Check scroll position efficiently--perform this check before touching the DOM to minimize layout thrashing
  const el = _logContainer;
  // If the user has scrolled up more than 50px from the bottom, don't auto-scroll
  const isAutoScroll = (el.scrollTop + el.clientHeight >= el.scrollHeight - 50);

  // Batch Injection insertAdjacentHTML is generally faster than innerHTML += because it doesn't destroy/reparse existing children
  el.insertAdjacentHTML('beforeend', htmlBuffer);

  // Fast Pruning
  // If we have too many children, remove them. 
  // 'firstElementChild' is faster than 'children[0]' or 'firstChild' (which might be a text node)
  // We limit the while loop to avoid freezing if the queue was massive.
  let currentCount = el.childElementCount; 
  if (currentCount > MAX_LOG_LINES) {
    const removeCount = currentCount - MAX_LOG_LINES;
    // Removing nodes is still expensive, so we do it in a simple loop
    for (let i = 0; i < removeCount; i++) {
        el.firstChild.remove();
    }
  }

  // Scroll
  if (isAutoScroll) {
    el.scrollTop = el.scrollHeight;
  }

  isLogFlushPending = false;
}

export function logLine(msg) {
  // Minimal Logic on Main Thread
  const time = new Date().toLocaleTimeString();

  LOG_QUEUE.push({ msg, time });

  if (!isLogFlushPending) {
    isLogFlushPending = true;
    requestAnimationFrame(flushLogQueue);
  }
}

// --- Resizer (Largely unchanged, just using getEl) ---

export function initEditorResizer() {
  const container  = getEl("editor-log-container");
  const editorPane = getEl("editor-pane");
  const logPane    = getEl("log-pane");
  const resizer    = getEl("editor-resizer");

  if (!container || !editorPane || !logPane || !resizer) return;

  let isDragging = false;
  let startY = 0;
  let startEditorHeight = 0;
  let totalHeight = 0;

  const MIN_EDITOR = 200;
  const MIN_LOG    = 100;

  let editorRatio = 0.7;

  const applyRatiosToCSS = () => {
    if (editorRatio < 0) editorRatio = 0;
    if (editorRatio > 1) editorRatio = 1;
    let logRatio = 1 - editorRatio;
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

  const stopDrag = () => { isDragging = false; };

  const doDrag = (e) => {
    if (!isDragging) return;
    if (totalHeight <= 0) return;
    const deltaY = e.clientY - startY;
    let newEditorHeight = startEditorHeight + deltaY;
    if (newEditorHeight < MIN_EDITOR) newEditorHeight = MIN_EDITOR;
    if (newEditorHeight > totalHeight - MIN_LOG) newEditorHeight = totalHeight - MIN_LOG;
    editorRatio = newEditorHeight / totalHeight;
    applyRatiosToCSS();
  };

  resizer.addEventListener("mousedown", startDrag);
  window.addEventListener("mousemove", doDrag);
  window.addEventListener("mouseup", stopDrag);
}

// --- Line Numbers ---

export function initLineNumbers() {
  CACHE.lines.textarea = getEl("program-input");
  CACHE.lines.gutter = getEl("line-numbers");
  
  if (!CACHE.lines.textarea || !CACHE.lines.gutter) return;

  const getCurrentSourceLine = () => {
    const idx = Number(CPU.pc >> 2n);
    if (idx >= CPU.program?.length) return 0;
    const ln = CPU.program?.[idx]?.metadata?.lineNumber;
    return (typeof ln === "number") ? ln : 0;
  }

  const update = () => {
    const text = CACHE.lines.textarea.value || "";

    // Faster line counting
    let lineCount = 1;
    for (let i = 0; i < text.length; i++) {
        if (text[i] === '\n') lineCount++;
    }

    const activeLine = getCurrentSourceLine();

    // If line count changes, we MUST rebuild the gutter DOM
    if (lineCount !== CACHE.lines.divCache.length) {
       CACHE.lines.gutter.innerHTML = "";
       CACHE.lines.divCache = [];
       
       for (let i = 1; i <= lineCount; i++) {
         const div = document.createElement("div");
         div.className = "ln";
         div.textContent = i;
         CACHE.lines.gutter.appendChild(div);
         CACHE.lines.divCache.push(div);
       }
       // Reset active tracker so we force a highlight update
       CACHE.lines.lastActiveLine = -1;
    }

    // Surgical update of the active class
    // Only if the active line actually changed
    if (activeLine !== CACHE.lines.lastActiveLine) {
        // Remove old
        if (CACHE.lines.lastActiveLine > 0 && CACHE.lines.lastActiveLine <= CACHE.lines.divCache.length) {
            CACHE.lines.divCache[CACHE.lines.lastActiveLine - 1].classList.remove("active");
        }
        // Add new
        if (activeLine > 0 && activeLine <= CACHE.lines.divCache.length) {
            CACHE.lines.divCache[activeLine - 1].classList.add("active");
        }
        CACHE.lines.lastActiveLine = activeLine;
    }
  };

  CACHE.lines.textarea.addEventListener("input", update);
  CACHE.lines.textarea.addEventListener("scroll", () => {
    CACHE.lines.gutter.scrollTop = CACHE.lines.textarea.scrollTop;
  });

  update();
  window.__updateLineNumbers = update;
}