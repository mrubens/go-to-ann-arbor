// Drive into a walker carrying a cup on an empty, straight path.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { createPedestrianSystem } = await import('../../Web/js/pedestrian-system.js');
globalThis.__menorahWatch?.unref();

const player = { active: true, mode: 'car' };
const crowd = createPedestrianSystem(
  { nodes: [], walkable: () => true, onSidewalk: () => true },
  { player, nearEdges: [], nearSignals: [], visible: () => true, nearView: () => true }
);
crowd.setBusy(20 / crowd.peds.length);
const base = 20000;
const route = { trail: true, width: 3, ax: base, az: base - 80, ux: 0, uz: 1, len: 160, chain: [] };
let clock = 1,
  hits = 0,
  index = 0;
crowd.setHitListener(() => hits++);

function pass({ speed = 18, passenger, height = 0, x = 0, z = 0, bike = false, jump = false, dt = 1 / 30 } = {}) {
  const p = crowd.peds[index++];
  const mode = (player.mode = bike ? 'cyclist' : 'car');
  Object.assign(player, {
    x: base + x,
    z: base - 9,
    fx: 0,
    fz: 1,
    vx: 0,
    vz: 0,
    halfW: bike ? 0.35 : 1,
    halfL: bike ? 0.85 : 2.3,
    entity: { position: { y: height }, dogPassenger: passenger }
  });
  Object.assign(p, route, {
    route,
    placed: true,
    dir: 1,
    t: 80,
    speed: 1,
    v: 1,
    x: base,
    z: base,
    socialTime: Infinity,
    restTime: Infinity,
    cup: { period: 12, phase: 0.42, sip: 0, tilt: 0 }
  });
  p.rig.reset(p.x, p.z, 0, () => 0);
  const tick = (cut = false) => crowd.update(dt, (clock += dt), base, base, cut, true, mode);
  tick();
  assert(p.cup?.at, 'the cup was visible before contact');
  player.z = base + z - speed * dt;
  player.vz = speed;
  if (z) tick();
  const before = hits;
  player.z = base + z;
  tick(jump);
  const gap = Math.abs(p.x - player.x) >= player.halfW + 0.249 || Math.abs(p.z - player.z) >= player.halfL + 0.249;
  const hit = p.ragdoll;
  if (hit) {
    assert.equal(p.cup, null);
    assert(p.rig.ragdolling);
    tick();
    assert.equal(hits - before, 1, 'contact reported once');
  } else {
    assert(p.cup);
    assert.equal(hits, before);
  }
  p.placed = false;
  return { hit: !!hit, gap };
}

for (const passenger of [undefined, { game: { exitMode: 'person' } }]) {
  assert(pass({ passenger }).hit);
  assert(pass({ passenger, speed: -12 }).hit);
  assert(!pass({ passenger, height: 5 }).hit);
  assert(!pass({ passenger, x: 1.26 }).hit);
  for (const speed of [0, 1.4]) {
    const r = pass({ passenger, speed, x: 0.71 });
    assert(r.gap && !r.hit);
  }
}
assert(pass({ bike: true, speed: 52, z: 1.3, dt: 1 / 20 }).hit, 'bike entirely past in one step');
assert(!pass({ bike: true, speed: 52, z: 1.3, dt: 1 / 20, jump: true }).hit, 'no sweep on teleport');
const dog = pass({ passenger: { game: { exitMode: 'dog' } }, x: 0.5 });
assert(dog.gap && !dog.hit);
console.log('Takeaway cups, dog passengers, slow contact, level changes and swept bike contact passed.');
