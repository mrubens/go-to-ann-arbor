// Union Courtyard. Two storeys of old brick and the glazed IdeaHub
// overlook a wood floor. The new roof is carried by branching steel.
import { campusWings } from './campus-wings.js';
import { COURT, LEVEL as F, HALL } from './union-site.js';
import { BLOCK_M } from './block-m.js';

const { x, z, X, Z } = COURT;
const brick = [0.574, 0.302, 0.205],
  sand = [0.832, 0.796, 0.7],
  frame = [0.225, 0.192, 0.181],
  pane = [0.312, 0.386, 0.412];
const iron = 0x383637,
  latte = 0xd0ab75,
  brass = 0xba9150;
const cx = (X + x) / 2,
  cz = (z + Z) / 2,
  eave = F + 10.52;

function parquet(g, w, h) {
  const tones = ['#bc855a', '#c59061', '#cf9662', '#c9905f', '#d59f71', '#b98254'];
  g.fillStyle = '#b07549';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++)
    for (let j = 0; j < 24; j++) {
      const a = (i * w) / 26,
        b = (j * h) / 24;
      for (let k = 0; k < 4; k++) {
        g.fillStyle = tones[(i * 19 + j * 77 + k * 13 + i * j + k * j) % tones.length];
        if ((i + j) % 2) g.fillRect(a + (k * w) / 104, b, w / 104 - 0.14, h / 24 - 0.25);
        else g.fillRect(a, b + (k * h) / 96, w / 26 - 0.25, h / 96 - 0.14);
      }
    }
  g.strokeStyle = '#775137';
  for (const d of [12, 14.8]) {
    g.lineWidth = d === 12 ? 1.46 : 0.6;
    g.strokeRect(d, d, w - d * 2, h - d * 2);
  }
}
function medallion(r) {
  // Brass inlay facing the State Street entrance.
  const m = r.art.tile(308, 308, (g, w, h) => {
    const n = w / 2;
    for (const [R, c] of [
      [1, '#714724'],
      [0.97, '#bd903f'],
      [0.918, '#dbc089'],
      [0.883, '#765628'],
      [0.84, '#273643']
    ]) {
      g.fillStyle = c;
      g.fillRect(n * (1 - R), n * (1 - R), w * R, h * R);
    }
    g.beginPath();
    for (const [a, b] of BLOCK_M) g.lineTo(n + a * n * 0.15, n - b * n * 0.15);
    g.closePath();
    g.fillStyle = '#e9b34e';
    g.fill();
  });
  const p = (a, b) => [cx + 2.02 * a, F + 0.009, cz - 2.02 * b];
  r.m.face(p(1, -1), p(1, 1), p(-1, 1), p(-1, -1), 0xffffff, { kind: 1 }, m);
}

// Tall matte planters against the brick walls soften the corners.
function planter(r, u, v) {
  const { m } = r;
  m.rod([u, F, v], [u, F + 0.726, v], 0.26, 0x6e5946, {}, 10, 0.391);
  m.rod([u, F + 0.702, v], [u, F + 0.79, v], 0.406, 0x574639, {}, 10);
  r.fixture(u - 0.357, v - 0.357, u + 0.357, v + 0.357, F, F + 0.886);
  for (let i = 0; i < 23; i++) {
    const a = i * 2.3999,
      dx = Math.cos(a),
      dz = Math.sin(a),
      high = (23 - i) / 23;
    const point = (w, h, d) => [u + dx * d + dz * w, F + 0.75 + h, v + dz * d - dx * w];
    const lo = point(0, 0, 0.125),
      tip = point(0, 1.36 * high + 0.14, 0.77 - 0.51 * high);
    const l = point(-0.12, 0.75 * high + 0.41, 0.367 - high * 0.2),
      ri = point(0.12, 0.75 * high + 0.41, 0.367 - high * 0.2);
    m.face(lo, l, tip, ri, [0x53673e, 0x435a32, 0x607c4b, 0x305038][i % 4]);
  }
}

function gallery(r) {
  const w = campusWings(r);
  // Face into the well. Leave an opening on the east and north sides.
  for (const [a, b, c, d, breaks] of [
    [X, z, x, z, [X - HALL.right, X - HALL.left]],
    [x, z, x, Z],
    [x, Z, X, Z],
    [X, Z, X, z, [Z - HALL.far, Z - HALL.near]]
  ]) {
    const { at, face, beam, l } = w.span(a, b, c, d);
    const north = b === z && d === z;
    face(0, l, F + 4.47, F + 18.33, 0, brick, r.B.brick);
    beam(0, l, F + 18.09, F + 18.32, -0.12, 0.24, sand);
    const spans = breaks
      ? [
          [0, breaks[0]],
          [breaks[1], l]
        ]
      : [[0, l]];
    for (const [lo, hi] of spans) {
      face(lo, hi, F - 0.28, F + 4.47, 0, brick, r.B.brick);
      beam(lo, hi, F - 0.05, F + 0.72, 0, 0.134, sand);
      beam(lo, hi, F + 0.72, F + 0.84, 0, 0.18, sand);
    }
    const end = a === x && c === x;
    const n = 7;
    for (let j = 0; j < n; j++) {
      const u = ((j + 0.5) * l) / n,
        wide = (l / n) * 0.358;
      // Recessed window bays and pairs of mullions. Upper rooms stay
      // visible from inside through the roof and from the air.
      for (const h of [1.04, 5.46, 10.95, 14.53]) {
        if (h < 4 && end && j === 3) continue;
        if (h < 4 && breaks && u + wide + 0.18 > breaks[0] && u - wide - 0.18 < breaks[1]) continue;
        const high = F + h + (h < 10 ? 2.68 : 2.19);
        const lo = u - wide,
          hi = u + wide;
        face(lo - 0.117, hi + 0.117, F + h - 0.081, high + 0.1, 0.025, sand);
        face(lo, hi, F + h, high, 0.052, pane, r.B.glass);
        for (const off of [-0.35, 0.35]) face(u + wide * off - 0.043, u + wide * off + 0.043, F + h, high, 0.081, sand);
        face(lo, hi, high - 0.68, high - 0.598, 0.079, sand);
        if (h < 10) {
          beam(lo - 0.162, hi + 0.162, F + h - 0.171, F + h - 0.045, 0.01, 0.195, sand);
          beam(lo - 0.162, hi + 0.162, high + 0.05, high + 0.176, 0.01, 0.174, sand);
        }
      }
    }
    for (const height of [4.3, 9.68, 14.16]) {
      beam(0, l, F + height, F + height + 0.192, 0, 0.23, sand);
      beam(0, l, F + height + 0.192, F + height + 0.289, 0, 0.279, sand);
    }
    // IdeaHub upper gallery at the plaza side.
    if (north || (a === x && c === x)) {
      const depth = 1.45;
      beam(0, l, F + 4.34, F + 4.56, 0.12, depth + 0.095, sand);
      beam(0, l, F + 5.48, F + 5.55, depth - 0.028, depth + 0.043, frame);
      beam(0, l, F + 4.68, F + 4.727, depth - 0.026, depth + 0.026, frame);
      for (let i = 0; i <= l * 3; i++) {
        const u = i / 3,
          size = i % 6 ? 0.014 : 0.043,
          p = at(u, F + 4.994, depth);
        r.m.box(2 * size, 1.019, 2 * size, ...p, iron);
      }
      for (let i = 0; i < 7; i++) {
        const p = at(((i + 0.5) * l) / 7, F + 4.326, depth - 0.219);
        r.m.box(0.217, 0.123, 0.217, ...p, 0xffdb95, r.glow);
      }
    }
  }
}

function canopy(r) {
  const { m, B } = r;
  const peak = eave + 1.76;
  const y = (u) => peak - (Math.abs(u - cx) * (peak - eave)) / (cx - x);
  const rail = ([a, b, c], [d, e, f], radius, hex = iron) => m.rod([a, b, c], [d, e, f], radius, hex, {}, 6, radius, false);
  for (const a of [x, X]) {
    B.quad(B.see, [a, eave, Z], [cx, peak, Z], [cx, peak, z], [a, eave, z], [0.56, 0.675, 0.735]);
    // Frit bars along the sloping glass.
    for (let i = 0; i <= 8; i++) {
      const u = a + ((cx - a) * i) / 8;
      if (i === 8 && a === X) continue;
      const side = i === 0 || i === 8 ? 0.184 : 0.047;
      m.box(side, 0.155, Z - z, u, y(u) - 0.048, cz, iron);
    }
    for (let i = 0; i <= 12; i++) {
      const v = z + ((Z - z) * i) / 12;
      rail([a, eave - 0.078, v], [cx, peak - 0.078, v], i % 2 ? 0.048 : 0.102);
    }
  }
  for (const v of [z + 3, z + 9, Z - 9, Z - 3]) {
    for (const u of [x + 3.05, X - 3.05]) {
      const root = [u, F, v],
        joint = [u, F + 5.42, v];
      m.rod(root, joint, 0.174, iron, {}, 10, 0.216);
      m.rod(root, [u, F + 0.38, v], 0.287, 0x908374, {}, 8, 0.25);
      m.rod([u, F + 0.38, v], [u, F + 0.434, v], 0.259, brass, {}, 8);
      r.fixture(u - 0.209, v - 0.209, u + 0.209, v + 0.209, F, F + 5.62);
      for (const a of [u < cx ? x : X, (u + cx) / 2]) {
        for (const b of [v - 3, v + 3]) rail(joint, [a, y(a) - 0.093, b], 0.116);
      }
    }
  }
  // The sky is visible from the floor, and a landing on the skylight
  // rests above the glass instead of sinking into the court.
  for (let i = 0; i < 12; i++) {
    const u = x + ((X - x) * i) / 12,
      h = y(x + ((X - x) * (i + 0.5)) / 12);
    r.solid(u, z, u + (X - x) / 12, Z, h - 0.41, h + 0.17);
  }
}
// Low paired sofas and round coffee tables. Each cushion has a
// usable seat with its own free approach. Leave the inlay clear.
function sofas(r, u, v, actions = []) {
  const { m } = r;
  const base = 0x2a3439,
    colour = v < cz ? 0x265c6d : 0x8c4131;
  for (const s of [-1, 1]) {
    const w = v - 1.145 * s;
    r.fixture(u - 1.336, w - 0.443, u + 1.336, w + 0.443, F, F + 0.827);
    m.box(2.62, 0.26, 0.88, u, F + 0.21, w, base);
    m.box(2.714, 0.427, 0.169, u, F + 0.658, w - 0.38 * s, colour);
    for (let j = -1; j <= 1; j++) {
      const px = u + j * 0.793;
      m.box(0.783, 0.165, 0.693, px, F + 0.381, w + 0.039 * s, colour);
      m.box(0.779, 0.412, 0.145, px, F + 0.706, w - 0.285 * s, colour);
      r.chair(px, F, w + 0.088 * s, 0, s, !j ? actions[s > 0 ? 0 : 1] : null, 0.468);
    }
    for (const a of [-1, 1]) m.box(0.17, 0.39, 0.883, u + 1.273 * a, F + 0.421, w, colour);
  }
  m.rod([u, F, v], [u, F + 0.47, v], 0.175, iron, {}, 8, 0.079);
  m.rod([u, F + 0.418, v], [u, F + 0.48, v], 0.486, latte, {}, 16);
  r.fixture(u - 0.36, v - 0.36, u + 0.36, v + 0.36, F, F + 0.48);
  m.box(0.219, 0.036, 0.29, u - 0.135, F + 0.505, v, 0xffcb05);
  m.box(0.207, 0.015, 0.28, u - 0.135, F + 0.529, v, 0x193452);
}

export function buildCourt(r, study) {
  r.room(x, z - 0.067, X + 0.126, Z, F, eave);
  r.floor(x, z, X, Z, F, parquet);
  gallery(r);
  canopy(r);
  medallion(r);
  sofas(r, 561.55, 487.43, ['sit', 'sit']);
  sofas(r, 573.98, 499.35, ['read']);
  sofas(r, 561.8, 498.41);
  study.table(573.74, F, 485, 3, { 1: 'read' }, true);
  study.table(567.15, F, 501.92, 3, { 4: 'read', 5: 'sit' }, true);
  r.person(564.08, F, 489.3, -1.6, 'stand');
  r.person(578.03, F, 486.39, Math.PI * 0.12, 'stand');
  for (const u of [561.55, 572.45]) for (const v of [487, 499]) study.pendant(u, F + 11.48, v, 4.47, 0.426);
  // Let the trim around the central limestone bay hold the plaque.
  r.m.box(0.373, 4.27, 3.09, x + 0.025, F + 2.133, cz, 0xcabca1);
  r.m.box(0.38, 3.74, 2.69, x + 0.043, F + 2.347, cz, 0xb9a68a);
  for (const d of [-1, 1]) {
    planter(r, x + 1.24, cz + d * 3.17);
    planter(r, X - 1.19, cz + d * 6.01);
  }
  const title = r.label('Michigan Union', '#372e25', '#f5d697');
  const sign = (y, v, width, height, hex) => r.m.box(0.138, height, width, x + 0.26, F + y, v, hex);
  sign(2.33, cz, 3.07, 0.838, brass);
  r.sign(x + 0.334, F + 2.33, cz, 1, 0, 2.983, 0.776, title);
}
