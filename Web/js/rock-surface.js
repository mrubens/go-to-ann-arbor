// The Rock in George Washington Park. Keep it separate from the batched
// sculpture geometry so the brush can hit the same triangles the player sees.
import * as THREE from 'three/webgpu';
import { SCULPTURES } from './art-places.js';
import { LIFT } from './ground-lifts.js';
import { groundHeight } from './terrain.js';

const site = SCULPTURES.find((p) => p.short === 'The Rock');
const yaw = -0.57;
const cs = Math.cos(yaw),
  sn = Math.sin(yaw);
export const ROCK = { ...site, yaw };
export const rockLocal = (x, z) => ({ x: site.x + x * cs + z * sn, z: site.z - x * sn + z * cs });

export function rockCollider(ground) {
  // Trace the widest part at arm height. One rounded perimeter lets
  // a walker or a tyre slide around either end without internal seams.
  const outer = [
    [-1.73, 0.11],
    [-1.66, -0.43],
    [-1.49, -0.72],
    [-1.17, -0.92],
    [-0.75, -1.02],
    [-0.02, -1.08],
    [0.38, -1.11],
    [0.79, -1.03],
    [1.18, -0.93],
    [1.43, -0.79],
    [1.61, -0.5],
    [1.66, -0.09],
    [1.58, 0.47],
    [1.44, 0.8],
    [1.12, 1],
    [0.58, 1.1],
    [-0.25, 1.1],
    [-0.98, 0.97],
    [-1.39, 0.78],
    [-1.61, 0.48]
  ].map(([x, z]) => rockLocal(x, z));
  const xs = outer.map((p) => p.x),
    zs = outer.map((p) => p.z);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
    minY: ground - 0.5,
    maxY: ground + 1.84,
    polygon: { outer, holes: [] },
    keepsSurvey: true
  };
}

const tau = Math.PI * 2;
// Fade the weathering into the older paint around the foot. The two
// faces share a continuous skin, including around the narrower ends.
function contour(u, v) {
  const az = (u - 0.5) * tau,
    e = (0.5 - v) * Math.PI;
  const a = Math.sin(az) * Math.cos(e),
    b = Math.sin(e),
    c = Math.cos(az) * Math.cos(e);
  const base = Math.pow(Math.abs(a) ** 3.3 + Math.abs(b) ** 3 + Math.abs(c) ** 3, -1 / 3);
  const rock =
    1 + 0.041 * Math.sin(a * 5 - b * 3 + c) + 0.024 * Math.cos(b * 9 + c * 5 - a * 2) + 0.035 * Math.sin(a * 6 + c * 5 + b * 2);
  const chip = Math.sin(27 * a + 13 * b - 10 * c) * Math.cos(26 * c + 41 * b) + 0.35 * Math.sin(38 * a - 44 * c);
  // Chip the upper corners off the smooth hull and leave a tilted
  // shelf at its crown. The near face stays broad enough to letter.
  const cut = Math.max(
    0.1,
    1.03 * b - 0.135 * a + 0.09 * c,
    0.63 * b + 0.64 * a + 0.34 * c,
    0.4 * b - 0.69 * a + 0.41 * c,
    0.58 * b - 0.57 * a - 0.48 * c,
    0.45 * b + 0.37 * a - 0.69 * c,
    -0.61 * b + 0.61 * a + 0.31 * c
  );
  const radius = Math.min(base * rock, 1 / cut) * (1 + 0.011 * chip + 0.014 * Math.cos(13 * a - 21 * c + 12 * b));
  const x = radius * (a * 1.56 * (1 - 0.115 * b) - 0.09 * b);
  const y = 0.887 + radius * (b * 0.958 - 0.118 * a + 0.016 * c - 0.042 * Math.cos(5 * a) * b);
  const z = radius * (c * 1.024 * (1 - 0.08 * b) - 0.12 * a * b + 0.035 * a);
  return [x, y, z];
}

export function boulder(cols = 104, rows = 50) {
  const pos = [],
    uv = [],
    idx = [],
    shade = [],
    stride = cols + 1;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const u = i / cols,
        v = j / rows;
      const [x, y, z] = contour(u, v);
      pos.push(x, y, z);
      uv.push(u, 1 - v);
      const light =
        (0.43 + 0.57 * THREE.MathUtils.smoothstep(y, 0.15, 0.59)) *
        (0.97 + 0.052 * Math.sin(x * 71 + z * 32) * Math.cos(y * 109 - z * 22));
      shade.push(light, light, light);
      if (i === cols || j === rows) continue;
      const k = j * stride + i;
      if (j) idx.push(k, k + stride, k + 1);
      if (j < rows - 1) idx.push(k + 1, k + stride, k + stride + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const n = geo.attributes.normal,
    p = new THREE.Vector3(),
    q = new THREE.Vector3();
  for (let i = 0; i <= cols; i++) {
    n.setXYZ(i, 0, 1, 0);
    n.setXYZ(rows * stride + i, 0, -1, 0);
  }
  for (let j = 1; j < rows; j++) {
    const a = j * stride,
      b = a + cols;
    p.fromBufferAttribute(n, a).add(q.fromBufferAttribute(n, b)).normalize();
    n.setXYZ(a, p.x, p.y, p.z);
    n.setXYZ(b, p.x, p.y, p.z);
  }
  geo.computeBoundingBox();
  return geo;
}

// Convert a round brush in metres into a footprint on this part of the
// skin. In particular it takes more of a row to go around the top.
export function brushShape(u, v, radius) {
  const step = 0.001,
    half = step / 2;
  const a = contour(u - half, v),
    b = contour(u + half, v);
  const c = contour(u, v - half),
    d = contour(u, v + half);
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2];
  const tx = d[0] - c[0],
    ty = d[1] - c[1],
    tz = d[2] - c[2];
  const du = Math.max(0.00055, Math.hypot(dx, dy, dz)),
    shear = (dx * tx + dy * ty + dz * tz) / du;
  const dv = Math.max(0.0014, Math.sqrt(Math.max(0, tx * tx + ty * ty + tz * tz - shear * shear)));
  const h = (radius * step) / dv;
  return [(radius * step) / du, (-h * shear) / du, h];
}

function sequence(seed) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) >>> 8) / 16777216;
}

// Old coats on the shoulders and the worn ring below them.
const coats = ['#f7be35', '#ac495c', '#c8e6ed', '#e2804c', '#2d857e', '#6f4286', '#df3652', '#5064be', '#ffebcd'];

// Match the slope under the stone. The skirt is irregular and feathered
// into the turf with flecks from different layers of paint.
export function makeApron() {
  const R = sequence(739);
  const pos = [],
    rgb = [],
    ix = [],
    sectors = 96;
  const level = groundHeight(site.x, site.z);
  const get = (x, z, lift) => {
    const w = rockLocal(x, z);
    return [x, groundHeight(w.x, w.z) - level + LIFT.lawn + lift, z];
  };
  const colour = new THREE.Color();
  function point(x, z, lift, ink, tint = 1) {
    const index = pos.length / 3;
    pos.push(...get(x, z, lift));
    colour.set(ink).multiplyScalar(tint);
    rgb.push(colour.r, colour.g, colour.b);
    return index;
  }
  for (let i = 0; i <= sectors; i++) {
    const a = (i / sectors) * tau,
      dx = Math.cos(a),
      dz = Math.sin(a);
    const wiggle = 0.11 * Math.cos(11 * a) + 0.054 * Math.sin(5 * a) + 0.14 * (R() - 0.5);
    for (let j = 0; j < 5; j++) {
      const r = [0.4, 0.84, 1, 1.21, 1.4 + wiggle][j];
      const x = dx * 1.55 * r,
        z = dz * 1.1 * r;
      const tint = 0.78 + R() * 0.22;
      const k = point(
        x,
        z,
        [0.056, 0.068, 0.046, 0.026, -0.035][j],
        ['#2d2522', '#544338', '#83705c', '#998467', '#9a8e6a'][j],
        tint
      );
      if (i && j) ix.push(k - 6, k - 1, k - 5, k - 1, k, k - 5);
    }
  }
  for (let i = 0; i < 370; i++) {
    const a = R() * tau,
      d = 0.85 + R() * 0.36;
    const x = 1.56 * d * Math.cos(a),
      z = 1.1 * d * Math.sin(a);
    const col = coats[i % coats.length],
      r = 0.009 + 0.084 * R() ** 3;
    const y = 0.072 + R() * 0.008;
    const b = point(x, z, y, col, 0.8);
    for (let j = 0; j < 7; j++) {
      const k = (tau * j) / 6;
      const t = r * (0.74 + R() * 0.4);
      const p = point(x + t * Math.cos(k), z + 0.67 * t * Math.sin(k), y, col, 0.9);
      if (j) ix.push(b, p, p - 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  return geo;
}

// Local lettering in a layer of house paint. Drawn once on approach.
// Brush each loose stroke along its own slightly irregular edges.
export function oldPaint(ctx, w, h) {
  const R = sequence(42);
  ctx.save();
  ctx.scale(w / 1600, h / 800);
  ctx.fillStyle = '#243645';
  ctx.fillRect(0, 0, 1600, 800);
  function brush(ink, size, points) {
    ctx.strokeStyle = ctx.fillStyle = ink;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let j = 0; j < 4; j++) {
      ctx.beginPath();
      ctx.lineWidth = size * (j ? 0.22 : 0.88);
      ctx.globalAlpha = j === 0 ? 1 : 0.68;
      for (let i = 0; i < points.length; i += 2) {
        const jitter = () => size * (R() - 0.5) * 0.1;
        const x = points[i] + jitter(),
          y = points[i + 1] + jitter() + [0, -0.37, 0.38, 0.25][j] * size;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  const drip = (x, y, ink, len) => {
    const l = 0.8 + R() * 2.6;
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(x - l, y);
    ctx.quadraticCurveTo(x + 2, y + len * 0.8, x - 1, y + len);
    ctx.lineTo(x + 1, y + len);
    ctx.lineTo(x + l, y);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y + len, l * 0.75, 0, tau);
    ctx.fill();
  };
  // Broken bands left where the last roller didn't quite reach.
  for (let i = 0; i < 285; i++) {
    const x = R() * 1600,
      y = R() * 800,
      dx = 50 + R() * 200;
    brush(coats[i % coats.length], 18 + R() * 86, [x, y, x + 0.62 * dx, y + R() * 24 - 12, x + dx, y + R() * 40 - 20]);
  }
  const navy = '#15345c',
    blue = '#255098',
    maize = '#ffc628',
    white = '#fff4db';
  for (let i = 0; i < 88; i++) {
    const x = (i / 88) * 1600;
    const hi = 95 + 38 * Math.sin(x * 0.016) + 46 * R(),
      lo = 522 + R() * 54;
    const ink = x < 341 || x > 1230 ? blue : navy;
    brush(ink, 43, [x, hi, x - 7, hi + 90, x + 12, 451, x - 5, lo]);
    if (R() < 0.76) drip(x, lo, ink, 52 * R() + 20);
  }
  // Edges of previous coats show through on the high spots.
  for (let j = 0; j < 330; j++) {
    const x = R() * 1600,
      y = R() > 0.39 ? 580 + 22 * Math.sin(x * 0.053) + 30 * R() : 93 + 48 * R();
    brush(coats[j % coats.length], 3 + R() * 13, [x, y, x + R() * 46, y + R() * 15 - 8]);
  }
  for (let j = 0; j < 1950; j++) {
    const x = R() * 1600,
      y = 170 + 420 * R();
    ctx.globalAlpha = 0.03 + 0.065 * R();
    ctx.fillStyle = R() < 0.5 ? '#e4edff' : '#021832';
    ctx.fillRect(x, y, 0.3 + R() * 1.3, 5 + 18 * R());
  }
  ctx.globalAlpha = 1;
  // Individually painted letters, with the O a little higher than the G.
  const glyph = [
    [655, 352, 641, 344, 625, 357, 619, 392, 622, 441, 635, 458, 654, 449, 656, 405, 641, 405],
    [687, 340, 672, 350, 669, 408, 675, 445, 690, 450, 702, 425, 703, 361, 696, 342, 687, 340],
    [750, 344, 748, 451, 768, 449, 779, 435, 779, 409, 771, 396, 749, 398, 773, 388, 777, 362, 769, 345, 750, 345],
    [797, 346, 795, 449, 826, 451],
    [843, 342, 844, 428, 853, 449, 864, 449, 876, 428, 877, 348],
    [932, 346, 899, 343, 896, 453, 930, 453],
    [899, 399, 923, 398],
    [965, 340, 957, 418],
    [956, 446, 956, 452]
  ];
  for (const [i, p] of glyph.entries()) {
    brush(
      '#072644',
      16,
      p.map((n, k) => n + (k % 2 ? 6 : 2))
    );
    brush(maize, i === 7 ? 14 : 11, p);
  }
  for (const [x, y] of [
    [640, 459],
    [674, 445],
    [773, 449],
    [797, 448],
    [850, 446],
    [918, 453],
    [964, 382]
  ])
    drip(x, y, maize, 10 + R() * 28);
  for (const [x, y, r] of [
    [593, 333, 14],
    [986, 478, 18],
    [886, 295, 10],
    [730, 490, 12],
    [616, 489, 7],
    [1030, 360, 7]
  ]) {
    brush(white, 4, [x - r, y, x + r, y]);
    brush(white, 4, [x, y - r * 1.6, x, y + r * 1.6]);
  }
  // Paint through the seam on the reverse.
  for (const x of [0, 1600]) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.fillStyle = blue;
    ctx.fillRect(-14, 195, 28, 332);
    ctx.rotate(-0.06);
    brush(white, 20, [-99, 497, -48, 291, -5, 497]);
    brush(white, 17, [-84, 429, -16, 429]);
    brush(maize, 14, [8, 309, 20, 286, 40, 285, 48, 309, 41, 338, 6, 387, 50, 386]);
    brush('#ff795e', 15, [126, 476, 83, 407, 85, 375, 105, 363, 126, 394, 146, 360, 163, 369, 168, 408, 126, 476]);
    ctx.restore();
  }
  for (let i = 0; i < 3900; i++) {
    const x = R() * 1600,
      y = R() * 800;
    ctx.fillStyle = R() < 0.57 ? '#f0dcbc' : '#161625';
    ctx.globalAlpha = 0.04 + R() * 0.16;
    ctx.fillRect(x, y, 0.5 + 2 * R(), 1 + 5 * R());
  }
  ctx.restore();
}
