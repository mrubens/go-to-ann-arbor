import { YOST } from './arena-sites.js';
import { nets, rinkLength, rinkWidth, rinkCorner } from './hockey-rink.js';

const blue = 0x062b53,
  maize = 0xffc005,
  white = 0xe8ebed,
  steel = 0x383f48;
const line = 0xa5afb5;

export function hockeyBoards(r) {
  const { solid, glass, panel, art, rod } = r;
  const w = rinkWidth,
    l = rinkLength,
    radius = rinkCorner;
  const x = w - radius,
    z = l - radius;
  // Give each gate the full height of the glass. Clip the curves on
  // the west corners at exactly the same line as the tunnel jamb.
  const left = YOST.gate - r.x - YOST.half,
    right = left + 2 * YOST.half;
  function run(a, b, c, d) {
    const len = Math.hypot(a - c, b - d),
      tx = (c - a) / len,
      tz = (d - b) / len;
    const sign = a * tz - b * tx > 0 ? -1 : 1,
      nx = sign * tz,
      nz = -sign * tx;
    const p = (t, y, f = 0) => [a + tx * t + nx * f, y, b + tz * t + nz * f];
    const strip = (h, k, color, m = r.parts) => m.face(p(0, h), p(len, h), p(len, k), p(0, k), color);
    strip(-0.08, 0.19, maize);
    strip(0.19, 1.1, white);
    strip(1.1, 1.17, 0xb02b3d);
    strip(1.17, 2.57, white, glass);
    strip(2.57, 2.6, line);
    const count = Math.ceil(len / 2.18);
    for (let j = 0; j < count; j++) {
      const t = (j * len) / count;
      rod(p(t, 1.15), p(t, 2.59), 0.027, line, {}, 4);
    }
    rod(p(0, 1.14), p(len, 1.14), 0.054, 0x95293a, {}, 5);
    solid(a, b, c, d, 0.14, -0.15, 2.61);
    if (len > 6) {
      const n = Math.floor(len / 6);
      for (let i = 0; i < n; i++) {
        const [px, py, pz] = p(((i + 0.5) * len) / n, 0.645, 0.018);
        panel(px, py, pz, nx, nz, 4.3, 0.62, i % 2 ? art.cheer : art.michigan);
      }
    }
  }
  const state = YOST.state - r.z;
  run(-w, -z, -w, z);
  run(w, -z, w, state - YOST.stateHalf);
  run(w, state + YOST.stateHalf, w, z);
  for (const s of [-1, 1]) {
    run(right, s * l, x, s * l);
    for (const k of [-1, 1]) {
      const alpha = k < 0 ? Math.acos((-left - x) / radius) : Math.PI * 0.5;
      const at = (i) => [k * (x + radius * Math.cos((i * alpha) / 10)), s * (z + radius * Math.sin((i * alpha) / 10))];
      for (let i = 0; i < 10; i++) run(...at(i), ...at(i + 1));
    }
  }
  // The shared rink drawing and goals run along their local x-axis.
  const place = ([u, y, v]) => [v, y, -u];
  nets({
    rod(a, b, ...rest) {
      rod(place(a), place(b), ...rest);
    },
    solid(u, v, a, b, lo, hi) {
      solid(v - b / 2, -u, v + b / 2, -u, a, lo, hi);
    }
  });
}

export function baskets(r) {
  const { box, rod, solid, glass, panel, art } = r;
  for (const s of [-1, 1]) {
    const beam = (x, y, z, depth, width, height, col) => box(width, height, depth, s * x, y, z, col);
    // Padded wheeled base beyond the end line. The arm actually
    // clears a car, including under the backboard and net.
    beam(17.17, 0.44, 0, 1.67, 2.56, 0.88, blue);
    beam(16.07, 1.34, 0, 1.22, 0.57, 2.6, blue);
    solid(s * 15.78, 0, s * 18.45, 0, 1.64, -0.15, 0.89);
    solid(s * 15.78, 0, s * 16.48, 0, 1.29, 0.86, 2.69);
    panel(s * 15.773, 1.32, 0, -s, 0, 1.06, 0.78, art.emblem);
    for (const k of [-1, 1]) {
      rod([s * 18.18, 0.7, k * 0.56], [s * 15.9, 3.58, k * 0.34], 0.095, steel);
      rod([s * 16.3, 2.38, k * 0.44], [s * 13.18, 3.38, k * 0.48], 0.07, steel);
      rod([s * 15.95, 3.43, k * 0.32], [s * 13.1, 3.43, k * 0.32], 0.12, white, {}, 5);
    }
    const x = s * 13.11;
    glass.face([x, 2.9, -0.9], [x, 2.9, 0.9], [x, 3.98, 0.9], [x, 3.98, -0.9], white);
    for (const k of [-1, 1]) {
      beam(13.11, 3.44, k * 0.89, 0.05, 0.083, 1.09, white);
      beam(13.11, 3.26, k * 0.29, 0.042, 0.09, 0.48, white);
    }
    for (const [y, d] of [
      [2.91, 1.82],
      [3.05, 0.62],
      [3.49, 0.62],
      [3.98, 1.81]
    ])
      beam(13.11, y, 0, d, 0.093, 0.048, white);
    beam(13.105, 2.87, 0, 1.85, 0.14, 0.073, blue);
    beam(13.13, 4.36, 0, 0.83, 0.21, 0.61, steel);
    panel(s * 13.019, 4.36, 0, -s, 0, 0.77, 0.55, art.emblem);
    solid(s * 13.04, 0, s * 16.3, 0, 1.81, 2.83, 3.95);
    const at = (i, drop = 0) => {
      const a = (i * Math.PI) / 8,
        rad = 0.236 - drop * 0.166;
      return [s * (12.755 + rad * Math.cos(a)), 3.05 - drop, rad * Math.sin(a)];
    };
    beam(13.026, 3.045, 0, 0.16, 0.17, 0.049, 0xf05417);
    for (let i = 0; i < 16; i++) {
      rod(at(i), at(i + 1), 0.017, 0xf25418, {}, 5);
      if (!(i % 2)) for (const k of [-1, 1]) rod(at(i), at(i + 2 * k, 0.43), 0.007, white, {}, 4);
      rod(at(i, 0.43), at(i + 1, 0.43), 0.005, white, {}, 4);
    }
  }
}
