// js/packed-data.js
// The map's big number files packed so gzip can squeeze them, for a slow connection (Assets/Tools/pack-map-data.mjs):
// the same numbers to the last bit as the builders wrote, only stored as what's left once each is guessed from the ones
// before it, split into byte planes (the low bytes of every number, then the high ones, mostly zeros). On the ground's
// grids that's over half the download gone.
//
// Nothing here imports anything, so the packer reads these same functions to check what it writes.

// A grid of whole numbers stored as planes (cols × rows low bytes, then the high bytes) of the difference from the plane
// through its three neighbours behind it (left + up - up-left; along the first row the one to the left, down the first
// column the one above), zigzagged (0, -1, 1, -2, ...) so small differences either way are small bytes.
export function unpackGrid(bytes, offset, cols, rows) {
  const n = cols * rows, lo = new Uint8Array(bytes, offset, n), hi = new Uint8Array(bytes, offset + n, n);
  const out = new Int32Array(n);
  for (let y = 0, i = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++, i++) {
      const u = lo[i] | (hi[i] << 8), r = (u >>> 1) ^ -(u & 1);
      const guess = y === 0 ? (x === 0 ? 0 : out[i - 1]) : x === 0 ? out[i - cols] : out[i - 1] + out[i - cols] - out[i - cols - 1];
      out[i] = guess + r;
    }
  }
  return out;
}

export function packGrid(values, cols, rows) {
  const n = cols * rows, out = new Uint8Array(2 * n);
  for (let y = 0, i = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++, i++) {
      const guess = y === 0 ? (x === 0 ? 0 : values[i - 1]) : x === 0 ? values[i - cols] : values[i - 1] + values[i - cols] - values[i - cols - 1];
      const r = values[i] - guess;
      if (r < -32768 || r > 32767) throw new Error(`packGrid: ${r} at ${x}, ${y} is too far from its guess`);
      const u = ((r << 1) ^ (r >> 31)) & 0xffff;
      out[i] = u & 255;
      out[n + i] = u >> 8;
    }
  }
  return out;
}

// Points (x, z, x, z, ...) in whole centimetres, each the difference from the point before, zigzagged, as four planes
// of bytes (count numbers each). Read back as Float32 the builders wrote: every one of theirs is a whole centimetre.
export function unpackPoints(bytes, offset, count) {
  const p = [0, 1, 2, 3].map((k) => new Uint8Array(bytes, offset + k * count, count));
  const out = new Float32Array(count);
  let x = 0, z = 0;
  for (let i = 0; i < count; i++) {
    const u = (p[0][i] | (p[1][i] << 8) | (p[2][i] << 16) | (p[3][i] << 24)) >>> 0, r = (u >>> 1) ^ -(u & 1);
    if (i & 1) { z += r; out[i] = z / 100; } else { x += r; out[i] = x / 100; }
  }
  return out;
}

export function packPoints(points) {
  const count = points.length, out = new Uint8Array(4 * count);
  let x = 0, z = 0;
  for (let i = 0; i < count; i++) {
    const v = Math.round(points[i] * 100);
    if (Math.fround(v / 100) !== points[i]) throw new Error(`packPoints: ${points[i]} isn't a whole centimetre`);
    const r = (i & 1) ? v - z : v - x;
    if (i & 1) z = v; else x = v;
    const u = ((r << 1) ^ (r >> 31)) >>> 0;
    for (let k = 0; k < 4; k++) out[k * count + i] = (u >>> (8 * k)) & 255;
  }
  return out;
}

export const magicOf = (bytes) => String.fromCharCode(...new Uint8Array(bytes, 0, 4));

// A cut starts with the four outer corners. Each set bit adds exactly
// one midpoint. Bridge fitting samples the first cut, driving uses the
// second and the distant ground is a subset of the second.
export function phoneCorners(size, split, fitted, visit) {
  visit(0); visit(size - 1); visit(size * size - size); visit(size * size - 1);
  for (let k = 0; k < split.length; k++) {
    let mask = split[k] | fitted[k];
    for (let i = k * 8; mask; i++, mask >>= 1) if (mask & 1) visit(i);
  }
}

// GPH1 (Assets/Tools/pack-phone-ground.mjs). Restore the same centimetre
// addresses used by the main thread and both cutters. No height sampling
// or interpolation changes, and no survey-sized float/split scratch grids.
export function unpackPhoneGround(bytes, cut, rays) {
  if (magicOf(bytes) !== 'GPH1') throw new Error('Unknown phone ground');
  const [size, count, walls] = new Uint32Array(bytes, 4, 3);
  const n = size * size, maskBytes = Math.ceil(n / 8);
  const start = 16 + 8 * (4 + cut.length + walls), at = start + count * 2;
  if (walls !== rays || size < 3 || size > 4097 || ((size - 1) & (size - 2)) ||
      count > n || at + 3 * maskBytes !== bytes.byteLength) throw new Error('Invalid phone ground dimensions');
  const header = new Float64Array(bytes, 16, 4 + cut.length + walls);
  const [x0, z0, step, stadiumGround] = header;
  if (!(step > 0) || !header.every(Number.isFinite) || cut.some((v, i) => v !== header[4 + i])) {
    throw new Error('Incompatible phone ground');
  }
  const wallTops = header.slice(4 + cut.length);
  const deltas = new Uint16Array(bytes, start, count);
  const split = new Uint8Array(bytes, at, maskBytes);
  const fitted = new Uint8Array(bytes, at + maskBytes, maskBytes).slice();
  const coreUnder = new Uint8Array(bytes, at + 2 * maskBytes, maskBytes).slice();
  for (let i = 0; i < maskBytes; i++) {
    fitted[i] ^= split[i];
    if (coreUnder[i] & ~fitted[i]) throw new Error('Inconsistent ground cuts');
  }
  const cm = new Uint16Array(n);
  let height = 0, j = 0;
  phoneCorners(size, split, fitted, i => {
    height = (height + deltas[j++]) & 65535;
    cm[i] = height;
  });
  if (j !== count) throw new Error('Incomplete ground heights');
  return { core: { x0, z0, step, size, cm, split, fitted }, coreUnder, stadiumGround, wallTops };
}
