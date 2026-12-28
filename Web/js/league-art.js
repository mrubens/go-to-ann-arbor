// Original patterns for the League's glazed tiles, leaded windows,
// oak panelling and painted plaster. The cast and layout are inspired
// by the League. These aren't photographs or copies of its artwork.
import { lettering, print } from './metalwork.js';

const TAU = 2 * Math.PI,
  lead = '#281f22',
  brass = '#dea661',
  gold = '#ffda82',
  honey = '#cc6d23';
const pine = '#184642',
  peacock = '#286575',
  wine = '#872f27',
  ink = '#1b2d37',
  white = '#fff5d3';
const fill = (c, x, y, w, h, paint) => {
  c.fillStyle = paint;
  c.fillRect(x, y, w, h);
};
function fade(c, w, h, colors, across = false) {
  const g = c.createLinearGradient(0, 0, across ? w : 0, across ? 0 : h);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  fill(c, 0, 0, w, h, g);
}
function frame(c, w, h, ...bars) {
  let a = 0;
  for (const [t, col] of bars) {
    c.strokeStyle = col;
    c.lineWidth = t;
    c.strokeRect(a + t / 2, a + t / 2, w - 2 * a - t, h - 2 * a - t);
    a += t;
  }
}
function shape(c, pts, col, stroke, edge = lead) {
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    if (i === 0) c.moveTo(pts[0], pts[1]);
    else c.lineTo(pts[i], pts[i + 1]);
  }
  c.closePath();
  paint(c, col, stroke, edge);
}
function paint(c, col, stroke, edge) {
  if (col) {
    c.fillStyle = col;
    c.fill();
  }
  if (stroke) {
    c.lineWidth = stroke;
    c.strokeStyle = edge;
    c.stroke();
  }
}
function oval(c, x, y, a, b, col, stroke, edge = lead, rot = 0) {
  c.beginPath();
  c.ellipse(x, y, a, b, rot, 0, TAU);
  paint(c, col, stroke, edge);
}
function wheel(c, x, y, n, f) {
  c.save();
  c.translate(x, y);
  for (let i = 0; i < n; i++) {
    f(i);
    c.rotate(TAU / n);
  }
  c.restore();
}
function diamond(c, x, y, w, h, col, t, edge) {
  shape(c, [x - w, y, x, y - h, x + w, y, x, y + h], col, t, edge);
}
function seed(n) {
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296;
}
function rosette(c, x, y, r, bg, petal, trim) {
  oval(c, x, y, r, r, bg, r * 0.045, trim);
  wheel(c, x, y, 8, () => {
    oval(c, 0, -r * 0.52, r * 0.14, r * 0.33, petal);
    oval(c, 0, -r * 0.45, r * 0.043, r * 0.2, trim);
  });
  oval(c, x, y, r * 0.241, r * 0.241, trim, r * 0.045, bg);
}

function glass(c, w, h) {
  const rand = seed(106);
  const panes = ['#abcaba', '#ebdea0', '#c1d8b3', '#bad4c6', '#adc9c2', '#ffebaf', '#add1c9'];
  const cx = w / 2,
    cy = h * 0.48;
  const p = () => panes[Math.floor(rand() * panes.length)];
  fill(c, 0, 0, w, h, lead);
  // Pale quarries in the outside lights.
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) diamond(c, cx + i * 48, cy + j * 70 + (i % 2) * 35, 48, 35, p(), 3);
  for (const x of [24, w - 24]) {
    fill(c, x - 11, 0, 22, h, pine);
    for (let i = 0; i < 12; i++) diamond(c, x, ((i + 0.5) * h) / 12, 10, 22, i % 2 ? honey : gold, 3);
  }
  frame(c, w, h, [10, lead], [3, brass]);
  // A roundel above the Huron. Individual panes meet on the sun,
  // each bank of the river and the reflections in the last bend.
  c.save();
  c.translate(cx, cy);
  for (const [r, k] of [
    [184, pine],
    [170, honey],
    [164, '#328087'],
    [148, '#498b92']
  ])
    oval(c, 0, 0, r, r, k, 5);
  wheel(c, 0, 0, 24, (i) => diamond(c, 0, -156, 7, 8, i % 3 ? gold : '#da6d46', 2));
  c.save();
  c.beginPath();
  c.arc(0, 0, 146, 0, TAU);
  c.clip();
  c.translate(23, 3);
  wheel(c, 0, 0, 24, (i) => shape(c, [0, 0, -29, -224, 29, -224], [gold, '#ffc060', white][i % 3], 3));
  oval(c, 0, 0, 56, 56, '#fa762a', 6);
  oval(c, 0, 0, 45, 45, '#ffae24', 2);
  c.translate(-23, -3);
  shape(c, [-160, -5, -104, -33, -54, -21, -11, -6, 33, 0, 83, -26, 115, -23, 157, -35, 160, 72, -160, 72], pine, 4);
  shape(c, [-172, 3, 2, 1, 55, 7, 141, -8, 171, 120, -185, 161], '#2a749a', 5);
  for (let i = 0; i < 6; i++) {
    const y = 12 + i * 16;
    shape(c, [-115, y, -42, y + 4, 21, y - 5, 97, y, 38, y + 9, 8, y + 5, -46, y + 9], i % 2 ? '#77d6bd' : '#65a6ab', 3);
    diamond(c, 23 + 14 * Math.sin(i * 4.13), y + 1, 28 - i * 2, 7, i % 3 ? gold : '#ff9a24', 2);
  }
  shape(c, [-163, 0, -75, 33, -121, 46, 14, 151, -172, 162], '#3e6851', 5);
  shape(c, [180, 8, 67, 43, 108, 59, 29, 112, -23, 149, 180, 165], '#31554c', 5);
  for (const x of [-99, -60, 113]) {
    const t = x === -60 ? 24 : 7;
    shape(c, [x - 5, t, x - 2, -91, x + 4, t], lead);
    for (let i = 0; i < 4; i++) {
      const y = t - i * 20;
      shape(c, [x - 37 + i * 5, y, x, y - 51, x + 35 - i * 5, y, x, y - 6], i % 2 ? '#398a6d' : '#1c544b', 4);
    }
  }
  c.restore();
  for (const j of [-1, 1]) rosette(c, 0, j * 239, 41, wine, gold, lead);
  c.restore();
}

function slate(c, w, h) {
  const rand = seed(87);
  fill(c, 0, 0, w, h, '#4a392d');
  const tones = ['#817c68', '#91826c', '#9a8c72', '#797a65', '#79746b', '#807868', '#676c5e'];
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 6; j++) {
      const d = w / 6,
        r = h / 6;
      c.save();
      c.translate(d * i, r * j);
      const hue = tones[Math.floor(rand() * tones.length)];
      fade(c, d, r, [hue, '#766956', hue]);
      for (let k = 0; k < 16; k++) fill(c, d * rand(), r * rand(), 3 + 48 * rand(), 0.6, '#37261522');
      frame(c, d, r, [1.2, '#463d34'], [1, '#d4c58b6b']);
      c.restore();
    }
  for (const i of [0, w / 2, w])
    for (const j of [0, h / 2, h]) {
      diamond(c, i, j, 27, 27, pine, 3, lead);
      diamond(c, i, j, 19, 19, brass, 3);
      oval(c, i, j, 8, 8, '#318185');
    }
}

function oak(c, w, h) {
  const rand = seed(852);
  fade(c, w, h, ['#45271a', '#844121', '#61311d', '#844526', '#402018'], true);
  for (let i = 0; i < 480; i++) {
    const x = w * rand(),
      y = h * rand();
    oval(c, x, y, 0.75 + 2 * rand(), rand() * h, null, 1.4, i % 3 ? '#2b120c3b' : '#a5673d3f');
  }
  frame(
    c,
    w,
    h,
    [8, '#311c15'],
    [6, '#b57841'],
    [12, '#693a25'],
    [3, '#3f1e14'],
    [3, '#af6c30'],
    [15, '#723d21'],
    [7, '#2a1814'],
    [6, '#874926'],
    [4, '#965834'],
    [2, '#ac6333'],
    [4, '#3c1e12']
  );
  for (const x of [28, w - 28]) for (const y of [28, h - 28]) rosette(c, x, y, 18, '#733818', '#a46936', '#542514');
}
function parquet(c, w) {
  const rand = seed(1029),
    size = w / 4;
  const set = ['#c7935c', '#c38951', '#d19d5e', '#ae7546', '#d89b62', '#bb8556'];
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      c.save();
      c.translate((i + 0.5) * size, (j + 0.5) * size);
      if ((i + j) % 2) c.rotate(Math.PI / 2);
      for (let k = 0; k < 5; k++) {
        const y = size * (k / 5 - 0.5);
        fill(c, -size / 2, y, size, size / 5, set[Math.floor(rand() * set.length)]);
        for (let t = 0; t < 9; t++)
          fill(
            c,
            -size / 2 + size * rand() * 0.4,
            y + (rand() * size) / 5,
            size * 0.6 * rand(),
            0.8,
            k % 2 ? '#5c220e36' : '#f9d78d65'
          );
        fill(c, -size / 2, y, size, 1.4, '#845032');
      }
      c.restore();
    }
}

function rug(c, w, h) {
  const mid = '#b45734';
  fill(c, 0, 0, w, h, wine);
  frame(c, w, h, [4, lead], [5, gold], [5, wine], [3, brass], [20, pine], [2, gold], [7, wine], [2, gold], [7, honey], [3, lead]);
  c.save();
  c.translate(w / 2, h / 2);
  for (const sign of [-1, 1]) {
    for (let i = -10; i <= 10; i++) diamond(c, i * 27, sign * (h / 2 - 27), 11, 8, i % 2 ? mid : white, 2, brass);
    for (let i = -7; i <= 7; i++) diamond(c, sign * (w / 2 - 27), i * 27, 8, 11, i % 2 ? mid : white, 2, brass);
    for (let i = -4; i <= 4; i++) {
      const dx = i * 60,
        dy = sign * (h / 2 - 60);
      shape(c, [dx - 30, dy, dx, dy - 38 * sign, dx + 30, dy], pine, 2, brass);
    }
  }
  for (let i = -3; i <= 3; i++)
    for (let j = -2; j <= 2; j++) {
      const x = 73 * i,
        y = 64 * j;
      diamond(c, x, y, 35, 30, mid, 2, '#5d1c1f');
      rosette(c, x, y, i % 2 || j % 2 ? 12 : 19, wine, brass, pine);
    }
  for (const [a, b, k] of [
    [205, 150, pine],
    [187, 134, brass],
    [179, 126, wine]
  ])
    diamond(c, 0, 0, a, b, k, 4, lead);
  for (const sign of [-1, 1]) {
    rosette(c, sign * 110, 0, 30, '#593320', white, brass);
    rosette(c, 0, sign * 87, 19, pine, brass, gold);
  }
  rosette(c, 0, 0, 80, pine, brass, '#fbd093');
  c.restore();
}
function lattice(c, w, h) {
  // The tall leaded casements looking down into the ballroom.
  const rand = seed(85);
  fade(c, w, h, ['#5b8499', '#7bacab', '#f9e3ad', '#ffecb5', '#b8c4b4']);
  for (let i = -3; i <= 3; i++)
    for (let j = -5; j <= 5; j++)
      diamond(c, w / 2 + i * 68, h / 2 + j * 80 + (i % 2) * 40, 34, 40, rand() < 0.5 ? '#ffe08519' : '#32807724', 3, '#343332');
  frame(c, w, h, [9, lead], [5, brass], [9, '#6b7f6c'], [5, lead]);
  for (const y of [51, h - 51])
    for (let i = 0; i < 7; i++) {
      const x = 53 + i * 57;
      diamond(c, x, y, 27, 23, i % 2 ? wine : pine, 4);
      diamond(c, x, y, 12, 13, i % 2 ? gold : honey, 2);
    }
}
function books(c, w, h) {
  const rand = seed(102),
    tones = ['#5f3125', '#9a4836', '#414734', '#34373c', '#895b2d', '#18514e', '#284659', '#9e5430'];
  for (let j = 0; j < 6; j++) {
    const y = (j * h) / 6,
      bot = y + h / 6;
    fill(c, 0, y, w, h / 6, '#231718');
    for (let i = 0; i < w;) {
      const ht = 33 + rand() * 27,
        t = 9 + rand() * 11,
        u = bot - ht - 10;
      fill(c, i, u, t, ht, tones[Math.floor(rand() * tones.length)]);
      for (const k of [4, 7, ht * 0.5, ht - 4]) fill(c, i, u + k, t, rand() * 2.4, brass);
      fill(c, i, u, 1, ht, '#efd59890');
      fill(c, i + t - 3, u, 3, ht, '#26141a6e');
      if (rand() > 0.67) fill(c, i + 2, u + 10, t - 4, ht * 0.23, lead);
      i += t + 1;
    }
    fill(c, 0, bot - 10, w, 10, '#5a301d');
    fill(c, 0, bot - 9, w, 1.3, '#d98a53');
    fill(c, 0, bot - 2, w, 2, lead);
  }
  frame(c, w, h, [6, lead], [4, '#644123'], [2, brass]);
}
function ceiling(c, w, h) {
  fade(c, w, h, ['#c19e72', '#f5deb0', '#f9ebc9', '#f2ddba', '#c19c65']);
  frame(c, w, h, [4, '#794420'], [6, '#d3ad70'], [3, '#58372d'], [8, pine], [5, '#eac488'], [3, pine]);
  for (const x of [45, w - 45]) for (const y of [45, h - 45]) rosette(c, x, y, 19, pine, brass, lead);
  const cx = w / 2,
    cy = h / 2;
  for (let j = 0; j < 2; j++) {
    c.save();
    c.translate(cx, cy);
    c.rotate((j * Math.PI) / 4);
    c.translate(-98, -98);
    frame(c, 196, 196, [3, brass], [2, '#815931']);
    c.restore();
  }
  rosette(c, cx, cy, 75, '#c58c4d', pine, '#ffde93');
}
const serif = 'bold 76px Georgia, serif';
function sign(c, w, h, words, bar = wine) {
  fade(c, w, h, [bar, '#22191a', bar], true);
  frame(c, w, h, [5, '#4a2a17'], [5, '#e5ba71'], [5, '#926433'], [2, '#ffdc8b']);
  const narrow = words.length >= 20;
  print(c, words, w / 2, h * 0.5, Math.min(w - 64, words.length * 39), narrow ? 43 : 52, white, serif);
}
function cafe(c, w, h) {
  fill(c, 0, 0, w, h, '#213734');
  frame(c, w, h, [9, '#582612'], [4, brass], [5, pine], [1, white]);
  print(c, 'Maizie’s Kitchen', w / 2, 63, 346, 50, gold, 'italic bold 80px Georgia,serif');
  for (const [i, title, lines] of [
    [0, 'COFFEE', ['Drip coffee', 'Cappuccino', 'Flat white', 'Iced latte', 'Mocha', 'Espresso']],
    [1, 'BREAKFAST', ['Egg & cheddar', 'Steel cut oats', 'Avocado toast', 'Blueberry muffin', 'Cinnamon bun', 'Fruit cup']]
  ]) {
    const x = w * (i ? 0.725 : 0.275);
    print(c, title, x, 126, 144, 19, '#ffc16f');
    fill(c, x - 108, 144, 216, 2, '#77a49b');
    for (let j = 0; j < lines.length; j++) {
      const s = lines[j];
      print(c, s, x, 168 + j * 31, s.length * 11, 18, white, '64px Arial');
    }
  }
}
function border(c, w, h) {
  fill(c, 0, 0, w, h, pine);
  frame(c, w, h, [8, lead], [16, brass], [4, lead], [9, honey], [4, lead]);
  for (let i = 0; i < 3; i++) {
    const x = (i * w) / 3 + w / 6;
    for (let j = 0; j < 2; j++) {
      const y = h * (j ? 0.68 : 0.32);
      diamond(c, x, y, 73, 69, j ? wine : '#6a3829', 4, brass);
      rosette(c, x, y, 44, j ? pine : wine, brass, white);
    }
  }
}
function tower(c, w, h) {
  // A small woodcut of Burton beyond a canopy of elm leaves.
  const rand = seed(121);
  fade(c, w, h, ['#f0bc6b', '#f9d293', '#9bad9e', '#4a716e']);
  oval(c, 312, 130, 62, 62, '#ffebac');
  for (let i = 0; i < 120; i++) {
    const y = rand() * 220;
    fill(c, rand() * w, y, 117 * rand(), rand() * 2, i % 2 ? '#ffe091a3' : '#bf62452b');
  }
  fill(c, 0, 241, w, 150, '#b67142');
  for (let i = 0; i < 24; i++) {
    const x = i * 24;
    fill(c, x, 254, 13, 33, ink);
    fill(c, x - 1, 252, 16, 3, '#dfbb82');
  }
  const stone = '#fee6ac',
    deep = '#844835';
  fill(c, 189, 74, 66, 211, stone);
  shape(c, [189, 74, 173, 67, 173, 286, 189, 284], deep);
  for (let i = 0; i < 5; i++) fill(c, 195 + i * 12, 79, 6, 44, ink);
  for (let i = 0; i < 5; i++) fill(c, 195 + i * 12, 175, 2.5, 74, '#936345');
  for (const u of [65, 123, 164]) fill(c, 185, u, 73, 6, deep);
  fill(c, 197, 55, 52, 10, stone);
  fill(c, 203, 44, 39, 11, deep);
  fill(c, 221, 20, 3, 32, ink);
  oval(c, 222, 146, 14, 14, ink);
  fill(c, 220, 134, 2, 14, white);
  fill(c, 222, 146, 10, 2, white);
  for (const x of [40, 109, 363, 453]) {
    const y = 146 + rand() * 62;
    fill(c, x - 6, y, 14, 209, ink);
    for (let i = 0; i < 85; i++) {
      const a = rand() * TAU,
        r = rand() * 92;
      oval(c, x + Math.cos(a) * r, y + Math.sin(a) * r, 22, 13, i % 3 === 0 ? '#305b51' : '#15383a', 0, lead, a);
    }
  }
  for (let i = 0; i < 93; i++) oval(c, rand() * w, 326 + rand() * 30, 48, 24, i % 3 ? ink : pine);
  frame(c, w, h, [5, lead], [8, brass], [4, '#824522'], [18, white], [3, pine]);
}
function tiles(c, w, h) {
  const rand = seed(214),
    d = w / 8,
    e = h / 6;
  const palette = [pine, '#325e62', '#45746a', '#1e4853', '#316d7f', peacock];
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 6; j++) {
      c.save();
      c.translate(i * d, j * e);
      fade(c, d, e, [palette[Math.floor(rand() * palette.length)], '#508074', palette[Math.floor(rand() * palette.length)]], true);
      frame(c, d, e, [1.8, '#30231b'], [1.2, '#89baa4']);
      if (i === 0 || j === 0 || j === 5 || i === 7 || i === 3 || i === 4) {
        diamond(c, d / 2, e / 2, d * 0.44, e * 0.44, pine, 1, lead);
        rosette(c, d / 2, e / 2, 15, i % 2 ? wine : peacock, i % 2 ? brass : white, brass);
      }
      c.restore();
    }
}

export function* leagueArt() {
  const { tile, map } = lettering('Michigan League · oak, glass & plaster', 2048, 2048);
  fill(map.image.getContext('2d'), 0, 0, 2048, 2048, '#68482f');
  fill(map.image.getContext('2d'), 0, 0, 64, 64, '#fff');
  // Geometry with plain vertex colours samples (0,0).
  tile(64, 64, () => {});
  const art = { map };
  art.glass = tile(448, 640, glass);
  yield;
  art.slate = tile(576, 576, slate);
  art.oak = tile(488, 512, oak);
  art.parquet = tile(472, 472, parquet);
  yield;
  art.rug = tile(616, 480, rug);
  art.lattice = tile(456, 480, lattice);
  art.books = tile(504, 480, books);
  art.ceiling = tile(472, 480, ceiling);
  yield;
  art.cafe = tile(608, 384, cafe);
  art.border = tile(448, 384, border);
  art.tower = tile(480, 384, tower);
  art.tiles = tile(512, 384, tiles);
  yield;
  for (const [key, label, base] of [
    ['name', 'Michigan League'],
    ['theatre', 'Lydia Mendelssohn Theatre'],
    ['tickets', 'BOX OFFICE'],
    ['north', 'North University', pine],
    ['garden', 'Eula D. Marks Garden', pine],
    ['ball', 'Ballroom'],
    ['kitchen', 'Maizie’s Kitchen', pine],
    ['info', 'INFORMATION', pine],
    ['lounge', 'Lounge'],
    ['mall', 'Ingalls Mall', pine],
    ['date', 'A.D. 1929'],
    ['exit', 'EXIT', wine],
    ['up', 'Ballroom upstairs'],
    ['coffee', 'Coffee', pine],
    ['washington', 'Washington Street', pine],
    ['mezz', 'Second Floor', pine]
  ])
    art[key] = tile(512, 136, (c, w, h) => sign(c, w, h, label, base));
  return art;
}
