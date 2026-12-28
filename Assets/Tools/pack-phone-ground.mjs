// node Assets/Tools/pack-phone-ground.mjs
// Regenerate after changing the surveys, grading, bridge heights or
// phone cut. check-phone-ground.mjs compares the result with a live build.
import './offline-scene.mjs';
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';

location.search = '?tier=phone';
const { readSurvey, clampUnderDecks, PHONE_CUT } = await import('../../Web/js/terrain.js');
const { phoneCorners, unpackPhoneGround } = await import('../../Web/js/packed-data.js');
globalThis.__menorahWatch?.unref();

const g = await readSurvey();
assert.ok(g.core && g.river?.bridges.length && g.wallTops, 'The full terrain survey is required');
const { x0, z0, step, size, split } = g.core;
const original = g.core.cm.slice();
clampUnderDecks(g);
const fitted = g.core.split;
const deltas = [];
let prev = 0;
phoneCorners(size, split, fitted, i => {
  deltas.push(original[i] - prev);
  prev = original[i];
});

// Adjacent heights and the two cuts differ by very little. Store the
// initial centimetres as wrapping deltas and the changed bits as XOR.
const data = Buffer.concat([
  Buffer.from('GPH1'),
  Buffer.from(new Uint32Array([size, deltas.length, g.wallTops.length]).buffer),
  Buffer.from(new Float64Array([x0, z0, step, g.stadiumGround, ...PHONE_CUT, ...g.wallTops]).buffer),
  Buffer.from(new Uint16Array(deltas).buffer),
  split, fitted.map((b, i) => b ^ split[i]), g.coreUnder,
]);
const decoded = unpackPhoneGround(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), PHONE_CUT, g.wallTops.length);
assert.deepEqual(decoded.core.split, split);
assert.deepEqual(decoded.core.fitted, fitted);
assert.deepEqual(decoded.coreUnder, g.coreUnder);
phoneCorners(size, split, fitted, i => assert.equal(decoded.core.cm[i], original[i]));

const file = gzipSync(data, { level: 9 });
writeFileSync(new URL('../../Web/data/phone-ground.bin.gz', import.meta.url), file);
console.log(`Phone ground saved with ${deltas.length} of ${size * size} samples, ${file.length} compressed bytes`);
