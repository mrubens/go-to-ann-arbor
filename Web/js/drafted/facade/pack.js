// Makes compiled houses cheap to draw. compile() gives one surface for every material in every color, so two houses of
// different colors share nothing and a city is tens of thousands of draws. Here the color moves into each corner (vertex
// color) and the triangles are merged by picture alone: a house is one mesh for each picture it uses, whatever its colors,
// and a city is those same few meshes for each piece of ground. The small things that repeat (balusters, glazing bars,
// pickets) are given as one small mesh and a list of places: the compiler marks them as runs on their surfaces, and what
// it does not mark (posts, sills, boards) is found by its shape. Below the compiler's own three
// levels of detail there is a fourth, the mass: walls and roofs alone. facade/OUTPUT.md says what every field means.
// No dependencies; everything comes back as flat typed arrays, ready for a graphics card.

import { average, look } from './look.js';
import { clip, heightOver, inside, triangles as cut } from './geometry.js';
import { compile, MATERIALS } from './compile.js';

/** How the writers of a house color it: facade/glb.js for a file and facade/three.js for a page both pack with this, so that a house is the same colors in both. The pictures' gain goes into the corner colors, which stop at white: glTF allows no material lighter than white, and what a page shows should be what the file holds. */
export const PAINT = Object.freeze({ baked: true });
const lin = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }, rgb = (hex) => [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16)));
const FINISH = { glass: [0.1, 0.15], metal: [0.4, 0.5], seam: [0, 0.6], roof: [0, 0.95], panels: [0, 0.6] }, DULL = [0, 0.85]; // how metallic, how rough
const GREY = '#c8c8c8', JOINT = '#aaaaaa'; // the brick and the mortar of the one picture all masonry of a kind shares
const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));

// ---- which mesh a surface goes to, and what its corners are colored
const gains = {}, neutral = {};
/**
 * A picture is grey and is multiplied by the color in the corners, so one picture serves every color. It is darker than
 * white on the whole, so the product has to be made lighter again by a fixed amount for each picture, its `gain`.
 * Brick and stone have mortar of another color than the pieces, which one multiplication cannot give: `masonry` 'shared'
 * draws them with one picture for each kind, whose joints are a darker shade of the pieces, in the color the true picture
 * has on the whole, so a wall is right from across the street and a city shares the material; 'own' keeps the true
 * picture, one for each color of brick.
 */
function toneOf(s, { pictures, masonry }) {
  if (!pictures) return { name: 'flat', picture: null, gain: 1, finish: DULL, color: average(s), per: [1, 1] };
  const l = look(s), finish = FINISH[s.kind] || DULL;
  if (!l) return { name: s.kind === 'metal' ? 'metal' : 'plain', picture: null, gain: 1, finish, color: rgb(s.color), per: [1, 1] };
  const per = l.metres || [1, 1];
  if (!l.mean) { const gain = (gains[s.kind] ??= look({ kind: s.kind, color: '#ffffff' }).color[0]); return { name: s.kind, picture: l, gain, finish, color: rgb(s.color), per }; }
  if (masonry === 'own') return { name: l.key.trim(), picture: l, gain: 1, finish, color: l.color, per };
  const n = (neutral[s.kind] ??= (() => { const p = look({ kind: s.kind, color: GREY, joint: JOINT }), part = p.mean.map((v, i) => v / p.color[i]), least = Math.min(...part); return { picture: p, share: part.map((v) => least / v), gain: 1 / least }; })());
  return { name: s.kind, picture: n.picture, gain: n.gain, finish, color: l.mean.map((v, i) => v * n.share[i]), per };
}

// ---- a mesh being gathered: a corner that is the same in place, facing, picture and color as one before it is kept once
function gather(textured) {
  let cap = 256, n = 0, f = new Float32Array(cap * 9), w = new Uint32Array(f.buffer), size = 1024, table = new Int32Array(size).fill(-1), idx = new Uint32Array(1024), m = 0;
  const k = new Float32Array(9), kw = new Uint32Array(k.buffer);
  const slot = (o, words) => { let h = 0; for (let i = 0; i < 9; i++) { h = Math.imul(h ^ words[o + i], 0x9e3779b1); h ^= h >>> 15; } return h & (size - 1); };
  return {
    get corners() { return n; }, get triangles() { return m / 3; },
    add(x, y, z, nx, ny, nz, u, v, color) { // color: red, green and blue and 255, as one number
      k[0] = x + 0; k[1] = y + 0; k[2] = z + 0; k[3] = nx + 0; k[4] = ny + 0; k[5] = nz + 0; k[6] = u + 0; k[7] = v + 0; kw[8] = color; let s = slot(0, kw), at;
      while ((at = table[s]) >= 0) { let same = true; for (let i = 0; i < 9 && same; i++) same = w[at * 9 + i] === kw[i]; if (same) break; s = (s + 1) & (size - 1); }
      if (at < 0) {
        if (n === cap) { cap *= 2; const g = new Float32Array(cap * 9); g.set(f); f = g; w = new Uint32Array(f.buffer); }
        w.set(kw, n * 9); table[s] = at = n++;
        if (n * 2 > size) { size *= 2; table = new Int32Array(size).fill(-1); for (let i = 0; i < n; i++) { let q = slot(i * 9, w); while (table[q] >= 0) q = (q + 1) & (size - 1); table[q] = i; } }
      }
      if (m === idx.length) { const g = new Uint32Array(m * 2); g.set(idx); idx = g; } idx[m++] = at;
    },
    done() {
      const positions = new Float32Array(n * 3), normals = new Float32Array(n * 3), uvs = textured ? new Float32Array(n * 2) : null, colors = new Uint8Array(n * 4), min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < n; i++) { const o = i * 9; for (let q = 0; q < 3; q++) { const v = positions[i * 3 + q] = f[o + q]; if (v < min[q]) min[q] = v; if (v > max[q]) max[q] = v; normals[i * 3 + q] = f[o + 3 + q]; } if (uvs) { uvs[i * 2] = f[o + 6]; uvs[i * 2 + 1] = f[o + 7]; } const c = w[o + 8]; colors[i * 4] = c & 255; colors[i * 4 + 1] = (c >>> 8) & 255; colors[i * 4 + 2] = (c >>> 16) & 255; colors[i * 4 + 3] = 255; }
      return { positions, normals, uvs, colors, indices: n > 65535 ? idx.slice(0, m) : Uint16Array.from(idx.subarray(0, m)), triangles: m / 3, min, max };
    }
  };
}
const word = (c) => (byte(c[0]) | (byte(c[1]) << 8) | (byte(c[2]) << 16) | (255 << 24)) >>> 0;

// ---- the shapes that repeat. Each is a unit: it reaches from 0 to 1 along its own x, y and z, and a place stretches,
// turns and moves it. quad: one rectangle at z=0 facing +z; box: all six sides; open: a box without its side at z=0, as
// most things are that stand on or against another; tube: without its sides at z=0 and z=1, as a baluster between two rails.
const SIDES = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]].flatMap(([a, b, n]) => [[n, a, b, n], [[0, 0, 0], b, a, n.map((v) => -v)]]); // [corner, along, up, facing]: +z, -z, +x, -x, +y, -y
function unit(sides) {
  const g = gather(true); for (const i of sides) { const [o, a, b, n] = SIDES[i], at = (u, v) => g.add(o[0] + a[0] * u + b[0] * v, o[1] + a[1] * u + b[1] * v, o[2] + a[2] * u + b[2] * v, n[0], n[1], n[2], u, v, 0xffffffff); for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) at(u, v); }
  return g.done();
}
const flatQuad = (() => { const g = gather(true); for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) g.add(u, v, 0, 0, 0, 1, u, v, 0xffffffff); return g.done(); })();
export const SHAPES = { quad: flatQuad, box: unit([0, 1, 2, 3, 4, 5]), open: unit([0, 2, 3, 4, 5]), tube: unit([2, 3, 4, 5]) };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(a[0], a[1], a[2]), EPS = 1e-5;
/**
 * Whether the two triangles at `i` make a rectangle. If so its corner, its two edges from there and the way it faces are
 * written to `R` at `o`, twelve numbers. (Plain numbers throughout: this runs on every triangle of every house.)
 */
function rectangle(P, i, R, o) {
  let a0 = -1, b0 = -1, a1 = -1, b1 = -1; // which corners of the first triangle are also corners of the second
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const p = i + a * 3, q = i + 9 + b * 3; if (Math.abs(P[p] - P[q]) < EPS && Math.abs(P[p + 1] - P[q + 1]) < EPS && Math.abs(P[p + 2] - P[q + 2]) < EPS) { if (a0 < 0) { a0 = a; b0 = b; } else if (a1 < 0 && a !== a0 && b !== b0) { a1 = a; b1 = b; } else return false; } }
  if (a1 < 0) return false; const d = i + a0 * 3, e = i + a1 * 3, p = i + (3 - a0 - a1) * 3, q = i + 9 + (3 - b0 - b1) * 3;
  const ux = P[p] - P[d], uy = P[p + 1] - P[d + 1], uz = P[p + 2] - P[d + 2], vx = P[q] - P[d], vy = P[q + 1] - P[d + 1], vz = P[q + 2] - P[d + 2], lu = Math.hypot(ux, uy, uz), lv = Math.hypot(vx, vy, vz); if (lu < 1e-4 || lv < 1e-4) return false;
  if (Math.abs(P[d] + ux + vx - P[e]) > EPS || Math.abs(P[d + 1] + uy + vy - P[e + 1]) > EPS || Math.abs(P[d + 2] + uz + vz - P[e + 2]) > EPS || Math.abs(ux * vx + uy * vy + uz * vz) > 1e-6 * lu * lv + 1e-9) return false; // four corners, all square
  const n = (k) => { const x1 = P[k + 3] - P[k], y1 = P[k + 4] - P[k + 1], z1 = P[k + 5] - P[k + 2], x2 = P[k + 6] - P[k], y2 = P[k + 7] - P[k + 1], z2 = P[k + 8] - P[k + 2]; return [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2]; }, A = n(i), B = n(i + 9), l = Math.hypot(A[0], A[1], A[2]); if (A[0] * B[0] + A[1] * B[1] + A[2] * B[2] <= 0) return false;
  const flip = (uy * vz - uz * vy) * A[0] + (uz * vx - ux * vz) * A[1] + (ux * vy - uy * vx) * A[2] < 0; R[o] = P[d]; R[o + 1] = P[d + 1]; R[o + 2] = P[d + 2]; R[o + 9] = A[0] / l; R[o + 10] = A[1] / l; R[o + 11] = A[2] / l;
  if (flip) { R[o + 3] = vx; R[o + 4] = vy; R[o + 5] = vz; R[o + 6] = ux; R[o + 7] = uy; R[o + 8] = uz; } else { R[o + 3] = ux; R[o + 4] = uy; R[o + 5] = uz; R[o + 6] = vx; R[o + 7] = vy; R[o + 8] = vz; }
  return true;
}
/** A box that the `k` rectangles (5 or 6) from triangle `t` on are the sides of: its three directions, where it starts and ends along each, and which side is missing. */
function boxAt(R, t, k) {
  const b = t * 12, lu = Math.hypot(R[b + 3], R[b + 4], R[b + 5]), lv = Math.hypot(R[b + 6], R[b + 7], R[b + 8]), ax = [[R[b + 3] / lu, R[b + 4] / lu, R[b + 5] / lu], [R[b + 6] / lv, R[b + 7] / lv, R[b + 8] / lv], [R[b + 9], R[b + 10], R[b + 11]]], lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], C = new Float64Array(k * 12);
  for (let j = 0; j < k; j++) { const r = (t + j * 2) * 12; for (let c = 0; c < 4; c++) { const x = R[r] - R[b] + (c & 1 ? R[r + 3] : 0) + (c & 2 ? R[r + 6] : 0), y = R[r + 1] - R[b + 1] + (c & 1 ? R[r + 4] : 0) + (c & 2 ? R[r + 7] : 0), z = R[r + 2] - R[b + 2] + (c & 1 ? R[r + 5] : 0) + (c & 2 ? R[r + 8] : 0); for (let q = 0; q < 3; q++) { const v = C[j * 12 + c * 3 + q] = x * ax[q][0] + y * ax[q][1] + z * ax[q][2]; if (v < lo[q]) lo[q] = v; if (v > hi[q]) hi[q] = v; } } }
  if (hi[0] - lo[0] < 1e-4 || hi[1] - lo[1] < 1e-4 || hi[2] - lo[2] < 1e-4) return null; let seen = 0;
  for (let j = 0; j < k; j++) {
    const c = j * 12, r = (t + j * 2) * 12; let q = -1; for (let m = 0; m < 12; m++) if (Math.abs(C[c + m] - lo[m % 3]) > EPS && Math.abs(C[c + m] - hi[m % 3]) > EPS) return null; // every corner is a corner of the box
    for (let a = 0; a < 3 && q < 0; a++) if (Math.abs(C[c + a] - C[c + 3 + a]) < EPS && Math.abs(C[c + a] - C[c + 6 + a]) < EPS && Math.abs(C[c + a] - C[c + 9 + a]) < EPS) q = a;
    if (q < 0) return null; const top = Math.abs(C[c + q] - hi[q]) < EPS, f = R[r + 9] * ax[q][0] + R[r + 10] * ax[q][1] + R[r + 11] * ax[q][2], bit = 1 << (q * 2 + top); if (Math.abs(f) < 0.999 || f > 0 !== top || seen & bit) return null; seen |= bit;
  }
  let missing = null; for (let m = 0; m < 6; m++) if (!(seen & (1 << m))) missing = m;
  return { o: [R[b], R[b + 1], R[b + 2]], ax, lo, hi, missing };
}
/** A box in a frame of its own choosing: `z` (one of its directions, either way) becomes the unit shape's own +z. */
function framed(box, z) {
  const { o, ax, lo, hi } = box, mid = [0, 1, 2].map((c) => o[c] + ax.reduce((s, a, q) => s + a[c] * (lo[q] + hi[q]) / 2, 0)), k = ax.findIndex((a) => Math.abs(dot(a, z)) > 0.999), i = (k + 1) % 3, j = (k + 2) % 3, y = cross(z, ax[i]), s = [hi[i] - lo[i], hi[j] - lo[j], hi[k] - lo[k]], b = [ax[i], y, z];
  return { o: mid.map((v, c) => v - (b[0][c] * s[0] + b[1][c] * s[1] + b[2][c] * s[2]) / 2), b, s };
}
/**
 * The rectangles and boxes of a run the compiler marked on a surface (OUTPUT.md, section 4), as shapesIn() gives them, by their first triangle. Nothing is looked
 * for: the i-th is the first, a corner and three edges, and i times the step. An `open` box has no side where its third edge starts.
 */
function marked(runs, to = new Map()) {
  for (const r of runs || []) for (let i = 0; i < r.count; i++) {
    const v = r.first.map((q, k) => q + r.step[k] * i), o = v.slice(0, 3), e = [v.slice(3, 6), v.slice(6, 9), v.slice(9, 12)], l = e.map(len), ax = e.map((q, k) => q.map((c) => c / l[k])), at = r.at + i * r.stride;
    if (r.shape === 'quad') { const turn = dot(cross(ax[0], ax[1]), ax[2]) < 0; to.set(at, { at, n: 2, shape: 'quad', o, b: turn ? [ax[1], ax[0], ax[2]] : ax, s: turn ? [l[1], l[0], 1] : [l[0], l[1], 1] }); continue; }
    const box = { o, ax, lo: [0, 0, 0], hi: l, missing: r.shape === 'open' ? 4 : null }; to.set(at, { at, n: SHAPES[r.shape].triangles, shape: r.shape, box, ...framed(box, ax[2]) });
  }
  return to;
}
/** Everything in a surface's triangles that is a whole rectangle or box, in the order it comes: { at, n, shape, o, b, s } with `at` the first triangle and `n` how many. What the compiler marked as a run is taken from the mark; the rest is found by its shape. */
function shapesIn(P, runs = null) {
  const out = [], T = P.length / 9, R = new Float64Array(T * 12), known = new Int8Array(T), is = (t) => known[t] || (known[t] = rectangle(P, t * 9, R, t * 12) ? 1 : -1), sides = (t, k) => { for (let j = 1; j < k; j++) if (is(t + j * 2) < 0) return null; return boxAt(R, t, k); }, given = marked(runs);
  for (let t = 0; t < T - 1;) {
    const m = given.get(t); if (m) { out.push(m); t += m.n; continue; }
    if (is(t) < 0) { t++; continue; }
    const six = t + 12 <= T && sides(t, 6), five = !six && t + 10 <= T && sides(t, 5), r = t * 12;
    if (six) { out.push({ at: t, n: 12, shape: 'box', box: six, ...framed(six, six.ax[2]) }); t += 12; continue; }
    if (five) { const q = five.missing >> 1, z = five.ax[q].map((v) => (five.missing & 1 ? -v : v)); out.push({ at: t, n: 10, shape: 'open', box: five, ...framed(five, z) }); t += 10; continue; }
    const lu = Math.hypot(R[r + 3], R[r + 4], R[r + 5]), lv = Math.hypot(R[r + 6], R[r + 7], R[r + 8]); out.push({ at: t, n: 2, shape: 'quad', o: [R[r], R[r + 1], R[r + 2]], b: [[R[r + 3] / lu, R[r + 4] / lu, R[r + 5] / lu], [R[r + 6] / lv, R[r + 7] / lv, R[r + 8] / lv], [R[r + 9], R[r + 10], R[r + 11]]], s: [lu, lv, 1] }); t += 2;
  }
  return out;
}
/** A box that stands upright: how high its foot and head are, its middle, and its two level directions with half its size along each. Null for any other. */
function upright(box) {
  const { o, ax, lo, hi } = box, k = ax.findIndex((a) => Math.abs(a[1]) > 0.9999); if (k < 0) return null; const i = (k + 1) % 3, j = (k + 2) % 3;
  return { y: [o[1] + ax[k][1] * lo[k], o[1] + ax[k][1] * hi[k]].sort((a, b) => a - b), mid: [0, 1, 2].map((c) => o[c] + ax[i][c] * (lo[i] + hi[i]) / 2 + ax[j][c] * (lo[j] + hi[j]) / 2), u: ax[i], v: ax[j], hu: (hi[i] - lo[i]) / 2, hv: (hi[j] - lo[j]) / 2 };
}
/**
 * The top or the bottom of a box that lies flat against another box cannot be seen, and is left out: a baluster between
 * its two rails keeps its four sides only, a third fewer triangles. Only boxes that stand upright are looked at.
 */
function hideCovered(items) {
  const up = [0, 1, 0], solids = items.filter((it) => it.box).map((it) => ({ it, ...upright(it.box) })).filter((s) => s.y);
  const within = (a, b) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([p, q]) => { const c = [a.mid[0] + a.u[0] * a.hu * p + a.v[0] * a.hv * q - b.mid[0], 0, a.mid[2] + a.u[2] * a.hu * p + a.v[2] * a.hv * q - b.mid[2]]; return Math.abs(dot(c, b.u)) <= b.hu + 1e-4 && Math.abs(dot(c, b.v)) <= b.hv + 1e-4; });
  const byFoot = new Map(), byHead = new Map(), key = (y) => Math.round(y * 2000); for (const s of solids) { for (const [m, y] of [[byFoot, s.y[0]], [byHead, s.y[1]]]) { const q = key(y); if (!m.has(q)) m.set(q, []); m.get(q).push(s); } }
  const near = (m, y) => [key(y) - 1, key(y), key(y) + 1].flatMap((q) => m.get(q) || []).filter((s) => Math.abs((m === byFoot ? s.y[0] : s.y[1]) - y) < 2e-4);
  for (const a of solids) {
    const top = near(byFoot, a.y[1]).some((b) => b !== a && within(a, b)), foot = near(byHead, a.y[0]).some((b) => b !== a && within(a, b)), it = a.it, gone = it.box.missing === null ? null : it.box.ax[it.box.missing >> 1].map((v) => (it.box.missing & 1 ? v : -v))[1]; // which way the side it never had faces: up, down or level
    if ((top && foot && gone === null) || (gone !== null && Math.abs(gone) > 0.9 && (gone > 0 ? foot : top))) Object.assign(it, { shape: 'tube' }, framed(it.box, up));
    else if (gone === null && (top || foot)) Object.assign(it, { shape: 'open' }, framed(it.box, top ? [0, -1, 0] : up));
  }
}
function turnOf(b) { // the turn that takes the unit's own x, y and z to the three directions of `b`, as x, y, z, w
  const [m00, m10, m20] = b[0], [m01, m11, m21] = b[1], [m02, m12, m22] = b[2], tr = m00 + m11 + m22;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; return [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4]; }
  if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; return [s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
  if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; return [(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s]; }
  const s = Math.sqrt(1 + m22 - m00 - m11) * 2; return [(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s];
}

const PLACE = 44; // bytes for one place: where, which way round, how big, what color
const SAVES = Object.fromEntries(Object.entries(SHAPES).map(([k, u]) => [k, u.positions.byteLength + u.normals.byteLength + u.colors.byteLength + u.indices.byteLength - PLACE])); // what a place saves over the same corners in a mesh
const sizeOf = (o) => [o.positions, o.normals, o.uvs, o.colors, o.indices, o.translations, o.rotations, o.scales].reduce((s, a) => s + (a ? a.byteLength : 0), 0);
function summed(meshes, instances) {
  const shapes = new Set(instances.map((i) => i.shape)), drawn = meshes.reduce((s, m) => s + m.triangles, 0) + instances.reduce((s, i) => s + i.count * SHAPES[i.shape].triangles, 0);
  return { draws: meshes.length + instances.length, triangles: drawn, stored: meshes.reduce((s, m) => s + m.triangles, 0) + [...shapes].reduce((s, k) => s + SHAPES[k].triangles, 0), bytes: meshes.reduce((s, m) => s + sizeOf(m), 0) + instances.reduce((s, i) => s + sizeOf(i), 0) + [...shapes].reduce((s, k) => s + sizeOf(SHAPES[k]), 0) };
}

/**
 * One compiled house as the fewest meshes an engine needs.
 * @param {object} built  from compile()
 * @param {{pictures?: boolean, instances?: boolean, worth?: number, masonry?: 'shared'|'own', oneColor?: boolean, repeats?: number, baked?: boolean}} [o]  pictures false: no pictures
 *   at all, every surface in the color it has from far off, so the whole house is one mesh; instances false: the small
 *   things that repeat stay in the meshes; worth: how many bytes the places of one shape must save before they get a draw
 *   of their own (4096; 0 for a house that is going into a city, where every house's places share the draw); masonry: see
 *   toneOf() above; oneColor: a list of places for each color, for a file or an engine whose instances cannot each have a
 *   color (glTF); repeats: only what there are this many of in one shape, size and color is given a place, and the rest
 *   stays in the meshes (1: every box and rectangle there is); baked: the gain is multiplied into the corner colors, which
 *   stop at white, and every `gain` is 1: for an engine or a file whose materials cannot be lighter than white (glTF)
 * @returns {{meshes: object[], instances: object[], pictures: object, draws: number, triangles: number, stored: number, bytes: number, min: number[], max: number[]}}
 *   meshes: { name, picture, gain, metal, rough, positions, normals, uvs, colors, indices, triangles, min, max }, one for each
 *   picture; instances: { name, picture, gain, metal, rough, shape, count, translations, rotations, scales, colors }, the
 *   places of one of SHAPES; pictures: by name, { width, height, pixels, metres }. OUTPUT.md has the rest.
 */
export function pack(built, { pictures = true, instances = true, worth = 4096, masonry = 'shared', oneColor = false, repeats = 1, baked = false } = {}) {
  const bins = new Map(), binOf = (t) => { let b = bins.get(t.name); if (!b) bins.set(t.name, b = { tone: t, g: gather(!!t.picture), places: {} }); return b; }, work = [];
  for (const s of built.surfaces) { let tone = toneOf(s, { pictures, masonry }); if (baked && tone.gain !== 1) tone = { ...tone, color: tone.color.map((v) => Math.min(1, v * tone.gain)), gain: 1 }; const found = instances && !tone.picture ? shapesIn(s.position, s.runs) : []; work.push({ s, tone, found, bin: binOf(tone) }); }
  hideCovered(work.flatMap((w) => w.found));
  if (repeats > 1) for (const w of work) { const n = {}, k = (f) => `${f.shape} ${f.s.map((v) => Math.round(v * 1000))}`; for (const f of w.found) n[k(f)] = (n[k(f)] || 0) + 1; w.found = w.found.filter((f) => n[k(f)] >= repeats); }
  const saved = {}, listOf = (tone, f, c) => `${tone.name} ${f.shape}${oneColor ? ` ${c}` : ''}`; for (const w of work) { const k = word(w.tone.color); for (const f of w.found) saved[listOf(w.tone, f, k)] = (saved[listOf(w.tone, f, k)] || 0) + SAVES[f.shape]; }
  for (const { s, tone, found, bin } of work) {
    const P = s.position, N = s.normal, U = s.uv, c = word(tone.color), [mw, mh] = tone.per, T = P.length / 9; let next = 0;
    for (let t = 0; t < T; t++) {
      const f = found[next]; if (f && f.at === t && saved[listOf(tone, f, c)] >= worth) { (bin.places[oneColor ? `${f.shape} ${c}` : f.shape] ||= []).push(f.o, turnOf(f.b), f.s, c); t += f.n - 1; next++; continue; } if (f && f.at === t) next++;
      for (let i = t * 3; i < t * 3 + 3; i++) bin.g.add(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], tone.picture ? U[i * 2] / mw : 0, tone.picture ? U[i * 2 + 1] / mh : 0, c);
    }
  }
  const meshes = [], placed = [], shown = {}, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity], reach = (p) => { for (let q = 0; q < 3; q++) { if (p[q] < min[q]) min[q] = p[q]; if (p[q] > max[q]) max[q] = p[q]; } };
  for (const { tone, g, places } of bins.values()) {
    const head = { name: tone.name, picture: tone.picture ? tone.name : null, gain: tone.gain, metal: tone.finish[0], rough: tone.finish[1] }; if (tone.picture) shown[tone.name] = { width: tone.picture.width, height: tone.picture.height, pixels: tone.picture.pixels, metres: tone.picture.metres };
    if (g.corners) { const m = { ...head, ...g.done() }; meshes.push(m); reach(m.min); reach(m.max); }
    for (const [k, l] of Object.entries(places)) {
      const n = l.length / 4, shape = k.split(' ')[0], it = { ...head, shape, count: n, translations: new Float32Array(n * 3), rotations: new Float32Array(n * 4), scales: new Float32Array(n * 3), colors: new Uint8Array(n * 4) };
      for (let i = 0; i < n; i++) { const [o, r, s, c] = l.slice(i * 4, i * 4 + 4); it.translations.set(o, i * 3); it.rotations.set(r, i * 4); it.scales.set(s, i * 3); it.colors.set([c & 255, (c >>> 8) & 255, (c >>> 16) & 255, 255], i * 4); }
      placed.push(it); eachCorner(it, reach);
    }
  }
  return { meshes, instances: placed, pictures: shown, ...summed(meshes, placed), min, max };
}
/** Calls `f` with every corner of every box or rectangle of one list of places, where it ends up. */
function eachCorner(it, f) {
  const M = matrices(it), z = it.shape === 'quad' ? [0] : [0, 1];
  for (let i = 0; i < it.count; i++) { const m = M.subarray(i * 16, i * 16 + 16); for (const x of [0, 1]) for (const y of [0, 1]) for (const k of z) f([m[0] * x + m[4] * y + m[8] * k + m[12], m[1] * x + m[5] * y + m[9] * k + m[13], m[2] * x + m[6] * y + m[10] * k + m[14]]); }
}
/**
 * The places of an instanced shape as 4x4 matrices, sixteen numbers each, a column at a time (the order three.js, WebGL,
 * Unity's Matrix4x4 and glTF keep): the unit shape is stretched, then turned, then moved.
 */
export function matrices({ count, translations: T, rotations: R, scales: S }) {
  const out = new Float32Array(count * 16);
  for (let i = 0; i < count; i++) {
    const x = R[i * 4], y = R[i * 4 + 1], z = R[i * 4 + 2], w = R[i * 4 + 3], sx = S[i * 3], sy = S[i * 3 + 1], sz = S[i * 3 + 2], o = i * 16;
    out[o] = (1 - 2 * (y * y + z * z)) * sx; out[o + 1] = 2 * (x * y + z * w) * sx; out[o + 2] = 2 * (x * z - y * w) * sx;
    out[o + 4] = 2 * (x * y - z * w) * sy; out[o + 5] = (1 - 2 * (x * x + z * z)) * sy; out[o + 6] = 2 * (y * z + x * w) * sy;
    out[o + 8] = 2 * (x * z + y * w) * sz; out[o + 9] = 2 * (y * z - x * w) * sz; out[o + 10] = (1 - 2 * (x * x + y * y)) * sz;
    out[o + 12] = T[i * 3]; out[o + 13] = T[i * 3 + 1]; out[o + 14] = T[i * 3 + 2]; out[o + 15] = 1;
  }
  return out;
}
/** Every triangle a packed house draws, three corners of three numbers each, with the instanced shapes put in their places: for measuring and for tests, not for drawing. */
export function unpacked(p) {
  const out = [];
  for (const m of p.meshes) for (const i of m.indices) out.push(m.positions[i * 3], m.positions[i * 3 + 1], m.positions[i * 3 + 2]);
  for (const it of p.instances) { const u = SHAPES[it.shape], M = matrices(it); for (let k = 0; k < it.count; k++) { const m = M.subarray(k * 16, k * 16 + 16); for (const i of u.indices) { const x = u.positions[i * 3], y = u.positions[i * 3 + 1], z = u.positions[i * 3 + 2]; out.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]); } } }
  return out;
}

// ---- the mass: the least a house can be and still be that house from far off
const SPOTS = [[1 / 3, 1 / 3, 1 / 3], [0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6]]; // where on a triangle its color is asked for
const LEAST = 0.6; // a band of another color on a wall that is lower than this, in metres, goes with the band beside it: the mass is for a house too far off to tell its windows apart
const LIES = MATERIALS.laid; // how high the compiler lays each kind of ground, so that one shows over another
// The compiler's pointed tree has nine sides and its shrub seven, and neither reaches its full width on every side: how
// much of it each reaches toward +x, +z, -x and -z of the plan, so that the mass is as wide as they are and no wider.
const NINE = [Math.sin(4 * Math.PI / 9), Math.cos(Math.PI / 9), Math.sin(4 * Math.PI / 9), 1], SEVEN = [1, Math.sin(4 * Math.PI / 7), Math.cos(Math.PI / 7), Math.sin(4 * Math.PI / 7)];
const most = (votes) => [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
/** The top of a wall along its foot, as [metres along, height] at each place its slope changes. */
function crest(part, a, b, L) {
  const N = 48, h = (t) => part.height(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), ys = Array.from({ length: N + 1 }, (_, i) => h(i / N)), keep = new Set([0, N]);
  (function split(i, j) { let far = 0, at = -1; for (let k = i + 1; k < j; k++) { const d = Math.abs(ys[k] - (ys[i] + (ys[j] - ys[i]) * (k - i) / (j - i))); if (d > far) { far = d; at = k; } } if (far > 0.015) { keep.add(at); split(i, at); split(at, j); } })(0, N);
  return [...keep].sort((p, q) => p - q).map((k) => {
    let t = k / N; if (k > 1 && k < N - 1) { const l = ys[k - 1] - ys[k - 2], r = ys[k + 2] - ys[k + 1], x = ((ys[k + 1] - r * (k + 1)) - (ys[k - 1] - l * (k - 1))) / (l - r); if (Math.abs(l - r) > 1e-9 && x > k - 1 && x < k + 1) t = x / N; } // the peak is where the straight runs on either side of it meet
    return [t * L, h(t)];
  });
}
/**
 * A wall from `foot` to `high` as bands of one color each, lowest first, as [from, to, color]: `row(y)` says what color
 * most of the wall has at one height. A tall foundation, a band of brick under stucco and a gable in a material of its
 * own each come out as a band; one lower than LEAST goes with its taller neighbour. `snap`: a height (the eave) a band's edge is put on exactly when it is found there.
 */
function bands(row, foot, high, snap) {
  const few = Math.max(1, Math.ceil((high - foot) / 0.5)), first = Array.from({ length: few }, (_, k) => row(foot + (k + 0.5) * (high - foot) / few)).filter((c) => c !== null);
  if (first.every((c) => c === first[0])) return [[foot, high, first[0] ?? null]]; // most walls are one color from top to bottom, and a look every half metre shows it: no band of LEAST or more fits between two looks
  const K = Math.min(60, Math.max(1, Math.ceil((high - foot) / 0.2))), h = (high - foot) / K, rows = Array.from({ length: K }, (_, k) => row(foot + (k + 0.5) * h)), runs = [];
  rows.forEach((c, k) => { const last = runs.at(-1); if (last && (c === null || last.c === null || c === last.c)) { last.to = k + 1; last.c ??= c; } else runs.push({ from: k, to: k + 1, c }); }); // a height with nothing at it goes with what is under it
  for (;;) { // the lowest band of all goes first, so that two low ones are not put together to outweigh a tall one
    const i = runs.reduce((m, r, k) => (r.to - r.from < runs[m].to - runs[m].from ? k : m), 0); if (runs.length < 2 || (runs[i].to - runs[i].from) * h > LEAST - 1e-6) break;
    const lo = runs[i - 1], hi = runs[i + 1], into = !hi || (lo && lo.to - lo.from >= hi.to - hi.from) ? lo : hi; into.from = Math.min(into.from, runs[i].from); into.to = Math.max(into.to, runs[i].to); runs.splice(i, 1);
    for (let k = runs.length - 1; k > 0; k--) if (runs[k].c === runs[k - 1].c) { runs[k - 1].to = runs[k].to; runs.splice(k, 1); }
  }
  const edges = runs.slice(1).map((r, i) => { // where one band ends and the next begins, to a millimetre
    const k = r.from, under = runs[i].c; let y = foot + k * h;
    if (rows[k - 1] === under && rows[k] === r.c) { let lo = y - h / 2, hi = y + h / 2; for (let q = 0; q < 8; q++) { const m = (lo + hi) / 2; if (row(m) === r.c) hi = m; else lo = m; } y = (lo + hi) / 2; }
    return Math.abs(y - snap) < 0.02 ? snap : y;
  });
  return runs.map((r, i) => [i ? edges[i - 1] : foot, i < edges.length ? edges[i] : high, r.c]);
}
/**
 * A house as its walls and roofs alone, in the colors the whole house has there: one mesh without pictures, a few dozen
 * triangles, for a house that is a handful of pixels high. It is made from compile()'s `parts` (walls under each roof,
 * the pieces of each roof), `floors` and `flights` (a porch floor, steps as a ramp) and `plants` (a tree as eight
 * triangles, a hedge as a box, a fence as a sheet, a lawn or a drive as two), and from `chimneys` and `boxes`, which are
 * drawn where they stand above the roofs or apart from them. A roof has the color of its part's `roofing`. A wall has one
 * color for each band of its height (a foundation, a band of brick, a gable's own cladding; windows and doors apart), and
 * that is still looked for in the surfaces, as the color most of the house has at each place: where the surfaces have
 * nothing, the wall has the color of its part's `walls`.
 * @param {object} built  from compile(), at any detail; a copy made through JSON will do, since each part's `form` says
 *   what its `height` was
 * @returns {object}  as pack() gives, with one mesh named 'mass'
 */
export function mass(built) {
  const tone = (m) => word(average({ kind: m.kind ?? m.material, color: m.color, ...(m.joint ? { joint: m.joint } : {}), ...(m.mix ? { mix: m.mix } : {}) })), parts = built.parts.map((p) => (typeof p.height === 'function' ? p : { ...p, height: heightOver(p.form) }));
  const { x: cx, z: cz } = built.center, g = gather(false), out = ([x, y, z]) => [x - cx, y, cz - z], closed = parts.filter((p) => !p.open), roofed = parts.filter((p) => p.planes.length);
  const skin = new Map(), facing = (x, y, z) => ((Math.round(x * 200) + 200) * 401 + Math.round(y * 200) + 200) * 401 + Math.round(z * 200) + 200; // the house's larger triangles, by the way they face
  // What may stand above the roofs or apart from them, as the compiler lists it: a chimney, as high as its cap and its pots stand, and a box in the plan.
  const square = (e) => e.plan || [[e.x, e.z], [e.x + e.w, e.z], [e.x + e.w, e.z + e.d], [e.x, e.z + e.d]], middle = (l) => [l.reduce((s, p) => s + p[0], 0) / l.length, l.reduce((s, p) => s + p[1], 0) / l.length], span = ([a, b, , d]) => [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(d[0] - a[0], d[1] - a[1])]; // the corners of a thing in the plan, turned if it is; their middle; how wide and deep a rectangle is
  const boxes = [...built.chimneys.map((c) => ({ plan: square(c), y: [c.base, c.cap ? c.cap.top : c.top], head: Math.max(c.cap ? c.cap.top : c.top, ...c.pots.map((p) => p.top)), color: tone(c) })), ...built.boxes.map((b) => ({ plan: square(b), y: [b.base, b.top], head: b.top, color: tone(b) }))].filter((b) => span(b.plan).every((v) => v >= 0.3 - 1e-9));
  for (const s of built.surfaces) {
    const color = word(average(s)), P = s.position;
    for (let i = 0; i < P.length; i += 9) { const x1 = P[i + 3] - P[i], y1 = P[i + 4] - P[i + 1], z1 = P[i + 5] - P[i + 2], x2 = P[i + 6] - P[i], y2 = P[i + 7] - P[i + 1], z2 = P[i + 8] - P[i + 2], nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2, l = Math.hypot(nx, ny, nz); if (l < 0.04) continue; const k = facing(nx / l, ny / l, nz / l); let list = skin.get(k); if (!list) skin.set(k, list = []); list.push(P[i], P[i + 1], P[i + 2], P[i + 3], P[i + 4], P[i + 5], P[i + 6], P[i + 7], P[i + 8], color, s.kind === 'glass' ? 1 : 0); }
  }
  /** What lies on one flat face of the house: the triangles that face `N` and are no more than 4 mm behind the plane through `p` and no more than `proud` before it, the outermost first. On a wall that is its foundation, its windows with their frames, its doors and shutters; on a roof, the roof. */
  const lying = (p, N, proud) => { const l = skin.get(facing(N[0], N[1], N[2])) || [], order = []; for (let i = 0; i < l.length; i += 11) { const off = (l[i] - p[0]) * N[0] + (l[i + 1] - p[1]) * N[1] + (l[i + 2] - p[2]) * N[2]; if (off >= -0.004 && off <= proud) order.push([off, i]); } return { l, N, order: order.sort((a, b) => b[0] - a[0]) }; };
  const holds = ({ l, N }, i, off, p) => { // whether the triangle at `i` lies over the place `p` of the plane
    const x = p[0] + N[0] * off, y = p[1] + N[1] * off, z = p[2] + N[2] * off; let within = true;
    for (let a = 0; a < 9 && within; a += 3) { const b = (a + 3) % 9, ex = l[i + b] - l[i + a], ey = l[i + b + 1] - l[i + a + 1], ez = l[i + b + 2] - l[i + a + 2], qx = x - l[i + a], qy = y - l[i + a + 1], qz = z - l[i + a + 2]; within = (ey * qz - ez * qy) * N[0] + (ez * qx - ex * qz) * N[1] + (ex * qy - ey * qx) * N[2] > -1e-9; }
    return within;
  };
  /** The color the house shows at a place on one of its faces: that of the outermost thing lying there. Null when there is nothing. */
  const colorAt = (on, p) => { for (const [off, i] of on.order) if (holds(on, i, off, p)) return on.l[i + 9]; return null; };
  /**
   * The color of a wall itself at a place: of the outermost thing that lies flat on it there (a foundation, a band, a
   * gable's own boards, or else the wall), whatever hangs before that. Windows and doors are no part of it: under a pane
   * of glass it is the wall behind, since from far off a window is drawn as two flat sheets on the wall.
   */
  const wallAt = (on, p) => {
    let k = on.flush.findIndex(([off, i]) => holds(on, i, off, p)); if (k < 0) return null; const own = on.l[on.flush[k][1] + 9]; if (!on.panes.some(([off, i]) => holds(on, i, off, p))) return own;
    let last = own; for (k++; k < on.flush.length; k++) if (holds(on, on.flush[k][1], on.flush[k][0], p)) last = on.l[on.flush[k][1] + 9]; return last;
  };
  /** A wall's plane for wallAt(): what lies flat on it, the outermost first, and the panes of glass before it. */
  const wallOn = (p, N) => { const on = lying(p, N, 0.1), pane = ([off, i]) => on.l[i + 10] === 1 && off > 0.004; return { ...on, panes: on.order.filter(pane), flush: on.order.filter((q) => !pane(q) && q[0] <= 0.025) }; };
  /** The color most of a flat face has: `pts` its corners, `tris` the triangles between them, `N` the way it faces. Null when the house has nothing there. */
  const tint = (pts, tris, N) => { const on = lying(pts[0], N, 0.016), votes = new Map(); for (const [i, j, k] of tris) { const A = pts[i], B = pts[j], C = pts[k], w = len(cross(sub(B, A), sub(C, A))); for (const [p, q, r] of SPOTS) { const c = colorAt(on, [A[0] * p + B[0] * q + C[0] * r, A[1] * p + B[1] * q + C[1] * r, A[2] * p + B[2] * q + C[2] * r]); if (c !== null) votes.set(c, (votes.get(c) || 0) + w); } } return most(votes); };
  let usual = word([0.5, 0.5, 0.5]); // what a face is given that the house has nothing on: the color of the face before it
  const face = (pts, tris, N, color = tint(pts, tris, N)) => { if (color === null) color = usual; else usual = color; for (const [i, j, k] of tris) { const A = pts[i], B = pts[j], C = pts[k], turn = dot(cross(sub(B, A), sub(C, A)), N) < 0; for (const p of turn ? [A, C, B] : [A, B, C]) g.add(p[0], p[1], p[2], N[0], N[1], N[2], 0, 0, color); } return color; };
  const stands = (Q, x, z) => inside(Q.plan, x, z) && !(Q.courts || []).some((h) => inside(h, x, z)); // whether a place is in a part: in its plan and in none of its courtyards
  const within = (x, z, y, but) => closed.some((Q) => Q !== but && Q.base < y && stands(Q, x, z) && Q.height(x, z) > y), roofAt = (x, z) => Math.max(-Infinity, ...roofed.filter((Q) => stands(Q, x, z)).map((Q) => Q.height(x, z)));
  /** An upright piece of wall over the plan from `a` to `b`, facing `n`, with the corners `shape` as [metres along, height]. */
  const wall = (a, b, n, shape) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [shape.map(([s, y]) => out([a[0] + (b[0] - a[0]) * s / L, y, a[1] + (b[1] - a[1]) * s / L])), cut(shape), [n[0], 0, -n[1]]]; };
  for (const p of parts) {
    for (const plane of p.planes) { const pts = plane.map(out), tris = cut(plane.map((q) => [q[0], q[2]])); if (!tris.length) continue; const [i, j, k] = tris[0], n = cross(sub(pts[j], pts[i]), sub(pts[k], pts[i])), l = len(n) * Math.sign(n[1] || 1); face(pts, tris, n.map((v) => v / l), p.roofing ? tone(p.roofing) : undefined); }
    if (!p.planes.length) continue; // a deck: its floor is among the floors
    for (const ring of [p.plan, ...(p.courts || [])]) ring.forEach((a, i) => { // its walls, and those round each of its courtyards
      const b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], tops = crest(p, a, b, L), low = Math.min(...tops.map((t) => t[1])), high = Math.max(...tops.map((t) => t[1]));
      if (p.open && high - low < 0.3) return; const foot = p.open ? low - 0.18 : p.base, at = (s) => [a[0] + (b[0] - a[0]) * s + n[0] * 0.03, a[1] + (b[1] - a[1]) * s + n[1] * 0.03], top = (s) => p.height(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s); // under an open roof only its gable is filled in
      if ([0.25, 0.5, 0.75].every((s) => [0.5, 0.92].every((k) => within(...at(s), foot + (top(s) - foot) * k, p)))) return; // it stands inside another part
      const shape = [[0, foot], [L, foot], ...[...tops].reverse()].map(([s, y]) => [s, Math.max(y, foot)]), N = [n[0], 0, -n[1]], on = wallOn(out([a[0], foot, a[1]]), N);
      const tall = Array.from({ length: 9 }, (_, k) => top((k + 0.5) / 9)), row = (y) => { const votes = new Map(); for (let k = 0; k < 9; k++) { const s = (k + 0.5) / 9; if (tall[k] < y + 0.01) continue; const c = wallAt(on, out([a[0] + (b[0] - a[0]) * s, y, a[1] + (b[1] - a[1]) * s])); if (c !== null) votes.set(c, (votes.get(c) || 0) + 1); } return most(votes); }; // what most of the wall is made of at one height
      const all = high - foot > 0.02 ? bands(row, foot, high, p.eave) : [[foot, high, null]];
      const own = p.walls || p.gable; // what the wall is made of, for a place where the surfaces show nothing
      for (const [y0, y1, color] of all) { const piece = all.length > 1 ? clip(clip(shape, 0, 1, -y0), 0, -1, y1) : shape; if (piece.length) face(...wall(a, b, n, piece), color ?? (own ? tone(own) : null)); }
    });
  }
  const sides = (plan, y0, y1, color) => { // a thing standing on its plan, whatever shape that has: its top and whichever of its sides can be seen
    face(plan.map(([x, z]) => out([x, y1, z])), plan.length === 4 ? [[0, 1, 2], [0, 2, 3]] : cut(plan), [0, 1, 0], color);
    plan.forEach((a, i) => { const b = plan[(i + 1) % plan.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; if (L > 1e-6 && !within((a[0] + b[0]) / 2 + n[0] * 0.03, (a[1] + b[1]) / 2 + n[1] * 0.03, (y0 + y1) / 2, null)) face(...wall(a, b, n, [[0, y0], [L, y0], [L, y1], [0, y1]]), color); });
  };
  for (const f of built.floors) if (f.top - f.base > 0.02 && f.w > 0.02 && f.d > 0.02) sides(square(f), f.base, f.top);
  for (const f of built.flights) { // steps, as the ramp their edges lie on
    const run = (f.steps - 1) * f.tread, low = f.top - f.riser * (f.steps - 1), t = [-f.n[1], f.n[0]], at = (s, o, y) => out([f.x + t[0] * s * f.width / 2 + f.n[0] * o, y, f.z + t[1] * s * f.width / 2 + f.n[1] * o]), N = (v) => [v[0], v[1], -v[2]], slope = Math.hypot(run, f.top - low), tread = at(0, run - f.tread / 2, low);
    const color = colorAt(lying(tread, [0, 1, 0], 0.016), tread) ?? usual; face([at(-1, 0, f.top), at(1, 0, f.top), at(1, run, low), at(-1, run, low)], [[0, 1, 2], [0, 2, 3]], N([f.n[0] * (f.top - low) / slope, run / slope, f.n[1] * (f.top - low) / slope]), color);
    face([at(-1, run, f.base), at(1, run, f.base), at(1, run, low), at(-1, run, low)], [[0, 1, 2], [0, 2, 3]], N([f.n[0], 0, f.n[1]]), color); for (const s of [-1, 1]) face([at(s, 0, f.base), at(s, run, f.base), at(s, run, low), at(s, 0, f.top)], [[0, 1, 2], [0, 2, 3]], N([t[0] * s, 0, t[1] * s]), color);
  }
  // What stands above the roofs or apart from them: chimneys and boxes, from their lists. A box that is a floor is drawn with the floors, once.
  const over = (list, b, high) => list.some((f) => Math.abs(high(f) - b.y[1]) < 0.03 && inside(square(f), ...middle(b.plan)));
  for (const b of boxes.filter((b) => !over(built.floors, b, (f) => f.top) && b.y[1] >= roofAt(...middle(b.plan)) + 0.2)) {
    const C = b.plan.map(([x, z]) => [x - cx, cz - z]), mid = middle(C), under = [mid, ...C].map((c) => roofAt(c[0] + cx, cz - c[1])).filter(Number.isFinite), y1 = b.head, low = under.length ? Math.max(b.y[0], Math.min(...under) - 0.1) : b.y[0], y0 = low < y1 ? low : b.y[0]; // it starts where it comes out of the roof it stands in (one that only has a roof's edge over a corner stands free, from its own foot)
    face(C.map(([x, z]) => [x, y1, z]), [[0, 1, 2], [0, 2, 3]], [0, 1, 0], b.color);
    C.forEach((p, i) => { const q = C[(i + 1) % 4], m = [(p[0] + q[0]) / 2 - mid[0], (p[1] + q[1]) / 2 - mid[1]], l = Math.hypot(m[0], m[1]); face([[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], [[0, 1, 2], [0, 2, 3]], [m[0] / l, 0, m[1] / l], b.color); });
  }
  // The yard, from `plants`, each thing on the ground as high as its `y` says it lies there. A round crown is a pointed top and bottom on a square, a pointed one a pyramid.
  const crown = (x, z, [xp, zp, xn, zn], y0, y1, cone, color, u = [1, 0], v = [0, 1]) => { // xp, zp, xn, zn: how far it reaches toward +x, +z, -x and -z of the plan (or along `u` and `v`, the ways a turned thing's width and depth run)
    const y = cone ? y0 : (y0 + y1) / 2, ring = [[xp, 0], [0, zp], [-xn, 0], [0, -zn]].map(([p, q]) => out([x + u[0] * p + v[0] * q, y, z + u[1] * p + v[1] * q])), tips = cone ? [out([x, y1, z])] : [out([x, y1, z]), out([x, y0, z])], mid = out([x, y, z]);
    for (const tip of tips) ring.forEach((p, i) => { const q = ring[(i + 1) % 4], n = cross(sub(q, p), sub(tip, p)), m = [(p[0] + q[0] + tip[0]) / 3 - mid[0], (p[1] + q[1] + tip[1]) / 3 - mid[1], (p[2] + q[2] + tip[2]) / 3 - mid[2]], l = len(n) * (dot(n, m) < 0 ? -1 : 1); face([p, q, tip], [[0, 1, 2]], n.map((v) => v / l), color); });
  };
  for (const t of built.plants) {
    const color = word(rgb(t.color));
    const y = Array.isArray(t.y) ? t.y : [t.y, t.y];
    if (t.kind === 'tree') { const r = t.canopy / 2, cone = t.shape === 'conical'; if (t.leaves !== 'bare') crown(t.x, t.z, (cone ? NINE : [1, 1, 1, 1]).map((v) => v * r), y[0] + t.trunk_h, y[0] + t.h, cone, color); } // (a bare tree is a trunk and twigs: nothing at this distance)
    else if (t.kind === 'shrub') { const P = square(t), [w, d] = span(P), dir = (a, b, l) => [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; crown(...middle(P), SEVEN.map((v, i) => v * (i % 2 ? d : w) / 2), y[0] - 0.05 * t.h, y[0] + 1.05 * t.h, false, color, dir(P[0], P[1], w), dir(P[0], P[3], d)); }
    else if (t.kind === 'hedge') sides(square(t), Math.min(0, y[0]), y[0] + t.h, color);
    else if (t.kind === 'fence') { // a sheet seen from either side, as far apart as its posts are thick and as high as they are
      const [x0, z0] = t.from, [x1, z1] = t.to, L = Math.hypot(x1 - x0, z1 - z0), n = [(z1 - z0) / L, -(x1 - x0) / L];
      for (const s of [0.05, -0.05]) face(...wall([x0 + n[0] * s, z0 + n[1] * s], [x1 + n[0] * s, z1 + n[1] * s], n.map((v) => v * Math.sign(s)), [[0, y[0]], [L, y[1]], [L, y[1] + t.h + 0.05], [0, y[0] + t.h + 0.05]]), color);
    } else if (LIES[t.kind]) { const P = square(t); face(P.map(([x, z]) => out([x, y[0] + LIES[t.kind], z])), P.length === 4 ? [[0, 1, 2], [0, 2, 3]] : cut(P), [0, 1, 0], color); }
  }
  const m = { name: 'mass', picture: null, gain: 1, metal: DULL[0], rough: DULL[1], ...g.done() };
  return { meshes: [m], instances: [], pictures: {}, ...summed([m], []), min: m.min, max: m.max };
}

// ---- the ladder: the same house at four levels, and how far off each will do
export const LEVELS = ['full', 'low', 'far', 'mass'];
// The widest thing each level leaves out that the level above it draws, in metres, from the sizes in compile.js. low: the
// teeth of a dentil frieze (glazing bars and balusters are 3 to 4 cm). far: the brackets under a porch roof and the peak
// of a window's hood (a roof's thickness is 16 cm, a window's frame stands 7 cm proud). mass: its windows and doors.
const LEFT_OUT = { full: 0, low: 0.09, far: 0.35 }, massError = (built) => Math.max(1, ...built.openings.map((o) => Math.min(o.w, o.h)));
/**
 * How far away a thing `error` metres wide is `pixels` wide on the screen. screen: the picture's height in pixels; fov:
 * the angle it takes in from top to bottom, in degrees. Beyond this a level that leaves the thing out differs by that
 * many pixels at one place, which is not the same as no difference: a row of balusters two pixels wide is a band of
 * another shade, and it goes in one step (OUTPUT.md, section 9, has what was measured). `pixels: 1` or a fade between
 * levels hides it.
 */
export const distanceFor = (error, { pixels = 2, screen = 1080, fov = 60 } = {}) => error * screen / (2 * Math.tan(fov * Math.PI / 360)) / pixels;
/**
 * @param {string} text  a .facade description
 * @param {object} [o]   pixels, screen and fov as for distanceFor(); packing: options for pack(); every other one goes to compile()
 * @returns {{level:string, built:object, packed:object, triangles:number, error:number, distance:number}[]}  full, low, far and
 *   mass, in that order: draw the last one whose `distance` (metres from the eye) the house is beyond
 */
export function ladder(text, { pixels, screen, fov, packing = {}, ...compiling } = {}) {
  const [full, low, far] = LEVELS.slice(0, 3).map((detail) => compile(text, { ...compiling, detail })), view = { ...(pixels && { pixels }), ...(screen && { screen }), ...(fov && { fov }) };
  return [['full', full], ['low', low], ['far', far], ['mass', low]].map(([level, built]) => { const packed = level === 'mass' ? mass(built) : pack(built, packing), error = level === 'mass' ? massError(built) : LEFT_OUT[level]; return { level, built, packed, triangles: packed.triangles, error, distance: distanceFor(error, view) }; });
}

// ---- many houses as few meshes
/**
 * A city in pieces of ground, each a few meshes: one for each picture, whatever is in it.
 * @param {{built?:object, packed?:object, x?:number, y?:number, z?:number, turn?:number}[]} houses  each a house from compile()
 *   (or already from pack() or mass(), or a rung of ladder()), where its middle goes, and how far it is turned about the
 *   upright, in radians: 0 leaves its front toward +z, a quarter turn (Math.PI / 2) puts it toward +x
 * @param {{chunk?: number, mass?: boolean, pictures?: boolean, instances?: boolean, masonry?: string}} [o]  chunk: the side of a
 *   piece of ground in metres (128; Infinity for one piece); mass: every house as its mass(); the rest as for pack()
 * @returns {{chunks: object[], pictures: object, draws: number, triangles: number, stored: number, bytes: number, houses: number}}
 *   chunks: { key, origin:[x,y,z], min, max, houses, meshes, instances, draws, triangles }, the meshes and instances as
 *   pack() gives them, measured from the chunk's `origin`
 * It throws when `chunk` is not more than 0, when a house has neither `built` nor `packed`, and when a place or a turn
 * is not a number.
 */
export function packMany(houses, { chunk = 128, mass: asMass = false, ...packing } = {}) {
  if (!(chunk > 0)) throw new Error(`packMany: chunk is the side of a piece of ground in metres, more than 0 (Infinity for one piece), not ${chunk}`);
  houses.forEach((h, i) => { if (!h || (!h.packed && !h.built)) throw new Error(`packMany: house ${i} has neither built (from compile()) nor packed (from pack() or mass())`); for (const k of ['x', 'y', 'z', 'turn']) if (h[k] !== undefined && !Number.isFinite(h[k])) throw new Error(`packMany: house ${i} has ${k} = ${h[k]}, which is not a number`); });
  const known = new Map(), packedOf = (h) => { if (h.packed) return h.packed; let p = known.get(h.built); if (!p) known.set(h.built, p = asMass ? mass(h.built) : pack(h.built, { worth: 0, ...packing })); return p; }, cells = new Map(), pictures = {};
  houses.forEach((h) => { const p = packedOf(h), x = h.x || 0, z = h.z || 0, i = Math.floor(x / chunk) || 0, j = Math.floor(z / chunk) || 0, key = `${i},${j}`; if (!cells.has(key)) cells.set(key, { key, origin: Number.isFinite(chunk) ? [(i + 0.5) * chunk, 0, (j + 0.5) * chunk] : [0, 0, 0], list: [] }); cells.get(key).list.push({ p, x, y: h.y || 0, z, turn: h.turn || 0 }); Object.assign(pictures, p.pictures); });
  const chunks = [...cells.values()].map(({ key, origin, list }) => {
    const sums = new Map(), sum = (k, head) => { let s = sums.get(k); if (!s) sums.set(k, s = { head, corners: 0, indices: 0, places: 0 }); return s; };
    for (const { p } of list) { for (const m of p.meshes) { const s = sum(m.name, m); s.corners += m.positions.length / 3; s.indices += m.indices.length; } for (const it of p.instances) sum(`${it.name} ${it.shape}`, it).places += it.count; }
    const made = new Map(); for (const [k, { head, corners, indices, places }] of sums) {
      const base = { name: head.name, picture: head.picture, gain: head.gain, metal: head.metal, rough: head.rough };
      made.set(k, head.shape ? { ...base, shape: head.shape, count: 0, translations: new Float32Array(places * 3), rotations: new Float32Array(places * 4), scales: new Float32Array(places * 3), colors: new Uint8Array(places * 4) }
        : { ...base, positions: new Float32Array(corners * 3), normals: new Float32Array(corners * 3), uvs: head.uvs ? new Float32Array(corners * 2) : null, colors: new Uint8Array(corners * 4), indices: corners > 65535 ? new Uint32Array(indices) : new Uint16Array(indices), triangles: indices / 3, min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity], n: 0, m: 0 });
    }
    for (const { p, x, y, z, turn } of list) {
      const c = Math.cos(turn), s = Math.sin(turn), dx = x - origin[0], dy = y - origin[1], dz = z - origin[2], half = [0, Math.sin(turn / 2), 0, Math.cos(turn / 2)];
      for (const m of p.meshes) {
        const t = made.get(m.name), n = m.positions.length / 3, P = m.positions, N = m.normals;
        for (let i = 0; i < n; i++) { const o = (t.n + i) * 3, px = P[i * 3] * c + P[i * 3 + 2] * s + dx, py = P[i * 3 + 1] + dy, pz = -P[i * 3] * s + P[i * 3 + 2] * c + dz; t.positions[o] = px; t.positions[o + 1] = py; t.positions[o + 2] = pz; t.normals[o] = N[i * 3] * c + N[i * 3 + 2] * s; t.normals[o + 1] = N[i * 3 + 1]; t.normals[o + 2] = -N[i * 3] * s + N[i * 3 + 2] * c; if (px < t.min[0]) t.min[0] = px; if (py < t.min[1]) t.min[1] = py; if (pz < t.min[2]) t.min[2] = pz; if (px > t.max[0]) t.max[0] = px; if (py > t.max[1]) t.max[1] = py; if (pz > t.max[2]) t.max[2] = pz; }
        if (t.uvs) t.uvs.set(m.uvs, t.n * 2); t.colors.set(m.colors, t.n * 4); for (let i = 0; i < m.indices.length; i++) t.indices[t.m + i] = m.indices[i] + t.n; t.n += n; t.m += m.indices.length;
      }
      for (const it of p.instances) {
        const t = made.get(`${it.name} ${it.shape}`), T = it.translations, R = it.rotations;
        for (let i = 0; i < it.count; i++) { const o = t.count + i, qx = R[i * 4], qy = R[i * 4 + 1], qz = R[i * 4 + 2], qw = R[i * 4 + 3]; t.translations[o * 3] = T[i * 3] * c + T[i * 3 + 2] * s + dx; t.translations[o * 3 + 1] = T[i * 3 + 1] + dy; t.translations[o * 3 + 2] = -T[i * 3] * s + T[i * 3 + 2] * c + dz; t.rotations[o * 4] = half[3] * qx + half[1] * qz; t.rotations[o * 4 + 1] = half[3] * qy + half[1] * qw; t.rotations[o * 4 + 2] = half[3] * qz - half[1] * qx; t.rotations[o * 4 + 3] = half[3] * qw - half[1] * qy; }
        t.scales.set(it.scales, t.count * 3); t.colors.set(it.colors, t.count * 4); t.count += it.count;
      }
    }
    const meshes = [], placed = [], min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity], reach = (p) => { for (let q = 0; q < 3; q++) { if (p[q] < min[q]) min[q] = p[q]; if (p[q] > max[q]) max[q] = p[q]; } };
    for (const t of made.values()) if (t.shape) { placed.push(t); eachCorner(t, reach); } else { delete t.n; delete t.m; meshes.push(t); reach(t.min); reach(t.max); }
    return { key, origin, min, max, houses: list.length, meshes, instances: placed, ...summed(meshes, placed) };
  });
  const all = summed(chunks.flatMap((c) => c.meshes), chunks.flatMap((c) => c.instances)); // (the unit shapes are counted once, not once a chunk)
  return { chunks, pictures, ...all, houses: houses.length };
}
