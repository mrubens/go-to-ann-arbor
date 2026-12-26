// node Assets/Tools/check-tyre-smoke.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { cityUniforms, treeWind } = await import('../../Web/js/tsl-materials.js');
const { createSkidEffects } = await import('../../Web/js/skid-effects.js');

cityUniforms.uSnow.value = 0;
const cam = new THREE.Camera(),
  scene = new THREE.Scene();
const car = {
  axles: {},
  speed: 0,
  skid: 0.9,
  burnout: 1,
  roadWet: 0,
  position: new THREE.Vector3(0, 2, 0),
  heading: 0,
  wheelRadius: 0.35,
  wheels: []
};
for (const side of [-1, 1]) {
  const pivot = new THREE.Group();
  // Put one wheel up on a raised edge.
  pivot.position.set(side * 0.8, 2.35 + side * 0.05, -1.42);
  car.wheels.push({ isFront: false, steerPivot: pivot });
}
function run(hz, wind) {
  const fx = createSkidEffects(scene);
  const m = scene.getObjectByName('SkidEffects').children[1],
    { curl, fade } = m.geometry.attributes;
  treeWind.dir.value.set(wind, 0);
  treeWind.strength.value = 1;
  let xb = 0,
    rise;
  car.wheels[1].steerPivot.position.y = 2.35 + wind * 0.05;
  for (let i = 0; i < hz * 5; i++) {
    fx.update(1 / hz, car, true, cam);
    if (i === Math.ceil(0.13 * hz)) {
      assert(m.count >= 4);
      const a = m.instanceMatrix.array;
      rise = a[29] - a[13];
      assert(a[12] < -0.8 && a[28] > 0.8, 'smoke splits to the sides');
      assert(a[14] < -1.5 && a[30] < -1.5, 'tread sends smoke behind the bumper');
    }
  }
  assert(m.count >= 80 && m.count <= 98, 'the ring should stay bounded');
  for (let i = 0; i < m.count; i++) {
    assert.equal(curl.getY(i), 1);
    assert(Number.isFinite(curl.getX(i)));
    assert(fade.getX(i) > 0 && fade.getX(i) < 0.78);
    xb += m.instanceMatrix.array[i * 16 + 12];
  }
  const mean = xb / m.count;
  for (let i = 0; i < hz * 4; i++) fx.update(1 / hz, car, false, cam);
  assert.equal(m.count, 0, 'the car left');
  // Recycle the entire pool as road spray.
  car.roadWet = 1;
  car.speed = 25;
  for (let i = 0; i < hz * 8; i++) fx.update(1 / hz, car, true, cam);
  assert(m.count > 24);
  for (let i = 0; i < m.count; i++) assert.equal(curl.getY(i), 0);
  car.roadWet = 0;
  car.speed = 0;
  return { mean, rise };
}
for (const hz of [24, 30, 60, 120]) {
  const east = run(hz, 1),
    west = run(hz, -1);
  assert(east.mean > 0.65 && west.mean < -0.65 && Math.abs(east.mean + west.mean) < 0.05);
  // Cancel the extra time the first wheel's puff has had to rise.
  assert(Math.abs(east.rise - west.rise - 0.1) < 1e-5, 'source follows the contact patch');
}
console.log('Tyre smoke follows wheel heights and wind at 24, 30, 60 and 120 Hz. Wet spray reuses the batch cleanly.');
