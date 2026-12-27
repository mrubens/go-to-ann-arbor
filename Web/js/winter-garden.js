// The two doors, main stair and gallery form a continuous walk. The
// classrooms beyond are closed. Dimensions of the public spaces are
// tuned to walking and the chase camera, rather than full floor plans.
import { FLOOR, LANDING, STAIR, heights, rect } from './ross-site.js';
import { studyAreas } from './ross-study.js';

const silver = 0xb2bab9,
  dark = 0x3e4547,
  wood = 0x985331,
  stone = 0xdbd2c2,
  white = 0xe8e6db,
  light = 0xffedcc;
const glow = { kind: 2 };

function masonry({ box, inside, sign, art }) {
  // Pale limestone in the entrance and the darker bands across it.
  function tile(x0, z0, x1, z1) {
    const nx = Math.ceil((x1 - x0) / 1.35),
      nz = Math.ceil((z1 - z0) / 0.97);
    const colours = [0xddd4c1, 0xded7c4, 0xd9cfbc, 0xe1d7c6, 0xddd6c9];
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const x = x0 + (i * (x1 - x0)) / nx,
          u = x0 + ((i + 1) * (x1 - x0)) / nx,
          z = z0 + (j * (z1 - z0)) / nz,
          v = z0 + ((j + 1) * (z1 - z0)) / nz;
        const col = i === 0 || j === 0 || i === nx - 1 || j === nz - 1 ? 0xb8ac94 : colours[(i * 13 + j * 9 + i * j * 3) % 5];
        inside.face([x, 0, z], [x, 0, v], [u, 0, v], [u, 0, z], col);
      }
  }
  tile(865.5, 752.5, 871, 793);
  tile(871, 735, 900, 793);
  tile(900, 735, 913, 744.5);
  tile(903, 715, 913, 735);
  box(864, 753.9, 865.5, 758.1, -0.125, 0, silver);
  box(906, 713.8, 910, 715, -0.18, 0, stone);
  for (const z of [753.7, 758.2, 766.4, 782.75]) box(865.5, z, 900, z + 0.086, 0, 0.006, wood);
  for (const x of [871.2, 883.5, 890.6, 896.9]) box(x, 735, x + 0.079, 793, 0.007, 0.012, wood);
  box(865.6, 754.25, 868.4, 757.75, 0, 0.021, 0x354758);
  box(906.25, 715.1, 909.75, 717.35, 0, 0.021, 0x354758);

  // Interior wall faces. The glazed seminar rooms have deep reveals,
  // pale blinds and a light strip set back behind the mullions.
  function wall(x, z, nx, nz, len, top, clay = false) {
    const at = (u, v, d) => [x + (nx ? nx * d : u), v, z + (nz ? nz * d : u)];
    function panel(a, b, h, H, d, t, col, f) {
      const [x0, , z0] = at(a, h, d - t),
        [x1, , z1] = at(b, H, d);
      box(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), h, H, col, f);
    }
    const n = Math.max(1, Math.round(len / 4.5));
    panel(0, len, 0, top, 0.015, 0.12, clay ? 0x793e2b : stone);
    panel(0, len, 0, 0.145, 0.067, 0.055, dark);
    for (let j = 0; j < n; j++) {
      const a = (j * len) / n,
        b = ((j + 1) * len) / n;
      if (clay) {
        for (let k = 0; k < 5; k++)
          for (let m = 0; m < 4; m++) {
            const u = a + ((b - a) * k) / 5,
              v = u + (b - a) / 5;
            const lo = (m * top) / 4,
              H = lo + top / 4;
            inside.face(
              at(u, lo, 0.03),
              at(v - 0.02, lo, 0.03),
              at(v - 0.02, H - 0.025, 0.03),
              at(u, H - 0.025, 0.03),
              [0xb25a37, 0xad5734, 0xca7049, 0xbe623c][(j + 3 * k + m * 7) % 4]
            );
          }
      }
      if (j % 4 === 3) {
        panel(a + 0.32, b - 0.32, 0.08, 2.83, 0.075, 0.068, 0x673e2a);
        panel(a + 0.46, b - 0.46, 0.14, 2.7, 0.09, 0.035, 0x965834);
        panel(a + 0.5, b - 0.5, 2.76, 2.82, 0.17, 0.12, light, glow);
        panel(a + 0.53, a + 0.567, 0.9, 1.27, 0.16, 0.09, silver);
        continue;
      }
      for (let y = 0; y < top - 3.6; y += LANDING) {
        if (clay && y > 5) continue;
        const out = y > 0.5 ? 0.66 : 0.14;
        panel(a + 0.05, b - 0.05, y + 0.31, y + 3.44, out, out, 0x3b4d55);
        panel(a + 0.1, b - 0.1, y + 2.84, y + 3.35, out + 0.02, 0.04, 0x657c83);
        panel(a + 0.32, b - 0.32, y + 3.18, y + 3.23, out + 0.074, 0.049, light, glow);
        panel(a, b, y + 3.52, y + 3.7, out + 0.22, out + 0.23, silver);
        for (let i = 0; i <= 3; i++) {
          const u = a + ((b - a) * i) / 3;
          panel(Math.max(a, u - 0.04), Math.min(b, u + 0.04), y + 0.25, y + 3.55, out + 0.095, 0.105, dark);
          if (i !== 3 && (i * 3 + j * 7 + y * 5) % 5 < 2)
            panel(u + 0.045, u + (b - a) / 3 - 0.045, y + 1.44, y + 2.74, out + 0.031, 0.04, 0x8e9b9a);
        }
      }
    }
  }
  const H = heights.garden;
  // Warm vertical battens cut the low afternoon sun on the east side.
  for (let j = 0; j < 164; j++) {
    const z = 744.88 + j * 0.29;
    box(899.76, z, 900, z + 0.058, 9.67, 14.52, j % 3 ? 0xa95a33 : 0x984623);
  }
  wall(871, 735, 1, 0, 17.5, H, true);
  wall(865.5, 752.5, 0, 1, 5.5, 11.1);
  wall(871, 735, 0, 1, 32, H);
  wall(903, 715, 1, 0, 20, heights.auditorium, true);
  wall(913, 715, -1, 0, 29.5, heights.auditorium);
  wall(900, 744.5, 0, -1, 13, H, true);
  wall(900, 744.5, -1, 0, 48.5, H, true);
  wall(865.5, 793, 0, -1, 34.5, H);
  box(899.5, 751, 899.95, 760.8, 2.77, 4.08, 0x7c402d);
  sign(899.48, 3.42, 755.9, -1, 0, 9.64, 1.15, art.garden);
  sign(899.25, 1.75, 754, -1, 0, 3.12, 1.24, art.news);
  sign(899.25, 1.75, 757.8, -1, 0, 3.12, 1.24, art.directory);
  sign(856.837, 4.978, 756, -1, 0, 11.57, 0.81, art.canopy);
  sign(861.855, 2.38, 748.1, -1, 0, 6.1, 1.43, art.ross);
  box(905.95, 714.827, 910.05, 715.172, 2.65, 3.41, 0x082743);
  sign(908, 3.025, 714.819, 0, -1, 3.92, 0.72, art.ross);
  sign(908, 3.025, 715.185, 0, 1, 3.92, 0.72, art.ross);
  sign(888.35, 7.24, 735.87, 0, 1, 6.5, 1.59, art.ross);
  sign(870.567, 3.91, 755.98, 1, 0, 4.16, 0.92, art.tappan);
  sign(870.437, 3.91, 755.98, -1, 0, 4.16, 0.92, art.ross);
  sign(908, 3.91, 731.152, 0, 1, 4.16, 0.92, art.mall);
  sign(908, 3.91, 731.026, 0, -1, 4.16, 0.92, art.tappan);
  for (const [x, z, dx, dz, H] of [
    [870.5, 755.98, 0, 1, 11.05],
    [908, 731.09, 1, 0, 10.83]
  ]) {
    box(x - dx * 2.12 - 0.05, z - dz * 2.12 - 0.05, x + dx * 2.12 + 0.05, z + dz * 2.12 + 0.05, 3.42, 4.39, 0x082743);
    for (const s of [-1, 1])
      inside.rod([x + s * dx * 1.74, 4.39, z + s * dz * 1.74], [x + s * dx * 1.74, H, z + s * dz * 1.74], 0.022, silver);
  }
}
function skylights({ B, box, solid, inside, tallFittings }) {
  const H = heights.garden;
  const roof = (x, z, X, Z, y, d) => {
    B.box(x, X, FLOOR + y - 0.21, FLOOR + y, z, Z, [0.54, 0.55, 0.53]);
    box(x, z, X, Z, y - d, y - 0.15, white);
  };
  // Glazing lets real sun through between the ribs. The solid above it
  // catches a landing even over a skylight.
  solid(871, 735, 900, 793, H - 0.29, H);
  roof(871, 735, 900, 743.5, H, 0.64);
  roof(871, 787, 900, 793, H, 0.64);
  roof(871, 743.5, 874, 787, H, 0.64);
  roof(897.5, 743.5, 900, 787, H, 0.64);
  roof(900, 735, 913, 744.5, H, 0.64);
  roof(903, 715, 913, 735, 11.1, 0.54);
  box(865.5, 752.5, 871, 793, 10.83, 11.14, white);
  for (const x of [866.4, 868, 869.6]) box(x, 752.5, x + 0.04, 793, 10.76, 10.84, silver);
  const y = FLOOR + H - 0.05;
  B.quad(B.skylight, [874, y, 743.5], [874, y, 787], [897.5, y, 787], [897.5, y, 743.5], [0.67, 0.78, 0.87]);
  for (let i = 0; i <= 15; i++) {
    const x = 874 + (23.5 * i) / 15,
      w = i % 5 ? 0.064 : 0.24;
    box(x - w, 743.5, x + w, 787, H - (i % 5 ? 0.19 : 0.88), H, silver);
    if (i % 5 === 0) box(x - 0.27, 743.5, x + 0.27, 787, H - 0.98, H - 0.87, white);
  }
  for (let j = 0; j <= 28; j++) {
    const z = 743.5 + (43.5 * j) / 28;
    box(874, z - 0.069, 897.5, z + 0.069, H - 0.18, H - 0.037, silver);
    if (j % 4) continue;
    box(871, z - 0.17, 900, z + 0.17, H - 1.35, H - 0.29, white);
    box(871, z - 0.22, 900, z + 0.22, H - 1.42, H - 1.31, silver);
    for (let i = 0; i < 8; i++) {
      const x = 873 + i * 3.5;
      inside.rod([x - 1.3, H - 1.37, z], [x, H - 2.86, z], 0.07, silver);
      inside.rod([x, H - 2.86, z], [x + 1.3, H - 1.37, z], 0.07, silver);
    }
    box(871, z - 0.074, 900, z + 0.074, H - 2.88, H - 2.78, white);
  }
  const pendant = (x, z, y, h, l) => {
    for (const s of [-1, 1]) inside.rod([x, y, z + s * l * 0.44], [x, h, z + s * l * 0.44], 0.019, silver);
    box(x - 0.115, z - l / 2, x + 0.115, z + l / 2, y - 0.01, y + 0.09, silver);
    box(x - 0.09, z - l / 2, x + 0.09, z + l / 2, y - 0.11, y, light, glow);
  };
  for (const x of [874, 881.84, 889.66, 897.5]) {
    for (let z = 747; z < 787; z += 6.22) pendant(x, z, 10.63, H - 0.89, 4.74);
  }
  for (const z of [719, 726, 733]) for (const x of [905, 911]) pendant(x, z, 5.64, 10.65, 4.29);
  for (let z = 755.7; z < 792; z += 6.17) pendant(868.4, z, 7.8, 10.92, 4.41);

  function pier(x, z, height) {
    const rod = (a, b, d, col) => inside.rod([x, a, z], [x, b, z], d, col, {}, 16);
    rod(0, height, 0.411, white);
    rod(0, 0.134, 0.45, silver);
    rod(height - 0.14, height, 0.5, silver);
    solid(x - 0.36, z - 0.36, x + 0.36, z + 0.36, 0, height);
    tallFittings.push({ x0: x - 0.4, x1: x + 0.4, z0: z - 0.4, z1: z + 0.4 });
  }
  for (const z of [749.71, 762.13, 774.57, 787]) for (const x of [874, 897.5]) pier(x, z, H - 1.42);
  for (const z of [749.71, 762.13, 774.57, 787]) pier(887.65, z, LANDING - 0.35);
}

function grandStair(r) {
  const { box, solid, inside, glass, decks, art, sign } = r;
  const { x, start, end, half, count } = STAIR;
  const L = LANDING,
    left = x - half,
    right = x + half,
    dz = (start - end) / count;
  // Cream treads with dark nosings. Both directions use the same
  // physical height as the visible nosing, including the last step.
  for (let j = 0; j < count; j++) {
    const z = start - j * dz,
      h = ((j + 1) * L) / count;
    box(left, z - dz, right, z, Math.max(0, h - 0.33), h, stone);
    box(left, z - 0.034, right, z + 0.009, h - 0.047, h, silver);
    decks.push({ ring: rect(left, z - dz, right, z), top: FLOOR + h });
  }
  for (const a of [left, right]) {
    glass.face([a, 0.06, start], [a, L, end], [a, L + 1.06, end], [a, 1.12, start], 0xffffff);
    inside.rod([a, 0.04, start], [a, L - 0.04, end], 0.125, silver);
    inside.rod([a, 1.14, start], [a, L + 1.09, end], 0.071, wood);
    for (let j = 0; j <= count; j += 3) {
      const z = start - j * dz,
        h = (j * L) / count;
      box(a - 0.03, z - 0.04, a + 0.03, z + 0.04, h - 0.05, h + 1.11, silver);
      if (j < count) solid(a - 0.064, z - dz * 3, a + 0.064, z, 0, h + 1.48);
    }
  }
  // Solid stair core, pale ribbed facing between the two rails.
  for (let j = 1; j < count; j++) {
    const h = (j * L) / count,
      z = start - j * dz;
    box(left + 0.084, z - dz, right - 0.084, z, 0, h, 0xbe8560);
    for (const s of [-1, 1]) {
      const x0 = x + s * (half - 0.08);
      box(x0 - 0.018, z - 0.069, x0 + 0.018, z - 0.018, 0, h - 0.045, wood);
    }
  }
  solid(left, end - 0.11, right, end, 0, L - 0.43);
  function bridge(a, b, c, d) {
    box(a, b, c, d, L - 0.51, L - 0.16, 0x8d6950);
    box(a, b, c, d, L - 0.19, L - 0.12, dark);
    box(a, b, c, d, L - 0.12, L, stone);
    decks.push({ ring: rect(a, b, c, d), top: FLOOR + L });
    solid(a, b, c, d, L - 0.51, L - 0.37);
    for (let z = b + 0.28; z < d - 0.05; z += 0.27) box(a, z, c, z + 0.134, L - 0.558, L - 0.508, 0xa8754b);
    for (let z = b + 0.86; z < d - 0.06; z += 3.35) box(a + 0.36, z, c - 0.36, z + 0.09, L - 0.58, L - 0.52, light, glow);
  }
  const west = 885.6,
    east = 889.7;
  bridge(871, 735, 900, end);
  bridge(west, end, east, 793);
  function rail(ax, az, bx, bz) {
    glass.face([ax, L, az], [bx, L, bz], [bx, L + 1.06, bz], [ax, L + 1.06, az], 0xffffff);
    inside.rod([ax, L + 1.07, az], [bx, L + 1.07, bz], 0.068, wood);
    inside.rod([ax, L + 0.07, az], [bx, L + 0.07, bz], 0.069, silver);
    const n = Math.ceil(Math.hypot(ax - bx, az - bz) / 1.8);
    for (let i = 0; i <= n; i++) {
      const x = ax + ((bx - ax) * i) / n,
        z = az + ((bz - az) * i) / n;
      box(x - 0.031, z - 0.037, x + 0.031, z + 0.037, L, L + 1.08, silver);
    }
    solid(ax - 0.07, az - 0.07, bx + 0.07, bz + 0.07, L, L + 1.1);
  }
  rail(871, end, left, end);
  rail(right, end, west, end);
  rail(east, end, 900, end);
  rail(west, end, west, 793);
  rail(east, end, east, 793);
  rail(900, 735, 900, end);
  // Hanging from the gallery's wood fascia. Allow the player to walk underneath.
  for (let j = 0; j < 24; j++) {
    const z = 743.9 + j * 2.054;
    if (Math.abs(z - 756) < 1.91) continue;
    const a = art.flags[j % art.flags.length];
    sign(west - 0.105, 4.24, z, -1, 0, 1.164, 1.51, a);
    box(west - 0.145, z - 0.68, west - 0.088, z + 0.68, 4.93, 5.01, silver);
  }
}
export function winterGarden(r, seatAt, inShop) {
  masonry(r);
  skylights(r);
  grandStair(r);
  studyAreas(r, seatAt, inShop);
}
