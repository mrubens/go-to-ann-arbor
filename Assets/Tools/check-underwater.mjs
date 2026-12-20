// node Assets/Tools/check-underwater.mjs
// Drive in the actual Huron channel at Riverside and beneath a bridge.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { loadTerrain, submergedDepth, waterLevel, groundHeight, riverbedHeight, setPools } = await import('../../Web/js/terrain.js');
const { createWaterSplash } = await import('../../Web/js/water-splash.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();
const scene = new THREE.Group();
const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), {
  entities: {}, scene, colliders: [], activeMode: 'car', keys: { forward: 1 },
  carLook: { kind: 'supercar', hex: 0xffc524 }, feelShove() {}, feelRoad() {}, isPointOnSidewalk: () => false
});
const car = cm.entities.car = cm.createCarEntity(cm.carLook);
function start(x, z, speed, yaw, above = 0) {
  cm.stopCar(car);
  car.position.set(x, riverbedHeight(x,z) + above, z);
  car.heading = yaw; car.speed = speed; car.vy = 0; car.airborne = !!above;
  car.tumble = null; car.airPitch = car.airRoll = 0;
}

const x = 236, z = -1240, level = waterLevel(x, z);
assert(groundHeight(x,z) > level + 2 && riverbedHeight(x,z) < level - 1);
assert(Math.abs(submergedDepth({ x, y: level - .6, z }) - .6) < .001);
assert.equal(submergedDepth({ x, y: groundHeight(x,z), z }), 0);
assert.equal(submergedDepth({ x, y: level, z }), 0);
assert.equal(submergedDepth({ x: -16, y: 0, z: -127 }), 0, 'river level extends past the shore');
setPools({ wet: () => ({ level: 15 }) });
assert.equal(submergedDepth({ x: -16, y: 13.5, z: -127 }), 1.5);
setPools(null);

for (const hz of [20, 24, 30, 60, 120]) {
  function drive(seconds, keys) {
    cm.keys = keys;
    for (let i = 0; i < Math.round(hz * seconds); i++) cm.updateCar(1 / hz);
  }
  start(938, -736, 22, Math.PI / 2);
  drive(3, { forward: 1 });
  // A submerged supercar still accelerates past 100 mph and coasts
  // without a water brake. Its immersion still drives the audiovisual cues.
  assert(car.speed > 45 && car.immersion === 1);
  const cruising = car.speed;
  drive(.5, {});
  assert(car.speed > cruising * .95 && car.speed < cruising);
  start(938, -736, -9, Math.PI / 2);
  drive(1, { backward: 1 });
  assert(car.speed < -9);
  start(938, -736, 20, Math.PI / 2, 3);
  car.vy = -4;
  drive(1, {});
  assert(!car.airborne && car.speed > 16 && car.immersion === 1);
  for (const heading of [0, Math.PI]) {
    start(938, -736, 7, heading);
    drive(3.5, { forward: 1 });
    assert(!car.immersion && car.speed > 12, 'failed to climb out at ' + hz);
  }
  start(-16, -127, 22, 0);
  drive(.5, { forward: 1 });
  assert.equal(car.immersion, 0);
  assert(car.speed > 26);
}

const splash = createWaterSplash(scene);
const camera = new THREE.PerspectiveCamera();
const mesh = scene.getObjectByName('River bubbles and silt');
const wash = scene.getObjectByName('Surface wash');
const dt = 1/60;
start(938, -736, 7, Math.PI / 2, 2.2);
camera.position.copy(car.position).x -= 5;
splash.track(car, 'car', dt);
splash.update(dt, camera, 0);
assert.equal(mesh.count, 0);
assert.equal(wash.count, 0);
car.position.x += car.speed * dt;
car.position.y -= 2.2;
assert(splash.track(car, 'car', dt).in);
for (let i = 0; i < 80; i++) {
  car.position.x += dt * car.speed;
  camera.position.copy(car.position).add(new THREE.Vector3(-6, 1.2, 0));
  splash.track(car, 'car', dt);
  splash.update(dt, camera, submergedDepth(camera.position));
}
// The bow wash should extend along the path of travel, here due east.
assert(wash.count > 0 && wash.instanceMatrix.array.every(Number.isFinite));
const wake = new THREE.Matrix4();
wash.getMatrixAt(0, wake);
const along = new THREE.Vector3().setFromMatrixColumn(wake, 2);
const across = new THREE.Vector3().setFromMatrixColumn(wake, 0);
assert(Math.abs(along.x) > across.length() && Math.abs(along.z) < .001);
const fade = mesh.geometry.getAttribute('waterFade').array.slice(0, mesh.count);
assert(fade.some(a => a > 0) && fade.some(a => a < 0), 'expected both air and silt');
assert(mesh.instanceMatrix.array.every(Number.isFinite));
assert(mesh.count <= mesh.instanceMatrix.count);
const matrix = new THREE.Matrix4(), scale = new THREE.Vector3();
for (let i = 0; i < mesh.count; i++) {
  mesh.getMatrixAt(i, matrix);
  scale.setFromMatrixScale(matrix);
  assert(scale.x < .026 && Math.abs(fade[i]) < .55, 'air and silt should stay fine and translucent');
}
car.position.y += 2.2;
assert.equal(splash.track(car, 'car', dt).in, false);
for (let i = 0; i < 190; i++) splash.update(dt, camera, 0);
assert.equal(mesh.count, 0);
assert.equal(mesh.visible, false);
assert.equal(wash.count, 0, 'surface wash should dissipate on shore');
console.log('Underwater entry, forward, reverse, banks, bridge, pool, bubbles and dry recovery passed at 20–120 Hz.');
