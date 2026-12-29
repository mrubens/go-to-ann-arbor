// Public route based on the U-M Library floor guides, with the paths
// through the stacks compressed. See Assets/Tools/campus-buildings.md.
import { DIAG, UGLI, HATCHER as F, SHAPIRO as S, BRIDGE as U, rect } from './campus-sites.js';
import { campusRooms } from './campus-rooms.js';
import { campusWings } from './campus-wings.js';
import { studyFurniture } from './campus-study.js';
import { northRooms, southRooms, shapiroRooms } from './library-rooms.js';

const buff = [0.738, 0.625, 0.475],
  stone = [0.782, 0.73, 0.64],
  grey = [0.568, 0.535, 0.482];
const copper = [0.294, 0.343, 0.316],
  trim = [0.239, 0.247, 0.242],
  red = [0.552, 0.308, 0.21];
const foundation = 34;

function hatcher(r, w) {
  const { B, solid, deck } = r;
  // Reading room under a hipped roof on the Diag, flat roofs over the rear wings.
  const eaves = F + 16.94;
  const ridge = F + 24.52;
  for (const [x, X] of [
    [811, 823.5],
    [853.5, 866]
  ])
    w.wing(x, 339.25, X, 358, F - 5, eaves, buff);
  for (const [x, X] of [
    [813, 832.5],
    [844.5, 866]
  ]) {
    w.wing(x, 358, X, 376, foundation, eaves, buff);
    const a = x < 830 ? 823.5 : 844.5,
      b = x < 830 ? 832.5 : 853.5;
    w.wing(a, 354.8, b, 358, foundation, eaves, buff);
  }
  for (const [x, X] of [
    [809, 833],
    [844, 870.5]
  ])
    w.wing(x, 376, X, 394, foundation, 60.5, buff);
  B.box(832.5, 844.5, 53.31, 58.38, 355, 376, buff, B.brick);
  B.box(833, 844, 53, 60.47, 376, 394, buff, B.brick);
  solid(832.5, 355, 844.5, 394, 53.31, 58.38);
  for (const [x, z, X, Z] of [
    [811, 358, 811, 339.25],
    [866, 339.25, 866, 358],
    [813, 376, 813, 358],
    [866, 358, 866, 376],
    [809, 394, 809, 376],
    [870.5, 376, 870.5, 394],
    [833, 394, 809, 394],
    [870.5, 394, 844, 394]
  ])
    w.windows(x, z, X, Z, 41.5, 59, 3.94, 3.29, 1.57, true);
  // A continuous bottom prevents the Diag from being visible from below.
  B.box(823.5, 853.5, foundation, F - 0.04, 339.2, 354.78, grey);
  B.box(823.5, 853.5, foundation, U - 0.74, 367.41, 376, grey);
  B.box(833, 844, foundation, U - 0.44, 376, 394, grey);
  B.box(811.02, 866.04, 58.1, 58.76, 358, 376, grey);
  solid(823.5, 339.2, 853.5, 354.8, foundation, F - 0.42);
  solid(832.5, 367.4, 844.5, 394, foundation, U - 0.6);
  for (let i = 0; i < 2; i++) {
    const y = eaves + i * 0.19,
      d = i * 0.32;
    B.box(810.8 - d, 866.2 + d, y - 0.3, y, 339.12 - d, 358.1 + d, stone);
  }
  const edge = [
    [810.6, eaves + 0.2, 338.9],
    [866.4, eaves + 0.2, 338.9],
    [866.4, eaves + 0.2, 358.4],
    [810.6, eaves + 0.2, 358.4]
  ];
  const a = [821, ridge, 348.55],
    b = [856, ridge, 348.55];
  B.quad(B.stone, edge[1], edge[0], a, b, copper);
  B.quad(B.stone, edge[3], edge[2], b, a, copper);
  B.tri(B.stone, edge[0], edge[3], a, copper);
  B.tri(B.stone, edge[2], edge[1], b, copper);
  B.box(821, 856, ridge - 0.14, ridge + 0.13, 348.35, 348.75, trim);
  solid(811, 339.25, 866, 358.3, eaves - 0.14, eaves + 0.22);
  // Two shallow treads shared by all five pairs of swinging doors.
  for (const [z, Z, y] of [
    [335.95, 336.68, F - 0.148],
    [336.68, 338.72, F]
  ]) {
    B.box(822.65, 854.35, F - 0.75, y, z, Z, stone);
    deck(822.65, z, 854.35, Z, y);
  }
}

function south(r, w) {
  const { B, solid } = r;
  // North link. Deep piers and bands of horizontal glazing between
  // Hatcher's upper floors leave the full width of the gallery free.
  w.wing(833, 394, 844, 410, foundation, U - 0.35, grey);
  w.wing(833, 394, 844, 410, U + 4.3, 64.7, buff);
  for (const x of [833, 844]) {
    w.glass(x, 394, x, 409, U, U + 4.09, 2.2, trim, [U + 0.95, U + 3.37]);
    solid(x - 0.08, 394, x + 0.08, 409, U - 0.4, U + 4.3);
    w.windows(x, 394, x, 409, U + 4.36, 64.49, 3.86, 2.5, 1.95);
  }
  // Hatcher South rises well above North in the lidar. The ends are
  // broad masonry piers; narrow alternating fins shade the long faces.
  const top = 84.29;
  w.wing(797.5, 410, 883, 425, foundation, U - 0.36, buff);
  w.wing(797.5, 410, 883, 425, U + 3.98, top, buff);
  w.wing(797.5, 410, 833, 425, U - 0.36, U + 3.98, buff);
  w.wing(844, 410, 883, 413.64, U - 0.36, U + 3.98, buff);
  w.wing(882.62, 413.64, 883, 415, U - 0.36, U + 3.98, buff);
  w.wing(882.62, 419, 883, 425, U - 0.36, U + 3.98, buff);
  w.wing(833, 420.2, 882.62, 425, U - 0.36, U + 0.23, buff);
  B.box(833, 883, U - 0.33, U, 420.18, 425, stone);
  B.box(833, 883, U + 3.54, U + 4.13, 420.2, 425, stone);
  w.glass(833, 420.2, 882.65, 420.2, U + 0.07, U + 3.62, 2.06, trim, [U + 0.83, U + 2.89]);
  solid(833, 420.2, 882.72, 420.34, U, U + 3.99);
  for (const [x, X, z, sg] of [
    [801, 879.5, 425, 1],
    [801, 831, 410, -1],
    [845, 879.5, 410, -1]
  ]) {
    const offset = z + sg * 0.051;
    for (let y = 53.5; y < top - 3.12; y += 3.68) {
      B.quad(B.glass, [x, y, offset], [X, y, offset], [X, y + 2.57, offset], [x, y + 2.57, offset], [0.298, 0.328, 0.359]);
      B.box(x, X, y + 2.59, y + 2.81, z - 0.24, z + 0.24, grey);
    }
    for (let a = x; a <= X; a += 1.84) B.box(a - 0.21, a + 0.21, U + 4.18, top - 0.81, z - 0.423, z + 0.423, stone);
  }
  B.box(827, 851, top, top + 2.08, 411, 421, grey);
  B.box(814, 822, top, top + 1.13, 413, 419, stone);
  for (const [x, X] of [
    [800, 832],
    [845, 880]
  ])
    w.windows(X, 425, x, 425, 40.52, 47.6, 3.45, 2.65, 1.85);
  // Open underneath. The bridge is a separate city polygon and must
  // be replaced alongside both libraries, or it becomes a wall.
  B.box(883, 902, U - 0.71, U - 0.06, 414.77, 419.23, grey);
  B.quad(B.stone, [883, U - 0.71, 415], [902, U - 0.71, 415], [902, U - 0.71, 419], [883, U - 0.71, 419], stone);
  B.box(883, 902, U + 3.43, U + 3.85, 414.76, 419.24, grey);
  solid(883, 415, 902, 419, U - 0.71, U - 0.14);
  solid(883, 415, 902, 419, U + 3.45, U + 3.85);
  for (const z of [415, 419]) {
    w.glass(883, z, 902, z, U, U + 3.48, 2.02, trim, [U + 0.46, U + 2.95]);
    solid(883, z - 0.09, 902, z + 0.09, U, U + 3.52);
    B.box(883, 902, U + 0.89, U + 0.965, z - 0.167, z + 0.167, trim);
  }
}

function shapiro(r, w) {
  const { B, solid, deck } = r;
  // Setbacks at the north entry, the long brick west elevation and
  // the high atrium beside the stair from the bridge.
  const roof = 58.28;
  w.wing(902.5, 431.7, 946.5, 484, foundation, roof, red);
  w.wing(902, 419, 915.5, 431.7, foundation, roof, red);
  w.wing(937, 420, 946.5, 431.7, foundation, roof, red);
  w.wing(905, 410, 924, 415, foundation, roof, red);
  w.wing(931, 410, 937, 415, foundation, roof, red);
  w.wing(902, 415, 909, 419, foundation, U - 0.43, red);
  w.wing(902, 415, 937, 431.7, U + 3.85, roof, red);
  w.wing(924, 410, 931, 415, S + 5.16, roof, red);
  w.wing(910, 406.5, 915.5, 410, foundation, roof, red);
  for (const [x, z, X, Z] of [
    [902.5, 484, 902.5, 431.7],
    [902, 431.7, 902, 419],
    [946.5, 420, 946.5, 484],
    [946.5, 484, 902.5, 484],
    [915.5, 410, 924, 410],
    [910, 406.5, 915.5, 406.5],
    [931, 410, 937, 410]
  ]) {
    w.windows(x, z, X, Z, S, roof - 0.2, 4.12, 3.4, 2.41);
  }
  w.windows(902, 415, 909, 415, S, roof, 4.12, 2.78, 1.98);
  w.windows(924, 410, 931, 410, S + 8.13, roof, 4.12, 2.86, 1.81, true);
  // Slender limestone surrounds, dark lintels and string courses at
  // each floor break up the brick seen on the way in from the Diag.
  for (const [a, b, z] of [
    [905, 910, 410],
    [910, 915.5, 406.5],
    [915.5, 924, 410],
    [924, 931, 410],
    [931, 937, 410]
  ]) {
    for (const x of [a + 0.21, b - 0.21]) B.box(x - 0.18, x + 0.18, S - 0.46, roof - 0.17, z - 0.241, z + 0.11, stone);
    for (let j = 0; j < 5; j++) {
      const y = S + 0.37 + j * 4.12;
      if (a === 924 && j < 2) continue;
      B.box(a, b, y - 0.25, y, z - 0.216, z + 0.015, stone);
    }
  }
  w.windows(905, 410, 910, 410, S, roof, 4.12, 2.46, 1.56, true);
  for (let z = 433; z < 482; z += 10.23) B.box(902.21, 902.55, S - 0.38, roof - 0.14, z - 0.19, z + 0.19, stone);
  for (let y = S + 0.37; y < roof; y += 4.12) B.box(902.26, 902.59, y - 0.18, y, 432, 484, stone);
  B.box(905.04, 936.94, roof - 0.08, roof + 0.13, 410.04, 431.7, trim);
  B.box(902.55, 946.46, roof - 0.05, roof + 0.124, 420.11, 483.81, trim);
  for (const x of [910, 924, 937]) {
    B.box(x - 1.5, x + 1.5, roof + 0.12, roof + 1.25, 441.2, 447.5, grey);
    B.box(x - 1.64, x + 1.64, roof + 1.25, roof + 1.41, 441.14, 447.54, trim);
  }
  for (const x of [902.5, 946.5]) {
    for (let z = 432; z <= 484; z += 10.23) B.box(x - 0.273, x + 0.273, S - 0.41, roof - 0.06, z - 0.35, z + 0.35, stone);
  }
  for (const [a, b] of [
    [924, 926.1],
    [928.9, 931]
  ]) {
    w.glass(a, 406.5, b, 406.5, S, S + 4.88, 1.17, trim, [S + 2.7]);
    solid(a, 406.42, b, 406.58, foundation, S + 4.88);
  }
  w.glass(926.1, 406.5, 928.9, 406.5, S + 2.7, S + 4.88, 1.44);
  solid(926.1, 406.42, 928.9, 406.58, S + 2.7, S + 5.4);
  r.door(UGLI, 2.8, 2.7, S);
  for (const x of [924, 931]) {
    w.glass(x, 406.5, x, 410, S, S + 4.88, 1.2, trim, [S + 2.7]);
    solid(x - 0.13, 406.5, x + 0.13, 415, foundation, S + 4.99);
  }
  B.box(923.79, 931.21, S + 4.88, S + 5.43, 406.22, 410, stone);
  B.box(923.3, 931.7, S + 3.06, S + 3.84, 404.6, 406.62, trim);
  r.sign(UGLI.x, S + 3.45, 404.57, 0, -1, 6.21, 0.747, r.label('SHAPIRO   LIBRARY', '#293430'));
  for (const [z, Z, y] of [
    [404.36, 404.98, S - 0.15],
    [404.98, 406.53, S]
  ]) {
    B.box(923.37, 931.63, S - 0.6, y, z, Z, stone);
    deck(923.37, z, 931.63, Z, y);
  }
}

export function buildLibraries(B, T, group, api) {
  const sites = [
    [840, 365],
    [840, 412],
    [890, 417],
    [918, 435]
  ].map(([x, z]) => api.surveyAt(x, z));
  if (!sites.every(Boolean)) return;
  const r = campusRooms(B, group, api, 'Hatcher', 'Hatcher and Shapiro Libraries', 1536);
  const w = campusWings(r),
    study = studyFurniture(r);
  hatcher(r, w);
  api.hatcherFront(B, T, r, F);
  south(r, w);
  const shapiroDoor = r.doors.length;
  shapiro(r, w);
  northRooms(r, study);
  southRooms(r, study);
  shapiroRooms(r, study);
  r.finish({
    arrive: { x: DIAG.x, z: 326.5 },
    // Each end is a separate destination. The glass bridge belongs to neither.
    buildingAt: x => x <= 883 ? 'Hatcher' : x >= 902 ? 'Shapiro' : null,
    otherEntrances: [{ key: 'Shapiro', name: 'Shapiro Library', door: shapiroDoor, arrive: { x: UGLI.x, z: 399.5 } }],
    awnings: [
      [823.5, 338.64, 853.5, 372, F],
      [833, 372, 844, 414, U],
      [833, 413.8, 883, 420.2, U],
      [883, 415, 902, 419, 38],
      [902, 406.5, 937, 431.7, S]
    ].map(([x, z, X, Z, floor]) => ({ ring: rect(x, z, X, Z), floor, ceil: U + 10 })),
    studyHall: [
      { x: 838.5, y: U + 1.25, z: 347 },
      { x: 927.5, y: S + 1.25, z: 424 }
    ],
    open: ({ hour }) => hour >= 7 && hour < 23
  });
  return { s: sites[0], replaces: sites.map((v) => v.b), colliders: r.walls };
}
