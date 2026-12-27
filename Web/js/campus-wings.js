// Draw the closed wings in the city's brick, limestone and night
// window batches. Leave real clear panes beside a playable space.
const ashlar = [0.78, 0.738, 0.66],
  slate = [0.255, 0.27, 0.285];
const trim = [0.237, 0.218, 0.196],
  panes = [0.286, 0.386, 0.44];
export function campusWings({ B, solid }) {
  // Endpoints are axis aligned. A return can be split at the same
  // coordinates as its doorway or its neighbouring building.
  function span(x, z, X, Z) {
    const dx = X - x,
      dz = Z - z,
      l = Math.abs(dx + dz);
    const tx = dx / l,
      tz = dz / l;
    const at = (u, y, v) => [x + tx * u + tz * v, y, z + tz * u - tx * v];
    function beam(u, U, y, Y, v, V, c, mat) {
      const a = at(u, y, v),
        b = at(U, Y, V);
      B.box(a[0], b[0], y, Y, a[2], b[2], c, mat);
    }
    function face(u, U, y, Y, d, c, mat = B.stone) {
      B.quad(mat, at(U, y, d), at(u, y, d), at(u, Y, d), at(U, Y, d), c);
    }
    return { at, beam, face, l };
  }
  // Clockwise around the footprint, positive offsets face out.
  function windows(x, z, X, Z, start, end, height, pitch, width, deep = false) {
    const { l, face, beam } = span(x, z, X, Z);
    const n = Math.floor(l / pitch);
    for (let y = start; y + height < end; y += height) {
      const lo = y + height * 0.206,
        hi = y + height * 0.831;
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) * l) / n;
        face(u - width / 2 - 0.09, u + width / 2 + 0.09, lo - 0.09, hi + 0.09, 0.043, trim);
        face(u - width / 2, u + width / 2, lo, hi, 0.068, panes, B.glass);
        if (deep) {
          face(u - 0.05, u + 0.05, lo, hi, 0.09, trim);
          face(u - width / 2, u + width / 2, hi - 0.84, hi - 0.77, 0.104, trim);
          beam(u - width / 2 - 0.2, u + width / 2 + 0.2, lo - 0.16, lo - 0.027, -0.02, 0.206, ashlar);
        }
      }
    }
  }
  function wing(x, z, X, Z, y, Y, col) {
    solid(x, z, X, Z, y, Y);
    B.box(x, X, y, Y - 0.3, z, Z, col, B.brick);
    B.box(x - 0.09, X + 0.09, Y - 0.53, Y, z - 0.09, Z + 0.09, ashlar);
    B.box(x + 0.24, X - 0.24, Y - 0.01, Y + 0.045, z + 0.24, Z - 0.24, slate);
  }
  function glass(x, z, X, Z, y, Y, pitch, col = trim, rows = []) {
    const { beam, face, l } = span(x, z, X, Z);
    const n = Math.max(1, Math.round(l / pitch));
    face(0, l, y, Y, 0, panes, B.see);
    for (const h of [y, ...rows, Y]) beam(0, l, h - 0.047, h + 0.047, -0.078, 0.078, col);
    for (let i = 0; i <= n; i++) {
      const u = (l * i) / n;
      beam(u - 0.053, u + 0.053, y, Y, -0.085, 0.085, col);
    }
  }
  return { span, windows, wing, glass };
}
