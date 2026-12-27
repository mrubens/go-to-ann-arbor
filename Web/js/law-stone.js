// All the arches use the same section. Coordinates on a facade run
// left to right as seen from outside, depth positive towards the eye.
export const lime = 0xc8b9a3,
  trim = 0xad9d88,
  dark = 0x725e4c,
  slate = 0x514c4a;
const ink = { kind: 1 },
  lit = { kind: 2 },
  transmitted = { kind: 3 };
export function facade(m, x, z, nx, nz) {
  const at = (u, y, d = 0) => [x + nz * u + nx * d, y, z - nx * u + nz * d];
  const block = (a, b, y, Y, d, D, c) => {
    const p = at((a + b) / 2, (y + Y) / 2, (d + D) / 2);
    m.box(nx ? D - d : b - a, Y - y, nx ? b - a : D - d, ...p, c);
  };
  function panel(a, b, y, Y, d, c, tile, f = tile ? ink : {}) {
    m.face(at(a, y, d), at(b, y, d), at(b, Y, d), at(a, Y, d), c, f, tile);
  }
  function lights(u, width, y, Y, tile, d = 0.06) {
    const a = u - width / 2,
      b = u + width / 2;
    panel(a - 0.125, b + 0.125, y - 0.1, Y + 0.16, d, trim);
    panel(a, b, y, Y, d + 0.033, dark, tile, lit);
    block(a - 0.21, b + 0.21, y - 0.166, y - 0.064, d - 0.08, d + 0.137, lime);
  }
  // A shallow pointed arch for windows, or the open barrel vault if
  // there is no glass. Carry UVs straight across each curved strip.
  function arch(width, y, spring, rise, depth, tile, inside = false) {
    const w = width / 2,
      N = 16;
    const curve = (t) => Math.sqrt(Math.max(0, 1 - (Math.abs(t) + 0.38) ** 2 / 1.38 ** 2)) / 0.96134;
    const line = (pad, d) =>
      Array.from({ length: N + 1 }, (_, i) => {
        const t = Math.sin(Math.PI * (i / N - 0.5));
        return at((w + pad) * t, spring + (rise + pad) * curve(t), d);
      });
    const rim = inside ? dark : lime;
    const layers = [
      [0, 0],
      [0, depth * 0.52],
      [0.09, depth * 0.76],
      [0.14, depth * 0.65],
      [0.19, depth],
      [0.31, depth * 0.95],
      [0.35, 0]
    ];
    m.skin(
      layers.map(([pad, d]) => line(pad, d)),
      [dark, trim, rim, dark, trim, rim, trim],
      {},
      false
    );
    for (const u of [-w, w]) {
      const a = u + (u > 0 ? 0.15 : -0.15);
      block(a - 0.15, a + 0.15, y - 0.11, spring, 0, depth * 0.77, rim);
      block(a - 0.22, a + 0.22, spring - 0.16, spring - 0.02, 0, depth, trim);
    }
    if (tile) {
      const [a, b, c, h] = tile,
        uv = ([X, Y, Z]) => [
          a + c * (0.5 + ((X - x) * nz - (Z - z) * nx) / width),
          b + h * (1 - (Y - y) / (spring + rise - y))
        ];
      const top = line(0, 0.028);
      m.skin([top.map(([x, _, z]) => [x, y, z]), top], 0xffffff, inside ? transmitted : lit, false, true, uv);
      block(-w - 0.4, w + 0.4, y - 0.18, y + 0.01, 0, depth + 0.06, rim);
    }
    return line;
  }
  return { at, block, panel, lights, arch };
}

// Split large walls into approximately eight metre squares so the
// stones stay the same size on the turrets and the long dormitory.
export function masonry(m, tile, x, z, X, Z, y, Y, c = trim) {
  for (const [cx, cz, nx, nz, L] of [
    [x, z, -1, 0, Z - z],
    [X, z, 0, -1, X - x],
    [X, Z, 1, 0, Z - z],
    [x, Z, 0, 1, X - x]
  ]) {
    const { panel } = facade(m, cx, cz, nx, nz);
    const n = Math.max(1, Math.round(L / 8)),
      rows = Math.max(1, Math.round((Y - y) / 7.5));
    const w = L / n,
      h = (Y - y) / rows;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < rows; j++) {
        const [a, b, u, v] = tile,
          sw = Math.min(1, w / 8) * u,
          sh = Math.min(1, h / 7.5) * v;
        panel(i * w, (i + 1) * w, y + j * h, y + (j + 1) * h, 0, c, [a, b, sw, sh]);
      }
  }
  m.face([x, Y, Z], [X, Y, Z], [X, Y, z], [x, Y, z], c);
  m.face([x, y, z], [X, y, z], [X, y, Z], [x, y, Z], c);
}

// Slate roofs, ridge parallel with x.
export function gable(m, x, z, X, Z, y, Y, c = slate, wall = trim) {
  const k = (z + Z) / 2;
  for (const end of [z, Z]) m.face([x, y, end], [X, y, end], [X, Y, k], [x, Y, k], c);
  for (const u of [x, X]) m.triangle([u, y, z], [u, y, Z], [u, Y, k], wall);
  m.box(X - x + 0.11, 0.22, 0.32, (x + X) / 2, Y, k, dark);
}
