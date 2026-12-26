import assert from 'node:assert/strict';
import './offline-scene.mjs';
location.search = '?tier=light';
globalThis.Path2D = class extends Path2D {
  roundRect() {}
  arc() {}
  closePath() {}
  bezierCurveTo() {}
  quadraticCurveTo() {}
};
const { Object3D, Vector3, Quaternion, Matrix4, Group, PerspectiveCamera } = await import('three/webgpu');
const { PersonRig, PersonCrowd, PERSON_BONES: B } = await import('../../Web/js/pedestrians.js');
const { busBoarding, cancelBoarding } = await import('../../Web/js/bus-boarding.js');
const { roadFoot, deckFoot, forward } = await import('../../Web/js/bus-step.js');
const { RIDER, BUS_DOORS } = await import('../../Web/js/bus-layout.js');

const busFrame = new Object3D(),
  invert = new Matrix4(),
  q = new Quaternion();
const people = new PersonCrowd(2);
const deck = RIDER.y,
  door = BUS_DOORS[0];
const worst = {};
let samples = 0;
function record(name, value) {
  assert(Number.isFinite(value), name);
  worst[name] = Math.max(worst[name] ?? 0, value);
}
let minRail = Infinity,
  minInside = Infinity;
for (const fps of [12, 30, 60, 120])
  for (const scale of [0.91, 1, 1.07])
    for (const grade of [-0.07, 0, 0.08])
      for (const curb of [0, 0.14]) {
        const dt = 1 / fps,
          yaw = (scale - 0.94) * 23 + grade * 7,
          c = Math.cos(yaw),
          s = Math.sin(yaw);
        const rig = new PersonRig({ seed: 1.25, scale, female: scale < 1 });
        const origin = new Vector3(1118, 12, -110.5);
        const floor = (x, z) => origin.y + curb + grade * ((x - origin.x) * s + (z - origin.z) * c);
        const p = { rig, index: 3, placed: false, onBoard: true };
        const rider = { p, age: 0 };
        const bus = { boarder: rider, um: grade < 0, standee: {}, speed: 0, doors: 1, dwellUntil: 12 };
        const tick = busBoarding({ floorAt: floor });
        const shoe = [null, null];
        let last,
          hadGrip = false,
          swiped = false,
          rear = false,
          shoeOnTop = false;
        let priorHeld;
        for (let j = 0; j < 17 * fps && bus.boarder; j++) {
          const t = j * dt,
            running = Math.max(0, t - 6);
          if (t > 7.5) {
            bus.dwellUntil = 0;
            bus.standee = null;
          }
          busFrame.position.copy(origin);
          busFrame.position.y -= 0.034 * Math.max(0, 1 - running);
          busFrame.position.z -= 4 * running;
          busFrame.rotation.set(
            -Math.atan(grade),
            yaw + running * 0.11,
            0.029 * Math.max(0, 1 - running) + 0.018 * Math.sin(running),
            'YXZ'
          );
          busFrame.updateMatrixWorld();
          const m = busFrame.matrix;
          invert.copy(m).invert();
          tick(bus, m, 9, t, dt);
          assert(rig.pose.every(Number.isFinite));
          const local = (v) => (rider.inside ? v : v.applyMatrix4(invert));
          const pos = local(new Vector3(rig.x, rig.pelvisY, rig.z));
          const now = local(rig.boneTransform(B.PELVIS, new Vector3(), q));
          if (last) {
            record('move', now.distanceTo(last));
            record('speed', now.distanceTo(last) / dt);
            record('rise', Math.abs(now.y - last.y) / dt);
          }
          last = now;
          const hand = local(rig.handAt(0, new Vector3()));
          if (!rider.inside) {
            if (-pos.x >= 0.935 && -pos.x < 1.17) {
              hadGrip = true;
              record('entryGrip', Math.hypot(hand.x + 0.952, hand.z - (door - 0.557)));
            }
            for (let i = 0; i < 2; i++) {
              const f = rig.feet[i],
                loc = local(new Vector3(f.px, f.py, f.pz));
              if (loc.x < -1.31) assert(f.py >= floor(f.px, f.pz) - 0.006);
              else {
                record('belowFloor', deck - loc.y);
                if (f.contact === 1) shoeOnTop = true;
              }
              if (f.contact === 1) {
                if (shoe[i]) record('slip', loc.distanceTo(shoe[i]));
                shoe[i] = loc;
                const ankle = rig.boneTransform(i ? B.FOOT_R : B.FOOT_L, new Vector3(), q);
                record('ankle', ankle.distanceTo(new Vector3(f.ax, f.ay, f.az)));
              } else shoe[i] = null;
            }
            assert(rig.feet.some((f) => f.contact === 1));
            record('drift', Math.abs(pos.z - door));
          } else {
            const t = rider.aisleTime;
            assert.equal(!!rider.pass, !bus.um && t < 1.16);
            if (rider.pass) {
              const card = new Vector3().setFromMatrixPosition(rider.pass);
              // Measure both ends of the pinch in the pass frame.
              const palm = rig.boneTransform(B.GRIP_R, new Vector3(), q);
              const wrist = new Vector3(0, 0.07 * rig.s, 0).applyQuaternion(q).add(palm);
              const into = rider.pass.clone().invert();
              for (const pt of [new Vector3(0.04, 0.0026, -0.032), new Vector3(0.0102, -0.011, -0.027)]) {
                pt.multiplyScalar(rig.s).applyQuaternion(q).add(palm).applyMatrix4(into);
                record('pinch', Math.abs(pt.x));
                assert(Math.abs(pt.z) < 0.043 && Math.abs(pt.y) < 0.027);
              }
              const elbow = rig.boneTransform(B.FOREARM_R, new Vector3(), q);
              record('wrist', Math.abs(wrist.distanceTo(elbow) - 0.255 * rig.s));
              for (const along of [-0.043, 0.043]) {
                const corner = new Vector3(0, -0.027, along).applyMatrix4(rider.pass);
                if (Math.abs(corner.x + 0.121) < 0.15 && Math.abs(corner.z - 4.891) < 0.165)
                  record('clearance', Math.max(0, 1.326 - corner.y));
              }
              if (t >= 0.48 && t <= 0.76) {
                if (swiped) assert(swiped.z > card.z);
                swiped = card;
                record('slot', Math.hypot(card.x + 0.218, card.y - 1.355));
              }
            }
            const holding = rider.aisleTime > 4.53 && !rider.toRear;
            if (holding) {
              record('frontGrip', Math.hypot(hand.x + 0.434, hand.z - 1.526));
              if (priorHeld)
                for (const [i, f] of rig.feet.entries())
                  if (!f.swing && priorHeld[i][2])
                    record('heldSlip', Math.hypot(f.px - priorHeld[i][0], f.pz - priorHeld[i][1]));
              priorHeld = rig.feet.map((f) => [f.px, f.pz, !f.swing]);
            }
            if (rider.toRear && rider.aisleTime - rider.toRear > 3.84) {
              rear = true;
              record('rearGrip', Math.hypot(hand.x + 0.434, hand.z + 0.882));
            }
            for (const [x, z] of [
              [-0.694, 3.998],
              [0.048, 4.292],
              [-0.952, 4.333],
              [-0.434, 1.526],
              [-0.434, -0.882]
            ]) {
              minRail = Math.min(minRail, Math.hypot(x - pos.x, z - pos.z));
            }
            if (pos.z <= 1.5 && pos.z > -0.81) minInside = Math.min(minInside, 0.311 - Math.abs(pos.x));
            // Check the actual draw buffer against the body's local pose.
            // Turning under a rider cannot change a foot's relative position.
            if (j % 11 === 0) {
              people.begin();
              people.add(rig, 4, 0, m);
              const data = people.lods[0].pose.value.array;
              for (const b of [B.FOOT_L, B.FOOT_R, B.PELVIS, B.HEAD, B.FOREARM_L]) {
                const v = rig.boneTransform(b, new Vector3(), q).applyMatrix4(m);
                const k = b * 8;
                const draw = rig.bind[b]
                  .clone()
                  .applyQuaternion(q.fromArray(data, k))
                  .multiplyScalar(data[k + 7])
                  .add(new Vector3().fromArray(data, k + 4));
                record('draw', v.distanceTo(draw));
              }
            }
          }
          samples++;
        }
        assert(bus.standee.p === p && rear && shoeOnTop && hadGrip && (bus.um || swiped));
        assert(Math.abs(rig.x + deckFoot) < 0.001 && Math.abs(rig.z - BUS_DOORS[1] - forward) < 0.001);
      }
assert(worst.ankle < 0.004 && worst.drift < 0.09);
assert(worst.slip < 0.001 && worst.heldSlip < 0.001 && worst.belowFloor < 0.001);
assert(worst.speed < 1.93 && worst.rise < 1.7);
assert(
  worst.clearance === 0 &&
    worst.slot < 0.001 &&
    worst.pinch < 0.004 &&
    worst.wrist < 0.003 &&
    worst.entryGrip < 0.003 &&
    worst.frontGrip < 0.003 &&
    worst.rearGrip < 0.003
);
assert(worst.draw < 0.00015 && minInside > 0.29 && minRail > 0.3);
console.log({ samples, worst, minRail, minInside });

// Exercise the planner on a level curb with a waiting pedestrian. A
// vehicle on the opposite side of the street, a final stop, a blocked
// walk or a short dwell shouldn't make someone leave the bench.
function approach({
  turn = false,
  terminal = false,
  busy = false,
  late = false,
  opposite = false,
  rail = false,
  noService = false,
  obstructed = false,
  lane = 0,
  offset = 0
} = {}) {
  const stop = 17,
    sched = {},
    active = { active: busy, halfW: 0.34, x: -roadFoot, z: door };
  const world = { canStandAt: () => !obstructed, clearAccess: () => !rail, personFloor: () => 0.12 };
  const seat = {
    stop: { signs: [{ sched: noService ? {} : sched, stop }] },
    yaw: opposite ? -Math.PI * 0.5 : Math.PI * 0.5,
    x: -8,
    z: door - 1.84,
    y: 0.586,
    baseY: 0.12,
    kind: 'bench',
    covered: true
  };
  const p = { placed: true, rig: new PersonRig({ seed: 4.12, scale: 1 }), seat, baseSpeed: 1.44 };
  seat.taken = p;
  const bus = {
    lane,
    edge: { lanes: [0] },
    sched,
    speed: 0,
    doors: 1,
    conn: turn,
    stopIx: 0,
    yaw: 0,
    yawOffset: offset,
    trip: {},
    route: { stops: terminal ? [{ stop }] : [{ stop }, { stop: 27 }] },
    dwellUntil: 6,
    dwellLatest: late ? 7 : 16
  };
  const tick = busBoarding({
    peds: [p],
    player: active,
    floorAt: () => 0.12,
    access: () => world,
    hasRoom: () => true,
    unavailable: () => false
  });
  const frame = new Matrix4();
  const run = (t) => tick(bus, frame, 22, t, 1 / 30);
  run(0);
  return { bus, p, run, active };
}
for (const condition of [
  { turn: true },
  { terminal: true },
  { busy: true },
  { late: true },
  { opposite: true },
  { rail: true },
  { noService: true },
  { obstructed: true },
  { lane: 1 },
  { offset: 0.21 }
]) {
  const { bus, p } = approach(condition);
  assert(!p.departure && !p.toBus && !bus.boarder);
  assert(p.placed && !p.onBoard);
}
{
  const { bus, p, active, run } = approach();
  assert(p.departure && p.toBus === bus.boarder);
  const path = p.toBus.path;
  p.toBus.tracks = path.slice(1).map(() => ({}));
  p.route = p.toBus.tracks.at(-1);
  p.seat = null;
  p.x = p.toBus.at.x;
  p.z = p.toBus.at.z;
  p.v = 0;
  active.active = true;
  run(4);
  assert(p.placed && !p.onBoard && bus.dwellUntil > 6 && bus.dwellUntil <= bus.dwellLatest);
  run(14);
  assert(!p.toBus && !bus.boarder && p.dir === -1 && p.nextRoute[0].dir === -1);
}
{
  const { bus, p } = approach();
  assert(p.toBus);
  cancelBoarding(bus);
  assert(!bus.boarder && !p.onBoard && !p.toBus);
  assert(p.placed && p.seat.taken === p);
}

// The actual route and collision geometry at the Ruthven stop. A
// passenger moves from a covered bench to the Blue Bus without ever
// occupying a seat and an aisle, or being submitted twice.
const { detroitInstant, setCalendarTime, transitClock: clock } = await import('../../Web/js/game-clock.js');
const { loadTheRide } = await import('../../Web/js/theride.js');
const { createTrafficSystem } = await import('../../Web/js/traffic.js');
const { setSitSpots } = await import('../../Web/js/pedestrian-system.js');
const { LIFE } = await import('../../Web/js/street-life.js');
const { groundHeight } = await import('../../Web/js/terrain.js');
const { createSeats } = await import('../../Web/js/seats.js');
let seed = 733;
Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const feed = await Promise.all(['theride', 'umbus'].map((s) => loadTheRide('./data/' + s + '.json.gz')));
assert(feed.every(Boolean));
const traffic = createTrafficSystem(new Group(), [], [], [], [], feed);
traffic.setTrafficShare(0);
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
globalThis.__menorahWatch?.unref();
const stops = traffic.installBoarding({ racks: [], posts: [], trees: [], colliders: [] });
const access = Object.assign(Object.create(ThirdPersonControllerManager.prototype), {
  colliders: stops.colliders,
  personFloor: (x, z) => Math.max(groundHeight(x, z) + 0.178, stops.top(x, z))
});
setSitSpots(createSeats({ seats: stops.seats, boxOf: (s) => s.box }), access);
const create = document.createElement;
document.createElement = (t) =>
  t === 'div' ? { isConnected: true, setAttribute() {}, classList: { toggle() {} }, children: [] } : create(t);
document.querySelector = () => null;
document.body = { appendChild() {} };
Object.assign(LIFE, { tempF: 29, month: 12, hour: 9 });
const focus = new Vector3(1113, 28, 210),
  cam = new PerspectiveCamera(74, 16 / 9, 0.04, 350);
cam.position.copy(focus);
cam.rotation.y = 0.44;
cam.updateMatrixWorld(true);
setCalendarTime(detroitInstant('2026-12-09', '09:10'));
let tookSeat,
  walker,
  held,
  climbing = false,
  walking = false;
// Scene setup (including Three.js UUIDs) consumes random numbers.
// Start the timetable from its own repeatable stream.
seed = 733;
const dt = 1 / 30;
for (let i = 0; i < 630; i++) {
  clock.advance(dt);
  traffic.update(dt, (i + 1) * dt, focus, null, 'person', cam);
  const coach = traffic.buses.find((b) => b.boarder && b.um);
  if (!coach) continue;
  const rider = coach.boarder,
    p = rider.p;
  if (!walker) {
    assert(p.seat?.stop && p.departure);
    assert(p.seat.stop.signs.some((s) => s.sched === coach.sched && s.stop === coach.route.stops[coach.stopIx].stop));
    tookSeat = p.seat;
    walker = p;
  }
  assert.equal(p, walker);
  assert(p.placed !== !!p.onBoard && !p.ragdoll && p.rig.pose.every(Number.isFinite));
  assert(coach.standee?.p !== p);
  if (p.seat) {
    assert.equal(tookSeat.taken, p);
    continue;
  }
  assert.notEqual(tookSeat.taken, p);
  if (!p.onBoard) {
    walking = true;
    assert(p.toBus === rider && p.route.fromBus);
  } else if (!rider.inside) {
    assert(walking && !p.toBus && coach.speed < 0.06 && coach.doors > 0.99);
    climbing = true;
  } else if (rider.aisleTime > 3.86) {
    assert(climbing);
    held = coach;
    break;
  }
}
assert(held && walker.onBoard && !walker.placed);
cancelBoarding(held);
assert(!walker.onBoard && !held.boarder);
console.log('Ruthven Museum rider reached the aisle');
