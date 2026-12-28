// The Michigan League as seen east across Ingalls Mall. The survey has
// a short projecting bay opposite the fountain, between two return walls.
// Proportions estimated from campusinfo.umich.edu/article/accommodations
// and annarbor.org/listing/university-of-michigan-michigan-league/1343/.
// The lower triple-light oriel and the piers step forward in separate planes.
import { F, WEST } from './league-site.js';

export function leagueFront(B, T, e, collider, { brick, lime, shade, glass }) {
  const c = e.L / 2,
    g = F - 0.45,
    cx = e.ax + c * e.tx,
    cz = e.az + c * e.tz;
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
  // The tower's upper masonry bridges the entry. Leave the reveal open
  // through both wall layers, including the projecting limestone surround.
  const halfDoor = WEST.width / 2;
  function pierced(half, far, top, depth, col) {
    box(-half, half, 2.81, top, far, depth, col);
    for (const s of [-1, 1]) {
      const a = s < 0 ? -half : halfDoor,
        b = s < 0 ? -halfDoor : half;
      box(a, b, -1, 2.81, far, depth, col);
    }
  }
  pierced(margin, -0.22, 20.05, 0.065, brick);
  walls.push(solid(-margin, margin, 5.2, 20.22, -5, 0.1));
  for (const s of [-1, 1]) {
    const u = (s * (margin + 3)) / 2,
      half = (margin - 3) / 2;
    box(u - half, u + half, 13.95, 20.76, -4.85, 0.18, brick);
    for (const y of [14.38, 17.41, 19.83, 20.67]) box(u - half - 0.025, u + half + 0.025, y, y + 0.12, -4.87, 0.225, shade);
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
  pierced(half, 0.061, 13.09, 0.49, lime);
  box(-half - 0.11, half + 0.11, 13.04, 13.17, 0.12, 0.6, shade);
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
          const corners = [p(x - 0.153, h, 0.545), p(x, h + 0.138, 0.545), p(x + 0.153, h, 0.545), p(x, h - 0.138, 0.545)];
          for (let k = 0; k < 4; k++) B.tri(B.stone, corners[k], corners[(k + 1) % 4], p(x, h, 0.614), lime);
        }
    }

  // Double doors with narrow sidelights and a segmental fanlight.
  const sill = 0.45,
    spring = 3.27,
    r = 1.68,
    arc = (t) => spring + 0.69 * (1 - t * t);
  for (const s of [-1, 1]) {
    const u = (s * (r + halfDoor)) / 2;
    box(u - 0.276, u + 0.276, sill, 2.8, 0.495, 0.566, wood);
    panes(u, 1.46, 1.21, 0.37, 0.565, 2, 4, false);
    box(u - 0.21, u + 0.21, 0.63, 1.31, 0.565, 0.602, bronze);
    box(u - 0.17, u + 0.17, 0.68, 1.26, 0.602, 0.61, wood);
    box(u - 0.255, u + 0.255, 0.5, 0.59, 0.565, 0.599, brass);
  }
  const band = (a, b, f0, f1, w0, w1, h, col) => {
    const q = (t, w, d) => p(t * (r + w), arc(t) + w + h, d);
    B.quad(B.stone, q(a, w0, f0), q(a, w1, f1), q(b, w1, f1), q(b, w0, f0), col);
  };
  for (let i = 0; i < 24; i++) {
    const a = i / 12 - 1,
      b = (i + 1) / 12 - 1;
    B.quad(B.glass, p(a * r, 2.85, 0.531), p(a * r, arc(a), 0.531), p(b * r, arc(b), 0.531), p(b * r, 2.85, 0.531), glass);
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

  return { walls, roof: g + 20.95 };
}
