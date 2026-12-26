// node Assets/Tools/check-vehicle-spill.mjs
import './offline-scene.mjs';
import assert from 'node:assert/strict';
const THREE = await import('three/webgpu');
const { driverLamps } = await import('../../Web/js/vehicle-spill.js');
const { HEADLIGHTS, createVehicleHeadlight, placeVehicleHeadlight } = await import('../../Web/js/vehicle-lights.js');
const { trafficGlow } = await import('../../Web/js/traffic-glow.js');
const { BODY_SPECS, carTipZ } = await import('../../Web/js/cars.js');
globalThis.__menorahWatch?.unref();
const chassisPivot = new THREE.Group();
const carState = { value: new THREE.Vector4() };
const spot = createVehicleHeadlight();
const car = { chassisPivot, headLights: [spot], carState };
const cm = { activeMode: 'car', entities: { car } };
const d = driverLamps(false),
  full = driverLamps(true);
const fork = new THREE.Group(),
  headLight = new THREE.SpotLight(0xfffaff, 115);
fork.add(headLight.target);
headLight.position.set(0, 1, 0.6);
cm.entities.cyclist = { headLight };
const sample = new THREE.Vector3();
let n = 0;
for (const spec of Object.values(BODY_SPECS)) {
  if (!spec.taillight) continue;
  car.bodySpec = spec;
  placeVehicleHeadlight(spot, spec, -1);
  spot.intensity = HEADLIGHTS.intensity;
  for (const state of [
    [1, 0, 0, 0],
    [0, 0, 0, 1],
    [0, 1, 0, 0],
    [0, 0, 1, 0]
  ]) {
    const m = n++ * 0.07;
    carState.value.fromArray(state);
    chassisPivot.position.set(1078.3, 33.9, -402);
    chassisPivot.rotation.set(0.08 * Math.cos(m), m, 0.12 * Math.sin(m), 'YXZ');
    chassisPivot.updateMatrixWorld();
    const test = spot.position.clone().applyMatrix4(chassisPivot.matrixWorld);
    for (const block of [full, d]) {
      block.update(cm);
      const { power, front, back, chassis } = block;
      assert.equal(power.value, 1);
      assert.deepEqual(block.state.value.toArray(), state);
      assert.deepEqual(back.value.toArray(), [spec.taillight[0], spec.taillight[1], spec.zRear, 1]);
      sample.copy(test).applyMatrix4(chassis.value);
      assert(sample.distanceTo(spot.position) < 1e-8);
      assert(Math.abs(sample.y - front.value.y) < 1e-8);
      assert(Math.abs(sample.z - front.value.z) < 1e-8);
    }
  }
}
assert(n >= 60);
spot.intensity = 0;
d.update(cm);
assert.equal(d.power.value, 0);
spot.intensity = HEADLIGHTS.intensity * 0.5;
car.bike = true;
d.update(cm);
full.update(cm);
assert.equal(d.power.value, 0.5);
assert.equal(full.power.value, 0);
assert.equal(d.back.value.w, 0);
car.bike = false;
car.busState = { array: [1, 0, 0, 256] };
d.update(cm);
assert.deepEqual(d.state.value.toArray(), [1, 0, 0, 0]);
cm.activeMode = 'cyclist';
d.update(cm);
full.update(cm);
assert.equal(d.power.value, 1);
assert.equal(full.power.value, 0);
assert.equal(d.back.value.w, 0);
cm.activeMode = 'person';
d.update(cm);
assert.equal(d.power.value, 0);
// Use the raked fascia at the actual lens, including suspension.
const fleet = trafficGlow(1);
const { flareCol, flarePos } = fleet.mesh.geometry.attributes;
for (const spec of Object.values(BODY_SPECS)) {
  if (!spec.taillight) continue;
  const v = {
    _lampSpec: spec,
    x: 72,
    z: 13,
    _gy: 40,
    yaw: 0,
    _sinY: 0,
    _cosY: 1,
    pitch: 0.018,
    roll: -0.02,
    _tp: 0.092,
    _tr: 0.059,
    _camDistSq: 100,
    _braking: 0,
    _signals: 0
  };
  const list = { power: 1, vehicles: [v] };
  for (const front of [true, false]) {
    const side = front ? 1 : -1;
    fleet.update(list, 72, 41, 13 + side * 10);
    assert.equal(fleet.mesh.count, 2);
    const lens = front ? spec.headlight : spec.taillight;
    const face = carTipZ(spec, lens[1], front, lens[0]);
    const point = new THREE.Vector3(lens[0], lens[1], face + side * 0.042)
      .applyEuler(new THREE.Euler(v.pitch - v._tp, 0, v.roll - v._tr, 'YXZ'))
      .add(new THREE.Vector3(v.x, v._gy, v.z));
    assert(point.distanceTo(new THREE.Vector3().fromBufferAttribute(flarePos, 1)) < 0.001);
    assert(flareCol.getX(1) > 0);
    if (!front) {
      const tail = flareCol.getX(0);
      v._signals = 1;
      v._braking = 1;
      fleet.update(list, 72, 41, 3);
      assert(flareCol.getX(0) > tail * 3);
      assert(flareCol.getY(1) > flareCol.getY(0));
    }
  }
  fleet.update(list, 82, 41, 13);
  assert.equal(fleet.mesh.visible, false, 'no glare through the door');
  fleet.update({ ...list, power: 0 }, 72, 41, 23);
  assert.equal(fleet.mesh.count, 0);
}
console.log('Lamp positions and lens timing OK across ' + n + ' car states, bus, bicycle and dismount.');
