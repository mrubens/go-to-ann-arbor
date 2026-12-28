import { LIFT } from './ground-lifts.js';
import { groundHeight } from './terrain.js';
import { CENTRE, FLOOR, FRONT, LOBBY, HALF, WING, HIGH, BAYS, DOOR, HEAD, ARCHES, SIDES, steps } from './rackham-site.js';

// Indiana limestone and a low pink granite base, with deep bronze
// lights. These two colours share the town's dressed stone material.
export const RK_LIME = [0.86, 0.83, 0.75],
  RK_LIME_DARK = [0.74, 0.71, 0.64];
const lime = RK_LIME,
  edge = RK_LIME_DARK,
  granite = [0.58, 0.5, 0.46],
  copper = [0.37, 0.57, 0.51],
  seam = [0.24, 0.41, 0.36],
  bronze = [0.155, 0.146, 0.123],
  gold = [0.56, 0.43, 0.25],
  reveal = [0.52, 0.49, 0.42],
  pane = [0.215, 0.294, 0.31];

// The 2016 Michigan 3DEP returns show three very different roof
// heights: low side terraces, a cross-wing and a narrower copper cap.
// Keep the full section even at a distance, particularly from Burton.
export function rackhamExterior(B, T, wall) {
  const box = (a, z, b, Z, y, Y, c = lime, m) => B.box(CENTRE + a, CENTRE + b, FLOOR + y, FLOOR + Y, z, Z, c, m);
  function block(a, z, b, Z, y, Y, c) {
    box(a, z, b, Z, y, Y, c);
    wall(a, z, b, Z, y, Y);
  }
  const ring = (w, z, Z) => [CENTRE - w, z, CENTRE + w, z, CENTRE + w, Z, CENTRE - w, Z];
  function cap(w, z, Z, base, top) {
    block(-w, z, w, Z, base, top - 0.27);
    box(-w - 0.12, z - 0.12, w + 0.12, Z + 0.12, top - 0.39, top - 0.23, edge);
    box(-w - 0.2, z - 0.2, w + 0.2, Z + 0.2, top - 0.23, top + 0.04);
    box(-w + 0.34, z + 0.34, w - 0.34, Z - 0.34, top + 0.04, top + 0.075, [0.31, 0.31, 0.29]);
  }
  cap(39.54, -154.8, LOBBY - 0.18, 9.45, 12.14);
  cap(29.1, -145.8, -126.88, 12.14, 16.33);
  cap(16.58, -151.45, FRONT + 0.33, HIGH, 17.92);
  box(-16.28, -151.42, 16.28, LOBBY, 10.32, HIGH, edge);
  wall(-16.28, -151.42, 16.28, LOBBY, 10.32, HIGH);
  const lip = ring(16.12, -150.97, FRONT + 0.12);
  T.slope(lip, FLOOR + 17.97, 3.56, FLOOR + 21.17, copper);
  block(-12.61, -147.43, 12.61, FRONT - 3.4, 21.14, 21.39, seam);
  box(-12.32, -147.14, 12.32, FRONT - 3.71, 21.39, 21.46, copper);
  // Standing seams over the four hips, terminating at the change of pitch.
  for (let j = 0; j < 4; ++j) {
    const k = (j + 1) % 4,
      x = lip[j * 2],
      z = lip[j * 2 + 1];
    const dx = lip[k * 2] - x,
      dz = lip[k * 2 + 1] - z,
      L = Math.hypot(dx, dz);
    for (let i = 0; i <= Math.ceil(L / 0.82); ++i) {
      const u = (i * L) / Math.ceil(L / 0.82);
      const p = (a, h) => [x + (dx * a - dz * h) / L, FLOOR + 18.008 + (h * 3.2) / 3.56, z + (dz * a + dx * h) / L];
      const v = 3.56;
      const t = Math.max(v, Math.min(L - v, u));
      B.quad(B.stone, p(u - 0.032, 0), p(u + 0.032, 0), p(t + 0.032, v), p(t - 0.032, v), seam);
    }
  }
  // The blind, bowed wall behind the stage and its straight wings.
  block(-39.54, -154.8, 39.54, -148.25, -4.5, 9.45);
  const back = [];
  for (let i = -7; i <= 7; i++) {
    const x = i * 3.34;
    back.push(CENTRE + x, -159.98 + (x * x) / 101);
  }
  B.prism(back, FLOOR - 4.5, FLOOR + 12.22, lime);
  B.prism(back, FLOOR + 12.22, FLOOR + 12.47, edge);
  for (let i = 0; i < 14; i++) {
    const x = back[2 * i] - CENTRE,
      z = back[2 * i + 1],
      Z = back[2 * i + 3];
    wall(x, Math.min(z, Z), x + 3.34, -154.35, -4.5, 12.47);
    if (i % 2 === 1) box(x - 0.27, z - 0.3, x + 0.27, z + 0.73, -0.32, 11.3, edge);
  }

  // The slim office wings flank the auditorium. Solid end pavilions
  // frame the tall windows on the south face.
  const Y = (y) => y + FLOOR;
  function windows(ax, az, nx, nz, n, pitch, sw, height) {
    const e = { ax: CENTRE + ax, az, nx, nz, tx: nz, tz: -nx };
    const trim = (a, b, y, h, d, tint) => {
      const p = (u, v) => [e.ax + u * e.tx + nx * d, Y(v), az + u * e.tz + nz * d];
      B.quad(tint === pane ? B.glass : B.stone, p(a, y), p(b, y), p(b, h), p(a, h), tint);
    };
    for (let j = 0; j < n; ++j) {
      const x = j * pitch;
      trim(x - sw - 0.14, x + sw + 0.14, 0.54, height + 0.16, 0.018, reveal);
      trim(x - sw, x + sw, 0.7, height, 0.027, pane);
      for (const u of [-sw, -sw / 3, sw / 3, sw - 0.07]) trim(x + u, x + u + 0.07, 0.7, height, 0.054, bronze);
      for (let h = 0.72; h < height; h += 1.32) trim(x - sw, x + sw, h, h + 0.08, 0.052, bronze);
      if (height > 5) {
        trim(x - sw, x + sw, 4.23, 5.85, 0.058, bronze);
        for (const h of [4.6, 5.23]) trim(x - sw + 0.1, x + sw - 0.1, h, h + 0.045, 0.066, gold);
      }
      T.ebox(e, x - sw - 0.17, x + sw + 0.17, Y(0.45), Y(0.66), 0, 0.23, edge);
    }
  }
  for (const s of SIDES) {
    const range = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
    const band = (a, z, b, Z, y, h, c, method = box) => {
      const [u, v] = range(a, b);
      method(u, z, v, Z, y, h, c);
    };
    band(31.65, -148.25, 39.54, LOBBY - 0.18, -4.5, 9.45, lime, block);
    band(WING, LOBBY - 0.19, 31.65, LOBBY + 0.06, -4.5, 9.45, lime, block);
    band(HALF, LOBBY - 0.31, WING + 0.12, FRONT, 11.46, 12.14, lime, block);
    band(HALF, LOBBY - 0.2, WING, LOBBY, -4.5, 11.46);
    band(HALF, LOBBY, 16.45, FRONT, 11.43, HIGH, lime, block);
    band(16.41, LOBBY, WING + 0.16, FRONT + 0.21, 11.72, 11.93, edge);
    band(16.41, LOBBY, WING + 0.22, FRONT + 0.24, 11.93, 12.24);
    band(WING, LOBBY, WING + 0.18, FRONT, -4.4, 11.46, lime, block);
    band(HALF, FRONT - 0.18, WING + 0.18, FRONT, -4.5, 11.46);
    band(HALF, FRONT, WING + 0.18, FRONT + 0.21, -4.5, 0.23, granite);
    band(18, FRONT - 0.03, 22.82, FRONT + 0.46, -0.12, 11.45);
    band(17.66, FRONT + 0.01, 23.14, FRONT + 0.43, 11.4, 11.71, edge);
    windows(20.44 * s, FRONT + 0.46, 0, 1, 1, 0, 1.02, 9.91);
    windows(s * 39.54, s > 0 ? -119.2 : -152.35, s, 0, 8, 4.73, 1.08, 10.4);
    windows(s > 0 ? 37.4 : -26.1, -154.8, 0, -1, 3, 5.57, 1.27, 10.37);
    windows(s > 0 ? 33.24 : -37.52, LOBBY - 0.18, 0, 1, 2, 4.28, 1.03, 10.69);
    // First-floor terraces, with shallow granite coping and rail cap.
    band(39.54, -153.6, 43.63, -120.4, -4.5, 3.79, edge, block);
    band(39.49, -153.83, 43.86, -120.23, 3.79, 4.02);
    windows(s * 43.63, s > 0 ? -123 : -151.25, s, 0, 7, 4.7, 1.34, 3.2);
    band(24.96, LOBBY + 0.05, 31.83, -102.14, -4.5, 3.86, lime, block);
    band(24.9, LOBBY, 32.02, -101.93, 3.72, 4.05, edge);
    windows(s * 28.28, -102.14, 0, 1, 1, 0, 1.08, 3.23);
    windows(s * 31.83, s > 0 ? -104.45 : -114.45, s, 0, 3, 5, 1.08, 3.23);
  }
  front(B, box);
  // A paved forecourt joins the two walks across the lawn at the
  // base of the steps. Follow the grade all the way to the east walk.
  for (let i = 0; i < 24; i++)
    for (let j = 0; j < 7; j++) {
      if (j < 5 && i >= 6 && i < 18) continue;
      const a = CENTRE - 24 + i * 2,
        z = FRONT + j * 2;
      for (const [x, q] of [
        [a, z],
        [a + 2, z],
        [a + 2, z + 2],
        [a, z],
        [a + 2, z + 2],
        [a, z + 2]
      ])
        B.pave.push(x, groundHeight(x, q) + LIFT.lawn + 0.027, q);
    }
}

// The five study windows are real openings. Between the central
// entrance pairs, four bronze brackets carry the tall glass lanterns.
function front(B, box) {
  const layer = (a, b, y, Y, d, c, m) => {
    const point = (x, h) => [x + CENTRE, h + FLOOR, FRONT + d];
    B.quad(m || B.stone, point(a, y), point(b, y), point(b, Y), point(a, Y), c);
  };
  function trim(x, w, y, Y, d, D, c, m) {
    box(x - w, FRONT + d, x + w, FRONT + D, y, Y, c, m);
  }
  trim(0, HALF + 0.42, -4.1, 0, -0.24, 0.34, granite);
  trim(0, HALF + 0.42, 14.07, HIGH, -0.26, 0.52, lime);
  trim(0, HALF + 0.45, 3.34, 6.14, -0.26, 0.58, lime);
  trim(0, HALF + 0.5, 5.66, 5.79, 0.54, 0.72, edge);
  trim(0, HALF + 0.49, 15.48, 15.71, 0.46, 0.71, edge);
  trim(0, HALF + 0.52, 15.7, 15.91, 0.42, 0.67, lime);
  for (const i of [-2, -1, 0, 1, 2]) {
    const x = 5.55 * i,
      w = 1.37;
    const a = i === -2 ? -HALF - 0.38 : x - 2.775,
      b = i === 2 ? HALF + 0.38 : x + 2.775;
    box(a, FRONT - 0.26, x - w, FRONT + 0.58, 6.13, 14.08);
    box(x + w, FRONT - 0.26, b, FRONT + 0.58, 6.13, 14.08);
    trim(x, w - 0.01, 6.1, 6.29, -0.24, 0.57, reveal);
    trim(x, w - 0.01, 13.89, 14.1, -0.24, 0.58, reveal);
    for (const s of SIDES) trim(x + s * (w - 0.086), 0.086, 6.28, 13.91, -0.24, 0.37, edge);
    layer(x - 1.21, x + 1.21, 6.27, 13.91, -0.015, pane, B.see);
    for (const u of [-1.15, -0.39, 0.39, 1.15]) trim(x + u, Math.abs(u) > 1 ? 0.062 : 0.044, 6.28, 13.9, -0.064, 0.083, bronze);
    for (let j = 0; j <= 6; ++j) {
      const h = 6.27 + 1.263 * j;
      trim(x, 1.205, h, h + 0.072, -0.07, 0.086, bronze);
    }
    trim(x, w + 0.16, 5.99, 6.14, 0.43, 0.82, edge);
    // A shallow shaft with three reeded cuts and a carved fan.
    trim(x, 0.254, 14.53, 15.44, 0.48, 0.72, edge);
    for (let j = -2; j <= 2; ++j)
      trim(x + j * 0.19, 0.079, 14.35 + Math.abs(j) * 0.046, 14.93 - 0.15 * Math.abs(j), 0.48, 0.76, lime);
    if (Math.abs(i) === 2) {
      box(a, FRONT - 0.23, b, FRONT + 0.56, 0, 3.34);
      layer(x - 0.79, x + 0.79, 1.01, 3.48, 0.585, reveal);
      layer(x - 0.65, x + 0.65, 1.13, 3.32, 0.6, pane, B.glass);
      for (const u of [-0.63, -0.2, 0.2, 0.63]) layer(x + u - 0.036, x + u + 0.036, 1.12, 3.36, 0.608, bronze);
      trim(x, 0.92, 0.94, 1.08, 0.54, 0.83, edge);
    } else {
      box(a, FRONT - 0.19, x - DOOR / 2, FRONT + 0.53, 0, 3.34);
      box(x + DOOR / 2, FRONT - 0.19, b, FRONT + 0.53, 0, 3.34);
      trim(x, DOOR / 2, HEAD, 3.34, -0.12, 0.56, bronze);
      for (const sign of SIDES) trim(x + sign * (DOOR / 2 + 0.106), 0.106, 0, 3.61, -0.15, 0.51, reveal);
      for (const sign of SIDES) trim(x + sign * (DOOR / 2 + 0.28), 0.088, 0, 3.81, 0.41, 0.72, lime);
      trim(x, 1.52, 3.61, 3.84, 0.51, 0.73, lime);
      trim(x, 1.36, 3.34, 3.62, 0.56, 0.61, bronze);
      for (let j = -9; j <= 9; j++) layer(x + 0.14 * j - 0.015, x + 0.14 * j + 0.015, 3.36, 3.605, 0.613, gold);
      for (let j = -2; j <= 2; j++) {
        const h = 4.98 - 0.13 * Math.abs(j);
        trim(x + j * 0.22, 0.103, 4.14, h + 0.26, 0.54, 0.61, edge);
        trim(x + j * 0.22, 0.074, 4.22 + Math.abs(j) * 0.09, h + 0.18, 0.564, 0.682, lime);
      }
    }
  }
  for (const x of [-8.325, -2.775, 2.775, 8.325]) {
    trim(x, 0.53, 3.51, 14.52, 0.51, 0.72, lime);
    for (const u of [-0.2, 0, 0.2]) layer(x + u - 0.037, x + u + 0.037, 4.17, 14.31, 0.727, edge);
    trim(x, 0.18, 1.83, 3.2, 0.48, 0.6, bronze);
    for (const z of [1.98, 2.99]) trim(x, 0.07, z, z + 0.08, 0.54, 1.16, bronze);
    trim(x, 0.201, 2.09, 3.85, 0.94, 1.35, [0.98, 0.74, 0.41], B.lit);
    for (const s of SIDES) trim(x + s * 0.206, 0.025, 2.05, 3.86, 0.926, 1.36, bronze);
    for (const y of [2.02, 2.2, 3.67, 3.84]) trim(x, 0.253, y, y + 0.061, 0.89, 1.41, bronze);
  }
  for (const x of [-14.2, 14.2]) {
    trim(x, 0.46, 0.13, 14.8, 0.51, 0.88, lime);
    for (const u of [-0.24, 0, 0.24]) layer(x + u - 0.029, x + u + 0.029, 0.46, 14.25, 0.889, edge);
  }
  for (let i = 0; i < steps.length; i++) {
    const { end, y } = steps[i];
    const start = i ? steps[i - 1].end : FRONT - 0.21;
    box(-11.75, start, 11.75, end, -4, y, granite);
    box(-11.75, end - 0.09, 11.75, end + 0.014, y - 0.042, y + 0.002, edge);
  }
  for (const s of SIDES) {
    const x = s * 12.17;
    for (let i = 0; i < 3; ++i) {
      const z = -96.09 - i * 2.22,
        h = -1.27 + i * 0.85;
      box(x - 0.408, i === 2 ? FRONT : z - 2.22, x + 0.408, z, -4.4, h, granite);
      box(x - 0.47, i === 2 ? FRONT : z - 2.28, x + 0.47, z + 0.072, h, h + 0.11, edge);
    }
  }
}

// The glass stays clear while the carpet, lettering and chairs are
// being made. Match the bright entrance hall from the street with
// a handful of flat surfaces at the depth of the real portals.
export function distantRackham(b) {
  const p = (x, y, z) => [CENTRE + x, FLOOR + y, z];
  const band = (a, c, y, h, z, color) => b.quad(b.room, p(a, y, z), p(c, y, z), p(c, h, z), p(a, h, z), color);
  const flat = (y, color) => b.quad(b.room, p(-HALF, y, FRONT), p(HALF, y, FRONT), p(HALF, y, LOBBY), p(-HALF, y, LOBBY), color);
  flat(0, [0.48, 0.42, 0.4]);
  flat(4.69, [0.23, 0.44, 0.4]);
  flat(5.28, [0.11, 0.17, 0.21]);
  flat(HIGH, [1, 0.87, 0.64]);
  band(-HALF, HALF, 0, 4.71, LOBBY, [1, 0.76, 0.36]);
  band(-HALF, HALF, 0, 0.84, LOBBY + 0.05, [0.16, 0.1, 0.14]);
  band(-HALF, HALF, 5.28, HIGH, LOBBY, [1, 0.88, 0.72]);
  band(-HALF, HALF, 5.28, 8.78, LOBBY + 0.05, [0.48, 0.22, 0.1]);
  for (const x of ARCHES) {
    band(x - 1.61, x + 1.61, 0, 3.82, LOBBY + 0.11, [0.14, 0.1, 0.14]);
    band(x - 1.42, x + 1.42, 0.38, 3.28, LOBBY + 0.14, [0.64, 0.16, 0.16]);
    band(x - 1.37, x + 1.37, 0.73, 1.37, LOBBY + 0.16, [0.9, 0.22, 0.21]);
  }
  for (const s of SIDES) {
    band(3.68 * s - 0.27, 3.68 * s + 0.27, 1.58, 2.73, LOBBY + 0.17, [1.25, 1.1, 0.78]);
    band(8.28 * s - 0.19, 8.28 * s + 0.19, 8.89, 13.67, FRONT - 5, [0.94, 0.61, 0.42]);
    band(8.28 * s - 0.41, 8.28 * s + 0.41, 8.68, 9.52, FRONT - 5 + 0.1, [1.18, 1.03, 0.76]);
  }
}
