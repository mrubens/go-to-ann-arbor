// node Assets/Tools/check-hydrant-spray.mjs
import './offline-scene.mjs';
import assert from 'node:assert/strict';
const THREE = await import('three/webgpu');
const { cityUniforms } = await import('../../Web/js/tsl-materials.js');
const { createHydrantSpray } = await import('../../Web/js/hydrant-spray.js');
globalThis.__menorahWatch?.unref();

const scene = new THREE.Scene();
scene.matrixWorldAutoUpdate = false;
const water = createHydrantSpray(scene);
const patches = cityUniforms.uHydrantPatches.array, levels = cityUniforms.uHydrantLevels.value;
const weather = cityUniforms.uRoadWetness;
const advance = seconds => {
  for (let n=0; n<Math.round(seconds*20); n++) water.update(.05);
};
const inside = (point,patch) => point.distanceToSquared(new THREE.Vector3().copy(patch))*patch.w < 1;
const base = new THREE.Vector3(35,0,52);
const dry = weather.value;
water.setWind(9,0);
water.start(base.x,base.z);
advance(.5);
const jet = water.group.children.find(c=>c.visible && c.renderOrder===3);
assert.equal(jet.matrixWorld.elements[12],base.x);
assert.equal(jet.matrixWorld.elements[14],base.z);
assert(jet.matrixWorld.elements[5]>8);
base.y = patches[0].y;
const early = patches[0].w;
assert(inside(base,patches[0]) && levels.x>0 && levels.x<1);
advance(20);
assert(patches[0].w < early && patches[0].x > base.x && inside(base,patches[0]));
assert(!inside(base.clone().addScalar(10),patches[0]));
assert.deepEqual(levels.toArray(),[1,0,0,0]);
assert.equal(weather.value,dry);
advance(16);
assert(!jet.visible && levels.x>0 && levels.x<1 && !water.gushes([]).length);
const resting = patches[0].clone();
water.setWind(-1,-2);
advance(8);
assert(patches[0].equals(resting) && levels.x<.65);
weather.value = .85;
advance(12);
assert.equal(water.running,0);
assert.equal(levels.lengthSq(),0);
assert.equal(weather.value,.85);
weather.value = dry;

// Expire the oldest patch without disturbing younger ones or the weather.
water.setWind(0,0);
for (let n=1; n<=5; n++) {
  water.start(n*10,0);
  advance(1);
}
assert.equal(water.running,4);
assert.deepEqual(patches.map(p=>p.x),[50,40,30,20]);
advance(52.5);
assert.equal(water.running,3);
assert(levels.z>0 && levels.w===0);
createHydrantSpray(scene);
assert.equal(levels.lengthSq(),0);
assert.equal(scene.children.filter(c=>c.name==='HydrantSpray').length,1);
console.log('Hydrant growth, wind, anchored jet, gradual drying, simultaneous spills and weather isolation passed.');
