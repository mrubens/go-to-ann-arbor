import { herd, whales, quetzalcoatlus } from './museum-fossils.js';
import { print } from './metalwork.js';
const paper = 0xf2f0e8,
  walnut = 0x925f38,
  metal = 0x303639;

// An Ice Age trackway from near Saline. Keep the casts flush
// with the gallery floor so visitors can set a foot beside one.
function trail(r, F) {
  const tile = r.art.tile(129, 404, (g, w, h) => {
    g.fillStyle = '#ceb89e';
    g.fillRect(0, 0, w, h);
    for (let j = 0; j < 1715; j++) {
      g.fillStyle = j % 2 ? '#e0c9a8' : '#ae9171';
      g.fillRect((j * 53.28) % w, (j * 57.235) % h, 1.67, 1.26);
    }
    for (let i = 0; i < 8; i++) {
      const x = w * (i % 2 ? 0.658 : 0.335),
        y = 24 + 49 * i;
      g.fillStyle = '#ecdbbe';
      g.beginPath();
      g.ellipse(x, y + 1, 13, 15.5, 0, 0, 7);
      g.fill();
      for (let j = 0; j < 5; j++) {
        g.fillStyle = ['#654a37', '#775843', '#977459', '#a58062', '#be9c77'][j];
        g.beginPath();
        g.ellipse(x, y, 12 - j, 15 - 1.12 * j, 0, 0, 7);
        g.fill();
      }
      for (let j = -2; j <= 2; j++) {
        g.fillStyle = '#775d48';
        g.beginPath();
        g.arc(x + j * 4.15, y - 12.2 + j * j * 0.732, 1.9, 0, 7);
        g.fill();
      }
    }
  });
  const y = F + 0.023;
  r.m.face([1140.674, y, 92.94], [1142.67, y, 92.94], [1142.67, y, 85.75], [1140.674, y, 85.75], paper, { kind: 1 }, tile);
  r.box(1140.66, 85.73, 1142.688, 92.96, F + 0.003, F + 0.019, 0x74655c);
  r.box(1140.668, 93.021, 1142.697, 93.283, F + 0.003, F + 0.012, metal);
  const title = r.label('Saline mastodon tracks', '#463e36');
  r.m.face([1140.67, y, 93.27], [1142.69, y, 93.27], [1142.69, y, 93.035], [1140.67, y, 93.035], paper, { kind: 1 }, title);
}

function markers(r, F) {
  // The leading edge is low and tilted back, just as you see
  // the placards on approach. The species name faces both ends.
  const black = '#292626',
    tint = '#ecede9';
  const title = r.art.tile(776, 121, (ctx, w, h) => {
    ctx.fillStyle = black;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#a6bf25';
    ctx.fillRect(0, 0, 11, h);
    print(ctx, 'On the Trail of Mastodons', w / 2, h * 0.427, w - 107, 41, tint);
    print(ctx, 'MICHIGAN    /    ICE AGE', w / 2, h * 0.792, 218, 13, '#bccc71');
  });
  const chart = r.art.tile(764, 128, (g, w, h) => {
    g.fillStyle = '#eae6df';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#493629';
    g.fillRect(0, 0, 11, h);
    g.fillStyle = '#ae8055';
    g.fillRect(w - 12, 0, 11, h);
    function entry(x, scale, bull) {
      print(g, bull ? 'Buesching' : 'Owosso', x + 82, 45, 110, 19, black);
      print(g, bull ? 'MALE     /    INDIANA' : 'FEMALE     /    MICHIGAN', x + 82, 76, 107, 10, '#705c4b');
      g.save();
      g.translate(x + 209, 104);
      g.scale(scale, scale);
      // A profile drawing on the identification card.
      g.fillStyle = bull ? '#5a3d2c' : '#9b6d4f';
      for (const u of [4, 23, 78, 96]) g.fillRect(u, -38, 11, 38);
      g.beginPath();
      g.ellipse(56, -47, 57, 32, -0.05, 0, 7);
      g.fill();
      g.beginPath();
      g.ellipse(119, -65, 23, 20, 0.264, 0, 7);
      g.fill();
      g.strokeStyle = g.fillStyle;
      g.lineWidth = 11;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(130, -66);
      g.bezierCurveTo(148, -53, 134, -14, 151, -11);
      g.stroke();
      g.lineWidth = 4;
      g.strokeStyle = '#c8a160';
      g.beginPath();
      g.moveTo(132, -55);
      g.bezierCurveTo(161, -45, 185, -55, 185, -76);
      g.stroke();
      g.restore();
    }
    entry(0, 0.878, true);
    entry(386, 0.74, false);
    g.fillStyle = '#baa892';
    g.fillRect(w * 0.5, 16, 1, h - 32);
  });
  const m = r.m;
  for (const [x, w, tile] of [
    [1144.82, 3.239, title],
    [1149.08, 4.95, chart]
  ]) {
    const a = x - w * 0.5,
      b = x + w * 0.5,
      y = F + 0.143,
      Y = F + 0.858;
    const back = 90.834,
      front = 91.295;
    m.face([a, y, front], [b, y, front], [b, Y, back], [a, Y, back], paper, { kind: 1 }, tile);
    m.box(w, 0.723, 0.046, x, F + 0.493, back - 0.024, paper);
    for (const u of [a, b]) m.triangle([u, y, front], [u, Y, back], [u, y, back], paper);
    r.solid(a, back, b, front, F, Y);
  }
  r.sign(1147.44, F + 0.311, 82.231, 0, -1, 3.47, 0.379, title);
  // A single warm suspended line of spots down each side of the plinth.
  for (const x of [1142.44, 1152.23]) {
    m.box(0.055, 0.062, 11.7, x, F + 6.53, 86.2, metal);
    for (let i = 0; i < 6; i++) {
      const a = [x, F + 6.5, 81.15 + 2 * i],
        b = [x + (x < 1147 ? 0.123 : -0.123), F + 6.27, a[2]];
      m.rod(a, b, 0.09, metal, {}, 8, 0.107);
      m.rod(b, [b[0], b[1] - 0.019, b[2]], 0.091, 0xfff8e3, r.glow);
      if (i === 0 || i === 5) m.rod(a, [x, 73.7, a[2]], 0.008, metal, {}, 4);
    }
  }
}

function stairWall(r, F) {
  const m = r.m;
  const oak = r.art.tile(293, 261, (ctx, w, h) => {
    ctx.fillStyle = '#cd9357';
    ctx.fillRect(0, 0, w, h);
    const colors = ['#d79660', '#e0ab6e', '#c28147', '#d69858', '#bc7e46', '#ecb47b', '#df9b60'];
    ctx.rotate(0.712);
    for (let j = 0; j < 73; j++) {
      ctx.fillStyle = colors[(j * 53 + Math.floor(j / 9)) % colors.length];
      ctx.fillRect(j * 6.15, -300, 5.98, 596);
      ctx.fillStyle = '#bf804b';
      ctx.fillRect(j * 6.15, -297, 0.49, 588);
    }
  });
  for (let j = 0; j < 6; j++) {
    const z = 70.65 + 5.171 * j;
    r.sign(1158.698, F + 3.56, z, -1, 0, 5.174, 7.12, oak);
    m.box(0.214, 7.092, 0.027, 1158.773, F + 3.53, z + 2.582, walnut);
  }
  const guide = r.art.tile(142, 343, (ctx, w, h) => {
    ctx.fillStyle = '#a1b426';
    ctx.fillRect(0, 0, w, h);
    const text = (label, y, size) => print(ctx, label, w * 0.5, y, w * 0.76, size, '#feffde');
    text('↖  2', 69, 36);
    text('Whale', 118, 18);
    text('overlook', 146, 17);
    ctx.fillStyle = '#e9eda6';
    ctx.fillRect(18, 195, w - 36, 2);
    text('1', 239, 25);
    text('Mastodons', 273, 15);
    text('West Atrium', 297, 14);
  });
  m.box(0.143, 4.78, 1.907, 1158.5, F + 2.39, 92.166, 0x93ac27);
  r.sign(1158.417, F + 2.4, 92.166, -1, 0, 1.88, 4.71, guide);
  m.box(1.139, 4.74, 0.095, 1158.04, F + 2.37, 93.082, 0x9cae29);
  r.sign(1158.01, F + 2.71, 93.144, 0, 1, 1.105, 2.974, guide);
  r.fixture(1157.45, 91.22, 1158.68, 93.13, F, F + 4.72);
}

function display(r, F) {
  const t = F + 0.531;
  r.fixture(1143.04, 82.31, 1151.81, 90.72, F, t, 0x423c35);
  r.box(1142.97, 82.24, 1151.88, 90.81, F + 0.102, t, paper);
  r.box(1143.04, 82.3, 1151.81, 90.73, t, t + 0.031, 0x91775d);
  const mount = r.art.tile(263, 253, (g, w, h) => {
    g.fillStyle = '#9a846f';
    g.fillRect(0, 0, w, h);
    for (let j = 0; j < 6821; j++) {
      g.fillStyle = ['#ae9780', '#836d5c', '#b09a84', '#a68d77'][j % 4];
      g.fillRect((j * 73.283) % w, (j * 21.793) % h, 1.51, 1.27);
    }
    for (const [x, z, yaw, s] of [
      [1145.78, 85.065, -0.167, 1.055],
      [1149.23, 85.714, 0.193, 0.89]
    ]) {
      g.save();
      g.translate((w * (x - 1143.04)) / 8.77, (h * (z - 82.3)) / 8.43);
      g.rotate(-yaw);
      g.scale((w * s) / 8.77, (h * s) / 8.43);
      for (const [u, v, dx, dz] of [
        [0, 0.08, 1.24, 2.08],
        [-0.43, 0.77, 0.34, 0.44],
        [0.43, 1.605, 0.32, 0.46],
        [0.434, -1.417, 0.334, 0.42],
        [-0.434, -0.82, 0.32, 0.43]
      ]) {
        for (const t of [1, 0.71, 0.451]) {
          g.fillStyle = dx > 1 ? 'rgba(51,34,24,.079)' : 'rgba(49,28,17,.173)';
          g.beginPath();
          g.ellipse(u, v, t * dx, t * dz, 0, 0, 7);
          g.fill();
        }
      }
      g.restore();
    }
  });
  const y = t + 0.033;
  r.m.face([1143.04, y, 90.73], [1151.81, y, 90.73], [1151.81, y, 82.3], [1143.04, y, 82.3], paper, { kind: 1 }, mount);
  herd(r.m, t + 0.031);
  whales(r.m, F);
}

// The gallery labels face the span at the same height as the specimens.
// At the far rail the visitor is looking at their silhouettes from above.
function overlook(r, H) {
  const wall = r.art.tile(862, 216, (g, w, h) => {
    g.fillStyle = '#15374b';
    g.fillRect(0, 0, w, h);
    for (let j = 0; j < 19; j++) {
      g.beginPath();
      for (let i = 0; i < 15; i++) g.lineTo(i * 74, 15 + j * 13 + 11 * Math.sin(i * 0.994 + j * 0.21));
      g.strokeStyle = '#22465a';
      g.lineWidth = 1.46;
      g.stroke();
    }
    print(g, 'Prehistoric whales', 147, 43, 232, 25, '#faf3d5');
    print(g, 'Basilosaurus', 509, 164, 126, 19, '#a1dacf', 'italic bold 72px Georgia');
    print(g, 'Dorudon', 152, 175, 94, 17, '#a1dacf', 'italic bold 72px Georgia');
    function whale(u, v, L, R) {
      g.save();
      g.translate(u, v);
      g.scale(L, R);
      g.fillStyle = '#a5cacc';
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(0, -0.1, 0.086, -0.91, 0.162, -1);
      g.bezierCurveTo(0.482, -1.1, 0.712, 0.12, 0.941, -0.48);
      g.lineTo(1, -0.978);
      g.lineTo(0.982, -0.375);
      g.lineTo(1, 0.187);
      g.lineTo(0.941, -0.25);
      g.bezierCurveTo(0.589, 0.396, 0.412, 0.133, 0.253, 0.481);
      g.lineTo(0.321, 1.544);
      g.lineTo(0.204, 0.497);
      g.bezierCurveTo(0.158, 0.506, 0.15, 0.236, 0, 0);
      g.fill();
      g.restore();
      g.beginPath();
      g.arc(u + L * 0.111, v - R * 0.361, 2.6, 0, 7);
      g.fillStyle = '#162d3c';
      g.fill();
    }
    whale(47, 110, 206, 29);
    whale(297, 90, 513, 29);
  });
  r.box(1138.15, 81.38, 1138.363, 91.75, H + 0.089, H + 3.06, 0x1e414a);
  r.sign(1138.378, H + 1.513, 86.53, 1, 0, 10.22, 2.78, wall);
  r.solid(1138, 81.38, 1138.363, 91.75, H, H + 3.06);
  r.box(1138.17, 81.17, 1138.566, 91.991, H + 3.016, H + 3.12, metal);
  r.box(1138.442, 81.29, 1138.526, 91.831, H + 3.006, H + 3.014, 0xfff5d3, r.glow);
}

function cladding(r, F) {
  const panels = r.art.tile(380, 256, (g, w, h) => {
    const tones = ['#cebfb0', '#c8bdb1', '#d6cab9', '#cec1b3', '#d5c5b8', '#dcd1bf'];
    g.fillStyle = '#9e948c';
    g.fillRect(0, 0, w, h);
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 6; i++) {
        const x = (i * w) / 6,
          y = (j * h) / 4;
        g.fillStyle = tones[(i * 5 + j + j * i * 3) % tones.length];
        g.fillRect(x + 0.76, y + 0.71, w / 6 - 0.68, h / 4 - 0.614);
        g.fillStyle = 'rgba(255,255,241,.132)';
        for (let k = 0; k < 37; k++)
          g.fillRect(x + 3 + ((k * 9.42) % (w / 6 - 5)), y + 1 + ((k * 31) % (h / 4 - 5)), 1.716, 3.711);
      }
  });
  for (const [x, z, Z, n] of [
    [1094.188, 69.341, 95.33, 1],
    [1109.814, 69.42, 82.89, -1],
    [1138.22, 64.09, 82.89, 1],
    [1138.22, 95.416, 101.947, 1]
  ]) {
    const count = Math.ceil((Z - z) / 8.21);
    for (let j = 0; j < count; j++) {
      const w = (Z - z) / count;
      r.sign(x, F + 2.887, z + (j + 0.5) * w, n, 0, w + 0.011, 5.78, panels);
    }
    const p = (Z + z) * 0.5;
    r.m.box(0.131, 0.174, Z - z, x, F + 0.086, p, 0x74695f);
    r.m.box(0.34, 0.147, Z - z, x, F + 5.69, p, paper);
    for (let j = 1; j <= 4; j++)
      r.m.box(0.139, 0.04, 1.827, x + n * 0.134, F + 5.616, z + (j * (Z - z)) / 5, 0xfff7e5, r.glow);
  }
  // Places to sit and look up at the flying reptile.
  for (const z of [75.91, 82.69, 89.47]) {
    r.fixture(1094.29, z - 1.72, 1094.672, z + 1.72, F, F + 0.436, 0x625342);
    for (let j = 0; j < 6; j++) r.m.box(0.098, 0.089, 3.508, 1094.341 + j * 0.108, F + 0.424, z, 0xac7c50);
    for (let j = -1; j <= 1; j++) r.chair(1094.758, F, z + j * 1.045, 1, 0, null);
  }
}

export function gallery(r, F, bridge) {
  trail(r, F);
  markers(r, F);
  stairWall(r, F);
  display(r, F);
  overlook(r, bridge);
  cladding(r, F);
  r.person(1150.66, F, 92.273, -2.773, 'observe');
  r.person(1142.35, F, 85.236, 1.233, 'observe');
  r.person(1149.1, bridge, 76.055, -0.18, 'observe');
}

// Window tables stay on the south side. Leave a continuous aisle
// between the counter, west doors and the stair in the main hall.
function cafe(r, F, H) {
  const { m } = r;
  const white = 0xfaf2e3;
  r.fixture(1115, 83.27, 1127.78, 86.874, F, F + 0.47);
  r.box(1114.97, 86.16, 1127.81, 86.93, F, F + 1.133, walnut);
  r.box(1114.85, 86.12, 1127.92, 87.045, F + 1.122, F + 1.2, white);
  for (let j = 0; j < 43; j++) m.box(0.156, 1.01, 0.027, 1115.14 + j * 0.297, F + 0.572, 86.937, 0xb77b46);
  for (const a of [1115.33, 1127.46]) r.fixture(a - 0.42, 83.185, a + 0.42, 86.275, F, F + 1.187, walnut);
  r.box(1115, 83.16, 1127.78, 83.83, F, F + 1.138, metal);
  r.box(1114.91, 83.19, 1127.84, 83.94, F + 1.118, F + 1.175, white);
  r.box(1114.21, 83.22, 1128.45, 83.29, F + 1.183, F + 3.868, 0x87a097);
  const logo = r.label('Darwin’s Café', '#1c4040', '#fffced');
  r.box(1113.78, 83.2, 1128.87, 83.65, F + 3.89, F + 4.96, 0x1c4040);
  r.sign(1121.35, F + 4.401, 83.669, 0, 1, 5.45, 1.067, logo);
  const board = r.art.tile(312, 179, (g, w, h) => {
    g.fillStyle = '#18302a';
    g.fillRect(0, 0, w, h);
    for (const [j, name] of ['Espresso', 'Cappuccino', 'Cold brew', 'Hot chocolate'].entries()) {
      print(g, name, 106, 28 + 38 * j, name.length * 11, 18, '#f9efd9');
      print(g, j % 2 === 0 ? '• •' : '• • •', 253, 28 + 38 * j, 43, 9, '#dfb873');
    }
  });
  r.sign(1121.35, F + 2.666, 83.315, 0, 1, 3.51, 2.014, board);
  for (const x of [1117.262, 1125.385]) {
    for (const h of [1.844, 2.673]) {
      m.box(2.23, 0.074, 0.421, x, F + h, 83.517, 0x3d3322);
      for (let j = -3; j < 4; j++) {
        const u = x + 0.29 * j;
        m.rod([u, F + h + 0.042, 83.588], [u, F + h + 0.263, 83.588], 0.071, j % 3 ? white : 0xb2713f, {}, 8, 0.093);
        if (j % 3 === 0) m.rod([u, F + h + 0.254, 83.588], [u, F + h + 0.28, 83.588], 0.1, metal, {}, 8);
      }
    }
  }
  for (let i = 0; i < 7; i++) {
    const x = 1114.425 + 2.273 * i;
    m.rod([x, H - 0.42, 86.475], [x, F + 3.029, 86.475], 0.018, metal);
    m.rod([x, F + 2.72, 86.475], [x, F + 3.102, 86.475], 0.289, 0x15605e, {}, 12, 0.068);
    m.rod([x, F + 2.675, 86.475], [x, F + 2.712, 86.475], 0.253, 0xffdb99, r.glow, 10);
  }
  // Espresso machine, grinder and a line of paper cups by the till.
  m.box(1.028, 0.528, 0.602, 1117.728, F + 1.472, 86.528, 0xa84626);
  m.box(1.119, 0.092, 0.669, 1117.728, F + 1.741, 86.528, metal);
  for (let j = 0; j < 5; j++)
    m.rod([1123.577 + 0.166 * j, F + 1.201, 86.82], [1123.577 + 0.166 * j, F + 1.363, 86.82], 0.052, white, {}, 8, 0.066);
  m.box(0.491, 0.318, 0.057, 1122.92, F + 1.433, 86.478, metal);
  m.rod([1122.92, F + 1.191, 86.478], [1122.92, F + 1.34, 86.478], 0.054, metal);
  r.person(1122.71, F, 85.765, 0.162, 'counter').h = 1.179;
  r.person(1122.065, F, 87.545, 2.91, 'stand');
  for (const x of [1112.18, 1116.07, 1119.96, 1123.85, 1127.74]) {
    const z = 93.221;
    r.fixture(x - 0.508, z - 0.536, x + 0.508, z + 0.536, F, F + 0.81);
    m.rod([x, F, z], [x, F + 0.082, z], 0.384, metal, {}, 10);
    m.rod([x, F + 0.07, z], [x, F + 0.754, z], 0.069, metal);
    m.rod([x, F + 0.755, z], [x, F + 0.812, z], 0.592, 0xb57742, {}, 16);
    for (const a of [-1, 1]) {
      const u = x + 0.938 * a;
      const color = x < 1120 ? 0x26726b : 0xb86832;
      m.box(0.507, 0.083, 0.558, u, F + 0.426, z, color);
      m.box(0.094, 0.487, 0.556, u + 0.233 * a, F + 0.671, z, color);
      for (const b of [-1, 1])
        for (const c of [-1, 1])
          m.rod([u + 0.218 * b, F, z + 0.226 * c], [u + 0.155 * b, F + 0.421, z + 0.151 * c], 0.022, metal, {}, 5);
      const pose = x === 1116.07 ? 'sit' : x === 1123.85 && a === 1 ? 'read' : null;
      r.chair(u, F, z, -a, 0, pose);
      if (pose) {
        if (pose === 'read') {
          m.box(0.297, 0.024, 0.268, x + 0.295 * a, F + 0.831, z, 0x393433);
          m.box(0.286, 0.017, 0.264, x + 0.295 * a, F + 0.85, z, 0xede2ca);
          m.box(0.281, 0.018, 0.018, x + 0.295 * a, F + 0.858, z, walnut);
        }
        const U = x + 0.282 * a,
          V = z + a * (pose === 'read' ? 0.29 : 0.081);
        m.rod([U, F + 0.809, V], [U, F + 0.956, V], 0.049, white, {}, 8, 0.067);
        m.rod([U, F + 0.953, V], [U, F + 0.966, V], 0.071, metal, {}, 8);
      }
    }
  }
  r.box(1129.95, 95.19, 1138, 95.24, F, H - 0.41, 0x365760);
  r.sign(1133.935, F + 2.59, 95.167, 0, -1, 5.897, 1.129, logo);
  for (const x of [1110.62, 1137.67]) {
    const z = 89.36;
    r.m.box(0.086, 0.669, 3.602, x, F + 3.42, z, metal);
    for (const v of [-1, 1]) {
      r.m.rod([x, F + 3.697, z + v * 1.47], [x, H - 0.39, z + v * 1.47], 0.018, metal);
    }
    r.sign(x + 0.047, F + 3.42, z, 1, 0, 3.545, 0.61, r.label('West Atrium   ↑', '#3e493e'));
    r.sign(x - 0.047, F + 3.42, z, -1, 0, 3.545, 0.61, r.label('Mastodons   ↑', '#3e493e'));
  }
}

export function westAtrium(r, F, bridge) {
  const { m } = r,
    white = 0xfffdf7;
  r.room(1094, 69, 1110, 95.4, F, 73.7);
  r.floor(1094, 69, 1110, 95.4, F, '#d8d6cf', 1.21);
  r.room(1110, 83, 1138, 95.4, F, bridge - 0.4);
  r.floor(1110, 83, 1138, 95.4, F, '#d8d6cf', 1.21);
  r.wall(1093.9, 69, 1094.16, 95.4, F, 73.7, paper);
  r.wall(1094, 69, 1110, 69.22, F, 73.7, paper);
  r.wall(1109.86, 69, 1110.17, 83, F, 73.7, paper);
  r.wall(1109.86, 83, 1110.17, 95.4, bridge - 0.41, 73.7, paper);
  r.wall(1110, 83, 1138, 83.2, F, bridge - 0.39, paper);
  r.wall(1110, 83, 1138, 95.4, bridge - 0.4, bridge, 0xf6f4ed);
  r.solid(1094, 69, 1110, 95.4, 73.7, 74.011);
  r.B.quad(r.B.see, [1094, 73.7, 69], [1094, 73.7, 95.4], [1110, 73.7, 95.4], [1110, 73.7, 69], [0.63, 0.74, 0.794]);
  for (let i = 0; i <= 9; i++) m.box(16, 0.21, 0.127, 1102, 73.57, 69 + i * 2.93, paper);
  for (let i = 0; i < 8; i++) m.box(0.093, 0.152, 26.43, 1095 + i * 2, 73.69, 82.21, metal);
  for (let i = 0; i < 4; i++) {
    const h = bridge + 5.77 * i;
    for (const x of [1094.21, 1109.819]) {
      const a = x < 1100 ? 1 : -1;
      m.box(0.28, 0.49, 26.428, x, h + 0.149, 82.201, white);
      r.box(x - 0.057, 69.2, x + 0.057, 95.36, h + 1.2, h + 4.08, 0x88aeb2);
      for (let j = 0; j < 13; j++) m.box(0.145, 2.88, 0.034, x, h + 2.638, 69.61 + 2.1 * j, 0x5b7174);
      for (let j = 0; j < 7; j++) m.box(0.08, 0.035, 1.981, x + a * 0.064, h + 0.721, 71.041 + 3.83 * j, 0xfff9ed, r.glow);
    }
    m.box(16, 0.217, 0.352, 1102, h, 69.33, white);
    m.box(9.719, 2.74, 0.127, 1102, h + 2.67, 69.256, 0x71949e);
  }
  const tile = r.art.tile(360, 216, (g, w, h) => {
    g.fillStyle = '#154253';
    g.fillRect(0, 0, w, h);
    print(g, 'Quetzalcoatlus', w / 2, 45, 292, 31, '#f1e8d7', 'italic bold 72px Georgia');
    print(g, 'LATE CRETACEOUS     /     TEXAS', w / 2, 84, 235, 12, '#c5d497');
    g.strokeStyle = '#c5d497';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(30, 122);
    g.lineTo(w - 30, 122);
    g.stroke();
    for (const x of [30, w - 30]) g.fillRect(x - 1, 111, 2, 22);
    print(g, '35-foot wingspan', w / 2, 164, 211, 21, '#f1e8d7');
  });
  r.box(1094.21, 69.232, 1109.81, 69.34, F, bridge - 0.101, 0x68898d);
  r.sign(1102, F + 2.879, 69.395, 0, 1, 7.43, 4.3, tile);
  r.person(1105.257, F, 76.638, -0.667, 'observe');
  quetzalcoatlus(m, F);
  cafe(r, F, bridge);
  r.solid(1110, 95.25, 1138, 95.4, F, bridge - 0.39);
  r.B.quad(
    r.B.see,
    [1110, F, 95.4],
    [1138, F, 95.4],
    [1138, bridge - 0.4, 95.4],
    [1110, bridge - 0.4, 95.4],
    [0.602, 0.71, 0.734]
  );
  for (let i = 0; i <= 15; i++) r.m.box(0.079, 5.72, 0.161, 1110 + (i * 28) / 15, F + 2.86, 95.4, metal);
}
