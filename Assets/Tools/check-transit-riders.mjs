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
const { Object3D, Vector3, Quaternion, Matrix4 } = await import('three/webgpu');
const { PersonRig, PERSON_BONES } = await import('../../Web/js/pedestrians.js');
const { busRiders, releaseStandee, waitingSeats } = await import('../../Web/js/transit-riders.js');
const { stepTime, roadFoot, deckFoot } = await import('../../Web/js/bus-step.js');
const { RIDER, BUS_DOORS } = await import('../../Web/js/bus-layout.js');
const { turnOnto } = await import('../../Web/js/pedestrian-routes.js');

// Treat multiple signs at a shared stop as a single queue. Keep the
// nearest open shelter first in the stack, even on a service change.
{
  const early = 1_796_825_400_000;
  const sched = {
    departures(i, ms, max) {
      assert.equal(max, 1);
      return ms === early ? [{ secs: i, short: String(i), headsign: 'Blake Transit Center' }] : [];
    }
  };
  const seat = (z, ...indices) => ({ x: 1, z, stop: { signs: indices.map((stop) => ({ sched, stop })) } });
  const first = seat(12, 621, 130),
    last = seat(18, 600),
    occupied = seat(22, 0);
  const seats = [
    { x: 2, z: 2 },
    seat(5, 610),
    first,
    { ...first, z: 13 },
    occupied,
    { ...occupied, taken: true },
    { ...seat(10, 220), busy: () => true },
    last
  ];
  const waiting = [];
  waitingSeats(seats, early, 0, 0, waiting);
  assert.deepEqual(waiting, [last, first]);
  waitingSeats(seats, early + 1000, 0, 0, waiting);
  assert.equal(waiting.length, 0);
}
const tmp = new Vector3(),
  pos = new Vector3(),
  q = new Quaternion();
const body = new Object3D(),
  inv = new Matrix4();
function service({
  scale = 1,
  grade = 0,
  yard = 5.1,
  curb = 0,
  yaw = 0,
  busy = false,
  obstacle = false,
  lane = 1,
  closed = false
} = {}) {
  const p = {
    index: 8,
    placed: false,
    onBoard: false,
    baseSpeed: 1.35,
    rig: new PersonRig({ seed: 1.618, scale, female: scale < 1 })
  };
  const peds = [
    { placed: true },
    { onBoard: true },
    { seat: {} },
    { dog: {} },
    { conversation: {} },
    { ragdoll: true },
    { baseSpeed: 3 },
    { handler: true },
    p
  ];
  const bus = {
    trip: {},
    unit: 0,
    stopIx: 0,
    um: yaw < 0,
    x: -1981,
    z: 2771,
    yaw,
    yawOffset: 0,
    pitch: 0,
    roll: 0,
    speed: 5,
    doors: 0,
    lane,
    edge: { lanes: [0, 1] },
    dwellUntil: 16
  };
  const s = Math.sin(yaw),
    c = Math.cos(yaw);
  const player = { active: false, halfW: 0.32 };
  const ground = (x, z) =>
    21 + grade * ((x - bus.x) * s + (z - bus.z) * c) + ((z - bus.z) * s - (x - bus.x) * c > 1.45 ? curb : 0);
  const world = { canStandAt: () => !closed, clearAccess: () => !obstacle };
  let finished;
  const route = { ax: bus.x - yard * c - 12 * s, az: bus.z + yard * s - 12 * c, ux: s, uz: c, len: 24, node: null };
  const step = busRiders({
    peds,
    player,
    floorAt: ground,
    homeFor(at) {
      const t = (at.x - route.ax) * s + (at.z - route.az) * c;
      const x = route.ax + t * s,
        z = route.az + t * c;
      return at.approach(x, z) && { track: route, t };
    },
    hasRoom: () => !busy,
    access: () => world,
    unavailable: (p) => p.handler,
    rejoin(walker, exit) {
      assert.equal(walker, p);
      assert(!p.onBoard && !finished);
      finished = exit;
      p.placed = true;
    }
  });
  function advance(now, dt) {
    const kneeling = bus.doors ** 2 * (3 - 2 * bus.doors);
    body.position.set(bus.x, 21 - 0.034 * kneeling, bus.z);
    body.rotation.set(-Math.atan(grade), yaw, 0.029 * kneeling, 'YXZ');
    body.updateMatrixWorld();
    inv.copy(body.matrixWorld).invert();
    return step(bus, body.matrixWorld, 15, now, dt);
  }
  return { bus, p, player, advance, ground, finish: () => finished };
}

let samples = 0,
  worstSlip = 0,
  worstAnkle = 0,
  worstHand = 0,
  pelvisSpeed = 0,
  jump = 0;
for (const fps of [12, 30, 60, 120])
  for (const scale of [0.91, 1, 1.07])
    for (const grade of [-0.074, 0, 0.079])
      for (const curb of [0, 0.144]) {
        const yaw = (scale - 0.966) * 21 + grade * 8;
        const { bus, p, advance, ground, finish } = service({ scale, grade, yaw, curb });
        const rig = p.rig,
          dt = 1 / fps;
        let prev;
        const lastSole = [null, null];
        let left = false,
          right = false;
        for (let i = 0; i < fps * 5; i++) {
          const t = i * dt;
          // Movement, kneeling and a steady stop.
          if (t < 0.6) {
            bus.x += dt * bus.speed * Math.sin(yaw);
            bus.z += dt * bus.speed * Math.cos(yaw);
          } else {
            bus.speed = 0;
            bus.doors = Math.min(1, (t - 0.6) * 1.65);
          }
          const rider = advance(t, dt);
          if (!rider) {
            assert(p.placed && finish() && !p.onBoard);
            assert(t >= 1.2 + stepTime - 0.01);
            assert(Math.abs(rig.x - finish().at.x) < 0.001 && Math.abs(rig.z - finish().at.z) < 0.001);
            assert.equal(advance(t + dt, dt), undefined);
            break;
          }
          assert(p.onBoard && !p.placed && rig === rider);
          assert(rig.pose.every(Number.isFinite));
          const local = pos.set(rig.x, rig.pelvisY, rig.z).applyMatrix4(inv);
          // Lean on a grade can shift the hip by another 8 cm inside.
          // By the door both shoulders need to be centered in the gap.
          const clearance = local.x < -0.96 ? 0.14 : 0.21;
          assert(Math.abs(local.z - BUS_DOORS[1]) < clearance);
          if (!bus.standee.exit) {
            assert(Math.abs(-local.x - deckFoot) < 0.065);
            const grasp = rig.handAt(0, tmp).applyMatrix4(inv);
            worstHand = Math.max(worstHand, Math.hypot(grasp.x + 0.434, grasp.z + 0.882));
          }
          if (prev) {
            pelvisSpeed = Math.max(pelvisSpeed, Math.abs(rig.pelvisY - prev[1]) / dt);
            jump = Math.max(jump, Math.abs(local.x - prev[0]) / dt);
          }
          prev = [local.x, rig.pelvisY];
          assert(rig.feet.some((f) => f.contact === 1));
          for (let j = 0; j < 2; j++) {
            const f = rig.feet[j],
              ankle = rig.boneTransform(j ? PERSON_BONES.FOOT_R : PERSON_BONES.FOOT_L, tmp, q);
            const gap = Math.hypot(ankle.x - f.ax, ankle.y - f.ay, ankle.z - f.az);
            if (f.contact === 1) worstAnkle = Math.max(worstAnkle, gap);
            const shoe = new Vector3(f.px, f.py, f.pz).applyMatrix4(inv);
            const road = shoe.x < -1.32;
            if (road) {
              if (j) right = true;
              else left = true;
              assert(f.py >= ground(f.px, f.pz) - 0.004, 'shoe below the street');
            } else assert(shoe.y >= RIDER.y - 0.012, 'shoe below deck');
            if (f.contact === 1) {
              if (lastSole[j]) worstSlip = Math.max(worstSlip, shoe.distanceTo(lastSole[j]));
              lastSole[j] = shoe;
            } else lastSole[j] = null;
          }
          samples++;
        }
        assert(finish() && left && right);
        assert.equal(bus.standee, null);
        assert(Math.abs(pos.set(rig.x, rig.pelvisY, rig.z).applyMatrix4(inv).x + roadFoot) < 0.06);
      }

// No lane crossing, impatient exit, clipping a curb furnishing, or duplicate
// passenger when the bus disappears beyond the map.
for (const props of [
  { lane: 0 },
  { yard: -4 },
  { yard: 14 },
  { busy: true },
  { closed: true },
  { obstacle: true },
  { curb: -1 },
  { curb: 1 },
  { player: true },
  { early: true },
  { turn: true }
]) {
  const { bus, p, player, advance } = service(props);
  Object.assign(bus, { doors: 1, speed: 0 });
  if (props.player) Object.assign(player, { active: true, x: bus.x - 3, z: bus.z + BUS_DOORS[1] });
  if (props.early) bus.dwellUntil = 2;
  if (props.turn) bus.conn = {};
  for (let i = 0; i < 25; i++) assert.equal(advance(i / 20, 0.05), p.rig);
  assert(p.onBoard && !bus.standee.exit);
  releaseStandee(bus);
  assert(!p.onBoard && !p.placed);
}
// A walker joins the sidewalk at the projection of the door. Carry any
// last shoulder offset through the corner even if the sidewalk runs west.
for (const dir of [1, -1])
  for (const shift of [0, 0.31, -0.23]) {
    const p = { ux: 1, uz: 0, shift, keep: 0 };
    const track = { ux: 0, uz: 1, len: 26 };
    turnOnto(p, { track, dir, at: 14 }, 2);
    assert(Math.abs(p.t - (14 - shift)) < 1e-6);
  }
assert(worstSlip < 0.001);
assert(worstAnkle < 0.004);
assert(worstHand < 0.001);
assert(pelvisSpeed < 1.74 && jump < 1.15);
console.log({ samples, worstSlip, worstAnkle, worstHand, pelvisSpeed, jump });

// Put a scheduled coach beside Fifth and Washington. Keep a simulated
// obstacle outside the door until it has been open for a second.
const { Group, PerspectiveCamera } = await import('three/webgpu');
const { detroitInstant, setCalendarTime, transitClock: clock } = await import('../../Web/js/game-clock.js');
const { loadTheRide } = await import('../../Web/js/theride.js');
const { createTrafficSystem } = await import('../../Web/js/traffic.js');
const { setSitSpots } = await import('../../Web/js/pedestrian-system.js');
const { LIFE } = await import('../../Web/js/street-life.js');
globalThis.__menorahWatch?.unref();
let seed = 733;
Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const feed = await Promise.all(['theride', 'umbus'].map((s) => loadTheRide('./data/' + s + '.json.gz')));
const traffic = createTrafficSystem(new Group(), [], [], [], [], feed);
traffic.setTrafficShare(0);
let sim = 0,
  waited = false,
  first = false,
  reached = false,
  who;
setSitSpots(null, { canStandAt: () => sim >= 3.6, clearAccess: () => true });
globalThis.document = undefined;
Object.assign(LIFE, { tempF: 29, month: 12, hour: 9 });
const focus = new Vector3(218, 28, -125),
  camera = new PerspectiveCamera(74, 16 / 9, 0.04, 350);
camera.position.copy(focus);
camera.rotation.y = Math.PI - 0.2;
camera.updateMatrixWorld(true);
setCalendarTime(detroitInstant('2026-12-09', '09:10'));
let last;
for (let i = 0; i < 540; i++) {
  const dt = 1 / 30;
  sim += dt;
  clock.advance(dt);
  traffic.update(dt, sim, focus, null, 'person', camera);
  const seen = new Set();
  for (const b of traffic.buses) {
    const r = b.standee;
    if (!r) continue;
    assert(!seen.has(r.p) && !r.p.placed && r.p.onBoard);
    seen.add(r.p);
    if (!b.dwellUntil || b.doors < 0.99 || Math.hypot(b.x - 209, b.z + 89) > 3) continue;
    if (sim < 3.6) {
      assert(!r.exit);
      waited = true;
    }
    if (r.exit) who = r.p;
  }
  for (const p of traffic.peds) if (p.onBoard) assert(seen.has(p));
  if (!who) continue;
  const rig = who.rig;
  assert(rig.pose.every(Number.isFinite));
  if (last) {
    const d = Math.hypot(rig.x - last[0], rig.z - last[1]);
    assert(d < 0.085 && Math.abs(rig.pelvisY - last[2]) < 0.1);
  }
  last = [rig.x, rig.z, rig.pelvisY];
  if (who.onBoard) continue;
  assert(who.placed && !who.seat);
  if (who.route.fromBus) first = true;
  if (first && who.route.edge && rig.z < -94) {
    reached = true;
    break;
  }
}
assert(waited && first && reached);
console.log('Rider at Washington & Fifth waited and reached the sidewalk');
