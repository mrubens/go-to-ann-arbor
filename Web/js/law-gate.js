// A way into the Quad from South University, directly opposite the
// reading room. The old rectangular survey block closed off this path.
import { rect } from './campus-sites.js';
import { groundHeight } from './terrain.js';
import { LIFT } from './ground-lifts.js';
import { facade, masonry, gable, lime, trim, dark, slate } from './law-stone.js';

function turret(m, x, z, tile) {
  const point = (i, y, r) => [x + Math.sin(((i + 0.5) * Math.PI) / 4) * r, y, z + Math.cos(((i + 0.5) * Math.PI) / 4) * r];
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 3; j++) {
      const y = 39 + 7 * j;
      m.face(point(i, y, 1.31), point(i + 1, y, 1.31), point(i + 1, y + 7, 1.31), point(i, y + 7, 1.31), trim, { kind: 1 }, [
        tile[0],
        tile[1],
        tile[2] * 0.14,
        tile[3]
      ]);
    }
    if (i % 2) continue;
    for (const y of [47.12, 51.41, 55.58])
      m.face(point(i, y, 1.325), point(i + 1, y, 1.325), point(i + 1, y + 1.74, 1.325), point(i, y + 1.74, 1.325), 0x352d29);
  }
  for (const y of [39.82, 45.61, 50.17, 54.42, 59.15, 60])
    m.rod([x, y - 0.09, z], [x, y + 0.08, z], 1.346, lime, {}, 8, 1.417);
  // Patinated copper caps and a short finial.
  m.skin(
    [
      [60, 1.38],
      [60.59, 1.17],
      [61.21, 0.49],
      [61.5, 0.09],
      [62.14, 0.052]
    ].map(([y, r]) => Array.from({ length: 8 }, (_, i) => point(i, y, r))),
    [0x7c837b, 0x777f7f, 0x5c6765, 0x44413a, 0x342c23]
  );
}

export function lawGate({ B, solid }, m, art) {
  const mass = (x, z, X, Z, y, Y) => {
    solid(x, z, X, Z, y, Y);
    masonry(m, art.stone, x, z, X, Z, y, Y);
  };
  const cap = (x, z, X, Z, y, c = lime) => m.box(X - x + 0.34, 0.205, Z - z + 0.29, (X + x) / 2, y, (Z + z) / 2, c);
  mass(668.6, 541.5, 688.6, 577, 37, 49);
  cap(668.6, 541.5, 688.6, 577, 49, slate);
  for (const x of [668.6, 688.6]) {
    const e = facade(m, x, 560, x < 679 ? -1 : 1, 0);
    for (let i = -4; i <= 4; i++)
      for (let j = 0; j < 3; j++) e.lights(3.68 * i, 2.23, 40.31 + j * 3, 42.26 + j * 3, art.casement);
  }
  for (const [x, X] of [
    [670.5, 734.8],
    [745.2, 793.25]
  ]) {
    const w = X - x,
      n = Math.round(w / 3.74);
    const at = x < 700 ? 541.25 : 539.78,
      back = x < 700 ? 552.8 : 551.87;
    mass(x, at, X, back, 37, 47.72);
    for (const y of [39.84, 43.48, 47.65]) cap(x, at, X, back, y);
    gable(m, x, at - 0.18, X, back + 0.2, 47.77, 51.74);
    for (const side of [-1, 1]) {
      const a = side === 1 ? back : at;
      const e = facade(m, (x + X) / 2, a, 0, side);
      for (let j = 0; j < n; j++) {
        const u = w * ((j + 0.5) / n - 0.5);
        for (let k = 0; k < 2; k++) e.lights(u, 2.26, 40.45 + k * 3.65, 42.8 + k * 3.64, art.casement);
        if (j % 4 === 1) {
          const c = (x + X) / 2 + side * u;
          e.block(u - 1.48, u + 1.48, 47.19, 49.28, -3, 0.21, trim);
          e.lights(u, 2.11, 47.56, 49, art.casement, 0.255);
          m.triangle(
            [c - 1.52, 49.28, a + side * 0.21],
            [c + 1.52, 49.28, a + side * 0.21],
            [c, 50.77, a + side * 0.21],
            trim
          );
          for (const d of [-1, 1]) {
            const cap = (u, y) => [c + d * u, y, a + 0.34 * side];
            m.face(cap(1.68, 49.2), cap(0, 50.9), [c, 50.9, a - 4.82 * side], [c + d * 1.68, 49.2, a - 4.82 * side], slate);
          }
        }
      }
    }
  }
  const C = 740,
    near = 537.5,
    far = 553.1;
  mass(734.8, near, 737.78, far, 37, 44.95);
  mass(742.22, near, 745.2, far, 37, 44.95);
  mass(734.8, near, 745.2, far, 44.95, 57.96);
  // Join the existing flagstones across the lawn under the arch.
  for (let z = 533; z < 556; z++) {
    for (const [x, q] of [
      [737.79, z],
      [742.21, z],
      [742.21, z + 1],
      [737.79, z],
      [742.21, z + 1],
      [737.79, z + 1]
    ]) {
      B.pave.push(x, groundHeight(x, q) + LIFT.lawn + 0.019, q);
    }
  }
  // Two arch faces connected by a continuous vaulted soffit. No
  // threshold to step over. Use the footpath's actual ground height.
  const vault = [];
  for (const s of [-1, 1]) {
    const z = s === 1 ? far : near;
    const e = facade(m, C, z, 0, s);
    const line = e.arch(4.44, 39.23, 42.1, 2.84, 0.315);
    const row = line(0, 0);
    m.skin([row, row.map(([a, _, b]) => [a, 45, b])], trim, {}, false);
    if (s < 0) row.reverse();
    vault.push(row);
    // The two storeys of the central oriel sit above the arch.
    e.block(-1.87, 1.87, 45.42, 53.51, -0.08, 0.91, trim);
    for (const y of [45.39, 49.36, 53.52]) e.block(-2, 2, y - 0.12, y + 0.15, 0.01, 1.06, lime);
    for (let j = 0; j < 3; j++) {
      const y = 46 + j * 4;
      e.lights(0, 3.07, y, y + 2.84, art.casement, j === 2 ? 0.074 : 0.98);
      for (const u of [-2.67, 2.67]) e.lights(u, 0.93, y, y + 2.29, art.casement);
    }
    for (const u of [-4.69, 4.69]) {
      turret(m, C + u, z, art.stone);
      solid(C + u - 1.16, z - 1.16, C + u + 1.16, z + 1.16, 37, 60);
    }
    for (let j = -6; j <= 6; j++) e.block(j * 0.48 - 0.135, j * 0.48 + 0.135, 57.94, 58.58, 0.06, 0.21, trim);
    e.block(-3.6, 3.6, 58.58, 58.77, -0.08, 0.298, lime);
  }
  m.skin(vault, trim, {}, false);
  for (const z of [538, 542, 546, 550, 552.8]) facade(m, C, z, 0, 1).arch(4.27, 39.26, 42.05, 2.78, 0.128);
  for (const z of [540.04, 544.83, 549.85]) {
    m.rod([C, 43.7, z], [C, 44.91, z], 0.041, 0x392f24);
    m.rod([C, 43.15, z], [C, 43.72, z], 0.17, 0xffdb9a, { kind: 3 }, 6, 0.245);
    m.rod([C, 43.72, z], [C, 43.93, z], 0.31, dark, {}, 6, 0.045);
  }
  solid(737.78, near, 742.22, far, 43.58, 44.96);
  B.covered.push({ ring: rect(737.78, near, 742.22, far), floor: 38.9, ceil: 44.95 });
}
