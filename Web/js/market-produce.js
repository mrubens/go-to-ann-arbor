// Seasonal displays for Kerrytown. A whole table shares the market's
// geometry, material and sign sheet. Heights are metres above the ground.
import { metalwork } from './metalwork.js';
import { timber } from './park-model.js';
import { TIER, XBOX } from './device-tier.js';

const compact = TIER.name === 'phone' || XBOX;
const rind = { rough: 0.62, metal: 0 },
  leaf = { rough: 0.84, metal: 0 };
const jar = { rough: 0.26, metal: 0.09 },
  zinc = { rough: 0.5, metal: 0.38 };
const tau = Math.PI * 2;
const palette = {
  tomatoes: [0xba2e21, 0xe13d23, 0x912f29, 0xf38828, 0xc82e17],
  apples: [0xa22123, 0xaa2c29, 0xb8bd47, 0xd84921, 0x982025],
  peaches: [0xf4a248, 0xf08b38, 0xed7039, 0xe9b75f, 0xe79041],
  pumpkins: [0xda6214, 0xd45512, 0xf59b28, 0xe07318, 0xefa02d],
  squash: [0xe8b44e, 0x496338, 0xe18724, 0x305135, 0xe7c47d],
  bread: [0xb8763a, 0xe4a658, 0xa2642c, 0xca883e, 0xd6974c]
};
const greens = [0x64913e, 0x3c7728, 0x80a738, 0x418548, 0x285e2a, 0x839a38];

export function darker(hex, amount) {
  return (((hex >> 16) * amount) << 16) | ((((hex >> 8) & 255) * amount) << 8) | (((hex & 255) * amount) | 0);
}

// A slatted flat, its inside dark beneath the fruit. Use deeper bins
// as risers, and stack the empties under a few tables.
export function flat(f, x, y, z, wood, height = 0.14) {
  f.box(0.701, height - 0.023, 0.603, x, y + height * 0.5 - 0.002, z, 0x493323, timber);
  for (const s of [-1, 1]) {
    f.box(0.728, height * 0.45, 0.019, x, y + height * 0.27, z + 0.309 * s, wood, timber);
    f.box(0.735, height * 0.39, 0.026, x, y + height * 0.805, z + 0.308 * s, wood, timber);
    f.box(0.017, height, 0.61, x + 0.358 * s, y + height * 0.5, z, wood, timber);
    if (!compact)
      for (const d of [-1, 1])
        f.box(0.034, height + 0.013, 0.03, x + 0.331 * s, y + height * 0.5, z + 0.321 * d, darker(wood, 0.83), timber);
  }
}

function blade(f, x, y, z, a, l, w, h, color) {
  const dx = Math.sin(a),
    dz = Math.cos(a);
  const tip = [x + dx * l, y + h, z + dz * l];
  const base = [x, y, z];
  const rib = [x + dx * l * 0.53, y + h * 0.74 + 0.032, z + dz * l * 0.53];
  const side = (u) => [x + dx * l * 0.54 + dz * u, y + h * 0.7, z + dz * l * 0.54 - dx * u];
  f.triangle(base, side(w), rib, color, leaf);
  f.triangle(rib, side(w), tip, color, leaf);
  if (!compact) {
    f.triangle(base, rib, side(-w), darker(color, 0.84), leaf);
    f.triangle(rib, tip, side(-w), darker(color, 0.84), leaf);
  }
}

function bunch(f, u, y, seed, crop) {
  const flower = crop === 'flowers',
    pot = crop === 'plants',
    stems = crop === 'asparagus';
  const n = (compact ? 6 : 10) + (seed % 3),
    sides = compact ? 6 : 9;
  const finish = flower ? zinc : timber;
  const hue = pot ? 0xad5937 : flower ? 0x85908e : 0xb48450;
  const top = y + (flower ? 0.32 : pot ? 0.23 : 0.18);
  const wide = pot ? 0.185 : 0.2;
  f.rod([u, y, 0], [u, top, 0], wide * 0.72, hue, finish, sides, wide);
  f.rod([u, top - 0.03, 0], [u, top + 0.004, 0], wide + 0.009, hue, finish, sides);
  f.rod([u, top + 0.005, 0], [u, top + 0.01, 0], wide - 0.012, 0x3b3425, leaf, sides);
  if (flower) f.rod([u, y + 0.043, 0], [u, y + 0.06, 0], wide * 0.82, 0xabb1ab, zinc, sides);
  const petals = [0xe24a49, 0xef9c20, 0xffdb58, 0xdd5c80, 0xfdf1da, 0x9768a9];
  for (let j = 0; j < n; j++) {
    const t = j * 2.39996 + seed,
      r = (0.11 + (0.16 * j) / n) * (stems ? 0.7 : 1);
    const x = u + r * Math.cos(t),
      z = r * Math.sin(t);
    const g = greens[(seed + j) % greens.length];
    const h = top + (flower ? 0.44 : 0.3) + 0.089 * Math.sin(j * 3.7 + seed) - r * 0.26;
    if (pot) {
      blade(f, u, top, 0, t, 0.27 + 0.035 * Math.sin(t), 0.061, (j % 2 ? 0.13 : 0.27) + 0.08 * Math.cos(j * 3), g);
      continue;
    }
    f.rod([u + (x - u) * 0.38, top, z * 0.38], [x, h, z], stems ? 0.025 : 0.008, g, leaf, 4);
    if (stems) {
      f.rod([x, h - 0.017, z], [x, h + 0.048, z], 0.03, 0x637d39, leaf, 5, 0.006);
      continue;
    }
    if (j % 2 === 0) blade(f, u + (x - u) * 0.7, top + 0.104, z * 0.7, t, 0.16, 0.038, 0.08, g);
    const color = petals[(seed + (j % 3 === 0 ? 2 : 0) + (j % 4 === 1 ? 1 : 0)) % petals.length];
    // Open toward the edge of the bucket. Petals turn up and reveal
    // a warm centre when viewed at table height.
    const d = 0.077 + 0.017 * Math.sin(seed + j),
      m = compact ? 5 : 8;
    const p = (a) => [x + d * Math.sin(a), h + 0.022 - 0.035 * Math.cos(a - t), z + d * Math.cos(a)];
    for (let i = 0; i < m; i++)
      f.triangle([x, h, z], p((tau * (i - 0.34)) / m), p((tau * (i + 0.34)) / m), color, leaf);
    f.rod([x, h - 0.006, z], [x, h + 0.026, z], 0.032, seed % 2 ? 0x7b411a : 0xe89b13, leaf, 5, 0.017);
  }
}

function bottles(f, u, y, seed, crop) {
  const honey = crop === 'honey',
    maple = crop === 'maple';
  const n = compact || !honey ? 3 : 4,
    rows = compact ? 2 : 3;
  const glass = honey
    ? [0xb35f1e, 0xcc7c1f, 0xda9132]
    : maple
      ? [0x7d3e21, 0x96451e, 0x723117]
      : [0xc2742b, 0xe59738, 0xcca04b];
  const r = honey ? 0.064 : 0.078,
    h = (honey ? 0.16 : maple ? 0.209 : 0.23) + 0.021 * (seed % 3);
  const sides = compact ? 5 : 8;
  for (let j = 0; j < rows; j++)
    for (let k = 0; k < n; k++) {
      if ((seed * 3 + j * 2 + k) % 11 === 0 && j > 0) continue;
      const x = u + 0.64 * ((k + 0.5) / n - 0.5),
        z = 0.54 * ((j + 0.5) / rows - 0.5);
      const hue = glass[(seed + Math.floor(k * 0.4)) % 3];
      f.rod([x, y, z], [x, y + h, z], r, hue, jar, sides);
      const radius = honey ? r * 0.94 : r * 0.46,
        top = y + h + (honey ? 0.012 : 0.066);
      f.rod([x, y + h, z], [x, top, z], r, hue, jar, sides, radius);
      f.rod(
        [x, top, z],
        [x, top + 0.019, z],
        radius + 0.003,
        honey ? 0xf6cb6a : maple ? 0x824324 : 0xede3c1,
        zinc,
        sides
      );
      if (j === rows - 1 || k === n - 1 || k === 0) {
        f.rod([x, y + h * 0.27, z], [x, y + h * 0.74, z], r + 0.002, 0xf4e7c5, leaf, sides);
        if (!compact) f.box(0.074, 0.021, 0.009, x, y + h * 0.52, z + r + 0.002, maple ? 0xac3b21 : 0x583c21, leaf);
      }
    }
}

function harvest(f, u, y, crop, seed) {
  const loaf = crop === 'bread',
    big = crop === 'pumpkins',
    stem = big || crop === 'squash';
  const cols = big ? 2 : loaf || compact ? 3 : 4,
    rows = loaf || big || compact ? 2 : 3;
  const sides = compact ? 5 : big ? 12 : 7;
  for (let j = 0; j < rows; j++)
    for (let k = 0; k < cols; k++) {
      const n = seed * 3 + k + 5 * j;
      const x = u + 0.646 * ((k + 0.5) / cols - 0.5) + 0.016 * Math.cos(n * 7);
      const z = 0.536 * ((j + 0.5) / rows - 0.5) + 0.023 * Math.sin(n * 5);
      const w = (loaf ? 0.101 : big ? 0.149 : 0.306 / cols) * (1 + 0.112 * Math.sin(n * 4.12));
      const d = loaf ? 0.135 : w,
        h = big ? 0.242 : loaf ? 0.126 : stem ? 0.17 : 0.132;
      const color = palette[crop][n % 5];
      const tilt = 0.017 * Math.sin(1.2 * n),
        rise = y + 0.007 * Math.sin(n);
      const ring = (b, r) =>
        Array.from({ length: sides }, (_, i) => {
          const a = n - (i * tau) / sides,
            flute = big && i % 2 ? 0.87 : 1;
          return f.point(x + w * flute * r * Math.cos(a) + b * tilt, rise + h * b, z + d * flute * r * Math.sin(a));
        });
      const rings = [ring(0, 0.57), ring(0.43, 1), ring(0.83, 0.86), ring(1, loaf ? 0.38 : 0.21)];
      f.skin(rings, [darker(color, 0.46), darker(color, 0.86), color, color], loaf ? leaf : rind);
      f.cap(rings.at(-1), color, rind);
      if (loaf)
        for (const dz of [-0.05, 0.017, 0.078]) {
          f.rod(
            [x + tilt - 0.045, rise + h * 0.93, z + dz - 0.025],
            [x + tilt + 0.042, rise + h * 0.949, z + dz],
            0.009,
            0xf1c384,
            leaf,
            4
          );
        }
      else if (stem || (!compact && n % 3 === 0 && crop !== 'peaches')) {
        const top = rise + h;
        f.rod(
          [x + tilt, top - 0.008, z],
          [x + tilt + 0.014, top + (big ? 0.065 : 0.026), z],
          big ? 0.019 : 0.007,
          0x6b562a,
          leaf,
          4
        );
        if (!stem)
          f.triangle(
            [x + tilt, top + 0.01, z],
            [x + tilt + 0.035, top + 0.011, z - 0.019],
            [x + tilt + 0.049, top + 0.018, z + 0.023],
            0x50722c,
            leaf
          );
      }
    }
}

function produce(f, u, crop, seed) {
  const base = 0.814;
  if (crop === 'flowers' || crop === 'plants' || crop === 'asparagus') {
    return bunch(f, u, base, seed, crop);
  }
  const rise = seed % 4 === 0 ? 0.102 : seed % 4 === 1 ? 0.054 : 0;
  const wood = [0xa67642, 0xc69358, 0xb6834a, 0xd7af77][seed % 4];
  if (rise) f.box(0.66, rise, 0.58, u, base + rise / 2, 0, 0x835933, timber);
  flat(f, u, base + rise, 0, wood);
  const top = base + rise + 0.125;
  if (crop === 'greens') {
    for (let j = 0; j < (compact ? 4 : 6); j++) {
      const x = u + 0.206 * ((j % 3) - 1),
        z = j < 3 ? 0.131 : -0.129;
      for (let k = 0; k < (compact ? 5 : 8); k++) {
        const a = (j + seed) * 1.7 + k * 2.39996,
          h = 0.083 + (0.132 * (k % 3)) / 2;
        blade(f, x, top, z, a, 0.151 - 0.029 * (k % 3), 0.067, h, greens[(j + k + seed) % greens.length]);
      }
    }
  } else if (crop === 'honey' || crop === 'cider' || crop === 'maple') {
    bottles(f, u, top, seed, crop);
  } else if (crop === 'bread' && seed % 3 === 0) {
    // Upright baguettes in a paper-lined hamper interrupt the rows
    // of round loaves. Score the crust along the side facing the aisle.
    f.rod([u, top, 0], [u, top + 0.21, 0], 0.15, 0xb4854e, timber, 9, 0.208);
    f.rod([u, top + 0.18, 0], [u, top + 0.22, 0], 0.22, 0xebd4a3, leaf, 9);
    for (let j = 0; j < 7; j++) {
      const a = 2.4 * j,
        x = Math.cos(a) * 0.118,
        z = Math.sin(a) * 0.1;
      const h = top + 0.54 + 0.079 * Math.cos(a + seed);
      f.rod([u + x, top + 0.19, z], [u + 2 * x, h, 2 * z], 0.054, palette.bread[j % 5], leaf, 7, 0.035);
      for (let k = 2; k <= 4; k++) {
        const b = k / 5,
          p = u + x * (1 + b),
          y = (top + 0.19) * (1 - b) + h * b,
          r = z * (1 + b) + 0.038;
        f.rod([p - 0.02, y - 0.016, r], [p + 0.02, y + 0.016, r], 0.008, 0xf7d593, leaf, 4);
      }
    }
  } else harvest(f, u, top, crop, seed);
}

// Make one shelf in local space. The same geometry can stock several
// sellers, even on opposite sides of a sloping shed.
export function stockShelf(crop, n, season, seed) {
  const b = metalwork(),
    uv = [0, 0];
  const f = {
    ...b,
    point: (...xyz) => xyz,
    triangle: (a, c, d, color, finish) => b.triangle(a, c, d, color, finish, uv, uv, uv)
  };
  let other = crop;
  if (crop === 'apples') other = 'cider';
  if (crop === 'plants') other = 'flowers';
  if (crop === 'greens' && season !== 'winter') other = 'plants';
  if (crop === 'tomatoes') other = 'squash';
  if (crop === 'honey' && season === 'winter') other = 'maple';
  for (let i = 0; i < n; i++) produce(f, (i - (n - 1) / 2) * 0.805, i ? crop : other, seed * 7 + i);
  return b.geometry();
}
