// Angell's 16-inch reflector lives under the drum. Out on the deck
// the smaller fork-mounted instruments give a clear view over the parapet.
import { DECK as Y, DOME, LIFT, TELESCOPES } from './angell-site.js';
import { print } from './metalwork.js';
const slate = [0.288, 0.285, 0.273],
  cream = [0.758, 0.733, 0.676],
  bronze = [0.25, 0.221, 0.21];
const TAU = Math.PI * 2;

function observatoryDome({ B, m, solid, box, sign, art }) {
  const { x, z, radius: R } = DOME;
  const N = 48,
    shoulder = Y + 2.62;
  const point = (i, r, y) => [x + r * Math.cos((i * TAU) / N), y, z + r * Math.sin((i * TAU) / N)];
  const courses = [
    [Y, R],
    [Y + 0.31, R],
    [Y + 0.36, R - 0.13],
    [Y + 2.31, R - 0.13],
    [Y + 2.34, R + 0.05],
    [shoulder, R + 0.05],
    [shoulder + 0.08, R]
  ];
  for (let j = 1; j < courses.length; j++) {
    const [lo, a] = courses[j - 1],
      [hi, b] = courses[j];
    for (let i = 0; i < N; i++)
      B.quad(B.stone, point(i, a, lo), point(i, b, hi), point(i + 1, b, hi), point(i + 1, a, lo), j === 3 ? cream : slate);
  }
  // Sweep ribs about an east-west axis. Leave a dark meridian opening
  // between two raised shutter rails crossing the crown.
  const arc = (s, e, h = 0) => {
    const d = (R + h) * Math.cos(e);
    return [x + (R + h) * Math.sin(e), shoulder + d * Math.sin(s), z + d * Math.cos(s)];
  };
  for (let j = 0; j < 24; j++) {
    const a = ((j - 12) * Math.PI) / 24,
      b = a + Math.PI / 24;
    const slit = j === 11 || j === 12;
    for (let i = 0; i < 24; i++) {
      const u = (i * Math.PI) / 24,
        v = ((i + 1) * Math.PI) / 24;
      const open = slit && i >= 1 && i < 14;
      const c = open ? [0.046, 0.052, 0.063] : j % 4 === 1 ? [0.68, 0.69, 0.675] : [0.751, 0.746, 0.716];
      B.quad(B.stone, arc(u, a), arc(u, b), arc(v, b), arc(v, a), c);
      if ((j % 3 === 0 && !slit) || j === 11 || j === 13) {
        const rail = j === 11 || j === 13;
        const h = rail ? 0.157 : 0.037;
        B.quad(B.stone, arc(u, a), arc(u, a, h), arc(v, a, h), arc(v, a), slate);
        if (rail)
          B.quad(B.stone, arc(u, a - 0.014, h), arc(u, a + 0.014, h), arc(v, a + 0.014, h), arc(v, a - 0.014, h), cream);
      }
    }
  }
  const wall = solid(x - R, z - R, x + R, z + R, Y, shoulder + R);
  wall.polygon = {
    outer: Array.from({ length: 24 }, (_, i) => {
      const p = point(i * 2, R, Y);
      return { x: p[0], z: p[2] };
    }),
    holes: []
  };
  const plate = art.tile(512, 166, (g, w, h) => {
    g.fillStyle = '#303536';
    g.fillRect(0, 0, w, h);
    print(g, 'ANGELL  HALL', w / 2, 38, w * 0.64, 34, '#f8eed8', 'bold 80px Georgia');
    print(g, 'OBSERVATORY', w / 2, 84, w * 0.73, 35, '#f8eed8', 'bold 80px Georgia');
    print(g, 'DEPARTMENT   OF   ASTRONOMY', w / 2, 131, w * 0.74, 17, '#e9c985');
  });
  box(x - 1.04, z + R - 0.36, x + 1.04, z + R - 0.07, Y + 1.16, Y + 1.87, 0x956c42);
  sign(x, Y + 1.52, z + R - 0.061, 0, 1, 2, 0.626, plate);
  // Warm red path lights at foot level leave observers' eyes dark-adapted.
  for (let i = 0; i < 4; i++) {
    const a = point(6 + 12 * i, R - 0.133, Y + 0.59),
      b = point(6 + 12 * i, R - 0.044, Y + 0.59);
    m.rod(a, b, 0.077, 0xff4721, { kind: 2 }, 8);
  }
}

function instrument({ m, fixture }, { x, z }, yaw) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const at = (u, h, v) => [x + c * u + s * v, Y + h, z - s * u + c * v];
  const navy = 0x243853,
    metal = 0x8b9092,
    rim = 0x121924;
  const shaft = (lo, hi, r, col, R = r) => m.rod(at(0, lo, 0), at(0, hi, 0), r, col, {}, 16, R);
  shaft(0, 0.082, 0.275, metal);
  shaft(0.081, 0.94, 0.16, navy, 0.123);
  shaft(0.91, 1.01, 0.23, metal);
  shaft(1.01, 1.065, 0.21, rim);
  fixture(x - 0.235, z - 0.235, x + 0.235, z + 0.235, Y, Y + 1.68);
  for (const a of [-0.166, 0.166]) {
    m.rod(at(a, 1, 0), at(a, 1.434, 0), 0.075, navy, {}, 8, 0.041);
    m.rod(at(a * 1.4, 1.422, 0), at(a * 0.65, 1.422, 0), 0.084, rim, {}, 12);
  }
  const tube = (v, h = 0, u = 0) => at(u, 1.422 + v * 0.629 + h * 0.777, v * 0.777 - h * 0.629);
  const barrel = (v, V, r, col) => m.rod(tube(v), tube(V), r, col, {}, 20);
  barrel(-0.27, 0.296, 0.122, 0xd8d9d6);
  barrel(-0.282, -0.223, 0.135, rim);
  barrel(0.241, 0.321, 0.137, rim);
  barrel(0.323, 0.328, 0.108, 0x285169);
  barrel(-0.39, -0.281, 0.045, metal);
  m.rod(tube(-0.39), tube(-0.39, 0.11), 0.031, rim, {}, 8);
  m.rod(tube(-0.39, 0.097), tube(-0.39, 0.167), 0.044, metal, {}, 10);
  m.rod(tube(-0.165, 0.147, 0.023), tube(0.16, 0.147, 0.023), 0.027, rim, {}, 10);
}

export function observatory(r, w) {
  const { B, m, solid, room, door, deck, box, sign, label, person, wall } = r;
  const north = 300.06,
    south = 339.94,
    west = 680.05,
    east = 699.92;
  B.box(west, east, Y - 0.091, Y, north, south, slate);
  deck(west, north, east, south, Y);
  // Rail all four edges. No glass or fake ceiling over the outdoor deck.
  for (const [x, z, X, Z] of [
    [west, north, east, north],
    [east, north, east, south],
    [east, south, west, south],
    [west, south, west, north]
  ]) {
    const { at, l, beam } = w.span(x, z, X, Z);
    beam(0, l, Y, Y + 0.39, -0.144, 0.144, cream);
    for (const h of [0.62, 1.05, 1.22]) m.rod(at(0, Y + h, 0), at(l, Y + h, 0), h > 1.21 ? 0.043 : 0.027, 0x49474b);
    const n = Math.ceil(l / 1.74);
    for (let i = 0; i < n; i++) m.rod(at((i * l) / n, Y + 0.38, 0), at((i * l) / n, Y + 1.22, 0), 0.036, 0x555457);
    solid(Math.min(x, X) - 0.14, Math.min(z, Z) - 0.14, Math.max(x, X) + 0.14, Math.max(z, Z) + 0.14, Y - 0.14, Y + 1.24);
  }
  for (let i = 1; i < 14; i++) {
    const z = north + (i * (south - north)) / 14;
    B.box(west, east, Y, Y + 0.009, z - 0.013, z + 0.013, [0.19, 0.18, 0.163]);
  }
  // Fifth-floor landing, with a short hall out to the roof.
  const creamWall = 0xd7ccb8;
  room(693.33, 317.23, LIFT.x, 327.7, Y, Y + 3.22);
  wall(693.1, 317, 697.72, 317.22, Y, Y + 3.35, creamWall);
  wall(693.11, 317.2, 693.33, 327.73, Y, Y + 3.35, creamWall);
  wall(LIFT.x, 317.2, 697.71, 327.73, Y, Y + 3.35, creamWall);
  for (const [a, b] of [
    [693.3, 694.18],
    [696.58, 697.47]
  ])
    wall(a, 327.51, b, 327.73, Y, Y + 3.35, creamWall);
  wall(694.18, 327.51, 696.58, 327.73, Y + 2.59, Y + 3.35, creamWall);
  wall(692.98, 316.91, 697.84, 327.85, Y + 3.23, Y + 3.48, 0x847d73);
  B.box(692.93, 697.86, Y + 3.37, Y + 3.56, 316.87, 327.92, slate);
  box(693.31, 317.21, 697.44, 327.7, Y + 0.015, Y + 0.045, 0xc6bdae);
  for (const z of [319.3, 323.7, 326.2]) box(694.66, z - 0.109, 696.13, z + 0.109, Y + 3.17, Y + 3.23, 0xfff2d2, r.glow);
  door({ x: 695.38, z: 327.68, nx: 0, nz: 1 }, 2.4, 2.59, Y, bronze);
  sign(695.38, Y + 2.913, 327.75, 0, 1, 2.89, 0.46, label('Elevator   /   Lobby'));
  sign(695.38, Y + 2.913, 327.49, 0, -1, 2.89, 0.46, label('Observing deck'));
  observatoryDome(r);
  instrument(r, TELESCOPES[0], 1.03);
  instrument(r, TELESCOPES[1], -2.84);
  for (const [x, z, a] of [
    [694.84, 334.85, 1.27],
    [694.08, 335.92, 2.57],
    [693.51, 334.86, 0.92],
    [681.68, 306.37, 3.04],
    [683.27, 306.07, -1.65],
    [683.01, 304.76, -1.4]
  ])
    person(x, Y, z, a, 'stand');
}
