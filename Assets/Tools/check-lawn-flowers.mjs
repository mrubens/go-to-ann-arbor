// A patch crossing a garden path. Real terrain is covered by the park
// tests. Here the test lawn makes the sprig origins easy to check.
import assert from 'node:assert/strict';
import './offline-scene.mjs';

const THREE = await import('three/webgpu');
const { setCalendarTime } = await import('../../Web/js/game-clock.js');
const { refreshSeason } = await import('../../Web/js/seasons.js');
const { plantPatch, yardBounds } = await import('../../Web/js/lawn-patches.js');
const { lawnSprigs, lawnFlowers, bloomAmount } = await import('../../Web/js/lawn-flowers.js');

const plot = (x, w) => yardBounds([[x, 0, x + w, 0, x + w, 10, x, 10]]);
const yard = { lawns: [plot(0, 10)], paved: [plot(4, 2)] };
const tiles = new Map();
for (const rows of [28, 37]) {
  const roots = new Float32Array(rows * rows * 4);
  const n = plantPatch(roots, rows, 0, 0, yard, [], (x, z) => 0.1 * x + 0.14 * z);
  const sprigs = lawnSprigs(roots, n, rows);
  assert.deepEqual(sprigs, lawnSprigs(roots, n, rows));
  for (const list of sprigs) {
    assert(list.length > 10 && list.length < (5 * n) / 3);
    for (let j = 0; j < list.length; j += 5) {
      const [x, y, z, h, threshold] = list.slice(j, j + 5);
      assert(x < 4 || x > 6, 'sprig on path');
      assert(Math.abs(y - (x * 0.1 + z * 0.14)) < 0.0001, 'floating sprig');
      assert(h > 0.7 && h < 1.3 && threshold >= 0 && threshold < 1);
    }
  }
  tiles.set(rows, { mesh: true, sprigs });
}
assert.deepEqual(bloomAmount(31), [0, 0]);
assert.deepEqual(bloomAmount(333), [0, 0]);
const group = new THREE.Group(),
  mat = new THREE.MeshBasicMaterial();
const flowers = lawnFlowers(group, mat);
assert.equal(group.children.length, 2);
for (const m of group.children) {
  const g = m.geometry,
    p = g.attributes.position;
  assert(g.attributes.petalTone.count === p.count);
  assert(g.index.count % 3 === 0 && Math.max(...g.index.array) < p.count);
  assert(p.array.every(Number.isFinite));
}
const calendar = (date, changed = false) => {
  setCalendarTime(Date.parse('2026-' + date + 'T15:00Z'));
  refreshSeason();
  flowers.update(tiles, changed);
  return group.children.map((m) => m.geometry.instanceCount);
};
const spring = calendar('05-05', true);
assert(spring[0] === 0 && spring[1] > 0);
const summer = calendar('07-08');
assert(summer[0] > 0 && summer[1] < spring[1]);
assert.deepEqual(calendar('12-01'), [0, 0]);
assert(group.children.every((m) => !m.visible));
assert.deepEqual(calendar('07-08'), summer);
tiles.clear();
assert.deepEqual(calendar('07-08', true), [0, 0]);
mat.dispose();
for (const m of group.children) m.geometry.dispose();
globalThis.__menorahWatch?.unref();
console.log('Root placement, garden path, seasonal change, unloading and sprig geometry OK.');
