// Check the actual terrain, trail features and visible tyre positions at every hike.
import './offline-scene.mjs';
import assert from 'node:assert/strict';

const THREE = await import('three/webgpu');
const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
const { blockLift } = await import('../../Web/js/wheel-support.js');
const { HIKES } = await import('../../Web/js/city-config.js');
const { buildSpecialVehicles, createSpecialEntity, poseBuggy } = await import('../../Web/js/special-vehicles.js');
const { buildMtbTrails } = await import('../../Web/js/mtb-trails.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();
const mtb = await buildMtbTrails(new THREE.Group());
const vehicles = await buildSpecialVehicles(new THREE.Group(), null, [], [], { mtb });
const buggies = vehicles.parked.filter((v) => v.kind === 'buggy');
assert.equal(buggies.length, HIKES.length);
const ground = (x, z) => Math.max(groundHeight(x, z), mtb.top(x, z));
const cm = { getGroundHeight: ground };
const c = createSpecialEntity({ kind: 'buggy' }, new THREE.Group());
const p = new THREE.Vector3(),
  pose = {};
let worst = 0;
for (const [i, v] of buggies.entries()) {
  const { x, z, yaw } = v,
    h = HIKES[i];
  assert(Math.hypot(x - h.x, z - h.z) < 27, h.name);
  assert.equal(vehicles.nearest(x, z, 2)?.v, v);
  assert.equal(v.collider.minY, v.group.position.y);
  assert(mtb.clearOfRocks(x, z, yaw, 1.22, 2.15), h.name);
  const look = vehicles.take(v);
  assert(v.gone && !v.group.visible);
  c.position.set(x, ground(x, z), z);
  c.heading = yaw;
  for (let n = 0; n < 30; n++) assert(poseBuggy(c, 1 / 30, cm, pose));
  c.mesh.position.copy(c.position);
  c.mesh.position.y += pose.rise;
  c.mesh.rotation.set(-pose.pitch, yaw, -pose.roll, 'YXZ');
  c.mesh.updateMatrixWorld(true);
  assert(c.mesh.position.distanceTo(v.group.position) < 0.001, 'step on getting in at ' + h.name);
  assert(c.mesh.quaternion.angleTo(v.group.quaternion) < 0.001);
  for (const w of c.corners) {
    for (const parked of [true, false]) {
      if (parked) p.set(w.steerPivot.position.x, 0, w.z).applyMatrix4(v.group.matrixWorld);
      else p.set(0, -c.wheelRadius, 0).applyMatrix4(w.steerPivot.matrixWorld);
      assert.equal(mtb.top(p.x, p.z), -Infinity, 'wheel on a trail feature at ' + h.name);
      const err = Math.abs(p.y - groundHeight(p.x, p.z) - blockLift(p.x, p.z));
      worst = Math.max(worst, err);
      assert(err < (parked ? 0.025 : 0.009), h.name + ' misses by ' + err);
    }
  }
  vehicles.leave(look, x, z, yaw);
  assert(!v.gone && v.group.visible);
}
// On a jump, no ground queries can pull the chassis back down. All
// four hubs extend and return to rest on landing.
c.airborne = true;
for (let n = 0; n < 30; n++) assert(!poseBuggy(c, 1 / 30, null, pose));
assert(c.corners.every((w) => w.y < c.wheelRadius - 0.23));
assert.equal(pose.rise, 0);
c.airborne = false;
for (let n = 0; n < 30; n++) assert(poseBuggy(c, 1 / 30, cm, pose));
assert(c.corners.every((w) => Math.abs(w.y - c.wheelRadius) < 0.03));
console.log(buggies.length, 'trailheads, worst contact error', Math.round(worst * 1000), 'mm');
