// Turns a .facade description into triangles: a list of surfaces, each one material in one color, with positions,
// normals and texture coordinates in metres. No dependencies, so any engine (or facade/glb.js) can draw the result.
// The result is centred on the building, y up, with the street toward +z. For a game there is also what is solid: the
// parts with their roofs, the openings, and the floors and steps one can stand on, all in the file's own plan.

import { parse, measure } from './parse.js';
import { Mesh, clip, clippedGable, eaves, flatRoof, hipOver, hipRoof, inside, profilePoints, profileRoof, tidy } from './geometry.js';

const KINDS = Object.fromEntries(Object.entries({ // what people call a material, by the picture it is drawn with
  siding: 'siding lap lap_siding clapboard clapboards weatherboard weatherboards vinyl vinyl_siding aluminum_siding fiber_cement hardie boards',
  vertical: 'vertical vertical_siding board_and_batten board_batten batten battens', brick: 'brick bricks brickwork masonry', stone: 'stone stonework ashlar limestone sandstone granite flagstone', cobble: 'cobble cobbles cobblestone cobblestones fieldstone fieldstones rubble river_rock rock',
  block: 'block blocks cinderblock cinder_block concrete_block cmu', stucco: 'stucco plaster render eifs roughcast pebbledash adobe', shingle: 'shingle shingles shake shakes cedar wood_shingle wood_shingles',
  roof: 'roof roofing asphalt asphalt_shingle asphalt_shingles composition slate', tile: 'tile tiles clay_tile terracotta', seam: 'seam standing_seam metal_roof metal_roofing corrugated', metal: 'metal steel aluminum aluminium copper iron tin zinc',
  louver: 'louver louvers', lattice: 'lattice latticework trellis', glass: 'glass', plain: 'plain paint painted wood timber board concrete cement trim'
}).flatMap(([kind, words]) => words.split(' ').map((w) => [w, kind]))), kindOf = (w) => KINDS[String(w).toLowerCase().replace(/[\s-]+/g, '_')], ROOFS = new Set(['roof', 'tile', 'seam', 'shingle', 'metal']);
const STOREY = 2.75, PLINTH = 0.45; // a storey, and the ground floor's height above the ground, where a file only counts floors
const LAMP = /^([\w-]+ )?(lamp|lantern|sconce)( left| right)?$/i, HEX = /^#[0-9a-f]{6}$/i, SIDES = { front: [0, -1], back: [0, 1], left: [-1, 0], right: [1, 0] };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];

/**
 * @param {string} text   a .facade description
 * @param {{yard?: boolean, detail?: 'full'|'low'|'far', ground?: (x:number, z:number) => number, lamps?: boolean}} [o]  yard false: the building alone;
 *   low: no glazing bars or balusters; far: flat windows and no trim, for a building seen from down the street; ground: how high the ground
 *   lies at a place in the plan, in metres from the building's own zero (its highest corner, so mostly 0 or less): walls, porches and
 *   steps then reach down to it, a door left hanging gets steps, and one the ground has risen over is lifted to it. Without it the ground is flat;
 *   lamps false: the lamps on its walls are left out, for a place that hangs its own where `lamps` says
 * @returns {{surfaces: {kind:string, color:string, position:number[], normal:number[], uv:number[]}[], triangles:number,
 *   size:{width:number, depth:number, height:number}, center:{x:number, z:number}, counts:object, problems:{line:number, text:string, why:string}[],
 *   parts:object[], openings:object[], lamps:object[], floors:object[], flights:object[], plants:object[], number:string|null}}
 *   center: the plan's place of the middle, which is the origin of the surfaces. In the plan's own metres: parts: { name, kind, open, base,
 *   eave, top, plan:[x,z][], type, axis, planes:[x,y,z][][], height(x,z) }, planes being the pieces of its roof with their overhang; openings:
 *   { kind, x, z, y, w, h, n:[x,z], ... }, x and z the middle of its foot on the wall and n the way it looks; lamps:
 *   { x, z, y, w, h, out, n, color }, the boxes on a wall that are named a lamp, lantern or sconce; floors: { x, z, w, d, base, top };
 *   flights: { x, z, n, width, top, steps, riser, tread, base }, x and z the middle of the edge they start down from; plants: the yard,
 *   a tree as { x, z, h, trunk_h, canopy, shape, leaves, color }, a fence as { from, to, h, style, color }, the rest { kind, x, z, w, d, h, color }
 */
export function compile(text, { yard = true, detail = 'full', ground = null, lamps = true } = {}) {
  const { units, items, problems } = parse(text), mesh = new Mesh(), named = new Map(), walls = [], blocks = new Map(), solids = [], counts = {}, edges = [];
  const openings = [], doors = [], lit = [], floors = [], flights = [], plants = [], sunk = (...pts) => (ground ? Math.min(0, ...pts.map(([x, z]) => ground(x, z))) - 0.15 : 0), beneath = (x, z, w, d) => sunk([x, z], [x + w, z], [x, z + d], [x + w, z + d], [x + w / 2, z + d / 2]); // how far down a thing standing here has to reach
  const fail = (why) => { throw new Error(why); }, tell = (it, why) => problems.push({ line: it.line, text: it.text, why });
  const guard = (it, f) => { try { f(it); counts[it.kind] = (counts[it.kind] || 0) + 1; } catch (e) { tell(it, e.message); } };

  // ---- settings
  const len = (it, key, def, of = null) => { const t = it.set[key]; if (t === undefined) return def === undefined ? fail(`needs ${key}=`) : def; const v = measure(t, units); if (v && v.pct !== undefined) return of === null ? fail(`${key} cannot be a percentage here`) : v.pct * of; return Number.isFinite(v) ? v : fail(`cannot read ${key}=${t}`); };
  const list = (it, key) => (it.set[key] === undefined ? null : it.set[key].split(',').filter(Boolean).map((t) => { const v = measure(t, units); return Number.isFinite(v) ? v : fail(`cannot read ${key}=${it.set[key]}`); }));
  const pair = (it, key, def) => { const v = it.set[key] === undefined ? def : it.set[key].replace(/×/g, 'x').split(/[x,]/).map((t) => measure(t, units)); return !v ? fail(`needs ${key}=`) : v.length === 1 && Number.isFinite(v[0]) ? [v[0], v[0]] : v.length === 2 && v.every(Number.isFinite) ? v : fail(`cannot read ${key}=${it.set[key]}`); };
  const count = (it, key, def) => { const v = parseInt(it.set[key], 10); return Number.isFinite(v) ? Math.max(0, Math.min(24, v)) : def; };
  const range = (it, key) => { const t = it.set[key]; if (t === undefined) return null; const v = t.split('..').map((q) => measure(q, units)); return v.length === 2 && v.every(Number.isFinite) && v[1] > v[0] ? v : fail(`${key} is low..high here`); };
  const surface = (v, kind, def) => { // a named material, kind:#hex, or #hex
    if (v === undefined || v === null) return def; if (named.has(v)) { const n = named.get(v); return kind === 'plain' ? { kind, color: n.color } : { ...n, kind: n.kind || kind }; }
    const m = /^(?:([a-z_]+):)?(#[0-9a-f]{6})$/i.exec(v); if (!m) fail(`no material called ${v}`); return { kind: (m[1] && kindOf(m[1])) || kind, color: m[2].toLowerCase() };
  };
  const solid = (it, key, def) => { const n = named.get(it.set[key]); return n ? { ...n, kind: n.kind || 'plain' } : surface(it.set[key], 'plain', def); }; // keeps a named material's own kind: brick piers stay brick
  const paint = (it, key, def) => surface(it.set[key], 'plain', { kind: 'plain', color: def });
  let trim = { kind: 'plain', color: '#f4f3ef' }, plinth = PLINTH;
  const eaveOf = (it) => { if (it.set.height !== undefined) return len(it, 'height'); const n = parseFloat(it.set.storeys ?? it.set.stories), b = len(it, 'base', 0); if (!Number.isFinite(n)) fail('needs height= or storeys='); return b + (b > 0 ? 0 : plinth) + Math.floor(n) * STOREY + (n % 1 ? 1.1 : 0); }; // half a storey: a knee wall under the roof

  // ---- drawing. Everything is given in plan coordinates and turned to the output's at the end.
  const face = (s, pts, uv, out) => mesh.face(s, pts.map(([x, y, z]) => [x, y, -z]), uv, [out[0], out[1], -out[2]]);
  function box(s, x, z, w, d, y, h, bottom = false) {
    const X = x + w, Z = z + d, Y = y + h;
    face(s, [[x, y, z], [X, y, z], [X, Y, z], [x, Y, z]], [[x, y], [X, y], [X, Y], [x, Y]], [0, 0, -1]); face(s, [[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], [[x, y], [X, y], [X, Y], [x, Y]], [0, 0, 1]);
    face(s, [[x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z]], [[z, y], [Z, y], [Z, Y], [z, Y]], [-1, 0, 0]); face(s, [[X, y, z], [X, y, Z], [X, Y, Z], [X, Y, z]], [[z, y], [Z, y], [Z, Y], [z, Y]], [1, 0, 0]);
    face(s, [[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], [[x, z], [X, z], [X, Z], [x, Z]], [0, 1, 0]); if (bottom) face(s, [[x, y, z], [X, y, z], [X, y, Z], [x, y, Z]], [[x, z], [X, z], [X, Z], [x, Z]], [0, -1, 0]);
  }
  function rod(s, a, b, r0, r1, n = 5, turn = 0) { // a tapering round bar between two points
    const d = b.map((v, i) => v - a[i]), L = Math.hypot(...d) || 1, u = d.map((v) => v / L), p = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], c = (m, q) => [m[1] * q[2] - m[2] * q[1], m[2] * q[0] - m[0] * q[2], m[0] * q[1] - m[1] * q[0]], e = c(u, p), el = Math.hypot(...e), e1 = e.map((v) => v / el), e2 = c(u, e1);
    const at = (o, r, i) => { const t = turn + i * 2 * Math.PI / n; return o.map((v, k) => v + r * (Math.cos(t) * e1[k] + Math.sin(t) * e2[k])); };
    for (let i = 0; i < n; i++) { const m = at([0, 0, 0], 1, i + 0.5); face(s, [at(a, r0, i), at(a, r0, i + 1), at(b, r1, i + 1), at(b, r1, i)], [[0, 0], [r0 + 0.01, 0], [r0 + 0.01, L], [0, L]], m); }
  }
  function ball(s, c, r, rows = 4, n = 8) {
    const at = (i, j) => { const a = Math.PI * i / rows - Math.PI / 2, b = 2 * Math.PI * j / n; return [c[0] + r[0] * Math.cos(a) * Math.cos(b), c[1] + r[1] * Math.sin(a), c[2] + r[2] * Math.cos(a) * Math.sin(b)]; };
    const tri = (...p) => { const m = [0, 1, 2].map((k) => (p[0][k] + p[1][k] + p[2][k]) / 3 - c[k]); face(s, p, [[0, 0], [1, 0], [0, 1]], m); };
    for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) { if (i > 0) tri(at(i, j), at(i, j + 1), at(i + 1, j)); if (i < rows - 1) tri(at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)); }
  }

  // ---- roofs
  function roofOf(it, block, [x0, z0, x1, z1]) { // the `roof` line under a block, porch or dormer: its height over the plan, its overhang and its color
    const r = it.children.find((c) => c.kind === 'roof'), H = block.height, skin = r ? surface(r.set.color ?? r.set.material, 'roof', null) : null, color = skin && ROOFS.has(skin.kind) ? skin : { kind: 'roof', color: (skin || roofColor).color };
    if (!r) return { ...flatRoof(H), over: 0.05, color, flat: true, eave: H };
    if (skin) roofColor = skin; const edge = r.set.edge ? paint(r, 'edge') : null;
    const type = (r.flags.find((f) => /^(gable|hip|shed|flat|gambrel|profile)$/i.test(f)) || (r.set.profile ? 'profile' : 'flat')).toLowerCase();
    const run = r.set.ridge || r.set.run || (type === 'shed' ? (/left|right/.test(r.set.low || 'front') ? 'back' : 'across') : z1 - z0 > x1 - x0 ? 'back' : 'across'), cross = /^(back|z)/.test(run) ? 'x' : 'z', a = cross === 'x' ? x0 : z0, W = cross === 'x' ? x1 - x0 : z1 - z0, over = len(r, 'overhang', 0.3);
    const [ea, eb] = list(r, 'eaves') || [H, H];
    const rise = (span, def) => { const t = r.set.pitch, m = /^([\d.]+)[/:]12$/.exec(t || ''), d = /^([\d.]+)(?:deg|°)?$/.exec(t || ''); return span * (m ? m[1] / 12 : d ? Math.tan(Math.min(75, d[1]) * Math.PI / 180) : def); }, top = (span, def) => (r.set.peak === undefined ? Math.max(ea, eb) + rise(span, def) : len(r, 'peak'));
    let form;
    if (r.set.profile) form = profileRoof(profilePoints(r.set.profile, (t) => measure(t, units), W).map(([p, y]) => [a + p, y]), cross);
    else if (type === 'gable') { const at = r.set.peak_at === undefined ? 0.5 : len(r, 'peak_at', 0.5 * W, W) / W; const pk = Math.max(top(W / 2, 0.67), Math.max(ea, eb) + 0.05), cut = len(r, 'clip', 0); form = cut > 0 ? clippedGable([x0, z0, x1, z1], cross, H, pk, cut) : profileRoof([[a, ea], [a + W * Math.min(0.95, Math.max(0.05, at)), pk], [a + W, eb]], cross); }
    else if (type === 'gambrel') { const pk = top(W / 2, 1), k = len(r, 'knee', H + (pk - H) * 0.65); form = profileRoof([[a, ea], [a + W * 0.18, k], [a + W / 2, pk], [a + W * 0.82, k], [a + W, eb]], cross); }
    else if (type === 'hip') { const pk = Math.max(top(Math.min(x1 - x0, z1 - z0) / 2, 0.5), H + 0.05); form = (block.poly && hipOver(block.poly, H, pk, block.against)) || hipRoof([x0, z0, x1, z1], H, pk); }
    else if (type === 'shed') { const hi = top(W, 0.22), low = r.set.low || 'front'; form = profileRoof(/front|left/.test(low) ? [[a, H], [a + W, hi]] : [[a, hi], [a + W, H]], cross); }
    else return { ...flatRoof(H + len(r, 'parapet', 0)), over: r.set.overhang === undefined ? 0.06 : over, color, edge, flat: true, eave: H };
    return { ...form, over, color, edge, eave: Math.min(H, ea, eb), type, axis: type === 'hip' ? null : cross === 'x' ? 1 : 0 };
  }
  const covers = (Q, x, z, y) => (Q.base || 0) < y && inside(Q.poly, x, z) && Q.roof.height(x, z) > y; // whether a block's inside takes in this point
  function drawRoof(poly, roof, edge, own) { // its overhang stops where its edge runs into a higher block or a chimney
    const near = [...plans, ...stacks, ...leans].filter((Q) => Q.poly !== own), out = roof.over ? eaves(poly, roof.over, (x, z, n) => near.some((Q) => [0, 0.12, -0.12].some((o) => covers(Q, x + n[0] * o, z + n[1] * o, roof.height(x, z) - 0.05)))) : poly, thick = 0.16, planes = [];
    for (const { poly: p, height } of roof.pieces(out)) {
      const gx = height(1, 0) - height(0, 0), gz = height(0, 1) - height(0, 0), g = Math.hypot(gx, gz), s = Math.hypot(1, g), dir = g > 1e-6 ? [gx / g, gz / g] : [0, 1];
      const uv = p.map(([x, z]) => [x * dir[1] - z * dir[0], (x * dir[0] + z * dir[1]) * s]), n = [-gx, 1, -gz]; planes.push(p.map(([x, z]) => [x, height(x, z), z]));
      face(roof.color, p.map(([x, z]) => [x, height(x, z), z]), uv, n); if (detail !== 'far') face(edge, p.map(([x, z]) => [x, height(x, z) - thick, z]), uv, n.map((v) => -v));
    }
    out.forEach((a, i) => { // the boards along its edges
      if (a.seen === false) return;
      const b = out[(i + 1) % out.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], ts = [0, ...roof.breaks(a, b).sort((p, q) => p - q), 1];
      for (let k = 0; k < ts.length - 1; k++) { const [p, q] = [ts[k], ts[k + 1]].map((t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]), hp = roof.height(...p), hq = roof.height(...q); if (!roof.over) for (const v of [p, q]) { v[0] += n[0] * 0.012; v[1] += n[1] * 0.012; } // clear of the wall it lies against
        face(edge, [[p[0], hp - thick, p[1]], [q[0], hq - thick, q[1]], [q[0], hq, q[1]], [p[0], hp, p[1]]], [[ts[k] * L, 0], [ts[k + 1] * L, 0], [ts[k + 1] * L, 1], [ts[k] * L, 1]], [n[0], 0, n[1]]); }
    });
    return planes;
  }
  let roofColor = { kind: 'roof', color: '#55565a' };

  // ---- blocks: a plan shape, its walls up to its roof
  const boundsOf = (p) => [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))];
  function raise(it, own, { name, base, height, skins, gable = null, gables = {}, open = false, edge = trim, roof = null, poly = own, boards = null, kind = it.kind, against = null }) { // `own` is its plan; `poly` also takes in what runs on under a neighbour's roof
    const b = boundsOf(own), R = roof || roofOf(it, { height, poly: own, against }, b); const part = { name, kind, poly: own, bounds: b, roof: R, base, open, planes: [] }; solids.push(part);
    poly.forEach((a, i) => {
      const c = poly[(i + 1) % poly.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]), n = [(c[1] - a[1]) / L, -(c[0] - a[0]) / L], side = Object.keys(SIDES).reduce((m, k) => (dot(SIDES[k], n) > dot(SIDES[m], n) + 1e-6 ? k : m), 'front');
      const ts = [0, ...R.breaks(a, c).sort((p, q) => p - q), 1], tops = ts.map((t) => [t * L, R.height(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t)]), foot = open ? Math.min(height, ...tops.map((t) => t[1])) - 0.18 : base;
      const shape = [[0, foot], [L, foot], ...[...tops].reverse()].map(([s, y]) => [s, Math.max(y, foot)]), at = ([s, y], o = 0) => [a[0] + (c[0] - a[0]) * s / L + n[0] * o, y, a[1] + (c[1] - a[1]) * s / L + n[1] * o], skin = open ? (gable || edge) : skins[side] || skins.all, along = Math.abs(n[0]) < 0.01 ? 0 : Math.abs(n[1]) < 0.01 ? 1 : null, laid = (l) => (along === null ? l : l.map(([s, y]) => [a[along] + (c[along] - a[along]) * s / L, y])); // courses run on from one part to the next
      face(skin, shape.map((p) => at(p)), laid(shape), [n[0], 0, n[1]]);
      const peak = gables[side] || gable; if (peak && !open) { const up = clip(shape, 0, 1, -(R.eave)); if (up.length && Math.max(...tops.map((t) => t[1])) > R.eave + 0.2) face(peak, up.map((p) => at(p, 0.012)), laid(up), [n[0], 0, n[1]]); }
      const p = own[i], q = own[(i + 1) % own.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); (open ? edges : walls).push({ name, side, a: p, b: q, n, L: l, foot: open ? 0 : foot, top: (s) => R.height(p[0] + (q[0] - p[0]) * s / l, p[1] + (q[1] - p[1]) * s / l), boards });
    });
    part.planes = drawRoof(poly, R, R.edge || edge, own); return R;
  }
  function planOf(it) {
    if (it.set.outline) { const n = it.set.outline.split(/[,;]/).filter(Boolean).map((t) => measure(t, units)); if (n.length < 6 || n.length % 2 || !n.every(Number.isFinite)) fail('outline is x,z pairs, three or more'); const p = []; for (let i = 0; i < n.length; i += 2) p.push([n[i], n[i + 1]]); return tidy(p); }
    const [w, d] = pair(it, 'size'), [x, z] = pair(it, 'at', [0, 0]); if (!(w > 0.05 && d > 0.05)) fail('its size must be more than nothing'); return [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
  }
  const siding = { kind: 'siding', color: '#dddcd6' };
  // A roof that ends against a higher one carries on under it until it is hidden, the way it would be framed, and a hip
  // that stands against a wall slopes up to that wall. Gives the plan to draw and the rectangle its roof is shaped to.
  function reach(poly, R, others) {
    const b = boundsOf(poly), B = [...b], P = [...b]; if (poly.length !== 4 || R.flat) return null;
    const ends = [[0, -1], [1, -1], [0, 1], [1, 1]]; let moved = false; // [across x or z, toward less or more]
    for (const [k, s] of ends) {
      if (R.type !== 'hip' && k !== R.axis) continue; const e = s < 0 ? b[k] : b[k + 2], j = 1 - k, mid = (b[j] + b[j + 2]) / 2, at = (t) => (k ? [mid, e + s * t] : [e + s * t, mid]);
      for (const Q of others) {
        const q = Q.bounds; if (Q.poly === poly || b[j] < q[j] - 0.35 || b[j + 2] > q[j + 2] + 0.35 || e < q[k] - 0.2 || e > q[k + 2] + 0.2 || (s < 0 ? e - q[k] : q[k + 2] - e) < 0.3) continue;
        const h = (t) => Q.roof.height(...at(t)), i = s < 0 ? k : k + 2;
        if (h(0.25) >= R.top - 0.05) { if (R.type === 'hip') { B[i] = e + s * (b[k + 2] - b[k]); moved = true; } break; }
        if (R.type === 'hip' && Math.abs(b[k + 2] - b[k]) < Math.abs(b[j + 2] - b[j])) continue;
        const far = s < 0 ? e - q[k] : q[k + 2] - e; let t = 0.25; while (t < far && h(t) < R.top - 0.02) t += 0.05; if (t >= far) continue;
        P[i] = e + s * (t + 0.1); B[i] = P[i] + s * (R.type === 'hip' ? (b[j + 2] - b[j]) / 2 : 0); moved = true; break;
      }
    }
    return moved ? { poly: [[P[0], P[1]], [P[2], P[1]], [P[2], P[3]], [P[0], P[3]]], bounds: B } : null;
  }
  const plans = [], stacks = [], leans = []; // blocks, chimneys, and porches with a roof
  function plan(it) { const poly = planOf(it), height = eaveOf(it); plans.push({ it, poly, height, base: len(it, 'base', 0), bounds: boundsOf(poly), roof: roofOf(it, { height, poly }, boundsOf(poly)) }); }
  function block({ it, poly, height, roof }) {
    const skins = { all: surface(it.set.walls ?? it.set.material, 'siding', siding) }; for (const s of Object.keys(SIDES)) if (it.set[s]) skins[s] = surface(it.set[s], 'siding', skins.all);
    const r = reach(poly, roof, plans); raise(it, poly, { name: it.name || it.flags[0] || `line${it.line}`, base: len(it, 'base', 0), height, skins, gable: surface(it.set.gable, 'shingle', null), gables: Object.fromEntries(Object.keys(SIDES).map((k) => [k, surface(it.set['gable_' + k], 'shingle', null)])), open: it.flags.includes('open'), edge: paint(it, 'trim', trim.color), boards: it.set.corner_boards ? paint(it, 'corner_boards') : null, roof: r ? roofOf(it, { height }, r.bounds) : roof, poly: r ? r.poly : poly });
  }

  // ---- views: things seen on one side, each hung on whichever wall is nearest the viewer there
  function wallAt(it, view, c, y) {
    const out = SIDES[view], k = view === 'left' || view === 'right' ? 1 : 0, faces = (l) => l.filter((w) => dot(w.n, out) > 0.5), list = faces(walls);
    const t = (w) => (c - w.a[k]) / (w.b[k] - w.a[k]), near = (w) => { const q = Math.min(1, Math.max(0, t(w))); return dot([w.a[0] + (w.b[0] - w.a[0]) * q, w.a[1] + (w.b[1] - w.a[1]) * q], out); }, within = (w) => t(w) >= -0.001 && t(w) <= 1.001;
    const best = (l) => l.sort((p, q) => near(q) - near(p))[0], buried = (v) => { const q = t(v); return plans.some((Q) => covers(Q, v.a[0] + (v.b[0] - v.a[0]) * q + v.n[0] * 0.03, v.a[1] + (v.b[1] - v.a[1]) * q + v.n[1] * 0.03, y)); }, holds = (v) => within(v) && y >= v.foot - 0.01 && y <= v.top(t(v) * v.L) + 0.01 && !buried(v), on = it.set.on ? [...list, ...faces(edges), ...faces(stacks.flatMap((s) => s.faces))].filter((w) => w.name === it.set.on) : [];
    let w = best(on.filter(holds)); // the wall it names, when that one can hold it; otherwise the nearest that can
    if (!w) { w = best(list.filter(holds)); if (w && it.set.on) tell(it, `${it.set.on} has no wall there on this side; hung on ${w.name}`); }
    if (!w) { const l = on.length ? on : list; w = best(l.filter(within)) || l.sort((p, q) => Math.abs(t(p) - 0.5) - Math.abs(t(q) - 0.5))[0]; if (!w) fail(`there is no wall on the ${view}`); tell(it, within(w) ? `at ${k ? 'z' : 'x'}=${c.toFixed(2)} its middle is above or below the wall there` : `there is no wall at ${k ? 'z' : 'x'}=${c.toFixed(2)} on the ${view}`); }
    const pipe = it.kind === 'box' && it.set.size && (([W, H]) => H > 1.5 && H > 5 * W)(pair(it, 'size')), before = !pipe && best(faces(stacks.flatMap((s) => s.faces)).filter((v) => holds(v) && near(v) > near(w) - 0.001 && near(v) - near(w) < 0.8)); if (before && (!on.length || on[0].name !== before.name)) w = before;
    const lo = Math.min(w.a[k], w.b[k]), hi = Math.max(w.a[k], w.b[k]);
    return { ...w, lo, hi, over: (p) => w.top((p - w.a[k]) / (w.b[k] - w.a[k]) * w.L), at: (p, h, o) => { const q = (p - w.a[k]) / (w.b[k] - w.a[k]); return [w.a[0] + (w.b[0] - w.a[0]) * q + w.n[0] * o, h, w.a[1] + (w.b[1] - w.a[1]) * q + w.n[1] * o]; } };
  }
  function slab(w, s, a, b, y0, y1, o0, o1, unit = false) { // a thin block lying on a wall
    const P = w.at, m = (a + b) / 2, uv = unit ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[a, y0], [b, y0], [b, y1], [a, y1]], n = [w.n[0], 0, w.n[1]], r = P(b, y0, 0).map((v, i) => v - P(a, y0, 0)[i]), e = [[0, 0], [0.05, 0], [0.05, 1], [0, 1]];
    face(s, [P(a, y0, o1), P(b, y0, o1), P(b, y1, o1), P(a, y1, o1)], uv, n);
    if (o1 - o0 > 0.012) { face(s, [P(a, y1, o0), P(a, y1, o1), P(b, y1, o1), P(b, y1, o0)], e, [0, 1, 0]); face(s, [P(a, y0, o0), P(a, y0, o1), P(b, y0, o1), P(b, y0, o0)], e, [0, -1, 0]); face(s, [P(a, y0, o0), P(a, y0, o1), P(a, y1, o1), P(a, y1, o0)], e, r.map((v) => -v)); face(s, [P(b, y0, o0), P(b, y0, o1), P(b, y1, o1), P(b, y1, o0)], e, r); }
    return m;
  }
  const GLASS = { kind: 'glass', color: '#4f6272' };
  function pane(w, a, b, y0, y1, cols, rows, frame, { o = 0.03, f = 0.07, sashes = 1, sash = null, over = null } = {}) { // glass in a frame, with the posts between its sashes and its glazing bars; sash: round the glass, where it has a colour of its own
    if (detail === 'far') { slab(w, frame, a - f, b + f, y0 - f, y1 + f, 0, 0.011); slab(w, GLASS, a, b, y0, y1, 0.012, 0.022, true); return; }
    slab(w, GLASS, a, b, y0, y1, 0, o, true); slab(w, frame, a - f, b + f, y1, y1 + f, 0, 0.07); slab(w, frame, a - f, b + f, y0 - 0.07, y0, 0, 0.09); slab(w, frame, a - f, a, y0, y1, 0, 0.07); slab(w, frame, b, b + f, y0, y1, 0, 0.07);
    const W = (b - a) / sashes; for (let i = 1; i < sashes; i++) slab(w, frame, a + W * i - 0.045, a + W * i + 0.045, y0, y1, 0, 0.065);
    if (sash) for (let q = 0; q < sashes; q++) { const p = a + W * q + (q ? 0.045 : 0), e = a + W * (q + 1) - (q < sashes - 1 ? 0.045 : 0), r = Math.min(0.05, (e - p) * 0.12); for (const s of [[p, p + r, y0, y1], [e - r, e, y0, y1], [p + r, e - r, y0, y0 + r], [p + r, e - r, y1 - r, y1]]) slab(w, sash, ...s, o, o + 0.01); }
    if (detail !== 'full') return; const bar = sash || frame;
    for (const [n, lo, hi] of over ? [[over[0], (y0 + y1) / 2, y1], [over[1], y0, (y0 + y1) / 2]] : [[cols, y0, y1]]) for (let q = 0; q < sashes; q++) for (let i = 1; i < n; i++) { const p = a + W * (q + i / n); slab(w, bar, p - 0.014, p + 0.014, lo, hi, o, o + 0.01); }
    for (let i = 1; i < rows; i++) { const p = y0 + (y1 - y0) * i / rows, r = rows === 2 ? 0.022 : 0.014; for (let q = 0; q < (sash ? sashes : 1); q++) slab(w, bar, sash ? a + W * q + (q ? 0.045 : 0) : a, sash ? a + W * (q + 1) - (q < sashes - 1 ? 0.045 : 0) : b, p - r, p + r, o, o + 0.01); }
  }
  /** An opening that is not square: its outline, how high it reaches at p, and from where to where it is open at height y. Kinds: round (a half circle), pointed, segment (a flat arch), circle. */
  function shaped(kind, a, b, y0, y1, n = 12) {
    const m = (a + b) / 2, r = (b - a) / 2, H = y1 - y0, rise = kind === 'circle' ? H / 2 : Math.min(H * 0.7, { round: r, pointed: r * 1.73, segment: r * 0.36 }[kind]), ys = y1 - rise, arc = (q) => (kind === 'pointed' ? (() => { const R = (r * r + rise * rise) / (2 * r); return Math.sqrt(Math.max(0, R * R - (Math.abs(q) + R - r) ** 2)); })() : kind === 'segment' ? (() => { const R = (r * r + rise * rise) / (2 * rise); return Math.sqrt(R * R - q * q) - R + rise; })() : rise * Math.sqrt(Math.max(0, 1 - (q / r) ** 2)));
    const top = (p) => ys + arc(Math.max(-r, Math.min(r, p - m))), foot = (p) => (kind === 'circle' ? 2 * ys - top(p) : y0), ps = [...Array(n + 1)].map((_, i) => m - r * Math.cos(Math.PI * i / n)), up = ps.map((p) => [p, top(p)]).reverse();
    const wide = (y) => { let lo = 0, hi = r; if (kind === 'circle' ? false : y <= ys) return [a, b]; for (let i = 0; i < 20; i++) { const q = (lo + hi) / 2; if ((y >= ys ? top(m + q) >= y : foot(m + q) <= y)) lo = q; else hi = q; } return [m - lo, m + lo]; };
    return { ring: kind === 'circle' ? [...ps.slice(1, -1).map((p) => [p, foot(p)]), ...up] : [[a, y0], [b, y0], ...up], top, foot, wide };
  }
  function rim(w, s, inner, outer, o0, o1) { // a frame of any shape round an opening of the same shape
    const N = [w.n[0], 0, w.n[1]], n = inner.length, right = w.at(1, 0, 0).map((v, i) => v - w.at(0, 0, 0)[i]);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, [p, q, u, v] = [inner[i], inner[j], outer[i], outer[j]]; if (Math.hypot(u[0] - v[0], u[1] - v[1]) < 1e-6) continue; face(s, [w.at(...u, o1), w.at(...v, o1), w.at(...q, o1), w.at(...p, o1)], [u, v, q, p], N); if (o1 - o0 < 0.012) continue; const e = [[0, 0], [0.05, 0], [0.05, 1], [0, 1]], out = (g, h, k) => { const x = k * (h[1] - g[1]), y = -k * (h[0] - g[0]); return [right[0] * x, y, right[2] * x]; }; face(s, [w.at(...u, o0), w.at(...v, o0), w.at(...v, o1), w.at(...u, o1)], e, out(u, v, 1)); face(s, [w.at(...p, o0), w.at(...q, o0), w.at(...q, o1), w.at(...p, o1)], e, out(p, q, -1)); }
  }
  function lights(w, kind, a, b, y0, y1, cols, rows, frame, { o = 0.03, f = 0.07, sashes = 1, sash = null, over = null } = {}) { // the same as pane(), for an opening that is not square
    const s = shaped(kind, a, b, y0, y1), out = shaped(kind, a - f, b + f, y0 - f, y1 + f), N = [w.n[0], 0, w.n[1]], far = detail === 'far', unit = (l) => l.map(([p, y]) => [(p - a) / (b - a), (y - y0) / (y1 - y0)]); if (far) face(frame, out.ring.map((p) => w.at(...p, 0.011)), out.ring, N); face(GLASS, s.ring.map((p) => w.at(...p, far ? 0.022 : o)), unit(s.ring), N); if (far) return; rim(w, frame, s.ring, out.ring, 0, 0.07);
    const post = (p, r, q, skin = frame, lo = -1e9, hi = 1e9) => slab(w, skin, p - r, p + r, Math.max(lo, s.foot(p)), Math.min(hi, s.top(p)), q > 0.05 ? 0 : o, q), W = (b - a) / sashes; for (let i = 1; i < sashes; i++) post(a + W * i, 0.045, 0.065); if (detail !== 'full') return;
    for (const [n, ...part] of over ? [[over[0], (y0 + y1) / 2, 1e9], [over[1], -1e9, (y0 + y1) / 2]] : [[cols]]) for (let q = 0; q < sashes; q++) for (let i = 1; i < n; i++) post(a + W * (q + i / n), 0.014, o + 0.01, sash || frame, ...part); for (let i = 1; i < rows; i++) { const y = y0 + (y1 - y0) * i / rows, r = rows === 2 ? 0.022 : 0.014, [p, q] = s.wide(y); if (q - p > 0.05) slab(w, sash || frame, p, q, y - r, y + r, o, o + 0.01); }
  }
  const DIGIT = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' }, STROKE = { a: [0, 2, 1, 2], b: [1, 1, 1, 2], c: [1, 0, 1, 1], d: [0, 0, 1, 0], e: [0, 0, 0, 1], f: [0, 1, 0, 2], g: [0, 1, 1, 1] };
  function spots(it, view, k) { // where along the wall: positions, shares of its width from the viewer's left, or a count spread evenly
    const j = k === 'x' ? 'z' : 'x', key = it.set[k] !== undefined ? k : j, raw = it.set[key], n = count(it, 'count', 0); if (raw !== undefined && !raw.includes('%')) return list(it, key); if (raw === undefined && !n) fail(`needs ${k}=`);
    const i = k === 'x' ? 0 : 1, l = walls.filter((w) => dot(w.n, SIDES[view]) > 0.9), own = l.filter((w) => w.name === it.set.on), w = (own.length ? own : l).sort((p, q) => q.L - p.L)[0] || fail(`there is no wall on the ${view}`), e = [w.a[i], w.b[i]].sort((p, q) => p - q), [p, q] = view === 'left' || view === 'back' ? [e[1], e[0]] : e;
    return (raw !== undefined ? raw.split(',').filter(Boolean).map((t) => parseFloat(t) / 100) : Array.from({ length: n }, (_, m) => (m + 0.5) / n)).map((t) => (Number.isFinite(t) ? p + (q - p) * t : fail(`cannot read ${key}=${raw}`)));
  }
  function hung(it, view) { // one line under front, left, right or back
    const k = view === 'left' || view === 'right' ? 'z' : 'x', K = it.kind.replace(/s$/, '').replace('garage_door', 'garage');
    if (K === 'band') { const [y0, y1] = range(it, 'y') || fail('needs y=low..high'), s = surface(it.set.material ?? it.set.color, it.set.material ? 'brick' : 'plain', null) || fail('needs material='), [p, q] = range(it, k) || range(it, k === 'x' ? 'z' : 'x') || [-1e9, 1e9], l = walls.filter((v) => dot(v.n, SIDES[view]) > 0.9), own = [...l, ...edges.filter((v) => dot(v.n, SIDES[view]) > 0.9)].filter((v) => v.name === it.set.on); for (const w of own.length ? own : l) { const i = k === 'x' ? 0 : 1, lo = Math.max(Math.min(w.a[i], w.b[i]), p), hi = Math.min(Math.max(w.a[i], w.b[i]), q), h = Math.min(y1, Math.max(w.top(0), w.top(w.L), y0 + 0.05)); if (hi - lo > 0.05 && h > Math.max(y0, w.foot)) slab({ ...w, at: (c, h, o) => { const t = (c - w.a[i]) / (w.b[i] - w.a[i]); return [w.a[0] + (w.b[0] - w.a[0]) * t + w.n[0] * o, h, w.a[1] + (w.b[1] - w.a[1]) * t + w.n[1] * o]; } }, s, lo, hi, Math.max(y0, w.foot), h, 0, 0.011); } return; }
    const at = spots(it, view, k), stands = /^(window|door|garage|vent|panel|box)$/.test(K), ys = !stands ? [0] : it.set.y !== undefined ? list(it, 'y') : it.set.floor !== undefined || K === 'window' ? (it.set.floor || '1').split(',').map((f) => plinth + (parseFloat(f) - 1) * STOREY + (K === 'window' ? 0.85 : 0)) : [K === 'door' || K === 'garage' ? 0.05 : fail('needs y=')];
    for (const sill of ys) for (const c of at) { let y = sill;
      if (K === 'number') { const h = len(it, 'height', len(it, 'h', 0.14)), y = len(it, 'y', 1.6), w = wallAt(it, view, c, y), t = String(it.name || it.flags[0] || it.set.text || '').slice(0, 6), dw = h * 0.5, W = t.length * dw * 1.45, flip = view === 'back' || view === 'left' ? -1 : 1, ink = paint(it, 'color', '#1a1a1a'); if (!t) fail('needs the number in quotes'); if (it.set.plaque) slab(w, paint(it, 'plaque'), c - W / 2 - 0.05, c + W / 2 + 0.05, y - h / 2 - 0.05, y + h / 2 + 0.05, 0, 0.03); [...t].forEach((ch, i) => { for (const q of DIGIT[ch] || '') { const [a, b, d, e] = STROKE[q], x = c + flip * (-W / 2 + dw * 0.2 + i * dw * 1.45), r = h * 0.07, p = [x + flip * a * dw, x + flip * d * dw].sort((m, n) => m - n); slab(w, ink, p[0] - r, p[1] + r, y - h / 2 + Math.min(b, e) * h / 2 - r, y - h / 2 + Math.max(b, e) * h / 2 + r, 0.03, 0.04); } }); continue; }
      if (K === 'step') { const rise = len(it, 'rise', 0.4), W = len(it, 'w', 1.2), w = wallAt(it, view, c, rise + 0.3); stairs(w, c, W, rise, len(it, 'landing', 0.9), paint(it, 'color', '#aaa69d'), it.set.rail, solid(it, 'rail_material', trim)); continue; }
      if (K === 'awning') { const [W, H] = pair(it, 'size'), y = len(it, 'y'), o = len(it, 'out', 0.8), w = wallAt(it, view, c, y), a = c - W / 2, b = c + W / 2, s = paint(it, 'color', '#7a2a24'), up = [w.n[0] * H, o, w.n[1] * H]; const q = [w.at(a, y, o), w.at(b, y, o), w.at(b, y + H, 0), w.at(a, y + H, 0)]; face(s, q, [[0, 0], [W, 0], [W, 1], [0, 1]], up); face(s, q, [[0, 0], [W, 0], [W, 1], [0, 1]], up.map((v) => -v)); continue; }
      const [W, H] = pair(it, 'size', { door: [0.95, 2.05], garage: [2.5, 2.1], window: [0.9, 1.4], vent: [0.6, 0.8] }[K]), w = wallAt(it, view, c, y + H / 2);
      let a = c - W / 2, b = c + W / 2; if (b - a > w.hi - w.lo - 0.1) { a = w.lo + 0.05; b = w.hi - 0.05; } else if (a < w.lo + 0.05) { b += w.lo + 0.05 - a; a = w.lo + 0.05; } else if (b > w.hi - 0.05) { a -= b - w.hi + 0.05; b = w.hi - 0.05; }
      if (ground && K === 'door') { const [gx, , gz] = w.at((a + b) / 2, 0, 0.4); y = Math.max(y, Math.min(ground(gx, gz) + 0.03, Math.min(w.over(a), w.over(b)) - H - 0.05)); }
      const frame = paint(it, 'frame', trim.color), mid = w.at((a + b) / 2, y, 0), told = (key) => (it.set[key] && !/^(no|none)$/.test(it.set[key]) ? it.set[key] : null); if (/^(window|door|garage|vent)$/.test(K)) openings.push({ kind: K, part: w.name, side: view, x: mid[0], z: mid[2], y, w: b - a, h: H, n: [...w.n], frame: frame.color, ...(K === 'door' ? { color: paint(it, 'color', '#5a4534').color, glass: told('glass') } : {}), shaped: it.flags.includes('round') || !!told('top'), shutters: !!told('shutters') }); if (K === 'door') doors.push({ w, c: (a + b) / 2, W: b - a, y });
      const lots = (it.set.panes || '').split(/[x/]/).map((v) => Math.max(1, Math.min(10, parseInt(v, 10) || 1))), over = /^\d+\/\d+$/.test(it.set.panes || '') ? lots : null, [cols, rows] = over ? [1, 2] : it.set.panes ? lots : [1, K === 'window' ? 2 : 1]; // 3/1: three lights in the upper sash, one in the lower
      if (K === 'box') {
        const skin = solid(it, it.set.material ? 'material' : 'color', { kind: 'plain', color: '#3a3a3a' }), out = len(it, 'out', 0.15), lamp = LAMP.test(it.name || ''); if (lamp) lit.push({ x: mid[0], z: mid[2], y, w: b - a, h: H, out, n: [...w.n], color: skin.color });
        if (!lamp || lamps) slab(w, skin, a, b, y, y + H, 0, out); continue;
      }
      if (K === 'panel') { slab(w, solid(it, it.set.material ? 'material' : 'color', trim), a, b, y, y + H, 0, 0.02); continue; }
      const f = it.set.casing === undefined ? 0.07 : Math.min(0.4, len(it, 'casing')), top = y + H + f;
      if (K === 'vent') { const frame = paint(it, 'frame', paint(it, 'color', trim.color).color), f = it.set.casing === undefined ? 0.035 : len(it, 'casing'); if (it.flags.includes('round')) { const m = [(a + b) / 2, y + H / 2], ring = (r) => [...Array(14)].map((_, i) => [m[0] + (W / 2 + r) * Math.cos(Math.PI * i / 7), m[1] + (H / 2 + r) * Math.sin(Math.PI * i / 7)]); for (const [r, o, q] of [[f, 0.03, frame], [0, 0.04, { kind: 'louver', color: paint(it, 'color', trim.color).color }]]) face(q, ring(r).map(([p, h]) => w.at(p, h, o)), ring(r), [w.n[0], 0, w.n[1]]); } else { slab(w, frame, a - f, b + f, y - f, y + H + f, 0, 0.03); slab(w, { kind: 'louver', color: paint(it, 'color', trim.color).color }, a, b, y, y + H, 0.03, 0.041); } continue; }
      if (it.set.hood && detail !== 'far' && !/^(no|none)$/.test(it.set.hood)) { const p = a - f - 0.06, q = b + f + 0.06; if (it.set.hood === 'peak') { const m = (a + b) / 2, r = Math.min(0.35, W * 0.28), t = [[p, top], [q, top], [m, top + r]]; face(frame, t.map(([u, h]) => w.at(u, h, 0.1)), t, [w.n[0], 0, w.n[1]]); for (const [u, v] of [[t[0], t[2]], [t[2], t[1]]]) face(frame, [w.at(u[0], u[1], 0), w.at(u[0], u[1], 0.1), w.at(v[0], v[1], 0.1), w.at(v[0], v[1], 0)], [[0, 0], [0.1, 0], [0.1, 1], [0, 1]], [0, 1, 0]); } else slab(w, frame, p, q, top, top + 0.1, 0, 0.16); }
      const head = it.flags.includes('round') ? 'circle' : /^(round|pointed|segment)$/.test(it.set.top || '') ? it.set.top : null; if (it.set.top && !head && !/^(flat|square|none)$/.test(it.set.top)) tell(it, 'top is round, pointed or segment');
      if (K === 'window') {
        (head ? lights.bind(null, w, head) : pane.bind(null, w))(a, b, y, y + H, cols, rows, frame, { f, over, sashes: Math.max(1, count(it, 'sashes', 1)), sash: told('sash') && paint(it, 'sash') }); if (it.set.flowerbox) { slab(w, paint(it, 'flowerbox'), a - 0.05, b + 0.05, y - 0.36, y - 0.1, 0, 0.26); if (detail !== 'far') slab(w, { kind: 'plain', color: '#5f7d43' }, a, b, y - 0.1, y + 0.05, 0.03, 0.22); } if (it.set.shutters && !/^(no|none)$/.test(it.set.shutters)) { const s = { kind: 'louver', color: paint(it, 'shutters').color }, sw = Math.min(0.45, W / 2); slab(w, s, a - f - sw, a - f, y - 0.04, y + H + 0.04, 0, 0.045, true); slab(w, s, b + f, b + f + sw, y - 0.04, y + H + 0.04, 0, 0.045, true); }
        if (it.set.arch) { const s = paint(it, 'arch', '#6d5038'), n = 8, r = W / 2, m = (a + b) / 2, p = [...Array(n + 1)].map((_, i) => [m + r * Math.cos(Math.PI * i / n), y + H + f + r * 0.8 * Math.sin(Math.PI * i / n)]); face(s, p.map(([q, h]) => w.at(q, h, 0.02)), p, [w.n[0], 0, w.n[1]]); }
      } else {
        const s = paint(it, 'color', K === 'garage' ? '#e8e6e0' : '#5a4534'), flat = (skin, kind, ...at) => { const o = at.pop(), l = shaped(kind, ...at).ring; face(skin, l.map((p) => w.at(...p, o)), l, [w.n[0], 0, w.n[1]]); }; if (head) { flat(frame, head, a - f, b + f, y, y + H + f, 0.05); flat(s, head, a, b, y, y + H, 0.06); } else { slab(w, frame, a - f, b + f, y, y + H + f, 0, 0.05); slab(w, K === 'garage' ? { kind: 'panels', color: s.color } : s, a, b, y, y + H, 0.05, 0.075, K === 'garage'); }
        const g = it.set.glass; if (g && !/^(no|none)$/.test(g)) { const low = g === 'full' ? 0.12 : g === 'half' ? 0.45 : 0.72, i = Math.min(0.14, W * 0.15); slab(w, GLASS, a + i, b - i, y + H * low, y + H - 0.14, 0.07, 0.082, true); }
      }
    }
  }
  function stairs(w, c, W, rise, landing, s, rail = null, skin = trim) { // from a landing at a wall down to the ground, away from it
    const a = c - W / 2, b = c + W / 2, T = 0.28, spot = (p, o) => { const q = w.at(p, 0, o); return [q[0], q[2]]; }, lie = (o) => (ground(...spot(a, o)) + 2 * ground(...spot(c, o)) + ground(...spot(b, o))) / 4;
    let n = Math.max(1, Math.round(rise / 0.18)), foot = 0; if (ground) for (n = 1; n < 24; n++) { foot = lie(landing + (n - 1) * T + 0.1); if (rise - foot < n * 0.195) break; } // as many as the ground at their end asks for
    const riser = (rise - foot) / n, down = (o) => sunk(spot(a, 0), spot(b, 0), spot(a, o), spot(b, o)), tread = (i) => slab(w, s, a, b, down(landing + i * T), rise - riser * i, 0, landing + i * T); if (landing > 0) tread(0); for (let i = 1; i < n; i++) tread(i);
    const [x, z] = spot(c, landing), [p, q] = [spot(a, 0), spot(b, landing)], far = landing + (n - 1) * T; if (landing > 0) floors.push({ x: Math.min(p[0], q[0]), z: Math.min(p[1], q[1]), w: Math.abs(p[0] - q[0]), d: Math.abs(p[1] - q[1]), base: down(landing), top: rise }); if (n > 1) flights.push({ x, z, n: [...w.n], width: W, top: rise, steps: n, riser, tread: T, base: down(far) });
    if (!rail || /^(no|none)$/.test(rail) || detail === 'far') return; const end = landing + Math.max(1, n - 1) * T, low = n > 1 ? rise - riser * (n - 1) : foot, floor = (o) => (o <= landing ? rise : rise + (low - rise) * (o - landing) / (end - landing)), t = 0.025, across = w.at(1, 0, 0).map((v, i) => v - w.at(0, 0, 0)[i]), N = [w.n[0], 0, w.n[1]];
    const beam = (p, o0, o1, lo, hi, r = t) => { const q = [[o0, floor(o0) + lo], [o1, floor(o1) + lo], [o1, floor(o1) + hi], [o0, floor(o0) + hi]], L = Math.hypot(o1 - o0, q[1][1] - q[0][1]), uv = [[0, 0], [L, 0], [L, hi - lo], [0, hi - lo]], k = (q[1][1] - q[0][1]) / Math.max(1e-6, o1 - o0); for (const e of [-1, 1]) face(skin, q.map(([o, y]) => w.at(p + e * r, y, o)), uv, across.map((v) => v * e)); for (const [i, j, e] of [[3, 2, 1], [0, 1, -1]]) face(skin, [w.at(p - r, q[i][1], q[i][0]), w.at(p + r, q[i][1], q[i][0]), w.at(p + r, q[j][1], q[j][0]), w.at(p - r, q[j][1], q[j][0])], [[0, 0], [0.05, 0], [0.05, L], [0, L]], [-N[0] * k * e, e, -N[2] * k * e]); };
    const post = (p, o, r, hi) => { const P = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([u, v]) => [p + u, Math.max(0, o + v)]), y0 = Math.max(ground ? -9 : 0, floor(o) - (o > landing ? riser : 0)), y1 = floor(o) + hi; P.forEach(([u, v], i) => { const [x, z] = P[(i + 1) % 4], m = [across[0] * ((u + x) / 2 - p) + N[0] * ((v + z) / 2 - o), 0, across[2] * ((u + x) / 2 - p) + N[2] * ((v + z) / 2 - o)]; face(skin, [w.at(u, y0, v), w.at(x, y0, z), w.at(x, y1, z), w.at(u, y1, v)], [[0, 0], [2 * r, 0], [2 * r, y1 - y0], [0, y1 - y0]], m); }); };
    for (const p of [a + 0.05, b - 0.05]) for (const [o0, o1] of landing > 0.3 ? [[0, landing], [landing, end]] : [[Math.max(0, landing), end]]) {
      if (rail === 'solid') { beam(p, o0, o1, -riser, 0.85, 0.06); continue; } beam(p, o0, o1, 0.84, 0.9, 0.03); post(p, o1 - 0.03, 0.04, 0.95); if (o0 === landing && landing <= 0.3) post(p, o0 + 0.04, 0.04, 0.95);
      if (detail === 'full') { beam(p, o0, o1, 0.1, 0.14); const m = Math.max(1, Math.round((o1 - o0) / 0.14)); for (let i = 0; i < m; i++) { const o = o0 + (o1 - o0) * (i + 0.5) / m; beam(p, o - 0.014, o + 0.014, 0.14, 0.84, 0.014); } }
    }
  }
  function bay(it, view) { // a shallow part standing out from a wall, square or with canted sides
    const k = view === 'left' || view === 'right' ? 'z' : 'x', c = len(it, k), W = len(it, 'w'), o = len(it, 'out', 0.6), [y0, y1] = [len(it, 'base', 0), len(it, 'height')], w = wallAt(it, view, c, (y0 + y1) / 2), cut = it.flags.includes('angled') ? Math.min(o, W * 0.3) : 0;
    const P = (p, q) => { const v = w.at(p, 0, q); return [v[0], v[2]]; }, poly = tidy([P(c - W / 2, -0.05), P(c - W / 2 + cut, o), P(c + W / 2 - cut, o), P(c + W / 2, -0.05)]), host = blocksHost(w), skin = surface(it.set.walls, 'siding', host);
    if (!it.children.some((q) => q.kind === 'roof')) it.children.push({ kind: 'roof', set: { overhang: '0.1' }, flags: ['flat'], children: [] });
    raise(it, poly, { name: it.name || it.flags.find((f) => f !== 'angled') || 'bay', base: y0, height: y1, skins: { all: skin }, against: w.n });
  }
  const skinOf = new Map(), blocksHost = (w) => skinOf.get(w.name) || siding;

  // ---- parts of a building with a shape of their own
  const stackOf = (it) => {
    let [x, z] = pair(it, 'at'), [w, d] = pair(it, 'size', [0.9, 0.6]), base = len(it, 'base', 0);
    if (base > 0) { const under = [0.03, 0.5, 0.97].flatMap((a) => [0.03, 0.5, 0.97].map((b) => Math.max(...plans.filter((Q) => inside(Q.poly, x + w * a, z + d * b)).map((Q) => Q.roof.height(x + w * a, z + d * b))))).filter(Number.isFinite); if (under.length) base = Math.max(0, Math.min(base, Math.min(...under) - 0.15)); } // it reaches down to the roof it stands on
    for (const { it: b } of all) if (b.kind === 'block' && b.set.at && b.set.size) try { const [p, q] = pair(b, 'at'), [W, D] = pair(b, 'size'), by = 0.03; if (x < p + W && x + w > p) { if (Math.abs(z - q) < 0.045) { d += z - q + by; z = q - by; } if (Math.abs(z + d - q - D) < 0.045) d = q + D + by - z; } if (z < q + D && z + d > q) { if (Math.abs(x - p) < 0.045) { w += x - p + by; x = p - by; } if (Math.abs(x + w - p - W) < 0.045) w = p + W + by - x; } } catch { /* told when the block is drawn */ } // flush with a wall, it is a little proud of it
    return { x, z, w, d, base, top: len(it, 'top', it.set.height === undefined ? undefined : base + len(it, 'height')) };
  };
  function chimney(it) {
    const { x, z, w, d, top, base } = stackOf(it), s = surface(it.set.material, 'brick', { kind: 'brick', color: '#9a5240' }); if (!(top > base)) fail('its top must be above its base');
    const foot = base < 0.05 ? beneath(x, z, w, d) : base; box(s, x, z, w, d, foot, top - foot); highest = Math.max(highest, top); if (s.kind === 'metal' || detail === 'far') return; const cap = /^(no|none)$/.test(it.set.cap || '') ? 0 : 0.1; if (cap) box(paint(it, 'cap', '#a9a59c'), x - 0.07, z - 0.07, w + 0.14, d + 0.14, top, cap, true);
    const n = count(it, 'pots', 0); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; box({ kind: 'plain', color: '#8a7f76' }, (w >= d ? x + w * t : x + w / 2) - 0.12, (w >= d ? z + d / 2 : z + d * t) - 0.12, 0.24, 0.24, top + cap, 0.28); }
  }
  let highest = 0;
  function dormer(it) {
    const host = solids.find((s) => s.name === it.set.on) || fail(`needs on= with the name of a block`), side = it.set.side || 'front', out = SIDES[side] || fail('side is front, back, left or right'), k = out[0] ? 1 : 0, c = len(it, it.set[k ? 'z' : 'x'] === undefined ? (k ? 'x' : 'z') : (k ? 'z' : 'x')), W = len(it, 'w'), sill = len(it, 'sill'), H = len(it, 'height'), [x0, z0, x1, z1] = host.bounds;
    const rl = it.children.find((q) => q.kind === 'roof'); if (rl && rl.flags.includes('shed')) { rl.set.low = side; delete rl.set.ridge; delete rl.set.run; } else if (rl && !rl.set.ridge && !rl.set.run) rl.set.ridge = k ? 'across' : 'back'; const peak = rl && rl.set.peak ? len(rl, 'peak') : H + (rl && !rl.flags.includes('flat') ? W * 0.33 : 0), depth = k ? x1 - x0 : z1 - z0, at = (t) => (k ? [out[0] < 0 ? x0 + t : x1 - t, c] : [c, out[1] < 0 ? z0 + t : z1 - t]), h = (t) => host.roof.height(...at(t)); // t metres in from the eave
    let f = 0; while (f < depth && h(f) < sill) f += 0.05; if (f >= depth) fail(`the roof of ${host.name} never reaches ${sill.toFixed(1)} m there`); let b = f; while (b < depth && h(b) < Math.max(peak, H)) b += 0.05; if (it.set.face !== undefined) f = Math.max(0, len(it, 'face'));
    const p = at(f), q = at(Math.max(b, f + 0.4)), poly = tidy(k ? [[p[0], c - W / 2], [q[0], c - W / 2], [q[0], c + W / 2], [p[0], c + W / 2]] : [[c - W / 2, p[1]], [c + W / 2, p[1]], [c + W / 2, q[1]], [c - W / 2, q[1]]]), name = it.name || it.flags[0] || "dormer";
    raise(it, poly, { name, base: sill - 0.6, height: H, skins: { all: surface(it.set.walls, 'siding', blocksHost(host)) } });
  }
  function onRoof(it, view) { // solar panels or a skylight, lying on the slope that falls to this side
    const side = it.set.side || view || 'front', out = SIDES[side] || fail('side is front, back, left or right'), k = out[0] ? 1 : 0, key = it.set[k ? 'z' : 'x'] !== undefined ? (k ? 'z' : 'x') : (k ? 'x' : 'z'), solar = it.kind === 'solar', shares = (t) => String(t).split('..').map((v) => parseFloat(v) / 100), [W, L] = solar ? [0, 0] : pair(it, 'size', [0.7, 1.1]), spans = solar ? [range(it, key) || fail(`needs ${key}=from..to`)] : list(it, key).map((c) => [c - W / 2, c + W / 2]);
    for (const [p0, p1] of spans) {
      const c = (p0 + p1) / 2, slope = solids.filter((s) => (it.set.on ? s.name === it.set.on : !s.open)).map((s) => { const [x0, z0, x1, z1] = s.bounds, deep = k ? x1 - x0 : z1 - z0, at = (p, t) => (k ? [out[0] < 0 ? x0 + t : x1 - t, p] : [p, out[1] < 0 ? z0 + t : z1 - t]), h = (p, t) => s.roof.height(...at(p, t)); let top = 0; while (top + 0.05 <= deep && h(c, top + 0.05) > h(c, top) + 0.004) top += 0.05; return { s, at, h, top, rise: h(c, top) - h(c, 0), holds: c > (k ? z0 : x0) && c < (k ? z1 : x1) }; }).filter((s) => s.holds && s.rise > 0.3).sort((a, b) => b.top - a.top)[0] || fail(`no roof falls to the ${side} at ${key}=${c.toFixed(1)}`);
      const steep = Math.hypot(1, slope.rise / slope.top), [u0, u1] = solar ? shares(it.set.up || '10%..90%') : (() => { const m = it.set.up === undefined ? 0.5 : shares(it.set.up)[0], r = L / steep / slope.top / 2; return [m - r, m + r]; })(); if (!(u1 > u0)) fail('up= is from..to, in shares of the way from the eave to the ridge'); const t0 = Math.max(0, u0) * slope.top, t1 = Math.min(1, u1) * slope.top, bent = Math.abs(slope.h(c, (t0 + t1) / 2) - (slope.h(c, t0) + slope.h(c, t1)) / 2) > 0.03, n = bent ? 5 : 1, up = [out[0], 1, out[1]];
      const P = (p, t, o) => { const [x, z] = slope.at(p, t); return [x, slope.h(p, t) + o, z]; }, sheet = (s, a, b, c, d, o) => { for (let i = 0; i < n; i++) { const [e, f] = [c + (d - c) * i / n, c + (d - c) * (i + 1) / n]; face(s, [P(a, e, o), P(b, e, o), P(b, f, o), P(a, f, o)], [[0, i / n], [1, i / n], [1, (i + 1) / n], [0, (i + 1) / n]], up); } }, line = solar ? { kind: 'plain', color: '#8d969e' } : paint(it, 'frame', '#5b5f63'), o = 0.09, r = solar ? 0.02 : 0.05;
      sheet(solar ? { kind: 'glass', color: paint(it, 'color', '#1f2b3d').color } : GLASS, p0, p1, t0, t1, o); if (detail === 'far') continue; const along = k ? [0, 0, 1] : [1, 0, 0], low = P(p0, t0, 0), high = P(p0, t1, 0), back = low.map((v, i) => v - high[i]); for (const [p, e] of [[p0, -1], [p1, 1]]) face(line, [P(p, t0, 0), P(p, t1, 0), P(p, t1, o), P(p, t0, o)], [[0, 0], [1, 0], [1, 0.1], [0, 0.1]], along.map((v) => v * e)); for (const [t, e] of [[t0, 1], [t1, -1]]) face(line, [P(p0, t, 0), P(p1, t, 0), P(p1, t, o), P(p0, t, o)], [[0, 0], [1, 0], [1, 0.1], [0, 0.1]], back.map((v) => v * e));
      const across = solar && detail === 'full' ? Math.max(1, Math.round((p1 - p0) / 1.05)) : 1, rows = solar && detail === 'full' ? Math.max(1, Math.round((t1 - t0) * steep / 1.7)) : 1, rt = r / steep; for (let i = 0; i <= across; i++) { const p = Math.min(p1 - r, Math.max(p0 + r, p0 + (p1 - p0) * i / across)); sheet(line, p - r, p + r, t0, t1, o + 0.006); } for (let i = 0; i <= rows; i++) { const t = Math.min(t1 - rt, Math.max(t0 + rt, t0 + (t1 - t0) * i / rows)), flat = (a, b) => face(line, [P(p0, a, o + 0.007), P(p1, a, o + 0.007), P(p1, b, o + 0.007), P(p0, b, o + 0.007)], [[0, 0], [1, 0], [1, 1], [0, 1]], up); flat(t - rt, t + rt); }
    }
  }
  const flatTop = (it) => { const r = it.children.find((c) => c.kind === 'roof'); return !r || r.flags.includes('flat'); };
  // An upper floor stands on what is under it: a flat-topped block or porch that ends a little short of it reaches up to it, so that no daylight shows between the two.
  function carry() {
    const blocks = all.map((q) => q.it).filter((i) => i.kind === 'block' || i.kind === 'porch'), rect = (it) => boundsOf(it.kind === 'porch' ? [pair(it, 'at'), pair(it, 'at').map((v, i) => v + pair(it, 'size')[i])] : planOf(it));
    for (const up of blocks) try { const B = up.kind === 'block' ? len(up, 'base', 0) : 0; if (B > 1) for (const it of blocks) if (it !== up && flatTop(it)) { const h = it.kind === 'porch' ? len(it, 'height', 0) : eaveOf(it), a = rect(it), b = rect(up), w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), d = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); if (h > 1 && h < B - 0.005 && h > B - 0.5 && w > 0 && d > 0 && w * d > 0.3 * (a[2] - a[0]) * (a[3] - a[1])) { it.set.height = `${B}m`; delete it.set.storeys; delete it.set.stories; } } } catch { /* told when it is drawn */ }
  }
  // The wall a lean-to roof rises to: the triangle at its ends is sided like that wall.
  function leansOn(it) { const [w, d] = pair(it, 'size'), [x, z] = pair(it, 'at'), low = it.children.find((c) => c.kind === 'roof').set.low || 'front', [k, e] = { front: [1, z + d], back: [1, z], left: [0, x + w], right: [0, x] }[low] || [1, z + d], j = 1 - k, a = j ? z : x, b = a + (j ? d : w); return plans.map((Q) => [Q, Math.min(b, Q.bounds[j + 2]) - Math.max(a, Q.bounds[j]), Math.min(Math.abs(Q.bounds[k] - e), Math.abs(Q.bounds[k + 2] - e))]).filter(([, over, off]) => over > 0.5 && off < 0.4).sort((p, q) => q[1] - p[1])[0]?.[0].it; }
  function porch(it) {
    const [w, d] = pair(it, 'size'), [x, z] = pair(it, 'at'), floor = len(it, 'floor', 0.3), H = len(it, 'height', 0), facing = it.set.facing || 'front', out = SIDES[facing] || fail('facing is front, back, left or right'), name = it.name || it.flags[0] || 'porch', white = paint(it, 'color', trim.color), t = len(it, 'post', 0.13), column = solid(it, 'post_material', white), railing = solid(it, 'rail_material', white), poly = leans.find((q) => q.it === it)?.poly || [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
    const deck = paint(it, 'deck', '#a8a39a'), roofed = H && it.children.some((c) => c.kind === 'roof'), up = floor + len(it, 'rail_height', 0.9);
    if (floor > 0.02) { const foot = beneath(x, z, w, d); floors.push({ x, z, w, d, base: foot, top: floor }); box(it.set.skirt ? solid(it, 'skirt') : deck, x, z, w, d, foot, floor - foot); if (it.set.skirt) box(deck, x - 0.02, z - 0.02, w + 0.04, d + 0.04, floor - 0.05, 0.055); }
    if (roofed) { const roof = roofOf(it, { height: H }, boundsOf(poly)), r = reach(poly, roof, plans); raise(it, poly, { name, base: floor, height: H, skins: {}, open: true, gable: it.set.gable || !it.children.some((c) => c.kind === 'roof' && c.flags.includes('shed')) ? surface(it.set.gable, 'siding', null) : (([h]) => (h ? surface(h.set.walls ?? h.set.material, 'siding', siding) : null))([leansOn(it)]), edge: white, roof: r ? roofOf(it, { height: H }, r.bounds) : roof, poly: r ? r.poly : poly }); }
    else { solids.push({ name: 'deck', poly, bounds: [x, z, x + w, z + d], roof: flatRoof(floor), base: 0, open: true }); poly.forEach((a, i) => { const b = poly[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]); edges.push({ name, a, b, n: [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], L, foot: 0, top: () => Math.max(H, up) }); }); }
    const k = out[0] ? 1 : 0, [a, b] = k ? [z, z + d] : [x, x + w], line = k ? (out[0] < 0 ? x : x + w - t) : (out[1] < 0 ? z : z + d - t), bar = (s, along, q0, q1, fixed, y, h, th) => (along === 'x' ? box(s, q0, fixed + (t - th) / 2, q1 - q0, th, y, h, true) : box(s, fixed + (t - th) / 2, q0, th, q1 - q0, y, h, true));
    const at = /[,.]/.test(it.set.posts || '') ? list(it, 'posts') : null, n = at ? at.length : count(it, 'posts', H ? 2 : 0), pier = it.set.pier ? solid(it, 'pier') : null, ps = len(it, 'pier_size', Math.max(0.45, t * 1.6));
    if (H) for (let i = 0; i < n; i++) {
      const c = at ? Math.min(b - t / 2, Math.max(a + t / 2, at[i])) : n === 1 ? (a + b) / 2 : a + t / 2 + (b - a - t) * i / (n - 1), m = line + t / 2, [px, pz] = k ? [m, c] : [c, m], shape = it.set.post_shape || 'square', top = H - 0.1, stands = sunk([px, pz]), foot = pier ? up : floor > 0.02 ? floor : stands;
      if (pier) box(pier, Math.min(x + w - ps, Math.max(x, px - ps / 2)), Math.min(z + d - ps, Math.max(z, pz - ps / 2)), ps, ps, stands, up - stands); if (shape === 'square' || detail === 'far') box(column, px - t / 2, pz - t / 2, t, t, foot, top - foot); else rod(column, [px, foot, pz], [px, top, pz], t / 2 * (shape === 'taper' ? 1.414 : 1), t / 2 * (shape === 'taper' ? 0.9 : 0.85), shape === 'taper' ? 4 : 10, shape === 'taper' ? Math.PI / 4 : 0);
    }
    if (ground && floor > 0.02 && !it.children.some((c) => c.kind === 'steps')) { const onto = all.filter((q) => /^doors?$/.test(q.it.kind) && q.view === facing).flatMap((q) => { try { return spots(q.it, facing, k ? 'z' : 'x').filter((c) => c > a + 0.4 && c < b - 0.4); } catch { return []; } })[0]; if (onto !== undefined && floor - ground(...(k ? [out[0] < 0 ? x - 0.3 : x + w + 0.3, onto] : [onto, out[1] < 0 ? z - 0.3 : z + d + 0.3])) > 0.3) it.children.push({ kind: 'steps', set: { [k ? 'z' : 'x']: `${onto}m`, w: '1.3m', color: deck.color }, flags: [], children: [] }); } // a floor the ground falls away from: steps in front of its door
    const st = it.children.filter((c) => c.kind === 'steps').map((s) => { const c = len(s, s.set[k ? 'z' : 'x'] === undefined ? (k ? 'x' : 'z') : (k ? 'z' : 'x')), W = len(s, 'w', 1.2); const edge = { n: out, at: (p, h, o) => (k ? [(out[0] < 0 ? x : x + w) + out[0] * o, h, p] : [p, h, (out[1] < 0 ? z : z + d) + out[1] * o]) }; stairs(edge, c, W, floor, 0, solid(s, 'color', { kind: 'plain', color: '#aaa69d' }), s.set.rail, solid(s, 'rail_material', railing)); return [c - W / 2, c + W / 2]; }).sort((m, l) => m[0] - l[0]);
    const sides = k ? [['x', x, x + w, z], ['x', x, x + w, z + d - t]] : [['z', z, z + d, x], ['z', z, z + d, x + w - t]], along = k ? 'z' : 'x';
    const frieze = it.set.frieze; if (roofed && frieze === 'bracket' && detail !== 'far') { const r = 0.32, y1 = H - 0.17, cs = at || Array.from({ length: n }, (_, i) => (n === 1 ? (a + b) / 2 : a + t / 2 + (b - a - t) * i / (n - 1))); for (const c of cs) for (const q of [-1, 1]) { const p = c + q * t / 2; if (p + q * r < a || p + q * r > b) continue; for (let i = 0; i < 4; i++) { const u = (i + 0.5) / 4, h = r * (1 - Math.sqrt(1 - (1 - u) ** 2)) + 0.03; bar(white, along, Math.min(p + q * r * i / 4, p + q * r * (i + 1) / 4), Math.max(p + q * r * i / 4, p + q * r * (i + 1) / 4), line, y1 - h, h, 0.05); } } }
    else if (roofed && frieze && detail !== 'far' && !/^(no|none)$/.test(frieze)) { const y1 = H - 0.17, h = len(it, 'frieze_height', frieze === 'dentil' ? 0.12 : 0.3); for (const [g, p0, p1, fixed] of [[along, a, b, line], ...sides]) { if (frieze === 'plain') { bar(white, g, p0, p1, fixed, y1 - h, h, 0.05); continue; } if (frieze !== 'dentil') bar(white, g, p0, p1, fixed, y1 - h, 0.05, 0.05); if (detail === 'full') { const m = Math.max(1, Math.round((p1 - p0) / (frieze === 'dentil' ? 0.18 : 0.14))), r = frieze === 'dentil' ? 0.045 : 0.016; for (let i = 0; i < m; i++) { const q = p0 + (p1 - p0) * (i + 0.5) / m; bar(white, g, q - r, q + r, fixed, y1 - h, h, 0.04); } } } }
    const rail = it.set.rail; if (!rail || /^(no|none)$/.test(rail)) return; const cap = it.set.cap ? solid(it, 'cap') : null, thick = Math.min(0.25, Math.max(0.1, t));
    const run = (g, p0, p1, fixed) => { if (p1 - p0 < 0.15) return; if (rail === 'solid') { bar(railing, g, p0, p1, fixed, floor, up - floor, thick); if (cap) bar(cap, g, p0, p1, fixed, up, 0.09, thick + 0.12); return; } bar(railing, g, p0, p1, fixed, up - 0.06, 0.06, 0.07); bar(railing, g, p0, p1, fixed, floor + 0.1, 0.05, 0.05); if (detail === 'full') { const m = Math.max(1, Math.round((p1 - p0) / 0.14)); for (let i = 0; i < m; i++) { const q = p0 + (p1 - p0) * (i + 0.5) / m; bar(railing, g, q - 0.016, q + 0.016, fixed, floor + 0.15, up - floor - 0.21, 0.032); } } };
    let from = a; for (const [p, q] of st) { run(along, from, Math.min(p, b), line); from = Math.max(from, q); } run(along, from, b, line); for (const q of sides) run(...q);
  }

  // ---- the yard
  function plant(it) {
    const K = it.kind, lie = (x, z) => (ground ? ground(x, z) : 0), dip = ground ? 0.15 : 0; if (!yard) return;
    if (K === 'tree') {
      const [x, z] = pair(it, 'at'), h = len(it, 'height', len(it, 'h', 8)), crown = len(it, 'crown', h * 0.6), t = HEX.test(it.set.trunk || '') ? h * 0.3 : Math.min(h * 0.8, len(it, 'trunk', h * 0.3)), r = Math.min(0.45, Math.max(0.06, h * 0.028)), bark = { kind: 'plain', color: '#5a4a3c' }, bare = it.flags.includes('bare'), leaf = paint(it, 'color', it.flags.includes('evergreen') ? '#2f5a35' : '#5b8a40'), top = h - t, g = lie(x, z);
      plants.push({ kind: K, x, z, h, trunk_h: t, canopy: crown, shape: it.flags.includes('conical') ? 'conical' : 'round', leaves: bare ? 'bare' : it.flags.includes('evergreen') ? 'evergreen' : 'full', color: bare && !it.set.color ? '#6b5a48' : leaf.color });
      rod(bark, [x, g - dip, z], [x, g + t + top * (bare ? 0.6 : 0.35), z], r, r * 0.6, 6); if (bare) for (let i = 0; i < 9; i++) { const a = i * 2.4, y = g + t + top * (0.05 + i * 0.055), R = crown / 2 * (1 - i * 0.05), q = [x + Math.cos(a) * R * 0.6, y + top * 0.35, z + Math.sin(a) * R * 0.6]; rod(bark, [x, y, z], q, r * 0.4, r * 0.2, 4); for (const s of [-0.5, 0.5]) rod(bark, q, [x + Math.cos(a + s) * R, y + top * 0.55, z + Math.sin(a + s) * R], r * 0.2, r * 0.05, 3); }
      else if (it.flags.includes('conical')) rod(leaf, [x, g + t, z], [x, g + h, z], crown / 2, 0.02, 9); else ball(leaf, [x, g + t + top / 2, z], [crown / 2, top / 2, crown / 2]);
    } else if (K === 'fence') {
      const n = (it.set.from || fail('needs from= and to=')).split(',').concat((it.set.to || '').split(',')).map((v) => measure(v, units)); if (n.length !== 4 || !n.every(Number.isFinite)) fail('needs from=x,z to=x,z'); const [x0, z0, x1, z1] = n, L = Math.hypot(x1 - x0, z1 - z0), h = len(it, 'height', 1), s = paint(it, 'color', '#f4f3ef'), nn = [(z1 - z0) / L, -(x1 - x0) / L], w = { n: nn, at: (p, y, o) => { const [x, z] = [x0 + (x1 - x0) * p / L, z0 + (z1 - z0) * p / L]; return [x + nn[0] * o, y + lie(x, z) - (y < 0.01 ? dip : 0), z + nn[1] * o]; } }, back = { n: nn.map((v) => -v), at: (p, y, o) => w.at(p, y, -o) }, put = (...a) => { slab(w, s, ...a); slab(back, s, ...a); };
      plants.push({ kind: K, from: [x0, z0], to: [x1, z1], h, style: ['picket', 'solid', 'chainlink'].find((f) => it.flags.includes(f)) || 'rail', color: s.color });
      const m = Math.max(1, Math.round(L / 2.4)); for (let i = 0; i <= m; i++) { const p = Math.min(L - 0.05, L * i / m); put(Math.max(0, p - 0.05), p + 0.05, 0, h + 0.05, 0, 0.05); }
      if (it.flags.includes('solid')) put(0, L, 0, h, 0, 0.02); else { put(0, L, h * 0.4, h * 0.4 + 0.08, 0, 0.02); put(0, L, h * 0.86, h * 0.86 + 0.08, 0, 0.02); if (it.flags.includes('picket')) for (let p = 0.08; p < L; p += 0.16) put(p - 0.04, p + 0.04, 0.05, h, 0.02, 0.03); }
    } else {
      const round = it.set.size === undefined && it.set.crown ? len(it, 'crown') : 0, [x, z] = pair(it, 'at').map((v) => v - round / 2), [w, d] = round ? [round, round] : pair(it, 'size'), def = { shrub: '#3f6b35', hedge: '#3f6b35', drive: '#8c8a86', walk: '#b7b3aa', bed: '#4b3a2b', lawn: '#5c8a3c' }[K], s = paint(it, 'color', def); plants.push({ kind: K, x, z, w, d, ...(K === 'shrub' || K === 'hedge' ? { h: len(it, 'height', K === 'hedge' ? 1 : 0.8) } : {}), color: s.color });
      if (K === 'shrub') { const h = len(it, 'height', 0.8); ball(s, [x + w / 2, lie(x + w / 2, z + d / 2) + h / 2, z + d / 2], [w / 2, h * 0.55, d / 2], 4, 7); } else if (K === 'hedge') { const foot = beneath(x, z, w, d); box(s, x, z, w, d, foot, lie(x + w / 2, z + d / 2) + len(it, 'height', 1) - foot); }
      else { const y = { lawn: 0.012, drive: 0.022, bed: 0.03, walk: 0.034 }[K], [m, n] = ground ? [Math.ceil(w / 2), Math.ceil(d / 2)] : [1, 1], at = (i, j) => { const [p, q] = [x + w * i / m, z + d * j / n]; return [p, y + lie(p, q), q]; }; for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const l = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; face(s, l, l.map(([p, , q]) => [p - x, q - z]), [0, 1, 0]); } }
    }
  }

  // ---- in order: materials, blocks and porches, what stands on their roofs and walls, openings, then the yard
  const all = []; (function walk(l, view) { for (const it of l) { const v = SIDES[it.kind] ? it.kind : view, [k, no] = v === 'left' || v === 'right' ? ['z', 'x'] : ['x', 'z']; if (v && it.set[no] !== undefined && it.set[k] === undefined) { it.set[k] = it.set[no]; delete it.set[no]; } all.push({ it, view: v }); // a side has one direction, whichever letter it was given
    if (SIDES[it.kind] || it.kind === 'yard' || it.kind === 'house' || it.kind === 'building') walk(it.children, v); } })(items, null);
  const known = /^(front|back|left|right|yard|house|building|facade|note|material|trim|foundation|vent|vents|panel|panels|roof|block|porch|dormer|chimney|box|bay|window|windows|door|doors|garage|garage_door|garages|number|steps|awning|band|tree|shrub|hedge|fence|drive|driveway|walk|path|bed|lawn|solar|skylights?)$/;
  for (const { it } of all) { if (it.kind === 'driveway') it.kind = 'drive'; if (it.kind === 'path') it.kind = 'walk'; if (it.kind === 'photo') tell(it, 'a photo has to be settled into metres first (facade/trace.js)'); else if (!known.test(it.kind)) tell(it, `there is no such thing as ${it.kind}`); }
  const each = (re, f) => { for (const { it, view } of all) if (re.test(it.kind)) guard(it, () => f(it, view)); };
  each(/^material$/, (it) => { const n = it.name || it.flags[0], c = it.flags.find((f) => HEX.test(f)) || it.set.color, words = it.flags.filter((f) => f !== n && !HEX.test(f)), k = words.find(kindOf); if (!n || !HEX.test(c || '')) fail('a material is: material name kind #rrggbb'); if (words.length && !k) tell(it, `there is no kind of material called ${words[0]}`); const more = Object.fromEntries([['joint', it.set.mortar || it.set.joint], ['mix', it.set.mix]].filter(([, v]) => v && (HEX.test(v) || tell(it, `${v} is not a color`))).map(([q, v]) => [q, v.toLowerCase()])); named.set(n, { kind: k ? kindOf(k) : kindOf(n) || null, color: c.toLowerCase(), ...more }); });
  each(/^trim$/, (it) => { const c = it.flags.find((f) => HEX.test(f)) || it.set.color; if (!HEX.test(c || '')) fail('trim is a color'); trim = { kind: 'plain', color: c.toLowerCase() }; });
  each(/^foundation$/, (it) => { plinth = len(it, 'height', PLINTH); });
  carry(); for (const { it } of all) if (it.kind === 'porch' && !flatTop(it)) try { const [w, d] = pair(it, 'size'), [x, z] = pair(it, 'at'), b = [x, z, x + w, z + d]; leans.push({ it, poly: [[x, z], [x + w, z], [x + w, z + d], [x, z + d]], base: 0, bounds: b, roof: roofOf(it, { height: len(it, 'height') }, b) }); } catch { /* told when it is drawn */ }
  each(/^block$/, (it) => { const n = it.name || it.flags[0]; skinOf.set(n, it.set.walls === undefined ? siding : surface(it.set.walls, 'siding', siding)); plan(it); });
  for (const { it } of all) if (it.kind === 'chimney') try { const { x, z, w, d, base, top } = stackOf(it), poly = [[x, z], [x + w, z], [x + w, z + d], [x, z + d]]; stacks.push({ name: it.name || it.flags[0] || 'chimney', poly, base, roof: flatRoof(top), faces: poly.map((a, i) => { const b = poly[(i + 1) % 4], L = i % 2 ? d : w; return { name: it.name || it.flags[0] || 'chimney', a, b, n: [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], L, foot: base, top: () => top }; }) }); } catch { /* told when it is drawn */ }
  for (const p of plans) try { block(p); } catch (e) { tell(p.it, e.message); }
  if (!solids.length) throw new Error('The description has no usable blocks.' + (problems[0] ? ` Line ${problems[0].line}: ${problems[0].why}` : ''));
  each(/^porch$/, porch); each(/^bay$/, (it, view) => bay(it, view || 'front')); each(/^dormer$/, dormer); each(/^chimney$/, chimney);
  const strip = (w) => ({ ...w, at: (s, h, o) => [w.a[0] + (w.b[0] - w.a[0]) * s / w.L + w.n[0] * o, h, w.a[1] + (w.b[1] - w.a[1]) * s / w.L + w.n[1] * o] }); // a wall measured from its own corner
  const down = (w) => sunk(w.a, w.b, [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2]), footings = all.filter(({ it }) => it.kind === 'foundation');
  for (const { it } of footings) for (const w of walls) if (w.foot < 0.05) slab(strip(w), solid(it, it.set.material ? 'material' : 'color', { kind: 'plain', color: '#9a968e' }), 0, w.L, down(w), plinth, 0, 0.02);
  if (ground && !footings.length) for (const w of walls) if (w.foot < 0.05) slab(strip(w), { kind: 'block', color: '#a39e93' }, 0, w.L, down(w), w.foot, 0, 0.011);
  if (detail !== 'far') for (const w of walls) if (w.boards) for (const [p, q, e] of [[0, 0.11, 0], [w.L - 0.11, w.L, w.L]]) slab(strip(w), w.boards, p, q, w.foot, w.top(e) - 0.1, 0, 0.02);
  each(/^box$/, (it, view) => { if (view && !it.set.at) return hung(it, view); const [x, z] = pair(it, 'at'), [w, d] = pair(it, 'size'), y = len(it, 'y', 0), h = it.set.height === undefined ? len(it, 'h', undefined) : len(it, 'height'), foot = y < 0.05 ? y + beneath(x, z, w, d) : y; box(solid(it, it.set.material ? 'material' : 'color', { kind: 'plain', color: '#aaa69d' }), x, z, w, d, foot, y + h - foot, true); if (y < 0.05 && y + h < 0.7) floors.push({ x, z, w, d, base: foot, top: y + h }); });
  each(/^(windows?|doors?|garages?|garage_door|number|steps|awning|band|vents?|panels?)$/, (it, view) => hung(it, view || 'front'));
  if (ground) for (const { w, c, W, y } of doors) { // a door the ground falls away from, with nothing to stand on before it
    const [x, , z] = w.at(c, 0, 0.4); if (y > 1.6 || y - ground(x, z) < 0.24 || plans.some((Q) => inside(Q.poly, x, z)) || floors.some((f) => x > f.x - 0.05 && x < f.x + f.w + 0.05 && z > f.z - 0.05 && z < f.z + f.d + 0.05) || flights.some((f) => Math.hypot(f.x - x, f.z - z) < f.width / 2 + 0.4)) continue; stairs(w, c, W + 0.35, y, 0.8, { kind: 'plain', color: '#aaa69d' });
  } each(/^(solar|skylights?)$/, onRoof); each(/^(tree|shrub|hedge|fence|drive|walk|bed|lawn)$/, plant);

  const B = [Infinity, Infinity, -Infinity, -Infinity]; for (const s of solids) { B[0] = Math.min(B[0], s.bounds[0]); B[1] = Math.min(B[1], s.bounds[1]); B[2] = Math.max(B[2], s.bounds[2]); B[3] = Math.max(B[3], s.bounds[3]); highest = Math.max(highest, Number.isFinite(s.roof.top) ? s.roof.top : 0); }
  const cx = (B[0] + B[2]) / 2, cz = (B[1] + B[3]) / 2, surfaces = [...mesh.surfaces.values()]; for (const s of surfaces) for (let i = 0; i < s.position.length; i += 3) { s.position[i] -= cx; s.position[i + 2] += cz; }
  problems.sort((a, b) => a.line - b.line);
  const plate = all.find(({ it }) => it.kind === 'number')?.it, parts = solids.map(({ name, kind = 'deck', open = false, base, poly, roof, planes = [] }) => ({ name, kind, open, base, eave: roof.eave ?? roof.top, top: roof.top, plan: poly, type: roof.type || 'flat', axis: roof.axis ?? null, planes, height: roof.height }));
  return { surfaces, triangles: mesh.triangles, size: { width: B[2] - B[0], depth: B[3] - B[1], height: highest }, center: { x: cx, z: cz }, counts, problems, parts, openings, lamps: lit, floors, flights, plants, number: plate ? String(plate.name || plate.flags[0] || plate.set.text || '') || null : null };
}
