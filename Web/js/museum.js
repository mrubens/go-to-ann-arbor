// Biological Sciences Building. The public path connects three ground
// floor doors. The second floor doubles back around the open atrium.
import { campusRooms } from './campus-rooms.js';
import { metalwork, print } from './metalwork.js';
import { gallery, westAtrium } from './museum-gallery.js';
import { wings } from './museum-wings.js';

const F = 43.42,
  bridge = F + 6.12,
  top = 73.7,
  steel = 0x343940,
  paint = 0xf6f8f5,
  shadow = 0x9fa5a4;
const glass = [0.57, 0.704, 0.725];
const trim = [0.202, 0.214, 0.229];

// Keep the doors, lower glass and mullions in separate bays. The
// nearest window never spans the door, even while it is swinging.
function screen(r, shell, x, z, normal, l, h, roof, name) {
  const B = r.B;
  const jamb = 1.465,
    y = F + 2.821;
  const bar = (u, w, b, t, d = 0.19) => shell.box(w, t - b, d, u, (b + t) / 2, z, steel);
  const pane = (a, b, v, Y) => B.quad(B.see, [a, v, z], [b, v, z], [b, Y, z], [a, Y, z], glass);
  r.door({ x, z, nx: 0, nz: normal }, jamb * 2, y - F, F, trim);
  r.deck(l, z - 0.51, h, z + 0.51, F);
  shell.box(h - l, 0.359, 0.724, (l + h) / 2, F - 0.181, z + 0.33 * normal, 0xccc7ba);
  for (const [a, b] of [
    [l, x - jamb],
    [x + jamb, h]
  ]) {
    r.solid(a, z - 0.085, b, z + 0.085, 36, roof);
    const n = Math.ceil((b - a) / 2.21);
    for (let i = 0; i <= n; i++) bar(a + ((b - a) * i) / n, 0.066, F, roof);
    bar((a + b) / 2, b - a, F - 0.05, F + 0.18);
    pane(a, b, F + 0.165, y);
  }
  r.solid(x - jamb, z - 0.085, x + jamb, z + 0.085, y, roof);
  bar(x, 0.075, 0.05 + y, roof, 0.139);
  bar((l + h) / 2, h - l, y - 0.04, y + 0.093, 0.231);
  // A full-height strip above the doors needs just one glazing bar.
  pane(l, h, y + 0.055, roof);
  for (let t = F + 5.77; t < roof; t += 3.038) bar((l + h) / 2, h - l, t, t + 0.056, 0.147);
  const w = name ? 10.688 : 5.4,
    height = name ? 1.106 : 0.699;
  const center = y + height * 0.5 + 0.09;
  shell.box(w, height, 0.475, x, center, z + normal * 0.15, 0x172f42);
  const tile = name
    ? r.art.tile(944, 96, (ctx, W, H) => {
        ctx.fillStyle = '#092442';
        ctx.fillRect(0, 0, W, H);
        print(ctx, 'M', 54, H / 2, 73, 61, '#ffcb05', '1000 82px Georgia');
        ctx.fillStyle = '#a4b5bc';
        ctx.fillRect(116, 14, 1, H - 28);
        print(ctx, 'MUSEUM OF NATURAL HISTORY', W * 0.557, H / 2 + 1, W - 171, 37, '#fffdf0');
      })
    : r.label(normal > 0 ? 'West Atrium' : 'Biological Sciences Building');
  const sign = [x - normal * (w * 0.5 - 0.068), x + normal * (w * 0.5 - 0.068)];
  shell.face(
    [sign[0], center - height * 0.436, z + normal * 0.397],
    [sign[1], center - height * 0.436, z + normal * 0.397],
    [sign[1], center + height * 0.436, z + normal * 0.397],
    [sign[0], center + height * 0.436, z + normal * 0.397],
    0xffffff,
    { kind: 1 },
    tile
  );
  r.sign(
    x,
    center,
    z - normal * 0.14,
    0,
    -normal,
    4.02,
    0.47,
    r.label(normal < 0 ? 'North exit  ↑' : name ? 'Main exit  ↑' : 'West exit  ↑', '#35444d')
  );
}
function balustrade(r, x, z, X, Z) {
  const dx = X - x,
    dz = Z - z,
    d = Math.hypot(dx, dz);
  const b = bridge,
    t = b + 1.145;
  r.solid(x - 0.046, z - 0.046, X + 0.046, Z + 0.046, b - 0.17, t);
  r.B.quad(r.B.see, [x, b, z], [X, b, Z], [X, t, Z], [x, t, z], glass);
  for (const h of [b + 0.06, b + 0.18, t]) r.m.rod([x, h, z], [X, h, Z], h === t ? 0.046 : 0.033, h === t ? steel : shadow);
  const n = Math.ceil(d / 2.46);
  for (let j = 0; j <= n; j++) {
    const p = j / n;
    r.m.rod([x + p * dx, b, z + p * dz], [x + p * dx, t, z + p * dz], 0.026, steel, {}, 4);
  }
}
function stairs(r) {
  const stair = (z, Z, lo, hi) => {
    r.stairs(1155.9, z, 1155.9, Z, 4.08, lo, hi, 18, 0xc6bbb0, 0xede8e1, steel);
    // Close the stringers down to the floor so there is no
    // unsupported pocket underneath the upper flight.
    if (lo > F) r.wall(1153.86, Z, 1157.94, z, F, lo - 0.29, paint);
    for (let j = 0; j < 18; j++) {
      const q = (j + 1) / 18;
      r.box(
        1154.02,
        z + q * (Z - z) + 0.259,
        1157.78,
        z + q * (Z - z) + 0.281,
        lo + q * (hi - lo),
        lo + q * (hi - lo) + 0.005,
        0x818182
      );
    }
  };
  const landing = (x, z, X, Z, h) => {
    r.floor(x, z, X, Z, h, '#d8d2c8', 1.46);
    r.wall(x, z, X, Z, F, h - 0.331, paint);
  };
  const mid = (F + bridge) / 2;
  stair(90.94, 85.18, F, mid);
  landing(1153.86, 82.76, 1157.94, 85.18, mid);
  for (const x of [1153.93, 1157.87]) {
    r.solid(x - 0.068, 82.76, x + 0.068, 85.18, F, mid + 1.071);
    for (const h of [0.34, 0.779, 1.085]) r.m.rod([x, mid + h, 82.76], [x, mid + h, 85.18], 0.039, steel);
  }
  stair(82.76, 77, mid, bridge);
  // The small gap to the east finish is behind the banister.
  r.solid(1157.93, 76.9, 1159, 91, F, bridge + 0.12);
  // Level with the window gallery. Northbound visitors pass under
  // this span before they reach the rows of bike racks.
  r.floor(1141.45, 72.64, 1158.85, 77, bridge, '#e0dbd0', 1.46);
  r.solid(1141.45, 72.64, 1158.85, 77, bridge - 0.64, bridge - 0.34);
  r.box(1141.45, 72.64, 1158.86, 77, bridge - 0.645, bridge - 0.31, paint);
  for (const x of [1142.16, 1153.39]) r.fixture(x - 0.227, 73.066, x + 0.226, 73.52, F, bridge - 0.623, paint);
  balustrade(r, 1141.45, 72.71, 1158.84, 72.71);
  balustrade(r, 1141.45, 76.929, 1153.936, 76.929);
  balustrade(r, 1157.868, 76.929, 1158.84, 76.929);
  // The overlook stands to one side, leaving the whole herd and
  // both whales visible from the top step.
  r.floor(1138, 72.64, 1141.45, 96.48, bridge, '#e0dbd0', 1.46);
  r.solid(1138, 72.64, 1141.45, 96.48, bridge - 0.634, bridge - 0.34);
  r.box(1138, 72.64, 1141.45, 96.48, bridge - 0.64, bridge - 0.313, paint);
  balustrade(r, 1138, 72.71, 1141.45, 72.71);
  balustrade(r, 1141.417, 76.929, 1141.417, 96.41);
  balustrade(r, 1138, 96.41, 1141.417, 96.41);
}
function atrium(r) {
  r.room(1138, 64, 1159, 102, F, top);
  r.floor(1138, 64, 1159, 102, F, '#dcdad3', 1.21);
  // The east stair follows a band of oak. On the other side the
  // stone wall opens onto the cafe and the flying reptile.
  for (const [a, b] of [
    [64, 83],
    [95.4, 102]
  ])
    r.wall(1137.82, a, 1138.16, b, F, bridge, paint);
  r.wall(1137.82, 64, 1138.16, 102, bridge, top, paint);
  r.wall(1158.79, 64, 1159.19, 102, F, top, paint);
  for (const side of [-1, 1]) {
    const x = side === 1 ? 1158.76 : 1138.19;
    for (let i = 0; i < 4; i++) {
      const h = bridge + i * 5.821;
      for (const z of [69.85, 80.94, 92.03]) {
        const v = h + 2.823;
        r.box(x - 0.042, z - 4.94, x + 0.042, z + 4.94, v - 0.2, v + 2.075, 0x99b4b7);
        for (let j = -3; j <= 3; j++) r.m.box(0.122, 2.33, 0.046, x, v + 0.931, z + j * 1.607, shadow);
        r.m.box(0.136, 0.084, 9.99, x, v + 1.763, z, shadow);
      }
      r.m.box(0.621, 0.294, 38.13, x, h + 0.2, 83, paint);
      for (let j = 0; j < 9; j++) {
        const z = 66.3 + j * 4.17;
        r.m.box(0.292, 0.051, 2.047, x - side * 0.15, h + 0.032, z, 0xfff7e2, r.glow);
      }
    }
  }
  r.B.quad(r.B.see, [1138, top, 64], [1138, top, 102], [1159, top, 102], [1159, top, 64], glass);
  r.solid(1138, 64, 1159, 102, top, top + 0.3);
  for (let j = 0; j <= 10; j++) {
    const z = 64 + j * 3.8;
    r.m.box(21.13, 0.394, 0.156, 1148.5, top - 0.158, z, shadow);
    r.m.box(21.19, 0.117, 0.258, 1148.5, top - 0.374, z, paint);
  }
  for (let i = 0; i <= 10; i++) r.m.box(0.075, 0.123, 38, 1138 + i * 2.1, top, 83, steel);
  stairs(r);
}
export function buildMuseum(B, group, api) {
  const sites = [api.surveyAt(1147, 86), api.surveyAt(1210, 59)];
  if (!sites.every(Boolean)) return;
  const r = campusRooms(B, group, api, 'Museum', 'Museum of Natural History', 1408);
  const shell = metalwork();
  screen(r, shell, 1147.5, 102, 1, 1138, 1159, top, true);
  screen(r, shell, 1152.41, 64, -1, 1138, 1159, top);
  screen(r, shell, 1101.25, 95.4, 1, 1094, 1110, top);
  wings(r, shell, api, F);
  atrium(r);
  gallery(r, F, bridge);
  westAtrium(r, F, bridge);
  r.finish(
    {
      arrive: { x: 1147.5, z: 114.84 },
      otherEntrances: [
        { key: 'MuseumNorth', name: 'Museum · North', door: 2, arrive: { x: 1152.41, z: 58.6 } },
        { key: 'MuseumWest', name: 'Museum · West', door: 4, arrive: { x: 1101.25, z: 101 } }
      ],
      studyHall: [
        { x: 1147.5, y: F + 1.5, z: 90 },
        { x: 1121.5, y: F + 1.5, z: 89 },
        { x: 1102, y: F + 1.5, z: 81 }
      ],
      open: ({ hour }) => hour >= 9 && hour < 18
    },
    shell
  );
  return { s: sites[0], colliders: r.walls, replaces: sites.map((site) => site.b) };
}
