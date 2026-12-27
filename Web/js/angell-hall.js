// State Street side of Angell. The auditorium roofs to the east
// remain part of the survey, with Mason and Haven beyond them.
import { campusRooms } from './campus-rooms.js';
import { campusWings } from './campus-wings.js';
import { print } from './metalwork.js';
import { LOBBY as F, DECK, LIFT, PORTICO, openHouse } from './angell-site.js';
import { observatory } from './angell-roof.js';

const stone = [0.717, 0.685, 0.605],
  dark = [0.497, 0.453, 0.39],
  pale = [0.797, 0.78, 0.705],
  bronze = [0.201, 0.16, 0.122];
const travertine = 0xe7d9bd,
  wood = 0x674032,
  gold = 0xbf995a;
const TAU = Math.PI * 2;

// A fluted tapered shaft, three fillets below the capital and square abacus.
// Model the narrowing flutes in the common masonry batch for views up State.
function doric({ B, solid }, x, z) {
  const ring = (i, y, r, flute) => {
    const a = (i * TAU) / 60;
    const rad = r - (flute && i % 3 ? 0.064 : 0);
    return [x + rad * Math.cos(a), F + y, z + rad * Math.sin(a)];
  };
  const courses = [
    [0, 1.18],
    [0.18, 1.18],
    [0.28, 1.121],
    [0.38, 1.121],
    [0.465, 1.05, true],
    [13.49, 0.876, true],
    [13.57, 0.92],
    [13.64, 0.89],
    [13.72, 0.94],
    [13.8, 0.908],
    [14.17, 1.15]
  ];
  for (let k = 1; k < courses.length; k++) {
    const a = courses[k - 1],
      b = courses[k];
    const step = a[2] || b[2] ? 1 : 3;
    for (let i = 0; i < 60; i += step) {
      B.quad(
        B.stone,
        ring(i, ...a),
        ring(i, ...b),
        ring(i + step, ...b),
        ring(i + step, ...a),
        k === 5 && i % 3 === 1 ? stone : pale
      );
    }
  }
  B.box(x - 1.19, x + 1.19, F + 14.16, F + 14.5, z - 1.19, z + 1.19, pale);
  const c = solid(x - 1.04, z - 1.04, x + 1.04, z + 1.04, F - 0.08, F + 14.5);
  c.thin = true;
}

function wings(r, w) {
  const { B, solid } = r;
  const lo = 36,
    top = 57.78;
  for (const [z, Z] of [
    [245.92, 300],
    [340, 396.71]
  ]) {
    const end = z < 300 ? z : Z;
    const far = z < 300 ? 698.75 : 700.6;
    B.box(678, far, lo, top, z, Z, stone);
    solid(678, z, far, Z, lo, top);
    for (const [x, h, H, c] of [
      [677.86, 37, 41.45, dark],
      [677.76, 41.45, 41.81, pale],
      [677.78, 55.96, 56.29, pale],
      [677.6, 56.29, 56.6, dark],
      [677.7, 57.53, top + 0.18, pale]
    ])
      B.box(x, far + 0.07, h, H, z - 0.13, Z + 0.13, c);
    B.box(678.32, far - 0.3, top, top + 0.26, z + 0.23, Z - 0.24, [0.34, 0.33, 0.32]);
    // Repeated tall steel casements flanked by shallow limestone piers.
    const n = 13;
    for (let j = 0; j <= n; j++) {
      const u = z + ((Z - z) * j) / n;
      B.box(677.78, 678.03, 41.8, 55.95, u - 0.28, u + 0.28, pale);
    }
    w.windows(678, Z, 678, z, 41.92, 56, 3.5, (Z - z) / n - 0.01, 2.72, true);
    w.windows(677.86, Z, 677.86, z, 38.8, 41.55, 2.45, (Z - z) / n - 0.01, 2.35);
    if (z < 300) w.windows(678, end, far, end, 41.92, 56, 3.5, 3.75, 1.96, true);
    else w.windows(far, end, 678, end, 41.92, 56, 3.5, 3.75, 1.96, true);
    w.windows(far, z, far, Z, 41.92, 56, 3.5, 3.9, 2.29);
  }
  w.wing(700.58, 363.75, 745.83, 387.16, lo, top, [0.55, 0.338, 0.238]);
  w.windows(745.83, 387.16, 700.58, 387.16, 40.45, 57.61, 4.25, 3.8, 2.3, true);
  B.box(680.4, 700, F + 6.16, DECK - 0.03, 299.88, 340.11, stone);
  solid(680.4, 299.88, 700, 340.11, F + 6.16, DECK);
  for (const x of [680.4, 700]) {
    const s = x === 700 ? 1 : -1;
    w.windows(x, 320 - s * 19.5, x, 320 + s * 19.5, 48.29, 62.5, 4.5, 5.45, 2.68, true);
  }
  for (const s of [-1, 1]) {
    const z = 320 + 20 * s;
    w.windows(690 + s * 9.15, z + s * 0.15, 690 - s * 9.15, z + s * 0.15, 57.79, 63.49, 4.67, 3.48, 2.07);
    const a = Math.min(z, z - 4.53 * s);
    B.box(677.45, 700, 35, F + 6.24, a, a + 4.53, stone);
    solid(677.45, a, 700, a + 4.53, 35, F + 6.24);
  }
}

function portico(r, w) {
  const { B, box, solid, sign, door, art } = r;
  const east = PORTICO.x;
  // Lower paving over the pad, then one wide flight. Allow an uninterrupted
  // climb between any pair of columns. The portico is open on both sides.
  r.stairs(669.6, 320, 674.54, 320, 34.25, 40, F, 12, 0xbab09f, 0xdbd3c5, 0x514b45);
  r.deck(674.53, 300, 680.77, 340, F);
  B.box(674.53, 680.47, 37, F, 300, 340, dark);
  solid(674.53, 300, 680.47, 340, 37, F - 0.25);
  for (const s of [-1, 1]) {
    const z = 320 + s * 18.41;
    B.box(669.44, 675, 37, F + 0.35, z - 1.23, z + 1.23, stone);
    B.box(669.34, 675, F + 0.34, F + 0.47, z - 1.29, z + 1.29, pale);
    solid(669.34, z - 1.29, 675, z + 1.29, 37, F + 0.47);
  }
  for (let i = 0; i < 8; i++) doric(r, 676.32, 302.5 + i * 5);
  const y = F + 14.45;
  for (const [x, h, H, c] of [
    [674.93, 0, 1.33, pale],
    [674.82, 1.3, 1.51, stone],
    [674.91, 1.51, 3.05, stone],
    [674.78, 3.02, 3.38, pale],
    [674.46, 3.38, 3.79, stone],
    [674.65, 3.79, 3.98, dark],
    [675.12, 3.98, 5.73, pale],
    [674.87, 5.69, 5.95, stone]
  ])
    B.box(x, 680.81, y + h, y + H, 299.63, 340.37, c);
  solid(674.46, 299.63, 680.81, 340.37, y, y + 5.95);
  box(674.96, 299.7, 680.56, 340.29, y - 0.033, y, 0xbcae98);
  for (let i = 0; i < 16; i++) B.box(674.86, 680.39, y - 0.26, y, 301.25 + i * 2.5 - 0.148, 301.25 + i * 2.5 + 0.148, stone);
  for (let i = 0; i <= 28; i++) {
    const z = 302.5 + i * 1.25;
    B.box(674.83, 674.93, y + 1.53, y + 3, z - 0.264, z + 0.264, dark);
    for (const u of [-0.193, 0, 0.193]) B.box(674.75, 674.9, y + 1.53, y + 3, z + u - 0.057, z + u + 0.057, pale);
  }
  // The two lines carved on the attic come from the Northwest Ordinance (1787).
  const inscription = art.tile(1792, 106, (g, a, b) => {
    g.fillStyle = '#dfd7c6';
    g.fillRect(0, 0, a, b);
    const lines = [
      'RELIGION  MORALITY  AND  KNOWLEDGE  BEING  NECESSARY  TO  GOOD  GOVERNMENT  AND  THE  HAPPINESS',
      'OF  MANKIND  SCHOOLS  AND  THE  MEANS  OF  EDUCATION  SHALL  FOREVER  BE  ENCOURAGED'
    ];
    lines.forEach((txt, i) => print(g, txt, a / 2, b * (0.27 + 0.45 * i), a - 46 - i * 130, 33, '#645c4b', '70px Georgia'));
  });
  sign(675.095, y + 4.83, 320, -1, 0, 29.8, 1.62, inscription);
  for (const z of [302.58, 337.42]) {
    const point = (i, d, h) => [675.09 - d, y + 4.84 + h * Math.sin((i * TAU) / 24), z + h * Math.cos((i * TAU) / 24)];
    for (let i = 0; i < 24; i++) {
      B.quad(B.stone, point(i, 0, 0.789), point(i + 1, 0, 0.789), point(i + 1, 0.123, 0.69), point(i, 0.123, 0.69), dark);
      B.tri(B.stone, point(i, 0.123, 0.69), point(i + 1, 0.123, 0.69), point(i, 0.26, 0), stone);
    }
  }
  // Three pairs of glazed doors and four full-height lobby lights.
  const priors = [320, 310, 330];
  for (const z of priors) door({ ...PORTICO, z }, 2.7, 3.11, F, bronze, [0.78, 0.62, 0.32]);
  solid(680.21, 304, 680.66, 336, F + 3.11, F + 6.26);
  for (let i = 0; i < 7; i++) {
    const z = 305 + i * 5,
      entry = i % 2 === 1;
    const lo = z - 2.5,
      hi = z + 2.5;
    const half = entry ? 1.35 : 1.58;
    for (const [a, b] of [
      [lo, z - half],
      [z + half, hi]
    ]) {
      B.box(680.14, 680.73, F, F + 6.35, a, b, pale);
      solid(680.14, a, 680.73, b, F, F + 3.12);
    }
    if (!entry) {
      B.box(680.12, 680.71, F, F + 0.91, z - half, z + half, stone);
      solid(680.12, z - half, 680.71, z + half, F, F + 3.15);
    } else {
      B.box(679.94, 680.71, F + 3.1, F + 3.59, z - half - 0.31, z + half + 0.31, bronze);
      sign(679.93, F + 3.34, z, -1, 0, 2.66, 0.388, r.label('ANGELL   HALL', '#372f23', '#f5cf89'));
    }
    w.glass(east, z + half, east, z - half, F + (entry ? 3.58 : 0.87), F + 5.84, 1, bronze, entry ? [] : [F + 3.13]);
    B.box(680.12, 680.71, F + 5.84, F + 6.4, z - half, z + half, pale);
  }
}

function elevator(r, floor) {
  const { x, z } = LIFT;
  const { box, sign, label } = r;
  const upper = floor === DECK;
  box(x - 0.057, z - 1.39, x + 0.045, z + 1.39, floor, floor + 3.14, 0x463530);
  for (const side of [-1, 1]) {
    const u = z + side * 0.508;
    box(x - 0.079, u - 0.5, x, u + 0.5, floor + 0.015, floor + 2.46, 0xa79270);
    for (const h of [0.18, 0.34, 2.2]) box(x - 0.093, u - 0.49, x, u + 0.49, floor + h, floor + h + 0.023, 0x574538);
    for (const k of [-1, 1])
      box(x - 0.101, u + 0.36 * k - 0.016, x, u + 0.36 * k + 0.016, floor + 0.34, floor + 2.21, 0x806847);
    const v = z + side * 1.199;
    box(x - 0.168, v - 0.102, x, v + 0.102, floor, floor + 2.61, gold);
    box(x - 0.193, v - 0.052, x, v + 0.052, floor + 1.036, floor + 1.14, 0xffd68b, r.glow);
  }
  sign(
    x - 0.074,
    floor + 2.835,
    z,
    -1,
    0,
    2.42,
    0.42,
    label(upper ? '1   ↓   Lobby' : '5   ↑   Observatory', '#372d27', '#ffe1a1')
  );
}

function lobby(r) {
  const { m, box, wall, fixture, sign, glow } = r;
  r.room(680.37, 304.61, LIFT.x, 335.39, F, F + 6.21);
  r.floor(680.37, 304.52, 697.65, 335.47, F, '#d2c2aa', 1.3);
  wall(LIFT.x, 304.37, 700, 335.66, 36, F + 6.17, travertine);
  box(680.39, 304.48, 697.61, 335.5, F + 6.1, F + 6.33, 0xe8dcc3);
  elevator(r, F);
  for (const s of [-1, 1]) {
    const end = 320 + s * 15.42;
    const lining = s < 0 ? end + 0.011 : end - 0.011;
    box(680.63, end - 0.068, 697.43, end + 0.068, F, F + 6.13, travertine);
    box(680.68, end - 0.125, 697.4, end + 0.125, F, F + 1.04, 0x776356);
    box(680.64, end - 0.21, 697.4, end + 0.21, F + 0.96, F + 1.1, 0x96816b);
    box(688, lining - 0.24, 690.63, lining + 0.24, F, F + 3.34, wood);
    for (let i = 0; i < 2; i++) {
      const xx = 688.12 + i * 1.22;
      box(xx, end - 0.25, xx + 1.18, end + 0.25, F + 0.17, F + 3.22, 0x945f3d);
      box(xx + 0.17, end - 0.26, xx + 1.01, end + 0.26, F + 1.18, F + 2.94, 0x3c4141);
    }
    sign(689.27, F + 3.68, end - s * 0.14, 0, -s, 3.6, 0.61, r.label(s > 0 ? 'Tisch Hall' : 'Mason Hall'));
    for (const a of [680.71, 696.82])
      box(a, 320 + Math.min(3 * s, s * 15.38), a + 0.47, 320 + Math.max(3 * s, s * 15.38), F + 0.01, F + 0.04, 0x58493e);
    for (const i of [1, 2]) {
      const z = 320 + s * (2.5 + i * 5);
      for (const x of [684.42, 693.52]) {
        const rod = (y, Y, radius, end, c) => m.rod([x, F + y, z], [x, F + Y, z], radius, c, {}, 16, end);
        fixture(x - 0.56, z - 0.56, x + 0.56, z + 0.56, F, F + 5.86);
        rod(0, 0.28, 0.69, 0.69, 0x625045);
        rod(0.28, 0.48, 0.64, 0.52, 0xa49277);
        rod(0.48, 5.41, 0.51, 0.424, 0xd5c5a9);
        rod(5.4, 5.77, 0.45, 0.67, 0xb4a07e);
        m.box(1.39, 0.29, 1.39, x, F + 5.86, z, travertine);
      }
      const x = 696.33;
      fixture(x - 0.41, z - 1.69, x + 0.41, z + 1.69, F, F + 0.49, wood);
      box(x + 0.31, z - 1.69, x + 0.43, z + 1.69, F + 0.44, F + 0.98, wood);
      for (const dz of [-1.06, 0, 1.06]) r.chair(x - 0.079, F, z + dz, -1, 0, i === 1 && dz === 0 ? 'sit' : null, 0.49);
    }
  }
  for (let j = 0; j < 6; j++) {
    const z = 307.5 + j * 5;
    for (const x of [682.48, 689.07, 695.51]) {
      const a = x === 689.07 ? 4.38 : 1.84;
      box(x - a, z - 0.114, x + a, z + 0.114, F + 5.75, F + 6.13, 0xb29e84);
    }
  }
  for (const x of [684.43, 693.53]) box(x - 0.335, 304.51, x + 0.335, 335.52, F + 5.77, F + 6.12, 0xe0cbae);
  for (const z of [310, 315, 320, 325, 330]) {
    m.rod([689, F + 4.31, z], [689, F + 6.06, z], 0.031, wood);
    m.rod([689, F + 4.26, z], [689, F + 4.39, z], 0.43, wood, {}, 10);
    m.rod([689, F + 3.84, z], [689, F + 4.27, z], 0.311, 0xffeac4, glow, 10, 0.373);
    m.rod([689, F + 3.79, z], [689, F + 3.86, z], 0.34, gold, {}, 10);
  }
  // Brass guide in sight on entering. Leave the central sightline to the lift clear.
  for (const z of [316.47, 323.53]) {
    sign(
      LIFT.x - 0.06,
      F + 1.96,
      z,
      -1,
      0,
      2.45,
      1.64,
      r.art.tile(384, 256, (g, w, h) => {
        g.fillStyle = '#203047';
        g.fillRect(0, 0, w, h);
        print(g, 'A N G E L L   H A L L', w / 2, 42, 247, 26, '#ffcb05');
        for (const [j, t] of ['5     Observatory', '3     Planetarium', '1     State Street'].entries())
          print(g, t, w / 2, 102 + j * 51, 256, 28, '#fff6df');
      })
    );
  }
  r.person(692.16, F, 331.29, 0.1, 'stand');
  r.person(692.14, F, 332.73, Math.PI, 'stand');
}

export function buildAngell(B, group, api) {
  const sites = [
    [686, 320],
    [688, 268],
    [688, 362]
  ].map(([x, z]) => api.surveyAt(x, z));
  if (!sites.every(Boolean)) return;
  const r = campusRooms(B, group, api, 'Angell', 'Angell Hall & Observatory', 896),
    w = campusWings(r);
  wings(r, w);
  portico(r, w);
  lobby(r);
  observatory(r, w);
  elevator(r, DECK);
  r.finish({
    arrive: { x: 662.7, z: 320 },
    studyHall: { x: 689, y: F + 1.4, z: 320 },
    open: (l) => l.hour >= 7 && l.hour < 23,
    present: (person, l) => person.y < DECK || openHouse(l)
  });
  return { s: sites[0], replaces: sites.map((s) => s.b), colliders: r.walls };
}
