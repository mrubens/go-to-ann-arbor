// Someone walking to or from a parked car is knocked down by the player's car like any pedestrian, and gets up again.
import './offline-scene.mjs';
import assert from 'node:assert/strict';

const THREE = await import('three/webgpu');
const { buildParkedCars } = await import('../../Web/js/parked-cars.js');
const { createParkedLife } = await import('../../Web/js/parked-life.js');
const { TELEPORT_LOCATIONS: places } = await import('../../Web/js/city-config.js');
globalThis.__menorahWatch?.unref();

const { createTrafficSystem } = await import('../../Web/js/traffic.js');
const parked = buildParkedCars(new THREE.Group());
const streets = createTrafficSystem(new THREE.Group(), [], [], []);
const traffic = { laneBeside: streets.laneBeside, inView: () => true, laneFree: () => true, carComing: () => false, comingAt: () => null,
  // Only one departing driver so the walk and the doorway both belong
  // to the person being tested, even on tiers that allow several jobs.
  canDepart: () => !life.stats().now.length, reserveDeparture: () => null, joinFromPark: () => null, leaveToPark: () => null, clock: 0 };
const player = { active: true, mode: 'car', entity: {}, x: 0, z: 0, vx: 0, vz: 0, fx: 0, fz: 1, halfW: 0.86, halfL: 2.18 };
const hits = [];
const life = createParkedLife(new THREE.Group(), { parked, traffic, blockedAt: () => false, playerAt: () => null, player,
  onHit: (x, z, speed) => hits.push(speed) });
const camera = new THREE.PerspectiveCamera();
globalThis.document = undefined; // (no page: traffic's update draws no stars)
const frames = (n, fn) => { for (let i = 0; i < n; i++) { fn?.(); life.update(1 / 60, camera, []); } };

// an errand under way: someone walking out to their car, somewhere downtown
let walker = null;
for (const [id, place] of Object.entries(places)) {
  camera.position.set(place.x, 2, place.z);
  parked.update({ position: camera.position });
  streets.update(1 / 60, 1, camera.position); // (its streets near here, for the lanes beside the stalls)
  frames(60 * 12);
  if (life.stats().now.some((s) => s === 'out walk')) { walker = id; break; }
  life.reset();
}
assert.ok(walker, 'an errand to a parked car starts somewhere');
const job = () => life.stats().now.find((s) => s === 'out walk');
const p = life.debugPeople()[0];
assert.ok(p?.shown && !p.rig.ragdolling);

// a crawl doesn't knock them over
Object.assign(player, { x: p.x, z: p.z - 1, vx: 0, vz: 1.5 });
frames(2);
assert.ok(!p.rig.ragdolling && job(), 'a car at a walking pace stops short');
// 25 mph through them: limp, the errand dropped, the thump heard
Object.assign(player, { x: p.x, z: p.z - 1, vz: 11 });
frames(1);
assert.ok(p.rig.ragdolling, 'knocked down');
assert.equal(hits.length, 1);
assert.ok(hits[0] > 10);
assert.ok(!job(), 'their errand ends');
player.vz = 0; player.x += 50;
frames(60 * 8);
assert.ok(!p.rig.ragdolling, 'up again after lying still');
frames(60 * 4);
assert.ok(!p.rig.diving && life.debugPeople().includes(p), 'walking off');
frames(60 * 40);
assert.ok(!life.debugPeople().includes(p), 'gone once walked off');
// Exercise an unimpeded boarding as well. A driver about to open the
// street-side door occupies a little of the lane only while boarding.
life.reset();
camera.position.set(-20, 29, 107);
parked.update({ position: camera.position });
streets.update(1 / 60, 1, camera.position);
traffic.inView = (_x, _z, radius) => radius !== 1.5;
const space = [];
let open = false, clear = false;
for (let i = 0; i < 60 * 85 && !clear; i++) {
  frames(1);
  space.length = 0;
  life.doorways(space);
  if (space.length && life.stats().now.includes('out open')) {
    const { position, boxL, boxW, heading } = space[0];
    assert.ok([position.x, position.y, position.z, heading].every(Number.isFinite));
    assert.ok(boxW > .35 && boxL > .55);
    assert.ok(Math.hypot(position.x - life.debugPeople()[0].x, position.z - life.debugPeople()[0].z) < 2.5);
    open = true;
  }
  if (open && life.stats().now.includes('out start')) {
    assert.equal(space.length, 0, 'lane opens up once the driver is seated');
    clear = true;
  }
}
assert.ok(open && clear, 'traffic gets advance warning at the driver door');
console.log(`Parked-car walkers knocked down at ${hits[0].toFixed(1)} m/s near ${walker}, got up and walked off.`);
