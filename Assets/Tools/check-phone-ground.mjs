// node Assets/Tools/check-phone-ground.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';

location.search = '?tier=phone';
const { readSurvey, clampUnderDecks, loadTerrain, preloadTerrain, riverFlow, PHONE_CUT } = await import('../../Web/js/terrain.js');
const { unpackPhoneGround } = await import('../../Web/js/packed-data.js');
const { wallTopAt } = await import('../../Web/js/stadium-shape.js');
globalThis.__menorahWatch?.unref();

const bundled = globalThis.fetch;
const compact = './data/phone-ground.bin.gz', full = './data/ground.bin.gz';
const compressed = await (await bundled(compact)).arrayBuffer();
const bytes = await new Response(new Response(compressed).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
assert.ok(compressed.byteLength < (await (await bundled(full)).arrayBuffer()).byteLength / 3);

const live = await readSurvey();
assert.ok(live.core && live.river.bridges.length);
const angles = Array.from({ length: 720 }, (_, i) => i * Math.PI / 360);
const wall = angles.map(wallTopAt);
assert.throws(() => unpackPhoneGround(bytes.slice(0, -2), PHONE_CUT, live.wallTops.length));
assert.throws(() => unpackPhoneGround(bytes, [0.1, ...PHONE_CUT.slice(1)], live.wallTops.length));

// The phone can prepare the current before elevation is decoded. Keep
// the vectors under the boats identical to the original lazy calculation.
function currents(r) {
  const result = [], flow = {};
  for (let x = 0; x < r.dcols; x += 17) for (let z = 0; z < r.drows; z += 17) {
    if (riverFlow(r.dx0 + x * r.dstep, r.dz0 + z * r.dstep, flow)) result.push(x, z, flow.x, flow.z);
  }
  assert.ok(result.length > 400);
  return result;
}
await loadTerrain();
const expectedCurrents = currents(live.river);

const reads = [];
let mode = 'normal';
location.protocol = 'https:';
globalThis.fetch = async (path) => {
  reads.push(path);
  if (path === compact) {
    if (mode === 'missing') return new Response(null, { status: 404 });
    if (mode === 'corrupt') return new Response(bytes.slice(0, -1));
    if (mode === 'cut' && reads.filter(p => p === compact).length === 1) return new Response(compressed.slice(0, -9));
  }
  return bundled(path);
};

function sameCut(actual, expected) {
  const { size, cm, split } = expected;
  for (const key of ['size', 'step', 'x0', 'z0']) assert.equal(actual[key], expected[key]);
  assert.equal(Buffer.compare(actual.split, split), 0, 'Rebuild with node Assets/Tools/pack-phone-ground.mjs');
  // Check every corner independently of the packer's traversal.
  for (let i = 0; i < cm.length; i++) {
    if ((split[i >> 3] & (1 << (i & 7))) || i === 0 || i === size - 1 || i === cm.length - size || i === cm.length - 1) {
      if (actual.cm[i] !== cm[i]) assert.fail(`Height changed at ${i}, rebuild the phone ground`);
    }
  }
}

preloadTerrain();
const phone = await readSurvey();
assert.ok(phone.core.fitted);
assert.equal(phone.stadiumGround, live.stadiumGround);
assert.deepEqual(angles.map(wallTopAt), wall);
assert.deepEqual(phone.river.bridges, live.river.bridges);
sameCut(phone.core, live.core);
clampUnderDecks(phone);
clampUnderDecks(live);
sameCut(phone.core, live.core);
assert.ok(!phone.core.fitted);
assert.equal(Buffer.compare(phone.coreUnder, live.coreUnder), 0);
assert.deepEqual(reads, ['./data/elevation.bin.gz', './data/river.bin.gz', compact]);

for (mode of ['cut', 'missing', 'corrupt']) {
  reads.length = 0;
  preloadTerrain();
  const g = await loadTerrain();
  assert.equal(reads.filter(p => p === compact).length, mode === 'cut' ? 2 : 1);
  assert.equal(reads.includes(full), mode !== 'cut');
  assert.deepEqual(currents(g.river), expectedCurrents);
  sameCut(g.core, live.core);
  assert.equal(Buffer.compare(g.coreUnder, live.coreUnder), 0);
}

console.log(`Phone ground matches both cuts, ${live.river.bridges.length} decks, stadium and distant terrain. Retries and fallback passed.`);
