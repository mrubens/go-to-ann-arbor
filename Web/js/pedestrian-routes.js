import { CROSSWALK } from './road-network.js';
import { bikeway } from './downtown-counts.js';
import { hasTreeLawn } from './tree-placements.js';
import { alongOpenSpan, footbridgeTop, groundUnderStreets, riverBridges, riverDepth, waterLevel } from './terrain.js';

// A walker passing someone can be a metre off the path centreline.
// Carry the whole displacement through a corner. Its component along
// the outgoing leg may already be partway down the block. If it is
// behind the start, ease onto the new line as after a shoulder bump.
export function turnOnto(p, leg, kerb) {
  const { track, dir } = leg;
  const across = p.ux * track.ux + p.uz * track.uz;
  const along = (p.shift + (p.keep || 0)) * (p.uz * track.ux - p.ux * track.uz);
  if (p.shift) {
    p.shift *= across;
    p.shiftTarget = p.shift;
  }
  if (p.keep) p.keep *= across;
  if (p.pass) p.pass *= across;
  // Never advance past a red light or skip a connector on the corner.
  const reach = track.node ? Math.min(kerb, track.len) : track.len;
  // A connecting path from a bus door joins partway along the block.
  const start = track.node || leg.at == null ? 0 : dir > 0 ? leg.at : track.len - leg.at;
  const step = Math.min(reach, Math.max(0, start + dir * along));
  const extra = along - dir * (step - start);
  if (extra) {
    p.bx = (p.bx || 0) + extra * track.ux;
    p.bz = (p.bz || 0) + extra * track.uz;
  }
  Object.assign(p, track);
  p.route = track;
  p.dir = dir;
  p.t = dir > 0 ? step : track.len - step;
}

// The tail of a wide turn and a shoulder bump share the same offset.
// Trim it only when it would push a walker into a solid object. Keep
// the component parallel to a wall if there is room to follow it.
export function fitOffset(p, walkable) {
  const x = p.x, z = p.z;
  const free = (dx, dz) => walkable(x + dx - .25, x + dx + .25, z + dz - .25, z + dz + .25);
  if (free(p.bx, p.bz)) return;
  let bx = 0, bz = 0;
  if (p.bx && free(p.bx, 0)) bx = p.bx;
  else if (p.bz && free(0, p.bz)) bz = p.bz;
  else if (!free(0, 0)) return;
  let lo = 0, hi = 1;
  for (let i = 0; i < 5; i++) {
    const t = (lo + hi) * .5;
    if (free(bx + (p.bx - bx) * t, bz + (p.bz - bz) * t)) lo = t;
    else hi = t;
  }
  p.bx = bx + (p.bx - bx) * lo;
  p.bz = bz + (p.bz - bz) * lo;
}

// A free spot beyond another walker is only useful if the intervening
// strip is clear too. Check the swept shoulders in short sections so a
// diagonal block doesn't pick up a whole row of furniture in one box.
export function passingRoom(p, offset, run, walkable) {
  const end = Math.min(run, p.dir > 0 ? p.len - p.t : p.t);
  const n = Math.max(1, Math.ceil(end / .65));
  const dx = p.ux * p.dir * end / n, dz = p.uz * p.dir * end / n;
  const w = .3 + Math.abs(p.uz * offset) * .5 + Math.abs(dx) * .5;
  const d = .3 + Math.abs(p.ux * offset) * .5 + Math.abs(dz) * .5;
  let x = p.ax + p.ux * p.t + (p.uz * offset + dx) * .5;
  let z = p.az + p.uz * p.t + (dz - p.ux * offset) * .5;
  for (let i = 0; i < n; i++, x += dx, z += dz) {
    if (!walkable(x - w, x + w, z - d, z + d)) return false;
  }
  return true;
}

// The survey ends most park paths at a bridge and starts them again
// on the opposite bank. Connect those exact ends only where the
// constructed deck actually supports the path along its entire length.
export function pathsAcrossWater(paths) {
  const ends = new Map(), routes = [];
  const key = (x, z) => x + ',' + z;
  const submerged = (t, i, j) => {
    const x = t[i], z = t[i + 1];
    if (riverDepth(x, z) <= .1) return false;
    const h = waterLevel(x, z) ?? -Infinity;
    if (groundUnderStreets(x, z) >= h - .1) return false;
    const dx = t[j] - x, dz = t[j + 1] - z, l = Math.hypot(dx, dz) || 1;
    return footbridgeTop(x, z, dx / l, dz / l) < h + .15;
  };
  for (const t of paths) {
    if (t.length < 6 || t[0] > 2) continue;
    // Two dirt paths at the foot of the cascades now end in the
    // widened channel. Keep their walkers on the dry approach.
    let a = 2, b = t.length - 2;
    while (a < b && submerged(t, a, a + 2)) a += 2;
    while (a < b && submerged(t, b, b - 2)) b -= 2;
    if (b <= a) continue;
    const path = a === 2 && b === t.length - 2 ? t : [t[0], t[1], ...t.slice(a, b + 2)];
    routes.push(path);
    ends.set(key(t[a], t[a + 1]), path);
    ends.set(key(t[b], t[b + 1]), path);
  }
  next: for (const b of riverBridges()) {
    if (b[0] !== 2 || b.length < 6) continue;
    const first = ends.get(key(b[2], b[3])), last = ends.get(key(b.at(-2), b.at(-1)));
    if (!first || !last || first === last) continue;
    for (let i = 2; i + 3 < b.length; i += 2) {
      const dx = b[i + 2] - b[i], dz = b[i + 3] - b[i + 1], l = Math.hypot(dx, dz);
      const steps = Math.max(1, Math.ceil(l / 2));
      if (l < .05) continue next;
      for (let k = 0; k <= steps; k++) {
        if (!Number.isFinite(footbridgeTop(b[i] + dx * k / steps, b[i + 1] + dz * k / steps, dx / l, dz / l))) continue next;
      }
    }
    routes.push([0, ...b.slice(1)]);
  }
  return routes;
}

// Lazily connected sidewalk tracks; junctions stay on the same curb island. Crosswalk tracks are separate,
// and pedestrian-system.js checks traffic permissions before entering them.
function createPedestrianRoutes({ walkable, onSidewalk }, blockAt, trails = null) {
  const sidewalks = new Map(), crossings = new Map(), junctions = new Map(), connections = new WeakMap();
  const point = (track, end) => ({ x: track.ax + track.ux * track.len * end, z: track.az + track.uz * track.len * end });
  const segment = (a, b, extra = {}) => {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    return { ax: a.x, az: a.z, ux: (b.x - a.x) / len, uz: (b.z - a.z) / len,
      len, node: null, side: 0, line: 0, trail: false, ...extra };
  };

  function clear(a, b, block = null) {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z)), ux = (b.x - a.x) / (steps || 1), uz = (b.z - a.z) / (steps || 1);
    let x = a.x, z = a.z;
    for (let i = 0; i <= steps; i++) {
      const nx = a.x + (b.x - a.x) * i / (steps || 1), nz = a.z + (b.z - a.z) * i / (steps || 1);
      // (Lamp: not in the air along a bridge's open span: terrain.js)
      if (steps && alongOpenSpan(nx, nz, ux, uz, 4)) return false;
      if (!walkable(Math.min(x, nx) - 0.4, Math.max(x, nx) + 0.4, Math.min(z, nz) - 0.4, Math.max(z, nz) + 0.4)) return false;
      if (block && blockAt(nx, nz) !== block) return false;
      x = nx; z = nz;
    }
    return true;
  }

  // A two-way road is a pair of directed edges along one centerline (one-way roads have a single edge): both share one
  // set of sidewalks, laid out along the first of the pair asked for
  const twins = new Map();
  function twin(e) {
    if (!twins.has(e)) twins.set(e, e.to.out.find((o) => o.to === e.from && o.dx * e.dx + o.dz * e.dz < -0.99) || null);
    return twins.get(e);
  }

  function along(e) {
    if (sidewalks.has(e)) return sidewalks.get(e);
    const other = twin(e);
    if (other && sidewalks.has(other)) {
      sidewalks.set(e, sidewalks.get(other));
      return sidewalks.get(e);
    }
    const result = [];
    sidewalks.set(e, result);
    if (other) sidewalks.set(other, result);
    // (Lamp: none along a freeway or its ramps, which have no sidewalks: road-network.js `freeway`)
    if (e.freeway) return result;
    // Two passing lanes on open sidewalks. Around a
    // pinch point, share one way through instead of doubling a detour
    // back on itself (two paths around the same lamp could be 10 cm apart).
    const counted = e.general && bikeway(e);
    for (const sign of [-1, 1]) {
      const first = result.length;
      const mid = sign * (e.half + 3.75);
      const mx = e.sx + e.dx * e.len * .5 + e.rx * mid, mz = e.sz + e.dz * e.len * .5 + e.rz * mid;
      const island = e.general && blockAt(mx, mz);
      const lawn = hasTreeLawn(island);
      // Lane widths are approximate on some streets. Fit the pair of
      // tracks to the actual curb, away from the corners of a block.
      const correction = lawn && e.len > 8 ? Math.max(-1.2, Math.min(1.2, 3.75 - curbDistance(island, mx, mz))) : 0;
      // Clip the ends at angled corners. A checked corner connector
      // will cover the last metre or two on the way to the next leg.
      function fitEnd(p, direction) {
        for (let i = 0; i < 6 && i + 1 < e.len; i++) {
          if (blockAt(p.x, p.z) === island) {
            const depth = curbDistance(island, p.x, p.z);
            // Where the curb bends in, leave the back of the sidewalk
            // clear enough to reach the crossing at the end of the track.
            if (depth > 4.55) {
              const shift = sign * Math.min(1.5, depth - 4.3);
              p.x -= shift * e.rx;
              p.z -= shift * e.rz;
            }
            if (depth >= .4) break;
          }
          p.x += .4 * direction * e.dx;
          p.z += .4 * direction * e.dz;
        }
      }
      const line = (inset, bend = false) => {
        const off = sign * (e.half + inset);
        const a = { x: e.sx + e.rx * off, z: e.sz + e.rz * off };
        const b = { x: a.x + e.dx * e.len, z: a.z + e.dz * e.len };
        if (lawn) { fitEnd(a, 1); fitEnd(b, -1); }
        const block = blockAt(a.x, a.z);
        if (!block || block.median || (lawn && block !== island) || blockAt(b.x, b.z) !== block) return;
        if (!e.general && (!onSidewalk(a.x, a.z) || !onSidewalk(b.x, b.z))) return;
        if (inset > 3 && !lawn) {
          // A wide counted walk like William by St Mary. Only try the
          // back of the walk if it is actually paved.
          for (let s = 1; s < e.len - 1; s++) {
            if (!onSidewalk(a.x + e.dx * s, a.z + e.dz * s)) return;
          }
        }
        let points;
        if (clear(a, b, block)) points = [a, b];
        else if (bend) points = detour(a, b, block, e.general ? sign * inset : 0);
        else return;
        for (let i = 1, previous = null; i < points.length; i++) {
          const track = segment(points[i - 1], points[i], { edge: e, from: e.from, to: e.to, block });
          if (previous) { previous.after = track; track.before = previous; }
          result.push(track);
          previous = track;
        }
      };
      if (lawn) {
        // Keep shoulders within the 2.9–4.6 m sidewalk. A detour down
        // the middle still gives one person room to get past a post.
        line(3.26 + correction);
        line(4.24 + correction);
        if (result.length === first) line(3.75 + correction, true);
        continue;
      }
      line(1.7, !e.general);
      line(2.8, !e.general);
      if (!e.general || result.length !== first) continue;
      line(2);
      if (result.length === first) line(2.4);
      if (result.length === first) line(1.4);
      if (result.length === first) line(1.95, true);
      if (result.length === first && counted) line(3.45);
    }
    return result;
  }

  // Each crossing track runs along its road's lateral axis (clx, clz: the way traffic.js measures a lane's place on a
  // crosswalk), from 2 m of curb on one side to 2 m on the other, and carries its road's right-of-way group (which
  // WALK it waits for)
  function across(n) {
    if (crossings.has(n)) return crossings.get(n);
    const result = [];
    crossings.set(n, result);
    if (!n.signal) return result;
    if (!n.general) {
      for (let side = 0; side < 4; side++) {
        const road = n.road[side];
        if (!road) continue;
        const avenue = side >= 2, sign = side % 2 === 0 ? 1 : -1;
        for (const line of avenue ? [sign * 0.75] : [-0.75, 0.75]) {
          const a = { x: avenue ? road.x0 - road.half - 2 : n.x + sign * (n.hx + 1.25) + line,
            z: avenue ? n.z + sign * (n.hz + 1.25) + line : road.z0 - road.half - 2 };
          const len = road.half * 2 + 4;
          const b = { x: a.x + (avenue ? len : 0), z: a.z + (avenue ? 0 : len) };
          if (!onSidewalk(a.x, a.z) || !onSidewalk(b.x, b.z) || !clear(a, b)) continue;
          result.push(segment(a, b, { node: n, side, line, from: n, to: n, clx: avenue ? 1 : 0, clz: avenue ? 0 : 1, group: avenue ? 0 : 1 }));
        }
      }
    }
    // Lamp: a centreline junction (all of Ann Arbor's) crosses each road's arm in the 2.5 m between its stop line and
    // the junction, as its painted crosswalk is. An arm that merges or forks with another (within 20°) has no clean
    // place to cross and is left out; so is any whose ends are not on a curb island or whose way over is blocked.
    for (const arm of n.arms || []) {
      if (arm.side < 4 || arm.lead !== arm || n.arms.some((b) => b !== arm && b.lead === arm)) continue;
      const road = arm.in || arm.out;
      if (road?.freeway) continue; // (Lamp: no crosswalk over a freeway's carriageway or ramp)
      if (!road || road.clx === undefined) continue;
      // how far out along the arm its stop lines are: the crosswalk lies just inside the nearer
      let back = Infinity;
      if (arm.in) back = Math.hypot(arm.in.sx + arm.in.dx * arm.in.len - n.x, arm.in.sz + arm.in.dz * arm.in.len - n.z);
      if (arm.out) back = Math.min(back, Math.hypot(arm.out.sx - n.x, arm.out.sz - n.z));
      if (!(back > CROSSWALK + 1)) continue;
      const half = arm.half + 2;
      for (const line of [-0.6, 0.6]) {
        const out = back - CROSSWALK * 0.5 + line;
        const cx = n.x + arm.ux * out, cz = n.z + arm.uz * out;
        const a = { x: cx - road.clx * half, z: cz - road.clz * half };
        const b = { x: cx + road.clx * half, z: cz + road.clz * half };
        if (!blockAt(a.x, a.z) || !blockAt(b.x, b.z) || blockAt(a.x, a.z) === blockAt(b.x, b.z) || !clear(a, b)) continue;
        result.push(segment(a, b, { node: n, side: arm.side, line, from: n, to: n, clx: road.clx, clz: road.clz, group: arm.group }));
      }
    }
    return result;
  }

  function ports(n) {
    if (junctions.has(n)) return junctions.get(n);
    const result = [], seen = new Set();
    junctions.set(n, result);
    for (const e of [...n.in, ...n.out]) {
      for (const track of along(e)) {
        if (seen.has(track)) continue;
        seen.add(track);
        const end = track.from === n ? 0 : 1; // (the track runs along whichever edge of a two-way pair laid it out)
        if (!(end ? track.after : track.before)) result.push({ track, end });
      }
    }
    for (const track of across(n)) result.push({ track, end: 0 }, { track, end: 1 });
    return result;
  }

  function curbDistance(block, x, z) {
    let d2 = Infinity;
    for (let j = 0, k = block.poly.length - 1; j < block.poly.length; k = j++) {
      const p = block.poly[j], q = block.poly[k], dx = q.x - p.x, dz = q.z - p.z;
      const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz || 1)));
      d2 = Math.min(d2, (x - p.x - dx * t) ** 2 + (z - p.z - dz * t) ** 2);
    }
    return Math.sqrt(d2);
  }

  // Stay in the sidewalk band even where angled building colliders are deliberately omitted from the road graph.
  function cornerClear(a, b, block, sidewalk = false) {
    if (!clear(a, b, block)) return false;
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z));
    for (let i = 0; i <= steps; i++) {
      const x = a.x + (b.x - a.x) * i / (steps || 1), z = a.z + (b.z - a.z) * i / (steps || 1);
      if (sidewalk && !onSidewalk(x, z)) return false;
      if (curbDistance(block, x, z) > (hasTreeLawn(block) ? 4.6 : 4)) return false;
    }
    return true;
  }

  // Search a small sidewalk strip only when its usual walking line is blocked. The edge keeps the result.
  function detour(a, b, block, curb = 0) {
    const len = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
    const rows = Math.max(2, Math.ceil(len / 2)), width = curb ? 5 : 9, middle = (width - 1) / 2;
    const step = len / rows, stride = curb ? .45 : .6;
    // The traffic graph's curb rectangles often end before the actual
    // curb on an angled street. For surveyed streets stay in the same
    // narrow strip and on the same island as for a straight walk. Allow
    // the two ends to move clear of street furniture as well.
    const sidewalkClear = (p, q) => curb ? clear(p, q, block) : cornerClear(p, q, block, true);
    const at = (i, j) => {
      const offset = (j - middle) * stride;
      return { x: a.x + ux * step * i - uz * offset, z: a.z + uz * step * i + ux * offset };
    };
    let previous = new Array(width).fill(null);
    for (let j = 0; j < width; j++) {
      if (!curb && j !== middle) continue;
      const p = at(0, j);
      if (sidewalkClear(p, p)) previous[j] = { ...p, cost: Math.abs(j - middle) * .05, previous: null };
    }
    for (let i = 1; i <= rows; i++) {
      const row = new Array(width).fill(null);
      for (let j = 0; j < width; j++) {
        if (!curb && i === rows && j !== middle) continue;
        const offset = (j - middle) * stride;
        const p = { ...at(i, j), cost: Infinity, previous: null };
        // Prefer straight ahead so a clear continuation can rule out
        // both diagonals on cost, before doing either collision check.
        for (const delta of [0, -1, 1]) {
          const q = previous[j + delta];
          if (!q) continue;
          const cost = q.cost + Math.hypot(p.x - q.x, p.z - q.z) + Math.abs(offset) * 0.02;
          if (cost >= p.cost || !sidewalkClear(q, p)) continue;
          p.cost = cost; p.previous = q;
        }
        if (p.previous) row[j] = p;
      }
      if (!row.some(Boolean)) return [];
      previous = row;
    }
    let end = null;
    for (const p of previous) if (p && (!end || p.cost < end.cost)) end = p;
    if (!end) return [];
    const points = [];
    while (end) { points.push(end); end = end.previous; }
    points.reverse();
    // Remove collinear samples before the longer visibility checks.
    const corners = [points[0]];
    for (let i = 1; i < points.length - 1; i++) {
      const p = corners[corners.length - 1], q = points[i], r = points[i + 1];
      if (Math.abs((q.x - p.x) * (r.z - q.z) - (q.z - p.z) * (r.x - q.x)) > 1e-6) corners.push(q);
    }
    corners.push(points[points.length - 1]);
    const result = [corners[0]];
    for (let i = 2; i < corners.length; i++) {
      if (!sidewalkClear(result[result.length - 1], corners[i])) result.push(corners[i - 1]);
    }
    result.push(corners[corners.length - 1]);
    return result;
  }

  function links(track, dir) {
    let ends = connections.get(track);
    if (!ends) connections.set(track, ends = []);
    const end = dir > 0 ? 1 : 0;
    if (ends[end]) return ends[end];
    const result = ends[end] = [];
    const continuation = end ? track.after : track.before;
    if (continuation) { result.push([{ track: continuation, dir }]); return result; }
    const n = end ? track.to : track.from;
    if (!n) return result;
    const a = point(track, end), block = blockAt(a.x, a.z);
    if (!block) return result;
    for (const port of ports(n)) {
      const next = port.track, nextDir = port.end ? -1 : 1;
      if (next === track) continue;
      const b = point(next, port.end), distance = Math.hypot(b.x - a.x, b.z - a.z);
      if (distance > 32 || blockAt(b.x, b.z) !== block) continue;
      const path = [];
      if (distance > 0.01) {
        if (cornerClear(a, b, block)) {
          path.push({ track: segment(a, b), dir: 1 });
        } else {
          // Meeting the two offset sidewalk lines rounds the curb instead of cutting diagonally through a lot.
          const ax = track.ux * dir, az = track.uz * dir, bx = next.ux * nextDir, bz = next.uz * nextDir;
          const cross = ax * bz - az * bx;
          if (Math.abs(cross) < 0.2) continue;
          const t = ((b.x - a.x) * bz - (b.z - a.z) * bx) / cross;
          const c = { x: a.x + ax * t, z: a.z + az * t };
          if (t < 0 || t > 20 || (b.x - c.x) * bx + (b.z - c.z) * bz < 0 || Math.hypot(b.x - c.x, b.z - c.z) > 20) continue;
          if (!cornerClear(a, c, block) || !cornerClear(c, b, block)) continue;
          if (t > 0.01) path.push({ track: segment(a, c), dir: 1 });
          if (Math.hypot(b.x - c.x, b.z - c.z) > 0.01) path.push({ track: segment(c, b), dir: 1 });
        }
      }
      path.push({ track: next, dir: nextDir });
      result.push(path);
    }
    return result;
  }

  // A passage between streets can meet an existing sidewalk at
  // either end, regardless of which traffic direction laid it out.
  // The cached junction can be disconnected when rebuilding a landmark.
  function join(a, dirA, b, dirB) {
    const from = links(a, dirA), to = links(b, -dirB);
    const forward = [{ track: b, dir: dirB }], reverse = [{ track: a, dir: -dirA }];
    from.push(forward);
    to.push(reverse);
    return () => {
      from.splice(from.indexOf(forward), 1);
      to.splice(to.indexOf(reverse), 1);
    };
  }

  function next(track, dir, goalX, goalZ, penalty = null) {
    let best = null, bestScore = -Infinity;
    const a = point(track, dir > 0 ? 1 : 0);
    const gx = goalX - a.x, gz = goalZ - a.z, distance = Math.hypot(gx, gz) || 1;
    for (const path of track.trail ? trailLinks(track, dir) : links(track, dir)) {
      const last = path[path.length - 1], target = last.track;
      const ux = target.ux * last.dir, uz = target.uz * last.dir;
      const back = ux * track.ux * dir + uz * track.uz * dir < -0.8;
      const score = (ux * gx + uz * gz) / distance + Math.random() * 0.7 - (back ? 2 : 0) - (penalty ? penalty(path) : 0);
      if (score > bestScore) { best = path; bestScore = score; }
    }
    return best;
  }

  // Lamp: a step aside stays on the person's own curb island, within 4 m of its edge and clear of anything standing
  // there (cornerClear); most of Ann Arbor's islands have no curb rectangle for onSidewalk to find, as along() allows
  function canDodge(p, offset) {
    const target = { x: p.ax + p.ux * p.t + p.uz * offset, z: p.az + p.uz * p.t - p.ux * offset };
    // (off a park path, onto the grass either side: clear of whatever stands there)
    if (p.trail) return Math.abs(offset) < 3 && clear(p, target);
    const block = blockAt(p.x, p.z);
    return !!block && cornerClear(p, target, block);
  }

  // Lamp: the walks through the parks, the woods and the campus lawns (GEO.trails: [kind, width, x, z, ...], kinds 0
  // paved, 1 dirt, 2 asphalt; boardwalks and steps left out), as walk-only tracks of their own: each polyline a chain
  // of segments (before/after), and at either end of it a way on into any other path with a point within 3 m (OSM's
  // ways meet at shared nodes, ends or mid-way). Nothing joins them to the sidewalks: a park's walkers stay in it.
  // Index the survey by path and segment number. Only make the linked
  // tracks for a path once a pedestrian actually needs it.
  const TRAIL_CELL = 64, JOIN = 3;
  let trailGrid, paths;
  const chains = [];
  const cellKey = (ix, iz) => ix * 100003 + iz;
  function buildTrails() {
    trailGrid = new Map();
    paths = pathsAcrossWater(trails || []);
    for (let n = 0; n < paths.length; n++) {
      const t = paths[n];
      let id = n;
      for (let i = 4; i < t.length; i += 2) {
        const x = t[i - 2], z = t[i - 1], dx = t[i] - x, dz = t[i + 1] - z;
        const len = Math.hypot(dx, dz);
        if (len < 0.05) continue;
        const steps = Math.ceil(len / (TRAIL_CELL * 0.5));
        let last = null;
        for (let k = 0; k <= steps; k++) {
          const key = cellKey(Math.floor((x + dx * k / steps) / TRAIL_CELL), Math.floor((z + dz * k / steps) / TRAIL_CELL));
          if (key === last) continue;
          let cell = trailGrid.get(key);
          if (!cell) trailGrid.set(key, cell = []);
          cell.push(id);
          last = key;
        }
        id += paths.length;
      }
    }
  }
  function chainFor(n) {
    if (chains[n]) return chains[n];
    const t = paths[n], chain = chains[n] = [];
    for (let i = 4; i < t.length; i += 2) {
      const a = { x: t[i - 2], z: t[i - 1] }, b = { x: t[i], z: t[i + 1] };
      const track = segment(a, b, { trail: true, kind: t[0], width: t[1], chain });
      if (track.len < 0.05) continue;
      const previous = chain.at(-1);
      if (previous) { previous.after = track; track.before = previous; }
      chain.push(track);
    }
    return chain;
  }
  function trailsNear(x, z, r, out) {
    if (!trailGrid) buildTrails();
    out.length = 0;
    const seen = new Set();
    const c0x = Math.floor((x - r) / TRAIL_CELL), c1x = Math.floor((x + r) / TRAIL_CELL);
    const c0z = Math.floor((z - r) / TRAIL_CELL), c1z = Math.floor((z + r) / TRAIL_CELL);
    for (let cx = c0x; cx <= c1x; cx++) for (let cz = c0z; cz <= c1z; cz++) {
      const c = trailGrid.get(cellKey(cx, cz));
      if (c) for (const id of c) if (!seen.has(id)) {
        seen.add(id);
        out.push(chainFor(id % paths.length)[Math.floor(id / paths.length)]);
      }
    }
    return out;
  }
  function trailLinks(track, dir) {
    let ends = connections.get(track);
    if (!ends) connections.set(track, ends = []);
    const end = dir > 0 ? 1 : 0;
    if (ends[end]) return ends[end];
    const result = ends[end] = [];
    const continuation = end ? track.after : track.before;
    if (continuation) { result.push([{ track: continuation, dir }]); return result; }
    const a = point(track, end);
    // Reuse the same grid for joins. Each vertex occurs just once, at
    // a segment start or at the final end of its path.
    for (const t of trailsNear(a.x, a.z, JOIN, [])) {
      if (t.chain === track.chain) continue;
      for (let side = 0; side <= (t.after ? 0 : 1); side++) {
        const q = point(t, side), d = Math.hypot(q.x - a.x, q.z - a.z);
        if (d > JOIN) continue;
        const lead = d > 0.3 ? [{ track: segment(a, q, { trail: true, kind: track.kind, width: track.width }), dir: 1 }] : [];
        if (!side) result.push([...lead, { track: t, dir: 1 }]);
        const back = side ? t : t.before;
        if (back) result.push([...lead, { track: back, dir: -1 }]);
      }
    }
    return result;
  }

  // How much of a road an edge stands for, to spread people by sidewalk length: half of a two-way road
  const share = (e) => (twin(e) ? 0.5 : 1);

  return { along, across, next, canDodge, trailsNear, share, join, clear };
}

export { createPedestrianRoutes };
