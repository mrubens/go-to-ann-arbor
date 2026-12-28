import { brushShape, oldPaint } from './rock-surface.js';

export const PAINT = [
  ['Maize', '#ffcd0e'],
  ['Blue', '#0e2d51'],
  ['Chalk', '#fffaf1'],
  ['Charcoal', '#202026'],
  ['Red', '#e83448'],
  ['Turquoise', '#10b7a7'],
  ['Lilac', '#b380ff'],
  ['Pink', '#ff77af']
];
export const BRUSH = [0.025, 0.057, 0.125];

const storageKey = 'a2-rock-v1';
const units = 4096;
const pigment = (n) => Number.isInteger(n) && n >= 0 && n < PAINT.length;
const size = (n) => Number.isInteger(n) && n >= 0 && n < BRUSH.length;
const coordinate = (n) => Number.isInteger(n) && n >= 0 && n <= units;
const value = (t) => Math.max(0, Math.min(units, Math.round(t * units)));
const maxLength = 64000;
const maxCount = 640;
const short = (du) => du - Math.round(du);
// A small file can still be expensive when a fine brush goes back
// and forth across half the world in a single sample. Bound the
// number of dots replayed on approach, as well as the stored bytes.
const maxDots = 52000;
function dots(tip, du, dv) {
  return Math.ceil((Math.hypot(short(du / units) * 11, (dv / units) * 5) / BRUSH[tip]) * 1.85);
}
function cost(line) {
  if (line.length === 1) return 0;
  let n = 1;
  for (let i = 4; i < line.length; i += 2) n += dots(line[1], line[i] - line[i - 2], line[i + 1] - line[i - 1]);
  return n;
}
function fits(lines) {
  if (lines.length > maxCount) return false;
  let count = 0,
    work = 0;
  for (const line of lines) {
    if (!Array.isArray(line) || !pigment(line[0])) return false;
    count += line.length;
    if (count > maxLength) return false;
    if (line.length === 1) continue;
    if (line.length < 4 || line.length % 2 || !size(line[1])) return false;
    for (let i = 2; i < line.length; i++) if (!coordinate(line[i])) return false;
    work += cost(line);
    if (work > maxDots) return false;
  }
  return true;
}

// Each line is one undoable operation. A one-value entry is a new coat.
// Keeping brush coordinates, instead of image data, makes a local save
// small and lets the same drawing be reopened at a different resolution.
export function readPaint(text) {
  if (!text || typeof text !== 'string' || text.length > maxLength * 6) return [];
  try {
    const data = JSON.parse(text);
    return Array.isArray(data) && fits(data) ? data : [];
  } catch {
    return [];
  }
}

// One dab on the real curved surface. Repeat the edge through the back
// seam. The texture's vertical axis runs down from the top of the stone.
function dab(c, w, h, r, u, v) {
  u -= Math.floor(u);
  const [a, b, d] = brushShape(u, v, r);
  for (let i = u < a + Math.abs(b) ? 1 : 0; i >= (1 - u < a + Math.abs(b) ? -1 : 0); i--) {
    c.setTransform(w * a, 0, w * b, h * d, w * (u + i), h * v);
    c.beginPath();
    c.arc(0, 0, 1, 0, 2 * Math.PI);
    c.fill();
  }
}

export function drawLine(c, w, h, line, from = 2) {
  const [ink, tip] = line;
  c.fillStyle = PAINT[ink][1];
  if (line.length === 1) {
    c.fillRect(0, 0, w, h);
    return;
  }
  const r = BRUSH[tip];
  c.save();
  for (let i = from; i < line.length; i += 2) {
    const u = line[i] / units,
      v = line[i + 1] / units;
    if (i === 2) dab(c, w, h, r, u, v);
    else {
      const du = short(u - line[i - 2] / units),
        dv = v - line[i - 1] / units;
      const steps = dots(tip, line[i] - line[i - 2], line[i + 1] - line[i - 1]);
      for (let j = steps - 1; j >= 0; j--) dab(c, w, h, r, u - (du * j) / steps, v - (dv * j) / steps);
    }
  }
  c.restore();
}

export class PaintLayers {
  constructor(canvas, changed) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d', { alpha: false });
    this.changed = changed;
    const { width: w, height: h } = canvas;
    this.base = document.createElement('canvas');
    this.base.width = w;
    this.base.height = h;
    oldPaint(this.base.getContext('2d', { alpha: false }), w, h);
    this.history = [];
    this.redoStack = [];
    this.dirty = false;
    this.reload();
  }
  reload() {
    let text;
    try {
      text = localStorage.getItem(storageKey);
    } catch {
      /* Storage can be disabled. */
    }
    this.history = readPaint(text);
    this.dirty = false;
    this.line = null;
    this.redoStack.length = 0;
    this.redraw();
  }
  store() {
    if (!this.dirty) return true;
    try {
      // A new coat always has room. Drop older undo history from
      // the disk copy only when including it would exceed a cap.
      if (this.history.length) {
        const lines = this.forStorage();
        localStorage.setItem(storageKey, JSON.stringify(lines));
      } else localStorage.removeItem(storageKey);
      this.dirty = false;
      return true;
    } catch {
      return false;
    }
  }
  forStorage() {
    return this.start > 0 && !fits(this.history) ? this.history.slice(this.start) : this.history;
  }
  draw(line, from) {
    drawLine(this.c, this.canvas.width, this.canvas.height, line, from);
  }
  redraw() {
    const items = this.history;
    let start = items.length - 1;
    while (start >= 0 && items[start].length !== 1) start--;
    if (start < 0) {
      this.c.drawImage(this.base, 0, 0);
      start = 0;
    }
    this.start = start;
    this.used = 0;
    this.work = 0;
    for (let i = start; i < items.length; i++) {
      this.draw(items[i]);
      this.used += items[i].length;
      this.work += cost(items[i]);
    }
    this.changed();
  }
  undo() {
    if (!this.history.length) return;
    this.line = null;
    const prev = this.history.pop();
    this.redoStack.push(prev);
    this.dirty = true;
    this.redraw();
  }
  redo() {
    if (!this.redoStack.length) return;
    this.apply(this.redoStack.pop());
  }
  apply(next) {
    this.line = null;
    this.history.push(next);
    if (next.length === 1) {
      this.start = this.history.length - 1;
      this.used = this.work = 0;
    }
    this.used += next.length;
    this.work += cost(next);
    this.dirty = true;
    this.draw(next);
    this.changed();
  }
  coat(ink) {
    if (!pigment(ink)) return;
    this.history = this.forStorage();
    this.redoStack.length = 0;
    this.apply([ink]);
  }
  stroke(ink, tip, u, v) {
    if (!pigment(ink) || !size(tip) || !Number.isFinite(u + v)) return;
    const x = value(u),
      y = value(v);
    if (this.line && (this.line[0] !== ink || this.line[1] !== tip)) this.end();
    const i = this.line?.length || 0;
    const work = i ? dots(tip, x - this.line[i - 2], y - this.line[i - 1]) : 1;
    if (this.work + work > maxDots) return false;
    if (!this.line) {
      if (this.history.length - this.start >= maxCount || this.used + 4 > maxLength) return false;
      this.line = [ink, tip];
      this.history.push(this.line);
      this.used += 2;
      this.redoStack.length = 0;
    }
    const path = this.line,
      n = path.length;
    if (n > 2 && path[n - 2] === x && path[n - 1] === y) return true;
    if (this.used + 2 > maxLength) return false;
    path.push(x, y);
    this.used += 2;
    this.work += work;
    this.draw(path, n);
    this.dirty = true;
    this.changed();
    return true;
  }
  end() {
    this.line = null;
  }
}
