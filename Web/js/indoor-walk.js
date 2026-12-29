// A route in both directions. The same moving location is used
// for rendering the guest and for player/companion collision.
const floor = (spot) => spot.y;
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Stop short of whoever's in the way, including a trailing companion.
// Let someone behind us go by without turning to follow them.
function room(x, y, z, spot, ux, uz) {
  if (Math.abs(spot.y - y) > 1.55) return Infinity;
  const dx = x - spot.x,
    dz = z - spot.z;
  const along = dx * ux + dz * uz,
    side = Math.abs(dx * uz - dz * ux);
  if (along <= 0 || side >= 0.89) return Infinity;
  return Math.max(0, along - Math.sqrt(0.89 ** 2 - side * side));
}

export function stroll(spot, delay, stops, look, surface = floor, pace = .76) {
  let i = 0,
    delta = 1,
    waiting = delay,
    elapsed = 0,
    speed = 0;
  spot.stroll = ({ rig, phase }, dt, x, y, z, companion) => {
    dt = Math.min(0.1, dt);
    if (waiting > 0 && (waiting -= dt) <= 0) {
      if (!stops[i + delta]) delta = -delta;
      i += delta;
    }
    const next = stops[i];
    const dx = next.x - spot.x,
      dz = next.z - spot.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.001) {
      const ux = dx / d,
        uz = dz / d;
      let free = Math.min(d, room(x, y, z, spot, ux, uz));
      if (companion) free = Math.min(free, room(companion.x, companion.y, companion.z, spot, ux, uz));
      spot.yaw = Math.atan2(ux, uz);
      // Bring the feet around before taking off. PersonRig advances
      // the stride from actual displacement and plants the support foot.
      const turn = angle(spot.yaw - rig.yaw);
      const stride = Math.max(0, Math.cos(turn)) * (pace + phase * 0.31);
      speed = Math.min(stride, speed + dt * 1.48, Math.sqrt(3.1 * free));
      const step = Math.min(free, speed * dt);
      spot.x += ux * step;
      spot.z += uz * step;
      rig.lookAround(dt, d < 1.15 ? angle(Math.atan2(next.tx - spot.x, next.tz - spot.z) - spot.yaw) * 0.47 : 0, 0);
      if (d - step <= 0.001) {
        waiting = next.pause ?? 8 + phase * 7 + i * 1.7;
        elapsed = speed = 0;
      }
    } else {
      spot.yaw = Math.atan2(next.tx - spot.x, next.tz - spot.z);
      elapsed += dt;
      look(rig, phase, elapsed, spot, next, dt);
    }
    spot.y = surface(spot, spot.x, spot.z);
    rig.update(dt, spot.x, spot.z, spot.yaw, surface, spot);
  };
}
