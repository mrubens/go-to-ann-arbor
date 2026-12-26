// Nickels Arcade, local metres from the Maynard end of the tile.
// The centreline street graph doesn't include the stub of Maynard
// south of the garage, or a continuous walk on this side of State.
// Pick up the existing sidewalk at the first connected stretch.
export function arcadeWalk(F, network, blockAt, routes) {
  const tracks = [],
    undo = [];
  const point = (u, v) => ({ x: F.ax + F.tx * u + F.nx * v, z: F.az + F.tz * u + F.nz * v });
  const block = blockAt(F.ax, F.az);
  function add(a, b) {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const track = {
      ax: a.x,
      az: a.z,
      ux: (b.x - a.x) / len,
      uz: (b.z - a.z) / len,
      len,
      node: null,
      side: 0,
      line: 0,
      trail: false,
      block,
      passage: true,
      chain: tracks
    };
    tracks.push(track);
    return track;
  }
  const hall = add(point(0, 0), point(F.L, 0));
  hall.arcade = true;
  hall.windows = F.windows;

  function arm(exit, street, u, v, steps) {
    const to = point(u, v);
    let near = 4,
      end;
    for (const e of network.edges) {
      if (e.street !== street) continue;
      const t = Math.max(0, Math.min(e.len, (to.x - e.sx) * e.dx + (to.z - e.sz) * e.dz));
      if (Math.hypot(e.sx + e.dx * t - to.x, e.sz + e.dz * t - to.z) > 17) continue;
      for (const s of routes.along(e)) {
        if (s.block !== block) continue;
        for (const dir of [1, -1]) {
          const x = s.ax + (dir < 0 ? s.ux * s.len : 0),
            z = s.az + (dir < 0 ? s.uz * s.len : 0);
          const d = Math.hypot(x - to.x, z - to.z);
          if (d < near) {
            end = { x, z, dir, s };
            near = d;
          }
        }
      }
    }
    if (!end) return;
    const way = steps.map(([u, v]) => point(u, v));
    way.push(end);
    let start = point(exit > 0 ? F.L : 0, 0),
      prev = hall;
    for (const at of way) {
      if (Math.hypot(at.x - start.x, at.z - start.z) < 0.04) continue;
      const s = add(start, at);
      if (prev === hall) undo.push(routes.join(hall, exit, s, 1));
      else {
        prev.after = s;
        s.before = prev;
      }
      prev = s;
      start = at;
    }
    undo.push(routes.join(prev, 1, end.s, end.dir));
  }
  // Pass the cafe seating on the curb side. Both approaches to
  // State share the arch but split before the north patio.
  arm(-1, 'E William St', -1, 53, [
    [-1, 0],
    [-1.36, 0.73],
    [-1.05, 17.3],
    [-1.1, 37.9],
    [-3.61, 41.05],
    [-3.63, 51.7],
    [-2.85, 52.64]
  ]);
  arm(1, 'S State St', 82.4, -28.5, [
    [82.1, 0],
    [83.4, -1],
    [83.4, -10.4],
    [82.38, -16.3]
  ]);
  arm(1, 'E William St', 80.9, 53, [
    [81.66, 0.19],
    [82.03, 1],
    [82.34, 14.5],
    [82.35, 34.1],
    [81.46, 37.4],
    [82.18, 43],
    [82.34, 51.5]
  ]);
  return {
    tracks,
    hall,
    tileTop: F.tileTop,
    remove() {
      for (const unlink of undo) unlink();
      undo.length = 0;
    }
  };
}

export function passageWeight(route, hour) {
  if (!route.arcade) return 0.83;
  if (hour < 6 || hour >= 23) return 0.035;
  return hour >= 8 && hour < 19 ? 1.68 : 0.71;
}

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

// Walk on the right. Some people slow and step to the window before
// turning to look. Aiming at the shop's display keeps the door free.
export function browse(p, dt, hour, interrupted, hasRoom) {
  const route = p.route;
  let b = p.browse;
  if (!b || b.track !== route || b.dir !== p.dir) {
    b = p.browse = { track: route, dir: p.dir, lane: 0.44 + Math.random() * 0.3, turn: 0, interest: 0 };
    if (!p.dog && hour >= 8 && hour < 19 && Math.random() < 0.66) {
      const displays = route.windows.filter(
        (w) => w.side === p.dir && w.u > 8.6 && route.len - w.u > 5 && (w.u - p.t) * p.dir > 4
      );
      if (displays.length) {
        b.window = displays[Math.floor(Math.random() * displays.length)];
        b.duration = 2.1 + Math.random() * 4;
      }
    }
  }
  const margin = Math.min(p.t, p.len - p.t);
  b.keep = -p.dir * b.lane * ease(margin * 0.37);
  b.speed = Math.min(p.speed, 1.56);
  if (!b.window) return;
  const delta = (b.window.u - p.t) * p.dir;
  if (
    interrupted ||
    delta < -0.15 ||
    ((Math.abs(p.shift) > 0.26 || Math.abs(p.bx) + Math.abs(p.bz) > 0.26) && delta < 3.2)
  ) {
    b.window = null;
    b.turn = b.interest = 0;
    return;
  }
  if (delta > 3.2) return;
  if (!b.checked) {
    const x = route.ax + route.ux * b.window.u - route.uz * 1.42 * p.dir,
      z = route.az + route.uz * b.window.u + route.ux * 1.42 * p.dir;
    if (!hasRoom(x, z, 1.5, false, p)) {
      b.window = null;
      return;
    }
    b.checked = true;
  }
  if (delta <= 0.045) b.elapsed = (b.elapsed || 0) + dt;
  const remaining = b.duration - (b.elapsed || 0);
  b.interest = ease((3.2 - delta) * 1.15) * ease(remaining * 2.35);
  b.keep -= p.dir * (1.46 - b.lane) * ease((2.65 - delta) * 0.5);
  b.turn = ease((0.75 - delta) * 1.4) * ease(remaining * 1.8);
  b.speed = remaining <= 0 ? b.speed : delta <= 0.045 ? 0 : Math.min(b.speed, Math.sqrt(2.55 * delta));
  if (remaining <= 0) b.window = null;
}

export function lookInWindow(p, dt) {
  const b = p.browse;
  if (!b?.interest || !b.window) return false;
  const along = b.window.u - p.t + Math.sin(2.4 * (b.elapsed || 0)) * 0.24;
  const lateral = -(2.8 * p.dir + p.keep + p.shift);
  const dx = p.ux * along + p.uz * lateral,
    dz = p.uz * along - p.ux * lateral;
  const yaw = Math.atan2(dx, dz) - p.rig.yaw;
  const pitch = Math.atan2(1.61 * p.rig.s - b.window.height, Math.hypot(dx, dz));
  p.rig.lookAround(dt, Math.atan2(Math.sin(yaw), Math.cos(yaw)) * b.interest, pitch * b.interest);
  return true;
}
