import { print } from './metalwork.js';

const brass = 0xb18c4b,
  walnut = 0x684328,
  oak = 0x985f36,
  leather = 0x3b372f;

// Spines are drawn at book scale once. Only the wooden cases and
// their shadow lines have depth, rather than a mesh for every volume.
function volumes(art, k) {
  const books = [
    '#77483a',
    '#526268',
    '#957043',
    '#2e4347',
    '#7a6b46',
    '#993d29',
    '#332f35',
    '#3d5548',
    '#61504d',
    '#885731'
  ];
  const rand = () => (k = (k * 48271) % 2147483647) / 2147483647;
  return art.tile(336, 360, (g, w, h) => {
    g.fillStyle = '#231b16';
    g.fillRect(0, 0, w, h);
    for (let i = 1; i <= 6; i++) {
      const v = (h * i) / 6;
      let x = 2;
      while (x < w - 5) {
        const a = 4 + Math.floor(rand() * 8),
          b = (h / 6) * (0.65 + rand() * 0.32);
        const c = books[Math.floor(rand() * books.length)];
        const end = Math.min(w - 1, x + (1 + Math.floor(rand() ** 3 * 7)) * a);
        for (; x < end; x += a) {
          g.fillStyle = c;
          g.fillRect(x, v - b, a - 0.8, b);
          g.fillStyle = 'rgba(255,232,180,.25)';
          g.fillRect(x + 1, v - b, 0.8, b);
          g.fillStyle = rand() > 0.7 ? '#f3ddb1' : '#c99966';
          for (let j = 0; j < 2; j++) g.fillRect(x + 1, v - b + 5 + j * 3, a - 2, 1.05);
          g.fillRect(x + 1, v - 9, a - 2, 5.1);
        }
        if (rand() > 0.95) x += 4;
      }
      const s = g.createLinearGradient(0, v - h / 6, 0, v);
      s.addColorStop(0, 'rgba(0,0,0,.8)');
      s.addColorStop(0.39, 'rgba(0,0,0,0)');
      s.addColorStop(0.9, 'rgba(0,0,0,0)');
      s.addColorStop(1, 'rgba(0,0,0,.4)');
      g.fillStyle = s;
      g.fillRect(0, v - h / 6, w, h / 6);
    }
  });
}

export function studyFurniture(r, { shelves = true } = {}) {
  const { m, art, sign, fixture, glow } = r;
  const spines = shelves ? [volumes(art, 361), volumes(art, 251)] : null;
  const page = art.tile(160, 112, (g, w, h) => {
    g.fillStyle = '#e6e5dd';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#17456c';
    g.fillRect(0, 0, w, 16);
    print(g, 'University of Michigan', 59, 8, 97, 8, '#f6f5f2');
    g.fillStyle = '#557079';
    for (let k = 0; k < 12; k++) g.fillRect(14, 24 + k * 6, k % 4 === 3 ? 65 : 115 - ((k * 11) % 26), 2);
  });

  function bookcase(x, y, z, nx, nz, n, width = 2.08, high = 2.38, both = false) {
    const dx = nz,
      dz = -nx,
      l = width * n,
      depth = both ? 0.65 : 0.36;
    const rail = (u, a, b, w, d) => m.box(dx ? w : d, b - a, dx ? d : w, x + dx * u, y + (a + b) / 2, z + dz * u, oak);
    const hw = (dx ? l : depth) / 2,
      hd = (dx ? depth : l) / 2;
    fixture(x - hw, z - hd, x + hw, z + hd, y, y + high, walnut);
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) * width - l / 2;
      for (const s of both ? [-1, 1] : [1])
        sign(
          x + dx * u + s * nx * (depth / 2 + 0.01),
          y + high / 2,
          z + dz * u + s * nz * (depth / 2 + 0.01),
          s * nx,
          s * nz,
          width - 0.052,
          high - 0.19,
          spines[j % 2]
        );
    }
    for (let i = 0; i <= n; i++) rail(i * width - l / 2, 0, high, 0.072, depth + 0.088);
    for (let i = 0; i <= 6; i++) {
      const h = 0.095 + ((high - 0.19) * i) / 6;
      rail(0, h - 0.01, h + 0.016, l + 0.02, depth + 0.057);
    }
    rail(0, high - 0.088, high + 0.032, l + 0.15, depth + 0.16);
  }

  // A brass standard and a pool of green shaded light on the desk.
  function lamp(x, y, z) {
    m.rod([x, y, z], [x, y + 0.052, z], 0.136, brass, {}, 8, 0.09);
    m.rod([x, y + 0.052, z], [x, y + 0.434, z], 0.026, brass);
    m.rod([x - 0.213, y + 0.431, z], [x + 0.213, y + 0.431, z], 0.079, 0x1c7753, {}, 8);
    m.box(0.346, 0.02, 0.122, x, y + 0.354, z, 0xffebb4, glow);
  }
  function table(x, y, z, places, activities = {}, modern = false) {
    const spacing = 1.29,
      w = places * spacing;
    const wood = modern ? 0xb89570 : oak,
      frame = modern ? 0x4d5a62 : walnut;
    fixture(x - w / 2, z - 0.605, x + w / 2, z + 0.605, y, y + 0.753);
    m.box(w, 0.07, 1.21, x, y + 0.721, z, wood);
    m.box(w - 0.16, 0.123, 1.05, x, y + 0.635, z, frame);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) m.box(0.096, 0.612, 0.096, x + (w / 2 - 0.125) * a, y + 0.31, z + 0.47 * b, frame);
    for (let j = 0; j < places; j++) {
      const X = x + spacing * (j - (places - 1) / 2);
      if (!modern && j % 2 === 0) lamp(X + spacing * 0.42, y + 0.756, z);
      for (const s of [-1, 1]) {
        const Z = z - 0.875 * s,
          action = activities[j * 2 + (s > 0 ? 1 : 0)];
        fixture(X - 0.215, Z - 0.22, X + 0.215, Z + 0.22, y, y + 0.882);
        r.chair(X, y, Z, 0, s, action);
        const part = (a, b, c, u, v, d, hex) => m.box(a, b, c, X + u, y + v, Z + d * s, hex);
        for (const a of [-1, 1]) {
          part(0.036, 0.443, 0.04, a * 0.193, 0.221, 0.174, frame);
          part(0.04, 0.862, 0.04, a * 0.193, 0.431, -0.194, frame);
        }
        part(0.465, 0.065, 0.458, 0, 0.434, 0, modern ? 0x1f6171 : leather);
        part(0.461, 0.268, 0.046, 0, 0.791, -0.204, modern ? 0x18586a : wood);
        if (action === 'type') {
          part(0.37, 0.02, 0.25, 0, 0.767, 0.445, 0x8f8d87);
          part(0.376, 0.24, 0.02, 0, 0.895, 0.55, 0x31373c);
          sign(X, y + 0.895, Z + 0.536 * s, 0, -s, 0.35, 0.213, page);
        } else if (action === 'read' || (j === 0 && s === 1)) {
          part(0.396, 0.029, 0.261, 0, 0.771, 0.404, 0x283c4c);
          for (const a of [-1, 1]) part(0.184, 0.012, 0.244, a * 0.097, 0.79, 0.404, 0xf8ecd8);
          part(0.274, 0.049, 0.205, 0.346, 0.783, 0.513, 0x765532);
          part(0.218, 0.04, 0.244, 0.35, 0.825, 0.49, 0x385c53);
        }
      }
    }
  }

  function pendant(x, y, z, drop, size = 0.24) {
    const p = (h) => [x, y - drop + h * size, z];
    m.rod([x, y, z], p(0.94), 0.021, brass, {}, 5);
    m.rod(p(0.72), p(1.18), size * 0.66, brass, {}, 8, size * 0.31);
    m.rod(p(-0.94), p(-0.45), size * 0.22, 0xffdc9b, glow, 9, size * 0.862);
    m.rod(p(-0.45), p(0.46), size * 0.862, 0xfff0c8, glow, 9, size);
    m.rod(p(0.46), p(0.76), size, 0xffe4af, glow, 9, size * 0.585);
  }
  return { bookcase, table, pendant };
}
