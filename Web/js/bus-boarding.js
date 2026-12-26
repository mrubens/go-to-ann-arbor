// Board through the front door from a seat at this very stop. The
// person keeps their own gait, face and clothes on both sides of the
// threshold. There's no second model hidden at the door.
import { MathUtils, Vector3 } from 'three/webgpu';
import { riseAt } from './seat-departure.js';
import { atDoor, roadFoot, stepTime, upStep } from './bus-step.js';
import { aisleWalk } from './bus-aisle.js';
import { BUS_DOORS, RIDER } from './bus-layout.js';

const door = BUS_DOORS[0];
const { smoothstep } = MathUtils;
const rail = new Vector3(),
  vertical = new Vector3();
const onPavement = (floor, x, z) => floor(x, z);

// If the service changes or a person is still blocked at departure,
// follow the checked route back to the shelter. Never move a waiting
// walker onto a different bus that happens to reuse this slot.
export function cancelBoarding(bus) {
  const rider = bus.boarder;
  if (!rider) return;
  const { p, tracks } = rider;
  bus.boarder = null;
  p.toBus = null;
  if (p.onBoard) p.onBoard = false;
  else if (p.placed && !p.seat && !p.ragdoll && tracks) {
    const i = tracks.indexOf(p.route);
    if (i < 0) return;
    p.dir = -1;
    p.v = 0;
    p.pause = 0.38;
    p.nextLeg = 0;
    p.nextRoute = i
      ? tracks
          .slice(0, i)
          .reverse()
          .map((track) => ({ track, dir: -1 }))
      : null;
    tracks[0].backAtShelter = true;
  }
}

export function busBoarding({ peds, player, floorAt, access, unavailable, hasRoom }) {
  function clear(p, at) {
    return (
      hasRoom(at.x, at.z, 0.67, false, p) &&
      (!player.active || Math.hypot(at.x - player.x, at.z - player.z) > 0.48 + (player.halfL || player.halfW || 0.36))
    );
  }
  function route(frame, seat, at, world, start) {
    // Walk straight out from under the canopy, then across the
    // platform. Try a wider turn if a timetable post is in the way.
    const out = new Vector3(Math.sin(seat.yaw), 0, Math.cos(seat.yaw));
    const gate = start.clone().addScaledVector(out, 0.88);
    const point = (offset) => new Vector3(-offset, RIDER.y, door).applyMatrix4(frame);
    function link(a, b) {
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      b.y = floorAt(b.x, b.z);
      if (
        d < 0.18 ||
        Math.abs(b.y - a.y) > 0.23 + d * 0.12 ||
        !world.canStandAt(b) ||
        !world.clearAccess(a, b.x, b.y, b.z, null, true)
      )
        return false;
      for (let i = 0.43; i < d; i += 0.43) {
        const u = i / d;
        const h = floorAt(a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u);
        if (Math.abs(h - (a.y + (b.y - a.y) * u)) > 0.28) return false;
      }
      return true;
    }
    const projection = (at.x - gate.x) * out.x + (at.z - gate.z) * out.z;
    if (projection < 0.8 || !link(start, gate)) return;
    for (const offset of [1.68, 2.67, 3.92, 5.46]) {
      if (offset > projection - 0.4) break;
      const corner = point(roadFoot + offset);
      if (link(gate, corner) && link(corner, at)) return [start, gate, corner, at];
    }
    if (link(gate, at)) return [start, gate, at];
  }

  function plan(bus, frame, clock) {
    const world = access(),
      stops = bus.route?.stops;
    if (
      !world ||
      !stops?.[bus.stopIx + 1] ||
      !bus.sched ||
      !bus.dwellLatest ||
      bus.conn ||
      bus.lane + 1 !== bus.edge.lanes.length
    )
      return;
    const stop = stops[bus.stopIx].stop;
    for (const p of peds) {
      const seat = p.seat;
      if (
        !p.placed ||
        !seat?.stop ||
        p.ragdoll ||
        p.dog ||
        p.cup ||
        p.conversation ||
        p.departure ||
        p.toBus ||
        p.onBoard ||
        unavailable(p) ||
        !seat.stop.signs.some((d) => d.sched === bus.sched && d.stop === stop)
      )
        continue;
      const at = atDoor(frame, door, floorAt, world);
      if (!at || !clear(p, at)) return;
      const dx = at.x - seat.x,
        dz = at.z - seat.z;
      if (Math.hypot(dx, dz) > 17 || Math.cos(seat.yaw - bus.yaw - bus.yawOffset - Math.PI / 2) < 0.91) continue;
      const start = new Vector3(seat.x + 0.91 * Math.sin(seat.yaw), 0, seat.z + 0.91 * Math.cos(seat.yaw));
      start.y = floorAt(start.x, start.z);
      start.heading = seat.yaw;
      if (Math.abs(start.y - seat.baseY) > 0.26 || !clear(p, start) || !world.canStandAt(start)) continue;
      const path = route(frame, seat, at, world, start);
      if (!path) continue;
      const rise = riseAt(p, seat, seat.y - seat.baseY, start, world, floorAt);
      if (!rise) continue;
      const distance = path.slice(1).reduce((d, v, i) => d + path[i].distanceTo(v), 0);
      const speed = Math.max(1.35, p.baseSpeed);
      const needed = rise.motion.duration + distance / speed + stepTime + 2.4;
      if (clock + needed > bus.dwellLatest) continue;
      p.departure = rise;
      p.sitUntil = 0;
      p.toBus = { p, stopIx: bus.stopIx, path, at, speed, age: 0 };
      return p.toBus;
    }
  }

  return function boarding(bus, frame, distance, clock, dt) {
    if (!bus.boarder) {
      if (
        distance > 60 ||
        bus.doors < 0.99 ||
        bus.speed >= 0.06 ||
        Math.abs(bus.yawOffset) > 0.17 ||
        bus.dwellUntil - clock < 4 ||
        clock < (bus.boardCheck ?? 0)
      )
        return;
      bus.boardCheck = clock + 0.73;
      bus.boarder = plan(bus, frame, clock);
      if (!bus.boarder) return;
    }
    const rider = bus.boarder;
    const { p, at } = rider,
      rig = p.rig;
    if (!p.onBoard) {
      if (
        !p.placed ||
        p.ragdoll ||
        bus.stopIx !== rider.stopIx ||
        bus.speed >= 0.06 ||
        bus.doors < 0.99 ||
        bus.dwellLatest - clock < stepTime + 0.94
      ) {
        cancelBoarding(bus);
        return;
      }
      // Use the same ten-second limit as the player. Leave time to
      // close the doors once both shoes have cleared the sill.
      bus.dwellUntil = Math.max(bus.dwellUntil, Math.min(bus.dwellLatest, clock + stepTime + 1.08));
      if (p.seat || p.nextRoute || p.v > 0.2 || Math.hypot(p.x - at.x, p.z - at.z) > 0.035 || !clear(p, at)) return;
      const world = access();
      if (!world) return;
      const threshold = atDoor(frame, door, floorAt, world);
      if (!threshold || at.distanceTo(threshold) > 0.08) return;
      p.toBus = null;
      p.placed = false;
      p.v = 0;
      p.onBoard = true;
      p.rig.hold = p.hold = p.rig.tasting = p.rig.leash = 0;
      rig.reset(at.x, at.z, bus.yaw + bus.yawOffset + Math.PI * 0.5, onPavement, floorAt, false);
    }
    if (rider.age < stepTime) {
      rider.age = Math.min(stepTime, rider.age + dt);
      rig.lookAround(dt, 0, 0.32);
      const offset = upStep(rig, frame, door, rider.age, floorAt);
      const hold = smoothstep(offset, 0.67, 0.92) * (1 - smoothstep(offset, 1.18, 1.47));
      if (hold > 0) {
        rail.set(-0.952, RIDER.y + 1.248 * rig.s, door - 0.557).applyMatrix4(frame);
        vertical.setFromMatrixColumn(frame, 1);
        rig.reachHand(0, rail, hold, vertical, 0.38, 1 - hold);
      }
    } else if (aisleWalk(rider, bus, dt)) {
      bus.boarder = null;
      bus.standee = { p, check: clock + 0.5 };
    }
  };
}
