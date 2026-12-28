// Cold vertex buffers, in memory only. Use LZ4-style tokens (the high nibble
// counts literals, the low nibble the match length minus four). The final
// token has only literals. No frame, dictionary or external input. One work
// area for the entire city avoids allocating a compressor per attribute.
const word = (v, i) => v[i] | v[i + 1] << 8 | v[i + 2] << 16 | v[i + 3] << 24;
// Adjacent vertices tend to share the high bits of each coordinate.
// Difference the *bits* along one axis at a time, fold the signed
// differences and put each byte plane together for the matcher. No
// floating-point arithmetic, so even -0 and small offsets survive.
// Work in blocks to restore in place on first use with 32 KiB of scratch.
const ROWS = 2048;
let scratchBlock;

function planes(view, width, bytes) {
  const src = new Int32Array(view.buffer, view.byteOffset, view.length);
  for (let base = 0; base < src.length; base += ROWS * width) {
    const n = Math.min(ROWS, (src.length - base) / width);
    const end = base + n * width;
    for (let lane = 0; lane < width; lane++) {
      let prev = 0, p = (base + lane * n) * 4;
      for (let i = base + lane; i < end; i += width) {
        const value = src[i], diff = value - prev | 0;
        prev = value;
        const v = (diff << 1) ^ (diff >> 31);
        bytes[p] = v;
        bytes[p + n] = v >>> 8;
        bytes[p + n * 2] = v >>> 16;
        bytes[p + n * 3] = v >>> 24;
        p++;
      }
    }
  }
}

function restorePlanes(view, width, bytes) {
  const block = scratchBlock ??= new Uint8Array(ROWS * 4 * 4);
  const dst = new Int32Array(view.buffer, view.byteOffset, view.length);
  for (let base = 0; base < dst.length; base += ROWS * width) {
    const n = Math.min(ROWS, (dst.length - base) / width);
    const end = base + n * width;
    block.set(bytes.subarray(base * 4, end * 4));
    for (let lane = 0; lane < width; lane++) {
      let prev = 0, p = lane * n * 4;
      for (let i = base + lane; i < end; i += width) {
        const v = block[p] | block[p + n] << 8 | block[p + n * 2] << 16 | block[p + n * 3] << 24;
        prev = prev + ((v >>> 1) ^ -(v & 1)) | 0;
        dst[i] = prev;
        p++;
      }
    }
  }
}

export function createVertexPacker() {
  const hash = new Int32Array(65536);
  let scratch = new Uint8Array(0), delta = new Uint8Array(0);
  return (view, index, width = 0) => {
    const n = view.byteLength;
    let src = new Uint8Array(view.buffer, view.byteOffset, n);
    // Successive triangle indices usually differ by only a few places.
    if (index) {
      if (delta.length < n) delta = new Uint8Array(n * 2);
      const steps = new view.constructor(delta.buffer, 0, view.length);
      let prev = 0;
      for (let i = 0; i < view.length; i++) {
        steps[i] = view[i] - prev;
        prev = view[i];
      }
      src = delta.subarray(0, n);
    } else if (width) {
      if (!(view instanceof Float32Array) || !Number.isInteger(width) || width < 1 || width > 4 || view.length % width) return null;
      if (delta.length < n) delta = new Uint8Array(n * 2);
      src = delta.subarray(0, n);
      planes(view, width, src);
    }
    // Beyond 85% we'll keep the original. Leave room for a final run.
    if (scratch.length < n + Math.ceil(n / 255) + 16) scratch = new Uint8Array(2 * n + 16);
    const dst = scratch;
    let start = 0, p = 0;
    // A few KB of vertices only need a small dictionary. Resetting the
    // full 256 KB table for every little pool or railing costs more than
    // packing it. Always clear the complete range this input can touch.
    const bits = Math.min(16, Math.max(8, Math.ceil(Math.log2(n))));
    const shift = 32 - bits;
    hash.fill(-1, 0, 1 << bits);
    function extra(len) {
      for (; len >= 255; len -= 255) dst[p++] = 255;
      dst[p++] = len;
    }
    function emit(end, length) {
      const bytes = end - start;
      dst[p++] = Math.min(bytes, 15) << 4 | Math.min(length, 15);
      if (bytes >= 15) extra(bytes - 15);
      for (let i = start; i < end; i++) dst[p++] = src[i];
    }
    for (let i = 0; i + 4 <= n;) {
      const w = word(src, i), k = Math.imul(w, 0x9e3779b1) >>> shift;
      const prev = hash[k];
      hash[k] = i;
      if (prev < 0 || i - prev > 65535 || word(src, prev) !== w) { i++; continue; }
      let end = i + 4;
      while (end < n && src[end] === src[prev + end - i]) end++;
      const length = end - i - 4;
      emit(i, length);
      dst[p++] = i - prev;
      dst[p++] = (i - prev) >> 8;
      if (length >= 15) extra(length - 15);
      if (p > n * .85) return null;
      i = start = end;
    }
    emit(n, 0);
    return p <= n * .85 ? dst.slice(0, p) : null;
  };
}

export function unpackVertices(src, view, index, width = 0) {
  const dst = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  let p = 0, i = 0;
  function length(n) {
    if (n === 15) {
      let v;
      do { v = src[p++]; n += v; } while (v === 255);
    }
    return n;
  }
  while (p < src.length) {
    const token = src[p++];
    const end = i + length(token >> 4);
    while (i < end) dst[i++] = src[p++];
    if (p === src.length) break;
    const back = src[p++] | src[p++] << 8;
    const stop = i + 4 + length(token & 15);
    // A match can continue over bytes it has just written.
    while (i < stop) { dst[i] = dst[i - back]; i++; }
  }
  if (index) for (let j = 1; j < view.length; j++) view[j] += view[j - 1];
  if (width && !index) restorePlanes(view, width, dst);
}

// A streamed ground tile the browser couldn't store. Keep the packed
// source for repeat visits. A cut already in progress can still be using
// the original arrays, so never change an attribute in place.
export function packGroundTile({ count, attrs }, pack) {
  return { count, packed: true, attrs: attrs.map(a => {
    const src = a.array;
    const bytes = src.byteLength >= 1024 && pack(src, false);
    return bytes ? { ...a, array: bytes, Type: src.constructor } : a;
  }) };
}

export function readGroundTile({ count, attrs }) {
  return { count, attrs: attrs.map(a => {
    if (!a.Type) return a;
    // Only plain attribute data may go to the cutting worker.
    const { Type, array, ...attr } = a;
    attr.array = new Type(count * a.itemSize);
    unpackVertices(array, attr.array, false);
    return attr;
  }) };
}
