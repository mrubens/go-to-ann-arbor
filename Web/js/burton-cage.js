// The Baird instrument: one bourdon and 52 successively smaller bells.
// The castings and frame arrangement here are stylized. The lowest and
// heaviest bells can still be seen through the piers from the street.
import { X, Z, FLOOR, BELFRY, posts, CABIN, CABIN_ENTRY } from './burton-site.js';

import { batons } from './burton-keys.js';
const brass = { kind: 5 },
  shade = { kind: 1 },
  lamp = { kind: 2 };
const steel = 0x3d4444,
  edge = 0x63706e,
  wire = 0x6c6151,
  dark = 0x26221b;
export const bells = [];
const rows = [];
for (const [z, h, n] of [
  [2.45, 4.96, 3],
  [-2.56, 5.42, 3],
  [-3.24, 7.79, 4],
  [-1.08, 7.79, 5],
  [1.08, 7.79, 6],
  [3.24, 7.79, 8],
  [-2.49, 9.54, 9],
  [0, 9.54, 9],
  [2.49, 9.54, 6]
]) {
  const first = bells.length;
  const sizes = Array.from({ length: n }, (_, i) => 1.27 * 2 ** (-(first + i === 0 ? 0 : first + i + 1) / 14.8));
  const gap = (7.63 - 2 * sizes.reduce((a, b) => a + b, 0)) / n;
  let start = -3.815 + gap / 2;
  for (const radius of sizes) {
    const x = start + radius;
    const bottom = BELFRY + h - 0.21 - radius * 1.79;
    bells.push({ x, z, y: bottom, radius, number: bells.length });
    start += radius * 2 + gap;
  }
  rows.push({ z, level: BELFRY + h });
}

const ring = (n, x, y, z, r) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i * 2 * Math.PI) / n;
    return [x + r * Math.cos(a), y, z + r * Math.sin(a)];
  });

function cast({ m, box }, { x, y, z, radius: r, number: i }) {
  const n = i < 6 ? 26 : i < 15 ? 16 : i < 29 ? 12 : 9;
  const rz = (w, h) => ring(n, x, y + r * h, z, r * w);
  const gold = 0xc38b4a,
    mid = [0x937142, 0x947650, 0x917149, 0x7f6c45][i % 4];
  // Roll the rim inward and hollow the bell. A player below can
  // look straight up inside the skirt and see the clapper.
  const profile = [
    [0.15, 1.18, 0x3c2f21],
    [0.397, 1.13, 0x32281d],
    [0.473, 0.61, 0x33291b],
    [0.684, 0.157, 0x57422d],
    [0.822, 0, 0x655136],
    [1, 0.005, 0xaf8952],
    [0.99, 0.047, gold],
    [0.896, 0.105, mid],
    [0.82, 0.191, mid],
    [0.69, 0.388, mid],
    [0.589, 0.724, mid],
    [0.521, 1.19, mid],
    [0.541, 1.239, gold],
    [0.527, 1.265, mid],
    [0.42, 1.36, mid],
    [0.175, 1.416, mid],
    [0, 1.423, mid]
  ];
  if (i >= 21) {
    for (const j of [13, 12, 9, 7, 3, 1]) profile.splice(j, 1);
  }
  m.skin(
    profile.map(([w, h]) => rz(w, h)),
    profile.map((row) => row[2]),
    brass,
    true,
    true
  );
  if (i < 15) {
    for (const [h, w] of [
      [0.223, 0.807],
      [0.263, 0.781],
      [0.906, 0.572],
      [1.079, 0.548]
    ]) {
      m.skin([rz(w, h), rz(w - 0.004, h + 0.021)], i === 0 ? 0xcc9e56 : 0xb89463, brass, true, true);
    }
  }
  m.rod([x, y + 1.35 * r, z], [x, y + 1.81 * r, z], 0.139 * r, steel, shade, 8);
  const axis = (dy, a) => [x + a * r, y + dy * r, z];
  m.rod(axis(1.326, 0), axis(-0.183, 0.126), r * 0.032, 0x463529, shade, 5);
  const head = (w, h) => ring(i < 6 ? 12 : 7, x + 0.082 * r, y + r * h, z, r * w);
  m.skin(
    [head(0.03, 0.009), head(0.091, 0.082), head(0.104, 0.123), head(0.079, 0.199), head(0.028, 0.228)],
    0x523e2f,
    brass,
    true,
    true
  );
  if (i < 15) {
    for (const s of [-1, 1]) {
      box(
        x + s * r * 0.292 - 0.042,
        z - r * 0.094,
        x + s * r * 0.292 + 0.042,
        z + r * 0.094,
        y + 1.345 * r,
        y + 1.743 * r,
        steel
      );
      box(
        x + s * r * 0.292 - 0.062,
        z - r * 0.15,
        x + s * r * 0.292 + 0.062,
        z + r * 0.15,
        y + 1.391 * r,
        y + 1.425 * r,
        0x816d50
      );
    }
    box(x - r * 0.45, z - 0.113, x + r * 0.45, z + 0.113, y + 1.647 * r, y + 1.795 * r, steel);
  }
}

function frame({ box, m }) {
  for (const [x, z] of posts) {
    box(x - 0.157, z - 0.157, x + 0.157, z + 0.157, BELFRY, BELFRY + 0.16, edge);
    box(x - 0.065, z - 0.097, x + 0.065, z + 0.097, BELFRY + 0.16, BELFRY + 10.67, steel);
    for (const s of [-1, 1])
      box(x - 0.137, z + 0.114 * s - 0.017, x + 0.137, z + 0.114 * s + 0.017, BELFRY + 0.16, BELFRY + 10.69, edge);
  }
  for (const [i, { z, level: h }] of rows.entries()) {
    box(-4.056, z - 0.042, 4.056, z + 0.042, h - 0.19, h + 0.21, steel);
    for (const v of [-0.225, 0.18]) box(-4.07, z - 0.146, 4.07, z + 0.146, h + v, h + v + 0.049, edge);
    if (i < 2) for (const s of [-1, 1]) box(s * 4 - 0.11, -3.96, s * 4 + 0.11, 4, h - 0.15, h + 0.131, steel);
  }
  for (const h of [7.79, 9.54])
    for (const s of [-1, 1]) box(s * 4 - 0.112, -3.98, s * 4 + 0.112, 4, h + BELFRY - 0.174, h + BELFRY + 0.153, steel);
  for (const s of [-1, 1]) {
    box(s * 4 - 0.106, 3.804, s * 4 + 0.106, 4.016, BELFRY + 4.36, BELFRY + 10.68, edge);
    for (const q of [-1, 1]) {
      m.rod([s * 4, BELFRY + 2.9, 0.84], [s * 4, BELFRY + 4.982, 0.84 + q * 2.014], 0.064, edge, shade);
      m.rod([s * 4, BELFRY + 5.021, 0.84], [s * 4, BELFRY + 7.85, 0.84 + q * 2.653], 0.057, edge, shade);
      m.rod([s * 4, BELFRY + 7.824, 0.84], [s * 4, BELFRY + 9.555, 0.84 + q * 2.145], 0.048, edge, shade);
    }
  }
}

export function* hangBells(t) {
  frame(t);
  for (const bell of bells) {
    cast(t, bell);
    if (bell.number % 9 === 5) yield;
  }
}

// Large silhouettes only. Reuse the building's batch from the mall.
export function farBells(B) {
  const metal = [0.22, 0.17, 0.12];
  for (const { z, level } of rows.slice(0, 6))
    B.box(X - 4, X + 4, FLOOR + level - 0.23, FLOOR + level + 0.13, Z + z - 0.09, Z + z + 0.09, metal);
  for (const { x, y, z, radius: r } of bells.slice(0, 15)) {
    const w = (u, h) => ring(8, X + x, FLOOR + y + r * h, Z + z, r * u);
    const rows = [w(0.99, 0), w(0.59, 0.65), w(0.45, 1.37)];
    for (let i = 1; i < rows.length; i++)
      for (let j = 0; j < 8; j++) {
        const k = (j + 1) % 8;
        B.quad(B.room, rows[i - 1][j], rows[i][j], rows[i][k], rows[i - 1][k], [0.41, 0.315, 0.215]);
      }
  }
}

const walnut = 0x653718,
  oak = 0xaf6d38,
  honey = 0xd99048,
  gold = 0xc29057;

// A tapered handle with a rounded nose. Keep the grain aligned with
// the long axis while taking a different slice for neighbouring keys.
function baton(m, art, x, y, z, low, pitch) {
  const c = low ? [0xdfaf71, 0xe2b579, 0xd6a46a] : [0x854529, 0x81462b, 0x824227];
  const circles = [
    [-3.516, 0.017],
    [z - 0.135, 0.0215],
    [z - 0.047, 0.024],
    [z - 0.021, 0.0255],
    [z + 0.008, 0.024],
    [z + 0.015, 0.0225],
    [z + 0.019, 0.018],
    [z + 0.021, 0.011],
    [z + 0.022, 0.0001]
  ];
  const [u, v, w, h] = art.grain,
    offset = (((pitch * 19) % 13) / 13) * 0.21;
  const rings = circles.map(([p, r]) =>
    Array.from({ length: 14 }, (_, i) => {
      const a = (i * Math.PI) / 7;
      return [x + r * Math.cos(a), y + r * Math.sin(a), p];
    })
  );
  m.skin(rings, c[pitch % 3], { kind: 6 }, true, false, ([a, b, p]) => [
    u + (w * (p + 3.516)) / (z + 3.539),
    v + h * (0.395 + offset + (a - x) * 14)
  ]);
}

export function playingCabin({ m, plate, art, box, spans }) {
  const [a, b, c, d] = CABIN,
    e = CABIN_ENTRY / 2;
  const f = BELFRY;
  const block = (x, z, w, D, y, Y, col, finish) => box(x, z, w, D, y + f, Y + f, col, finish);

  // Glazed upper walls, oak panels below. The transmission comes up
  // through the roof from the back of the clavier.
  block(a, b, c, d, 2.46, 2.71, walnut);
  block(a + 0.16, b + 0.1, c - 0.16, d - 0.1, 2.441, 2.461, 0xf4d6ad);
  block(a - 0.112, b - 0.09, c + 0.112, d + 0.089, 2.709, 2.776, 0x5f605b);
  block(a, b, c, d, 0, 0.042, 0x6e4f3f);
  block(-1.04, -3.43, 1.04, -3.17, 2.336, 2.457, 0xf7d49e, lamp);
  for (const s of [-1, 1]) {
    const x = s < 0 ? a : c - 0.094;
    block(x, b, x + 0.094, d, 0.04, 0.935, oak);
    block(x - 0.035, b, x + 0.132, d, 0.88, 0.97, walnut);
    for (let i = 0; i < 5; i++) {
      const z = b + 0.041 + (i * (d - b - 0.1)) / 4;
      block(x, z - 0.045, x + 0.103, z + 0.046, 0.058, 2.483, walnut);
      if (i !== 4) block(x + 0.023, z + 0.057, x + 0.068, z + 0.967, 0.974, 1.045, honey);
    }
    block(x, b, x + 0.094, d, 2.098, 2.134, walnut);
    const p = s < 0 ? a : e,
      q = s < 0 ? -e : c;
    block(p, d - 0.117, q, d, 0.038, 0.89, oak);
    block(p, d - 0.136, q, d + 0.03, 0.89, 0.976, walnut);
    block(s * e - 0.044, d - 0.135, s * e + 0.044, d + 0.025, 0.036, 2.32, walnut);
  }
  block(a, b, c, b + 0.1, 0.04, 0.831, oak);
  block(a, d - 0.131, c, d + 0.043, 2.15, 2.549, walnut);
  plate(0, f + 2.337, d + 0.048, 0, 1, 2.44, 0.361, art.title);
  for (let i = -2; i <= 2; i++) block(0.91 * i - 0.041, b, 0.91 * i + 0.041, b + 0.089, 0.823, 2.478, walnut);
  block(a, b, c, b + 0.095, 0.766, 0.849, walnut);
  block(a, b, c, b + 0.095, 2.057, 2.148, walnut);

  // Two ranks of pear-shaped batons, organ-style pedals and a bench.
  block(-1.339, -4.231, 1.339, -3.672, 0.046, 1.31, walnut);
  block(-1.301, -4.069, 1.301, -3.605, 1.295, 1.356, honey);
  block(-1.121, -3.811, 1.121, -3.516, 0.594, 0.686, oak);
  block(-1.267, -3.68, 1.267, -3.479, 0.793, 1.066, 0x302015);
  block(-1.192, -3.502, 1.192, -3.46, 1.038, 1.083, honey);
  block(-0.631, -3.66, 0.631, -3.536, 1.143, 1.51, oak);
  plate(0, f + 1.326, -3.53, 0, 1, 1.095, 0.186, art.foundry);
  block(-0.656, -3.565, 0.656, -3.482, 1.079, 1.156, walnut);
  for (const s of [-1, 1]) {
    const x = 1.242 * s;
    block(x - 0.108, -3.721, x + 0.108, -3.041, 0.047, 1.151, oak);
    block(x - 0.074, -3.043, x + 0.074, -3.026, 0.16, 0.94, walnut);
    block(x - 0.119, -3.731, x + 0.117, -3.024, 1.107, 1.168, honey);
    block(0.815 * s - 0.064, -2.623, 0.815 * s + 0.064, -2.247, 0.038, 0.492, walnut);
    block(0.815 * s - 0.188, -2.632, 0.815 * s + 0.188, -2.226, 0.042, 0.135, oak);
  }
  block(-0.81, -2.49, 0.81, -2.385, 0.163, 0.253, walnut);
  block(-0.98, -2.67, 0.98, -2.21, 0.468, 0.542, honey);
  block(-0.963, -2.651, 0.963, -2.224, 0.542, 0.585, 0x44312a);
  for (const { low, x, y: h, z: front, pitch } of batons) {
    const start = m.count,
      y = h + f;
    const color = low ? honey : walnut;
    baton(m, art, x, y, front, low, pitch);
    spans.push([start, m.count]);
    m.rod([x, f + 1.35, -3.984], [x, f + 2.427, -3.984], 0.0037, gold, brass, 4, 0.0037, false);
    if (pitch < 30) block(x - 0.033, -3.692, x + 0.033, low ? -2.791 : -3.062, low ? 0.069 : 0.142, low ? 0.128 : 0.216, color);
  }
  for (let i = 0; i < 20; i++) {
    const x = (i - 9.5) * 0.114;
    m.rod([x, f + 2.75, -3.985], [x * 0.953, f + 4.738, -3.809], 0.006, wire, brass, 4, 0.006, false);
    m.rod([x * 0.953, f + 4.738, -3.809], [x * 2.91, f + 4.837, -2.76], 0.006, wire, brass, 4, 0.006, false);
  }
}
