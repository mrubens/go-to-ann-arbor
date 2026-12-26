// The two lanes on a ten-foot path follow different radii. Pair the
// mapped ways once, then cut back each straight at its tangent points.
// A record covers either a straight or an arc. Its s values are map
// distances (used to spawn); riding advances in metres at the tyres.
const RIGHT = 0.75;

export function trailTurns(paths) {
  const graph = new Map(),
    starts = new Map();
  for (const way of paths) {
    const pair = [];
    for (const dir of [1, -1]) {
      const legs = [];
      for (let i = dir === 1 ? 0 : way.pts.length - 1, j = i + dir; way.pts[j]; i = j, j += dir) {
        const [x, z] = way.pts[i],
          [ex, ez] = way.pts[j],
          len = Math.hypot(ex - x, ez - z);
        if (!len) continue;
        legs.push({ x, z, tx: (ex - x) / len, tz: (ez - z) / len, len, way, dir, s: way.cum[i] });
      }
      pair.push(legs);
      const node = way.nodes.at(dir === 1 ? 0 : -1);
      if (!starts.has(node)) starts.set(node, []);
      starts.get(node).push(legs[0]);
      for (let i = 1; i < legs.length; i++) legs[i - 1].next = legs[i];
    }
    graph.set(way, pair);
  }
  const all = Array.from(graph.values()).flat(2);
  for (const p of all) {
    if (!p.next) {
      const exits = starts.get(p.way.nodes.at(p.dir === 1 ? -1 : 0));
      // The B2B chains here have exactly one onward way or a dead end.
      p.next = exits.find((q) => q.way !== p.way) ?? exits[0];
      p.reverse = p.next.way === p.way;
    }
    const q = p.next;
    const a = p.reverse ? -Math.PI : Math.atan2(p.tx * q.tz - p.tz * q.tx, p.tx * q.tx + p.tz * q.tz);
    p.angle = a;
    // Keep the inside tyre on the pavement at mid-bend, with space
    // for the rider's shoulders. Cap the radius on shallow curves.
    const radius = Math.min(18, RIGHT + 0.43 / (1 - Math.cos(a / 2)));
    p.cut = p.reverse ? 0 : Math.min(3.3, radius * Math.tan(Math.abs(a) / 2));
    q.prev = p;
  }
  // If two neighbouring bends compete for one short straight, split it
  // in proportion. Keep both passes through the same arc concentric.
  for (const p of all) p.scale = Math.min(1, p.len / (p.prev.cut + p.cut));
  for (const p of all) p.cut *= Math.min(p.scale, p.next.scale);
  for (const p of all) {
    const trim = p.prev.cut;
    p.x += p.tx * trim;
    p.z += p.tz * trim;
    p.s += p.dir * trim;
    p.len = Math.max(0, p.len - trim - p.cut);
    p.turn = 0;
    p.span = p.len;
    if (!p.reverse && !p.cut) continue;
    const turn = p.angle;
    // At a terminal the centre stays put. The rider describes a left
    // half-circle into the return lane, costing pi times the lane offset.
    const radius = p.reverse ? 0 : p.cut / Math.tan(turn / 2);
    p.arc = {
      x: p.x + p.tx * p.len,
      z: p.z + p.tz * p.len,
      tx: p.tx,
      tz: p.tz,
      dir: p.dir,
      way: p.way,
      s: p.s + p.dir * p.len,
      span: p.cut * 2,
      radius,
      turn,
      len: radius * turn
    };
  }
  for (const p of all)
    if (p.arc) {
      p.next.prev = p.arc;
      p.arc.prev = p;
      p.arc.next = p.next;
      p.next = p.arc;
    }
  return function enter(way, s, dir) {
    const path = graph.get(way)?.[dir === 1 ? 0 : 1];
    if (!path) return null;
    let leg = path[0];
    if ((s - leg.s) * dir < 0) leg = leg.prev;
    else
      for (const p of path) {
        leg = p;
        if ((s - p.s) * dir <= p.len) break;
        if (p.arc) {
          leg = p.arc;
          if ((s - leg.s) * dir <= leg.span) break;
        }
      }
    let f = leg.span ? Math.max(0, Math.min(1, ((s - leg.s) * leg.dir) / leg.span)) : 0;
    // Oppositely digitised ways share the middle of the same bend.
    if (leg.way !== way) f = 1 + ((s - path[0].s) * dir) / leg.span;
    return { leg, f };
  };
}

function length(p, lane) {
  return p.turn ? Math.max(0.12, Math.sign(p.turn) * (p.radius - lane)) * Math.abs(p.turn) : p.len;
}

export function trailAdvance(r, metres) {
  const c = r.curve;
  let p = c.leg,
    dist = length(p, r.lane) * c.f + metres;
  while (dist < 0) {
    p = p.prev;
    dist += length(p, r.lane);
  }
  while (dist >= length(p, r.lane)) {
    dist -= length(p, r.lane);
    p = p.next;
  }
  c.leg = p;
  c.f = dist / length(p, r.lane);
  const next = p.way !== p.next.way && c.f > 0.5 ? p.next : null;
  r.dir = (next ?? p).dir;
  r.way = (next ?? p).way;
  r.s = next ? next.s - p.span * (1 - c.f) * next.dir : p.s + p.span * c.f * p.dir;
}

export function trailPose(v) {
  const r = v.ride,
    { leg: p, f } = r.curve,
    a = f * p.turn;
  const cos = Math.cos(a),
    sin = Math.sin(a);
  v.tx = p.tx * cos - p.tz * sin;
  v.tz = p.tz * cos + p.tx * sin;
  // Centre of curvature is one signed radius to the right.
  v.x = p.x + (p.turn ? (v.tz - p.tz) * p.radius : p.len * f * p.tx) - v.tz * r.lane;
  v.z = p.z + (p.turn ? (p.tx - v.tx) * p.radius : p.len * f * p.tz) + v.tx * r.lane;
  return Math.atan2(v.tx, v.tz);
}

// Sight distance for a pass and a speed envelope based on a comfortable
// lean and enough braking distance before a corner or turnaround.
export function trailLimit(r) {
  const c = r.curve;
  if (!c) return r.cruise;
  let cap = r.cruise * r.cruise;
  c.clear = true;
  c.look = 0;
  for (let p = c.leg, d = 0; d < 18; p = p.next) {
    if (p.turn) {
      // Turn the head toward the next few metres, easing off as
      // the handlebars catch up. In map coordinates left is negative.
      const remaining = p === c.leg ? 1 - c.f : 1;
      c.look -= p.turn * Math.min(remaining, Math.max(0, 3 - d) / length(p, RIGHT));
      const radius = Math.abs(p.radius - RIGHT);
      if (radius < 6) c.clear = false;
      cap = Math.min(cap, Math.max(1.44, 2.7 * radius) + 3.6 * Math.max(0, d - 1.6));
    }
    d += length(p, RIGHT) * (p === c.leg ? 1 - c.f : 1);
  }
  c.look = Math.max(-.78, Math.min(.78, .65 * c.look));
  return Math.sqrt(cap);
}
