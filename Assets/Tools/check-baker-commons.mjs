// node Assets/Tools/check-baker-commons.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';

const { GEO } = await import('../../Web/js/city-geodata.js');
const { PARKING_LOTS, PARKING_PAVING } = await import('../../Web/js/city-config.js');
const { loadTerrain, groundHeight: h } = await import('../../Web/js/terrain.js');
const { TIER } = await import('../../Web/js/device-tier.js');
globalThis.__menorahWatch?.unref();

// Find the lot by its Packard-side corner, independent of the order of the survey.
const index = PARKING_LOTS.findIndex(([ring]) => ring.some(({ x, z }) => x === 15.1 && z === 433.1));
assert.ok(index >= 0);
const [lot] = PARKING_LOTS[index];
assert.equal(PARKING_PAVING[index][0], lot);
assert.equal(Math.min(...lot.map(p => p.x)), -12, 'stalls end at the crest');
assert.deepEqual(GEO.parking[index][0].slice(-4), [-15, 418, -15.4, 432.1], 'leave the source survey alone');

// The final row of the River Street lot used to climb the Broadway
// embankment. Check both the parking surface and the shared paint outline.
const river = GEO.parking.findIndex(([ring]) => ring.some((v, i) => !(i % 2) && v === 551.2 && ring[i + 1] === -935));
assert.ok(river >= 0);
const [row] = PARKING_LOTS[river];
assert.equal(PARKING_PAVING[river][0], row);
assert.equal(row[0].x, 414, 'leave the west entrance in place');
function checkRiverRow() {
  for (const [i, p] of row.entries()) {
    const q = row[(i + 1) % row.length];
    const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z));
    for (let j = 0; j <= n; j++) {
      const x = p.x + (q.x - p.x) * j / n, z = p.z + (q.z - p.z) * j / n;
      if (x < 500) continue;
      const grade = Math.hypot(h(x + .5, z) - h(x - .5, z), h(x, z + .5) - h(x, z - .5));
      assert.ok(grade < .08, 'River at ' + x + ', ' + z + ' grade ' + grade);
    }
  }
}

for (const [name, ground] of [['full', .1], ['phone', .35]]) {
  Object.assign(TIER, { name, ground });
  await loadTerrain();
  checkRiverRow();
  for (let z = 418; z <= 432; z++) {
    assert.ok(Math.abs(h(-18, z) - h(-25, z)) < .14, 'keep the Main Street walk level');
    assert.ok(h(-12, z) - h(-18, z) > 4, 'the bank is below the parking lot');
    assert.ok(Math.abs(h(-6, z) - h(-12, z)) < .28, 'no vertical parking stripes');
  }
}
console.log('Baker Commons and River Street banks, parking and walk passed');
