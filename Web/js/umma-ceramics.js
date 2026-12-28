// The Korean case opposite the upstairs bench. Silhouettes and pigments
// interpreted from UMMA 1972/2.80, 1961/2.88 and 1962/1.93. Each profile
// runs up from the foot and lists relative height and radius in percent.
import { UPPER } from './umma-site.js';
import { glazes } from './umma-glaze.js';

export const caseBounds = [687.25, 431.05, 692.75, 432.6];

function pot(id, title, date, medium, x, w, h, profile) {
  return {
    id,
    title,
    date,
    medium,
    x,
    w,
    h,
    profile,
    artist: 'Korea',
    source: 'Study after UMMA',
    level: UPPER,
    z: 431.63,
    nx: 0,
    nz: -1,
    paint: glazes[id]
  };
}

export const vessels = [
  pot('celadon', 'Maebyeong', '12th century', 'Inlaid celadon', 691.75, 0.1873, 0.3016, [
    [0, 58],
    [1, 61],
    [3, 59],
    [6, 54],
    [11, 52],
    [17, 52],
    [24, 55],
    [32, 61],
    [42, 71],
    [55, 84],
    [67, 95],
    [73, 99],
    [78, 100],
    [82, 97],
    [85, 91],
    [88, 79],
    [90, 64],
    [92, 39],
    [93, 29],
    [94, 24],
    [97, 24],
    [99, 30],
    [100, 29]
  ]),
  pot('dragon', 'Jar with abstract dragon', '17th century', 'Iron-painted porcelain', 690, 0.335, 0.31, [
    [0, 42],
    [1, 43],
    [5, 44],
    [10, 55],
    [15, 66],
    [21, 77],
    [28, 87],
    [35, 94],
    [43, 99],
    [50, 100],
    [52, 99.2],
    [54, 100],
    [61, 99],
    [68, 96],
    [75, 90],
    [82, 80],
    [87, 69],
    [92, 53],
    [94, 46],
    [96, 45],
    [99, 47],
    [100, 46]
  ]),
  pot('peonies', 'Vase with peonies', 'Late 19th century', 'Cobalt and porcelain', 688.25, 0.1746, 0.2588, [
    [0, 49],
    [1, 53],
    [4, 53],
    [5, 59],
    [10, 73],
    [18, 87],
    [27, 97],
    [33, 100],
    [38, 99],
    [44, 94],
    [49, 86],
    [55, 71],
    [61, 55],
    [67, 44],
    [74, 37],
    [81, 34],
    [88, 34],
    [94, 36],
    [97, 41],
    [99, 46],
    [100, 45]
  ])
];

export function decorateCase(tile) {
  const colors = {};
  for (const p of vessels)
    colors[p.id] = tile(552, 272, (g, w, h) => {
      g.scale(w / 760, h / 360);
      p.paint(g);
    });
  colors.header = tile(392, 272, (g, w, h) => {
    g.fillStyle = '#203b3e';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#efe4ca';
    g.font = '40px Georgia';
    g.textAlign = 'center';
    g.fillText('Korean ceramics', w / 2, 43, w - 24);
    g.fillStyle = '#ba9e70';
    g.fillRect(36, 65, w - 72, 2);
    for (const [i, p] of vessels.entries()) {
      g.textAlign = 'left';
      g.fillStyle = '#efd8ae';
      g.font = 'bold 18px Arial';
      g.fillText(p.title, 12, 97 + i * 63, w - 24);
      g.font = '16px Arial';
      g.fillStyle = '#fcf7e9';
      g.fillText(p.date + '   ·   ' + p.medium, 12, 120 + i * 63, w - 24);
    }
  });
  const [u, v, w, h] = colors.header;
  colors.heading = [u, v, w, h * 0.273];
  colors.labels = vessels.map((_, i) => [u, v + (0.286 + 0.239 * i) * h, w, h * 0.204]);
  return colors;
}

export function ceramics({ m, box, art, sign, light }) {
  const y = UPPER,
    [a, b, A, B] = caseBounds;
  const panel = 0x203b3e,
    wood = 0x64422e,
    gold = 0xb29054,
    enamel = { kind: 1 };
  const { glaze } = art;
  box(a, B - 0.2, A, B, y, y + 3.15, panel, enamel);
  box(a + 0.07, b + 0.07, A - 0.07, B, y, y + 0.14, 0x28201d);
  box(a, b, A, B, y + 0.14, y + 0.89, wood);
  box(a, b - 0.006, A, B, y + 0.78, y + 0.79, gold);
  box(a, b - 0.006, A, B, y + 0.89, y + 0.94, 0xd4cfba);
  box(a, b + 0.07, A, B, y + 3, y + 3.17, wood);
  box(a, b + 0.11, A, B, y + 2.99, y + 3, gold);
  for (const x of [a, A]) box(x - 0.06, b + 0.07, x + 0.06, B, y + 0.12, y + 3.17, wood);
  sign(690, y + 2.62, B - 0.21, 0, -1, 2.06, 0.384, glaze.heading);
  for (const [j, p] of vessels.entries()) {
    const { x, z, id } = p;
    const d = 0.335,
      base = y + 1.12;
    // Stand proud of a dark backing, with a slight lift and a contact
    // shadow at the foot. Keep the three portraits in the reading order.
    const back = B - 0.2;
    sign(x, y + 1.8, back - 0.005, 0, -1, 1.55, 1.84, art.lit);
    box(x - 0.26, b + 0.25, x + 0.26, b + 0.46, y + 2.967, y + 2.998, 0xffedd4, light);
    box(x - d, z - d, x + d, z + d, y + 0.94, base - 0.025, 0x514132);
    box(x - d, z - d, x + d, z + d, base - 0.025, base, 0xcec1a5);
    sign(x, y + 1.023, z - d - 0.005, 0, -1, 0.645, 0.093, glaze.labels[j]);
    // Enlarge together for legibility from the bench.
    const size = 1.85,
      h = p.h * size,
      r = (p.w * size) / 2;
    m.rod([x, base, z], [x, base + 0.004, z], r * p.profile[0][1] * 0.0111, 0x675442, {}, 24);
    const n = 40;
    const ring = (t, R) =>
      Array.from({ length: n + 1 }, (_, j) => {
        const theta = (Math.PI * 2 * j) / n;
        return [x + Math.sin(theta) * r * R * 0.01, base + h * t * 0.01, z + Math.cos(theta) * r * R * 0.01];
      });
    let i = 0;
    const [u, v, w, H] = glaze[id];
    m.skin(
      p.profile.map(([t, R]) => ring(t, R)),
      0xffffff,
      { kind: 5 },
      false,
      false,
      ([, Y]) => [u + (w * (i++ % (n + 1))) / n, v + H * (1 - (Y - base) / h)]
    );
    const R = p.profile.at(-1)[1];
    const lip = ring(100, R - 6),
      throat = ring(93, R - 8);
    m.skin([ring(100, R), lip, throat], [id === 'celadon' ? 0x9caf94 : 0xe7e1d0, 0xc2baa5, 0x4e493c], {}, false);
    m.cap(throat.slice(0, -1), 0x423f38);
  }
}
