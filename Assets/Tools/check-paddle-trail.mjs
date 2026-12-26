// The NPC paddle meshes are instanced. Check every boat against its
// own blade path, with all boats using the same pool, water and clock.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { Group, Matrix4, Vector3, Vector4 } = await import('three/webgpu');
const { setCalendarTime } = await import('../../Web/js/game-clock.js');
const { refreshSeason } = await import('../../Web/js/seasons.js');
const { cityUniforms, WATER_RIPPLES } = await import('../../Web/js/tsl-materials.js');
const { loadTerrain, waterLevel, riverDepth } = await import('../../Web/js/terrain.js');
const { buildLivery } = await import('../../Web/js/gallup-livery.js');
const { buildRiverPeople } = await import('../../Web/js/river-people.js');
const { pedalMotion } = await import('../../Web/js/pedal-boat.js');
const { paddleTrail } = await import('../../Web/js/paddle-trail.js');
const { waterfowlTrail } = await import('../../Web/js/waterfowl-trail.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();
setCalendarTime(Date.parse('2026-07-11T18:25:00Z'));
refreshSeason();
cityUniforms.uInteriorGlow.value = 0;
const crossings = [],
  foam = [],
  drops = [];
function drop(streak) {
  const d = { streak };
  drops.push(d);
  return d;
}
const trail = paddleTrail(
  drop,
  (...args) => foam.push(args),
  () => 0.47,
  crossings
);
const waves = Array.from({ length: WATER_RIPPLES }, () => ({ value: new Vector4() }));
const resolve = waterfowlTrail(
  waves,
  drop,
  () => {},
  () => 0.5,
  crossings
);
const protect = [{ age: 0.2 }, { age: 0.54 }];
for (const w of waves.slice(0, 2)) w.value.set(1, 2, 3, 4);
const eye = new Vector3(3989, 3, 321),
  next = new Matrix4();
const site = new Group(),
  livery = buildLivery(site),
  river = buildRiverPeople(new Group());
const touched = new Set(),
  wetPedals = new Set(),
  wetKayaks = new Set();
let changes = 0;
const splash = {
  fleetStroke(boat, matrix, dt, time) {
    assert(Math.hypot(boat.x - eye.x, boat.z - eye.z) < 38);
    touched.add(boat);
    const before = foam.length;
    trail.fleetStroke(boat, matrix, dt, time);
    if (before === foam.length) return;
    (boat.pedal ? wetPedals : wetKayaks).add(boat);
    for (const [x, y, z] of foam.slice(before)) {
      const p = new Vector3(x, y, z);
      assert(Math.abs(waterLevel(x, z) - y) < 0.05 && riverDepth(x, z) > 0.01);
      p.applyMatrix4(next.copy(matrix).invert());
      if (boat.pedal) {
        assert(Math.abs(p.x) < 0.045 && Math.abs(Math.hypot(p.y, p.z) - 0.329) < 0.046);
      } else {
        assert(Math.abs(Math.abs(p.x) - 1.27) < 0.135 && Math.hypot(p.y, p.z) < 0.23);
      }
      changes++;
    }
  }
};
const pedal = site.getObjectByName('PedalBoats'),
  kayak = site.getObjectByName('LiveryKayaks');
let time = 0;
const dt = 1 / 60;
function step() {
  time += dt;
  livery.update(dt, time, eye, null, splash);
  river.update(dt, time, eye, splash);
  resolve(null, eye, dt, protect);
  assert.equal(crossings.length, 0);
  for (const v of waves.slice(0, 2)) assert.deepEqual(v.value.toArray(), [1, 2, 3, 4]);
}
step();
for (const [mesh, n] of [
  [pedal, 4],
  [kayak, 3]
])
  for (let slot = mesh.count - n; slot < mesh.count; slot++) {
    mesh.getMatrixAt(slot, next);
    eye.setFromMatrixPosition(next);
    for (let i = 0; i < 175; i++) step();
  }
const first = river.people[0];
for (let i = 0; i < 180; i++) {
  eye.set(first.x, first.y, first.z);
  step();
}
assert.equal(wetPedals.size, 4);
assert(wetKayaks.size >= 4 && wetKayaks.has(first));
assert(waves.slice(2).some((w) => w.value.w > 0));
for (const d of drops) assert(Object.values(d).every(Number.isFinite));
assert(drops.length > 100);
const emitted = foam.length;
eye.set(0, 0, 0);
for (let i = 0; i < 180; i++) step();
assert.equal(foam.length, emitted);
assert(waves.slice(2).every((w) => w.value.w === 0));
eye.set(first.x, first.y, first.z);
step();
assert.equal(foam.length, emitted, 'no splash when a boat comes back on screen');

// The player's wheel turns in both directions. Eight boards per
// revolution break the water. Coasting with idle pedals is quiet.
const x = 3955.55,
  z = 326.11,
  group = new Group(),
  move = pedalMotion();
group.position.set(x, waterLevel(x, z), z);
const rider = { boat: 'paddleboat', strokeAmp: 1, pedalBoat: { group, move } };
for (const hz of [12, 30, 60, 120])
  for (const sign of [-1, 1]) {
    trail.paddle(null, 1 / hz);
    group.rotation.y = 0.71 * sign;
    const start = foam.length;
    for (let i = 0; i <= hz * 2; i++) {
      rider.stroke = (sign * i * Math.PI) / hz;
      move.step(rider.stroke, 0);
      trail.paddle(rider, 1 / hz);
    }
    assert.equal(foam.length - start, 8);
    for (let i = 0; i < hz; i++) trail.paddle(rider, 1 / hz);
    assert.equal(foam.length - start, 8);
    assert.equal(crossings.length, 0, 'dedicated player ripples must not also use fleet slots');
  }
console.log(touched.size, 'crews in range,', changes, 'contacts, no distant spray or lost player waves');
