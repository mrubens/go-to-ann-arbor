// node Assets/Tools/check-residential-driveways.mjs [full|phone]
// Evergreen Dr in the city's 2023 impervious surfaces. World metres, x east and z south.
import assert from 'node:assert/strict';
import { checkTier } from './offline-scene.mjs';
const tier = checkTier();
location.search = '?tier=' + tier;
const { loadYardData, curbCuts } = await import('../../Web/js/yards.js');
const { loadDriveways, paved } = await import('../../Web/js/houses.js');
const { blockAt } = await import('../../Web/js/city-config.js');
const { blockLift, sampleTyres } = await import('../../Web/js/wheel-support.js');
const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
const { drivewayCuts } = await import('../../Web/js/driveway-cuts.js');
globalThis.__menorahWatch?.unref();

await Promise.all([loadYardData(), loadTerrain()]);
await loadDriveways(-3180, -790, 120);
const cuts = curbCuts(), index = drivewayCuts(cuts);

// On the east side of Evergreen one polygon includes both the drive and a narrow strip
// along the curb. Check both edges seven metres toward the street from the house centre.
const at = (side, out) => [-3170.246 + .0294 * side - .99957 * out, -826.118 + .99957 * side + .0294 * out];
for (const side of [-10.4, -7.8, -5.1]) {
  assert.ok(paved(...at(side, 7), false), 'drive missing at ' + side);
}
for (let out = 5; out <= 12; out += .25) {
  assert.ok(paved(...at(-7.8, out), false), 'disconnected drive at ' + out);
}
for (const side of [-11, -4.6]) assert.ok(!paved(...at(side, 7), true), 'drive spread onto lawn');
for (const side of [-12, -3, 5]) assert.ok(!paved(...at(side, 13), true), 'strip along street became paving');

// Load through the same packed tiles and road contacts as a moving car. Also check a
// narrower driveway across the street and the long one to a detached garage to the south.
for (const [mx, mz, width, x, z] of [
  [-3184.6, -833.7, 5.6, ...at(-7.8, 7)],
  [-3192.8, -802.7, 3.0, -3201.75, -801.25],
  [-3182.9, -741.0, 5.6, -3174.57, -742.73],
]) {
  assert.ok(paved(x, z, false), 'drive at ' + mz);
  const i = cuts.findIndex((v, j) => j % 5 === 0 && Math.hypot(v - mx, cuts[j + 1] - mz) < .2);
  assert.ok(i >= 0 && Math.abs(cuts[i + 4] - width) < .15, 'curb opening at ' + mz);
  const [cx, cz, nx, nz] = cuts.subarray(i, i + 4);
  assert.ok(!blockAt(cx + nx, cz + nz) && blockAt(cx - nx, cz - nz)?.lawn, 'road side at ' + mz);
  assert.ok(index.support(cx, cz, -nx, -nz, .33, blockLift, paved) >= 0, 'ramp at ' + mz);
  const tyres = { x: .8, z: 1.35, radius: .33, ground: new Float64Array(4) };
  const yaw = Math.atan2(-nx, -nz);
  let prev;
  for (let j = -50; j <= 85; j++) {
    const px = cx - nx * j / 20, pz = cz - nz * j / 20;
    const p = { x: px, z: pz, y: groundHeight(px, pz) };
    assert.ok(sampleTyres(tyres, p, yaw, groundHeight, paved, 0, 0), 'tyre support at ' + mz);
    if (prev) assert.ok(tyres.ground.every((h, k) => Math.abs(h - prev[k]) < .09), 'step at ' + mz);
    prev = tyres.ground.slice();
  }
}
console.log(tier + ' Evergreen driveway edges, sidewalk crossings, curb cuts and tyre heights passed');
