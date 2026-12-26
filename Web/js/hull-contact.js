// Horizontal outlines in metres. The kayak follows touring-kayak's
// moulded edge. The open boats follow the curved gunwale, the pedal
// boat its two pontoons and the runabout its transom and outboard.
const stations = [-1, -0.94, -0.76, -0.45, 0, 0.45, 0.76, 0.94, 1];
function sides(length, width) {
  const side = stations.map((t) => [Math.max(0.025, width(t)), t * length]);
  return side
    .concat(
      side
        .slice()
        .reverse()
        .map(([x, z]) => [-x, z])
    )
    .flat();
}
const profiles = {
  kayak: sides(1.86, (t) => 0.365 * (1 - 0.96 * Math.abs(t) ** 1.88) + 0.015),
  canoe: sides(2.41, (t) => 0.42 * Math.sqrt(1 - t * t) * (1 - 0.6 * t * t) + 0.021),
  rowboat: sides(1.91, (t) => 0.7 * Math.sqrt(1 - t * t) * (1 - 0.6 * t * t) + 0.025),
  paddleboat: sides(
    1.36,
    (t) => 0.8 * (1 - Math.abs(t) ** (2 / 0.55)) ** 0.225 * (1 - 0.22 * Math.max(t, 0) ** 2) + 0.02
  ),
  // The outboard extends .66 m past the transom when backing up.
  motorboat: [0.28, -3.7, ...sides(3.02, (t) => 1.18 * Math.sqrt(1 - ((1 + t) * 0.5) ** 2.6) + 0.024), -0.28, -3.7],
  tube: circle(0.7)
};
function circle(radius) {
  const points = [];
  for (let k = 0; k < 20; k++) {
    const a = (k * Math.PI) / 10;
    points.push(Math.cos(a) * radius, Math.sin(a) * radius);
  }
  return points;
}
function reach(points) {
  let r = 0;
  for (let i = 0; i < points.length; i += 2) r = Math.max(r, Math.hypot(points[i], points[i + 1]));
  return r;
}
const radii = Object.fromEntries(Object.entries(profiles).map(([kind, points]) => [kind, reach(points)]));
export const HULL_REACH = Math.max(...Object.values(radii));

// Distance aft in the viewing direction. The camera can pitch down
// far enough for the transom to become the nearest part of the shot.
export function nearHull(kind, yaw) {
  const points = profiles[kind] ?? profiles.kayak;
  const sn = Math.sin(yaw),
    cs = Math.cos(yaw);
  let aft = 0;
  for (let i = 0; i < points.length; i += 2) {
    aft = Math.max(aft, -points[i] * sn - points[i + 1] * cs);
  }
  return aft;
}

// Vertices relative to the centre, to keep the same precision on
// both sides of the city. Reuse the two moving outlines every frame.
export function hullAt(x, z, yaw, kind, out = {}) {
  const style = kind === 'pedal' ? 'paddleboat' : kind;
  const shape = profiles[style] ?? profiles.kayak;
  out.round = style === 'tube';
  if (out.round) yaw = 0;
  const s = Math.sin(yaw),
    c = Math.cos(yaw);
  const p = (out.points ??= []);
  p.length = shape.length;
  for (let i = 0; i < p.length; i += 2) {
    p[i] = c * shape[i] + s * shape[i + 1];
    p[i + 1] = c * shape[i + 1] - s * shape[i];
  }
  out.x = x;
  out.z = z;
  out.r = radii[style] ?? radii.kayak;
  return out;
}

// Measure under the keel and at the outline of the boat. Sample
// the spaces between them too, where the keel is lower and a quay
// or a steep triangle of shore can poke through a long cockpit.
const sounding = {};
export function keelClearance(depth, x, z, yaw, kind) {
  const draft = kind === 'motorboat' ? 0.32 : kind === 'tube' ? 0.09 : 0.17;
  let clearance = depth(x, z) - draft;
  const { points } = hullAt(0, 0, yaw, kind, sounding);
  for (let j = 0; j < points.length; j += 2) {
    const dx = points[j],
      dz = points[j + 1];
    clearance = Math.min(clearance, depth(x + dx, z + dz) - 0.045, depth(x + dx * 0.72, z + dz * 0.72) - draft * 0.63);
  }
  return clearance;
}

export function pierOutline({ x, z, ux, uz, along, across, r }) {
  if (r != null) return { x, z, r, round: true, points: circle(r) };
  const a = ux * along,
    b = uz * along,
    c = -uz * across,
    d = ux * across;
  return { x, z, r: Math.hypot(along, across), points: [a + c, b + d, a - c, b - d, -a - c, -b - d, c - a, d - b] };
}

// The bevels where dock runs meet use the offsets from the planks.
// Their centre vertex can extend beyond the chord at a T junction.
export function dockOutline({ ax, az, tx, tz, len, hw, start = [0, 0], end = [0, 0] }) {
  const points = [];
  let r = 0;
  function add(u, v) {
    const d = u - len * 0.5;
    points.push(tx * d - tz * v, tz * d + tx * v);
    r = Math.max(r, Math.hypot(d, v));
  }
  add(start[0], -hw);
  if (start[0] + start[1] > 1e-6) add(0, 0);
  add(start[1], hw);
  add(len - end[1], hw);
  if (end[0] + end[1] > 1e-6) add(len, 0);
  add(len - end[0], -hw);
  return { x: ax + tx * len * 0.5, z: az + tz * len * 0.5, r, points };
}

// Separating axes of both convex outlines. Against a fixed obstacle
// rewind this tick along the incoming path to find the face we met.
// Pushing through the nearest edge instead can send a bow sideways
// into the seam between two planks. When already touching or turning
// on the spot we use the shortest way out.
export function clearHull(a, b, push, from) {
  const dx = a.x + push.x - b.x,
    dz = a.z + push.z - b.z;
  if (dx * dx + dz * dz >= (a.r + b.r) ** 2) return 0;
  if (a.round && b.round) {
    const d = Math.hypot(dx, dz),
      overlap = a.r + b.r - d;
    if (overlap < 1e-7) return 0;
    const x = d > 1e-7 ? dx / d : 1,
      z = d > 1e-7 ? dz / d : 0;
    push.armX = -a.r * x;
    push.armZ = -a.r * z;
    push.x += x * overlap;
    push.z += z * overlap;
    push.rewind = 0;
    return overlap;
  }
  const vx = from ? a.x + push.x - from.x : 0,
    vz = from ? a.z + push.z - from.z : 0;
  let rewind = Infinity;
  const A = a.points,
    B = b.points;
  let depth = Infinity,
    nx = 0,
    nz = 0,
    face = 0;
  for (let side = 0; side < 2; side++) {
    const P = side ? B : A;
    for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
      const ex = P[i + 1] - P[j + 1],
        ez = P[j] - P[i];
      const length = Math.sqrt(ex * ex + ez * ez);
      if (length < 1e-8) continue;
      const x = ex / length,
        z = ez / length;
      let lo = Infinity,
        hi = -Infinity,
        low = Infinity,
        high = -Infinity;
      for (let k = 0; k < A.length; k += 2) {
        const u = A[k] * x + A[k + 1] * z;
        lo = Math.min(lo, u);
        hi = Math.max(hi, u);
      }
      for (let k = 0; k < B.length; k += 2) {
        const v = B[k] * x + B[k + 1] * z;
        low = Math.min(low, v);
        high = Math.max(high, v);
      }
      const d = x * dx + z * dz;
      const plus = high - lo - d,
        minus = hi + d - low;
      if (plus < 1e-7 || minus < 1e-7) return 0;
      const closing = -(vx * x + vz * z);
      if (closing > 1e-7 && plus <= closing + 1e-6 && plus / closing < rewind) {
        rewind = plus / closing;
        depth = plus;
        nx = x;
        nz = z;
        face = lo;
      } else if (closing < -1e-7 && minus <= -closing + 1e-6 && minus / -closing < rewind) {
        rewind = minus / -closing;
        depth = minus;
        nx = -x;
        nz = -z;
        face = -hi;
      }
      if (rewind < Infinity) continue;
      if (plus < depth) {
        depth = plus;
        nx = x;
        nz = z;
        face = lo;
      }
      if (minus < depth) {
        depth = minus;
        nx = -x;
        nz = -z;
        face = -hi;
      }
    }
  }
  if (!Number.isFinite(depth)) return 0;
  push.rewind = rewind < Infinity ? rewind : 0;
  // The midpoint of the two supporting features' shared span is
  // where the knock sounds. A bow strike and a broadside against a
  // post have different lever arms, even with the same normal.
  let left = -Infinity,
    right = Infinity;
  for (let side = 0; side < 2; side++) {
    const p = side ? B : A;
    let lo = Infinity,
      hi = -Infinity;
    for (let i = 0; i < p.length; i += 2) {
      const x = side ? p[i] - dx : p[i],
        z = side ? p[i + 1] - dz : p[i + 1];
      if (Math.abs(x * nx + z * nz - face - (side ? depth : 0)) > 1e-5) continue;
      const t = z * nx - x * nz + (side ? (vz * nx - vx * nz) * push.rewind : 0);
      lo = Math.min(lo, t);
      hi = Math.max(hi, t);
    }
    left = Math.max(left, lo);
    right = Math.min(right, hi);
  }
  const tangent = (left + right) * 0.5;
  push.armX = face * nx - tangent * nz;
  push.armZ = face * nz + tangent * nx;
  push.x += nx * depth;
  push.z += nz * depth;
  return depth;
}

// Resolve the earliest hit first. Test the remaining pieces from
// the corrected point, avoiding duplicate impulses at joins.
const trial = {};
export function clearFixed(a, pieces, push, from) {
  for (let pass = 0; pass < 3; pass++) {
    let hits = 0,
      best = -1,
      depth = 0;
    const x = push.x,
      z = push.z;
    for (const b of pieces) {
      trial.x = x;
      trial.z = z;
      const overlap = clearHull(a, b.outline, trial, from);
      if (!overlap) continue;
      hits++;
      if (trial.rewind < best || (trial.rewind === best && overlap <= depth)) continue;
      best = trial.rewind;
      depth = overlap;
      push.x = trial.x;
      push.z = trial.z;
      push.armX = trial.armX;
      push.armZ = trial.armZ;
    }
    if (hits < 2) break;
  }
}

// Drop only the closing component of the velocity at a dock. Split
// the surviving motion between the keel and sideways slip so the next
// stroke can take the boat along the dock or back it straight out.
export function deflectHull(k, hit, dt, afloat) {
  const depth = Math.hypot(hit.x, hit.z);
  if (depth < 1e-7) return 0;
  const nx = hit.x / depth,
    nz = hit.z / depth;
  const fx = Math.sin(k.heading),
    fz = Math.cos(k.heading);
  const normal = fx * nx + fz * nz;
  const close = -(k.speed * normal + k.driftX * nx + k.driftZ * nz);
  // Clear a whole tick's travel, even at planing speed. Ease large
  // corrections on a reload where the boat can start inside a pier.
  const step = Math.min(depth, Math.max(0.6, Math.abs(close) * dt + 0.2));
  const x = k.position.x + nx * step,
    z = k.position.z + nz * step;
  if (afloat(x, z)) {
    k.position.x = x;
    k.position.z = z;
  }
  if (close <= 0) return 0;
  k.speed += close * normal;
  k.driftX += close * (nx - normal * fx);
  k.driftZ += close * (nz - normal * fz);
  // A knock at one end turns the boat away from the obstruction.
  // Ignore tiny repeated corrections from wind or the river current.
  if (close > 0.3 && k.boat !== 'tube') {
    const torque = hit.armZ * nx - hit.armX * nz;
    k.turnVel += Math.max(-0.36, Math.min(0.36, torque * 0.065 * close));
  }
  return close;
}
