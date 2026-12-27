// The old State Street entrance and the curved glass north entrance
// are at different heights. Cross the courtyard and descend to Regents Plaza.
import { campusRooms } from './campus-rooms.js';
import { campusWings } from './campus-wings.js';
import { studyFurniture } from './campus-study.js';
import { print } from './metalwork.js';
import { LEVEL as F, PLAZA as P, EAST, NORTH, HALL, COURT } from './union-site.js';
import { buildCourt } from './union-court.js';

const stone = 0xd9ceb5,
  wood = 0x673d26,
  bronze = 0x44362b,
  plaster = 0xf5ebd6,
  brass = 0xb19055,
  trim = [0.217, 0.172, 0.129];
const ceil = F + 4.49;
const { near, far, left, right } = HALL;
const { z: mid } = EAST;

// Decorative framed panels in the oak wainscot.
function paneling(r) {
  return r.art.tile(324, 308, (g, w, h) => {
    for (const [d, c] of [
      [0, '#553420'],
      [5, '#885234'],
      [14, '#63402a'],
      [18, '#ae774c'],
      [20, '#5f3924'],
      [26, '#784929']
    ]) {
      g.fillStyle = c;
      g.fillRect(d, d, w - d * 2, h - d * 2);
    }
    for (let i = 0; i < 55; i++) {
      g.fillStyle = i % 2 ? 'rgba(18,9,5,.09)' : 'rgba(255,225,183,.06)';
      g.fillRect(30 + ((i * 127) % (w - 62)), 26, 1.7, h - 52);
    }
  });
}

function stateSteps(r) {
  const { wall, solid, box, sign, m } = r;
  // The underside of the portal in campus-landmarks.js meets this landing.
  r.stairs(606.7, mid, 604.05, mid, 6.5, 40.2, F, 7, 0xae9e88, 0xccc1ab, 0x4b423b);
  r.floor(602.45, 489.3, 604.05, 495.8, F, '#c4b7a4', 0.8);
  for (const a of [488.7, 495.8]) {
    wall(603.25, a, 606.91, a + 0.6, 39.84, F + 0.39, stone);
    box(603.23, a - 0.05, 606.94, a + 0.65, F + 0.39, F + 0.52, 0xb9ab96);
  }
  for (const [a, b] of [
    [488.5, 490.8],
    [494.3, 496.6]
  ]) {
    solid(601.43, a, 603.31, b, 38, ceil);
    box(601.47, a, 602.46, b, F, ceil, wood);
    box(601.61, a, 602.3, b, F + 0.3, F + 3.85, 0x78432a);
  }
  wall(601.43, 490.8, 602.45, 494.3, F + 2.76, ceil, wood);
  r.door(EAST, 3.48, 2.76, F, [0.274, 0.16, 0.105], [0.68, 0.52, 0.28]);
  // Bronze marker on the steps where Kennedy spoke in October 1960.
  const marker = r.art.tile(340, 308, (g, w, h) => {
    g.fillStyle = '#382f23';
    g.fillRect(0, 0, w, h);
    const ink = '#e3c890',
      font = 'bold 72px Georgia';
    g.lineWidth = 3;
    g.strokeStyle = ink;
    g.strokeRect(9, 9, w - 18, h - 18);
    for (const [t, v, a, b] of [
      ['PEACE CORPS', 0.22, 0.77, 28],
      ['JOHN F. KENNEDY', 0.46, 0.69, 20],
      ['ON THESE STEPS', 0.63, 0.58, 18],
      ['OCTOBER 14, 1960', 0.79, 0.53, 16]
    ])
      print(g, t, w / 2, h * v, w * a, b, ink, font);
  });
  m.box(0.124, 0.6, 1.05, 603.32, F + 1.23, 495.2, brass);
  sign(603.386, F + 1.23, 495.2, 1, 0, 1, 0.55, marker);
}

// Three screen prints for the oak corridor. Draw each once, even
// where an edition is repeated on the opposite side of the hall.
function campusPrints(r) {
  const tile = (base, sky, ink, accent, title, detail, draw) =>
    r.art.tile(258, 308, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      g.fillStyle = sky;
      g.fillRect(12, 12, w - 24, h - 82);
      g.save();
      g.beginPath();
      g.rect(12, 12, w - 24, h - 82);
      g.clip();
      g.fillStyle = accent;
      g.beginPath();
      g.arc(168, 91, 52, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = ink;
      draw(g, base, accent);
      g.restore();
      print(g, title, w / 2, h - 43, w - 44, 22, ink, 'bold 80px Georgia');
      print(g, detail, w / 2, h - 17, w - 79, 11, ink);
    });
  const tower = tile('#eddcb9', '#92b1bb', '#173649', '#f5c24f', 'THE CARILLON', 'BURTON TOWER', (g, c, gold) => {
    g.fillRect(87, 74, 75, 180);
    g.fillRect(94, 56, 61, 20);
    g.fillRect(102, 46, 45, 17);
    for (let i = 0; i < 6; i++) g.fillRect(4 + i * 41, 192 - i * 5, 48, 80);
    g.fillStyle = c;
    for (let i = 0; i < 4; i++) g.fillRect(94 + 17 * i, 83, 9, 33);
    g.fillStyle = gold;
    g.beginPath();
    g.arc(124, 146, 19, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#173649';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(114, 139);
    g.lineTo(124, 146);
    g.lineTo(135, 138);
    g.stroke();
  });
  const sky = tile('#ebdfc1', '#212844', '#0c1b2b', '#d69655', 'OPEN HOUSE', 'ANGELL HALL', (g, c) => {
    g.fillRect(0, 194, 262, 52);
    g.fillRect(31, 150, 130, 53);
    g.beginPath();
    g.arc(96, 151, 65, 0, 2 * Math.PI);
    g.fill();
    g.fillStyle = c;
    for (let i = 0; i < 44; i++) g.fillRect(13 + ((i * 79) % 224), 14 + ((i * 17) % 72), (i % 3) + 1, (i % 3) + 1);
    for (let i = 0; i < 4; i++) g.fillRect(64 + i * 16, 166, 8, 13);
  });
  const music = tile('#ecdfba', '#b35235', '#263130', '#ffb836', 'UNION OPERA', 'ANN ARBOR', (g, c) => {
    g.fillRect(17, 17, 24, 214);
    g.fillRect(216, 17, 22, 214);
    for (let j = 0; j < 3; j++) {
      const u = 77 + 43 * j,
        v = 193 - j * 12;
      g.beginPath();
      g.ellipse(u, v, 23, 15, -0.42, 0, Math.PI * 2);
      g.fill();
      g.fillRect(u + 16, v - 92, 7, 89);
    }
    g.strokeStyle = c;
    g.lineWidth = 14;
    g.beginPath();
    g.moveTo(92, 101);
    g.lineTo(187, 74);
    g.stroke();
  });
  for (const s of [-1, 1]) {
    const z = (s > 0 ? near : far) + s * 0.149;
    for (const [j, x] of [583.05, 588.2, 593.49, 599].entries()) {
      r.m.box(1.51, 1.814, 0.104, x, F + 2.815, z, bronze);
      r.m.box(1.444, 1.747, 0.112, x, F + 2.815, z, brass);
      r.sign(x, F + 2.815, z + 0.06 * s, 0, s, 1.404, 1.69, [tower, sky, music][(j + (s < 0 ? 1 : 0)) % 3]);
    }
    for (const x of [585.5, 590.9, 596.3]) {
      r.m.box(0.145, 0.677, 0.424, x, F + 2.22, z + s * 0.112, bronze);
      r.m.box(0.213, 0.425, 0.216, x, F + 2.347, z + s * 0.348, 0xffe5b8, r.glow);
      for (const h of [2.107, 2.573]) r.m.box(0.26, 0.047, 0.262, x, F + h, z + s * 0.35, brass);
    }
  }
}

function stateHall(r, study, panel) {
  campusPrints(r);
  const { box, m, sign } = r,
    x = COURT.X;
  r.floor(x, near, 602.45, far, F, '#d5bfa2', 0.82);
  r.room(x - 0.04, near + 0.11, EAST.x + 0.07, far - 0.11, F, ceil);
  box(x, near, 602.48, far, ceil, ceil + 0.15, plaster);
  for (const s of [-1, 1]) {
    const z = s < 0 ? near : far;
    m.box(21.62, 4.58, 0.21, 590.8, F + 2.26, z, plaster);
    m.box(21.59, 1.51, 0.24, 590.795, F + 0.755, z, wood);
    m.box(21.58, 0.109, 0.41, 590.79, F + 1.52, z, wood);
    m.box(21.59, 0.19, 0.41, 590.795, ceil - 0.12, z, wood);
    for (let i = 0; i < 12; i++) sign(580.9 + i * 1.8, F + 0.82, z - s * 0.124, 0, -s, 1.73, 1.22, panel);
    for (const u of [580.16, 585.5, 590.9, 596.3, 601.32]) {
      m.box(0.32, 4.48, 0.35, u, F + 2.23, z - s * 0.052, wood);
      m.box(0.44, 0.21, 0.52, u, ceil - 0.32, z - s * 0.05, 0x895632);
    }
    for (const d of [1.46, 1.62]) m.box(22.37, 0.011, 0.066, 591.24, F + 0.004, z - d * s, 0x815135);
    for (const u of [583.05, 593.49]) {
      const X = u - 1.18,
        Z = z - s * 0.68;
      r.fixture(X, Z - 0.32, X + 2.36, Z + 0.32, F, F + 0.47);
      m.box(2.36, 0.108, 0.64, u, F + 0.414, Z, wood);
      m.box(2.34, 0.487, 0.08, u, F + 0.696, Z + 0.269 * s, wood);
      for (const a of [-1, 1]) m.box(0.095, 0.37, 0.581, u + a * 1.04, F + 0.18, Z, bronze);
      for (const a of [-1, 0, 1]) r.chair(u + a * 0.735, F, Z, 0, -s, u < 590 && s > 0 && !a ? 'read' : null);
    }
  }
  for (const u of [580.16, 585.5, 590.9, 596.3, 601.32]) m.box(0.33, 0.29, 7.6, u, ceil - 0.13, mid, wood);
  for (const u of [582.82, 588.2, 593.6, 598.86]) study.pendant(u, ceil, mid, 1, 0.35);
  for (const [x, n, txt] of [
    [580.34, 1, 'Courtyard    ·    North Entrance'],
    [601.39, -1, 'State Street']
  ]) {
    m.box(0.088, 0.573, 3.82, x, F + 3.32, mid, wood);
    for (const s of [-1, 1]) m.box(0.032, 0.87, 0.034, x, F + 4.03, mid + s * 1.46, bronze);
    sign(x + n * 0.047, F + 3.32, mid, n, 0, 3.715, 0.494, r.label(txt, '#362e22'));
  }
  r.person(590.26, F, 490.24, Math.PI * 0.1, 'stand');
}

// A shallow bow of clear glass. Cap the actual curve at top and
// bottom so neither a lintel nor a ground-floor window cuts the doors.
function northEntry(r) {
  const { box, m, B, solid } = r,
    { x, z } = NORTH;
  const top = P + 5.85;
  const w = campusWings(r);
  r.room(left, z - 0.05, right, 467.1, P, ceil);
  r.floor(left, 459.66, right, 462.1, P, '#d5d0c1', 0.8);
  r.door(NORTH, 3.1, 2.6, P, trim);
  w.glass(x - 1.55, z, x + 1.55, z, P + 2.68, top, 1.6, trim, [P + 4.29]);
  r.wall(x - 1.55, z - 0.12, x + 1.55, z + 0.12, P + 2.6, P + 2.76, bronze);
  r.deck(left, z, right, 459.66, P);
  m.box(3.09, 0.45, 0.29, x, P - 0.229, z + 0.06, stone);
  function pane(a, b) {
    const [u, v] = a,
      [U, V] = b;
    const low = [u, P, v],
      end = [U, P, V],
      hi = [u, top, v],
      far = [U, top, V];
    B.quad(B.see, low, end, far, hi, [0.42, 0.5, 0.5]);
    m.face([u, P - 0.55, v], [U, P - 0.55, V], end, low, stone);
    for (const y of [P + 0.069, P + 2.67, P + 4.31, top - 0.05, top + 0.05])
      m.rod([u, y, v], [U, y, V], y < top ? 0.075 : 0.129, bronze, {}, 6);
    // A triangular fan from the lintel into the curved bay.
    m.triangle(low, [x, P, 459.66], end, 0xd4cbae);
    m.triangle(hi, far, [x, top, 459.66], 0xe5d8bc);
    m.box(0.155, top - P, 0.155, u, (top + P) / 2, v, bronze);
    const n = Math.ceil(Math.hypot(U - u, V - v) / 0.32);
    for (let i = 0; i < n; i++) {
      const X = u + ((U - u) * (i + 0.5)) / n,
        Z = v + ((V - v) * (i + 0.5)) / n;
      solid(X - 0.173, Z - 0.173, X + 0.173, Z + 0.173, P - 0.4, top);
    }
  }
  for (const s of [-1, 1]) {
    let a = [x + s * 1.55, z];
    for (let i = 1; i <= 5; i++) {
      const t = (i * Math.PI) / 10,
        b = [x + s * (1.55 + 3.45 * Math.sin(t)), 459.66 - 5.26 * Math.cos(t)];
      pane(a, b);
      a = b;
    }
    m.box(0.21, top - P, 0.21, a[0], (top + P) / 2, a[1], bronze);
  }
  m.triangle([x - 1.55, P, z], [x, P, 459.66], [x + 1.55, P, z], 0xd4cbae);
  m.triangle([x - 1.55, top, z], [x + 1.55, top, z], [x, top, 459.66], 0xe5d8bc);
  // Close the wedge where the slightly oblique surveyed wall meets the west jamb.
  box(left - 0.1, 459.64, right + 0.1, 460, top - 0.05, ceil + 0.15, stone);
  box(left, 459.66, right, 481.02, ceil, ceil + 0.12, plaster);
  box(x - 1.56, z - 0.11, x + 1.56, z + 0.11, P + 2.83, P + 3.46, bronze);
  r.sign(x, P + 3.145, z - 0.12, 0, -1, 3.04, 0.53, r.label('MICHIGAN UNION', '#302c24', '#f3d68a'));
  r.solid(left, 459.7, right, 481, ceil, ceil + 0.32);
  const directory = r.art.tile(250, 294, (ctx, w, h) => {
    ctx.fillStyle = '#102948';
    ctx.fillRect(0, 0, w, h);
    print(ctx, 'GROUND FLOOR', w / 2, 27, w - 36, 19, '#ffc839');
    const list = ['Panera Bread', 'Sweetwaters', 'Panda Express', 'Union Ticket Office', 'Tech Shop'];
    for (const [i, text] of list.entries()) {
      ctx.fillStyle = '#677383';
      ctx.fillRect(9, 50 + 46 * i, w - 18, 1);
      print(ctx, text, w / 2, 73 + 46 * i, Math.min(w - 27, text.length * 11), 16, '#fff8f1');
    }
  });
  for (const s of [-1, 1]) {
    m.box(0.18, 1.99, 1.76, x + 4.787 * s, P + 1.682, 460.95, brass);
    r.sign(x + 4.69 * s, P + 1.682, 460.95, -s, 0, 1.694, 1.93, directory);
  }
}

// Hand-glazed blue, umber and ochre tile around the drinking fountain.
function fountain(r) {
  const { m } = r;
  const tiles = r.art.tile(308, 308, (g, w, h) => {
    g.fillStyle = '#372b23';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 11; i++)
      for (let j = 0; j < 11; j++) {
        const a = Math.abs(i - 5),
          b = Math.abs(j - 5);
        const colour = ['#785137', '#183a43', '#8f5933', '#31828d', '#cd8a4b', '#336168', '#ceae6b'];
        g.fillStyle = colour[(Math.max(a, b) === 5 ? 0 : a + b) % 7];
        g.fillRect((i * w) / 11 + 1, (j * h) / 11 + 1, w / 11 - 2, h / 11 - 2);
        g.fillStyle = 'rgba(255,228,144,.45)';
        g.fillRect((i * w) / 11 + 2, (j * h) / 11 + 1, w / 11 - 4, 1);
      }
  });
  const x = left + 0.27,
    z = 472.15;
  m.box(0.176, 2.373, 2.32, x, F + 1.21, z, wood);
  r.sign(x + 0.091, F + 1.21, z, 1, 0, 2.173, 2.24, tiles);
  m.box(0.494, 0.58, 0.638, x + 0.257, F + 0.62, z, 0x665748);
  m.box(0.627, 0.095, 0.82, x + 0.356, F + 0.916, z, 0xbfa982);
  m.rod([x + 0.401, F + 0.911, z], [x + 0.401, F + 0.995, z], 0.239, 0x99835d, {}, 16, 0.25);
  m.rod([x + 0.401, F + 0.994, z], [x + 0.401, F + 0.999, z], 0.219, 0x473d32, {}, 16);
  m.box(0.153, 0.09, 0.082, x + 0.188, F + 1.171, z, brass);
  r.solid(x, z - 0.41, x + 0.676, z + 0.41, F, F + 1.13);
}

function northHall(r, study, panel) {
  const { box, m } = r;
  r.stairs(NORTH.x, 462.1, NORTH.x, 466.9, 9.66, P, F, 12, 0xb3a691, stone, bronze);
  for (const s of [-1, 1]) {
    // Brass-topped ironwork along the sides of the broad stair.
    const stairPoint = (n, h) => [568 + 4.76 * s, P + ((F - P) * n) / 24 + h, 462.1 + 0.2 * n];
    for (let i = 0; i < 24; i += 2) {
      m.rod(stairPoint(i, 0.17), stairPoint(i + 2, 0.86), 0.02, bronze, {}, 5);
      m.rod(stairPoint(i + 2, 0.17), stairPoint(i, 0.86), 0.02, bronze, {}, 5);
    }
    m.rod(stairPoint(0, 1.13), stairPoint(24, 1.13), 0.043, brass, {}, 8);
    const x = s < 0 ? left : right;
    m.box(0.28, ceil - P + 0.27, 21.44, x, (ceil + P) / 2, 470.31, plaster);
    m.box(0.37, 1.54, 14.1, x, F + 0.77, 473.95, wood);
    m.box(0.48, 0.105, 14.1, x, F + 1.523, 473.95, 0x815035);
    for (let i = 0; i < 8; i++) r.sign(x - s * 0.191, F + 0.8, 467.79 + i * 1.75, -s, 0, 1.69, 1.25, panel);
    for (const u of [467, 473.94, 480.76]) m.box(0.53, 4.49, 0.34, x, F + 2.245, u, wood);
  }
  r.room(left + 0.14, 466.81, right - 0.14, 481.13, F, ceil);
  r.floor(left, 466.9, right, 481, F, '#dbc8ae', 0.76);
  box(left, 467, right, 467.25, ceil - 0.23, ceil, wood);
  box(left, 480.68, right, 481, ceil - 0.23, ceil, wood);
  for (const z of [461.4, 465.6, 469.79, 474, 478.3]) study.pendant(568, ceil, z, 1.02, 0.299);
  fountain(r);
  study.table(570.55, F, 470.94, 2, { 0: 'read', 3: 'sit' });
  const z = 480.78;
  box(565.86, z - 0.07, 570.14, z + 0.07, F + 3.09, F + 3.75, wood);
  for (const s of [-1, 1]) m.box(0.036, 0.661, 0.036, 568 + s * 1.71, F + 4.077, z, bronze);
  for (const [nx, name] of [
    [1, 'North Entrance    ·    Regents Plaza'],
    [-1, 'Courtyard    ·    State Street']
  ]) {
    r.sign(568, F + 3.42, z + 0.075 * nx, 0, nx, 4.17, 0.55, r.label(name, '#362e22'));
  }
}

export function buildUnion(B, group, api) {
  const r = campusRooms(B, group, api, 'Union', 'Michigan Union', 896);
  const study = studyFurniture(r, { shelves: false }),
    panel = paneling(r);
  stateSteps(r);
  stateHall(r, study, panel);
  northEntry(r);
  northHall(r, study, panel);
  buildCourt(r, study);
  r.finish({
    arrive: { x: 611.73, z: EAST.z },
    otherEntrances: [{ key: 'Regents', name: 'Michigan Union · North Entrance', door: 2, arrive: { x: NORTH.x, z: 448 } }],
    studyHall: { x: 567, y: F + 1.53, z: 493 },
    open: ({ hour }) => hour >= 7 && hour < 24
  });
  // The shell in campus-landmarks.js already replaces the city's outline.
  return { colliders: r.walls, replaces: [] };
}
