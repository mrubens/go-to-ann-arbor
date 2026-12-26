// The Michigan League as seen east across Ingalls Mall. The survey has
// a short projecting bay opposite the fountain, between two return walls.
// Proportions estimated from campusinfo.umich.edu/article/accommodations
// and annarbor.org/listing/university-of-michigan-michigan-league/1343/.
// The lower triple-light oriel and the piers step forward in separate planes.
import { groundHeight } from './terrain.js';
import { LIFT } from './ground-lifts.js';

export function leagueFront(B, T, e, collider, { brick, lime, shade, glass }) {
  const c = e.L * 0.5,
    cx = e.ax + e.tx * c,
    cz = e.az + e.tz * c;
  const g = groundHeight(cx, cz) + LIFT.slab;
  const p = (u, y, d) => [cx + u * e.tx + d * e.nx, g + y, cz + u * e.tz + d * e.nz];
  const box = (a, b, y, h, d, t, col) => T.ebox(e, c + a, c + b, g + y, g + h, d, t, col);
  const paint = (a, b, y, h, d, col, m = B.stone) => B.quad(m, p(a, y, d), p(a, h, d), p(b, h, d), p(b, y, d), col);
  const solid = (a, b, y, h, d, t) =>
    collider(
      [
        [a, d],
        [a, t],
        [b, t],
        [b, d]
      ].map(([u, v]) => {
        const [x, , z] = p(u, 0, v);
        return [x, z];
      }),
      g + y,
      g + h
    );
  const walls = [],
    iron = [0.115, 0.098, 0.089],
    bronze = [0.28, 0.195, 0.115],
    wood = [0.455, 0.245, 0.116],
    brass = [0.81, 0.608, 0.31];
  const margin = e.L / 2;
  // The parapet is higher than the ridge. Keep the cap within its
  // outline and let the roof run into the brick behind the tower.
  box(-margin, margin, -1, 20.05, -5, 0.065, brick);
  walls.push(solid(-margin, margin, -1, 20.22, -5, 0.1));
  for (const s of [-1, 1]) {
    const u = (s * (margin + 3)) / 2,
      half = (margin - 3) / 2;
    box(u - half, u + half, 13.95, 20.76, -4.85, 0.18, brick);
    for (const y of [14.38, 17.41, 19.83, 20.67])
      box(u - half - 0.025, u + half + 0.025, y, y + 0.12, -4.87, 0.225, shade);
    box(u - half, u + half, -0.5, 4.03, 0.066, 0.17, lime);
    box(u - half, u + half, 4.03, 4.2, 0.065, 0.24, shade);
    // Hanging limestone finials on the high flanks, with deep shadows
    // where each corbel narrows. No texture atlas on the small mouldings.
    for (const [w, y, h, f] of [
      [0.46, 19.75, 20.07, 0.46],
      [0.36, 19.49, 19.75, 0.54],
      [0.29, 18.24, 19.49, 0.45],
      [0.21, 17.65, 18.24, 0.38],
      [0.15, 17.49, 17.65, 0.33],
      [0.11, 17.32, 17.49, 0.28],
      [0.13, 20.07, 20.95, 0.31]
    ])
      box(u - w, u + w, y, h, 0.18, f, lime);
    for (const j of [-0.16, 0, 0.16]) box(u + j - 0.043, u + j + 0.043, 18.31, 19.67, 0.449, 0.525, lime);
  }
  box(-3, 3, 14.22, 19.94, 0.06, 0.245, shade);
  box(-3, 3, 19.88, 20.11, 0.07, 0.315, lime);
  for (const u of [-2.16, -0.78, 0.78, 2.16]) box(u - 0.085, u + 0.085, 14.22, 20.06, 0.245, 0.355, lime);
  // A pair of deep-set jambs, dark sash and slender glazing bars.
  const panes = (u, y, h, w, d, nx, ny, trim = true) => {
    const a = u - w * 0.5,
      b = u + w * 0.5;
    if (trim) {
      box(a - 0.115, b + 0.115, y - 0.08, y, d - 0.04, d + 0.12, shade);
      for (const j of [a - 0.065, b + 0.065]) box(j - 0.055, j + 0.055, y, y + h, d - 0.04, d + 0.065, lime);
    }
    paint(a - 0.04, b + 0.04, y, y + h, d + 0.012, iron);
    paint(a + 0.035, b - 0.035, y + 0.055, y + h - 0.055, d + 0.018, glass, B.glass);
    for (let k = 1; k < nx; k++) {
      const t = a + (w * k) / nx;
      paint(t - 0.009, t + 0.009, y + 0.043, y + h - 0.043, d + 0.03, bronze);
    }
    for (let k = 1; k < ny; k++) {
      const t = y + (h * k) / ny,
        bold = k === Math.ceil(ny * 0.55);
      paint(a + 0.02, b - 0.02, t - (bold ? 0.035 : 0.01), t + (bold ? 0.035 : 0.01), d + 0.032, iron);
    }
  };
  panes(0, 18.32, 1.06, 0.73, 0.25, 2, 3);
  for (const u of [-2.45, -0.9, 0, 0.9, 2.45]) panes(u, 13.08, 1.11, 0.715, 0.075, 2, 2, false);

  const half = 4.03;
  box(-half, half, -0.5, 13.09, 0.09, 0.49, lime);
  box(-half - 0.11, half + 0.11, 13.04, 13.17, 0.12, 0.6, shade);
  walls.push(solid(-half, half, -0.5, 13.17, 0, 0.55));
  for (const u of [-3.76, -2.15, 2.15, 3.76]) {
    box(u - 0.115, u + 0.115, -0.36, 13.04, 0.49, 0.6, lime);
    box(u - 0.165, u + 0.165, 12.63, 13.08, 0.59, 0.685, shade);
    box(u - 0.155, u + 0.155, -0.45, 0.83, 0.49, 0.71, shade);
  }
  // The three projecting windows line up with the fanlight and doors.
  box(-2.03, 2.03, 5.34, 13.0, 0.48, 0.67, lime);
  box(-2.21, 2.21, 5.25, 5.4, 0.48, 0.84, shade);
  walls.push(solid(-2.2, 2.2, 5.25, 13.04, 0.47, 0.84));
  for (let j = -6; j <= 6; j++) box(j * 0.307 - 0.052, j * 0.307 + 0.052, 5.015, 5.25, 0.49, 0.728, shade);
  for (const u of [-2.84, -0.96, 0, 0.96, 2.84]) {
    const out = Math.abs(u) > 2 ? 0.5 : 0.675;
    panes(u, 5.5, 2.08, 0.78, out, 2, 5);
    panes(u, 9.23, 1.96, 0.78, out, 2, 5);
  }
  // Diamond lattice reliefs in the two spandrels.
  for (const u of [-2.89, 2.89])
    for (const y of [8.4, 12.11]) {
      paint(u - 0.535, u + 0.535, y - 0.498, y + 0.498, 0.52, shade);
      for (const i of [-1, 0, 1])
        for (const j of [-1, 0, 1]) {
          const x = u + i * 0.322,
            h = y + j * 0.3;
          const corners = [
            p(x - 0.153, h, 0.545),
            p(x, h + 0.138, 0.545),
            p(x + 0.153, h, 0.545),
            p(x, h - 0.138, 0.545)
          ];
          for (let k = 0; k < 4; k++) B.tri(B.stone, corners[k], corners[(k + 1) % 4], p(x, h, 0.614), lime);
        }
    }

  // Three doors in a segmental arch. Build the actual fanlight,
  // reveals and concentric rings on the same curve. The bronze
  // bars terminate at the curve rather than crossing the stone.
  const sill = 0.45,
    spring = 3.27,
    r = 1.68,
    arc = (t) => spring + 0.69 * (1 - t * t);
  paint(-r, r, sill, 2.88, 0.515, bronze);
  for (const u of [-1.092, 0, 1.092]) {
    box(u - 0.517, u + 0.517, sill, 2.8, 0.515, 0.567, wood);
    for (const j of [-0.456, 0.456]) box(u + j - 0.042, u + j + 0.042, sill, 2.79, 0.568, 0.609, bronze);
    paint(u - 0.394, u + 0.394, 0.61, 1.58, 0.573, bronze);
    paint(u - 0.342, u + 0.342, 0.672, 1.525, 0.583, wood);
    box(u - 0.4, u + 0.4, sill, sill + 0.113, 0.569, 0.604, brass);
    panes(u, 1.72, 0.95, 0.713, 0.565, 3, 3, false);
    box(u + 0.25, u + 0.36, 1.22, 1.72, 0.583, 0.622, brass);
    box(u + 0.283, u + 0.327, 1.298, 1.637, 0.621, 0.703, brass);
    box(u + 0.289, u + 0.32, 1.357, 1.58, 0.703, 0.725, bronze);
  }
  const band = (a, b, f0, f1, w0, w1, h, col) => {
    const q = (t, w, d) => p(t * (r + w), arc(t) + w + h, d);
    B.quad(B.stone, q(a, w0, f0), q(a, w1, f1), q(b, w1, f1), q(b, w0, f0), col);
  };
  for (let i = 0; i < 24; i++) {
    const a = i / 12 - 1,
      b = (i + 1) / 12 - 1;
    B.quad(
      B.glass,
      p(a * r, 2.85, 0.531),
      p(a * r, arc(a), 0.531),
      p(b * r, arc(b), 0.531),
      p(b * r, 2.85, 0.531),
      glass
    );
    band(a, b, 0.549, 0.549, 0, 0.058, -0.31, bronze);
    for (const [lo, hi, d, t, col] of [
      [0, 0.075, 0.57, 0.57, bronze],
      [0.075, 0.11, 0.57, 0.721, shade],
      [0.11, 0.216, 0.721, 0.721, lime],
      [0.216, 0.31, 0.721, 0.587, shade],
      [0.31, 0.36, 0.587, 0.64, lime]
    ]) {
      band(a, b, d, t, lo, hi, 0, col);
      if (!i)
        for (const s of [-1, 1])
          B.quad(
            B.stone,
            p(s * (r + lo), sill, d),
            p(s * (r + lo), spring, d),
            p(s * (r + hi), spring, t),
            p(s * (r + hi), sill, t),
            col
          );
    }
  }
  for (let k = -5; k <= 5; k++) {
    const t = k / 6,
      w = k % 3 === 0 ? 0.026 : 0.012;
    paint(t * r - w, t * r + w, 2.83, arc(t) + 0.015, 0.568, bronze);
  }
  box(-r, r, 2.8, 2.9, 0.524, 0.635, wood);
  // The raised outlines take the same clearance as the piers.
  for (const s of [-1, 1]) walls.push(solid(s * 1.694, s * 2.32, sill, 5.4, 0.49, 0.724));

  // Three broad treads share their extents with the porch system, so
  // people and dogs can actually climb them to the doors.
  const top = 1.62,
    riser = sill / 3,
    tread = 0.4,
    w = 2.4;
  for (let i = 0; i < 3; i++) {
    box(-w, w, -0.31, sill - i * riser, i ? top + (i - 1) * tread : 0.48, top + i * tread, i === 0 ? shade : lime);
  }
  const step = (lo, hi, max, walk) => {
    const [x, , z] = p(0, 0, (lo + hi) * 0.5);
    const geo = solid(-w, w, -0.31, max, lo, hi);
    const obb = { cx: x, cz: z, hx: w, hz: (hi - lo) / 2, cs: e.tx, sn: -e.tz };
    walls.push({ ...geo, obb, walk });
  };
  step(0.48, top, sill, { flat: g + sill, stair: true });
  const [ox, , oz] = p(0, 0, top);
  step(top, top + 2 * tread, sill - riser, {
    y0: g + sill,
    ox,
    oz,
    ux: e.nx,
    uz: e.nz,
    n: 2,
    tread,
    riser,
    stair: true
  });
  return { walls, roof: g + 20.95 };
}
