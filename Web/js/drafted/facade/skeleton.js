// The roof over any outline: an L, a T, a ring round a courtyard, walls at any angle. Every wall's edge of the roof is
// pushed in at the same pace, and where the edges meet is a ridge, a hip or a valley (the "straight skeleton" of the
// outline). The lines the edges leave behind at each distance in are level rings, so a roof of any section, a mansard or a
// dome, is a stack of those rings. A wall named as a gable does not move: its neighbours' slopes run on to it and stop.
//
// The edges are followed in time (one unit of time is one metre in from the eave). Nothing changes between two events:
// a corner is where two edges' lines cross, and moves straight. An event is some corners coming together, or a corner
// running into an edge elsewhere. All that happens at one moment is sorted out together from where everything then
// lies, so a symmetric plan, where many things happen at once, is no special case.
//
// Two walls a hair out of parallel (a plan drawn square, then turned and written down with a few decimals) make a corner
// that runs the length of the ridge between them in no time. Three things keep that from going wrong: two edges that
// have come to lie between the same two places close up whatever their directions say; a fast corner is given less
// time to be "at the same moment" as something else; and what is made is checked (no corner outside the outline, every
// face flat and the right way up, the faces adding up to the outline). An outline that fails the check is tried again
// with its nearly parallel walls made parallel, and `outline` in what is returned says where the walls then are.

import { inside, triangles } from './geometry.js';

const EPS = 1e-7, PAR = 1e-9, STEEP = 0.02; // closer than EPS is the same place; lines within PAR of parallel are parallel; a gablet's upright face leans this much, so that it has some area in the plan
const TRUE = [0, 1e-6, 1e-4, 1e-3]; // the outline is first taken as it is given; if that fails, walls this far from parallel (as an angle) are made parallel, a little further each time
const dot = (a, b) => a[0] * b[0] + a[1] * b[1], cross = (a, b) => a[0] * b[1] - a[1] * b[0], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const areaOf = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const turnTo = (a, b) => { const t = Math.atan2(cross(b, a), dot(b, a)); return t < PAR ? (t > -PAR ? 0 : t + 2 * Math.PI) : t > 2 * Math.PI - PAR ? 0 : t; }; // the angle clockwise from direction a to direction b, 0 to a full turn

/**
 * The walls of one ring in order, each { a, b, src, g }: repeated corners dropped, a straight run of walls made one wall
 * (when they are the same kind), a wall that doubles back on the one before cut away. `flip` turns the ring round.
 */
function wallsOf(ring, first, flip, kind, tol = PAR) {
  let W = []; ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; if (gap(a, b) > EPS) W.push({ a: [+a[0], +a[1]], b: [+b[0], +b[1]], src: first + i, g: kind(first + i) }); });
  if (flip) W = W.reverse().map((w) => ({ ...w, a: w.b, b: w.a }));
  W.forEach((w, i) => { w.b = W[(i + 1) % W.length].a; });
  for (let again = true; again && W.length > 2;) {
    again = false;
    for (let i = 0; i < W.length && !again; i++) {
      const j = (i + 1) % W.length, e = W[i], f = W[j], le = gap(e.a, e.b), lf = gap(f.a, f.b), u = [(e.b[0] - e.a[0]) / le, (e.b[1] - e.a[1]) / le], v = [(f.b[0] - f.a[0]) / lf, (f.b[1] - f.a[1]) / lf];
      if (Math.abs(cross(u, v)) > tol) continue;
      if (dot(u, v) > 0) { if (e.g.key !== f.g.key) continue; e.b = f.b; W.splice(j, 1); } else if (le > lf + EPS) { e.b = f.b; W.splice(j, 1); } else if (lf > le + EPS) { f.a = e.a; W.splice(i, 1); } else { W = W.filter((w) => w !== e && w !== f); W.forEach((w, k) => { w.b = W[(k + 1) % W.length].a; }); }
      W = W.filter((w) => gap(w.a, w.b) > EPS); again = true;
    }
  }
  return W;
}

/**
 * Makes walls that are within `tol` of parallel parallel. A plan drawn square and then turned or measured, and written
 * down with a few decimals, has walls a millionth of a turn out of true, and where two such walls close on each other
 * the corner between them runs the length of the ridge in no time: it cannot be followed. Each such wall is turned to
 * the direction of the longest of them, about its middle (or about an end, where the next wall goes nearly straight on
 * from that end, so that the corner there stays where it is), and the corners are moved to where the walls then meet.
 * A wall moves sideways by `tol` times its length at most. A wall that would come out the other way round, or much
 * shorter, is left as it was, and so are its neighbours.
 */
function trued(rings, tol) {
  const all = rings.flat(), slight = 100 * tol; for (const w of all) { w.L = gap(w.a, w.b); w.u = [(w.b[0] - w.a[0]) / w.L, (w.b[1] - w.a[1]) / w.L]; const t = Math.atan2(w.u[1], w.u[0]); w.t = t < 0 ? t + Math.PI : t >= Math.PI ? t - Math.PI : t; w.to = null; w.firm = false; }
  const groups = []; for (const w of [...all].sort((p, q) => p.t - q.t)) { const g = groups.at(-1); if (g && w.t - g[0].t <= tol) g.push(w); else groups.push([w]); }
  if (groups.length > 1 && groups[0][0].t + Math.PI - groups.at(-1)[0].t <= tol) groups[0].push(...groups.pop()); // half a turn on is the same direction
  for (const g of groups) { const lead = g.reduce((p, q) => (q.L > p.L ? q : p)); for (const w of g) if (Math.abs(cross(w.u, lead.u)) > PAR) w.to = dot(w.u, lead.u) < 0 ? [-lead.u[0], -lead.u[1]] : lead.u; }
  for (let more = all.some((w) => w.to); more;) {
    more = false; let wrong = false; const moved = [];
    for (const W of rings) {
      const n = W.length, flat = W.map((w, i) => Math.abs(cross(W[(i + n - 1) % n].u, w.u)) < slight); // whether the wall before goes nearly straight on into this one
      const lines = W.map((w, i) => { const f0 = flat[i], f1 = flat[(i + 1) % n], to = w.firm || (f0 && f1) ? null : w.to; return { to, u: to || w.u, p: f0 ? w.a : f1 ? w.b : [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2] }; });
      const pts = W.map((w, i) => { const p = lines[(i + n - 1) % n], q = lines[i]; if (flat[i] || (!p.to && !q.to)) return w.a; const k = cross(sub(q.p, p.p), q.u) / cross(p.u, q.u); return [p.p[0] + p.u[0] * k, p.p[1] + p.u[1] * k]; });
      W.forEach((w, i) => { if (dot(sub(pts[(i + 1) % n], pts[i]), w.u) > w.L / 2) return; wrong = true; for (const k of [i + n - 1, i, i + 1]) { const q = W[k % n]; if (!q.firm && lines[k % n].to) more = true; q.firm = true; } });
      moved.push(pts);
    }
    if (!wrong) { rings.forEach((W, k) => W.forEach((w, i) => { w.a = moved[k][i]; w.b = moved[k][(i + 1) % W.length]; })); return; }
  }
}

/**
 * Pushes the edges in and writes down what they leave behind. `rings` are rings of edges { a, b, w } (the inside on the
 * left; `w` is how fast the edge goes, 0 for a gable), `breaks` are the moments at which every edge starts a new band of
 * its face (a ring of the profile) or some edges change pace: { t, all, w: Map(edge -> pace), stop }. At a `stop` the
 * roof is finished flat, where what is left is one piece without a hole in it.
 * Gives { E, decks, reach }: each edge with segs[band], the pieces of the outline of that band of its face, each
 * [from, to, on] between two nodes { p, t } (`on` is the outline edge the piece lies along, if it does); the flat tops;
 * and the time of the last event.
 */
function sweep(rings, breaks) {
  const E = rings.flat(), nodes = [], decks = []; let V = [], reach = 0;
  const box = boxOf(E.map((e) => e.a)), size = Math.hypot(box[2] - box[0], box[3] - box[1]), slack = 1e-6 * (1 + size), most = 4 * E.length + 8; // nothing of a roof lies outside its outline, and its edge never has many more corners than the outline has walls
  for (const ring of rings) ring.forEach((e, k) => { e.before = ring[(k + ring.length - 1) % ring.length]; e.after = ring[(k + 1) % ring.length]; });
  E.forEach((e, i) => { const L = gap(e.a, e.b); e.i = i; e.L = L; e.u = [(e.b[0] - e.a[0]) / L, (e.b[1] - e.a[1]) / L]; e.n = [-e.u[1], e.u[0]]; e.c = dot(e.n, e.a); e.base = 0; e.tb = 0; e.band = 0; e.bands = [{ t: 0, w: e.w, off: 0 }]; e.segs = [[]]; });
  const mk = (p, t, own = false) => { // a place where lines of the roof meet; one that is already there, at the same moment, is used again
    for (let k = nodes.length - 1; !own && k >= 0 && nodes[k].t > t - 1e-9; k--) if (gap(nodes[k].p, p) < 1e-9) return nodes[k];
    if (!(p[0] > box[0] - slack && p[0] < box[2] + slack && p[1] > box[1] - slack && p[1] < box[3] + slack)) throw new Error('skeleton: the roof leaves its outline');
    const n = { id: nodes.length, p, t, same: null }; nodes.push(n); return n;
  };
  const line = (e, t) => e.c + e.base + e.w * (t - e.tb), still = (e) => e.w === 0 && e.base === 0; // where the edge's line is now; whether it is a gable wall, standing where it was built
  const add = (e, A, B, on = -1) => { if (A !== B) e.segs[e.band].push([A, B, on]); };
  const pace = (l, r) => { const d = cross(l.n, r.n); return Math.abs(d) > PAR ? [(l.w * r.n[1] - r.w * l.n[1]) / d, (l.n[0] * r.w - r.n[0] * l.w) / d] : [l.n[0] * l.w, l.n[1] * l.w]; };
  const born = (l, r, node, t) => ({ l, r, node, t0: t, p: node.p, v: pace(l, r), fix: Math.abs(cross(l.n, r.n)) > 1e-3, prev: null, next: null, k: 0 }); // a corner of the front, between the edge that comes to it and the edge that leaves it
  const at = (v, t) => { // where a corner is: where its two lines cross, or, when they are too nearly parallel for that, where it has moved to
    if (!v.fix) return [v.p[0] + v.v[0] * (t - v.t0), v.p[1] + v.v[1] * (t - v.t0)];
    const d = cross(v.l.n, v.r.n), p = line(v.l, t), q = line(v.r, t); return [(p * v.r.n[1] - q * v.l.n[1]) / d, (v.l.n[0] * q - v.r.n[0] * p) / d];
  };
  for (const ring of rings) {
    const vs = ring.map((e, k) => { const l = ring[(k + ring.length - 1) % ring.length], nd = mk(e.a, 0, true); nd.corner = [l, e]; e.from = nd; return born(l, e, nd, 0); });
    vs.forEach((v, k) => { v.next = vs[(k + 1) % vs.length]; v.next.prev = v; add(ring[k], v.node, v.next.node, ring[k].w > 0 ? ring[k].i : -1); }); V.push(...vs);
  }

  // Everything that happens at the moment t. `cands` are the events that were foreseen for it (they are made to happen
  // even if the arithmetic then puts them a hair apart), `brk` is a break that falls due.
  function settle(t, cands, brk) {
    const m = V.length, P = V.map((v) => at(v, t)), up = V.map((_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, join = (i, j) => { i = root(i); j = root(j); if (i === j) return false; up[j] = i; return true; };
    V.forEach((v, i) => { v.k = i; });
    const hits = new Map(), hit = (i, a, s) => { if (!hits.has(a)) hits.set(a, []); hits.get(a).push({ i, s }); }; // corners that have run into an edge of the front, by the corner that edge starts at
    for (const c of cands) if (c.b) join(c.a.k, c.b.k);
    for (const c of cands) { const a = c.a, b = a.next, d = b.next; if (d !== a && d.next === a && (c.b || c.v === d)) { join(a.k, b.k); join(a.k, d.k); } } // a triangle keeps its shape as it shrinks, so the first thing to happen in one is all of it closing at one place, however long and thin it is
    for (let i = 0; i < m; i++) for (let j = i + 1; j < m; j++) if (Math.abs(P[i][0] - P[j][0]) < EPS && Math.abs(P[i][1] - P[j][1]) < EPS && gap(P[i], P[j]) < EPS) join(i, j);
    for (const c of cands) if (c.v) { const a = c.a, b = a.next, s = dot(sub(P[c.v.k], P[a.k]), a.r.u), L = dot(sub(P[b.k], P[a.k]), a.r.u); if (s < EPS) join(c.v.k, a.k); else if (s > L - EPS) join(c.v.k, b.k); else hit(c.v.k, a, s); }
    for (let again = true; again;) {
      again = false;
      for (const a of V) {
        const b = a.next, f = a.r, c = line(f, t), L = dot(sub(P[b.k], P[a.k]), f.u); if (L < EPS) continue;
        for (let i = 0; i < m; i++) {
          if (Math.abs(dot(f.n, P[i]) - c) > EPS) continue; const s = dot(sub(P[i], P[a.k]), f.u); if (s < -EPS || s > L + EPS) continue;
          const ri = root(i); if (root(a.k) === ri || root(b.k) === ri) continue;
          if (s < EPS) again = join(i, a.k) || again; else if (s > L - EPS) again = join(i, b.k) || again; else hit(i, a, s);
        }
      }
    }
    const members = new Map(), pos = new Map(), ev = new Set(); // the corners at each place, where the place is, and the places where something changes
    V.forEach((v, i) => { const c = root(i); if (!members.has(c)) members.set(c, []); members.get(c).push(v); });
    for (const [c, l] of members) { const best = l.reduce((p, q) => (q.fix !== p.fix ? (q.fix ? q : p) : Math.hypot(...q.v) < Math.hypot(...p.v) ? q : p)); pos.set(c, P[best.k]); if (l.length > 1) ev.add(c); }
    const affected = (e) => !!brk && (brk.all || brk.w.has(e)); if (brk) for (const v of V) if (affected(v.l) || affected(v.r)) ev.add(root(v.k));

    // The front as it now lies: its edges from place to place, cut at the places where a corner has run into them.
    let R = [];
    for (const a of V) {
      const b = a.next, ca = root(a.k), cb = root(b.k), chain = [ca];
      for (const h of (hits.get(a) || []).map((q) => ({ c: root(q.i), s: q.s })).sort((p, q) => p.s - q.s)) if (h.c !== ca && h.c !== cb && !chain.includes(h.c)) { chain.push(h.c); ev.add(h.c); }
      chain.push(cb); for (let k = 0; k + 1 < chain.length; k++) if (chain[k] !== chain[k + 1]) R.push({ e: a.r, from: chain[k], to: chain[k + 1], nx: null, head: null, tail: null });
    }
    const nodeAt = new Map(), N = (c) => { // the node at a place; a corner born here at this very moment brings its own
      if (!nodeAt.has(c)) { const old = members.get(c).find((v) => Math.abs(v.t0 - t) < 1e-9 && gap(v.node.p, pos.get(c)) < 4 * EPS); nodeAt.set(c, old ? old.node : mk(pos.get(c), t)); ev.add(c); }
      return nodeAt.get(c);
    };
    const drop = (r) => { R.splice(R.indexOf(r), 1); };
    // At each place every edge that comes in goes on to the edge that leaves nearest on its inner side. Two that then lie
    // on each other, going opposite ways, have closed up: they end there, and the line they closed along is a ridge. An
    // edge that has caught up with a slower one along the same line (a slope reaching a gable wall) takes its place.
    let by;
    for (let guard = 0, again = true; again;) {
      if (++guard > 40 * (m + 5)) throw new Error('skeleton: the roof does not settle'); again = false;
      by = new Map(); const get = (c) => { if (!by.has(c)) by.set(c, { ins: [], outs: [] }); return by.get(c); }; for (const r of R) { get(r.to).ins.push(r); get(r.from).outs.push(r); }
      scan: for (const [c, { ins, outs }] of by) {
        if (ins.length !== outs.length) throw new Error('skeleton: the roof edge does not close');
        const all = []; for (const i of ins) for (const o of outs) all.push([turnTo([-i.e.u[0], -i.e.u[1]], o.e.u), i, o]); all.sort((p, q) => p[0] - q[0]); const used = new Set();
        for (const [, i, o] of all) {
          if (used.has(i) || used.has(o)) continue; used.add(i); used.add(o); i.nx = o;
          const x = Math.abs(cross(i.e.u, o.e.u)) < PAR, d = dot(i.e.u, o.e.u);
          if (i.e === o.e) { i.to = o.to; drop(o); ev.add(c); again = true; break scan; }
          if ((x && d < 0) || i.from === o.to) { // (two edges that run between the same two places lie on each other, however their directions are written)
            const X = i.from, Y = o.to;
            if (X === Y) { drop(i); drop(o); add(i.e, N(c), N(X), still(o.e) ? o.e.i : -1); add(o.e, N(X), N(c), still(i.e) ? i.e.i : -1); } else {
              const dx = gap(pos.get(X), pos.get(c)), dy = gap(pos.get(Y), pos.get(c));
              if (Math.abs(dx - dy) < 2 * EPS) { // the two far ends are one place after all
                for (const r of R) { if (r.from === Y) r.from = X; if (r.to === Y) r.to = X; } R = R.filter((r) => r.from !== r.to); members.get(X).push(...members.get(Y)); members.delete(Y);
                if (nodeAt.has(Y)) { if (nodeAt.has(X)) nodeAt.get(Y).same = nodeAt.get(X); else nodeAt.set(X, nodeAt.get(Y)); } ev.add(X);
              } else if (dx < dy) { R.push({ e: o.e, from: X, to: Y, nx: null, head: null, tail: null }); o.to = X; ev.add(X); } else { R.push({ e: i.e, from: X, to: Y, nx: null, head: null, tail: null }); i.from = Y; ev.add(Y); }
            }
            again = true; break scan;
          }
          if (x && d > 0 && i.e.w !== o.e.w) {
            if (i.e.w > o.e.w) { drop(o); add(i.e, N(c), N(o.to), still(o.e) ? o.e.i : -1); add(o.e, N(o.to), N(c)); i.to = o.to; } else { drop(i); add(i.e, N(c), N(i.from)); add(o.e, N(i.from), N(c), still(i.e) ? i.e.i : -1); o.from = i.from; }
            again = true; break scan;
          }
        }
      }
    }
    if (brk) for (const r of R) if (affected(r.e)) { N(r.from); N(r.to); }
    const stays = (c, l) => { const q = by.get(c); return l.length === 1 && !ev.has(c) && q && q.ins.length === 1 && q.ins[0].e === l[0].l && q.outs[0].e === l[0].r; };
    const keep = []; for (const [c, l] of members) { if (stays(c, l)) continue; const n = N(c); for (const v of l) { add(v.l, v.node, n, still(v.r) ? v.r.i : -1); add(v.r, n, v.node, still(v.l) ? v.l.i : -1); } }
    if (brk) {
      for (const r of R) if (affected(r.e)) add(r.e, N(r.to), N(r.from));
      if (brk.stop && R.length) { // what is left of the roof, as rings; if none is a hole, they are its flat top
        const loops = [], seen = new Set(); for (const r of R) { if (seen.has(r)) continue; const l = Object.assign([], { on: [] }); for (let q = r; !seen.has(q); q = q.nx) { seen.add(q); l.push(nodeAt.get(q.from)); l.on.push(still(q.e) ? q.e.i : -1); } loops.push(l); }
        if (loops.every((l) => areaOf(l.map((n) => n.p)) > 0)) { decks.push(...loops.map((l) => ({ nodes: l, on: l.on, t }))); V = []; return; }
      }
      for (const e of E) if (affected(e)) { const off = line(e, t) - e.c; e.base = off; e.tb = t; if (brk.w.has(e)) e.w = brk.w.get(e); e.band++; e.bands.push({ t, w: e.w, off }); e.segs.push([]); }
      for (const r of R) if (affected(r.e)) add(r.e, N(r.from), N(r.to), r.e.w > 0 && r.e.base === 0 ? r.e.i : -1);
    }
    for (const [c, l] of members) {
      const q = by.get(c); if (stays(c, l)) { q.ins[0].head = q.outs[0].tail = l[0]; keep.push(l[0]); continue; }
      if (q) for (const i of q.ins) { const v = born(i.e, i.nx.e, nodeAt.get(c), t); i.head = i.nx.tail = v; keep.push(v); }
    }
    for (const r of R) { r.tail.next = r.head; r.head.prev = r.tail; }
    V = keep;
  }

  let t = 0, bi = 0; settle(0, [], null); // corners that touch something before anything has moved
  for (let guard = 0; V.length; guard++) {
    if (guard > 12 * E.length * (breaks.length + 1) + 50 || V.length > most) throw new Error('skeleton: the roof does not come to an end');
    const P = V.map((v) => at(v, t)); V.forEach((v, i) => { v.k = i; }); let cands = [], te = Infinity;
    // What is foreseen within a billionth of the first thing to happen is taken to happen with it. For a corner that goes
    // fast (one between two edges that are nearly parallel) that is too long: in it the corner passes places that are well apart.
    const found = [], fast = (...vs) => Math.max(1, ...vs.map((v) => Math.hypot(...v.v))), want = (x, c, speed) => { c.x = x; c.slack = Math.min(1e-9, 1e-8 / speed); found.push(c); if (x < te) te = x; };
    for (const a of V) { // an edge of the front shrinking to nothing
      const b = a.next, L = dot(sub(P[b.k], P[a.k]), a.r.u), rate = dot(sub(b.v, a.v), a.r.u); if (rate < -1e-12) want(t + Math.max(L, 0) / -rate, { a, b }, fast(a, b));
    }
    for (const a of V) { // a corner running into an edge elsewhere
      const b = a.next, f = a.r, c = line(f, t);
      for (const v of V) {
        if (v === a || v === b) continue; const D = dot(f.n, P[v.k]) - c, dD = dot(f.n, v.v) - f.w; if (dD > -1e-12 || D < -EPS) continue;
        if (D < EPS && v.t0 === t && ((a.t0 === t && a.node === v.node) || (b.t0 === t && b.node === v.node))) continue; // they have just been sorted out at this place, and are parting
        const dt = Math.max(D, 0) / -dD, x = t + dt; if (x > te + 1e-9) continue;
        const q = [P[v.k][0] + v.v[0] * dt, P[v.k][1] + v.v[1] * dt], qa = [P[a.k][0] + a.v[0] * dt, P[a.k][1] + a.v[1] * dt], s = dot(sub(q, qa), f.u), L = dot(sub(P[b.k], P[a.k]), f.u) + dot(sub(b.v, a.v), f.u) * dt;
        if (s > -EPS && s < L + EPS) want(x, { v, a }, fast(v, a, b));
      }
    }
    cands = found.filter((c) => c.x - te < c.slack);
    const tb = bi < breaks.length ? breaks[bi].t : Infinity; if (te === Infinity && tb === Infinity) break;
    if (tb <= te + 1e-9) { const brk = breaks[bi++]; t = Math.max(t, tb); settle(t, tb > te - 1e-9 ? cands : [], brk); if (V.length && (brk.w.size || brk.stop)) settle(t, [], null); } else { t = te; settle(t, cands, null); }
    reach = t;
  }
  if (V.length) { // edges that will never meet (every wall left is a gable): a flat top between them
    const seen = new Set(), still_ = (e) => (still(e) ? e.i : -1);
    for (const v of V) if (Math.abs(v.t0 - t) > 1e-9) { const n = mk(at(v, t), t); add(v.l, v.node, n, still_(v.r)); add(v.r, n, v.node, still_(v.l)); v.node = n; }
    for (const v of V) { if (seen.has(v)) continue; const l = [], on = []; for (let q = v; !seen.has(q); q = q.next) { seen.add(q); l.push(q.node); on.push(still_(q.r)); add(q.r, q.next.node, q.node); } if (areaOf(l.map((n) => n.p)) > 1e-9) decks.push({ nodes: l, on, t }); }
  }
  return { E, decks, reach };
}

const real = (n) => { while (n.same) n = n.same; return n; }; // two nodes found to be one place stand for each other
/** The closed rings a set of [from, to, on] pieces makes, each a list of { n, on }: a node and what the piece after it lies along. `flat` gives a node's place in the plane the rings lie in. */
function chain(segs, flat = (n) => n.p) {
  const S = [], open = new Map();
  for (const [a, b, on] of segs) { const A = real(a), B = real(b); if (A === B) continue; const back = `${B.id},${A.id}`, l = open.get(back); if (l && l.length) { S[l.pop()] = null; continue; } const key = `${A.id},${B.id}`; if (!open.has(key)) open.set(key, []); open.get(key).push(S.length); S.push({ A, B, on, used: false }); }
  const from = new Map(); for (const s of S) if (s) { if (!from.has(s.A)) from.set(s.A, []); from.get(s.A).push(s); }
  const loops = [];
  for (const s0 of S) {
    if (!s0 || s0.used) continue; const loop = [];
    for (let s = s0; s && !s.used;) {
      s.used = true; loop.push({ n: s.A, on: s.on }); const l = (from.get(s.B) || []).filter((q) => !q.used); if (s.B === s0.A || !l.length) { if (s.B !== s0.A) throw new Error('skeleton: a face of the roof does not close'); break; }
      const back = sub(flat(s.A), flat(s.B)); s = l.length === 1 ? l[0] : l.map((q) => [turnTo(back, sub(flat(q.B), flat(q.A))) || 7, q]).sort((p, q) => p[0] - q[0])[0][1];
    }
    if (loop.length > 2 && Math.abs(areaOf(loop.map((q) => flat(q.n)))) > 1e-13) loops.push(loop);
  }
  return loops;
}

// ---- flat polygons: cutting one by another, and putting pieces back together
function convexParts(p) { // a polygon (the inside on its left) as a few pieces with no inward corner
  const n = p.length, bulges = (q) => q.every((a, i) => cross(sub(q[(i + 1) % q.length], a), sub(q[(i + 2) % q.length], q[(i + 1) % q.length])) > -1e-12); if (bulges(p)) return [p];
  let parts = triangles(p).map((t) => t.map((i) => p[i]));
  for (let again = true; again;) {
    again = false;
    find: for (let x = 0; x < parts.length; x++) for (let y = x + 1; y < parts.length; y++) {
      const A = parts[x], B = parts[y];
      for (let i = 0; i < A.length; i++) for (let j = 0; j < B.length; j++) {
        if (A[i] !== B[(j + 1) % B.length] || A[(i + 1) % A.length] !== B[j]) continue;
        const M = []; for (let k = 1; k <= A.length; k++) M.push(A[(i + k) % A.length]); for (let k = 2; k < B.length; k++) M.push(B[(j + k) % B.length]);
        if (M.length <= n && bulges(M)) { parts[x] = M; parts.splice(y, 1); again = true; break find; }
      }
    }
  }
  return parts;
}
function cut(S, p, q) { // the part of S on the left of the line from p to q
  const L = gap(p, q); if (L < 1e-12 || !S.length) return S; const nx = -(q[1] - p[1]) / L, nz = (q[0] - p[0]) / L, f = (r) => (r[0] - p[0]) * nx + (r[1] - p[1]) * nz, out = [];
  S.forEach((a, i) => { const b = S[(i + 1) % S.length], u = f(a), v = f(b); if (u >= -1e-9) out.push(a); if ((u > 1e-9 && v < -1e-9) || (u < -1e-9 && v > 1e-9)) { const k = u / (u - v); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } });
  return out;
}
function neat(p) { // a polygon without the corners a hair from the one before, and without spikes a hair wide: the line through two corners that close can point anywhere, and a spike with no width cannot be cut into triangles
  let q = [...p];
  for (let again = true; again && q.length > 3;) {
    again = false;
    for (let i = 0; i < q.length && q.length > 3; i++) {
      const a = q[(i + q.length - 1) % q.length], b = q[i], c = q[(i + 1) % q.length], u = sub(b, a), v = sub(c, b), lu = Math.hypot(...u), lv = Math.hypot(...v);
      if (lu < 1e-6 || (dot(u, v) < 0 && Math.abs(cross(u, v)) < 2e-6 * Math.max(lu, lv))) { q.splice(i, 1); i--; again = true; }
    }
  }
  return q.length > 2 && Math.abs(areaOf(q)) > 1e-9 ? q : p;
}
const boxOf = (p) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const q of p) { if (q[0] < b[0]) b[0] = q[0]; if (q[1] < b[1]) b[1] = q[1]; if (q[0] > b[2]) b[2] = q[0]; if (q[1] > b[3]) b[3] = q[1]; } return b; };
const apart = (a, b) => a[0] > b[2] + 1e-9 || b[0] > a[2] + 1e-9 || a[1] > b[3] + 1e-9 || b[1] > a[3] + 1e-9;
function join(polys, corners) { // pieces that lie edge to edge, as the outlines of what they cover together; null when they do not fit
  const pts = [], id = (p) => { for (let i = 0; i < pts.length; i++) if (Math.abs(pts[i][0] - p[0]) < 1e-7 && Math.abs(pts[i][1] - p[1]) < 1e-7) return i; pts.push(p); return pts.length - 1; };
  const kept = new Set(corners.map(id)), E = new Map(), rings = polys.map((p) => p.map(id)), link = (a, b) => { if (a === b) return; if (E.has(`${b},${a}`)) E.delete(`${b},${a}`); else E.set(`${a},${b}`, [a, b]); };
  for (const I of rings) I.forEach((a, k) => { // an edge is taken in the lengths its neighbours' corners cut it into, so that it meets them piece for piece
    const b = I[(k + 1) % I.length], d = sub(pts[b], pts[a]), L = Math.hypot(...d); if (a === b || L < 1e-12) return;
    const on = []; for (let c = 0; c < pts.length; c++) { if (c === a || c === b) continue; const q = sub(pts[c], pts[a]), t = dot(q, d) / L; if (t > 1e-7 && t < L - 1e-7 && Math.abs(cross(q, d)) / L < 1e-7) on.push([t, c]); }
    let from = a; for (const [, c] of on.sort((x, y) => x[0] - y[0])) { link(from, c); from = c; } link(from, b);
  });
  const from = new Map(); for (const [a, b] of E.values()) { if (!from.has(a)) from.set(a, []); from.get(a).push(b); }
  const out = [];
  for (const [a0, l0] of from) while (l0.length) {
    const loop = [a0]; let prev = a0, cur = l0.pop();
    for (let guard = 0; cur !== a0; guard++) {
      const l = from.get(cur); if (!l || !l.length || guard > 4000) return null; loop.push(cur);
      const back = sub(pts[prev], pts[cur]), k = l.length === 1 ? 0 : l.map((b, x) => [turnTo(back, sub(pts[b], pts[cur])) || 7, x]).sort((p, q) => p[0] - q[0])[0][1]; prev = cur; cur = l.splice(k, 1)[0];
    }
    const poly = loop.filter((b, k) => { const a = loop[(k + loop.length - 1) % loop.length], c = loop[(k + 1) % loop.length]; return kept.has(b) || Math.abs(cross(sub(pts[b], pts[a]), sub(pts[c], pts[b]))) > 1e-9; }).map((b) => pts[b]);
    if (poly.length > 2 && Math.abs(areaOf(poly)) > 1e-9) out.push(poly);
  }
  return out;
}

/** The outline edges whose outer side faces the direction `dir` (to within about 45 degrees): the ends of a ridge that runs that way. */
export function facing(poly, dir, within = 0.7) {
  const s = Math.sign(areaOf(poly)) || 1, l = Math.hypot(...dir) || 1, out = [];
  poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], L = gap(a, b); if (L > EPS && s * ((b[1] - a[1]) * dir[0] - (b[0] - a[0]) * dir[1]) / L / l > within) out.push(i); });
  return out;
}
/**
 * The outline edges that are the ends of a ridge running the way `dir` points: those whose outer side faces along the
 * ridge more than across it. In an outline turned half a right angle every wall faces both alike, and which side of
 * even a wall falls is then chance, so there (within a degree or so) the walls are taken in two lots, those that face
 * forward and to the left or back and to the right, and the rest: the lot with less wall in it is the ends, as a ridge
 * runs the long way of a house, and the first lot when there is nothing to choose. Of a rectangle's four walls two
 * opposite ones are taken, however it is turned.
 */
export function gableEnds(poly, dir) {
  const s = Math.sign(areaOf(poly)) || 1, l = Math.hypot(...dir) || 1, a = [dir[0] / l, dir[1] / l], W = [];
  poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], L = gap(p, q); if (L <= EPS) return; const n = [s * (q[1] - p[1]) / L, -s * (q[0] - p[0]) / L], k = dot(n, a), j = cross(a, n); W.push({ i, L, d: Math.abs(k) - Math.abs(j), lot: k * j > 0 ? 0 : 1 }); });
  const even = W.some((w) => Math.abs(w.d) < 0.02) ? W.filter((w) => Math.abs(w.d) < 0.04) : [], run = [0, 1].map((m) => even.reduce((t, w) => t + (w.lot === m ? w.L : 0), 0)), take = run[1] > 0 && run[1] < run[0] - 1e-6 ? 1 : 0; // (once any wall is that close, all within twice as far go by lot, so that walls drawn parallel are not parted)
  return W.filter((w) => (even.includes(w) ? w.lot === take : w.d > 0)).map((w) => w.i);
}

/**
 * The walls of an outline as they stand, a straight run of walls written in pieces being one wall: each { edges, n, L, out },
 * `edges` the numbers of its pieces (edge i runs from corner i to corner i + 1), `n` the way its outer side faces, `L` its
 * length, and `out` whether it stands between two outward corners. Only such a wall can be a gable end without rising
 * above the roof beside it.
 */
export function wallRuns(poly) {
  const s = Math.sign(areaOf(poly)) || 1, n = poly.length, E = [];
  poly.forEach((a, i) => { const b = poly[(i + 1) % n], L = gap(a, b); if (L > EPS) E.push({ i, L, u: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] }); });
  const bend = (e, f) => s * cross(e.u, f.u), straight = (e, f) => Math.abs(cross(e.u, f.u)) < 1e-6 && dot(e.u, f.u) > 0, m = E.length; // (bend > 0: the corner between two walls points out of the building)
  if (m < 3) return [];
  const first = E.findIndex((e, k) => !straight(E[(k + m - 1) % m], e)), runs = []; if (first < 0) return [];
  for (let k = 0; k < m; k++) { const e = E[(first + k) % m], last = runs.at(-1); if (k && straight(E[(first + k - 1) % m], e)) { last.edges.push(e.i); last.L += e.L; } else runs.push({ edges: [e.i], n: [s * e.u[1], -s * e.u[0]], L: e.L, u: e.u }); }
  return runs.map((r, k) => ({ edges: r.edges, n: r.n, L: r.L, out: s * cross(runs[(k + runs.length - 1) % runs.length].u, r.u) > 1e-6 && s * cross(r.u, runs[(k + 1) % runs.length].u) > 1e-6 }));
}
/**
 * The walls a ridge of the roof runs into: where a hipped roof has the small slope at the end of each ridge, and a gabled
 * one its gables. The roof is raised with every wall sloping. A wall is an end when it stands between two outward corners,
 * its slope comes to one point at its top with no ridge along a third of it or more, and from that point a ridge runs on: a line of the roof that is level or
 * nearly so (a hip or a valley climbs at more than half the pace of the roof; what runs on from the top of a corner cut
 * off is a hip, so that is no end). The ridge must be the roof's highest, or as long as the end's slope is deep: the
 * wall beside a recess in a front is no end, though a short ridge runs back from it, and neither is a wing less than
 * half as deep as it is wide. And a wall along which the ridge of another end runs is a side of that wing's roof, not an
 * end, whatever comes to it elsewhere. A roof that comes to a point over the middle (a square, an octagon) has no
 * ridge, and so no ends; nor has one whose ridge runs all the way round a courtyard. Gives the numbers of the outline's
 * edges, every piece of a wall that is written in pieces. Throws as skeletonRoof does.
 */
export function hipEnds(poly, holes = []) {
  const { faces, top: high } = skeletonRoof(poly, { eave: 0, pitch: 1, holes }), same = (p, q) => Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[2] - q[2]) < 1e-6, lines = [];
  const level = (p, q) => Math.abs(p[1] - q[1]) < 0.5 * Math.hypot(p[0] - q[0], p[2] - q[2]), far = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]);
  for (const f of faces) f.points.forEach((p, i) => { const q = f.points[(i + 1) % f.points.length]; if (!same(p, q)) lines.push([p, q]); });
  const ridge = (from, to) => { // a ridge from one place of the roof through the next and straight on, as the pieces it is made of
    const out = [[from, to]];
    for (let guard = 0; guard < lines.length; guard++) { const [a, b] = out.at(-1), next = lines.find(([p, q]) => same(p, b) && !same(q, a) && level(p, q) && ((q[0] - p[0]) * (b[0] - a[0]) + (q[2] - p[2]) * (b[2] - a[2])) > 0.999 * far(p, q) * far(a, b)); if (!next) break; out.push(next); }
    return out;
  };
  const ends = [];
  for (const w of wallRuns(poly)) {
    const mine = faces.filter((f) => w.edges.includes(f.edge)); if (!w.out || mine.length !== 1) continue;
    const pts = mine[0].points, n = pts.length, top = Math.max(...pts.map((p) => p[1])), k = pts.findIndex((p) => p[1] > top - 1e-6), apex = pts[k], beside = [pts[(k + n - 1) % n], pts[(k + 1) % n]];
    if (pts.some((p) => p[1] > top - 1e-6 && !same(p, apex)) || pts.reduce((t, p, i) => { const q = pts[(i + 1) % n]; return t + (p[1] > 1e-6 && Math.abs(p[1] - q[1]) < 1e-6 ? far(p, q) : 0); }, 0) > w.L / 3) continue; // level along its top, or a ridge runs along a third of it or more: this is a side of the roof
    const on = lines.filter(([p, q]) => same(p, apex) && !beside.some((c) => same(c, q)) && level(p, q)).map(([p, q]) => ridge(p, q)).find((r) => top > high - 1e-6 || r.reduce((t, l) => t + far(...l), 0) > top - 1e-6);
    if (on) ends.push({ w, pts, on });
  }
  const along = (e, o) => o.on.some(([p, q]) => e.pts.some((a, i) => { const b = e.pts[(i + 1) % e.pts.length]; return (same(a, p) && same(b, q)) || (same(a, q) && same(b, p)); }));
  return ends.filter((e) => !ends.some((o) => o !== e && along(e, o))).flatMap((e) => e.w.edges);
}

/** A flat shape less the courtyards `holes`, as one or more pieces: what a roof that knows nothing of courtyards is to draw of each of its pieces. */
export function without(poly, holes = []) {
  let pieces = [poly];
  for (const h of holes) for (const c of convexParts(areaOf(h) < 0 ? [...h].reverse() : h)) {
    const box = boxOf(c), next = [];
    for (const p of pieces) {
      if (apart(boxOf(p), box)) { next.push(p); continue; }
      const out = []; let rest = p; c.forEach((a, i) => { const b = c[(i + 1) % c.length], off = cut(rest, b, a); if (off.length > 2 && Math.abs(areaOf(off)) > 1e-9) out.push(off); rest = cut(rest, a, b); });
      if (rest.length > 2 && Math.abs(areaOf(rest)) > 1e-9) next.push(...out); else next.push(p); // (a piece the courtyard does not reach stays whole)
    }
    pieces = next;
  }
  return pieces;
}

/**
 * A roof over the outline `poly` ([x, z] corners, either way round), its eaves level all round.
 *   eave       height of the eaves (with a profile: the profile's height at the wall)
 *   pitch      rise per metre in; or
 *   peak       height of the top. With a pitch as well, the roof is cut off flat at `peak` if it would go higher (a deck hip)
 *   profile    instead: [[metres in from the eave, height], ...] as geometry.js profilePoints gives, swept round every side
 *              (a mansard, a dome); flat beyond its last point. Or a function of how far in the roof reaches, giving that.
 *   gables     outline edges that stand upright instead of sloping. Edge i runs from corner i to corner i + 1; the edges
 *              of the holes are numbered on after the outline's. { edge, upto } is upright only up to that height and
 *              sloped above it (a clipped gable); { edge, above } slopes up to that height and is upright above (a gablet).
 *              { edge, clip } and { edge, gablet } are the same, measured down from the top of the roof.
 *   holes      courtyards: more outlines, inside the first
 *   overhang   how far the roof stands out beyond the walls, carrying on down (or, past a gable, straight out) as it goes
 * Gives what geometry.js's roofs give: height(x, z), top, pieces(poly) (the flat pieces of the roof over `poly`, each
 * { poly, height }), breaks(a, b) (where along a line the roof changes slope). And: along(a, b), the top of the wall
 * under a line or the edge of the roof along it, right even where the roof steps; eave, reach (metres in to the
 * innermost point), outline and holes as they were used (the inside on the left of the outline, repeated corners and
 * corners in a straight wall gone, and walls a hair out of parallel made parallel if the roof could not be made
 * without: then by a hundredth of a millimetre or so, never more than a thousandth of a wall's length), faces, each { edge, poly, points, plane, fall } with points
 * [x, y, z], plane [a, b, c] (y = a*x + b*z + c) and fall, the way water runs off it, and uprights, the gables' faces,
 * each { edge, points, beyond }: `beyond` are the parts that do not stand on their own wall, which are still to draw.
 * Throws an error that begins `skeleton: ` for an outline no roof can be made over (one that crosses itself).
 */
export function skeletonRoof(poly, how = {}) {
  let first;
  for (const tol of TRUE) try { return raised(poly, how, tol); } catch (e) { if (!/^skeleton: /.test(e.message)) throw e; first ??= e; } // the outline could not be followed: once more, with walls further from parallel taken as parallel
  throw first;
}
function raised(poly, { eave, peak, pitch, profile, gables = [], holes = [], overhang = 0 }, tol) {
  const want = new Map(); for (const g of gables) want.set(typeof g === 'number' ? g : g.edge, typeof g === 'number' ? {} : g);
  const kind = (i) => { const g = want.get(i); return g ? { ...g, key: `g${g.upto ?? ''}/${g.above ?? ''}/${g.clip ?? ''}/${g.gablet ?? ''}`, hip: g.above !== undefined || g.gablet !== undefined } : { key: '' }; }; // `hip`: it begins as a slope
  let first = 0; const rings = [poly, ...holes].map((r, k) => { const W = wallsOf(r, first, k ? areaOf(r) > 0 : areaOf(r) < 0, kind, Math.max(PAR, tol)); first += r.length; return W; }).filter((W, k) => { if (W.length > 2 && Math.abs(areaOf(W.map((w) => w.a))) > 1e-9) return true; if (!k) throw new Error('the outline of a roof needs three corners that are not in a line'); return false; });
  if (tol > 0) trued(rings, tol);
  const fresh = (w) => rings.map((W) => W.map((q) => ({ a: q.a, b: q.b, src: q.src, g: q.g, w: w(q.g) })));
  const tall = rings.flat().some((q) => q.g.upto !== undefined || q.g.hip), down = rings.flat().some((q) => q.g.clip !== undefined || q.g.gablet !== undefined);
  const far = typeof profile === 'function' || down || (!profile && pitch === undefined && tall) ? sweep(fresh((g) => (g.key && !g.hip ? 0 : 1)), []).reach : 0; // how far in the roof reaches with its gables whole
  if (typeof profile === 'function') profile = profile(far);
  if (!profile && eave === undefined) throw new Error('a roof needs the height of its eave');

  // The section: height by metres in from the eave. Beyond `stop` it is flat.
  let P = null, stop = Infinity;
  const section = (s, end) => [[0, eave], [end, eave + s * end]], upTo = (R) => (R > 1e-9 ? [[0, eave], [R, peak ?? eave + R / 2]] : [[0, eave], [1, eave]]); // by pitch; or up to the peak (to exactly that height) at the innermost place
  if (profile) { P = [...profile].map((p) => [+p[0], +p[1]]).sort((a, b) => a[0] - b[0]); for (let i = 1; i < P.length; i++) if (P[i][0] < P[i - 1][0] + 0.01) P[i][0] = P[i - 1][0] + 0.01; if (P.length < 2 || !P.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]))) throw new Error('a profile needs two points or more'); stop = P.at(-1)[0]; }
  else if (pitch !== undefined) { if (peak !== undefined && pitch > 1e-9 && peak > eave) stop = (peak - eave) / pitch; P = section(pitch, Number.isFinite(stop) ? stop : 1); }
  else if (far) P = upTo(far);
  const at = (t) => { let i = 0; while (i < P.length - 2 && t > P[i + 1][0]) i++; return t >= P.at(-1)[0] && Number.isFinite(stop) ? P.at(-1)[1] : t === P[i + 1][0] ? P[i + 1][1] : P[i][1] + (P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]) * (t - P[i][0]); };
  const slopeAt = (t) => { if (Number.isFinite(stop) && t >= stop - 1e-12) return 0; let i = 0; while (i < P.length - 2 && t >= P[i + 1][0] - 1e-12) i++; return (P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]); };
  const when = (y) => { if (at(0) >= y) return 0; for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]]; if (b[0] > 0 && b[1] >= y && b[1] > a[1]) { const t = a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]); if (t > 0) return t; } } const [a, b] = P.slice(-2), k = (b[1] - a[1]) / (b[0] - a[0]); return !Number.isFinite(stop) && k > 0 ? b[0] + (y - b[1]) / k : Infinity; }; // how far in the roof first reaches a height

  const brk = new Map(), due = (t) => { const k = Math.round(t * 1e9); if (!brk.has(k)) brk.set(k, { t, all: false, w: new Map(), stop: false }); return brk.get(k); };
  if (P) { for (const p of P.slice(1, -1)) if (p[0] > 1e-9) due(p[0]).all = true; if (Number.isFinite(stop) && stop > 1e-9) Object.assign(due(stop), { all: true, stop: true }); }
  const turns = (g) => (g.hip ? when(g.above ?? at(far) - g.gablet) : g.upto !== undefined || g.clip !== undefined ? when(g.upto ?? at(far) - g.clip) : Infinity); // how far in a gable changes between upright and sloping
  const live = fresh((g) => (!g.key ? 1 : g.hip ? (turns(g) > 0 ? 1 : 0) : turns(g) === 0 ? 1 : 0));
  for (const e of live.flat()) { const t = e.g.key ? turns(e.g) : 0; if (t > 0 && Number.isFinite(t) && t < stop) due(t).w.set(e, e.g.hip ? STEEP : 1); }
  const { E, decks, reach } = sweep(live, [...brk.values()].sort((a, b) => a.t - b.t));
  P ??= upTo(reach);
  const H = at(0);

  // The faces: each band of each edge's face is flat, and so is each top.
  const faces = [], flat = (h) => [0, 0, h];
  for (const e of E) e.segs.forEach((segs, k) => {
    const b = e.bands[k]; if (!(b.w > 0)) return; const s = slopeAt(b.t), plane = [s * e.n[0] / b.w, s * e.n[1] / b.w, at(b.t) - s * (e.c + b.off) / b.w];
    for (const loop of chain(segs)) faces.push({ edge: e.src, e, plane, loop });
  });
  for (const d of decks) { const loop = d.nodes.map((n, i) => ({ n: real(n), on: d.on[i] })).filter((q, i, l) => q.n !== l[(i + 1) % l.length].n); if (loop.length > 2) faces.push({ edge: -1, e: null, plane: flat(at(d.t)), loop }); }
  // A gable's face stands upright: seen from above it is a line. Where that line runs on past the end of its own wall
  // (a gable wall beside an inward corner rises above the roof next to it), there is wall to draw that no outline has.
  const uprights = [];
  for (const e of E) e.segs.forEach((segs, k) => {
    if (e.bands[k].w > 0) return; const s0 = dot(e.a, e.u), s1 = dot(e.b, e.u), side = (n) => [dot(n.p, e.u), at(n.t)], lift = ([s, y]) => [e.a[0] + e.u[0] * (s - s0), y, e.a[1] + e.u[1] * (s - s0)];
    for (const loop of chain(segs, side)) { const flat = loop.map((q) => side(q.n)), beyond = [cut(flat, [s0, 0], [s0, 1]), cut(flat, [s1, 1], [s1, 0])].map((p) => p.filter((q, i) => gap(q, p[(i + 1) % p.length]) > 1e-9)).filter((p) => p.length > 2 && Math.abs(areaOf(p)) > 1e-9); uprights.push({ edge: e.src, points: loop.map((q) => [q.n.p[0], at(q.n.t), q.n.p[1]]), beyond: beyond.map((p) => p.map(lift)) }); }
  });
  const on = (f, x, z) => f.plane[0] * x + f.plane[1] * z + f.plane[2];
  for (const f of faces) { f.poly = f.loop.map((q) => q.n.p); f.box = boxOf(f.poly); f.points = f.loop.map((q) => [q.n.p[0], at(q.n.t), q.n.p[1]]); const g = Math.hypot(f.plane[0], f.plane[1]); f.fall = g > 1e-9 ? [-f.plane[0] / g, -f.plane[1] / g] : null; }
  const top = Math.max(H, ...faces.flatMap((f) => f.points.map((p) => p[1])));
  // A roof that came out wrong is not given: every face must be flat and the right way up, and together they must cover the outline once.
  const ground = rings.reduce((s, W) => s + areaOf(W.map((w) => w.a)), 0); let covered = 0;
  for (const f of faces) { const A = areaOf(f.poly); covered += A; if (!(A > 0) || f.points.some((p) => !(Math.abs(on(f, p[0], p[2]) - p[1]) < 1e-6))) throw new Error('skeleton: a face of the roof is not flat, or is inside out'); }
  if (!(Math.abs(covered - ground) < 1e-6 * Math.max(1, ground))) throw new Error('skeleton: the faces of the roof do not cover the outline once');

  // The roof beyond the walls: every piece of a face's outline that lies along the outline of the building is moved out,
  // its ends along the lines the hips, valleys and ridges would take if they ran on, so that neighbours still meet.
  const met = new Map(); for (const f of faces) f.loop.forEach((q, i) => { const r = f.loop[(i + 1) % f.loop.length]; for (const [a, b] of [[q.n, r.n], [r.n, q.n]]) { if (!met.has(a)) met.set(a, []); met.get(a).push(b); } });
  const grown = new Map();
  const inward = (a, b) => cross(a.u, b.u) < 0; // whether the corner between two walls points into the building
  const lean = (a, b) => { const c = Math.sqrt(Math.max(1 + dot(a.n, b.n), 1e-9) / 2); return Math.sqrt(Math.max(0, 1 - c * c)) / c; }; // how far along a wall its corner's mitre goes, for each metre out
  const outward = (n, g, D) => { // where a point of the outline goes when the roof stands out by D: one place, or at a very sharp corner two, so that the roof there ends blunt
    const end = n.corner && n.corner.includes(g) ? n : gap(n.p, g.a) < EPS ? g.from : gap(n.p, g.b) < EPS ? g.after.from : null; // at an end of the wall, whenever the roof came to it
    if (end) {
      const [l, r] = end.corner, d = Math.max(1 + dot(l.n, r.n), 1e-9), c = Math.sqrt(d / 2), b = [-(l.n[0] + r.n[0]) / (2 * c), -(l.n[1] + r.n[1]) / (2 * c)], to = (k) => [n.p[0] + b[0] * k, n.p[1] + b[1] * k];
      if (inward(l, r)) { const t = lean(l, r), room = (x, a, b) => (inward(a, b) ? x.L / (D * (t + lean(a, b))) : (x.L / D + Math.min(lean(a, b), 3.2)) / Math.max(t, 1e-12)); return [to(D / c * Math.min(1, room(l, l.before, l), room(r, r, r.after)))]; } // in a recess: no further out than where the wall beside it would be all used up
      if (c >= 0.3125) return [to(D / c)];
      const C = to(3.2 * D), k = D - 3.2 * D * c, ql = [C[0] - l.n[0] * k, C[1] - l.n[1] * k], qr = [C[0] - r.n[0] * k, C[1] - r.n[1] * k]; return g === l ? [ql, C] : [C, qr];
    }
    let best = null; for (const m of met.get(n) || []) { const L = gap(m.p, n.p); if (L < 1e-9) continue; const d = [(m.p[0] - n.p[0]) / L, (m.p[1] - n.p[1]) / L], k = dot(d, g.n); if (k > 0.2 && (!best || k > best.k)) best = { d, k }; }
    return [best ? [n.p[0] - best.d[0] * D / best.k, n.p[1] - best.d[1] * D / best.k] : [n.p[0] - g.n[0] * D, n.p[1] - g.n[1] * D]];
  };
  // A face's edge along a gable wall is an edge of the roof only as far as that wall goes. Where the gable's line runs on
  // inside the building (beside an inward corner, where it rises above a lower roof) the roofs on both sides come up to it.
  const edged = (f) => f.loop.flatMap((q, i) => {
    const g = q.on >= 0 ? E[q.on] : null; if (!g) return [q]; const r = f.loop[(i + 1) % f.loop.length], a = dot(sub(q.n.p, g.a), g.u), b = dot(sub(r.n.p, g.a), g.u), lo = Math.min(a, b), hi = Math.max(a, b);
    if (lo > -EPS && hi < g.L + EPS) return [q]; if (hi < EPS || lo > g.L - EPS) return [{ n: q.n, on: -1 }];
    const ends = [[0, g.from], [g.L, g.after.from]].filter(([s]) => s > lo + EPS && s < hi - EPS).sort((x, y) => (a < b ? x[0] - y[0] : y[0] - x[0])), stops = [[a, q.n], ...ends, [b, r.n]];
    return stops.slice(0, -1).map(([s, n], k) => { const mid = (s + stops[k + 1][0]) / 2; return { n, on: mid > 0 && mid < g.L ? q.on : -1 }; });
  });
  // Beyond each wall the roof has a strip: the wall moved out, and cut off at each end along the line its corner takes.
  // The faces that come to a gable wall share its strip between them: the line between two neighbours runs straight on
  // (it is where their two planes meet), and where two such lines cross, the face between them has come to a point and
  // the faces either side of it go on from there along the line where their planes meet.
  const shares = new Map();
  const share = (g, D) => {
    const key = `${g.i}/${D}`; if (shares.has(key)) return shares.get(key); const got = new Map(); shares.set(key, got);
    const o = [-g.n[0], -g.n[1]], far = 4 * D + 1, S = [g.a, ...outward(g.from, g, D), ...outward(g.after.from, g, D), g.b], P = [];
    for (const f of faces) (f.edged ??= edged(f)).forEach((q, k, l) => { if (q.on === g.i) P.push({ f, a: q.n, b: l[(k + 1) % l.length].n, lc: null, rc: null }); });
    if (!P.length) return got; P.sort((x, y) => dot(sub(x.a.p, y.a.p), g.u));
    const end = (n) => (n.corner && n.corner.includes(g)) || gap(n.p, g.a) < EPS || gap(n.p, g.b) < EPS, out = (p, d, h) => [p[0] + d[0] * h, p[1] + d[1] * h];
    const slant = (n, l, r) => { // which way the line between two faces goes from here: [along the wall, out from it], one metre out
      const k = [l.plane[0] - r.plane[0], l.plane[1] - r.plane[1]], len = Math.hypot(...k); let d = len > 1e-9 ? [-k[1] / len, k[0] / len] : null; if (d && dot(d, o) < 0) d = [-d[0], -d[1]];
      if (!d || dot(d, o) < 0.2) { if (!n) return 0; d = sub(outward(n, g, D)[0], n.p); } return dot(d, g.u) / dot(d, o);
    };
    let B = [];
    P.forEach((x, j) => { // each piece's two sides, from the wall outwards; a side that is the end of the wall is left wide open, for the strip to end it
      const before = P[j - 1], after = P[j + 1], aside = (n, way) => { const p = out(n.p, g.u, way * far); return [n.p, p, out(p, o, far)]; }, alone = (n) => [n.p, out(n.p, sub(outward(n, g, D)[0], n.p), far / D)];
      const joins = (y, m, n) => !!y && gap(m.p, n.p) < EPS; // (where the roof steps, the two faces have each their own node at the place, at their own heights)
      x.lc = joins(before, before?.b, x.a) ? [x.a.p] : end(x.a) ? aside(x.a, -1) : alone(x.a); x.rc = joins(after, after?.a, x.b) ? [x.b.p] : end(x.b) ? aside(x.b, 1) : alone(x.b);
      if (joins(after, after?.a, x.b)) B.push({ l: x, r: after, p: x.b.p, h: 0, m: slant(x.b, x.f, after.f) });
    });
    const at = (b, h) => out(out(b.p, o, h - b.h), g.u, b.m * (h - b.h));
    for (let guard = 0; guard < 4 * P.length; guard++) {
      let first = null;
      for (let j = 0; j + 1 < B.length; j++) { const A = B[j], C = B[j + 1]; if (A.r !== C.l) continue; const h0 = Math.max(A.h, C.h), room = dot(sub(at(C, h0), at(A, h0)), g.u), closing = A.m - C.m; if (closing > 1e-12) { const h = h0 + Math.max(room, 0) / closing; if (h < far && (!first || h < first.h)) first = { h, j }; } }
      if (!first) break;
      const A = B[first.j], C = B[first.j + 1], X = at(A, first.h); for (const c of [A.l.rc, A.r.lc, A.r.rc, C.r.lc]) c.push(X); A.r.shut = true;
      B.splice(first.j, 2, { l: A.l, r: C.r, p: X, h: first.h, m: slant(null, A.l.f, C.r.f) });
    }
    for (const b of B) { const F = at(b, far); b.l.rc.push(F); b.r.lc.push(F); }
    for (const x of P) {
      let R = [...x.lc, ...(x.shut ? x.rc.slice(0, -1) : x.rc).reverse()]; S.forEach((c, i) => { R = cut(R, c, S[(i + 1) % S.length]); });
      const off = R.map((c) => Math.abs(dot(sub(c, g.a), g.n)) > 1e-9), from = off.findIndex((v, i) => v && !off[(i + R.length - 1) % R.length]), chain = []; // the outer side of its part of the strip, from one end of the piece to the other
      if (from >= 0) for (let i = 0; i < R.length && off[(from + i) % R.length]; i++) chain.push(R[(from + i) % R.length]);
      if (!got.has(x.f)) got.set(x.f, new Map()); got.get(x.f).set(x.a, chain);
    }
    return got;
  };
  const stretch = (f, D) => {
    if (!(D > 0) || f.loop.every((q) => q.on < 0)) return f.poly; const l = f.edged ??= edged(f), m = l.length; if (l.every((q) => q.on < 0)) return f.poly;
    const out = []; for (const q of l) { out.push(q.n.p); if (q.on >= 0) out.push(...(share(E[q.on], D).get(f)?.get(q.n) || [])); }
    for (let again = true; again && out.length > 3;) { // out and straight back along the line between two pieces of one wall, or round a corner of the building: no part of the edge
      again = false;
      for (let i = 0; i < out.length && out.length > 3; i++) { const n = out.length, a = out[(i + n - 1) % n], b = out[i], c = out[(i + 1) % n]; if (gap(a, b) < 1e-9 || (gap(a, c) < 1e-9 && n > 4)) { out.splice(i, 1); again = true; i--; } }
    }
    return out;
  };
  const reachOut = (D) => { const k = Math.round(D * 1e6); if (!grown.has(k)) grown.set(k, faces.map((f) => { const poly = stretch(f, D); return { f, poly, box: boxOf(poly), wide: poly !== f.poly, parts: null }; })); return grown.get(k); };
  const rim = rings.map((W) => W.map((w) => w.a)), within = (x, z) => rim.reduce((odd, r) => odd !== inside(r, x, z), false);
  const away = (x, z) => { let d = Infinity; for (const r of rim) r.forEach((a, i) => { const b = r[(i + 1) % r.length], L = gap(a, b), s = Math.max(0, Math.min(L, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / L)); d = Math.min(d, Math.hypot(x - a[0] - (b[0] - a[0]) * s / L, z - a[1] - (b[1] - a[1]) * s / L)); }); return d; };
  const find = (l, x, z, wide) => { for (const q of l) if ((!wide || q.wide) && x >= q.box[0] && x <= q.box[2] && z >= q.box[1] && z <= q.box[3] && inside(q.poly, x, z)) return q.f ?? q; return null; };
  const nearest = (x, z) => { let best = null, d = Infinity; for (const f of faces) f.poly.forEach((a, i) => { const b = f.poly[(i + 1) % f.poly.length], L = gap(a, b) || 1, s = Math.max(0, Math.min(L, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / L)), q = Math.hypot(x - a[0] - (b[0] - a[0]) * s / L, z - a[1] - (b[1] - a[1]) * s / L); if (q < d - 1e-12) { d = q; best = f; } }); return best; };
  const faceAt = (x, z) => { // the face over a point: one of the roof's own, or beyond the walls the one that runs on to there
    let f = find(faces, x, z, false); if (f) return f;
    if (overhang > 0 && (f = find(reachOut(overhang), x, z, true))) return f;
    const d = away(x, z); if (d > 1e-9 && !within(x, z) && (f = find(reachOut(Math.max(0.25, 2 ** Math.ceil(Math.log2(d * 3)))), x, z, true))) return f;
    return nearest(x, z);
  };
  const height = (x, z) => { const f = faceAt(x, z); return f ? on(f, x, z) : H; };

  const span = (pts) => { // how far out the roof must be carried to take in these points: its own overhang, if that does
    const D = overhang > 0 ? overhang + 1e-6 : 0, under = (x, z) => [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].some(([i, j]) => find(reachOut(D), x + i * 3e-7, z + j * 3e-7, true)); // (a point may lie right on the line between two faces)
    return pts.every(([x, z]) => within(x, z) || away(x, z) < 1e-7 || (overhang > 0 && under(x, z))) ? D : Math.max(1e-3, D, ...pts.map(([x, z]) => (within(x, z) ? 0 : away(x, z)))) * 1.0001 + 1e-6; // (never by a hair: a strip that thin cannot be cut and put together again)
  };
  function pieces(shape) {
    if (!faces.length) return shape ? [{ poly: shape, height: () => H }] : [];
    if (!shape) return reachOut(overhang).map((q) => ({ poly: q.poly, height: (x, z) => on(q.f, x, z), edge: q.f.edge }));
    let S = shape.filter((p, i) => gap(p, shape[(i + 1) % shape.length]) > 1e-9).map((p) => [p[0], p[1]]); if (S.length < 3) return []; if (areaOf(S) < 0) S.reverse();
    const D = span(S);
    const parts = convexParts(S).map((p) => ({ p, box: boxOf(p) })), out = [], B = boxOf(S);
    for (const q of reachOut(D)) {
      if (apart(q.box, B)) continue; q.parts ??= convexParts(neat(q.poly)).map((p) => ({ p, box: boxOf(p) })); const got = [];
      for (const c of q.parts) for (const s of parts) { if (apart(c.box, s.box)) continue; let r = s.p; c.p.forEach((a, i) => { r = cut(r, a, c.p[(i + 1) % c.p.length]); }); r = r.filter((p, i) => gap(p, r[(i + 1) % r.length]) > 1e-9); if (r.length > 2 && areaOf(r) > 1e-9) got.push(r); }
      let whole = got.length > 1 ? join(got, [...q.poly, ...S]) || got : got; const sum = (l) => l.reduce((t, p) => t + areaOf(p), 0);
      if (whole !== got && !(Math.abs(sum(whole) - sum(got)) < 1e-9 * Math.max(1, sum(got)))) whole = got; // put together wrongly: the pieces as they were cut
      for (const p of whole) { const poly = p.filter((a, i) => { const b = p[(i + 1) % p.length], c = p[(i + p.length - 1) % p.length], mine = (v) => S.some((w) => gap(v, w) < 1e-9); return !((gap(a, b) < 5e-6 && !mine(a)) || (gap(a, c) < 5e-6 && mine(c))); }); if (poly.length > 2) out.push({ poly, height: (x, z) => on(q.f, x, z), edge: q.f.edge }); } // (less a corner a hair from the next, left where the cut went by a corner of the shape)
    }
    return out;
  }
  function breaks(a, b) {
    const d = sub(b, a), L = Math.hypot(...d), ts = []; if (L < 1e-9) return ts;
    const D = [a, b].some(([x, z]) => !within(x, z) && away(x, z) > 1e-7) ? span([a, b]) : overhang > 0 ? overhang : 0, box = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
    for (const q of D > 0 ? reachOut(D) : faces) { if (apart(q.box, box)) continue; q.poly.forEach((p, i) => { const r = q.poly[(i + 1) % q.poly.length], e = sub(r, p), k = cross(d, e); if (Math.abs(k) < 1e-9 * L * (Math.hypot(...e) || 1)) return; const t = cross(sub(p, a), e) / k, s = cross(sub(p, a), d) / k; if (s > -1e-7 && s < 1 + 1e-7 && t > 1e-4 && t < 1 - 1e-4) ts.push(t); }); }
    return ts.sort((p, q) => p - q).filter((t, i, l) => !i || t - l[i - 1] > 1e-6);
  }
  // The top of a wall that stands under the line from a to b with the building on its left, or the edge of the roof along
  // that line: [[t, height], ...], t from 0 to 1. Where a gable wall rises above a lower roof beside it the roof steps,
  // and height() at a point on the step cannot know which side is meant; this goes by the side the building is on. At a
  // step along the line the same t comes twice.
  function along(a, b) {
    const d = sub(b, a), L = Math.hypot(...d), out = []; if (L < 1e-9) return out;
    const n = [-d[1] / L * 1e-6, d[0] / L * 1e-6], A = [a[0] + n[0], a[1] + n[1]], B = [b[0] + n[0], b[1] + n[1]], ts = [0, ...breaks(A, B), 1];
    for (let k = 0; k + 1 < ts.length; k++) {
      const m = (ts[k] + ts[k + 1]) / 2, f = faceAt(A[0] + (B[0] - A[0]) * m, A[1] + (B[1] - A[1]) * m);
      for (const t of [ts[k], ts[k + 1]]) { const y = f ? on(f, a[0] + d[0] * t, a[1] + d[1] * t) : H, last = out.at(-1); if (!last || last[0] !== t || Math.abs(last[1] - y) > 1e-9) out.push([t, y]); }
    }
    return out;
  }
  return { height, top, pieces, breaks, along, eave: H, reach, outline: rim[0], holes: rim.slice(1), uprights, faces: faces.map((f) => ({ edge: f.edge, poly: f.poly, points: f.points, plane: f.plane, fall: f.fall })) };
}
