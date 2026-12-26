import { BUS_DOORS } from './bus-layout.js';

// Share the same walking clearance for the prompt, the actual
// boarding and the landing. Don't reach through a shelter wall.
function clearPath(from, at, world, floor) {
  const dx = at.x - from.x,
    dz = at.z - from.z,
    dy = at.y - from.y;
  const d = Math.hypot(dx, dz);
  if (Math.abs(dy) > 0.23 + d * 0.12 || !world.clearAccess(from, at.x, at.y, at.z, null, true)) return false;
  // A gap in a bridge or a lower street can lie between two good ends.
  for (let k = 0.72; k < d; k += 0.72) {
    const u = k / d;
    const h = floor(from.x + u * dx, from.z + u * dz);
    if (Math.abs(h - (from.y + u * dy)) > 0.3) return false;
  }
  return true;
}

// Extend the usual reach only at the edge of the first sidewalk
// across a wide stop. A player should be able to wait out of traffic.
export function boardFrom(bus, x, z, nearby, world, blockAt) {
  const yaw = bus.yaw + (bus.yawOffset || 0),
    c = Math.cos(yaw),
    s = Math.sin(yaw);
  const right = (z - bus.z) * s - (x - bus.x) * c;
  if (right < 1.1) return false;
  const along = (x - bus.x) * s + (z - bus.z) * c - BUS_DOORS[0];
  if (!nearby) {
    if (Math.abs(along) > 3.5) return false;
    const block = blockAt(x, z);
    if (!block || block.median) return false;
    for (let r = 2.6; r < right - 1.25; r += 0.7) {
      const b = blockAt(x + c * r, z - s * r);
      if (b && !b.median) return false;
    }
  }
  const floor = (x, z) => world.getGroundHeight(x, z, 'person', bus._gy);
  const dx = bus.x + BUS_DOORS[0] * s - 1.65 * c,
    dz = bus.z + BUS_DOORS[0] * c + 1.65 * s;
  const here = world.entities?.[world.activeMode]?.position;
  const at = { x, z, y: here?.x === x && here.z === z ? here.y : floor(x, z) };
  const foot = { x: dx, y: floor(dx, dz), z: dz };
  if (Math.abs(foot.y - bus._gy) > 1.1) return false;
  return clearPath(foot, at, world, floor);
}

// The bus may be several metres out from the curb across a bike
// lane or a parking bay. Find the first sidewalk on the door side.
// Run once when getting off, including at the end of a route.
export function curbExit(ride, world, blockAt) {
  const c = Math.cos(ride.yaw),
    s = Math.sin(ride.yaw);
  const floor = (x, z) => world.getGroundHeight(x, z, 'person', ride.frame?.elements[13]);
  function room(at) {
    if (!world.canStandAt(at)) return false;
    for (const p of world.traffic?.peds || []) {
      if (p.placed && (p.x - at.x) ** 2 + (p.z - at.z) ** 2 < 0.87 ** 2) return false;
    }
    for (const v of world.traffic?.vehicles || []) {
      if (!v.edge || Math.abs(v._gy - at.y) > 2.5) continue;
      const dx = at.x - v.x,
        dz = at.z - v.z;
      if (Math.abs(dx) + Math.abs(dz) > (v.half + 2) * 2) continue;
      const yaw = v.yaw + (v.yawOffset || 0),
        co = Math.cos(yaw),
        si = Math.sin(yaw);
      if (Math.abs(dx * co - dz * si) < v.halfWidth + 0.52 && Math.abs(dx * si + dz * co) < v.half + 0.52) return false;
    }
    return true;
  }
  // Face along the sidewalk. Prefer a full first stride and a clear
  // view behind the rider over looking straight through a stop pole.
  function openWalk(at) {
    for (const run of [1.15, -4.8]) {
      const x = at.x + s * run,
        z = at.z + c * run;
      if (!world.clearAccess(at, x, floor(x, z), z, null, true)) return false;
    }
    return true;
  }
  let fallback;
  for (const door of BUS_DOORS) {
    const xx = ride.x + s * door,
      zz = ride.z + c * door;
    const x = xx - c * 1.65,
      z = zz + s * 1.65;
    const from = { x, z, y: floor(x, z) };
    if (Math.abs(from.y - ride.frame?.elements[13]) > 1.1) continue;
    function reachable(x, z) {
      const y = floor(x, z),
        at = { x, y, z };
      if (room(at) && clearPath(from, at, world, floor)) return at;
    }
    let closest;
    for (const along of [0, 1, -1, 2, -2, 3, -3]) {
      const ax = xx + s * along,
        az = zz + c * along;
      for (let r = 1.65; r < 12; r += 0.4) {
        const bx = ax - c * r,
          bz = az + s * r;
        const block = blockAt(bx, bz);
        if (!block || block.median) continue;
        for (const inset of [0.84, 1.57, 0.48]) {
          const tx = bx - c * inset,
            tz = bz + s * inset;
          if (blockAt(tx, tz) !== block) continue;
          const at = reachable(tx, tz);
          if (!at) continue;
          if (openWalk(at)) return at;
          closest ??= at;
        }
        break;
      }
    }
    if (closest) return closest;
    // A rural stop can have a shoulder and no raised walk.
    fallback ??= reachable(xx - c * 2.55, zz + s * 2.55);
  }
  return fallback;
}
