// Clay rainscreen, blue glass and pale stone around the public rooms.
// Reference views: https://tour.umich.edu/text-based/locations/ross-school-of-business/
// https://www.kpf.com/story/the-making-of-university-of-michigan-stephen-m-ross-school-of-business
import { TAPPAN, MALL, FLOOR, heights, rect } from './ross-site.js';

const clay = [
  [0.695, 0.32, 0.21],
  [0.736, 0.357, 0.237],
  [0.704, 0.34, 0.227],
  [0.752, 0.36, 0.221],
  [0.669, 0.301, 0.167],
  [0.69, 0.332, 0.215]
];
const grout = [0.37, 0.19, 0.139],
  steel = [0.38, 0.428, 0.45],
  silver = [0.71, 0.745, 0.74],
  shadow = [0.19, 0.225, 0.246];
const limestone = [0.754, 0.717, 0.656],
  coping = [0.628, 0.626, 0.613],
  membrane = [0.467, 0.479, 0.48];
const glass = [0.171, 0.248, 0.3],
  spandrel = [0.17, 0.214, 0.225];

// Vertical strips break at a different height in each bay. Keep the
// recesses wide enough to hold a shadow when seen across the street.
function facade(B, x, z, nx, nz) {
  const y = FLOOR;
  const pt = (u, h, d) => [x + nx * d + (nx ? 0 : u), y + h, z + nz * d + (nz ? 0 : u)];
  function bar(a, b, h, H, d, colour, depth = 0.09) {
    const [u, , v] = pt(a, h, d - depth),
      [p, , q] = pt(b, H, d);
    B.box(u, p, y + h, y + H, v, q, colour);
  }
  function panel(a, b, h, H, d, col, mat = B.stone) {
    const A = pt(a, h, d),
      D = pt(b, H, d);
    if (nx > 0 || nz < 0) B.quad(mat, pt(b, h, d), A, pt(a, H, d), D, col);
    else B.quad(mat, A, pt(b, h, d), D, pt(a, H, d), col);
  }
  function tile(a, b, h, H, d = 0) {
    bar(a, b, h, H, d, grout, 0.21);
    const cols = Math.max(1, Math.round((b - a) / 0.86)),
      rows = Math.max(1, Math.round((H - h) / 1.56));
    for (let i = 0; i < cols; i++) {
      const u = a + ((b - a) * i) / cols,
        v = a + ((b - a) * (i + 1)) / cols;
      for (let j = 0; j < rows; j++) {
        const lo = h + ((H - h) * j) / rows,
          hi = h + ((H - h) * (j + 1)) / rows;
        const k = Math.floor(i * 37 + j * 27 + u * 13 + lo * 29);
        panel(u + 0.009, v - 0.009, lo + 0.01, hi - 0.012, d + 0.013, clay[Math.abs(k) % clay.length]);
      }
      if (i % 4 === 0) bar(u, u + 0.043, h, H, d + 0.066, clay[4]);
    }
  }
  function windows(a, b, h, H, levels, d = 0, blades = false) {
    const n = Math.max(1, Math.round((b - a) / 1.54));
    panel(a, b, h, H, d, glass, B.glass);
    for (let j = 0; j < levels; j++) {
      const y = h + (j * (H - h)) / levels;
      panel(a, b, y, y + 0.53, d + 0.024, spandrel);
      bar(a, b, y + 0.5, y + 0.57, d + 0.094, steel);
      bar(a, b, y + (H - h) / levels - 0.77, y + (H - h) / levels - 0.72, d + 0.068, steel);
    }
    for (let i = 0; i <= n; i++) {
      const u = a + ((b - a) * i) / n;
      bar(u - 0.037, u + 0.037, h, H, d + 0.13, steel, 0.15);
      if (blades && i % 2 === 0) bar(u - 0.049, u + 0.049, h + 0.35, H - 0.19, d + 0.53, silver, 0.44);
    }
    bar(a, b, H - 0.1, H, d + 0.16, coping, 0.18);
  }
  return { tile, bar, panel, windows };
}

function upperWings({ B, solid }) {
  const { south, tower, low, auditorium, garden } = heights;
  function roof(a, b, c, d, h, lo = -4.6) {
    const y = FLOOR + h;
    B.box(a, c, y - 0.31, y, b, d, membrane);
    for (const x of [a, c]) B.box(x - 0.104, x + 0.104, y - 0.17, y + 0.26, b, d, coping);
    for (const z of [b, d]) B.box(a, c, y - 0.17, y + 0.26, z - 0.104, z + 0.104, coping);
    solid(a, b, c, d, lo, h + 0.26);
  }
  function plant(x, z, w, d, H) {
    B.box(x, x + w, FLOOR + H, FLOOR + H + 1.04, z, z + d, steel);
    for (let i = 0; i < 5; i++)
      B.box(x - 0.05, x + w + 0.05, FLOOR + H + i * 0.2, FLOOR + H + 0.08 + i * 0.2, z - 0.055, z + d + 0.055, coping);
  }
  // The L-shaped block above the atrium. Its end rooms extend out
  // over the setbacks behind a deep silver frame.
  roof(900, 734, 923, 778, tower, garden - 0.37);
  roof(900, 778, 912, 829.5, south);
  roof(865.5, 793, 900, 816, south);
  roof(865.5, 816, 900, 830, low);
  roof(862, 715, 903, 735, auditorium);
  roof(862, 735, 871, 752.5, auditorium);
  roof(903, 715, 920.5, 734, auditorium, auditorium - 0.51);
  plant(908, 755, 7, 6, tower);
  plant(870, 800, 8, 6, south);
  plant(903, 792, 5, 9, south);

  function office(x, z, nx, nz, width, h, H) {
    const f = facade(B, x, z, nx, nz);
    const count = Math.max(1, Math.round(width / 7.2));
    f.panel(0, width, h, H, -0.38, shadow);
    for (let i = 0; i < count; i++) {
      const u = (i * width) / count,
        v = ((i + 1) * width) / count;
      const d = i % 3 === 0 ? 1.6 : 2.45;
      f.tile(u, v - d, h, H - 0.18);
      f.windows(v - d, v, h + 0.06, H - 0.16, Math.max(1, Math.round((H - h) / 4.45)), -0.18, true);
    }
    f.bar(0, width, H - 0.19, H + 0.21, 0.08, coping, 0.5);
    f.bar(0, width, h, h + 0.25, 0.09, shadow, 0.54);
  }
  office(900, 734, -1, 0, 44, garden, tower);
  office(900, 778, -1, 0, 15, garden, south);
  office(900, 734, 0, -1, 23, auditorium, tower);
  office(923, 734, 1, 0, 44, -1, tower);
  office(912, 778, 1, 0, 51.5, -1, south);
  office(912, 778, 0, 1, 11, -1, tower);
  office(865.5, 830, 0, 1, 34.5, -3, low);
  office(865.5, 816, 0, 1, 34.5, low, south);
  office(900, 829.5, 0, 1, 12, -1, south);
  office(900, 816, -1, 0, 13.5, low, south);
  office(865.5, 793, 0, -1, 34.5, garden, south);
  office(920.5, 715, 1, 0, 19, -0.4, auditorium);
  // Along Hill and the west end of the high wing.
  const hill = facade(B, 865.5, 793, -1, 0);
  hill.windows(0, 37, -4.3, 5.4, 2);
  hill.tile(0, 8.8, 5.4, south);
  hill.windows(8.8, 18.9, 5.4, south, 5, 0.67, true);
  hill.tile(18.9, 23, 5.4, south);
  hill.tile(23, 37, 5.4, low);
  hill.bar(8.67, 19.06, 5.3, 5.65, 0.86, silver, 1.03);
  for (const u of [8.65, 18.85]) hill.bar(u, u + 0.22, 5.4, south, 0.84, silver, 1.02);
}
function street({ B, solid, sign, entrance }) {
  const { garden, auditorium } = heights;
  const front = facade(B, 862, 715, -1, 0);
  // Tall glass corner across from the Law Quad, with a projecting
  // meeting room and fine sun shades in front of the clay wall.
  front.windows(0, 13.5, -0.75, auditorium, 2, 0, true);
  front.tile(13.5, 37.5, -0.64, auditorium);
  front.windows(18.5, 29, 3.5, 9.3, 1, 0.94, true);
  for (const h of [3.33, 9.27]) front.bar(18.35, 29.15, h, h + 0.21, 1.1, silver, 1.29);
  for (const u of [18.35, 28.95]) front.bar(u, u + 0.2, 3.46, 9.36, 1.1, silver, 1.29);
  front.bar(13.5, 37.5, -0.63, 0.53, 0.11, limestone, 0.22);
  front.bar(0, 37.5, auditorium - 0.08, auditorium + 0.19, 0.28, silver, 0.42);
  // From the main doors south to Hill the transparent gallery
  // overlooks the sunken court. Keep its beams and fins independent
  // of the opening so the glazing never runs across either door.
  entrance(TAPPAN, 752.5, 793, 11.35, 5.56);
  const west = facade(B, TAPPAN.x, 752.5, -1, 0);
  west.windows(0, 40.5, -4.3, -0.023, 1);
  west.bar(0, 40.5, 11.28, 11.61, 0.39, silver, 0.81);
  west.bar(0, 40.5, -0.46, -0.035, 0.35, limestone, 0.55);
  for (let a = 9.5; a < 40; a += 3.05) {
    west.bar(a, a + 0.12, -3.9, 11.3, 0.48, silver, 0.53);
    west.bar(a + 0.14, a + 0.19, 0, 11.27, 0.33, shadow, 0.38);
  }
  for (let j = 0; j < 5; j++) west.bar(9.5, 40.5, 4.98 + j * 0.137, 5.017 + j * 0.137, 0.55 + j * 0.08, silver, 0.33);
  const high = facade(B, 870.75, 735, -1, 0);
  high.windows(0, 58, 11.1, garden, 1, 0.03, true);
  B.box(865.32, 870.82, FLOOR + 11.15, FLOOR + 11.4, 752.5, 793, membrane);
  B.box(862, 871, FLOOR - 0.35, FLOOR + auditorium, 752.32, 752.5, limestone);
  B.box(865.5, 871, FLOOR + 11.35, FLOOR + garden, 792.88, 793, clay[0]);
  solid(865.43, 752.5, 870.88, 793, 11.1, 11.4);

  // North exit faces the pedestrian mall by Kresge. The existing
  // bicycle parking ends just west of this doorway.
  const north = facade(B, 862, 715, 0, -1);
  north.windows(0, 14, -0.86, auditorium, 2, 0.01, true);
  north.tile(14, 23.3, -0.76, auditorium);
  north.windows(23.3, 41, -0.73, auditorium, 2, 0.06, true);
  north.tile(51, 58.5, -0.76, auditorium);
  entrance(MALL, 903, 913, auditorium, 5.46);
  north.bar(40.4, 51.6, 3.42, 3.66, 2.16, steel, 2.38);
  north.bar(0, 58.5, auditorium - 0.1, auditorium + 0.18, 0.17, silver, 0.26);
  B.box(870.75, 900.03, FLOOR + auditorium, FLOOR + garden, 734.91, 735.08, clay[1]);
  solid(913, 715, 920.5, 734, -4, auditorium);
  solid(900, 744.5, 923, 778, -2, garden - 0.37);
  solid(913, 734, 923, 744.5, -2, garden - 0.37);
  // The canopy above the lobby meets Hall's lower wing on the east.
  solid(900, 734.6, 913, 744.5, auditorium, garden - 0.37);
  solid(920.5, 734, 923, 734.61, -2, garden);
  const eastCorner = facade(B, 920.5, 734, 0, -1);
  eastCorner.tile(0, 2.5, -1, auditorium);
  B.box(912.825, 913.02, FLOOR + auditorium - 0.5, FLOOR + garden, 734, 744.5, shadow);
  // Bridge over the lower garden. Recessed band below the canopy.
  B.box(856.9, 865.48, FLOOR - 0.28, FLOOR - 0.033, 752.5, 760, limestone);
  B.box(857, 865.8, FLOOR + 4.56, FLOOR + 4.82, 750.28, 761.82, steel);
  B.box(856.86, 857.04, FLOOR + 4.54, FLOOR + 5.39, 750.18, 761.92, shadow);
  for (let z = 750.2; z < 762; z += 0.41) B.box(857, 865.4, FLOOR + 4.47, FLOOR + 4.56, z, z + 0.345, clay[1]);
  for (const z of [750.2, 761.75]) {
    B.box(856.8, 865.6, FLOOR + 4.46, FLOOR + 5.35, z, z + 0.17, silver);
    B.box(858.1, 858.33, FLOOR - 0.3, FLOOR + 4.54, z - 0.03, z + 0.2, steel);
    solid(858.1, z - 0.03, 858.33, z + 0.2, -0.3, 4.54);
  }
  for (const z of [751.6, 754.1, 757.9, 760.4]) B.box(857.48, 865, FLOOR + 4.437, FLOOR + 4.46, z, z + 0.08, [1, 0.94, 0.79], B.lit);
  const blade = facade(B, 862, 715, -1, 0);
  blade.bar(30, 36.2, 1.64, 3.12, 0.126, shadow);
}

// Seat walls edging Tappan and the little overlook south of the
// canopy. All at the sidewalk, with an open approach from either end.
function plaza({ B, solid, glass, decks }, seatAt) {
  const ash = [0.44, 0.39, 0.344],
    bed = [0.194, 0.155, 0.09],
    wood = [0.58, 0.38, 0.245];
  function bench(x, z, length) {
    const top = FLOOR + 0.372,
      z0 = z - length / 2,
      z1 = z + length / 2;
    B.box(x - 0.31, x + 0.31, FLOOR - 0.49, top - 0.22, z0 + 0.22, z1 - 0.22, ash);
    B.box(x - 0.445, x + 0.445, top - 0.25, top - 0.069, z0, z1, limestone);
    for (let i = 0; i < 7; i++) {
      const X = x - 0.406 + i * 0.12;
      B.box(X, X + 0.101, top - 0.069, top, z0 + 0.03, z1 - 0.03, wood);
    }
    solid(x - 0.43, z0, x + 0.43, z1, -0.4, 0.372).thin = true;
    for (let i = -1; i <= 1; i++) {
      const seat = seatAt(B, x - 0.155, top, z + i * 0.747, -1, 0, 'bench');
      seat.baseY = top - 0.47;
    }
  }
  bench(854.17, 729.5, 3.24);
  bench(854.17, 740.2, 3.24);
  bench(853, 768.1, 3.24);
  // A stone planter around the small arborvitae by the canopy.
  B.box(854.56, 856.24, FLOOR - 0.35, FLOOR + 0.41, 746.58, 748.22, limestone);
  B.box(854.68, 856.12, FLOOR + 0.41, FLOOR + 0.415, 746.7, 748.1, bed);
  solid(854.56, 746.58, 856.24, 748.22, -0.35, 0.41).thin = true;

  const z0 = 760.12,
    z1 = 792;
  B.box(852, 854.48, FLOOR - 1.82, FLOOR - 0.098, z0, z1, limestone);
  decks.push({ ring: rect(852, z0, 854.48, z1), top: FLOOR - 0.098 });
  B.box(853.84, 854.48, FLOOR - 3.55, FLOOR - 0.18, z0, z1, limestone);
  B.box(853.76, 854.53, FLOOR - 0.19, FLOOR + 0.035, z0, z1, coping);
  solid(853.81, z0, 854.48, z1, -3.55, 1.03);
  B.box(853.874, 853.994, FLOOR + 0.976, FLOOR + 1.053, z0, z1, steel);
  for (let i = 0; i <= 20; i++) {
    const z = z0 + (i * (z1 - z0)) / 20;
    B.box(853.91, 854.006, FLOOR, FLOOR + 1, z - 0.049, z + 0.049, steel);
  }
  glass.face([853.95, 0, z0], [853.95, 0, z1], [853.95, 1, z1], [853.95, 1, z0], 0xffffff);
  // Leave the south end open to the rising pavement so a player can
  // get back to Tappan from below the rail.
  {
    const z = z0;
    B.box(853.84, 865.5, FLOOR - 3.55, FLOOR - 0.18, z - 0.21, z + 0.21, limestone);
    solid(853.85, z - 0.14, 865.5, z + 0.14, -3.55, 1.05);
    B.box(853.88, 865.54, FLOOR + 0.971, FLOOR + 1.052, z - 0.044, z + 0.044, steel);
    for (let x = 854; x < 865.5; x += 1.59) B.box(x - 0.04, x + 0.04, FLOOR - 0.24, FLOOR + 1.02, z - 0.05, z + 0.05, steel);
    glass.face([853.99, -0.09, z], [865.44, -0.09, z], [865.44, 1, z], [853.99, 1, z], 0xffffff);
  }
}

export function rossExterior(r, seatAt) {
  upperWings(r);
  street(r);
  plaza(r, seatAt);
}
