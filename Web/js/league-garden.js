// Eula D. Marks Garden. Leave the existing tree, lawn and the path
// around it intact, including the dogleg to the southeast. The centre
// gate and the two doorways into the League are usable from either side.
import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { LIFT } from './ground-lifts.js';
import { X, Z, C, S, ANGLE, F, world } from './league-site.js';

const gate = -10.36,
  street = 47.18;
const iron = [0.129, 0.154, 0.151],
  green = [0.183, 0.249, 0.205],
  oak = [0.506, 0.296, 0.157],
  wood = [0.417, 0.235, 0.118];
const brass = [0.756, 0.542, 0.24],
  both = [-1, 1];
const benches = [
  [34.05, -23.98, 1],
  [35.95, 0.33, -1],
  [40.82, -15.786, 1],
  [37.64, -5.81, -1]
];
const level = (x, z) => groundHeight(...world(x, z)) + LIFT.slab;

export function garden(B, T, solid, seatAt, { brick, lime, edge }) {
  const e = { ax: X, az: Z, tx: C, tz: -S, nx: S, nz: C };
  const box = (x, z, u, v, y, Y, c) => T.ebox(e, x, u, y, Y, z, v, c);
  // The coping stays level over the 18 m run. Use the very same
  // palette entries as the League walls for continuous brick courses.
  const foot = level(street, gate),
    Y = foot + 2.146;
  for (const [z, v] of [
    [-19.75, gate - 1.764],
    [gate + 1.764, -1.217]
  ]) {
    box(street - 0.203, z, street + 0.203, v, foot - 0.52, Y, brick);
    box(street - 0.245, z, street + 0.245, v, foot - 0.115, foot + 0.198, edge);
    box(street - 0.252, z, street + 0.252, v, Y - 0.061, Y + 0.103, lime);
    solid(street - 0.24, z, street + 0.24, v, foot - F - 0.4, Y - F + 0.094);
  }
  for (const z of [-19.307, gate - 2.081, gate + 2.081, -1.44]) {
    const head = Math.abs(z - gate) < 2.2 ? foot + 2.944 : Y + 0.429;
    const pier = (w, a, b, c) => box(street - w, z - w, street + w, z + w, a, b, c);
    pier(0.356, foot - 0.235, head, brick);
    pier(0.401, foot - 0.191, foot + 0.407, lime);
    pier(0.379, head - 0.343, head - 0.225, edge);
    pier(0.434, head - 0.105, head + 0.06, lime);
    pier(0.353, head + 0.06, head + 0.17, edge);
    pier(0.261, head + 0.17, head + 0.247, lime);
    solid(street - 0.38, z - 0.383, street + 0.38, z + 0.383, foot - F - 0.3, head - F + 0.208);
  }
  // An open pair of iron leaves lies folded back along the inner wall.
  // The corner path passes south of the last pier.
  for (const s of both) {
    const a = gate + s * 2.395,
      b = a + s * 1.585;
    for (let j = 0; j <= 9; j++) {
      const z = a + ((b - a) * j) / 9,
        d = foot + 1.829 + 0.191 * Math.cos((j * Math.PI) / 9);
      box(street - 0.464, z - 0.021, street - 0.426, z + 0.021, foot + 0.081, d, iron);
      box(street - 0.481, z - 0.039, street - 0.408, z + 0.038, d - 0.068, d + 0.014, brass);
    }
    for (const h of [0.177, 0.472, 1.426, 1.606])
      box(street - 0.474, Math.min(a, b) - 0.022, street - 0.416, Math.max(a, b) + 0.022, foot + h, foot + h + 0.048, iron);
    const z = gate + s * 2.081;
    for (const d of both) {
      const x = street + d * 0.469;
      box(x - 0.076, z - 0.078, x + 0.079, z + 0.078, foot + 1.957, foot + 2.183, iron);
      box(x - 0.126, z - 0.124, x + 0.124, z + 0.124, foot + 2.12, foot + 2.395, lime);
      box(x - 0.15, z - 0.15, x + 0.15, z + 0.15, foot + 2.364, foot + 2.424, iron);
      box(x - 0.057, z - 0.059, x + 0.057, z + 0.059, foot + 2.41, foot + 2.481, brass);
    }
  }
  // Shallow segmented arch and cut stone on both faces of the gate.
  const p = (d, h, r, t) => [
    X + C * (street + d) + S * (gate + r * t),
    foot + h + 0.545 * (1 - t * t),
    Z - S * (street + d) + C * (gate + r * t)
  ];
  for (let i = 0; i < 13; i++) {
    const a = (i * 2) / 13 - 1,
      b = ((i + 1) * 2) / 13 - 1;
    const h = i === 6 ? 2.858 : 2.792,
      lo = i === 6 ? 2.351 : 2.43;
    for (const d of both) {
      const t = d * 0.286;
      B.quad(B.stone, p(t, lo, 1.746, a), p(t, lo, 1.746, b), p(t, h, 1.914, b), p(t, h, 1.914, a), i % 2 ? edge : lime);
    }
    for (const [y, r] of [
      [lo, 1.746],
      [h, 1.914]
    ])
      B.quad(B.stone, p(-0.286, y, r, a), p(-0.286, y, r, b), p(0.286, y, r, b), p(0.286, y, r, a), lime);
  }
  solid(street - 0.28, gate - 1.747, street + 0.28, gate + 1.747, foot + 2.43 - F, foot + 3.366 - F);

  // The stone edging follows the existing paving under the windows.
  for (let j = 0; j < 12; j++) {
    const z = -17.77 + j;
    const y = level(27.899, z + 0.5);
    box(27.814, z, 27.964, z + 0.991, y - 0.112, y + 0.112, lime);
  }
  for (const z of [-17.77, -5.891]) {
    const y = level(26.92, z);
    box(25.316, z, 27.877, z + 0.121, y - 0.137, y + 0.107, lime);
  }
  for (const [x, z, sz] of benches) {
    const y = level(x, z);
    for (let i = 0; i < 6; i++) {
      const d = z - 0.229 + 0.083 * i;
      box(x - 1.106, d, x + 1.106, d + 0.073, y + 0.407, y + 0.454, i % 2 ? wood : oak);
    }
    for (let i = 0; i < 4; i++) {
      const d = z - sz * (0.232 + i * 0.024),
        h = y + 0.551 + i * 0.102;
      box(x - 1.106, d - 0.028, x + 1.106, d + 0.028, h, h + 0.083, i % 2 ? wood : oak);
    }
    for (const s of both) {
      const u = x + s * 0.914;
      for (const b of both) {
        const d = z + b * 0.195;
        box(u - 0.029, d - 0.041, u + 0.031, d + 0.041, y - 0.116, y + 0.655, green);
        box(u - 0.066, d - 0.077, u + 0.066, d + 0.077, y - 0.101, y + 0.044, iron);
      }
      const d = z - sz * 0.246;
      box(u - 0.031, d - 0.064, u + 0.031, d + 0.062, y + 0.288, y + 0.94, iron);
      box(u - 0.048, z - 0.281, u + 0.048, z + 0.284, y + 0.632, y + 0.689, green);
      box(u - 0.048, z - 0.278, u + 0.048, z + 0.269, y + 0.357, y + 0.412, iron);
    }
    const bench = solid(x - 1.09, z - 0.32, x + 1.09, z + 0.32, y - F - 0.143, y - F + 0.907, true);
    for (const a of [-0.541, 0.541]) {
      const [u, v] = world(x + a, z);
      const seat = seatAt(B, u, y + 0.454, v, S * sz, C * sz, 'bench');
      seat.baseY = y;
      seat.box = bench;
    }
  }
}

const bed = (x, z, u, v) => [world(x, z), world((x + u) / 2, z), world(u, z), world(u, v), world((x + u) / 2, v), world(x, v)];
export const leagueBeds = [bed(26.36, -17.24, 27.39, -6.311), bed(35.063, -11.34, 42.28, -9.443)];

// Feed the same instanced planting pass as the residential evergreens.
// The perennials in front use the city's bloom and winter calendars.
export function leaguePlants() {
  const bushes = [],
    hedges = [];
  const add = (list, x, z, w, h, len, colour) => {
    const [a, b] = world(x, z);
    const y = groundHeight(a, b) + LIFT.slab - 0.048;
    list.push({ x: a, y, z: b, yaw: ANGLE, w, h, len, color: new THREE.Color(colour) });
  };
  const hedge = (x, z, w, h, len) => add(hedges, x, z, w, h, len, 0x405c35);
  hedge(25.881, -11.88, 0.87, 0.758, 11.85);
  hedge(37.49, -16.129, 5.692, 0.514, 0.676);
  hedge(41.11, -5.673, 3.92, 0.451, 0.752);
  for (const z of [-16.576, -4.472]) hedge(46.221, z, 0.847, 1.045, 4.615);
  for (let j = 0; j < 8; j++) {
    const x = 26.096 + 0.117 * Math.cos(j * 3.433);
    add(bushes, x, -16.61 + j * 1.426, 1.231, 0.91 + 0.22 * Math.sin(j * 2.32), 1.186, j % 3 ? 0x537339 : 0x48683e);
  }
  for (const [x, z, w] of [
    [26.812, -23.468, 2.191],
    [36.48, -23.422, 1.829],
    [31.98, 0.305, 1.521],
    [39.77, 0.298, 1.637],
    [45.994, -17.78, 1.531],
    [46.073, -3.895, 1.684],
    [35.241, -5.721, 1.111],
    [42.663, -15.715, 1.221]
  ]) {
    add(bushes, x, z, w, w * 0.929, w, 0x34542b);
    add(bushes, x + w * 0.511, z + 0.122, w * 0.746, w * 0.681, w * 0.724, 0x5c722c);
  }
  return { bushes, hedges };
}
