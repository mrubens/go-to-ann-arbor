// Permanent exterior drawn into the city's masonry and glass batches.
// Heights and roof breaks follow the local LiDAR. The tall window over
// the stair looks west, at the other end of the plaza from the portico.
import * as THREE from 'three/webgpu';
import { metalwork, lettering, print } from './metalwork.js';
import { FLOOR, HALL, entries, portico, stoops } from './umma-site.js';

export const limestone = [0.855, 0.81, 0.715],
  base = [0.7, 0.666, 0.601];
const panel = [0.835, 0.811, 0.76],
  dark = [0.145, 0.163, 0.176],
  joint = [0.515, 0.499, 0.456];
const zinc = [0.4, 0.415, 0.42],
  ledge = [0.89, 0.862, 0.794],
  glass = [0.53, 0.624, 0.642],
  bronze = [0.36, 0.285, 0.237];
const slate = [0.28, 0.314, 0.358],
  amber = [1, 0.902, 0.73];

export function museumExterior(B, T, group, solid) {
  const linings = [];
  function box(x, z, X, Z, y, Y, tint, kind) {
    B.box(x, X, FLOOR + y, FLOOR + Y, z, Z, tint, kind);
  }
  function slab(x, z, X, Z, y, Y, tint, kind) {
    box(x, z, X, Z, y, Y, tint, kind);
    B.quad(kind || B.stone, [x, FLOOR + y, z], [X, FLOOR + y, z], [X, FLOOR + y, Z], [x, FLOOR + y, Z], tint);
  }
  // Slice the collision and the lining at the very same jambs as
  // the visible frame. Distances run along +x or +z from the corner.
  function facade(x, z, nx, nz) {
    const tx = nx ? 0 : 1,
      tz = nx ? 1 : 0;
    const e = { ax: x, az: z, nx, nz, tx, tz };
    const at = (u, y, d = 0) => [x + tx * u + nx * d, FLOOR + y, z + tz * u + nz * d];
    const face = (a, b, y, Y, d, c, m = B.stone) => B.quad(m, at(a, y, d), at(b, y, d), at(b, Y, d), at(a, Y, d), c);
    const block = (a, b, y, Y, d, D, c, m) => T.ebox(e, a, b, FLOOR + y, FLOOR + Y, d, D, c, m);
    function wall(a, b, y, Y, c, thick = 0.29) {
      block(a, b, y, Y, -thick, 0, c);
      const [p, , q] = at((a + b) / 2, 0, -thick - 0.012);
      linings.push({ x: p, z: q, w: b - a, y, Y, nx: -nx, nz: -nz });
      collider(a, b, y, Y, thick);
    }
    function collider(a, b, y, Y, t) {
      const p = at(a, y, -t),
        q = at(b, y);
      solid(Math.min(p[0], q[0]), Math.min(p[2], q[2]), Math.max(p[0], q[0]), Math.max(p[2], q[2]), y, Y);
    }
    function panes(a, b, y, Y, n, bar = 0.076, depth = 0.088, offset = 0) {
      face(a, b, y, Y, offset - 0.06, glass, B.see);
      for (let i = 0; i <= n; i++) {
        const u = a + ((b - a) * i) / n;
        block(u - bar / 2, u + bar / 2, y, Y, offset - 0.13, offset + depth, dark);
      }
      for (const v of [y, Y - 0.07]) block(a, b, v, v + 0.07, offset - 0.11, offset + depth, dark);
    }
    function screen(a, b, y, Y, n, h) {
      panes(a, b, y, Y, n);
      if (h) block(a, b, h, h + 0.055, -0.1, 0.08, dark);
      collider(a, b, y, Y, 0.1);
    }
    // Stacked limestone panels stand proud of a dark metal return.
    function panels(a, b, y, Y, d) {
      block(a, b, y, Y, 0, d, panel);
      const n = Math.round((Y - y) / 0.73),
        cols = Math.round((b - a) / 3.3);
      for (let i = 1; i < n; i++) {
        const v = y + ((Y - y) * i) / n;
        face(a, b, v - 0.013, v + 0.013, d + 0.006, joint);
      }
      for (let i = 1; i < cols; i++) {
        const u = a + ((b - a) * i) / cols;
        face(u - 0.014, u + 0.014, y, Y, d + 0.007, joint);
      }
      block(a, b, Y, Y + 0.105, -0.14, d + 0.035, zinc);
    }
    return { face, block, wall, panes, screen, panels };
  }
  const kit = { B, box, slab, facade, solid };
  frankel(kit);
  alumni(kit);
  porticoStone(kit);
  signs(group);
  return linings;
}

function frankel({ B, box, slab, facade, solid }) {
  // West-facing curtain. The projecting picture window interrupts
  // the fins over the flight, leaving the treads visible from State.
  const w = facade(678.5, 417.5, -1, 0);
  w.wall(0, 15.5, -1, 0.08, zinc);
  w.screen(0, 15.5, 0.08, 14.9, 13, 3.45);
  const unit = 15.5 / 26;
  for (let i = 0; i <= 26; i++) {
    const u = i * unit,
      strip = (a, b) => w.block(u - 0.057, u + 0.057, a, b, -0.04, 0.44, dark);
    if (i > 3 && i < 16) {
      strip(0.08, 4.78);
      strip(12.58, 14.94);
    } else strip(0.08, 14.94);
  }
  const a = 3 * unit,
    b = 16 * unit;
  for (const u of [a, b]) w.block(u - 0.1, u + 0.1, 4.72, 12.64, 0.06, 0.79, dark);
  for (const h of [4.72, 12.46]) w.block(a, b, h, h + 0.18, -0.09, 0.79, dark);
  w.block(a, b, 8.2, 8.26, -0.075, 0.76, dark);
  for (const [lo, hi] of [
    [0, a],
    [b, 15.5]
  ])
    for (const y of [5.35, 8.49, 11.87]) w.block(lo, hi, y, y + 0.057, -0.11, 0.06, dark);
  w.wall(0, 15.5, 14.9, 15.32, dark);

  // Two pale stone boxes hang out over the glass along South University.
  const n = facade(678.5, 417.5, 0, -1);
  n.wall(0, 60, -1, 0.1, zinc);
  for (const [u, v, h, d] of [
    [0, 20, 14.66, 1.95],
    [30, 60, 15.64, 1.44]
  ]) {
    n.screen(u, v, 0.1, 5.18, Math.round((v - u) / 2.52), 3.55);
    n.wall(u, v, 5.18, h, dark);
    n.panels(u + 0.35, v - 0.3, 5.47, h - 0.54, d);
    n.block(u + 0.31, v - 0.25, 5.41, 5.47, 0, d + 0.01, zinc);
    for (let p = u + 2; p < v - 1; p += 3.4) n.block(p - 0.08, p + 0.08, 5.38, 5.415, 0.8, 1.01, amber, B.lit);
  }
  n.screen(20, 30, 0.1, 13.66, 6, 3.55);
  for (const y of [5.62, 6.25, 9.4, 12.6]) n.block(20, 30, y, y + 0.092, -0.16, 0.09, dark);
  n.wall(20, 30, 13.66, 14.05, zinc);
  n.block(42, 50, 3.45, 4.5, -0.04, 0.14, panel);
  B.signBands.push({
    tenant: 'UMMA Cafe',
    x: 724.5,
    y: FLOOR + 3.99,
    z: 417.341,
    nx: 0,
    nz: -1,
    width: 6,
    height: 0.75,
    light: true
  });

  const west = facade(678.5, 433, 0, 1);
  west.wall(0, 18, -1, 15.25, panel);
  west.panels(0, 18, 0.06, 14.56, 0.19);
  const east = facade(738.5, 417.5, 1, 0);
  east.wall(0, 14, -1, 0.1, zinc);
  east.screen(0, 14, 0.1, 5.18, 6, 3.54);
  east.wall(0, 14, 5.18, 15.64, panel);
  east.panels(0, 14, 5.44, 15.1, 0.69);
  const rear = facade(713, 431.5, 0, 1);
  rear.wall(0, 25.5, -1, 15.64, panel);
  rear.panels(0, 25.5, 0.25, 15.1, 0.2);
  rear.block(4.3, 22.45, 8.6, 10.05, 0.18, 0.26, dark);
  rear.face(4.4, 22.35, 8.71, 9.94, 0.27, glass, B.glass);
  for (let x = 6.3; x < 22; x += 2) rear.block(x - 0.034, x + 0.034, 8.63, 10.03, 0.25, 0.3, dark);

  // The two doors face each other across the ground floor. End the
  // horizontal transom above the leaves, including the side panes.
  for (const [i, { x, z, nx, width, head }] of entries.slice(0, 2).entries()) {
    const end = i ? -13.5 : -12;
    const f = facade(x, z, nx, 0);
    f.wall(end, -6, -1, 14.22, panel);
    f.wall(6, 10, -1, 14.22, panel);
    f.wall(-6, 6, 4.44, 14.22, panel);
    f.panels(end, 10, 4.52, 14.05, 0.16);
    f.panels(end, -6, 0.1, 4.46, 0.155);
    f.panels(6, 10, 0.1, 4.46, 0.155);
    for (const k of [-1, 1]) {
      const u = k < 0 ? -6 : width / 2,
        v = k < 0 ? -width / 2 : 6;
      f.wall(u, v, -1, 0.06, zinc);
      f.screen(u, v, 0.06, 4.44, 3, head);
      f.block((k * width) / 2 - 0.06, (k * width) / 2 + 0.06, 0, head, -0.16, 0.145, dark);
    }
    f.screen(-width / 2, width / 2, head, 4.44, 1);
    f.block(-3.5, 3.5, 3.25, 3.47, 0.07, 2.06, dark);
    f.block(-2.65, 2.65, 3.146, 3.651, 1.995, 2.068, dark);
    f.block(-3.4, 3.4, 3.229, 3.25, 0.08, 1.93, zinc);
    for (const u of [-2, -0.7, 0.7, 2]) f.block(u - 0.12, u + 0.12, 3.219, 3.23, 1, 1.23, amber, B.lit);
    const [p, q, P, Q, h] = stoops[i];
    box(p, q, P, Q, -0.88, h - 0.05, base);
    box(x - 0.12, z - width / 2, x + 0.12, z + width / 2, h, 0, zinc);
    box(p - 0.01, q - 0.01, P + 0.01, Q + 0.01, h - 0.05, h, ledge);
  }
  for (const [x, z, X, Z, h] of [
    [678.5, 417.5, 698.5, 431.5, 14.66],
    [678.5, 431.5, 696.5, 433, 14.66],
    [698.5, 417.5, 708.5, 431.5, 13.98],
    [708.5, 417.5, 738.5, 431.5, 15.64],
    [696.5, 431.5, 713, 455, 14.22]
  ]) {
    slab(x, z, X, Z, 13.51, h, slate);
    solid(x, z, X, Z, 13.5, h);
  }
  // Clerestory roof, two small service housings and the taller returns.
  box(700.4, 420.2, 708.85, 451.1, 13.7, 14.36, zinc);
  box(700.61, 420.4, 708.64, 450.9, 14.36, 14.5, glass, B.glass);
  for (let z = 420.4; z <= 451; z += 2) box(700.46, z, 708.8, z + 0.085, 14.47, 14.56, zinc);
  for (const x of [681, 689, 715, 724]) {
    const h = x > 710 ? 15.64 : 14.66;
    box(x, 422, x + 5.8, 428, h, h + 1.09, zinc);
    box(x - 0.1, 421.9, x + 5.9, 428.1, h + 1.09, h + 1.24, panel);
    for (let i = 0; i < 4; i++) box(x + 0.26, 421.96, x + 5.74, 422, h + 0.16 + i * 0.19, h + 0.23 + i * 0.19, dark);
  }
}

// Alumni Memorial Hall. Keep the public route on the axis of the apse.
// Rusticated plinth, two orders of sash and a low attic behind the cornice.
function alumni({ B, box, slab, facade, solid }) {
  function window(f, u, y, w = 2.12, h = 3.28) {
    const a = u - w / 2,
      b = u + w / 2;
    f.block(a - 0.23, b + 0.23, y - 0.25, y + h + 0.23, 0, 0.17, ledge);
    f.face(a, b, y, y + h, 0.179, dark);
    f.face(a + 0.1, b - 0.1, y + 0.1, y + h - 0.08, 0.19, glass, B.glass);
    for (const v of [a + 0.1, u, b - 0.1]) f.face(v - 0.039, v + 0.039, y, y + h, 0.216, bronze);
    for (const v of [y + h / 3, y + (2 * h) / 3]) f.face(a, b, v - 0.034, v + 0.034, 0.216, bronze);
    f.block(a - 0.37, b + 0.37, y - 0.27, y - 0.1, 0.055, 0.34, base);
    f.block(a - 0.42, b + 0.42, y + h + 0.16, y + h + 0.39, 0.07, 0.44, limestone);
  }
  function course(f, l, h) {
    f.block(-0.06, l + 0.06, -1.4, 0.09, -0.1, 0.28, base);
    f.block(-0.13, l + 0.13, 0.08, 0.37, -0.14, 0.32, limestone);
    f.block(-0.08, l + 0.08, 1.24, 1.49, -0.12, 0.21, ledge);
    f.block(-0.21, l + 0.21, h - 1.02, h - 0.78, -0.09, 0.24, base);
    f.block(-0.42, l + 0.42, h - 0.78, h - 0.45, -0.11, 0.44, limestone);
    f.block(-0.48, l + 0.48, h - 0.45, h - 0.31, -0.14, 0.53, ledge);
  }
  function side(x, z, nx, nz, l, h, windows) {
    const f = facade(x, z, nx, nz);
    f.wall(0, l, -1.3, h, limestone);
    course(f, l, h);
    for (const u of windows) {
      window(f, u, 2.44);
      window(f, u, 7.52, 1.94, 2.58);
    }
    return f;
  }
  const p = facade(682, 455, -1, 0);
  const { width, head } = entries[2];
  for (const sign of [-1, 1]) {
    const a = sign < 0 ? 0 : 17 + width / 2,
      b = sign < 0 ? 17 - width / 2 : 26.5;
    p.wall(a, b, -1.24, 15.81, limestone);
    window(p, 17 + sign * 4.42, 1.74, 2.14, 3.38);
    window(p, 17 + sign * 4.42, 7.15, 2.14, 2.74);
    p.block(a, b, -1.36, 0.19, 0, 0.28, base);
    p.block(a, b, 0.19, 0.59, 0, 0.23, limestone);
    p.block(17 + (sign * width) / 2 - 0.12, 17 + (sign * width) / 2 + 0.12, HALL, HALL + head, -0.13, 0.25, bronze);
  }
  p.screen(17 - width / 2, 17 + width / 2, HALL + head, HALL + head + 1.21, 3);
  p.wall(17 - width / 2, 17 + width / 2, HALL + head + 1.21, 15.81, limestone);
  p.block(15.06, 18.94, HALL + head + 1.11, HALL + head + 1.44, 0, 0.4, base);
  p.block(-0.09, 26.5, 11.43, 11.72, 0, 0.22, base);
  p.block(-0.31, 26.5, 12.65, 13.04, 0, 0.46, ledge);
  for (const u of [2.57, 6.45]) {
    window(p, u, 2.49, 1.99, 3.7);
    p.block(u - 1.3, u + 1.3, 7, 10.5, 0, 0.072, base);
    p.face(u - 1.22, u + 1.22, 7.085, 10.42, 0.08, limestone);
  }
  for (const z of [455, 481.5]) {
    const facing = z === 455 ? -1 : 1;
    side(682, z, 0, facing, z === 455 ? 14.5 : 2.5, 15.81, z === 455 ? [2.6, 7.15, 11.65] : []);
  }
  side(684.5, 481.5, -1, 0, 8, 12.22, [3.98]);
  side(684.5, 489.5, 0, 1, 35, 12.22, [3.6, 8.08, 12.9, 17.5, 22.1, 26.91, 31.4]);
  side(713, 455, 0, -1, 6.5, 12.22, [3.24]);
  facade(696.5, 455, 0, 1).wall(0, 16.5, 11.78, 14.22, panel);
  side(719.5, 455, 1, 0, 11, 12.22, [3.48, 7.63]);
  side(719.5, 478, 1, 0, 11.5, 12.22, [3.53, 7.97]);
  side(719.5, 466, 0, -1, 6, 12.22, []);
  side(719.5, 478, 0, 1, 6, 12.22, []);
  side(725.5, 466, 1, 0, 12, 12.22, [2.1, 6, 9.9]);
  for (const [x, z, X, Z, h] of [
    [682, 455, 695, 481.5, 15.81],
    [695, 455, 719.5, 481.5, 12.22],
    [684.5, 481.5, 719.5, 489.5, 12.22],
    [719.5, 466, 725.5, 478, 12.22]
  ]) {
    slab(x, z, X, Z, 11.84, h, base);
    solid(x, z, X, Z, 11.83, h);
  }
  B.hip(682, 695, 455, 481.5, FLOOR + 15.81, FLOOR + 18.18, slate);
  for (const z of [456, 482.8]) {
    const x = z > 480 ? 685 : 695;
    box(x, z, 719, z + 5.8, 12.18, 12.7, zinc);
    B.hip(x, 719, z, z + 5.8, FLOOR + 12.7, FLOOR + 13.4, glass);
  }
  box(694, 463, 719, 481, 12.22, 13.54, limestone);
  B.hip(694, 719, 463, 481, FLOOR + 13.54, FLOOR + 15.56, zinc);
  for (const sign of [-1, 1]) {
    const span = (x, h, v) => [x, FLOOR + h, 472 + sign * v];
    const q = (x, X, h, c, m) =>
      B.quad(m, span(x, 13.78 + h, 8.25), span(X, 13.78 + h, 8.25), span(X, 15.65 + h, 0), span(x, 15.65 + h, 0), c);
    q(698, 715, 0, glass, B.glass);
    for (let x = 698; x <= 715; x += 1) q(x, x + 0.068, 0.049, zinc, B.stone);
  }
}

function porticoStone({ B, box, slab, facade, solid }) {
  for (const [x, z, X, Z, y] of [...portico.steps, stoops[2]]) {
    box(x, z, X, Z, -1.16, y - 0.055, base);
    box(x - 0.018, z, X, Z, y - 0.055, y, limestone);
  }
  for (const sign of [-1, 1]) {
    const z = 472 + sign * 7.18;
    box(674.07, z - 0.78, 679.4, z + 0.78, -1.22, HALL + 0.25, base);
    box(674, z - 0.82, 679.42, z + 0.82, HALL + 0.25, HALL + 0.43, limestone);
    solid(674, z - 0.8, 679.4, z + 0.8, -1.36, HALL + 0.43);
    box(677.5, z - 0.72, 679.37, z + 0.72, HALL + 0.43, 11.67, limestone);
    box(677.27, z - 0.92, 679.57, z + 0.92, 10.97, 11.54, ledge);
    solid(677.48, z - 0.74, 679.4, z + 0.74, HALL, 11.63);
    for (const dz of [3.18, 5.35]) {
      const v = 472 + sign * dz,
        u = 678.42;
      const at = (h, r, n) => [u + Math.cos((n * Math.PI) / 8) * r, FLOOR + h, v + Math.sin((n * Math.PI) / 8) * r];
      // Tapered stone drums. Narrow recessed joints shade the shafts.
      function drum(lo, hi, r, R, c) {
        for (let j = 0; j < 16; j++) B.quad(B.stone, at(lo, r, j + 1), at(lo, r, j), at(hi, R, j), at(hi, R, j + 1), c);
      }
      solid(u - 0.72, v - 0.72, u + 0.72, v + 0.72, HALL, 11.64);
      slab(u - 0.86, v - 0.86, u + 0.86, v + 0.86, HALL, HALL + 0.25, ledge);
      drum(0.93, 1.22, 0.864, 0.781, limestone);
      for (let k = 0; k < 6; k++) {
        const y = 1.22 + k * 1.548,
          r = 0.78 - k * 0.022;
        drum(y, y + 1.523, r, r - 0.021, limestone);
        drum(y + 1.523, y + 1.548, r - 0.029, r - 0.029, base);
      }
      drum(10.508, 10.72, 0.672, 0.67, base);
      drum(10.72, 11.09, 0.67, 0.912, limestone);
      drum(11.09, 11.2, 0.92, 0.92, ledge);
      slab(u - 0.97, v - 0.97, u + 0.97, v + 0.97, 11.2, 11.61, limestone);
    }
  }
  // Square attic with carved wreaths above the projecting cornice.
  slab(677.34, 463.82, 682.1, 480.18, 11.61, 12.97, limestone);
  slab(677.06, 463.48, 682.18, 480.52, 11.76, 11.93, ledge);
  slab(676.81, 463.4, 682.24, 480.6, 12.96, 13.29, base);
  slab(676.54, 463.28, 682.4, 480.72, 13.29, 13.59, ledge);
  for (let z = 463.68; z < 480.5; z += 0.66) slab(676.74, z, 677.37, z + 0.28, 12.73, 13.04, limestone);
  slab(677.25, 463.94, 682.14, 480.06, 13.59, 15.82, limestone);
  slab(677.06, 463.84, 682.2, 480.16, 15.82, 16.08, ledge);
  solid(677.21, 463.78, 682, 480.22, 11.61, 16.09);
  const front = facade(677.25, 472, -1, 0);
  front.block(-4.6, 4.6, 16.08, 16.48, -4.98, 0, limestone);
  front.block(-4.8, 4.8, 16.47, 16.62, -5, 0.15, ledge);
  for (const z of [467.62, 476.38]) {
    const point = (i, r, d) => [
      677.25 - d,
      FLOOR + 14.72 + Math.sin((Math.PI * i) / 12) * r,
      z + Math.cos((Math.PI * i) / 12) * r
    ];
    for (let j = 0; j < 24; j++) {
      B.quad(B.stone, point(j, 0.46, 0.013), point(j + 1, 0.46, 0.013), point(j + 1, 0.59, 0.19), point(j, 0.59, 0.19), base);
      B.quad(
        B.stone,
        point(j, 0.59, 0.19),
        point(j + 1, 0.59, 0.19),
        point(j + 1, 0.75, 0.024),
        point(j, 0.75, 0.024),
        j % 2 ? limestone : ledge
      );
    }
    front.block(z - 472 - 0.16, z - 472 + 0.16, 15.24, 15.8, 0.025, 0.2, base);
  }
}

// One sheet for the exhibition cloth, entrance transoms and stone lettering.
function signs(group) {
  const m = metalwork(),
    { map, tile } = lettering('UMMA exterior', 512, 384);
  const hall = tile(512, 48, (g, w, h) => {
    g.fillStyle = '#d9cbb6';
    g.fillRect(0, 0, w, h);
    print(g, 'ALUMNI  MEMORIAL  HALL', w / 2, h / 2, w * 0.945, h * 0.64, '#645742', 'bold 66px Georgia');
  });
  const name = tile(512, 68, (g, w, h) => {
    g.fillStyle = '#182429';
    g.fillRect(0, 0, w, h);
    print(g, 'MUSEUM  OF  ART', w / 2, h / 2, w * 0.82, h * 0.47, '#f4efe0');
  });
  const entrance = tile(164, 100, (g, w, h) => {
    g.fillStyle = '#1b2429';
    g.fillRect(0, 0, w, h);
    print(g, 'UMMA', w / 2, h * 0.5, w * 0.87, h * 0.55, '#fffcf2', '900 80px Arial');
  });
  const banner = tile(244, 248, (g, w, h) => {
    g.fillStyle = '#202e46';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(w * 0.71, h * 0.063, h * (0.634 - i * 0.132), 0, Math.PI * 2);
      g.fillStyle = ['#bc5342', '#efa643', '#17202c'][i];
      g.fill();
    }
    print(g, 'umma', w / 2, h * 0.83, w * 0.83, h * 0.193, '#f6ecd4', 'bold 92px Georgia');
  });
  const year = tile(104, 248, (g, w, h) => {
    g.fillStyle = '#963925';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 11; i++) {
      g.fillStyle = i % 2 ? '#cd6345' : '#f1b450';
      g.fillRect(0, i * 12, w * (0.42 + 0.5 * Math.sin(i * 0.27)), 7);
    }
    print(g, '1855', w / 2, h * 0.76, w * 0.88, h * 0.139, '#fff3cc', 'bold 80px Georgia');
    print(g, 'CROPSEY', w / 2, h * 0.89, w * 0.77, h * 0.055, '#fff3cc');
  });
  function west(x, z, y, width, h, sheet, nx = -1) {
    const P = (u, v) => [x, FLOOR + y + h * v, z - nx * width * u];
    m.face(P(-0.5, 0), P(0.5, 0), P(0.5, 1), P(-0.5, 1), 0xffffff, {}, sheet);
  }
  west(677.31, 472, 12.029, 10.3, 0.62, hall);
  west(678.74, 472, 5.09, 4.52, 5.74, banner);
  for (const z of [467.76, 476.24]) west(678.48, z, 5.48, 0.728, 5.3, year);
  for (const { x, z, nx, canopy } of entries.slice(0, 2)) {
    west(x + nx * canopy.depth, z, canopy.bottom, canopy.width, canopy.height, name, nx);
    west(x + nx * 0.206, z - 8.86, 1.37, 3.28, 1.47, entrance, nx);
  }
  const material = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 1 });
  const mesh = new THREE.Mesh(m.geometry(), material);
  mesh.name = 'UMMA portico banners';
  mesh.userData.terrain = 'set';
  mesh.receiveShadow = true;
  group.add(mesh);
}
