// A jogger and a bike share a path. Reserve room at the point where
// they will meet, measuring to the bars in the rider's frame. The
// person stays on their own route and eases back once both wheels pass.
export const PASS_RATE = 1.22; // m/s across the path

export function makeRoom(p, rider, now, clear) {
  if (p.node || p.conversation || p.rig.pet?.target || p.returning) return false;
  const along = p.ux * rider.fx + p.uz * rider.fz;
  if (Math.abs(along) < 0.65) return false; // crossing foot traffic
  const dx = p.x - rider.x,
    dz = p.z - rider.z;
  const ahead = dx * rider.fx + dz * rider.fz;
  const speed = p.v * p.dir;
  const closing = rider.vx * rider.fx + rider.vz * rider.fz - speed * along;
  if (closing < 0.45 || ahead < -rider.halfL - 0.65 || ahead > closing * 2.1 + 1) return false;

  const time = Math.max(0, ahead / closing);
  const drift = (speed * p.ux - rider.vx) * rider.fz - (speed * p.uz - rider.vz) * rider.fx;
  const side = dx * rider.fz - dz * rider.fx;
  const atPass = side + drift * Math.min(time, 1.25);
  const room = rider.halfW + 0.76;
  const pending = p.passUntil > now;
  if (Math.abs(atPass) > room && (!pending || Math.abs(side) > room + 0.4)) return false;
  // When centered step to the walker's right. Once committed, never
  // cross in front of the wheel to get to a slightly closer side.
  const direction = pending ? p.passSide : Math.abs(atPass) > 0.17 ? Math.sign(atPass) : -Math.sign(p.dir * along);
  const edge = Math.min(atPass * direction, side * direction) - Math.abs(drift) * Math.min(0.24, rider.halfL / closing);
  const distance = Math.max(0, room - edge) / Math.abs(along);
  const limit = p.trail ? Math.min(2, Math.max(1.35, (p.width || 3) / 2)) : 1.48;
  const line = Math.max(-limit, Math.min(limit, p.keep + p.shift + distance * direction * Math.sign(along)));
  const step = line - p.keep - p.shift;
  if (Math.abs(step) > 0.01 && !clear(p, step)) return false;

  // Leave a true last-second conflict to the normal emergency response.
  const available = Math.max(0, time - (rider.halfL + 0.25) / closing);
  const gain = Math.min(step * Math.sign(along) * direction, PASS_RATE * available) * Math.abs(along);
  if (edge + gain < rider.halfW + 0.31) return false;
  p.pass = line - p.shift;
  p.passSide = direction;
  p.passUntil = now + 0.48;
  return true;
}
