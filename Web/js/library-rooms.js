import { ROADS } from './city-config.js';
import { print } from './metalwork.js';
import { HATCHER as F, SHAPIRO as S, BRIDGE as U } from './campus-sites.js';

const plaster = 0xe9dfc9,
  base = 0x774427,
  limestone = 0xbea887,
  stone = 0x99856b,
  black = 0x47392f;
const brass = 0xd2a85f;

function directory(art, title, names) {
  return art.tile(198, 276, (g, w, h) => {
    g.fillStyle = '#172f49';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffcb05';
    g.fillRect(14, 62, w - 28, 3);
    print(g, title, w / 2, 37, w - 28, 17, '#e8e7e3', 'bold 74px Georgia');
    names.forEach((name, i) => {
      const y = 94 + i * 51;
      g.fillStyle = '#5d839b';
      g.fillRect(14, y + 26, w - 28, 1);
      print(g, name, w / 2, y, Math.min(w - 31, name.length * 9), 14, '#fff5da');
    });
  });
}

// Inlaid oak strips, darker at both ends, with the spaced lights of
// the reading tables repeated in the two long runners.
function readingFloor(g, w, h) {
  g.fillStyle = '#a27753';
  g.fillRect(0, 0, w, h);
  for (let j = 0; j < h; j += 3)
    for (let i = -(j % 13); i < w; i += 23) {
      g.fillStyle = 'rgba(245,193,138,' + 0.039 * (3 + Math.sin(j * 17.5 + i * 0.78) * 2.9) + ')';
      g.fillRect(i, j, 22.5, 2.7);
    }
  for (const a of [0.084, 0.555]) {
    const x = w * a,
      y = h * 0.129,
      u = w * 0.362,
      v = h * 0.647;
    g.fillStyle = '#663e2f';
    g.fillRect(x, y, u, v);
    g.strokeStyle = '#b49065';
    g.lineWidth = 1.5;
    g.strokeRect(x + 3, y + 3, u - 6, v - 6);
    g.fillStyle = '#7c4934';
    g.fillRect(x + 6, y + 6, u - 12, v - 12);
    for (const i of [0.258, 0.602])
      for (const j of [0.273, 0.673]) {
        const p = x + u * i,
          q = y + v * j;
        const light = g.createRadialGradient(p, q, 0, p, q, u * 0.33);
        light.addColorStop(0, 'rgba(255,218,144,.28)');
        light.addColorStop(1, 'rgba(255,218,144,0)');
        g.fillStyle = light;
        g.fillRect(x, y, u, v);
      }
  }
}

// A print of the neighbourhood, from the same OpenStreetMap street
// centrelines as the drive outside. The pin marks the Clark gallery.
function annArbor(art, centreX = 480, centreZ = 221, zoom = 0.217) {
  return art.tile(512, 304, (g, w, h) => {
    g.fillStyle = '#e5d4ae';
    g.fillRect(0, 0, w, h);
    const x = (a) => w / 2 + (a - centreX) * zoom,
      z = (b) => h / 2 + (b - centreZ) * zoom;
    g.strokeStyle = '#78654a';
    g.lineWidth = 1.45;
    g.beginPath();
    for (const road of ROADS) {
      let started = false;
      for (const pt of road.pts) {
        const u = x(pt.x),
          v = z(pt.z);
        if (u < -80 || u > w + 80 || v < -80 || v > h + 80) {
          started = false;
          continue;
        }
        if (started) g.lineTo(u, v);
        else g.moveTo(u, v);
        started = true;
      }
    }
    g.stroke();
    g.fillStyle = '#c37c39';
    g.beginPath();
    g.arc(x(838), z(401), 6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f0dfbe';
    g.fillRect(14, h - 70, 161, 56);
    print(g, 'ANN ARBOR', 94, h - 47, 138, 19, '#3e3220', 'bold 64px Georgia');
    print(g, 'M I C H I G A N', 94, h - 26, 102, 9, '#603d2e', '64px Georgia');
  });
}

export function northRooms(r, study) {
  const { box, fixture, room, floor, wall, solid, stairs, label, sign, glow, m } = r;
  // Two stacked rooms and the opening cut in the south side of the upper one.
  room(823.5, 338.64, 853.5, 354.8, F, U - 0.34);
  room(823.5, 338.64, 853.5, 354.8, U, U + 7.92);
  room(835.85, 354.8, 841.15, 367.4, F, U + 4.4);
  room(832.5, 354.8, 835.85, 367.4, U, U + 4.4);
  room(841.15, 354.8, 844.5, 367.4, U, U + 4.4);
  room(832.5, 367.4, 844.5, 372, U, U + 4.4);
  for (const y of [F, U]) {
    floor(823.5, 338.48, 853.5, 354.8, y, y === U ? readingFloor : '#ceba98', y === U ? 0 : 1.25);
    for (const x of [823.5, 853.5]) {
      box(x - 0.083, 339, x + 0.083, 354.8, y, y + (y === U ? 7.92 : 5.9), plaster);
      box(x - 0.106, 339, x + 0.106, 354.8, y, y + 1.7, base);
    }
  }
  box(823.4, 339.25, 853.6, 354.8, U - 0.356, U - 0.33, plaster);
  box(832.5, 354.65, 844.5, 355, U + 4.38, U + 9.7, plaster);
  // Bronze trim, limestone pilasters and a recessed ceiling in the lobby.
  const inset = directory(r.art, 'Hatcher North', ['2   Reference Room', '2   Bridge to Shapiro', '1   Information']);
  for (const z of [343.15, 351.22]) {
    m.box(29.82, 0.26, 0.96, 838.5, F + 5.68, z, limestone);
    for (const j of [-1, 1]) m.box(29.84, 0.159, 0.085, 838.5, F + 5.55, z + 0.42 * j, stone);
  }
  for (const x of [824, 833.45, 843.55, 853]) {
    for (const z of [341.6, 347.28, 352.3]) m.box(0.063, 0.02, 5.01, x, F + 0.011, z, base);
    m.box(1.02, 4.77, 0.28, x, F + 2.385, 354.42, limestone);
    m.box(1.2, 0.153, 0.45, x, F + 4.76, 354.41, stone);
  }
  for (const x of [834.86, 842.14]) {
    m.box(1.28, 1.93, 0.1, x, F + 1.752, 354.394, black);
    sign(x, F + 1.75, 354.337, 0, -1, 1.2, 1.84, inset);
  }
  for (const side of [-1, 1]) {
    const x = 838.5 + side * 10.5;
    const a = side === 1 ? 841.15 : 823.5,
      b = side === 1 ? 853.5 : 835.85;
    wall(a, 354.65, b, 354.93, F, U, plaster);
    box(a, 354.5, b, 354.65, F, F + 1.14, limestone);
    wall(x - 4.5, 354.65, x + 4.5, 355, U, U + 9.76, plaster);
    study.bookcase(x, U, 354.42, 0, -1, 4);
    study.bookcase(838.5 + side * 14.7, U, 346.96, -side, 0, 6);
    box(x - 4.5, 354.39, x + 4.5, 354.67, U + 2.47, U + 2.67, base);
    box(x - 4.5, 354.39, x + 4.5, 354.67, U + 4.4, U + 4.6, limestone);
    // Framed relief panels above the cases.
    const sideWall = 838.5 + side * 14.87;
    for (let j = 0; j < 4; j++) {
      const z = 340.95 + j * 3.9;
      m.box(0.195, 4.081, 3.56, sideWall, U + 5.36, z, limestone);
      m.box(0.227, 3.84, 3.32, sideWall, U + 5.36, z, plaster);
      m.box(0.26, 3.62, 3.1, sideWall, U + 5.36, z, 0xd5c3a3);
    }
    const panel = 838.5 + side * 10.13;
    m.box(4.64, 2.54, 0.09, panel, F + 2.923, 354.48, base);
    m.box(4.48, 2.38, 0.094, panel, F + 2.923, 354.462, plaster);
    sign(
      panel,
      F + 2.923,
      354.402,
      0,
      -1,
      4.22,
      2.138,
      annArbor(r.art, side < 0 ? 510 : 924, side < 0 ? 100 : 352, side < 0 ? 0.226 : 0.345)
    );
    // Two continuous corridors back to the windows from the landing.
    floor(side > 0 ? 841.15 : 832.5, 354.8, side > 0 ? 844.5 : 835.85, 367.4, U, '#b99d77', 1.25);
    const e = 838.5 + side * 6;
    box(e - 0.067, 354.8, e + 0.067, 372, U, U + 4.4, plaster);
    box(e - 0.128, 354.8, e + 0.128, 372, U, U + 1.35, base);
    box(e - 0.155, 354.8, e + 0.155, 372, U + 1.26, U + 1.36, oakTrim);
    const t = 838.5 + side * 2.65;
    wall(t - 0.078, 354.8, t + 0.078, 367.4, F - 0.05, U, limestone);
    for (const h of [0.28, 0.86, 1.095]) m.box(0.076, 0.067, 12.6, t, U + h, 361.1, h > 1 ? oakTrim : black);
    for (let j = 0; j <= 20; j++) m.box(0.045, 1.08, 0.045, t, U + 0.54, 354.8 + j * 0.63, black);
    solid(t - 0.08, 354.8, t + 0.08, 367.4, U, U + 1.1);
    const column = 838.5 + side * 5.1;
    for (const z of [343.15, 351.22]) {
      fixture(column - 0.37, z - 0.37, column + 0.37, z + 0.37, F, U - 0.35, limestone);
      for (const h of [0.24, 4.95, 5.6]) m.box(1.12, 0.236, 1.12, column, F + h, z, plaster);
    }
    const tableX = 838.5 + side * 7.11;
    for (const [i, z] of [343.05, 348.34].entries()) {
      study.table(tableX, U, z, 6, i === 0 ? { [side > 0 ? 9 : 4]: 'type' } : { [side > 0 ? 1 : 7]: 'read' });
    }
    for (const z of [342.9, 348.3, 352.1]) {
      study.pendant(838.5 + side * 9.2, F + 5.83, z, 1.82);
      if (z < 352) for (const a of [3.4, 10.8]) study.pendant(838.5 + side * a, U + 8.35, z, 3.87, 0.337);
    }
  }
  // Marble information desk on the right, brass directory ahead.
  fixture(826.6, 346.4, 832.65, 347.36, F, F + 1.06, base);
  box(826.45, 346.34, 832.8, 347.48, F + 1.02, F + 1.13, limestone);
  sign(829.65, F + 0.58, 346.38, 0, -1, 3.85, 0.566, label('INFORMATION'));
  r.person(830.87, F, 347.98, Math.PI, 'stand');
  for (let j = 0; j < 2; j++) {
    m.box(0.55, 0.37, 0.081, 828.26 + 2.54 * j, F + 1.415, 346.86, black);
    m.box(0.078, 0.19, 0.065, 828.26 + 2.54 * j, F + 1.21, 346.86, black);
  }
  study.bookcase(852.97, F, 346.79, -1, 0, 5);
  study.table(847.79, F, 347.32, 4, { 5: 'type' });
  stairs(838.5, 354.8, 838.5, 367.4, 5.3, F, U, 36, stone, limestone, black);
  floor(832.5, 367.4, 844.5, 372, U, '#b99d77', 1.25);
  box(832.5, 354.8, 844.5, 372, U + 4.38, U + 4.61, plaster);
  for (const z of [357.3, 362.1, 367.51])
    for (const x of [834.3, 842.7]) m.box(1.7, 0.07, 0.275, x, U + 4.329, z, 0xffe8b9, glow);
  // Guard the head of the cut. One inscription for each approach.
  fixture(835.81, 354.5, 841.19, 354.8, U, U + 1.08, base);
  box(835.75, 354.44, 841.25, 354.86, U + 1.07, U + 1.18, oakTrim);
  sign(838.5, U - 0.235, 354.42, 0, -1, 5.12, 0.654, label('Reading Room  /  Shapiro  ↑'));
  sign(838.5, U + 0.627, 354.84, 0, 1, 4.84, 0.603, label('Reference Reading Room'));
  // A shallow plaster vault runs the length of the reading room. The
  // transverse ribs land between the five arched lights on the Diag.
  const at = (x, i, d) => {
    const a = (i * Math.PI) / 20;
    return [x, U + 7.96 + 2.11 * Math.sin(a) - d, 346.9 - 8.25 * Math.cos(a)];
  };
  for (let x = 823.5; x <= 853.5; x += 6) {
    m.box(0.445, 8.03, 0.39, x, U + 3.96, 339.28, limestone);
    m.box(0.69, 0.32, 0.673, x, U + 7.91, 339.28, plaster);
    m.box(0.55, 0.21, 0.52, x, U + 7.69, 339.28, stone);
  }
  for (const s of [-1, 1]) {
    const x = 838.5 + s * 4.3;
    m.box(2.84, 0.594, 0.24, x, U + 3.48, 355.23, base);
    for (const t of [-1, 1]) m.box(0.06, 0.73, 0.06, x + t * 1.08, U + 4.054, 355.23, black);
    sign(x, U + 3.48, 355.36, 0, 1, 2.748, 0.516, label('Reading Room'));
    sign(x, U + 3.48, 355.1, 0, -1, 2.748, 0.516, label('Shapiro  ↑'));
  }
  for (let j = 0; j < 20; j++) {
    m.face(at(823.5, j, 0), at(853.5, j, 0), at(853.5, j + 1, 0), at(823.5, j + 1, 0), 0xf6ead1);
    for (let x = 823.5; x <= 853.5; x += 6) {
      m.face(
        at(x - 0.186, j, 0.14),
        at(x + 0.186, j, 0.14),
        at(x + 0.186, j + 1, 0.14),
        at(x - 0.186, j + 1, 0.14),
        limestone
      );
      for (const d of [-0.18, 0.18])
        m.face(at(x + d, j, 0.161), at(x + d, j, 0), at(x + d, j + 1, 0), at(x + d, j + 1, 0.161), brass);
    }
  }
}
const oakTrim = 0x955c32;

export function southRooms(r, study) {
  const { room, floor, box, wall, sign, label, m, glow } = r;
  const map = annArbor(r.art);
  room(833, 372, 844, 413.8, U, U + 4.03);
  floor(833, 372, 844, 413.8, U, '#908476', 1.01);
  box(833, 372, 844, 413.8, U + 4.03, U + 4.28, plaster);
  for (const x of [833, 844]) {
    wall(x - 0.107, 372, x + 0.107, 394, U, U + 4.03, plaster);
    wall(x - 0.107, 409, x + 0.107, 413.8, U, U + 4.03, plaster);
    for (let i = 0; i < 3; i++)
      study.bookcase(x === 833 ? 834.05 : 842.95, U, 376 + i * 6.55, x === 833 ? 1 : -1, 0, 2, 2.44, 2.51, true);
  }
  // Leave both sides of the gallery open to daylight between wings.
  for (let j = 0; j < 3; j++) {
    const z = 396.75 + j * 4.69,
      x = j % 2 ? 841.3 : 835.8;
    r.fixture(x - 0.184, z - 1.84, x + 0.184, z + 1.84, U, U + 2.765, base);
    for (const nx of [-1, 1]) sign(x + nx * 0.19, U + 1.54, z, nx, 0, 3.38, 2.025, map);
  }
  r.person(836.87, U, 396.9, -Math.PI / 2, 'browse');
  for (const [z, text] of [
    [372.55, 'Clark Library  /  Shapiro  ↑'],
    [393.5, 'Map Collection']
  ]) {
    m.box(5.47, 0.755, 0.21, 838.5, U + 3.12, z, black);
    sign(838.5, U + 3.12, z - 0.111, 0, -1, 5.4, 0.71, label(text));
    sign(838.5, U + 3.12, z + 0.111, 0, 1, 5.4, 0.71, label('Hatcher North  /  Diag  ↑'));
  }
  for (let j = 0; j < 10; j++) m.box(0.22, 0.06, 2.98, 838.5, U + 3.98, 374.5 + j * 4.12, 0xffeed6, glow);
  room(833, 413.8, 883, 420.2, U, U + 3.64);
  floor(833, 413.8, 883, 420.2, U, '#877563', 0.93);
  box(833, 413.8, 883, 420.2, U + 3.64, U + 3.94, plaster);
  wall(832.76, 413.8, 833, 420.2, U, U + 3.64, limestone);
  wall(844, 413.53, 883, 413.8, U, U + 3.64, plaster);
  for (const x of [849.6, 861.7, 873.8]) {
    study.bookcase(x, U, 414.055, 0, 1, 4);
    for (const a of [-3, 3]) m.box(4.09, 0.045, 0.3, x + a, U + 3.592, 417, 0xffe8ca, glow);
  }
  sign(838.5, U + 2.43, 420.09, 0, -1, 5.98, 0.894, label('Shapiro Library  ←'));
  m.box(6.06, 1, 0.081, 838.5, U + 2.43, 420.147, black);
  sign(833.02, U + 1.94, 417, 1, 0, 4.74, 0.782, label('Hatcher North  →'));
  room(883, 415, 902, 419, U, U + 3.46);
  floor(883, 415, 902, 419, U, '#808581', 0.84);
  box(883, 415, 902, 419, U + 3.46, U + 3.65, 0xb1b6ad);
  for (const z of [415.15, 418.85]) m.box(18.997, 0.07, 0.11, 892.5, U + 3.394, z, 0xffedcf, glow);
  for (const x of [882.74, 902.26]) {
    const nx = x < 900 ? -1 : 1;
    m.box(0.25, 0.64, 4, x, U + 3.07, 417, black);
    sign(x + nx * 0.131, U + 3.07, 417, nx, 0, 3.97, 0.59, label(nx < 0 ? 'Shapiro   •   Floor 3' : 'Hatcher   •   Floor 2'));
  }
}

export function shapiroRooms(r, study) {
  const { room, floor, box, wall, sign, label, m, glow, stairs } = r;
  const mid = (U + S) / 2;
  room(902, 415, 909, 419, U, U + 3.61);
  floor(902, 415, 909, 419, U, '#798280', 0.84);
  room(909, 415, 925.15, 419, S, U + 3.61);
  stairs(916.11, 417, 909, 417, 4, mid, U, 24, 0x8e8379, 0xd6cab5, 0x40484c);
  floor(916.11, 415, 918.04, 419, mid, '#c9c2ae', 0.8);
  stairs(925.15, 417, 918.04, 417, 4, S, mid, 24, 0x8e8379, 0xd6cab5, 0x40484c);
  wall(902, 414.7, 925.15, 415.036, S, U + 3.61, 0xad6648);
  wall(925.15, 414.7, 931, 415.04, S + 4.86, U + 3.61, plaster);
  wall(915.5, 419.07, 916.11, 419.32, S, U + 3.59, plaster);
  wall(902, 419, 916.09, 419.32, S, U + 3.61, plaster);
  wall(916.09, 419, 918.04, 419.32, S, mid + 0.1, 0x837364);
  // The terracotta stringer descends with the treads, leaving a view
  // across the lounge on the way down. Shelves face the seats below.
  for (let i = 0; i < 24; i++) {
    const x = 918.04 + (i * (925.15 - 918.04)) / 24,
      X = 918.04 + ((i + 1) * (925.15 - 918.04)) / 24;
    box(x, 419, X, 419.32, S, mid + ((S - mid) * i) / 24, 0xac6d4f);
  }
  study.bookcase(918.17, S, 419.55, 0, 1, 2, 2.18);
  box(916.09, 419.03, 918.04, 419.33, mid + 0.095, mid + 0.24, 0xc99260);
  wall(916.09, 414.925, 918.06, 415.12, mid, mid + 1.1, black);
  wall(916.09, 418.88, 918.06, 419.08, mid, mid + 1.1, black);
  box(902, 415, 937, 419, U + 3.61, U + 3.81, plaster);
  for (const [x, y] of [
    [906, U],
    [917.06, mid],
    [931, S]
  ]) {
    const u = x === 931 ? 932.38 : x;
    m.box(1.54, 1.62, 0.103, u, y + 1.64, 415.087, 0x1a4958);
    sign(u, y + 1.64, 415.144, 0, 1, 1.45, 1.53, label(x === 906 ? '3' : x === 931 ? '1' : '2'));
    m.box(2.62, 0.09, 0.394, x, U + 3.53, 417, 0xfff5d6, glow);
  }
  room(924, 406.49, 931, 415, S, S + 4.88);
  room(925.15, 415, 937, 419.32, S, U + 3.61);
  room(915.5, 419.32, 937, 431.7, S, U + 3.61);
  floor(924, 406.4, 931, 415, S, '#c7c1b3', 0.87);
  floor(925.15, 415, 937, 419.32, S, '#c7c1b3', 0.87);
  floor(915.5, 419.32, 937, 431.7, S, '#857870');
  box(924, 406.5, 931, 415, S + 4.86, S + 5.11, plaster);
  box(915.5, 419.32, 937, 431.7, U + 3.61, U + 3.76, plaster);
  wall(915.22, 419.3, 915.5, 431.78, S, U + 3.6, plaster);
  wall(915.5, 431.7, 937, 432, S, U + 3.61, 0xbd744b);
  wall(936.95, 415, 937.3, 431.72, S, U + 3.61, plaster);
  wall(931, 414.74, 937, 415, S, U + 3.61, plaster);
  box(915.56, 431.65, 936.98, 431.714, S, U + 3.6, 0xa96945);
  for (const x of [919.2, 925.43, 931.7]) {
    box(x - 0.19, 431.4, x + 0.19, 431.68, S, U + 3.61, 0xdbc299);
    for (const y of [mid, U]) m.box(0.31, y - S, 0.31, x, (S + y) / 2, 429.11, 0xaa8766);
  }
  // The mezzanines frame the open stair, leaving the lounge visible from above.
  for (const y of [mid, U]) {
    box(915.5, 428.82, 937, 431.7, y - 0.36, y, 0xe1c297);
    for (const h of [0.32, 1.01]) m.box(21.5, 0.09, 0.085, 926.25, y + h, 428.86, 0x40525a);
    for (let i = 0; i < 17; i++) m.box(0.062, 1.07, 0.073, 915.7 + i * 1.303, y + 0.536, 428.86, 0x40525a);
    study.bookcase(926.24, y, 431.43, 0, -1, 9, 2.24);
  }
  study.bookcase(926.24, S, 431.43, 0, -1, 9, 2.24);
  study.table(921.67, S, 424.68, 5, { 1: 'type', 6: 'read' }, true);
  study.table(932.04, S, 424.68, 4, { 4: 'type' }, true);
  for (const x of [919, 924, 929, 934]) study.pendant(x, U + 3.61, 424.7, 7.8, 0.43);
  // Light strips on the lobby side of the stair and a directory
  // at eye level as you come in under the low canopy.
  for (const x of [924.3, 930.7]) m.box(0.125, 0.087, 7.54, x, S + 4.77, 410.59, 0xffe8cc, glow);
  m.box(1.07, 1.65, 0.092, 924.57, S + 1.53, 414.62, black);
  sign(
    924.57,
    S + 1.53,
    414.565,
    0,
    -1,
    1.021,
    1.565,
    directory(r.art, 'Shapiro Library', ['3   Bridge to Hatcher', '2   Collections', '1   Study lounge'])
  );
  for (const z of [419.76, 430.4]) m.box(0.28, U + 3.5 - S, 0.35, 936.83, S + (U + 3.5 - S) / 2, z, 0xb09877);
  sign(936.9, S + 2.51, 417, -1, 0, 3.93, 0.67, label('Exit  ←      Study  →'));
  for (const x of [926, 929]) m.box(0.046, 1.21, 0.046, x, S + 4.32, 414.1, black);
  m.box(3.96, 0.73, 0.096, 927.5, S + 3.73, 414.1, black);
  sign(927.5, S + 3.73, 414.044, 0, -1, 3.88, 0.682, label('Hatcher  →'));
  sign(927.5, S + 3.73, 414.156, 0, 1, 3.88, 0.682, label('Exit   •   Central Campus'));
}
