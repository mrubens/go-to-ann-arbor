// The keyboard lives in the auditorium batch. Keep its surfaces together
// in vertex order so the action can upload just the keys in motion.
import { keys, BACK, WIDTH } from './piano-keys.js';
import { STAGE } from './hill-site.js';

const ink = { kind: 1 };
export function pianoFinish(tile) {
  function grain(g, w, h, colours) {
    const a = g.createLinearGradient(0, 0, 0, h);
    colours.forEach(([at, c]) => a.addColorStop(at, c));
    g.fillStyle = a;
    g.fillRect(0, 0, w, h);
  }
  const white = tile(52, 168, (g, w, h) => {
    grain(g, w, h, [
      [0, '#b8a584'],
      [0.08, '#ddcdb0'],
      [0.34, '#ecdcbf'],
      [0.55, '#f3e6d4'],
      [0.95, '#f8eddb'],
      [1, '#fff7e8']
    ]);
    const edge = g.createLinearGradient(0, 0, w, 0);
    for (const [p, c] of [
      [0, '#58311442'],
      [0.06, '#9f733500'],
      [0.94, '#9f733500'],
      [1, '#57341146']
    ])
      edge.addColorStop(p, c);
    g.fillStyle = edge;
    g.fillRect(0, 0, w, h);
  });
  const black = tile(44, 168, (g, w, h) => {
    grain(g, w, h, [
      [0, '#0b090a'],
      [0.39, '#241e1d'],
      [0.64, '#383230'],
      [0.72, '#453e3b'],
      [0.94, '#221f20'],
      [1, '#181415']
    ]);
    g.fillStyle = '#fff2d01a';
    g.fillRect(1, 0, 1, h);
  });
  const name = tile(624, 168, (g, w, h) => {
    grain(g, w, h, [
      [0, '#171516'],
      [0.59, '#201a19'],
      [1, '#141010']
    ]);
    const gold = g.createLinearGradient(0, 16, 0, h);
    gold.addColorStop(0, '#b07b3d');
    gold.addColorStop(0.52, '#ffe29d');
    gold.addColorStop(1, '#ad7539');
    g.fillStyle = g.strokeStyle = gold;
    g.lineWidth = 3;
    g.translate(w / 2, 0);
    // A small lyre in gold leaf, above the hall's name.
    for (const s of [-1, 1]) {
      g.save();
      g.scale(s, 1);
      g.beginPath();
      g.moveTo(0, 73);
      g.bezierCurveTo(54, 70, 8, 11, 32, 22);
      g.bezierCurveTo(38, 25, 32, 33, 29, 27);
      g.stroke();
      g.restore();
    }
    g.fillRect(-20, 31, 40, 3);
    g.fillRect(-17, 73, 34, 4);
    for (let j = -2; j <= 2; j++) g.fillRect(j * 6 - 0.9, 32, 1.8, 39);
    g.font = '42px Georgia,serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const letters = 'HILL AUDITORIUM';
    for (let i = 0; i < letters.length; i++) g.fillText(letters[i], (i - 7) * 37, 117);
  });
  return { white, black, name };
}

export function drawPiano({ m, box, art, spans }) {
  const y = STAGE,
    dark = 0x181414,
    gold = 0xc28c44;
  const { white, black, name } = art.piano;
  const a = keys[0].z - WIDTH / 2,
    b = keys.at(-1).z + WIDTH / 2;
  box(-4.79, 35.56, -4.39, 37.08, y + 0.637, y + 0.715, 0x100c0c);
  for (const [z, Z] of [
    [35.56, a - 0.001],
    [b + 0.001, 37.08]
  ]) {
    box(-4.784, z, -4.49, Z, y + 0.708, y + 0.77, dark);
    box(-4.782, z, -4.496, Z, y + 0.77, y + 0.771, 0x45372d);
  }
  // Rolled front rail, felt and fallboard. The gold edge catches the stage lights.
  box(-4.79, a, -4.765, b, y + 0.71, y + 0.725, dark);
  box(-4.786, a, -4.784, b, y + 0.725, y + 0.726, gold);
  box(BACK, a, -4.49, b, y + 0.715, y + 0.753, 0x941e27);
  box(BACK + 0.005, a, -4.495, b, y + 0.744, y + 0.948, dark);
  box(BACK + 0.004, a, BACK + 0.006, b, y + 0.759, y + 0.762, 0x76523a);
  box(BACK + 0.003, a, BACK + 0.005, b, y + 0.762, y + 0.763, 0xe3b773);
  box(BACK - 0.003, a, -4.491, b, y + 0.938, y + 0.95, 0x342b28);
  const front = (u, v) => [BACK + 0.004, y + v, 36.3466 + u];
  m.face(front(-0.108, 0.79), front(0.108, 0.79), front(0.108, 0.849), front(-0.108, 0.849), 0xffffff, ink, name);

  // The front of a natural is wider than the portion between the sharps.
  // Cut the shoulders back so black keys have space to descend independently.
  for (const k of keys) {
    const start = m.count,
      h = k.top,
      z = k.z - k.width / 2,
      Z = k.z + k.width / 2;
    const x = k.front,
      tile = k.black ? black : white;
    const coat = (l, r, u, v, top = h) => {
      const [s, t, w, d] = tile;
      m.face([l, top, u], [l, top, v], [r, top, v], [r, top, u], 0xffffff, ink, [
        s,
        t + (d * (BACK - r)) / (BACK - x),
        w,
        (d * (r - l)) / (BACK - x)
      ]);
    };
    const wall = (l, r, u, v, c) => {
      const p = (X, Y) => [X, Y, u],
        q = (X, Y) => [X, Y, v];
      m.face(p(l, h), p(r, h), p(r, h - 0.028), p(l, h - 0.028), c, ink);
      m.face(q(l, h), q(r, h), q(r, h - 0.028), q(l, h - 0.028), c, ink);
    };
    if (k.black) {
      const r = 0.00125;
      coat(x + r, BACK, z + r, Z - r);
      wall(x, BACK, z, Z, 0x110e0f);
      for (const [u, v, c] of [
        [z, z + r, 0x554c45],
        [Z, Z - r, 0x352f2c]
      ])
        m.face([x, h - r, u], [x + r, h, v], [BACK, h, v], [BACK, h - r, u], c, ink);
      m.face([x, h - r, z], [x, h - r, Z], [x + r, h, Z - r], [x + r, h, z + r], 0x75685a, ink);
      m.face([x, h - 0.029, z], [x, h - 0.029, Z], [x, h - r, Z], [x, h - r, z], 0x171213, ink);
    } else {
      const cut = -4.6995;
      const u = keys[k.id - 1]?.black ? k.z - WIDTH / 2 + 0.008 : z;
      const v = keys[k.id + 1]?.black ? k.z + WIDTH / 2 - 0.008 : Z;
      coat(x + 0.001, cut, z, Z);
      coat(cut, BACK, u, v);
      wall(x, cut, z, Z, 0x806648);
      wall(cut, BACK, u, v, 0x92745a);
      m.face([x, h - 0.001, z], [x, h - 0.001, Z], [x + 0.001, h, Z], [x + 0.001, h, z], 0xffedcb, ink);
      m.face([x, h - 0.023, z], [x, h - 0.023, Z], [x, h - 0.001, Z], [x, h - 0.001, z], 0xb4a18b, ink);
    }
    spans.push([start, m.count]);
  }
  // Pedal lyre beneath the key bed.
  for (const dz of [-0.072, 0.072]) box(-4.51, 36.31 + dz, -4.47, 36.34 + dz, y + 0.08, y + 0.65, dark);
  box(-4.56, 36.205, -4.44, 36.445, y + 0.05, y + 0.123, dark);
  for (const dz of [-0.065, 0, 0.065])
    m.rod([-4.51, y + 0.091, 36.325 + dz], [-4.71, y + 0.069, 36.325 + dz], 0.012, gold, ink, 8, 0.021);
}
