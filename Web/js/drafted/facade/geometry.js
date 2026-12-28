// The small amount of geometry a .facade needs: flat polygons, roofs as planes over a plan, and a mesh to collect
// triangles in. Plan coordinates are (x, z): x right along the front, z back from the street; heights are y.

export const lerp = (a, b, t) => a + (b - a) * t;
const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
/** Corners in one consistent order (front edge left to right), without repeats. */
export function tidy(p) { const q = p.filter((a, i) => { const b = p[(i + 1) % p.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-4; }); return area(q) < 0 ? q.reverse() : q; }
/** The part of polygon `p` where a*x + b*z + c >= 0. */
export function clip(p, a, b, c) {
  const f = (q) => a * q[0] + b * q[1] + c, out = [];
  p.forEach((q, i) => { const r = p[(i + 1) % p.length], u = f(q), v = f(r); if (u >= -1e-9) out.push(q); if ((u > 1e-9 && v < -1e-9) || (u < -1e-9 && v > 1e-9)) { const t = u / (u - v); out.push([lerp(q[0], r[0], t), lerp(q[1], r[1], t)]); } });
  return out.length > 2 && Math.abs(area(out)) > 1e-5 ? out : [];
}
/** A polygon grown by `o` all round, its corners kept sharp. */
export function grow(p, o) {
  return p.map((b, i) => {
    const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length], n = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(v[1] - u[1]) / l, -(v[0] - u[0]) / l]; };
    const m = n(a, b), k = n(b, c), d = 1 + m[0] * k[0] + m[1] * k[1]; return d < 0.2 ? [b[0] + m[0] * o, b[1] + m[1] * o] : [b[0] + (m[0] + k[0]) * o / d, b[1] + (m[1] + k[1]) * o / d];
  });
}
/** Whether a point lies in a polygon. */
export function inside(p, x, z) { let odd = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [c, d] = p[j]; if (b > z !== d > z && x < (c - a) * (z - b) / (d - b) + a) odd = !odd; } return odd; }
/** A roof's outline: its plan grown by `o`, except where `hidden(x, z, n)` says that an edge runs inside something else. Each corner carries whether the edge after it is seen. */
export function eaves(p, o, hidden) {
  const E = p.map((a, i) => {
    const b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [u[1], -u[0]], at = (s) => [a[0] + u[0] * s, a[1] + u[1] * s], off = (s) => hidden(...at(s), n), m = Math.max(2, Math.ceil(L / 0.25)), cuts = []; let was = off(0.01);
    const first = was; for (let k = 1; k <= m; k++) { let hi = k === m ? L - 0.01 : L * k / m, lo = L * (k - 1) / m; const now = off(hi); if (now === was) continue; const end = now; for (let q = 0; q < 12; q++) { const c = (lo + hi) / 2; if (off(c) === end) hi = c; else lo = c; } cuts.push(hi); was = now; }
    const parts = [0, ...cuts, L].map((s, k, l) => (k ? { from: l[k - 1], to: s, seen: (k % 2 === 1) !== first } : null)).slice(1); return { a, n, at, L, parts: parts.map((q) => (q.seen && q.to - q.from < 0.12 && parts.length > 1 ? { ...q, seen: false } : q)) };
  });
  const out = []; E.forEach((e, i) => {
    const prev = E[(i + E.length - 1) % E.length], s0 = prev.parts.at(-1).seen, s1 = e.parts[0].seen, d = 1 + prev.n[0] * e.n[0] + prev.n[1] * e.n[1], put = (q, n, seen) => out.push(Object.assign([q[0] + n[0] * o, q[1] + n[1] * o], { seen }));
    if (s0 && s1 && d >= 0.2) put(e.a, [(prev.n[0] + e.n[0]) / d, (prev.n[1] + e.n[1]) / d], true); else { if (s0) put(e.a, prev.n, s1); if (!s0 || s1) put(e.a, s1 ? e.n : [0, 0], s1); if (s0 && !s1) put(e.a, [0, 0], false); }
    for (let k = 1; k < e.parts.length; k++) { const q = e.at(e.parts[k].from), [m, l] = [e.parts[k - 1].seen, e.parts[k].seen]; if (m === l) continue; put(q, m ? e.n : [0, 0], true); put(q, l ? e.n : [0, 0], l); }
  });
  return out;
}
/** Triangles (as corner numbers) of a simple polygon given in any flat 2D coordinates. */
export function triangles(p) {
  const id = p.map((_, i) => i), out = [], cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (area(p) < 0) id.reverse();
  for (let guard = 0; id.length > 3 && guard < 500; guard++) {
    let cut = false;
    for (let i = 0; i < id.length && !cut; i++) {
      const ia = id[(i + id.length - 1) % id.length], ib = id[i], ic = id[(i + 1) % id.length], [a, b, c] = [p[ia], p[ib], p[ic]], k = cr(a, b, c);
      if (Math.abs(k) < 1e-9) { id.splice(i, 1); cut = true; break; } // a corner on a straight line
      if (k < 0 || id.some((j) => j !== ia && j !== ib && j !== ic && cr(a, b, p[j]) >= -1e-9 && cr(b, c, p[j]) >= -1e-9 && cr(c, a, p[j]) >= -1e-9)) continue;
      out.push([ia, ib, ic]); id.splice(i, 1); cut = true;
    }
    if (!cut) break;
  }
  if (id.length === 3 && Math.abs(cr(p[id[0]], p[id[1]], p[id[2]])) > 1e-9) out.push([...id]);
  return out;
}

/** The corners of a `profile=`, as [metres from its start, height], with the points of its sagging parts filled in. `read` turns a measurement into metres or { pct }. */
export function profilePoints(text, read, W) {
  const pts = [];
  for (const part of text.replace(/~/g, ',~').split(',').filter(Boolean)) {
    const sag = part[0] === '~', [p, h] = part.replace('~', '').split(':'), t = read(p), pos = t && t.pct !== undefined ? t.pct * W : t, y = read(h ?? ''); if (!Number.isFinite(pos) || !Number.isFinite(y)) throw new Error(`cannot read the profile at ${part}`);
    const last = pts.at(-1);
    if (sag && last) { const fall = y < last[1], c = fall ? [last[0] + (pos - last[0]) * 0.42, last[1] + (y - last[1]) * 0.72] : [last[0] + (pos - last[0]) * 0.58, last[1] + (y - last[1]) * 0.28]; for (let i = 1; i < 6; i++) { const q = i / 6, k = (m) => (1 - q) ** 2 * last[m] + 2 * q * (1 - q) * c[m] + q * q * [pos, y][m]; pts.push(Object.assign([k(0), k(1)], { between: true })); } }
    pts.push([pos, y]);
  }
  if (pts.length < 2) throw new Error('a profile needs two points or more'); return pts;
}

/** A roof is a height over any point of the plan, and the flat pieces it is made of. `cross` 'x': the section runs left to right (the ridge runs back). */
export function profileRoof(points, cross) {
  const pts = [...points].sort((a, b) => a[0] - b[0]).filter((p, i, a) => !i || p[0] - a[i - 1][0] > 1e-4), k = cross === 'x' ? 0 : 1, n = pts.length;
  const seg = (t) => { let i = 0; while (i < n - 2 && t > pts[i + 1][0]) i++; return i; }, slope = (i) => (pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]);
  const along = (t) => { const i = seg(t); return pts[i][1] + slope(i) * (t - pts[i][0]); };
  return {
    height: (x, z) => along(k ? z : x), top: Math.max(...pts.map((p) => p[1])),
    pieces: (poly) => pts.slice(0, -1).map((_, i) => { let q = poly; if (i) q = clip(q, k ? 0 : 1, k ? 1 : 0, -pts[i][0]); if (i < n - 2 && q.length) q = clip(q, k ? 0 : -1, k ? -1 : 0, pts[i + 1][0]); return { poly: q, height: (x, z) => pts[i][1] + slope(i) * ((k ? z : x) - pts[i][0]) }; }).filter((q) => q.poly.length),
    breaks: (a, b) => pts.slice(1, -1).map((p) => (p[0] - a[k]) / (b[k] - a[k])).filter((t) => t > 1e-4 && t < 1 - 1e-4)
  };
}
/** A roof that is the lowest of several sloping planes [a, b, c], each y = a*x + b*z + c. */
export function planeRoof(P, top) {
  const at = (p, x, z) => p[0] * x + p[1] * z + p[2];
  return {
    height: (x, z) => Math.min(...P.map((p) => at(p, x, z))), top,
    pieces: (poly) => P.map((p) => { let q = poly; for (const o of P) if (o !== p && q.length) q = clip(q, o[0] - p[0], o[1] - p[1], o[2] - p[2]); return { poly: q, height: (x, z) => at(p, x, z) }; }).filter((q) => q.poly.length),
    breaks: (a, b) => P.flatMap((p, i) => P.slice(i + 1).map((o) => { const f = (q) => at(p, q[0], q[1]) - at(o, q[0], q[1]), u = f(a), v = f(b); return u / (u - v); })).filter((t) => t > 1e-4 && t < 1 - 1e-4)
  };
}
/** Slopes on every side of a rectangle, meeting at the lowest of them. */
export function hipRoof([x0, z0, x1, z1], eave, peak) {
  const s = (peak - eave) / (Math.min(x1 - x0, z1 - z0) / 2); return planeRoof([[s, 0, eave - s * x0], [-s, 0, eave + s * x1], [0, s, eave - s * z0], [0, -s, eave + s * z1]], peak);
}
/**
 * The same over any other outline without inward corners, a bay's or a turret's: every side slopes up alike, except one
 * that stands against a wall, whose outward direction is `against`; the roof climbs to that. Null for a plain rectangle.
 */
export function hipOver(poly, eave, peak, against = null) {
  const n = poly.length, E = poly.map((a, i) => { const b = poly[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(a[1] - b[1]) / L, (b[0] - a[0]) / L]; return [...u, -u[0] * a[0] - u[1] * a[1], against && u[0] * against[0] + u[1] * against[1] > 0.99 ? 0 : 1]; });
  const turns = E.every((e, i) => { const f = E[(i + 1) % n]; return e[0] * f[1] - e[1] * f[0] > -1e-6; }); if (!turns || (!against && n === 4 && E.every((e) => Math.abs(e[0] * e[1]) < 1e-6))) return null;
  let far = 0; // how far in the innermost place lies from the sides that slope: where three of them are equally near
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    const [p, q, r] = [E[i], E[j], E[k]], det = (a, b, c) => p[a] * (q[b] * r[c] - q[c] * r[b]) - p[b] * (q[a] * r[c] - q[c] * r[a]) + p[c] * (q[a] * r[b] - q[b] * r[a]), D = det(0, 1, 3); if (Math.abs(D) < 1e-9) continue;
    const x = -det(2, 1, 3) / D, z = -det(0, 2, 3) / D, d = det(0, 1, 2) / D; if (d > far && E.every((e) => e[0] * x + e[1] * z + e[2] - e[3] * d > -1e-6)) far = d;
  }
  const s = (peak - eave) / far; return far > 1e-3 ? planeRoof(E.filter((e) => e[3]).map((e) => [s * e[0], s * e[1], eave + s * e[2]]), peak) : null;
}
/** A gable whose points are cut back to a small slope, `cut` metres down from the ridge. */
export function clippedGable([x0, z0, x1, z1], cross, eave, peak, cut) {
  const [a0, a1, b0, b1] = cross === 'x' ? [x0, x1, z0, z1] : [z0, z1, x0, x1], s = (peak - eave) / ((a1 - a0) / 2), e = Math.max(eave, peak - cut), put = (k, c) => (cross === 'x' ? [k, 0, c] : [0, k, c]), end = (k, c) => (cross === 'x' ? [0, k, c] : [k, 0, c]);
  return planeRoof([put(s, eave - s * a0), put(-s, eave + s * a1), end(s, e - s * b0), end(-s, e + s * b1)], peak);
}
export const flatRoof = (h) => ({ height: () => h, top: h, pieces: (poly) => [{ poly, height: () => h }], breaks: () => [] });

/** Collects triangles by surface: one surface is one kind of material in one color, so a building is about ten draws. */
export class Mesh {
  constructor() { this.surfaces = new Map(); this.triangles = 0; }
  /** A flat polygon by its corners in space, with the metres across it as texture coordinates, facing `out`. */
  face(surface, corners, uv, out) {
    const key = [surface.kind, surface.color, surface.joint, surface.mix].join(); let s = this.surfaces.get(key); if (!s) this.surfaces.set(key, s = { ...surface, position: [], normal: [], uv: [] });
    for (const t of triangles(uv)) {
      let [a, b, c] = t; const A = corners[a], B = corners[b], C = corners[c], u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n); if (l < 1e-9) continue; n = n.map((q) => q / l);
      if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) { [b, c] = [c, b]; n = n.map((q) => -q); }
      for (const i of [a, b, c]) { s.position.push(...corners[i]); s.normal.push(...n); s.uv.push(...uv[i]); }
      this.triangles++;
    }
  }
}
