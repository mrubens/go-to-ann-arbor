// node Assets/Tools/check-ground-reuse.mjs [light|full|slow|phone]
import assert from 'node:assert/strict';
import { checkTier } from './offline-scene.mjs';

const tier = checkTier('light');
location.search = '?season=12-15&tier=' + tier;
location.protocol = 'https:';
Object.defineProperty(navigator, 'hardwareConcurrency', { value: 12 });
const THREE = await import('three/webgpu');
const { drapeLayer } = await import('../../Web/js/ground-core.js');
const { loadTerrain, streamGround, streamFromSquares, streamNear, updateGroundStreaming,
  setOnTerrain, finishGroundStartup, tileKeyOf } = await import('../../Web/js/terrain.js');
assert.ok(await loadTerrain());

// Run the actual cuts in memory. Detach each batch on dispatch and
// reject overlapping work or extra copies of the survey on a worker.
const workers = [];
globalThis.Worker = class {
  constructor() { this.calls = 0; workers.push(this); }
  postMessage({ ground, pieces }, transfer) {
    assert.ok(!this.closed && !this.busy);
    assert.equal(!!ground, this.calls++ === 0);
    this.ground ||= ground;
    this.busy = true;
    const batch = structuredClone(pieces, { transfer });
    queueMicrotask(() => {
      this.busy = false;
      const results = batch.map(p => drapeLayer(this.ground, p, p.tolerance));
      this.onmessage({ data: { results } });
    });
  }
  terminate() { this.closed = true; }
};

streamGround(350, 50, 50);
const material = new THREE.MeshBasicNodeMaterial();
const square = x => new THREE.PlaneGeometry(12, 12, 8, 8).rotateX(-Math.PI / 2).translate(x, 0, 50);
const home = tileKeyOf(50, 50), away = tileKeyOf(3050, 50);
const yards = streamFromSquares('Yards', {
  name: 'Yards', key: 'test', squares: [home, away], look: { material },
  make: k => square(k === home ? 50 : 3050)
});
function roads() {
  const root = new THREE.Group();
  root.name = 'RoadMarkings';
  const mesh = new THREE.Mesh(square(50), material);
  mesh.userData.cullDistance = 1100;
  root.add(mesh);
  return setOnTerrain(root, 0);
}
await Promise.all([streamNear([yards]), roads()]);
await roads();
const count = workers.length;
assert.equal(count, tier === 'phone' ? 2 : 4);
assert.ok(workers.every(w => w.calls >= 2 && !w.closed));
finishGroundStartup();
assert.ok(workers.every(w => w.closed));

const vertices = () => yards.group.children[0]?.geometry.toNonIndexed().attributes.position.array;
const original = vertices();
assert.ok(original.length > 0);
async function travel(x, key) {
  for (let tick = 0; tick < 60; tick++) {
    updateGroundStreaming(x, 50);
    if (yards.built.get(key) && yards.group.children.length) return;
    await new Promise(resolve => setImmediate(resolve));
  }
  assert.fail('Streaming stalled');
}
await travel(3050, away);
await travel(50, home);
assert.deepEqual(vertices(), original);
assert.equal(workers.length, count + 1);
assert.equal(workers.at(-1).calls, 2);
console.log(tier, count, 'startup workers released, one streaming worker, same ground after a round trip');
