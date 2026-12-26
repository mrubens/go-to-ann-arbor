// node Assets/Tools/check-cold-air.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';

const THREE = await import('three/webgpu');
const { createColdAir } = await import('../../Web/js/cold-air.js');
const { BODY_SPECS } = await import('../../Web/js/cars.js');
const { createNosFlames } = await import('../../Web/js/nos-flame.js');
const { PersonRig } = await import('../../Web/js/pedestrians.js');
globalThis.__menorahWatch?.unref();

const player = { speed: 0, heading: 0, rig: new PersonRig({ seed: 7 }), position: new THREE.Vector3() };
const chassis = new THREE.Group(),
  spec = BODY_SPECS.suv;
const car = { speed: 0, chassisPivot: chassis, bodySpec: spec };
const cm = { entities: { car, person: player }, activeMode: 'car' };
const camera = new THREE.Camera();
camera.position.set(1, 1.9, -5);
const traffic = { cars: [], peds: [] };

function run(hz, tempF = 15, seconds = 4) {
  const steam = [];
  const step = createColdAir(
    () => {
      const s = {};
      steam.push(s);
      return s;
    },
    () => 0.5
  );
  const life = { tempF, month: 2, hour: 8 };
  for (let i = 0; i < hz * seconds; i++) step(1 / hz, life, cm, traffic, camera, cm.activeMode === 'car');
  for (const s of steam) {
    assert(s.cold && s.life > 0 && s.grow > 0 && s.k >= 0);
    assert([s.x, s.y, s.z, s.vx, s.vy, s.vz, s.r, s.k, s.life].every(Number.isFinite));
  }
  return steam;
}
// A gently leaning car on a hill. Both pipes agree with their landmarks
// on the chassis at any frame rate, even with the parent tilted.
const parent = new THREE.Group();
parent.add(chassis);
parent.position.set(-3, 0.8, 9);
parent.rotation.set(-0.11, 0.74, 0.065, 'YXZ');
chassis.rotation.set(0.06, 0, 0.032);
const markers = createNosFlames(spec);
chassis.add(markers);
for (const hz of [24, 30, 60, 120]) {
  const jets = run(hz);
  assert(jets.length >= 94 && jets.length <= 96);
  for (let i = 0; i < jets.length; i++) {
    const s = jets[i],
      tip = markers.children[i % 2].getWorldPosition(new THREE.Vector3());
    assert(Math.abs(tip.distanceTo(new THREE.Vector3(s.x, s.y, s.z)) - 0.038) < 1e-4);
  }
}
assert(run(30, null).length > 0);
assert(run(30, 12)[0].k > run(30, 32)[0].k);
assert.equal(run(30, 55).length, 0);
car.speed = 12;
assert.equal(run(30).length, 0);
car.speed = 0;
car.gears = false;
assert.equal(run(30).length, 0);
car.gears = undefined;
cm.activeMode = 'person';
const rig = player.rig;
rig.update(0.01, 0, 0, 0.77, () => 0);
rig.time = (Math.PI * 0.5 + 0.7) / 1.7;
const cloud = run(30);
assert(cloud.length > 0);
const origin = new THREE.Vector3(),
  rot = new THREE.Quaternion();
rig.headTransform(origin, rot);
for (const s of cloud) {
  const local = new THREE.Vector3(s.x, s.y, s.z).sub(origin).applyQuaternion(rot.clone().invert());
  assert(local.distanceTo(new THREE.Vector3(0, 0.049, 0.124).multiplyScalar(rig.s)) < 0.0001);
}
rig.time = 0;
assert.equal(run(30).length, 0);
rig.time = (Math.PI * 0.5 + 0.7) / 1.7;
cm.viewInside = true;
assert.equal(run(30).length, 0);
cm.viewInside = false;
player.swimming = true;
assert.equal(run(30).length, 0);
player.swimming = false;
cm.walkIns = { roomAt: () => ({}) };
assert.equal(run(30).length, 0);
const v = {
  edge: {},
  bodyType: 'suv',
  engine: 'electric',
  x: 1,
  z: 1,
  _gy: 0,
  _tr: 0,
  _tp: 0.1,
  pitch: 0,
  roll: 0,
  yaw: 0,
  yawOffset: 0.1,
  speed: 0
};
traffic.cars.push(v);
assert.equal(run(30).length, 0);
v.engine = 'sedan';
assert(run(30).length);
v.edge = null;
assert.equal(run(30).length, 0);
v.edge = {};
traffic.cars = Array(75).fill(v);
traffic.peds = Array(700).fill({ placed: true, speed: 0, x: 0, z: 0, rig });
// A whole spectator crowd can't consume the tyre-smoke pool.
const peak = run(30, 5, 1);
assert(peak.length >= 99 && peak.length <= 108);
console.log(
  'Idle at four frame rates, cold starts, animated mouth, shelters, warm weather and electric vehicles passed'
);
