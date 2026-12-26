// node Assets/Tools/check-monarchs.mjs
import './offline-scene.mjs';
import assert from 'node:assert/strict';
const THREE = await import('three/webgpu');
const { time } = await import('three/tsl');
const { LIFE } = await import('../../Web/js/street-life.js');
const { setCalendarTime } = await import('../../Web/js/game-clock.js');
const { refreshSeason } = await import('../../Web/js/seasons.js');
const { loadTerrain } = await import('../../Web/js/terrain.js');
const { buildBoatDocks } = await import('../../Web/js/boat-docks.js');
const { flowerPosition } = await import('../../Web/js/wetlands.js');
const { createMonarchs } = await import('../../Web/js/monarchs.js');
const { animalCenter, animalSize, WildlifeFocus } = await import('../../Web/js/wildlife-focus.js');
const { identify } = await import('../../Web/js/passport-birds.js');
const { treeWind } = await import('../../Web/js/tsl-materials.js');
await loadTerrain();
const group = new THREE.Group();
const { flowers } = await buildBoatDocks(group);
const bodies = new THREE.Group(),
  system = createMonarchs(bodies, flowers);
const eye = new THREE.Vector3(343, 8, -1816);
const ctx = { camera: { position: eye } };
const seconds = 1 / 60;
let t = 0,
  flying = 0,
  resting = 0,
  landed = 0;
function frame(threats = [], dt = seconds) {
  t += dt;
  time.value = t;
  system.update(dt, t, ctx, threats);
  for (const m of bodies.children) {
    assert.equal(m.visible, system.active.length > 0);
    assert.equal(m.count, system.active.length);
    assert.ok(m.instanceMatrix.array.every(Number.isFinite));
  }
}
const day = (s) => {
  setCalendarTime(Date.parse(s + 'T17:00Z'));
  refreshSeason(true);
};
day('2026-07-23');
Object.assign(LIFE, { hour: 13, tempF: 82, snow: false, rain: false });
frame();
assert.ok(system.active.length > 0);
const b = system.active[0],
  tip = new THREE.Vector3();
assert.equal(b.mode, 'rest');
assert.ok(animalCenter(b, tip).distanceTo(b) < 1e-6);
assert.ok(animalSize(b) > 0.08 && animalSize(b) < 0.12);
assert.deepEqual(identify({ index: new Map() }, 'monarch', 'person', b), {
  name: 'Monarch Butterfly',
  note: 'Wildlife sighting'
});
const focus = new WildlifeFocus([]),
  dir = new THREE.Vector3().subVectors(b, eye).normalize();
assert.equal(
  focus.choose({ monarchs: [b] }, eye, dir, 0.02, () => true, true, true),
  b
);
const here = new THREE.Vector3().copy(b);
frame([{ x: b.x, y: b.y - 1, z: b.z - 2.2, speed: 4, vx: 0, vz: 4, r: 0.6 }]);
assert.equal(b.mode, 'air');
assert.ok(here.distanceTo(b) < 0.025);
treeWind.strength.value = 1.06;
const previous = new THREE.Vector3();
for (let i = 0; i < 4800; i++) {
  previous.copy(b);
  const lastMode = b.mode,
    dt = i < 2400 ? seconds : 1 / 24;
  frame([], dt);
  assert.ok(previous.distanceTo(b) < 0.48);
  assert.ok(b.fold >= -0.4 && b.fold < 1.57);
  if (b.mode === 'air') {
    flying++;
    continue;
  }
  if (lastMode === 'air') landed++;
  resting++;
  // The base of its legs stays on the moving flower crown.
  flowerPosition(b.target, tip);
  tip.y += 0.006 * b.scale;
  assert.ok(tip.distanceTo(b) < 1e-5);
}
assert.ok(flying > 200 && resting > 1500 && landed >= 4);
for (const key of ['snow', 'rain', 'tempF', 'hour']) {
  const was = LIFE[key];
  LIFE[key] = key === 'hour' ? 22 : key === 'tempF' ? 44 : true;
  frame();
  assert.equal(system.active.length, 0);
  LIFE[key] = was;
}
day('2026-12-15');
frame();
assert.equal(system.active.length, 0);
day('2026-07-24');
frame();
assert.ok(system.active.length > 0);
eye.set(0, 0, 0);
frame();
assert.equal(system.active.length, 0);
assert.equal(b.mode, 'gone');
system.dispose();
assert.equal(bodies.children.length, 0);
console.log({ flying, resting, landed, flowers: flowers.length });
