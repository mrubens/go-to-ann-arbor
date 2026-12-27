// node Assets/Tools/check-landmark-masonry.mjs [full|phone]
import assert from 'node:assert/strict';
import './offline-scene.mjs';
location.search = '?tier=' + (process.argv[2] || 'full');
globalThis.Path2D = class extends Path2D {
  roundRect() {}
  arc() {}
};
const THREE = await import('three/webgpu');
const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
const { buildLandmarks } = await import('../../Web/js/landmarks.js');
const { builder } = await import('../../Web/js/campus-landmarks.js');
const { masonryColors, masonryPalette } = await import('../../Web/js/landmark-masonry.js');
const { TIER } = await import('../../Web/js/device-tier.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();

const plain = [0.52, 0.27, 0.2],
  clay = plain.slice(),
  rock = [0.86, 0.83, 0.75];
const B = builder(masonryPalette([clay], [rock]));
const tri = (dx, dy, c) => B.tri(B.stone, [604, 40, 499], [604 + dx, 40, 499], [604, 40 + dy, 499], c);
tri(1, 1, plain);
tri(1, 1, clay);
tri(1, 1, rock);
tri(1, 0.16, rock);
tri(0.26, 1, rock);
// The cut stone and tall wall share a tint, but each triangle still
// chooses its own finish. The glass path still takes three RGB triplets.
assert.equal(B.stone.finish.length, 5);
assert.equal(B.stone.finish[2], B.stone.finish[3]);
assert.equal(B.stone.col.length, 0);
B.tri(B.glass, [604, 40, 499], [605, 40, 499], [604, 41, 499], clay);
assert.deepEqual(B.glass.col, [...clay, ...clay, ...clay].map(v => v ** 2.2));
const g = new THREE.BufferGeometry();
masonryColors(g, B.stone);
const c = g.attributes.masonry;
const finish = (m, i) => Math.floor(m.getW(i) * 4);
assert.deepEqual(
  [0, 3, 6, 9, 12].map((i) => finish(c, i)),
  [0, 1, 2, 3, 3]
);
for (const [face, tint] of [plain, clay, rock, rock, rock].entries()) {
  for (let n = 0; n < 3; n++) {
    const i = 3 * face + n;
    for (const [k, value] of [c.getX(i), c.getY(i), c.getZ(i)].entries()) assert(Math.abs(value - tint[k] ** 2.2) < 0.00001);
  }
}
assert(Math.abs((c.getW(3) - 0.25) * 1000 - 64 - groundHeight(604, 499)) < 0.01);
assert.equal(B.stone.finish, null);
const { group } = buildLandmarks(new THREE.Scene());
for (const name of ['StadiumTowers', 'CampusLandmarkMasonry', 'MoreLandmarksMasonry']) {
  const o = group.getObjectByName(name);
  const { position: p, masonry: m, color } = o.geometry.attributes;
  assert.equal(m.count, p.count);
  assert.equal(m.normalized, true);
  assert.equal(m.array.byteLength, p.count * 8);
  assert.equal(color, undefined);
  assert.ok(o.material.colorNode && o.material.roughnessNode);
  assert.equal(!!o.material.normalNode, TIER.name !== 'phone');
  const counts = [0, 0, 0, 0];
  for (let i = 0; i < m.count; i += 3) {
    const kind = finish(m, i);
    assert.equal(kind, finish(m, i + 1));
    assert.equal(kind, finish(m, i + 2));
    counts[kind]++;
  }
  console.log(name, counts);
  assert.ok(counts[0] > 0 && counts[1] > 0 && counts[2] + counts[3] > 0);
}
