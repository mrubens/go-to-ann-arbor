// Kahn's rubbed stone piers and the edges of the open bell cage.
// Keep the clocks in the campus batch. The interior and doors are
// streamed separately in burton-tower.js, including the high stairs.
import { X, Z, FLOOR, HALF, ENTRY, WIDTH, HEAD, BELFRY, WALL, EIGHT, EAVES, ROOF, entryPads } from './burton-site.js';

const bronze = [0.24, 0.215, 0.173],
  dial = [0.94, 0.91, 0.824],
  gold = [0.72, 0.61, 0.389],
  copper = [0.35, 0.46, 0.415],
  lead = [0.25, 0.28, 0.295],
  black = [0.135, 0.12, 0.105];
const glass = [
  [0.177, 0.208, 0.231],
  [0.24, 0.27, 0.28],
  [0.195, 0.222, 0.251]
];
export const PORTS = [-2.74, 0, 2.74];
export const SILL = 0.63,
  PIER = 0.42;

// A brushed metal tick for the hours. One clock plane per compass
// point. From the south the long hand clears every marker.
function clock(B, dials, nx, nz, side) {
  const mid = FLOOR + 32.96,
    front = ENTRY + 0.137;
  const circle = (r, d, c) => B.faceDisc(X, Z, front, side, 0, mid, r, d, c, B.stone, 48);
  circle(2.47, 0.005, bronze);
  circle(2.393, 0.02, gold);
  circle(2.29, 0.03, dial);
  const at = (u, y, d) => [X + (front + d) * nx - u * nz, mid + y, Z + (front + d) * nz + u * nx];
  for (let h = 0; h < 60; h++) {
    const a = (h * Math.PI) / 30,
      sn = Math.sin(a),
      cs = Math.cos(a);
    const hour = h % 5 === 0;
    const w = hour ? (h % 15 === 0 ? 0.08 : 0.059) : 0.022,
      r = hour ? 1.79 : 2.055;
    const p = (q, t) => at(cs * q + sn * t, sn * q - cs * t, 0.048);
    B.quad(B.stone, p(r, -w), p(2.194, -w), p(2.194, w), p(r, w), hour ? black : bronze);
  }
  circle(0.158, 0.125, gold);
  circle(0.097, 0.24, bronze);
  dials.push({ x: X + front * nx, y: mid, z: Z + front * nz, nx, nz });
}

export function buildTowerShell(B, dials, sides, stone, base) {
  const at = (y) => FLOOR + y;
  const square = (r, a, b, c) => B.box(X - r, X + r, at(a), at(b), Z - r, Z + r, c);
  square(HALF - 0.07, -1.8, -0.05, base);
  square(ENTRY, 4.27, EIGHT - 0.12, stone);
  for (const [x, z, w, d, y] of entryPads) B.box(X + x, X + w, at(-0.7), at(y), Z + z, Z + d, base);

  sides.forEach(([nx, nz], side) => {
    // u runs along each face. Caller specifies distance from tower axis.
    const panel = (u, v, low, high, inner, outer, tint, mesh) =>
      B.faceBox(X, Z, 0, side, u, v, at(low), at(high), inner, outer, tint, mesh);

    // Each relief stops at the jambs. No plinth course across either door.
    const door = side < 2;
    const spans = door
      ? [
          [-HALF, -WIDTH / 2],
          [WIDTH / 2, HALF]
        ]
      : [[-HALF, HALF]];
    for (const [u, v] of spans) {
      panel(u, v, -0.08, 4.31, WALL, ENTRY, base);
      panel(u, v, -0.3, 0.28, ENTRY, ENTRY + 0.095, bronze);
      panel(u, v, 0.28, 0.71, ENTRY, ENTRY + 0.068, base);
    }
    if (door) {
      panel(-WIDTH / 2, WIDTH / 2, HEAD, 4.31, WALL, ENTRY, base);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const u = WIDTH / 2 + i * 0.13;
          panel(
            s * u,
            s * (u + 0.116),
            -0.06,
            HEAD + 0.137 * (i + 1),
            ENTRY - 0.018,
            ENTRY + 0.097 - i * 0.026,
            i ? stone : bronze
          );
          if (s > 0)
            panel(
              -u - 0.125,
              u + 0.125,
              HEAD + i * 0.13,
              HEAD + i * 0.13 + 0.12,
              ENTRY,
              ENTRY + 0.093 - i * 0.026,
              i ? stone : bronze
            );
        }
      }
      panel(-1.87, 1.87, 3.27, 3.95, ENTRY, ENTRY + 0.02, bronze);
      panel(-2.07, 2.07, 3.95, 4.11, ENTRY, ENTRY + 0.44, stone);
    }
    panel(-HALF, HALF, 4.11, 4.27, ENTRY, ENTRY + 0.092, stone);
    // The offices between lobby and clock room are closed.
    for (let f = 0; f < 6; f++) {
      const bottom = 4.59 + 4.146 * f;
      for (const [i, u] of [-1.67, 0, 1.67].entries()) {
        panel(u - 0.535, u + 0.535, bottom, bottom + 3.21, ENTRY, ENTRY + 0.034, bronze);
        panel(
          u - 0.459,
          u + 0.459,
          bottom + 0.097,
          bottom + 3.124,
          ENTRY + 0.036,
          ENTRY + 0.041,
          glass[(f + i + side) % 3],
          B.glass
        );
        for (const lift of [0.86, 2.13])
          panel(u - 0.48, u + 0.48, bottom + lift, bottom + lift + 0.056, ENTRY + 0.037, ENTRY + 0.065, bronze);
        panel(u - 0.58, u + 0.58, bottom - 0.095, bottom + 0.017, ENTRY, ENTRY + 0.138, base);
      }
    }
    for (const a of [-2.51, -0.835, 0.835, 2.51]) panel(a - 0.13, a + 0.13, 4.27, EIGHT - 0.12, ENTRY, ENTRY + 0.161, stone);
    // Narrow reveals on the corners run from the plinth to the cap.
    for (const s of [-1, 1]) {
      panel(3.17 * s, (HALF - 0.17) * s, -0.1, BELFRY, ENTRY, HALF - 0.171, stone);
      panel(3.45 * s, 4.08 * s, 0.12, BELFRY + 0.39, HALF - 0.185, HALF + 0.018, stone);
      panel(5.12 * s, 5.4 * s, 4.11, BELFRY, HALF - 0.174, HALF - 0.065, base);
      panel(5.73 * s, HALF * s, -0.31, BELFRY, HALF - 0.2, HALF, stone);
    }
    panel(-HALF, HALF, EIGHT - 0.12, BELFRY, WALL, ENTRY, stone);
    panel(-3.17, 3.17, EIGHT - 0.12, EIGHT + 0.095, ENTRY, ENTRY + 0.21, base);
    panel(-2.79, 2.79, EIGHT + 0.095, BELFRY - 0.55, ENTRY, ENTRY + 0.136, base);
    clock(B, dials, nx, nz, side);

    // Open-air chamber. The parapet is low enough to look out over the quad.
    panel(-HALF - 0.06, HALF + 0.06, BELFRY - 0.56, BELFRY - 0.27, WALL, HALF + 0.06, base);
    panel(-HALF - 0.109, HALF + 0.109, BELFRY - 0.27, BELFRY - 0.019, WALL, HALF + 0.109, stone);
    panel(-HALF, HALF, BELFRY - 0.019, BELFRY + SILL, WALL, HALF - 0.119, stone);
    panel(-HALF, HALF, BELFRY + SILL, BELFRY + SILL + 0.102, WALL - 0.05, HALF, base);
    for (const s of [-1, 1]) {
      panel(3.88 * s, HALF * s, BELFRY, EAVES, WALL, HALF - 0.12, stone);
      panel(4.28 * s, 5.19 * s, BELFRY, EAVES + 0.32, HALF - 0.12, HALF + 0.036, stone);
      panel((1.37 - PIER / 2) * s, (1.37 + PIER / 2) * s, BELFRY, EAVES, WALL, HALF - 0.13, base);
      panel(1.225 * s, 1.515 * s, BELFRY + 0.36, EAVES + 0.13, HALF - 0.132, HALF + 0.04, stone);
    }
    for (const u of PORTS) {
      for (let i = 0; i < 3; i++) {
        const half = 1.16 - i * 0.12;
        for (const s of [-1, 1])
          panel(s * half + u, s * (half - 0.12) + u, EAVES - 1.76 + i * 0.216, EAVES - 0.66, WALL, HALF - 0.15, stone);
      }
      panel(u - 1.17, u + 1.17, EAVES - 1.082, EAVES - 0.551, WALL, HALF - 0.112, base);
    }
    panel(-HALF, HALF, EAVES - 0.68, EAVES, WALL, HALF, stone);
  });

  // Setbacks measured in the 2016 survey, with a small four-sided cap.
  square(HALF + 0.12, EAVES, EAVES + 0.27, base);
  square(HALF - 0.17, EAVES + 0.27, 51.43, stone);
  for (let i = 0; i < 4; i++) {
    for (let j = -3; j <= 3; j++) {
      const u = j * 1.28;
      B.faceBox(X, Z, HALF - 0.17, i, u - 0.28, u + 0.28, at(EAVES + 0.52), at(51.18), 0, 0.01, lead);
      for (let n = 0; n < 3; n++) {
        const a = EAVES + 0.88 + n * 0.943;
        B.faceBox(X, Z, HALF - 0.17, i, u - 0.27, u + 0.27, at(a), at(a + 0.087), 0.01, 0.11, bronze);
      }
    }
  }
  square(HALF - 0.013, 51.36, 51.68, base);
  square(5.92, 51.68, 53.75, stone);
  square(5.976, 53.75, 54.052, base);
  B.hip(X - 5.87, X + 5.87, Z - 5.87, Z + 5.87, at(54.052), at(ROOF), copper);
}
