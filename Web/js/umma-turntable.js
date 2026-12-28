// Orthographic close-up of a thrown form. Rotation about the vertical
// axis only changes longitude. Build the profile and studio lighting
// once, then roll the slip pattern underneath them on input. This costs
// no animation frames at rest and needs no second GPU context.
const size = 2048,
  mask = size - 1;
const clamp = (x) => Math.max(0, Math.min(1, x));

function profileAt(curve, t) {
  const i = Math.max(
    1,
    curve.findIndex(([h]) => t <= h)
  );
  const [a, r] = curve[i - 1],
    [b, R] = curve[i];
  const [prev, p] = curve[Math.max(0, i - 2)],
    [next, n] = curve[Math.min(curve.length - 1, i + 1)];
  const u = (t - a) / (b - a);
  // Stop at local extrema so soft shoulders don't round off the lip.
  const lo = (r - p) * (R - r) > 0 ? ((R - p) * (b - a)) / (b - prev) : 0;
  const hi = (n - R) * (R - r) > 0 ? ((n - r) * (b - a)) / (next - a) : 0;
  return r + (R - r) * u * u * (3 - 2 * u) + u * (1 - u) * (lo * (1 - u) - hi * u);
}

export function turntable(piece, canvas) {
  const tex = document.createElement('canvas');
  tex.width = size;
  tex.height = 964;
  const paint = tex.getContext('2d', { willReadFrequently: true });
  paint.scale(size / 760, tex.height / 360);
  piece.paint(paint);
  // Very fine specks and shallow throwing marks. Keep these on the
  // slip so they rotate with the brushwork, independent of highlights.
  let seed = 27;
  const grain = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 1800; i++) {
    paint.fillStyle = i % 3 ? '#48261259' : '#fffee72f';
    const r = grain() ** 4 * 0.64 + 0.14;
    paint.fillRect(grain() * 760, grain() * 360, r * 1.2, r);
  }
  const pigment = paint.getImageData(0, 0, size, tex.height).data;
  const h = (canvas.height = Math.min(1024, Math.max(640, Math.ceil(window.innerHeight * window.devicePixelRatio))));
  const w = (canvas.width = Math.ceil((h * piece.w) / piece.h));
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(w, h),
    dst = pixels.data;
  const ink = new Uint32Array(w * h);
  const light = new Uint8Array(w * h),
    gloss = new Uint8Array(w * h);
  const radius = (y) => (profileAt(piece.profile, clamp(1 - y / h) * 100) * w) / 200;
  for (let y = 0; y < h; y++) {
    const r = radius(y + 0.5);
    const v = Math.min(tex.height - 1, Math.floor(((y + 0.5) * tex.height) / h));
    const slope = (radius(y + 1) - radius(y)) / 2;
    const trace = grain() * 4 + Math.sin(y * 0.43) * 1.1;
    const horizontal = 1 / Math.sqrt(1 + slope * slope),
      ny = slope * horizontal;
    const start = Math.max(0, Math.floor(w / 2 - r));
    for (let x = start; x < w - start; x++) {
      const i = y * w + x;
      const u = Math.max(-1, Math.min(1, (x + 0.5 - w / 2) / r));
      const nx = u * horizontal,
        nz = Math.sqrt(1 - u * u) * horizontal;
      ink[i] = v * size + Math.round(size * (0.5 + Math.asin(u) / (2 * Math.PI)));
      const soft = clamp(0.57 * ny - 0.51 * nx + 0.64 * nz);
      const edge = 0.18 * nx + 0.7 * ny + 0.34 * nz;
      const box = clamp(1 - Math.abs(nx + 0.38) * 7) * clamp(1 - Math.abs(ny - 0.19) * 1.98);
      light[i] = Math.min(255, Math.round(112 + trace + 101 * soft + 45 * clamp(edge) + 23 * clamp(nx)));
      gloss[i] = Math.round(46 * box + 29 * clamp(1 - 14 * Math.abs(nx - 0.75)) * clamp(3 * ny + 0.56) + 21 * (1 - nz) ** 5);
      dst[4 * i + 3] = 255 * clamp(r + 0.5 - Math.abs(x + 0.5 - w / 2));
    }
  }
  let turns = 0,
    frame;
  function draw() {
    frame = null;
    const shift = Math.round(turns * size);
    for (let i = 0; i < ink.length; i++) {
      if (!dst[4 * i + 3]) continue;
      const uv = ink[i];
      const texel = 4 * ((uv & ~mask) | ((uv - shift) & mask));
      const k = light[i] / 255,
        s = gloss[i];
      for (let c = 0; c < 3; c++) dst[4 * i + c] = pigment[texel + c] * k + s;
    }
    ctx.putImageData(pixels, 0, 0);
  }
  draw();
  return {
    turn(delta) {
      turns = (turns + delta) % 1;
      frame ??= requestAnimationFrame(draw);
    },
    dispose() {
      if (frame != null) cancelAnimationFrame(frame);
    }
  };
}
