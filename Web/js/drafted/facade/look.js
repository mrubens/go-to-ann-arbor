// What each kind of material looks like: a small repeating picture and the color it is multiplied by. Siding, shingles and
// the like share one grey picture per kind, whatever their color, and look the color the file gives from across the street.
// Brick and stone get a picture of their own, because the joints between the pieces have a color of their own: the file's
// color is the brick itself. Plain arrays, no canvas, so any engine can use them.

function dice(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const toLinear = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }, toDisplay = (c) => 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055), rgb = (hex) => [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16))), light = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Bricks, blocks and shingles: rows of pieces with a joint between, each piece its own shade. */
const courses = (rows, cols, { joint, low, spread, jx = 1, jy = 1, shift = 0.5, edge = 0 }) => (w, h, r) => {
  const out = new Uint8ClampedArray(w * h).fill(joint), ph = h / rows, pw = w / cols;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const v = low + r() * spread, x0 = Math.round((i + (j % 2) * shift) * pw), x1 = Math.round((i + 1 + (j % 2) * shift) * pw) - jx, y0 = Math.round(j * ph), y1 = Math.round((j + 1) * ph) - jy;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) out[y * w + (x % w)] = v - (edge && y === y1 - 1 ? edge : 0);
  }
  return out;
};
/** Boards: a shadow line under each, along x (lap siding, louvers) or along z (standing seams, battens). */
const boards = (n, line, { across = false, soft = 0 } = {}) => (w, h) => {
  const out = new Uint8ClampedArray(w * h), L = across ? w : h, b = L / n;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const t = ((across ? x : y) % b), k = t / b; out[y * w + x] = t < Math.max(1, b * 0.1) ? line : 246 - soft * (1 - k); }
  return out;
};

// size: pixels across and up; metres: how much wall one copy covers; open: the file's color is that of the pieces, with dark
// between them. Row 0 is the bottom.
const LOOKS = {
  siding: { size: [4, 64], metres: [1, 0.52], draw: boards(4, 178, { soft: 14 }) },
  vertical: { size: [64, 4], metres: [1.2, 1], draw: boards(4, 176, { across: true }) },
  shingle: { size: [128, 64], metres: [1.6, 0.72], draw: courses(4, 9, { joint: 150, low: 196, spread: 48, edge: 30 }) },
  roof: { size: [128, 128], metres: [2.4, 1.2], draw: courses(8, 8, { joint: 178, low: 200, spread: 44, jx: 0 }) },
  tile: { size: [32, 64], metres: [1, 1.4], draw: (w, h) => { const o = new Uint8ClampedArray(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[y * w + x] = 176 + 70 * Math.sin(Math.PI * ((x % 8) + 0.5) / 8) - (y % 16 < 2 ? 50 : 0); return o; } },
  seam: { size: [64, 4], metres: [1.6, 1], draw: boards(4, 190, { across: true }) },
  stucco: { size: [64, 64], metres: [1.5, 1.5], draw: (w, h, r) => new Uint8ClampedArray(w * h).map(() => 226 + r() * 24) },
  louver: { size: [4, 32], metres: [1, 0.32], draw: boards(4, 150, { soft: 40 }) },
  lattice: { size: [32, 32], metres: [0.3, 0.3], open: 246, draw: (w, h) => new Uint8ClampedArray(w * h).map((_, i) => { const x = i % w, y = Math.floor(i / w); return (x + y) % 16 < 6 || (x - y + h) % 16 < 6 ? 246 : 58; }) },
  panels: { size: [64, 64], metres: null, draw: (w, h) => { const o = new Uint8ClampedArray(w * h).fill(244); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = x % 16, b = y % 16; if (b === 0) o[y * w + x] = 178; else if (a > 1 && a < 14 && b > 3 && b < 13 && (a === 2 || a === 13 || b === 4 || b === 12)) o[y * w + x] = 212; } return o; } },
  glass: { size: [4, 64], metres: null, draw: (w, h) => { const o = new Uint8ClampedArray(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[y * w + x] = 120 + 135 * (y / (h - 1)); return o; } }
};

/** Which piece each pixel belongs to, counted from 1, and 0 for the joints between them. */
const laid = (rows, cols, shift, joint) => (w, h) => { const out = new Uint16Array(w * h), ph = h / rows, pw = w / cols; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const x0 = Math.round((i + (j % 2) * shift) * pw), x1 = Math.round((i + 1 + (j % 2) * shift) * pw) - joint, y0 = Math.round(j * ph), y1 = Math.round((j + 1) * ph) - joint; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) out[y * w + (x % w)] = 1 + j * cols + i; } return out; };
/** Rounded stones of all sizes, set in mortar: every pixel goes to its nearest stone, and the joints are where two are as near. */
const heaped = (n, joint) => (w, h, r) => { const at = []; for (let t = 0; at.length < n && t < 4000; t++) { const p = [r() * w, r() * h], near = (q) => { const dx = Math.abs(p[0] - q[0]), dy = Math.abs(p[1] - q[1]); return Math.hypot(Math.min(dx, w - dx), Math.min(dy, h - dy)); }; if (at.every((q) => near(q) > 0.72 * Math.sqrt(w * h / n))) at.push(p); }
  const out = new Uint16Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let a = 1e9, b = 1e9, k = 0; at.forEach((q, i) => { const dx = Math.abs(x - q[0]), dy = Math.abs(y - q[1]), d = Math.hypot(Math.min(dx, w - dx), Math.min(dy, h - dy)); if (d < a) { b = a; a = d; k = i; } else if (d < b) b = d; }); out[y * w + x] = b - a < joint ? 0 : k + 1; } return out; };
const MASONRY = { // spread: how much lighter and darker the pieces are than their color, and how much warmer and cooler
  brick: { size: [128, 128], metres: [1.72, 1.2], lay: laid(16, 8, 0.5, 1), spread: [0.2, 0.07] },
  stone: { size: [128, 128], metres: [2.4, 1.8], lay: laid(8, 5, 0.37, 2), spread: [0.17, 0.05] },
  cobble: { size: [128, 128], metres: [1.6, 1.6], lay: heaped(95, 2.2), spread: [0.32, 0.09] },
  block: { size: [64, 64], metres: [1.6, 0.8], lay: laid(4, 4, 0.5, 1), spread: [0.07, 0.01] }
};
/** The mortar when the file does not say: paler and greyer than the brick, but white all over on a painted wall. */
function mortar(kind, c) { const l = light(c); if (l > 0.55 || kind === 'block') return c.map((v) => v * 0.78); const m = kind === 'brick' ? Math.min(0.48, 0.08 + l * 1.7) : 0.06 + l * 1.05; return [1.09, 0.99, 0.87].map((v) => v * m); }

const made = {}, plans = {};
/**
 * @param {{kind:string, color:string, joint?:string, mix?:string}} surface  one of compile()'s
 * @returns {null | {key:string, width:number, height:number, pixels:Uint8ClampedArray, color:number[], metres:number[]|null}}
 *   null for a plain surface. pixels: red, green and blue as a screen shows them, row 0 at the bottom; color: what to multiply
 *   them by, in linear light; metres: the size one copy covers, null when it is stretched once over the surface; key: the same
 *   for two surfaces that can share the picture
 */
export function look(surface) {
  const { kind } = surface, stones = MASONRY[kind], key = stones ? [kind, surface.color, surface.joint, surface.mix].join(' ') : kind; let l = made[key];
  if (l === undefined) {
    if (stones) {
      const [width, height] = stones.size, piece = (plans[kind] ||= stones.lay(width, height, dice(kind.length * 97 + 5))), r = dice(kind.length * 31 + 7), c = rgb(surface.color), other = surface.mix ? rgb(surface.mix) : null, joint = surface.joint ? rgb(surface.joint) : mortar(kind, c), [deep, warm] = stones.spread, paint = [joint], raw = new Float32Array(width * height * 3), most = [0, 0, 0], sum = [0, 0, 0];
      for (let i = 0; i < width * height; i++) { let p = paint[piece[i]]; if (!p) { const k = 1 + deep * (2 * r() - 1), t = warm * (2 * r() - 1), own = other && r() < 0.22 ? other : c; p = paint[piece[i]] = [own[0] * k * (1 + t), own[1] * k, own[2] * k * (1 - t)]; } const grain = 1 + 0.08 * (r() - 0.5); for (let q = 0; q < 3; q++) { const v = Math.min(1, p[q] * grain); raw[i * 3 + q] = v; sum[q] += v; if (v > most[q]) most[q] = v; } }
      l = { key, width, height, pixels: new Uint8ClampedArray(raw.length), color: most, metres: stones.metres, mean: sum.map((v) => v / (width * height)) }; raw.forEach((v, i) => { l.pixels[i] = toDisplay(v / most[i % 3]); });
    } else if (LOOKS[kind]) {
      const [width, height] = LOOKS[kind].size, grey = LOOKS[kind].draw(width, height, dice(kind.length * 97 + 5)); let sum = 0; for (const v of grey) sum += toLinear(v);
      l = { key, width, height, pixels: new Uint8ClampedArray(grey.length * 3).map((_, i) => grey[Math.floor(i / 3)]), share: LOOKS[kind].open ? toLinear(LOOKS[kind].open) : sum / grey.length, whole: sum / grey.length, metres: LOOKS[kind].metres };
    } else l = null;
    made[key] = l;
  }
  return !l || stones ? l : { ...l, color: rgb(surface.color).map((v) => v / l.share) };
}
/** The color a surface has from far off, in linear light: what to draw it in without its picture, and what a photo's pixels show. */
export const average = (surface) => { const { kind, color } = surface; if (MASONRY[kind]) return look(surface).mean; const l = LOOKS[kind]?.open && look(surface); return rgb(color).map((v) => (l ? v * l.whole / l.share : v)); };
export const KINDS_DRAWN = [...Object.keys(LOOKS), ...Object.keys(MASONRY)];
