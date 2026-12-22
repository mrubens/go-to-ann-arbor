import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
const { buildAnimals } = await import('../../Web/js/animals.js');
const { animalCenter } = await import('../../Web/js/wildlife-focus.js');
const { CASCADE_FOOT } = await import('../../Web/js/cascades.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();

const g = new THREE.Group(), animals = buildAnimals(g);
const { cityBirds: city, riverBirds: river } = animals;
const calls = [];
const ctx = { camera: new THREE.PerspectiveCamera(), colliders: [], month: 12,
  evening: true, look: 'midday', cue: k => calls.push(k) };
const pos = ctx.camera.position;
function at(x, z) { pos.set(x, groundHeight(x, z) + 2, z); }
let t = 10;
function step(n = 1) {
  while (n--) animals.update(1/30, t += 1/30, ctx);
}
at(846, 284);
step(10);
assert(city.count > 8 && city.count < 100);
const feeding = kind => city.birds.filter(b => b.kind === kind && Math.hypot(b.x-pos.x, b.z-pos.z) < 18);
assert(feeding('pigeon').length >= 6);
assert(feeding('cardinal').some(b => b.plumage === 'A'));
assert(feeding('cardinal').some(b => b.plumage === 'B'));
const winter = city.birds.filter(b => b.kind === 'robin').length;
ctx.look = 'golden';
step(3);
const flight = g.getObjectByName('Birds in flight');
assert(city.roostCount > 40 && calls.includes('caw'));
assert(flight.visible && flight.geometry.drawRange.count >= city.roostCount * 72);
const shape = flight.geometry.attributes.position.array.slice();
assert.equal(flight.geometry.drawRange.count, city.roostCount * 72);
// Vertices 1 and 3 straddle the centre of the breast of the first
// roost crow. The point the lenses sample needs to be inside it.
const breast = new THREE.Vector3().fromArray(shape,3).lerp(new THREE.Vector3().fromArray(shape,9),.5);
assert(animalCenter(city.roostBirds[0],new THREE.Vector3()).distanceTo(breast)<.04);
assert(flight.geometry.drawRange.count <= flight.geometry.index.count);
assert(shape.every(Number.isFinite));
step();
assert.notDeepEqual(flight.geometry.attributes.position.array, shape);
ctx.rain = true;
step();
assert.equal(city.roostCount, 0);
ctx.rain = false;
ctx.evening = false;
step();
assert(!city.roostCount);
ctx.look = 'midnight';
step(2);
assert.equal(city.count, 0);
assert(!flight.visible);
ctx.look = 'midday';
ctx.month = 4;
step(2);
const spring = city.birds.filter(b => b.kind === 'robin').length;
assert(spring > winter);
for (const b of city.birds) assert(Number.isFinite(b.x + b.y + b.z));
assert(city.count > 0);
const pigeon = feeding('pigeon')[0];
assert(pigeon);
const near = { foot: true, speed: 3, vx: 3, vz: 0, r: .3, x: pigeon.x - 1, z: pigeon.z, y: pigeon.y };
city.update(1/30, t += 1/30, ctx, [near]);
assert.equal(pigeon.mode, 'air');
step(12);
assert(city.birds.includes(pigeon));
assert(feeding('pigeon').filter(b => b.mode === 'air').length >= 5);
assert(flight.visible); // farther members of the group are still flapping
assert(!city.roostCount);
for (const b of city.birds) if (b.body) assert(Math.abs(b.body.mesh.matrixWorld.elements[12] - b.x) < .001);

at(2075, -458);
step(50);
assert(river.birds.some(b => b.kind === 'hawk'));
at(CASCADE_FOOT.x, CASCADE_FOOT.z);
step(50);
assert(river.birds.some(b => b.kind === 'heron'));
ctx.month = 1;
step();
assert(!river.birds.some(b => b.kind === 'heron'));
at(3989, 321);
step(51);
assert(river.birds.some(b => b.kind === 'goose'));
assert(feeding('cardinal').length >= 2);
for (const x of [1210, 855, 670, 210, -25, -1250]) {
  at(x, 300);
  step(10);
  assert(city.count <= 92);
  assert(city.birds.every(b => Number.isFinite(b.x + b.y + b.z)));
}
animals.dispose();
console.log('Town birds, spring robins, winter roost, flight, night and return, river birds OK');
