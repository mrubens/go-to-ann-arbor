// Counter and lobby furniture baked into the same interior mesh. Only
// the barista, the cup they hand you and the steam move independently.
import { HALL, bar, machine, tables } from './umma-site.js';

const ink = 0x252729,
  oak = 0x9e6940,
  brass = 0xc69354,
  cream = 0xfff1d0,
  black = 0x12161a,
  steel = 0xb8c5c5,
  green = 0x215149;
const rim = 0xeef4ea,
  paper = 0xfff6e8,
  tile = 0xbcd7cf,
  steelSide = 0x586464;
const accents = [green, 0xd88d54, 0x89372a, 0xefc48a, 0x566b78, 0xc7a982];

function pot(m, x, z, y, s = 1) {
  const p = (u, v, w) => [x + u * s, y + v * s, z + w * s];
  m.rod(p(0, 0, 0), p(0, 0.19, 0), 0.079 * s, 0xc06c47, {}, 8, 0.123 * s);
  m.rod(p(0, 0.174, 0), p(0, 0.213, 0), 0.134 * s, 0xe59660, {}, 8);
  m.rod(p(0, 0.21, 0), p(0, 0.215, 0), 0.119 * s, 0x3c3024, {}, 8);
  for (let i = 0; i < 14; i++) {
    const c = Math.cos(i * 2.39),
      a = Math.sin(i * 2.39);
    const h = 0.28 + (i % 3) * 0.096 + i * 0.008;
    const r = 0.114 + 0.166 * (1 - i / 14);
    const base = p(c * 0.045, 0.185, a * 0.045);
    const tip = p(r * c, h, a * r);
    const mid = p(c * r * 0.46, 0.214 + (h - 0.18) * 0.85, a * r * 0.46);
    for (const side of [-0.046, 0.046]) {
      const edge = p(c * r * 0.48 - a * side, 0.2 + (h - 0.18) * 0.764, a * r * 0.48 + c * side);
      m.triangle(base, edge, mid, i % 3 ? 0x406035 : 0x62853f);
      m.triangle(tip, mid, edge, i % 3 ? 0x527540 : 0x91a957);
    }
  }
}

function terminal(m, x, z, y, side) {
  const box = (a, b, c, d, e, f, k) => m.box(side ? c : a, b, side ? a : c, x + (side ? f : d), y + e, z + (side ? d : f), k);
  box(0.34, 0.032, 0.19, 0, 0.016, 0, ink);
  box(0.082, 0.19, 0.082, 0, 0.1, 0.027, steelSide);
  box(0.386, 0.253, 0.029, 0, 0.267, 0, black);
  box(0.314, 0.201, 0.034, 0, 0.267, 0, ink);
  box(0.346, 0.206, 0.004, 0, 0.267, 0.018, steel);
  for (const u of [-0.12, -0.04, 0.04, 0.12]) box(0.057, 0.072, 0.004, u, 0.308, 0.021, u < 0 ? tile : paper);
  box(0.281, 0.057, 0.004, 0, 0.225, 0.021, 0x729b96);
  box(0.334, 0.021, 0.148, 0.021, 0.052, 0.185, ink);
}

export function coffeeMachine({ m, light }, a = machine, z = bar[1]) {
  const q = (w, h, l, x, y, d, c, f) => m.box(w, h, l, a + x, y, z + d, c, f);
  const part = (x, d, y, Y, r, c, R = r) => m.rod([a + x, y, z + d], [a + x, Y, z + d], r, c, {}, 10, R);
  // One clear patch at either end for the handoff. The cups are drawn
  // a little towards the server before being carried past the grinders.
  q(0.99, 0.071, 0.61, -0.025, 1.037, 0.45, steelSide);
  q(0.977, 0.42, 0.33, -0.025, 1.28, 0.294, 0x243734);
  q(0.948, 0.337, 0.019, -0.025, 1.276, 0.121, 0x336359);
  q(0.99, 0.052, 0.566, -0.025, 1.49, 0.409, steel);
  q(0.942, 0.015, 0.36, -0.025, 1.523, 0.392, ink);
  q(0.33, 0.057, 0.008, -0.025, 1.32, 0.11, brass);
  for (const s of [-1, 1]) {
    q(0.056, 0.409, 0.52, -0.025 + s * 0.469, 1.27, 0.395, steel);
    q(0.018, 0.36, 0.01, -0.025 + s * 0.465, 1.283, 0.126, rim);
    q(0.93, 0.012, 0.013, -0.025, 1.277 + s * 0.15, 0.108, brass);
    q(0.92, 0.018, 0.012, -0.025, 1.584, 0.383 + 0.185 * s, steel);
    for (const u of [-0.447, 0.396]) part(u, 0.383 + 0.185 * s, 1.5, 1.59, 0.01, steel);
    const x = -0.025 + s * 0.275;
    part(x, 0.656, 1.244, 1.452, 0.063, steelSide);
    part(x, 0.656, 1.272, 1.3, 0.08, brass);
    m.rod([a + x, 1.28, z + 0.691], [a + x, 1.25, z + 0.835], 0.014, ink);
    m.rod([a + x - 0.19, 1.4, z + 0.65], [a + x - 0.26, 1.31, z + 0.73], 0.017, black);
    for (const j of [-1, 0, 1]) q(0.046, 0.024, 0.021, x + j * 0.07, 1.456, 0.683, j ? 0x7a9492 : 0xffae59, j ? {} : light);
  }
  for (let i = 0; i < 5; i++)
    for (const d of [0.297, 0.47]) {
      const x = i * 0.146 - 0.317;
      part(x, d, 1.528, 1.617, 0.056, cream, 0.037);
      part(x + 0.056, d, 1.546, 1.589, 0.017, cream);
    }
  for (const x of [0.85, 1.19]) {
    q(0.221, 0.326, 0.226, x, 1.154, 0.365, ink);
    q(0.222, 0.04, 0.227, x, 1.282, 0.365, steel);
    part(x, 0.365, 1.315, 1.432, 0.044, 0x684531, 0.124);
    part(x, 0.365, 1.432, 1.56, 0.124, 0x56341d);
    part(x, 0.365, 1.56, 1.595, 0.135, black);
    q(0.114, 0.064, 0.023, x, 1.196, 0.249, steelSide);
  }
  // Stacks of takeaway cups. The sleeve matches the one in hand.
  for (const [x, n] of [
    [-1.36, 6],
    [-1.2, 4],
    [1.436, 8]
  ]) {
    part(x, 0.38, 0.99, 1.16 + n * 0.017, 0.045, paper, 0.054);
    part(x, 0.38, 1.035, 1.108, 0.049, oak, 0.053);
    for (let i = 0; i < n; i++) part(x, 0.38, 1.17 + i * 0.017, 1.179 + i * 0.017, 0.059, cream);
  }
  terminal(m, a - 1.798, z + 0.24, 0.99, false);
}

function bakery({ m, box, light }) {
  const x = 732.23,
    z = bar[1] + 0.33;
  for (const u of [-1.03, 0, 1.03]) {
    for (const s of [-1, 1]) m.box(0.027, 0.853, 0.027, x + u, 1.409, z + s * 0.261, ink);
  }
  m.box(2.131, 0.047, 0.593, x, 1.855, z, ink);
  m.box(2.064, 0.86, 0.027, x, 1.417, z + 0.275, steelSide);
  for (let shelf = 0; shelf < 3; shelf++) {
    const y = 1.024 + 0.277 * shelf;
    m.box(2.107, 0.043, 0.576, x, y, z, ink);
    m.box(2.049, 0.012, 0.073, x, y + 0.246, z - 0.184, 0xffedc5, light);
    for (const k of [-0.746, -0.274, 0.274, 0.746]) {
      const a = x + k;
      box(a - 0.21, z - 0.225, a + 0.21, z + 0.2, y + 0.022, y + 0.047, 0xbf8652);
      box(a - 0.086, z - 0.293, a + 0.086, z - 0.286, y - 0.023, y + 0.047, paper);
      box(a - 0.065, z - 0.294, a + 0.057, z - 0.293, y + 0.018, y + 0.029, steelSide);
      for (let j = 0; j < 4; j++) {
        if ((shelf * 7 + j + Math.floor((k + 0.9) * 6)) % 7 === 0) continue;
        const u = a + ((j % 2) - 0.5) * 0.191,
          d = z - 0.111 + (j >> 1) * 0.182;
        if (shelf === 0) {
          m.rod([u, y + 0.045, d], [u, y + 0.126, d], 0.049, 0x9d5429, {}, 7, 0.065);
          m.rod([u, y + 0.126, d], [u, y + 0.172, d], 0.071, k > 0 ? 0x6c381d : 0xe2a353, {}, 7, 0.04);
        } else if (shelf === 1) {
          m.box(0.151, 0.084, 0.117, u, y + 0.088, d, 0xb77333, {}, j % 2 ? 0.052 : 0);
          m.box(0.148, 0.018, 0.118, u, y + 0.134, d, cream, {}, j % 2 ? 0.052 : 0);
          m.box(0.081, 0.026, 0.024, u, y + 0.151, d, 0x995230);
        } else {
          m.rod([u, y + 0.045, d], [u, y + 0.071, d], 0.076, k < 0 ? 0xe5a457 : 0xb37637, {}, 8, 0.064);
          for (const c of [-0.03, 0.02]) m.box(0.026, 0.009, 0.028, u + c, y + 0.074, d - c, 0x683416);
        }
      }
    }
  }
}

function backBar({ m, box, art, sign, light }) {
  box(723.36, 431.105, 735.98, 431.18, 1.067, 4.36, green);
  for (const [i, title] of ['lattes', 'cafe', 'espresso'].entries()) {
    const x = 725.44 + i * 4.29;
    const w = i === 1 ? 4.42 : 2.23;
    const h = i === 1 ? 1.39 : 1.81;
    box(x - w / 2 - 0.055, 431.05, x + w / 2 + 0.055, 431.115, 3.183 - h / 2, 3.306 + h / 2, brass);
    sign(x, 3.246, 431.044, 0, -1, w, h, art.signs[title]);
  }
  for (let i = 0; i < 13; i++) {
    const x = 723.919 + 0.978 * i;
    box(x - 0.476, 430.514, x + 0.476, 430.562, 0.059, 1.03, i % 4 === 0 ? 0x714126 : 0x825133);
    m.box(0.25, 0.027, 0.052, x, 0.852, 430.505, brass);
  }
  for (const y of [1.64, 2.05]) {
    m.box(11, 0.012, 0.02, 729.5, y - 0.009, 430.838, 0xffdba6, light);
    for (let i = 0; i < 36; i++) {
      const x = 724.245 + 0.297 * i;
      const z = 430.947;
      if (i % 9 > 6) continue;
      if (i % 9 < 3) {
        const h = y + 0.226 + 0.021 * (i % 3);
        m.rod([x, y + 0.058, z], [x, h, z], 0.094, i % 2 ? cream : tile, {}, 8, 0.097);
        m.rod([x, h, z], [x, h + 0.026, z], 0.099, oak, {}, 8);
      } else {
        const c = accents[Math.floor(i / 4 + (y > 2 ? 1 : 0)) % accents.length];
        m.box(0.206, 0.249, 0.167, x, y + 0.184, z, c);
        m.box(0.117, 0.089, 0.011, x, y + 0.192, z - 0.085, paper);
        m.box(0.211, 0.024, 0.166, x, y + 0.293, z, c === green ? ink : oak);
      }
    }
  }
  for (const x of [724.14, 726.48, 732.26, 735.3]) pot(m, x, 430.727, 1.13);
  for (const x of [724.68, 729.63, 734.24]) {
    for (const u of [-0.22, 0, 0.22]) {
      const h = 1.412 + 0.175 * u;
      m.box(0.13, 0.29 + 0.35 * u, 0.142, x + u, (1.13 + h) * 0.5, 430.8, u ? steel : oak);
      m.rod([x + u, h, 430.8], [x + u, h + 0.062, 430.8], 0.042, black);
    }
  }
  for (const [x, d] of [
    [723.69, 0.48],
    [735.13, 0.38]
  ])
    pot(m, x, bar[1] + d, 0.99, 1.34);
  // Narrow boards follow the white lip all the way along the bar.
  for (let i = 0; i < 80; i++) {
    const x = 723.48 + 0.1566 * i;
    m.box(0.145, 0.842, 0.038, x, 0.492, bar[1] + 0.033, i % 3 ? oak : 0xa16d44);
  }
  m.box(12.535, 0.021, 0.026, 729.673, 0.918, bar[1] + 0.028, brass);
}

function lounge({ m, sign, art }) {
  for (const [i, [x, z]] of tables.entries()) {
    if (i === 2 || i === 4) continue;
    const c = accents[i];
    if (i === 1 || i === 3) {
      m.box(0.23, 0.046, 0.35, x - 0.14, 0.781, z + 0.083, c);
      m.box(0.189, 0.014, 0.27, x - 0.14, 0.81, z + 0.083, paper);
      m.box(0.021, 0.009, 0.191, x - 0.03, 0.825, z + 0.091, ink);
      m.rod([x + 0.178, 0.758, z - 0.108], [x + 0.178, 0.874, z - 0.108], 0.043, paper, {}, 8, 0.057);
      m.rod([x + 0.178, 0.874, z - 0.108], [x + 0.178, 0.888, z - 0.108], 0.061, black, {}, 8);
    } else pot(m, x, z, 0.76, 0.758);
  }
  terminal(m, 709.775, 439.8, 1.085, true);
  for (const z of [437.68, 441.58]) pot(m, 709.748, z, 1.084, 1.216);
  // Folded guides and a standing copy of the upstairs poster.
  for (const [i, col] of [0x315262, 0xbd5436, 0xf1be63].entries()) {
    const z = 438.25 + i * 0.281;
    m.box(0.303, 0.069, 0.216, 709.526, 1.119, z, paper);
    m.box(0.309, 0.008, 0.219, 709.526, 1.156, z, col);
    m.box(0.026, 0.004, 0.167, 709.462, 1.162, z, cream);
  }
  const poster = art.signs.poster;
  m.box(0.221, 0.048, 0.392, 709.677, 1.112, 440.78, ink);
  m.box(0.034, 0.541, 0.325, 709.672, 1.377, 440.78, brass);
  sign(709.653, 1.377, 440.78, -1, 0, 0.297, 0.514, poster);
  for (const [x, z, facing, base = 0] of [
    [696.818, 436.32, 1],
    [712.682, 452.84, -1],
    [692.573, 478.13, -1, HALL]
  ]) {
    m.box(0.032, 3.462, 2.041, x, base + 2.447, z, brass);
    sign(x + facing * 0.018, base + 2.447, z, facing, 0, 1.991, 3.415, poster);
  }
}

export function visitorServices(room) {
  coffeeMachine(room);
  backBar(room);
  bakery(room);
  lounge(room);
}
