// Circuit of a Kerrytown shed. Keep a lane open in the middle while
// people turn toward the displays, stop, then step back into the flow.
const radius = 0.58,
  ramp = 1.22,
  shoulder = 2.2;
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// Available space between tables, in the shed's transverse direction.
// A vendor can step along the back, never through the counter.
export function marketLane(aisle, side = 0) {
  const [x, z] = aisle.at(0, 0);
  const nx = -Math.sin(aisle.angle),
    nz = Math.cos(aisle.angle);
  const mid = side * 3.4,
    room = side ? 0.22 : 1.74;
  return {
    nx,
    nz,
    offset(X, Z) {
      const d = (X - x) * nx + (Z - z) * nz - mid;
      return Math.max(-room, Math.min(room, d)) - d;
    }
  };
}

export function trip(aisle, tables) {
  const leg = aisle.end - 2.4,
    half = leg + Math.PI * radius;
  const stops = [];
  for (const s of tables) {
    if (s.index !== aisle.index) continue;
    // On the other half of the table from a stationary browser.
    const at = s.along + Math.sign(Math.cos(s.id * 8)) * 1.16;
    const station = s.side < 0 ? at - 1.2 : aisle.end - 1.2 - at;
    if (station < shoulder + 0.25 || station > leg - shoulder - 0.25) continue;
    const along = station + (s.side < 0 ? 0 : half);
    stops.push({ along, side: s.side, stall: s.id, linger: 1.98 + 0.86 * Math.sin(s.id * 2.4) });
  }
  // Stagger the stops across the aisle. Each stop adds the time at
  // rest and two half-speed ramps to the circuit's travel time.
  stops.sort((a, b) => a.along - b.along);
  let last = -12,
    extra = 0;
  const visits = stops.filter((s) => {
    if (s.along - last < 12 + 3 * Math.cos(s.stall)) return false;
    last = s.along;
    s.time = s.along + extra;
    extra += s.linger + ramp;
    return true;
  });
  return { aisle, leg, half, lap: 2 * half, duration: 2 * half + extra, visits };
}

export function walk(route, time, out) {
  const { aisle, leg, half, duration, visits } = route;
  const clock = time % duration;
  let distance = clock,
    offset = 0,
    turn = 0,
    watch = 0;
  for (const stop of visits) {
    const t = clock - stop.time;
    if (t < -shoulder) break;
    if (t > stop.linger + ramp + shoulder) {
      distance -= stop.linger + ramp;
      continue;
    }
    // Integrate a linear slow-down, hold the stop, and accelerate in
    // reverse order. Position and speed agree at the four boundaries.
    const a = t + ramp / 2,
      b = a - stop.linger - ramp;
    const before = Math.max(0, 1 - a / ramp),
      after = Math.max(0, b / ramp);
    if (a > 0 && b < ramp) distance = stop.along + (after * after - before * before) * ramp * 0.5;
    else if (b >= ramp) distance -= stop.linger + ramp;
    const margin = Math.min(t, stop.linger + ramp - t);
    offset = 0.77 * smooth((margin + shoulder) / 2.65);
    turn = smooth((margin + 0.51) / 1.34);
    watch = smooth((margin + 1.74) / 1.55);
    break;
  }
  const back = distance >= half,
    u = back ? distance - half : distance;
  const arc = Math.max(0, (u - leg) / radius);
  const along = Math.min(u, leg) + Math.sin(arc) * radius;
  const [x, z] = aisle.at(1.2 + (back ? leg - along : along), (back ? 1 : -1) * (Math.cos(arc) * radius + offset));
  out.x = x;
  out.z = z;
  out.yaw = Math.PI / 2 - aisle.angle - arc + (back ? Math.PI : 0) + turn * 1.34;
  out.watch = watch;
  out.look = watch * 0.93 - 0.79 * turn;
  return out;
}

// A damped pendulum suspended at the solved palm. Integrate the
// displacement in world coordinates so an about-turn doesn't flip the
// contents. Keep the opening upright when there is a sharp collision.
export function carryTote(p, root, floor, dt, arrived) {
  const { rig } = p,
    s = rig.s,
    yaw = rig.yaw,
    c = Math.cos(yaw),
    t = Math.sin(yaw);
  const hand = root.position;
  hand.set(rig.x + (0.365 * c + 0.042 * t) * s, floor + 0.813 * s, rig.z + (0.042 * c - 0.365 * t) * s);
  rig.reachHand(0, hand, rig.perched ? 0.86 : 0.68);
  rig.handAt(0, hand);
  const b = (p.bag ??= { x: hand.x, z: hand.z, vx: 0, vz: 0, px: 0, pz: 0, wx: 0, wz: 0 });
  if (arrived || !(dt > 0 && dt < 0.12) || (b.x - hand.x) ** 2 + (b.z - hand.z) ** 2 > 0.16) {
    b.vx = b.vz = b.wx = b.wz = b.px = b.pz = 0;
  } else {
    const vx = (hand.x - b.x) / dt,
      vz = (hand.z - b.z) / dt;
    const drag = Math.exp(-dt * 5.6);
    b.wx = (b.wx - 32 * b.px * dt - 0.61 * (vx - b.vx)) * drag;
    b.wz = (b.wz - 32 * b.pz * dt - 0.61 * (vz - b.vz)) * drag;
    b.vx = vx;
    b.vz = vz;
    b.px = Math.max(-0.3, Math.min(0.3, b.px + b.wx * dt));
    b.pz = Math.max(-0.3, Math.min(0.3, b.pz + b.wz * dt));
  }
  b.x = hand.x;
  b.z = hand.z;
  root.rotation.set(-b.pz, yaw, b.px, 'ZXY');
  root.updateMatrix();
}
