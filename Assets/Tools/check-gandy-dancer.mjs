// node Assets/Tools/check-gandy-dancer.mjs [full|phone]
import assert from 'node:assert/strict';
import './offline-scene.mjs';

location.search = '?tier=' + (process.argv[2] || 'full');
globalThis.Path2D = class extends Path2D { roundRect() {} arc() {} };
const THREE = await import('three/webgpu');
const { GEO } = await import('../../Web/js/city-geodata.js');
const { depotPlan, depotWall } = await import('../../Web/js/gandy-site.js');
const { loadTerrain, groundHeight: h } = await import('../../Web/js/terrain.js');
const { buildMoreLandmarks } = await import('../../Web/js/more-landmarks.js');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { polygonBoxOverlaps } = await import('../../Web/js/building-collision.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();

const group = new THREE.Group(), solids = [], bands = [];
const built = buildMoreLandmarks(group, solids, [], [], bands);
assert(built.includes('Gandy Dancer'));
const { tx, tz, ax, az } = depotWall;
const local = (x, z) => [(x - ax) * tx + (z - az) * tz, (z - az) * tx - (x - ax) * tz];
const colliders = solids.filter(c => {
  const [u,v] = local((c.minX + c.maxX) / 2, (c.minZ + c.maxZ) / 2);
  return u >= 0 && u <= 89 && v > -17 && v < 8;
});
assert.equal(colliders.filter(c => c.replaces).length, 1);
for (const name of ['Gandy Dancer', 'Gandy Dancer Jazz']) {
  assert.equal(bands.filter(b => b.tenant === name).length, 1, name);
}
// Check the actual drawn walls and roof too. The old tower intruded
// into the road without ever being part of the survey collider.
let count = 0;
group.traverse(obj => {
  const pos = obj.geometry?.attributes?.position;
  if (!pos || !obj.isMesh) return;
  for (let i = 0; i < pos.count; ++i) {
    const [u,v] = local(pos.getX(i), pos.getZ(i));
    if (u < 0 || u > 88 || v < -20 || v > 20) continue;
    assert(v >= -16 && v < 8, obj.name + ' blocks Depot or track at ' + [u,v]);
    count++;
  }
});
assert(count > 1000);
const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), { nearColliders: () => colliders });
const foot = (u,v) => {
  const [x,z] = depotPlan(u,v);
  return cm.canStandAt({ x, z, y: h(x,z) + .18 });
};
for (let u = 0; u <= 88; u += .5) {
  for (const v of [11.7, 17.4, -19.5]) {
    const [x,z] = depotPlan(u,v);
    for (const c of colliders) assert(!polygonBoxOverlaps(c.polygon,x,z,2.72,1.28,tx,-tz));
  }
  assert(foot(u,7.4), 'blocked sidewalk at ' + u);
}
assert(foot(46.4,4.82), 'the entry should be recessed');
assert(!foot(46.4,4), 'the door should be solid');
assert(!foot(24.6,4.2), 'the western gable should be solid');
assert(!foot(29.8,-14), 'the turret should be on the track side');
const [x,z] = depotPlan(29.8,-11.78);
assert(cm.personRoof(x,z,40) > h(x,z) + 14.8);

const lot = GEO.parking.find(([p]) => p[0] === 496 && p[1] === -829.8)[0];
let steepest = 0;
for (let i = 0; i < lot.length; i += 2) {
  const dx = lot[(i+2) % lot.length] - lot[i], dz = lot[(i+3) % lot.length] - lot[i+1];
  const n = Math.ceil(4 * Math.hypot(dx,dz));
  for (let j = 0; j < n; ++j) {
    const x = lot[i] + dx*j/n, z = lot[i+1] + dz*j/n;
    steepest = Math.max(steepest, Math.hypot(h(x+.5,z) - h(x-.5,z), h(x,z+.5) - h(x,z-.5)));
  }
}
assert(steepest < .08, 'parking climbs the bank ' + steepest);
console.log('Gandy Dancer clearances passed, ' + count + ' vertices, max lot edge grade ' + (100*steepest).toFixed(1) + '%');
