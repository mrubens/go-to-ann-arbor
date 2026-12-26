// At a bend each arm ends at the bisector. At a T keep the two
// through arms together, and butt the stem against their long side.
// Sample the cut at both edges and the middle of the deck. The
// centre offset also sets where we start laying full-width boards.
function join(point, tx, tz, hw, dir) {
  let lo = Infinity, hi = -Infinity;
  const tee = point.arms.length === 3;
  for (const [x, z] of point.arms) {
    const c = (tx * x + tz * z) * dir;
    if (c > .999) continue; // this arm
    const k = (tx * z - tz * x) / (1 - c);
    if (tee && c < -.96) return { cut: [-k * hw, k * hw], offset: 0, level: true };
    lo = Math.min(lo, k);
    hi = Math.max(hi, k);
  }
  const offset = tee ? hw : 0;
  const cut = lo > hi ? [0, 0] : [-lo * hw - offset, hi * hw - offset];
  return { cut, offset, level: false };
}

export function miter(cut, side) {
  return cut[side < 0 ? 0 : 1] * Math.abs(side);
}

// Walk the sloping bank on the same boards we draw. Surveyed shore
// elevations can be well above pond level even inside the water mask.
// Fit the entire cross section and spread the climb back from shore.
export function fitDocks(data, section, ground, water) {
  const ends = new Map(), runs = [], queue = [];
  const node = () => {
    const point = { y: -Infinity, links: [], arms: [] };
    queue.push(point);
    return point;
  };
  function endpoint(x, z, tx, tz) {
    const key = x + ':' + z;
    if (!ends.has(key)) ends.set(key, node());
    const point = ends.get(key);
    point.arms.push([tx, tz]);
    return point;
  }
  const spans = [];
  for (let i = 0; i + 4 < data.length; i += 5) {
    const [x, z, bx, bz, width] = data.slice(i, i + 5);
    const length = Math.hypot(bx - x, bz - z);
    if (length < .01) continue;
    const tx = (bx - x) / length, tz = (bz - z) / length;
    spans.push({ x, z, tx, tz, length, hw: width / 2, a: endpoint(x, z, tx, tz), b: endpoint(bx, bz, -tx, -tz) });
  }
  for (const { x, z, tx, tz, length, hw, a, b } of spans) {
    const first = join(a, tx, tz, hw, 1), last = join(b, tx, tz, hw, -1);
    const ax = x + tx * first.offset, az = z + tz * first.offset;
    const len = length - first.offset - last.offset, start = first.cut, end = last.cut;
    const n = Math.max(1, Math.round(len / section)), step = len / n;
    const joints = [a];
    for (let k = 1; k < n; k++) joints.push(node());
    joints.push(b);
    for (let k = 0; k < n; k++) {
      const p = joints[k], q = joints[k + 1];
      const floor = t => {
        const u = step * (k + t);
        let y = (water(ax + tx * u, az + tz * u) ?? -Infinity) + .45;
        for (let j = -3; j <= 3; j++) {
          const s = j / 3, v = hw * s;
          const d = u + (k === 0 ? miter(start, s) * (1 - t) : 0) - (k === n - 1 ? miter(end, s) * t : 0);
          y = Math.max(y, ground(ax + tx * d - tz * v, az + tz * d + tx * v) + .25);
        }
        return y;
      };
      p.y = Math.max(p.y, floor(0));
      q.y = Math.max(q.y, floor(1));
      // The bank can crest between the post pairs.
      let raise = 0;
      for (let j = 1; j < 8; j++) {
        const t = j / 8;
        raise = Math.max(raise, floor(t) - (p.y + (q.y - p.y) * t));
      }
      p.y += raise;
      q.y += raise;
      // Keep wide loading platforms and benches level, including the arms of a T.
      // Classify by the full surveyed length. Trimming 1.4 m from
      // the Barton ramp at the T would turn it into a level platform.
      const level = (hw >= 1.4 && length < 9) || (k === 0 && first.level) || (k === n - 1 && last.level);
      const inner = step - (k === 0 ? Math.max(...start) : 0) - (k === n - 1 ? Math.max(...end) : 0);
      const rise = level ? 0 : Math.max(0, Math.min(step, inner)) * .14;
      p.links.push({ point: q, rise });
      q.links.push({ point: p, rise });
    }
    runs.push({ ax, az, tx, tz, len, hw, step, joints, start, end });
  }
  while (queue.length) {
    const a = queue.pop();
    for (const { point, rise } of a.links) {
      if (point.y >= a.y - rise) continue;
      point.y = a.y - rise;
      queue.push(point);
    }
  }
  return runs.map(({ joints, ...run }) => ({ ...run, ys: joints.map(p => p.y) }));
}

// Separation of two rectangles in metres along a's own axes.
// Both hulls and the dock use half-length L, half-beam B and a
// longitudinal unit vector (tx, tz).
function separated(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const c = Math.abs(a.tx * b.tx + a.tz * b.tz);
  const s = Math.abs(a.tz * b.tx - a.tx * b.tz);
  return Math.abs(dx * a.tx + dz * a.tz) > a.L + b.L * c + b.B * s + .09 ||
    Math.abs(dx * a.tz - dz * a.tx) > a.B + b.B * c + b.L * s + .09;
}

export const overlaps = (a, b) => !separated(a, b) && !separated(b, a);

// A boat moored quite safely along a straight run can be half under a
// finger dock, or through the next bow. Keep clear boats in place and
// move the others the shortest distance to another berth on this dock.
export function fitMoorings(boats, runs, deep, level) {
  const fixed = runs.map(r => ({
    x: r.ax + r.tx * r.len / 2, z: r.az + r.tz * r.len / 2,
    tx: r.tx, tz: r.tz, L: r.len / 2, B: r.hw
  }));
  const clear = a => !fixed.some(b => overlaps(a, b));
  const move = [];
  for (const m of boats) {
    m.tx = Math.sin(m.boat.yaw);
    m.tz = Math.cos(m.boat.yaw);
    if (clear(m) && deep(m)) fixed.push(m);
    else move.push(m);
  }
  for (const m of move) {
    let best = 15 * 15;
    const candidate = { L: m.L, B: m.B, kind: m.kind };
    let site;
    for (const r of runs) {
      const l = (m.x - r.ax) * r.tx + (m.z - r.az) * r.tz;
      if (l < -15 || l > r.len + 15 || Math.abs((m.x - r.ax) * r.tz - (m.z - r.az) * r.tx) > 15) continue;
      const dir = r.tx * m.tx + r.tz * m.tz < 0 ? -1 : 1;
      const tx = r.tx * dir, tz = r.tz * dir;
      for (const side of [-1, 1]) {
        const o = (r.hw + m.B + .25) * side;
        for (let s = .75; s <= r.len - .75; s += .25) {
          const x = r.ax + r.tx * s + r.tz * o, z = r.az + r.tz * s - r.tx * o;
          const d = (x - m.x) ** 2 + (z - m.z) ** 2;
          if (d >= best) continue;
          Object.assign(candidate, { x, z, tx, tz });
          if (!clear(candidate) || !deep(candidate)) continue;
          const y = level(x, z);
          if (y == null) continue;
          best = d;
          site = { x, z, y, tx, tz };
        }
      }
    }
    if (site) {
      const { x, z, y, tx, tz } = site;
      Object.assign(m, { x, z, tx, tz });
      Object.assign(m.boat, { x, z, y: y - .04, yaw: Math.atan2(tx, tz) });
    }
    fixed.push(m);
  }
}
