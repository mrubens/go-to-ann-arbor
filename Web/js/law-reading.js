// The long view down the Reading Room. Cross the aisle at the entrance
// or take a chair facing either end light.
import { facade, trim } from './law-stone.js';

const walnut = 0x4b281b,
  oak = 0x75452b,
  gold = 0xbd8c48,
  brass = 0xb07937,
  iron = 0x3a2115;
const tau = 2 * Math.PI;
function chandelier({ m, glow }, x, z, high) {
  const y = 49.06;
  const at = (i, h, r) => [x + Math.cos(tau * i) * r, y + h, z + Math.sin(tau * i) * r];
  m.rod([x, y - 0.73, z], [x, high, z], 0.036, iron, {}, 5, 0.036, false);
  m.rod([x, y - 0.78, z], [x, y - 0.49, z], 0.04, brass, {}, 6, 0.161);
  for (const k of [0, 1]) {
    const n = k ? 7 : 12,
      r = k ? 0.51 : 0.94,
      b = k ? 0.93 : 0;
    const rings = [
      [b - 0.32, 0.28],
      [b - 0.07, 0.93],
      [b, 1],
      [b + 0.15, 1],
      [b + 0.19, 0.896],
      [b + 0.05, 0.894]
    ];
    m.skin(
      rings.map(([h, q]) => Array.from({ length: n }, (_, i) => at(i / n, h, r * q))),
      [iron, iron, brass, iron, gold, walnut]
    );
    for (let i = 0; i < n; i++) {
      const p = (h, q = 1) => at(i / n, b + h, r * q);
      const a = p(0.13),
        c = p(0.48);
      m.rod(a, c, 0.052, 0xe8ca8d, {}, 4, 0.051, false);
      m.rod(c, p(0.664), 0.079, 0xffefc3, glow, 4, 0.042, false);
      if (i % 3 === 0 && !k) m.rod(p(-0.038), p(2.32, 0.04), 0.024, iron, {}, 4, 0.022, false);
    }
  }
}

function vault(r, art) {
  const { m } = r;
  const top = (z) => 60.7 - 0.146 * Math.abs(z - 644) - 0.012 * (z - 644) ** 2;
  for (let i = -6; i < 6; i++) {
    const x = 742 + 6.36 * i;
    for (let j = -3; j < 3; j++) {
      const z = 644 + 2.561 * j,
        Z = z + 2.561;
      const point = (u, v) => [u, top(v), v];
      for (let a = 0; a < 2; a++) {
        const q = x + a * 3.18;
        m.face(point(q, z), point(q + 3.18, z), point(q + 3.18, Z), point(q, Z), walnut, { kind: 1 }, art.coffer);
      }
      m.rod(point(x, z), point(x, Z), 0.187, oak, {}, 6, 0.187, false);
      m.rod(point(x, z), point(x + 6.36, z), 0.092, walnut, {}, 5, 0.092, false);
      m.rod([x, top(z) - 0.177, z], [x, top(Z) - 0.177, Z], 0.039, gold, {}, 4, 0.039, false);
    }
    for (const d of [-1, 1]) {
      const p = [x, 56.98, 644 + d * 7.63];
      m.rod(p, [x, top(644 + d * 6.43), 644 + d * 6.43], 0.188, walnut);
      m.box(0.52, 0.24, 0.45, ...p, brass);
    }
  }
  for (const side of [-1, 1]) {
    for (let i = -3; i <= 3; i++) chandelier(r, 742 + i * 10.42, 644 + side * 4.26, top(644 + 4.26));
  }
}

function shelves(r, e, art, u, w, y) {
  e.block(u - w / 2, u + w / 2, y, y + 4.23, 0, 0.123, walnut);
  e.panel(u - w / 2 + 0.028, u + w / 2 - 0.028, y + 0.09, y + 4.11, 0.149, oak, art.stacks);
  e.block(u - w / 2, u + w / 2, y + 4.14, y + 4.28, 0, 0.29, oak);
  e.block(u - w / 2, u + w / 2, y + 0.06, y + 0.21, 0, 0.25, walnut);
  for (const i of [-1, 0, 1]) {
    const v = u + (w * i) / 3;
    e.block(v - 0.241, v + 0.241, y + 2.13, y + 2.25, 0.102, 0.375, brass);
    const a = e.at(v - 0.175, y + 2.117, 0.36),
      b = e.at(v + 0.175, y + 2.118, 0.36);
    r.m.rod(a, b, 0.043, 0xffd28a, r.glow, 4, 0.043, false);
  }
  for (const v of [u - w / 2, u + w / 2]) {
    e.block(v - 0.075, v + 0.075, y, y + 4.44, 0.13, 0.224, oak);
    e.block(v - 0.093, v + 0.093, y + 3.91, y + 4.05, 0.145, 0.257, gold);
  }
}
function paneling(r, art, y) {
  for (const s of [-1, 1]) {
    const z = 644 + s * 7.59,
      x = 742 + 38.16 * s;
    const e = facade(r.m, 742, z, 0, -s),
      end = facade(r.m, x, 644, -s, 0);
    for (let i = -5; i <= 5; i++) {
      if (i !== 0 || s > 0) shelves(r, e, art, 6.2 * i, 6.2, y);
      else {
        // A gap in the cases leads directly back to the Quad.
        e.block(-3.21, 3.21, y + 3.85, y + 5.29, -0.52, 0.22, walnut);
        e.block(-3.16, 3.16, y + 3.91, y + 4, -0.11, 0.31, gold);
        for (const u of [-2.83, 2.83]) e.block(u - 0.26, u + 0.26, y, y + 4.3, -0.21, 0.25, oak);
      }
      e.panel(i * 6.2 - 3.1, i * 6.2 + 3.1, y + 4.23, 58.91, 0, trim, art.ashlar);
      if (Math.abs(i) <= 4) facade(r.m, 742 + i * 7, z, 0, -s).arch(5.44, 46.84, 55.07, 1.93, 0.24, art.side, true);
    }
    // Corner piers. Give the faces towards the aisle and the inner
    // return the same extent as the collision and camera cut.
    for (const a of [-1, 1]) {
      const q = 742 + a * 35.64;
      const z0 = 644 + s * 6.14;
      const z1 = 644 + s * 7.61;
      r.fixture(q - 2.52, Math.min(z0, z1), q + 2.52, Math.max(z0, z1), y, 59);
      const pier = facade(r.m, q, z0, 0, -s);
      shelves(r, pier, art, 0, 5.04, y);
      pier.panel(-2.52, 2.52, y + 4.24, 59.44, 0, trim, art.ashlar);
      const reveal = facade(r.m, 742 + a * 33.12, (z0 + z1) / 2, -a, 0);
      reveal.panel(-0.74, 0.74, y + 4.24, 59.44, 0, trim, art.ashlar);
      reveal.block(-0.74, 0.74, y, y + 4.31, -0.08, 0.084, walnut);
    }
    for (const u of [-3.12, 3.12]) {
      shelves(r, end, art, u, 6.24, y);
      end.panel(u - 3.12, u + 3.12, y + 4.18, 61.95, 0, trim, art.ashlar);
    }
    end.arch(9.68, 44.94, 55.24, 2.39, 0.435, art.end, true);
    end.block(-5.35, 5.35, 44.68, 44.92, -0.12, 0.68, oak);
    for (const u of [-0.71, 0.71]) end.block(u - 0.078, u + 0.078, 44.92, 57.3, 0.016, 0.231, oak);
  }
}
function desk(r, x, z, y, reader) {
  const { m } = r;
  r.fixture(x - 0.596, z - 2.03, x + 0.596, z + 2.03, y, y + 0.752);
  // The low chase camera behind a dog sits level with the lamp shade.
  r.cameraBlock(x - 0.1, z - 1.9, x + 0.1, z + 1.9, y + 0.75, y + 1.35);
  // Trestle ends, rolled desk edge, and a shared brass shade.
  for (const k of [-1, 1]) {
    const a = z + 1.68 * k;
    m.box(0.85, 0.695, 0.12, x, y + 0.343, a, walnut);
    m.box(0.98, 0.095, 0.185, x, y + 0.044, a, oak);
    m.rod([x, y + 0.749, a], [x, y + 1.236, a], 0.027, gold);
    m.rod([x, y + 0.749, a], [x, y + 0.801, a], 0.127, brass, {}, 8, 0.069);
  }
  m.box(0.14, 0.146, 3.47, x, y + 0.432, z, walnut);
  m.box(1.156, 0.146, 4.02, x, y + 0.647, z, walnut);
  m.box(1.193, 0.068, 4.06, x, y + 0.721, z, oak);
  m.rod([x, y + 1.251, z - 1.89], [x, y + 1.251, z + 1.89], 0.098, brass, {}, 8);
  m.box(0.145, 0.034, 3.691, x, y + 1.179, z, 0xffdf9e, r.glow);
  for (let i = 0; i < 4; i++) {
    const dir = i % 2 ? 1 : -1,
      X = x - dir * 0.904,
      Z = z + (i < 2 ? -0.92 : 0.92),
      reading = i === reader;
    r.fixture(X - 0.225, Z - 0.222, X + 0.225, Z + 0.222, y, y + 0.86);
    r.chair(X, y, Z, dir, 0, reading ? 'read' : null);
    for (const a of [-1, 1]) {
      // Both ends of each leg are buried in the seat or back and floor.
      const leg = (u, v) => [X + dir * u, y + v, Z + 0.181 * a];
      m.rod(leg(0.187, 0), leg(0.187, 0.432), 0.026, walnut, {}, 4, 0.034, false);
      m.rod(leg(-0.194, 0), leg(-0.194, 0.872), 0.029, walnut, {}, 4, 0.034, false);
    }
    m.box(0.46, 0.073, 0.458, X, y + 0.434, Z, 0x4a3424);
    m.box(0.047, 0.253, 0.438, X - dir * 0.2, y + 0.78, Z, oak);
    if (reading || (i === 1 && Math.round(x) % 2)) {
      m.box(0.282, 0.033, 0.39, X + dir * 0.434, y + 0.77, Z, 0x342d32);
      for (const a of [-1, 1]) m.box(0.264, 0.013, 0.184, X + dir * 0.436, y + 0.794, Z + a * 0.098, 0xf8e9cc);
      m.box(0.231, 0.061, 0.307, X + dir * 0.55, y + 0.786, Z + 0.5, 0x253842);
      m.box(0.227, 0.052, 0.279, X + dir * 0.57, y + 0.843, Z + 0.49, 0x7f3525);
    }
  }
}

function parquet(g, w, h) {
  g.fillStyle = '#885a3d';
  g.fillRect(0, 0, w, h);
  for (let j = 0; j < h; j += 2) {
    for (let i = j % 4 ? -11 : 0; i < w; i += 23) {
      const f = (1 + Math.sin((i + j * 9) * 4)) * 0.5;
      g.fillStyle = 'rgba(63,24,8,' + f * 0.147 + ')';
      g.fillRect(i, j, 22.61, 1.75);
    }
  }
  for (const s of [-1, 1]) {
    const z = h * (0.5 + s * 0.112);
    g.fillStyle = '#623824';
    g.fillRect(0, z, w, 1.08);
    g.fillStyle = '#a57855';
    g.fillRect(0, z - 1.21 * s, w, 0.78);
  }
}
export function readingRoom(r, art, F) {
  r.room(703.84, 636.41, 780.16, 651.59, F, 59.04);
  r.floor(703.84, 636.41, 780.16, 651.59, F, parquet);
  r.box(703.68, 636.34, 780.32, 651.66, 37, F - 0.35, trim);
  // Keep players, dogs and close cameras clear of the built-in stacks.
  for (const x of [703.84, 779.83]) r.fixture(x, 637.87, x + 0.33, 650.13, F, F + 4.4);
  r.fixture(708.86, 651.27, 775.14, 651.59, F, F + 4.43);
  for (const x of [708.86, 744.72]) r.fixture(x, 636.41, x + 30.42, 636.73, F, F + 4.43);
  const positions = [711.3, 717.4, 723.5, 729.6, 735.7, 748.3, 754.4, 760.5, 766.6, 772.7];
  const readers = [1, -1, 2, 3, -1, 0, 1, -1, 3, -1, -1, 0, -1, 1, 0, 3, -1, 0, -1, 1];
  for (let i = 0; i < positions.length; i++) {
    for (const s of [-1, 1]) desk(r, positions[i], 644 + 4.05 * s, F, readers[i + (s > 0 ? 10 : 0)]);
  }
  vault(r, art);
  paneling(r, art, F);
}
