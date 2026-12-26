// Both the sidewalk overhead and the bus lanes under it must stay open.
import './offline-scene.mjs';
import assert from 'node:assert/strict';
const THREE = await import('three/webgpu');
const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
const { buildParkingStructures } = await import('../../Web/js/parking-structures.js');
const { GLEN, glenWalkZ } = await import('../../Web/js/glen-skywalk.js');

globalThis.__menorahWatch?.unref();
await loadTerrain();
const scene = new THREE.Group();
const garage = await buildParkingStructures(scene);
const bridge = scene.getObjectByName(GLEN);
assert(bridge);
const pos = bridge.geometry.attributes.position;
assert(Array.from(pos.array).every(Number.isFinite));
const hall = garage.colliders
  .flatMap((c) => c.replaces ?? [])
  .filter((b) => b.minX < 1021 && b.maxX >= 1120 && b.minZ < -408 && b.maxZ > -408);
assert.equal(hall.length, 1, 'replace the full-height building across the road');
const deck = garage.top(1023, -410.75, 36);
assert(Number.isFinite(deck));
const near = garage.colliders.filter((c) => c.minX <= 1123 && c.maxX > 1021 && c.minZ < -405 && c.maxZ > -412);
function occupied(x, z, y, h, r) {
  return near.some((c) => {
    if (y + h <= c.minY || y >= c.maxY || x + r < c.minX || x - r > c.maxX || z + r < c.minZ || z - r > c.maxZ)
      return false;
    const b = c.obb;
    if (!b) return true;
    const dx = x - b.cx,
      dz = z - b.cz;
    return Math.abs(dx * b.cs - dz * b.sn) < b.hx + r && Math.abs(dx * b.sn + dz * b.cs) < b.hz + r;
  });
}
for (let x = 1040; x <= 1059; x += 0.25) {
  const z = glenWalkZ(x);
  const road = groundHeight(x, z);
  assert(!occupied(x, z, road, 4.2, 1.35), 'open lane at ' + x);
  assert.equal(garage.top(x, z, road + 0.3), -Infinity);
  const clearance = garage.ceiling(x, z, road) - road;
  assert(clearance > 4.5 && clearance < 6.5, 'overhead clearance at ' + x);
}
for (const dir of [1, -1])
  for (const off of [-0.73, 0, 0.73]) {
    let height = dir > 0 ? deck : groundHeight(1122.3, glenWalkZ(1122.3) + off);
    for (let i = 0; i <= 1000; ++i) {
      const x = 1022.3 + (dir > 0 ? i : 1000 - i) / 10;
      const z = off + (x <= 1025.12 ? -410.75 : glenWalkZ(x));
      const next = garage.top(x, z, height);
      assert(Math.abs(next - height) < (i === 0 ? 0.62 : 0.01), 'broken deck at ' + x + ', ' + z);
      assert(!occupied(x, z, next + 0.02, 1.84, 0.31), 'blocked at ' + x + ', ' + z);
      assert(garage.ceiling(x, z, next) > next + 1.84);
      if (x > 1027 && x < 1116) {
        assert(occupied(x, glenWalkZ(x) + dir * 1.43, next + 0.02, 1.84, 0.31), 'missing side wall');
        assert.equal(garage.top(x, z, next + 4), next, 'fall through bridge');
      }
      height = next;
    }
  }
console.log('Glen Avenue open under the bridge, both landings clear along three walking lines in each direction.');
