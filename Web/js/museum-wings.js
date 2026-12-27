// The two lab wings splay away from the atrium. Glazed strips
// replace some of the narrow terracotta panels on each storey.
import { mount } from './museum-fossils.js';
import { print } from './metalwork.js';

const copper = 0x873d2f;
const base = [0.306, 0.34, 0.362],
  roof = [0.665, 0.68, 0.693],
  glass = [0.19, 0.274, 0.339],
  bright = [0.344, 0.434, 0.52];
function tile(g, w, h) {
  const colors = ['#934536', '#763227', '#a64e3b', '#79382e', '#ab5d4d', '#874536', '#a44d36', '#6e342b', '#b05b48'];
  g.fillStyle = '#3a2725';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 18; i++) {
    g.fillStyle = colors[(i * 5 + Math.floor(i / 4)) % colors.length];
    g.fillRect((w * i) / 18 + 0.5, 0, w / 18 - 1.43, h - 0.85);
    g.fillStyle = '#da8c73';
    g.fillRect((w * i) / 18 + 0.31, 0, 0.981, h - 0.85);
    g.fillStyle = '#572921';
    g.fillRect((w * (i + 1)) / 18 - 2.37, 0.01, 1.31, h - 0.85);
  }
  g.fillStyle = '#482924';
  g.fillRect(0, h / 2, w, 1.83);
}

function wall(m, B, texture, x0, z0, x1, z1, low, top, ground) {
  const d = Math.hypot(x1 - x0, z1 - z0),
    dx = (x1 - x0) / d,
    dz = (z1 - z0) / d;
  const at = (u, y, v = 0) => [x0 + dx * u + dz * v, y, z0 + dz * u - dx * v];
  const n = Math.max(1, Math.round(d / 3.71)),
    unit = d / n;
  const height = (top - low) / 5;
  const start = Math.round(x0 + z1 * 3);
  for (let i = 0; i < n; i++) {
    const a = i * unit,
      b = a + unit;
    if (ground) {
      const P = (u, h) => at(u, h, 0.019);
      B.quad(B.glass, P(b, low - 4.04), P(a, low - 4.04), P(a, low - 0.23), P(b, low - 0.23), glass);
      m.face(
        at(a, low - 4.14, 0.053),
        at(a + 0.136, low - 4.14, 0.053),
        at(a + 0.136, low, 0.053),
        at(a, low, 0.053),
        0x1f272e
      );
    }
    for (let j = 0; j < 5; j++) {
      const y = low + j * height,
        Y = y + height - 0.011;
      const p = (u, h) => at(u, h, 0.13);
      m.face(p(b, y), p(a, y), p(a, Y), p(b, Y), copper, { kind: 1 }, texture);
      const k = (start + i * 13 + j * 41 + i * j * 3) % 17;
      if ((j === 4 && k > 3) || (j === 0 && k > 5) || k === 7 || n === 1) continue;
      const u = a + unit * (k % 4 === 0 ? 0.38 : 0.032),
        v = b - unit * (k % 5 === 0 ? 0.44 : 0.187);
      const lo = y + (j === 0 ? 0.51 : 0.045),
        hi = Y - (j === 4 ? 1.66 : 0.054);
      const q = (w, h) => at(w, h, 0.167);
      for (const [A, D] of [
        [u, (u + v) / 2 - 0.026],
        [(u + v) / 2 + 0.026, v]
      ]) {
        B.quad(B.glass, q(D, lo), q(A, lo), q(A, hi), q(D, hi), k % 4 ? bright : glass);
      }
      m.face(q(u, lo), q(v, lo), at(v, lo, 0.275), at(u, lo, 0.275), 0x283437);
      if (k % 4 === 0) {
        for (let t = 0; t < 3; t++) {
          const r = u + t * 0.172;
          m.face(at(r, lo, 0.19), at(r, lo, 0.372), at(r, hi, 0.372), at(r, hi, 0.19), copper);
        }
      }
    }
    m.face(at(a, low, 0.147), at(b, low, 0.147), at(b, low + 0.133, 0.147), at(a, low + 0.133, 0.147), 0x4b312b);
    m.face(
      at(a, top - 0.078, 0.146),
      at(b, top - 0.078, 0.146),
      at(b, top + 0.041, 0.146),
      at(a, top + 0.041, 0.146),
      0x4b312b
    );
  }
}
function dome(r, m) {
  const x = 1206.55,
    z = 56.45;
  const ring = (h, d) =>
    Array.from({ length: 32 }, (_, i) => [x + Math.cos((i * Math.PI) / 16) * d, h, z + Math.sin((i * Math.PI) / 16) * d]);
  const tones = [0x83603b, 0xa3733b, 0xcda365, 0xd4ac72, 0x9f7340, 0xc89658, 0xdeae68, 0xedcb91, 0xd3ad72];
  m.rod([x, 35, z], [x, 44.36, z], 7.06, 0x3e4752, {}, 32);
  const rows = Array.from({ length: 9 }, (_, j) => ring(44.35 + 6.12 * Math.sin(j * 0.191), 7.27 * Math.cos(j * 0.191)));
  m.skin(rows, tones, {}, true, true);
  m.cap(rows[8], tones[8], {}, true);
  for (let j = 1; j <= 7; j++) {
    const t = 0.19 * j,
      h = 44.35 + 6.12 * Math.sin(t),
      d = 7.27 * Math.cos(t) + 0.019;
    m.skin([ring(h, d), ring(h + 0.046, d)], 0x7d542d);
  }
  r.solid(x - 5.6, z - 5.6, x + 5.6, z + 5.6, 35, 49.92);
}
export function wings(r, m, { landmarkFootprint }, F) {
  const texture = r.art.tile(244, 272, tile);
  const B = r.B;
  const wing = (path, low, top, from, to) => {
    B.prism(path, low, top, base, roof);
    const solid = landmarkFootprint(path, top);
    solid.minY = low;
    r.walls.push(solid);
    for (let i = from; i < to; i += 2)
      wall(
        m,
        B,
        texture,
        path[i],
        path[i + 1],
        path[(i + 2) % path.length],
        path[(i + 3) % path.length],
        F + 5.79,
        top,
        low < F
      );
  };
  wing([1159, 64, 1173, 62.5, 1198.5, 50.5, 1216, 84, 1183, 98, 1164, 98, 1164, 104, 1159, 104], 35, 76.5, 0, 14);
  const west = [1138, 64, 1138, 83, 1110, 83, 1110, 69, 1094, 69, 1094, 95.4, 1080.5, 85, 1096.5, 49.5, 1130, 64.5];
  wing(west, 35, 76.43, 10, west.length);
  wing([1110, 83, 1138, 83, 1138, 104, 1130, 104, 1130, 97.5, 1110, 97.5], F + 6.12, 76.43, 6, 10);
  r.solid(1130, 95.4, 1138, 104, 37, F + 6.12);
  B.box(1130, 1138, 37, F + 6.12, 95.4, 104, base);
  wall(m, B, texture, 1138, 104, 1130, 104, F + 5.79, 76.43, true);
  // Wide ribbon of glass below the lab floor.
  m.box(20, 0.594, 2.31, 1120, F + 5.88, 96.531, 0x444749);
  m.box(16.22, 0.29, 0.46, 1102, 73.7, 95.4, 0x454848);
  const basePlan = [1198.5, 50.5, 1214, 39.5, 1214, 81];
  B.prism(basePlan, 33, 43.8, base, roof);
  r.walls.push(landmarkFootprint(basePlan, 43.8));
  dome(r, m);
  portico(r, m, F);
}

// Reclining pumas on the pair of polished stone plinths outside
// the museum. Tail curls forward on the street side of each one.
function puma(m, x, y, z, side) {
  const bronze = 0x465256,
    dark = 0x253136,
    edge = 0x606763;
  const { sweep, bulge, at } = mount(m, x, y, z, 0, 1);
  sweep(
    [
      [0, 0.263, -0.851, 0.217, 0.189],
      [0, 0.368, -0.648, 0.334, 0.352],
      [0, 0.326, -0.207, 0.291, 0.282],
      [0, 0.41, 0.296, 0.343, 0.396],
      [0, 0.615, 0.484, 0.266, 0.317],
      [0, 0.885, 0.553, 0.202, 0.207]
    ],
    [dark, bronze, bronze, edge, bronze, bronze],
    12
  );
  for (const a of [-1, 1]) {
    const p = (u, v, w, ...q) => [u * a, v, w, ...q];
    sweep(
      [
        p(0.252, 0.405, 0.261, 0.109),
        p(0.299, 0.208, 0.344, 0.109),
        p(0.253, 0.135, 0.526, 0.113),
        p(0.202, 0.12, 0.94, 0.082)
      ],
      bronze,
      9
    );
    bulge(...p(0.198, 0.111, 0.97), 0.106, 0.08, 0.146, bronze);
    for (let j = -1; j < 2; j++) bulge(...p(0.202 + 0.055 * j, 0.082, 1.062 - 0.021 * j * j), 0.042, 0.056, 0.069, edge, 6);
    sweep(
      [
        p(0.172, 0.34, -0.692, 0.182),
        p(0.232, 0.266, -0.618, 0.163, 0.246),
        p(0.267, 0.172, -0.276, 0.123, 0.104),
        p(0.298, 0.132, -0.031, 0.073)
      ],
      bronze,
      9
    );
    bulge(...p(0.279, 0.121, -0.633), 0.062, 0.078, 0.211, dark);
  }
  const turn = (u, v, w, ...q) => [u * side, v, w, ...q];
  sweep(
    [
      turn(0.028, 0.203, -0.77, 0.087),
      turn(0.148, 0.117, -0.97, 0.078),
      turn(0.339, 0.105, -0.82, 0.068),
      turn(0.388, 0.099, -0.525, 0.069),
      turn(0.407, 0.171, -0.284, 0.067),
      turn(0.378, 0.117, -0.023, 0.06),
      turn(0.294, 0.103, 0.155, 0.043)
    ],
    bronze,
    8
  );
  const head = mount(m, ...at([0, 0.951, 0.607]), -side * 0.21);
  head.bulge(0, 0, 0, 0.229, 0.197, 0.231, bronze, 12);
  head.sweep(
    [
      [0, 0.017, 0.077, 0.156, 0.128],
      [0, -0.09, 0.245, 0.108, 0.094],
      [0, -0.149, 0.282, 0.079, 0.067]
    ],
    bronze,
    9
  );
  head.bulge(0, -0.097, 0.306, 0.063, 0.036, 0.046, dark);
  head.bulge(0, -0.189, 0.241, 0.112, 0.049, 0.064, bronze);
  for (const a of [-1, 1]) {
    head.bulge(0.137 * a, 0.015, 0.151, 0.052, 0.045, 0.059, dark);
    head.bulge(0.136 * a, 0.005, 0.175, 0.03, 0.023, 0.041, bronze);
    head.sweep(
      [
        [0.063 * a, 0.058, 0.218, 0.03],
        [0.147 * a, 0.062, 0.186, 0.036],
        [0.201 * a, 0.039, 0.094, 0.022]
      ],
      edge
    );
    head.sweep(
      [
        [0.135 * a, 0.111, -0.079, 0.068],
        [0.201 * a, 0.181, -0.079, 0.07, 0.046],
        [0.204 * a, 0.222, -0.077, 0.041, 0.036]
      ],
      bronze,
      8
    );
  }
}
function portico(r, m, F) {
  const tile = r.art.tile(124, 64, (ctx, w, h) => {
    ctx.fillStyle = '#1a2025';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#cfa575';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    print(ctx, '2018', w / 2, h / 2, 74, 25, '#dcb78d', 'bold 62px Georgia');
  });
  for (const s of [-1, 1]) {
    const x = 1147.5 + s * 3.69,
      z = 104.52;
    r.solid(x - 0.613, z - 1.311, x + 0.613, z + 1.311, F - 0.46, F + 1.908);
    m.box(1.234, 0.205, 2.638, x, F + 0.023, z, 0x292f3a);
    m.box(1.139, 0.813, 2.51, x, F + 0.471, z, 0x373745);
    m.box(1.218, 0.141, 2.636, x, F + 0.888, z, 0x21242c);
    m.box(0.992, 0.074, 2.404, x, F + 0.992, z, 0x434b50);
    for (const side of [-1, 1]) {
      const p = (u, v) => [x + 0.576 * side, F + 0.484 + v, z - u * side];
      m.face(p(-0.175, -0.098), p(0.175, -0.098), p(0.175, 0.098), p(-0.175, 0.098), 0xffffff, { kind: 1 }, tile);
    }
    puma(m, x, F + 1.012, z, s);
  }
  m.box(13.22, 0.185, 2.281, 1147.5, F + 4.249, 103.06, 0x565556);
  for (const x of [1141.42, 1153.58]) {
    m.rod([x, F + 4.193, 104.109], [x, F + 5.721, 102.051], 0.043, 0x545452);
  }
}
