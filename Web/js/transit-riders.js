// A regular street walker keeps the same body and coat on the bus,
// down the rear step, and back onto a walkable line on this block.
import { MathUtils, Vector3 } from 'three/webgpu';
import { busBoarding } from './bus-boarding.js';
import { nextBuses } from './stop-routes.js';
import { PERSON_STYLE } from './pedestrians.js';
import { stepTime, atDoor, deckFoot, forward, downStep } from './bus-step.js';
import { BUS_DOORS, RIDER } from './bus-layout.js';

const rear = BUS_DOORS[1];
const aisle = -deckFoot;
const deck = RIDER.y;
const rail = new Vector3(),
  vertical = new Vector3(),
  shoe = new Vector3();
const { smoothstep, clamp } = MathUtils;

// Match the same service day and delays as the shelter display. One
// seat per active stop gets first pick on arrival, out of the existing
// crowd budget. Leave the others for the player and regular sitters.
export function waitingSeats(seats, now, x, z, out) {
  out.length = 0;
  const stops = new Map();
  for (const seat of seats) {
    if (!seat.stop) continue;
    const stop = seat.stop;
    // Don't fill the space alongside someone already waiting.
    if (seat.taken || seat.busy?.()) stops.set(stop, null);
    else if (!stops.has(stop)) stops.set(stop, seat);
  }
  for (const [stop, seat] of stops) {
    if (!seat) continue;
    const next = nextBuses(stop.signs, now, 1)[0];
    if (!next || next.secs > 10 * 60) continue;
    out.push(seat);
  }
  const d = (a) => (a.x - x) ** 2 + (a.z - z) ** 2;
  out.sort((a, b) => d(b) - d(a));
}

export function releaseStandee(bus) {
  if (bus.standee) bus.standee.p.onBoard = false;
  bus.standee = null;
}

export function busRiders({ peds, player, floorAt, homeFor, hasRoom, rejoin, access, unavailable }) {
  const board = busBoarding({ peds, player, floorAt, hasRoom, access, unavailable });
  // The door is on the right (negative local x). Only let someone
  // step out in the curb lane, onto the same sidewalk as the stop.
  function wayOut(bus, p, frame, s, c) {
    const world = access();
    if (!world || bus.conn || bus.lane + 1 !== bus.edge.lanes.length) return;
    const at = atDoor(frame, rear, floorAt, world);
    if (!at) return;
    const home = homeFor({
      x: at.x,
      z: at.z,
      approach(x, z) {
        const along = (x - at.x) * s + (z - at.z) * c;
        const side = (z - at.z) * s - (x - at.x) * c;
        return side > 0.66 && side < 10.6 && Math.abs(along) < 2.8;
      }
    });
    if (!home) return;
    const { track, t } = home;
    const x = track.ax + t * track.ux,
      z = track.az + t * track.uz,
      y = floorAt(x, z);
    const len = Math.hypot(x - at.x, z - at.z);
    if (
      Math.abs(at.y - y) > 0.23 + len * 0.11 ||
      !world.canStandAt({ x, y, z }) ||
      !world.clearAccess(at, x, y, z, null, true) ||
      !hasRoom(x, z, 1, false)
    )
      return;
    // Don't walk through the person at the stop or down onto a
    // second street under a bridge.
    for (let i = -0.4; i < len; i += 0.56) {
      const u = at.x + ((x - at.x) * i) / len,
        v = at.z + ((z - at.z) * i) / len;
      if (
        !hasRoom(u, v, 0.68, false) ||
        Math.abs(floorAt(u, v) - at.y) > 0.23 + i * 0.11 ||
        (player.active && Math.hypot(u - player.x, v - player.z) < 0.48 + (player.halfL || player.halfW))
      )
        return;
    }
    const dir = t < 2 || (t + 2 < track.len && p.index & 1) ? 1 : -1;
    return { at, home, x, z, dir, age: 0 };
  }

  function reserve(bus) {
    const first = (bus.unit * 43 + bus.stopIx * 17) % peds.length;
    for (let i = 0; i < peds.length; i++) {
      const p = peds[(first + i) % peds.length];
      if (p.placed || p.onBoard || p.seat || p.dog || p.conversation || p.ragdoll || p.baseSpeed > 2 || unavailable(p))
        continue;
      p.onBoard = true;
      p.rig.setStyle(bus.um ? PERSON_STYLE.MAIZE_BLUE : 0);
      p.lamp = false;
      p.hold = p.rig.hold = p.rig.leash = p.rig.crossingLook = p.rig.tasting = 0;
      p.cup = p.phone = p.browse = p.heard = p.rig.speech = p.rig.gaze = null;
      return { p, check: -1 };
    }
    return null;
  }

  // Pitch and kneeling change the height of the floor. The soles
  // ride its plane until each shoe leaves the yellow nosing.
  function surface(r, x, z) {
    const dx = x - r.ox,
      dz = z - r.oz;
    if (dx * r.c - dz * r.s < -1.31) return floorAt(x, z);
    return r.y - (r.nx * dx + r.nz * dz) / r.ny;
  }

  function update(bus, frame, distance, clock, dt) {
    if (!bus.trip || (distance > 74 && !bus.standee?.exit && (!bus.boarder || bus.boarder.inside))) return;
    if (bus.standee === undefined) bus.standee = reserve(bus);
    board(bus, frame, distance, clock, dt);
    const rider = bus.standee;
    if (!rider) return;
    const { p } = rider,
      rig = p.rig,
      m = frame.elements;
    const yaw = bus.yaw + bus.yawOffset,
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    const out = yaw - Math.PI * 0.5;
    const origin = shoe.set(0, deck, 0).applyMatrix4(frame);
    rider.c = c;
    rider.s = s;
    rider.ox = origin.x;
    rider.oz = origin.z;
    rider.y = origin.y;
    rider.nx = m[4];
    rider.ny = m[5];
    rider.nz = m[6];
    if (
      !rider.exit &&
      bus.doors >= 0.99 &&
      bus.speed < 0.06 &&
      Math.abs(bus.yawOffset) < 0.17 &&
      bus.dwellUntil - clock > stepTime + 1 &&
      clock >= rider.check
    ) {
      rider.check = clock + 0.74;
      rider.exit = wayOut(bus, p, frame, s, c);
    }
    const step = rider.exit;
    const base = shoe.set(aisle, deck, rear + forward).applyMatrix4(frame);
    let hold = 1;
    if (!step) {
      // Moving the coach is not a walking stride. Keep both feet
      // planted relative to the floor even when turning or braking.
      rig.reset(base.x, base.z, out, surface, rider, false);
      rig.pelvisY -= 0.013;
      rig.lean = clamp(-bus.roll, -0.05, 0.05);
      rig.bank = clamp(bus.pitch, -0.08, 0.08);
      rig.headTurn = 0.32 * Math.sin(clock * 0.72 + rig.seed) + 0.22 * bus.doors;
      rig.solve();
    } else if (step.age < stepTime) {
      if (!step.age) rig.reset(base.x, base.z, out, surface, rider, false);
      step.age = Math.min(stepTime, step.age + dt);
      rig.lookAround(dt, 0, 0.34 * (1 - smoothstep(step.age, 1.2, stepTime)));
      const offset = downStep(rig, frame, rear, step.age, floorAt);
      hold = 1 - smoothstep(offset, 0.36, 0.776);
    } else {
      rig.reset(step.at.x, step.at.z, out, surface, rider, false);
      releaseStandee(bus);
      rejoin(p, step);
      return;
    }
    if (hold > 0) {
      rail.set(-0.434, deck + 1.31 * rig.s, -0.882).applyMatrix4(frame);
      vertical.set(m[4], m[5], m[6]);
      rig.reachHand(0, rail, hold, vertical, 0.4, 1 - hold);
    }
    return rig;
  }
  return update;
}
