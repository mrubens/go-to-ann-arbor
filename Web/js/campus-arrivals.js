// Walk in the same door as the player. A route is measured out from
// one of the public openings in metres, so it follows rotated facades
// too. Leave the centre of wide doors clear for someone coming through.
import { stroll } from './indoor-walk.js';

// Opening, lane, outside landing, inside destination, initial pause.
// A negative delay starts the visitor on their way out.
const routes = {
  Hatcher: [1, .26, 11, 5.35, 1.1],
  Shapiro: [0, -.74, 10, 7.3, -2.4],
  Hill: [2, .19, 8.5, 6, 1.9],
  Union: [0, 1.06, 12.5, 8.3, -.85],
  League: [0, -.60, 11.5, 6, 2.8],
  Rackham: [2, .32, 12.5, 5.8, -3.1],
  Angell: [1, -.69, 14, 7.3, 1.5],
  UMMA: [0, .72, 8, 5.2, -4.2],
  Museum: [0, -.76, 10.5, 6.3, .8],
  Ross: [0, .78, 14, 8.2, -1.5],
  Law: [1, -.51, 9, 4.9, 3.3],
  Burton: [0, -.62, 8.3, 3.35, -3.5]
};

function looking(rig, phase, elapsed, spot, stop, dt) {
  // Wait by the steps, glance along the path, or look around the lobby.
  const turn = Math.sin(elapsed * .88 + phase * 6) * .53;
  rig.lookAround(dt, turn, stop.outside ? .03 : -.11);
  if (spot.coffee) spot.sipTime = elapsed;
}

export function campusArrivals(sp, doors, top) {
  if (!routes[sp.key]) return [];
  const guests = [];
  const openings = doors.filter(d => !d.silent);
  const keys = sp.buildingAt ? ['Hatcher', 'Shapiro'] : [sp.key];
  for (const key of keys) {
    const [index, lane, out, into, delay] = routes[key];
    const door = openings.filter(d => !sp.buildingAt || sp.buildingAt(d.x) === key)[index];
    const { x, y, z, nx, nz } = door;
    const stop = (v, turn, pause) => {
      const side = lane * (1 + v * .023);
      const px = x + nx * v + nz * side, pz = z + nz * v - nx * side;
      return { x: px, z: pz, tx: px + nx + nz * turn, tz: pz + nz - nx * turn, pause, outside: v > 0 };
    };
    const path = [stop(out, -1.8, 8 + into * .55), stop(-into, 2.25, 11 + out * .64)];
    if (delay < 0) path.reverse();
    const first = path[0];
    const floor = (_, x, z) => top(x, z, y);
    const spot = {
      x: first.x, y, z: first.z,
      yaw: Math.atan2(first.tx - first.x, first.tz - first.z),
      entrance: door, landing: path.find(p => p.outside), coffee: key === 'Union', sipTime: 0
    };
    stroll(spot, Math.abs(delay), path, looking, floor, .99);
    guests.push(spot);
  }
  return guests;
}

// A pair of leaves share a centre. Start opening before either
// hand reaches the glass and allow room behind for a follower.
export function holdsDoor(walkers, door) {
  return walkers.some(p => p.here && door.x === p.entrance.x && door.z === p.entrance.z &&
    Math.hypot(p.x - door.x, p.z - door.z) < 1.9);
}
