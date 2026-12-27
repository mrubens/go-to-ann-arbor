// A pair uses two of the sidewalk's existing clear walking lines. Never
// invent an offset path through a tree, a patio or into the road.
function freeToWalk(p, clock) {
  return p.placed && p.route?.edge && !p.node && !p.seat && !p.toBus && !p.nextRoute &&
    !p.dog && !p.rig.pet && !p.ragdoll && !p.waiting && !p.pause && p.speed < 2 &&
    !p.dodge && !p.dodgeTarget && !p.returning && clock >= p.avoidUntil &&
    (p.dir > 0 ? p.len - p.t : p.t) > 4.1;
}

export function companionLane(p, lanes, out) {
  if ((p.dir > 0 ? p.len - p.t : p.t) < 10) return false;
  for (const lane of lanes) {
    if (p.route === lane || lane.block !== p.route.block || lane.ux*p.ux + lane.uz*p.uz < .999) continue;
    const dx = p.x - lane.ax, dz = p.z - lane.az;
    const side = Math.abs(dx*lane.uz - dz*lane.ux);
    if (side < .9 || side > 1.4) continue;
    const t = dx*lane.ux + dz*lane.uz + .26 * Math.sin(19 * p.rig.seed);
    if (Math.min(t, lane.len - t) < 1 || (p.dir > 0 ? lane.len - t : t) < 10) continue;
    out.route = lane;
    out.t = t;
    return true;
  }
  return false;
}

export function inStep(a, b, clock) {
  if (!freeToWalk(a, clock) || !freeToWalk(b, clock) ||
      a.route.edge !== b.route.edge || a.route.block !== b.route.block ||
      (a.ux*b.ux + a.uz*b.uz) * a.dir * b.dir < .999) return false;
  const dx = b.x - a.x, dz = b.z - a.z;
  const side = Math.abs(dx*a.uz - dz*a.ux);
  return side > .8 && side < 1.5 && Math.abs(dx*a.ux + dz*a.uz) < .85;
}

export function startChat(a, b, walking) {
  const duration = walking ? 12 + 14 * Math.random() : 6 + 6 * Math.random();
  a.conversation = b.conversation = {
    a, b, walking, duration, remaining: duration,
    pace: walking ? Math.min(a.speed, b.speed) : 0, correction: 0
  };
}

// Compare both walkers before either has taken this frame's step. Each
// still brakes, passes, crosses and responds to vehicles independently.
export function keepPace(pair, clock) {
  const { a, b } = pair;
  if (!inStep(a, b, clock)) return false;
  const lead = ((b.x-a.x)*a.ux + (b.z-a.z)*a.uz) * a.dir;
  const offset = .17 * Math.sin((pair.duration - pair.remaining) * .75 + a.rig.seed);
  pair.correction = Math.max(-.21, Math.min(.21, (lead - offset) * .47));
  return true;
}

export function walkingSpeed(p) {
  const c = p.conversation;
  if (!c) return p.browse?.speed ?? p.speed;
  if (!c.walking) return 0;
  return c.pace + (p === c.a ? c.correction : -c.correction);
}
