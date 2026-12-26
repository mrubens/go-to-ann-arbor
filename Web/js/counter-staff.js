import * as THREE from 'three/webgpu';

// The aisle behind each counter has one clear axis. Use the ordinary
// foot plants through the turns as well as the straight part of the walk.
const floor = spot => spot.y;
const hand = new THREE.Vector3();
const smooth = THREE.MathUtils.smoothstep;
const clamp = THREE.MathUtils.clamp;

export function workCounter(person, dt, time, destination, forward = 0, lookDown = 0) {
  const { spot, phase, rig } = person;
  const half = spot.roam / 2;
  const walk = person.walk ??= {
    offset: (phase-.5) * spot.roam, end: phase < .5 ? 1 : -1,
    speed: 0, rest: 0, stops: 0, busy: 0
  };
  if (destination == null && walk.rest > 1.76 + .64 * Math.sin(phase * 12 + walk.stops)) {
    walk.end *= -1;
    walk.stops++;
    walk.rest = 0;
  }
  const gap = (destination ?? half * walk.end) - walk.offset;
  const dist = Math.abs(gap);
  // Ease into the turn as the last shoe plants. On departure the gaze
  // leads, then the torso and feet turn before we gain much speed.
  const heading = Math.atan2(spot.rx * Math.sign(gap), spot.rz * Math.sign(gap));
  const angle = Math.atan2(Math.sin(heading-spot.yaw),Math.cos(heading-spot.yaw));
  const facing = spot.yaw + angle * smooth(dist, .012, .38);
  const turn = Math.cos(rig.yaw-facing);
  const pace = destination == null ? 1.19 : 1.63;
  const speed = Math.sign(gap) * Math.min(pace, Math.sqrt(5.4 * dist)) * smooth(turn, -.17, .67);
  walk.speed += clamp(speed - walk.speed, -3.6*dt, 3.6*dt);
  const step = walk.speed * dt;
  if (Math.abs(step) >= dist && step*gap >= 0) {
    walk.offset += gap;
    walk.speed = 0;
  } else walk.offset += step;
  walk.rest = Math.abs(walk.speed)<.03 && dist<.016 ? walk.rest+dt : 0;
  const x = spot.x + spot.rx * walk.offset + Math.sin(spot.yaw) * forward;
  const z = spot.z + spot.rz * walk.offset + Math.cos(spot.yaw) * forward;
  const working = destination == null && walk.rest > .06;
  walk.busy = clamp(walk.busy + (working ? 2.3 : -3.6)*dt, 0, 1);
  const work = smooth(walk.busy, 0, 1);
  const atCounter = spot.h != null;
  rig.lookAround(dt, work * (atCounter ? .14 : .37) * Math.sin(time*1.3 + phase*7), work * (atCounter ? .29 : .06) + lookDown);
  rig.update(dt, x, z, facing, floor, spot);
  if (work > 0 && atCounter) {
    // Reach down behind the case, then up to the rail. Never slide the
    // hands along it while travelling to the next tray.
    const reach = Math.sin(Math.min(1, walk.rest / 1.42) * Math.PI);
    const f = Math.sin(spot.yaw), c = Math.cos(spot.yaw);
    for (let side=1; side>=-1; side-=2) {
      const d = side === 1 ? .26 : .27 + .21 * reach;
      hand.set(x + d*f + .19*side*c, spot.y + spot.h + .13 + (side===1 ? 0 : .16*reach), z + d*c - .19*side*f);
      rig.reachHand(side===1 ? 0 : 1, hand, work);
    }
  }
  return walk;
}
