// Shoreline checks use the same height field, depths, footpaths and
// mooring geometry as the game. Run with node Assets/Tools/check-wetlands.mjs.
import './offline-scene.mjs';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { Vector3 } = await import('three/webgpu');
const { loadTerrain, waterLevel, riverDepth, riverbedHeight, groundHeight, footbridgeTop } =
  await import('../../Web/js/terrain.js');
const { wetlandSites } = await import('../../Web/js/wetland-sites.js');
const { wetlandMesh } = await import('../../Web/js/wetland-mesh.js');
const { wetlandSeason } = await import('../../Web/js/wetlands.js');
const { trailGrid } = await import('../../Web/js/trail-grid.js');
const { TRAILS } = await import('../../Web/js/hiking-trails.js');
const paths = trailGrid(TRAILS);
const { onB2B } = await import('../../Web/js/b2b-route.js');
const { nearLiveryDeck } = await import('../../Web/js/gallup-docks.js');

await loadTerrain();
const data = JSON.parse(readFileSync(new URL('../../Web/data/boat-docks.json', import.meta.url)));
const sites = wetlandSites(data);
const light = wetlandSites(data, true);
const clay = wetlandSites();
assert.ok(clay.stone.length > sites.stone.length, 'failed to skip dock sites');

const counts = {};
function meshCount(g, kind) {
  const count = g.attributes.position.count;
  assert.equal(g.index.count % 3, 0);
  for (const [attr, a] of Object.entries(g.attributes)) {
    assert.equal(a.count, count, attr);
    assert.ok(a.array.every(Number.isFinite), attr);
  }
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    p = g.attributes.position;
  for (let i = 0; i < count; i++)
    assert.ok(a.fromBufferAttribute(g.attributes.normal, i).length() > 0.998, kind + ' unused vertex ' + i);
  for (let i = 0; i < g.index.count; i += 3) {
    a.fromBufferAttribute(p, g.index.getX(i));
    b.fromBufferAttribute(p, g.index.getX(i + 1));
    c.fromBufferAttribute(p, g.index.getX(i + 2));
    assert.ok(b.sub(a).cross(c.sub(a)).lengthSq() > 1e-16, kind + ' collapsed triangle ' + i);
  }
  return g.index.count / 3;
}
const docks = [];
for (let i = 0; i < data.docks.length; i += 5) {
  const [x, z, x1, z1, width] = data.docks.slice(i, i + 5);
  for (let j = 0; j <= 10; j++) docks.push([x + ((x1 - x) * j) / 10, z + ((z1 - z) * j) / 10, width / 2 + 2.99]);
}
for (let i = 0; i < data.slips.length; i += 2) docks.push([data.slips[i], data.slips[i + 1], 9.99]);
for (const [kind, set] of Object.entries(sites)) {
  const key = (p) => p.x + ',' + p.z;
  const byLocation = new Map(set.map((p) => [key(p), p]));
  const near = meshCount(wetlandMesh[kind](), kind);
  const far = meshCount(wetlandMesh[kind](true), kind + ' Far');
  counts[kind] = { sites: set.length, light: light[kind].length, near, far };
  const budget = { stone: 60, sedge: 175, lily: 420, joePye: 1700, milkweed: 1700 };
  assert.ok(near <= budget[kind] && (kind === 'stone' || far < near * 0.41));
  assert.ok(light[kind].length > 0 && light[kind].length <= set.length, kind);
  for (const p of light[kind])
    assert.deepEqual(p, byLocation.get(key(p)), kind + ' changed location or size on mobile');
  for (const p of set) {
    const { x, y, z } = p;
    assert.ok(Object.values(p).every(Number.isFinite));
    const level = waterLevel(x, z),
      bed = riverbedHeight(x, z);
    assert.ok(Number.isFinite(level));
    assert.ok(!Number.isFinite(footbridgeTop(x, z)) && !onB2B(x, z, 0.85));
    assert.ok(paths.clearance(x, z) >= 0.52, 'plant on trail');
    assert.ok(!nearLiveryDeck(x, z, 2.99), 'livery obstruction');
    for (const [a, b, r] of docks) assert.ok((a - x) ** 2 + (b - z) ** 2 >= r * r, 'dock obstruction');
    if (kind === 'lily') {
      assert.ok(x > 100 && x < 630 && z < -1270);
      assert.ok(y > level && y < level + 0.02);
      assert.ok(groundHeight(x, z) <= level && riverDepth(x, z) >= 0.12);
      assert.ok(level - bed >= 0.34 && level - bed <= 1.83);
    } else {
      assert.ok(Math.abs(y - bed) < 0.06);
      if (kind === 'joePye') assert.ok(x < 0, 'Barton meadow');
    }
  }
}
assert.ok(sites.lily.length > 100 && sites.milkweed.length > 150 && sites.sedge.length > 600);
// The former four regional patches missed whole stretches of the Huron.
for (const [cx, cz] of [
  [685, -885],
  [871, -782],
  [-388, -3806]
]) {
  for (const kind of ['stone', 'sedge']) {
    assert.ok(
      light[kind].some((p) => Math.hypot(p.x - cx, p.z - cz) < 52),
      'bare bank at ' + [cx, cz]
    );
  }
}
for (const d of [0, 67, 112, 306, 365]) assert.deepEqual(wetlandSeason(d).toArray(), [0, 0, 0, 0]);
assert.equal(wetlandSeason(154).x, 1);
assert.equal(wetlandSeason(154).z, 0);
assert.deepEqual(wetlandSeason(213).toArray(), [1, 1, 1, 1]);
assert.ok(wetlandSeason(255).x > 0 && wetlandSeason(255).y === 0);
console.log('Shoreline geometry, lod, access and bloom windows', counts);
