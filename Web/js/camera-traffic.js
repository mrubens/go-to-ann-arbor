// The traffic update uses the camera for culling, so the vehicles here
// are one step behind. Check the lens against their next position. Ease up
// early when a van approaches without lifting for the next lane over.
const smooth = (x, lo, hi) => {
  const t = Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

function cover(offset, radius, rate, horizon = 0.57, margin = 1.15, maxLead = 10) {
  const closing = -Math.sign(offset) * rate;
  const lead = Math.max(0, Math.min(maxLead, closing * horizon));
  return 1 - smooth(Math.abs(offset) - radius, 0, margin + lead);
}

// Looking back down the curb at bumper height, a van can hide the
// player long before the lens reaches its roof. Sample the sight line
// in the vehicle's frame, including the slope of the parking space.
export function parkedLift(c, entity, eye, width, turnX = 0, turnZ = 0, sightLimit = Infinity) {
  const p = entity.position;
  const focus = p.y + (entity.type === 'car' && !entity.bike ? 0.82 : 1.27);
  const o = c.obb;
  // The livery racks use this same clearance with level top bars.
  const pitch = c.parked?.pitch || 0,
    roll = c.parked?.roll || 0;
  const slope = Math.abs(pitch) * o.hz + Math.abs(roll) * o.hx;
  const roof = c.minY + c.cameraRoof;
  if (c.maxY < c.minY || c.minY - slope > Math.max(eye.y, focus) || roof + slope + 0.45 < Math.min(eye.y, focus))
    return 0;
  const x = p.x - o.cx,
    z = p.z - o.cz,
    dx = eye.x - p.x,
    dz = eye.z - p.z;
  const u = x * o.cs - z * o.sn,
    v = x * o.sn + z * o.cs;
  const side = dx * o.cs - dz * o.sn,
    run = dx * o.sn + dz * o.cs;
  const speed = entity.speed || 0;
  const lead = Math.min(8, (Math.abs(speed) + Math.abs(turnX) + Math.abs(turnZ)) * 0.55);
  if (
    Math.abs(u + side * 0.5) > o.hx + Math.abs(side) * 0.5 + lead + 3 ||
    Math.abs(v + run * 0.5) > o.hz + Math.abs(run) * 0.5 + lead + 3
  )
    return 0;
  const vx = speed * Math.sin(entity.heading || 0),
    vz = speed * Math.cos(entity.heading || 0);
  const across = vx * o.cs - vz * o.sn,
    along = vx * o.sn + vz * o.cs;
  const turnSide = turnX * o.cs - turnZ * o.sn,
    turnRun = turnX * o.sn + turnZ * o.cs;
  const slow = 1 - smooth(Math.abs(speed), 12, 22);
  let lift = 0;
  for (let i = 20; i >= 4; i--) {
    const t = i / 20,
      a = u + side * t,
      b = v + run * t;
    // A broader shoulder at the far end anticipates sweeping the
    // camera round on a long arm. Don't chase a row of parked cars
    // at speed, but always keep the near plane outside.
    const lens = i === 20;
    if (!lens && !slow) break;
    const radius = lens ? width : 0.11;
    const margin = 0.32 + 1.3 * t;
    const w = cover(a, o.hx + radius, across + t * turnSide, 0.55, margin, 8);
    if (!w) continue;
    const k = w * cover(b, o.hz + radius, along + t * turnRun, 0.55, margin, 8);
    if (!k) continue;
    const h = roof + pitch * Math.max(-o.hz, Math.min(o.hz, b)) - roll * Math.max(-o.hx, Math.min(o.hx, a));
    const high = (h + 0.12 + t * width * 0.55 - focus) / t + focus - eye.y;
    lift = Math.max(lift, lens ? k * high : Math.min(sightLimit, k * Math.min(3.6, high) * slow));
  }
  return lift;
}

export function trafficLift(traffic, entity, eye, width, dt, turnX = 0, turnZ = 0, sightLimit = Infinity) {
  if (!traffic?.vehicles || !traffic.rideHeight) return 0;
  const p = entity.position,
    dx = eye.x - p.x,
    dz = eye.z - p.z;
  const length = Math.hypot(dx, dz);
  if (length < 1 || length > 21) return 0;
  // A dog is lower than a bumper. Allow a little more height and
  // anticipation to see over a passing delivery van from that angle.
  const dog = entity.type === 'dog';
  const focus = p.y + (dog ? 0.45 : entity.type === 'car' && !entity.bike ? 0.82 : 1.27);
  const horizon = dog ? 0.84 : 0.57;
  const speed = entity.speed || 0;
  const low = 1 - smooth(Math.abs(speed), 5, 14);
  const vx = speed * Math.sin(entity.heading || 0),
    vz = speed * Math.cos(entity.heading || 0);
  let lift = 0;
  for (const v of traffic.vehicles) {
    if (!v.edge || !v.cameraRoof) continue;
    const reach = length + v.half + 12;
    const x = v.x - p.x,
      z = v.z - p.z;
    if (x * x + z * z > reach * reach) continue;
    const floor = v.ay ?? traffic.rideHeight(v);
    if (floor > eye.y + 0.24 || floor + v.cameraRoof < Math.min(focus, eye.y) - 0.4) continue;
    const angle = v.yaw + (v.yawOffset || 0),
      sn = Math.sin(angle),
      cs = Math.cos(angle);
    const across = x * cs - z * sn;
    const along = x * sn + z * cs + v.speed * Math.min(dt, 0.075);
    const drift = vz * sn - vx * cs,
      closing = v.speed - vx * sn - vz * cs;
    const cross = dx * cs - dz * sn,
      run = dx * sn + dz * cs;
    const turnSide = turnZ * sn - turnX * cs,
      turnRun = -turnX * sn - turnZ * cs;
    const roof = floor + v.cameraRoof;
    // Keep the near plane out even at highway speeds. A car passing
    // further along the arm shouldn't swing the view over the intersection.
    const lens =
      cover(across - cross, v.halfWidth + width, drift + turnSide) *
      cover(along - run, v.half + width, closing + turnRun);
    lift = Math.max(lift, lens * (roof + 0.13 + width * 0.65 - eye.y));
    if (!low || roof <= Math.min(eye.y, focus)) continue;
    for (let i = 11; i >= 4; i--) {
      const t = i / 12;
      const side = cover(across - t * cross, v.halfWidth, drift + t * turnSide, horizon);
      if (!side) continue;
      const front = cover(along - t * run, v.half, closing + t * turnRun, horizon);
      const high = (roof + 0.18 - focus) / t + focus - eye.y;
      const weight = low * smooth(t, 0.27, 0.57);
      lift = Math.max(lift, Math.min(sightLimit, Math.min(dog ? 4.38 : 2.36, high) * side * front * weight));
    }
  }
  return lift;
}
