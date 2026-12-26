// node Assets/Tools/check-river-mist.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { DataUtils } = await import('three/webgpu');
const { loadTerrain, openRiverLevel } = await import('../../Web/js/terrain.js');
const { dawnMist, mistPatch } = await import('../../Web/js/river-mist.js');
const { sunPosition } = await import('../../Web/js/lighting.js');
globalThis.__menorahWatch?.unref();

const date = Date.parse('2026-09-22T11:43Z');
const chilly = { tempF: 43, wind: [0.5, 0.7] };
const power = (t, w = chilly) => dawnMist(t, sunPosition(t), w);
assert.ok(power(date) > 0.9);
for (const weather of [
  undefined,
  { ...chilly, tempF: null },
  { ...chilly, tempF: 70 },
  { ...chilly, wind: [3.8, 4] },
  { ...chilly, amount: 0.5 }
]) {
  assert.equal(dawnMist(date, sunPosition(date), weather), 0);
}
assert.equal(power(date + 2 * 3600000), 0);
assert.equal(power(date + 12 * 3600000), 0);
// Simulate a day at one minute intervals on the 22nd of each month.
let minutes = 0,
  maxStep = 0;
for (let m = 0; m < 12; m++) {
  let prior = 0;
  for (let i = 0; i < 1440; i++) {
    const t = Date.UTC(2026, m, 22, 4, i);
    const k = power(t, { ...chilly, tempF: 17 });
    if (k > 0) {
      minutes++;
      const hour = Number(
        new Date(t).toLocaleString('en-US', { hourCycle: 'h23', timeZone: 'America/Detroit', hour: '2-digit' })
      );
      assert.ok(hour >= 4 && hour < 12);
    }
    assert.ok(k >= 0 && k <= 1);
    maxStep = Math.max(maxStep, Math.abs(k - prior));
    prior = k;
  }
}
assert.ok(maxStep < 0.055 && minutes > 600);

assert.ok(await loadTerrain());
const patch = mistPatch();
const { origin, tex } = patch;
assert.equal(patch.place(-18, 114), false);
let cells = 0,
  shared = 0,
  edges = 0,
  maxError = 0;
const seen = new Map();
for (const [x, z] of [
  [342, -1320],
  [340, -1780],
  [-520, -3198],
  [4284, 658]
]) {
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      assert.ok(patch.place(x + i * 64, z + j * 64));
      const rev = tex.version;
      assert.ok(patch.place(x + i * 64, z + j * 64));
      assert.equal(tex.version, rev);
      const { width, height, data } = tex.image;
      for (let iz = 0, p = 0; iz < height; iz++)
        for (let ix = 0; ix < width; ix++, p += 2) {
          const a = origin.x + 3 * ix + 1.5,
            b = origin.y + 3 * iz + 1.5;
          const exact = openRiverLevel(a, b);
          if (exact === null) {
            assert.equal(data[p], 0);
            assert.equal(data[p + 1], 0);
            continue;
          }
          assert.equal(DataUtils.fromHalfFloat(data[p]), 1);
          const y = DataUtils.fromHalfFloat(data[p + 1]);
          maxError = Math.max(maxError, Math.abs(exact - y));
          const key = 100000 * a + b;
          if (seen.has(key)) {
            assert.equal(y, seen.get(key));
            shared++;
          } else seen.set(key, y);
          if (ix && !data[p - 2]) edges++;
          cells++;
        }
    }
}
assert.ok(shared > 10000 && cells > 50000 && maxError < 0.035 && edges > 200);
tex.dispose();
console.log({ minutes, maxStep, cells, edges, shared, maxError });
