// node Assets/Tools/check-city-assets.mjs
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import './offline-scene.mjs';
const { asset, jsonAsset, readAhead, unzipped } = await import('../../Web/js/city-asset.js');
const { loadYardData, squareYards, yardSquares } = await import('../../Web/js/yards.js');

const bundled = globalThis.fetch;
const path = 'data/yards/index.json';
const index = await (await bundled(path)).arrayBuffer();
let tries = 0;
// A local run goes directly through Lamp, even with a broken network.
globalThis.fetch = () => { tries++; throw new Error('offline'); };
readAhead([path]);
assert.deepEqual(Buffer.from(await asset(path)), Buffer.from(index));
assert.equal(tries, 0);

location.protocol = 'https:';
window.lampPreview = true;
readAhead([path]);
window.lampPreview = false;
window.LampNative = { available: true };
readAhead([path]);
assert.ok((await unzipped('data/curb-cuts.bin.gz')).byteLength > 0);
delete window.LampNative;
assert.equal(tries, 0);
// An interrupted body can fail even when the server said 200.
globalThis.fetch = async name => {
  tries++;
  if (tries === 1) return { ok: true, arrayBuffer() { throw new TypeError('interrupted'); } };
  return bundled(name);
};
readAhead([path]);
assert.equal(tries, 1);
assert.deepEqual(await asset(path), index);
assert.equal(tries, 2);

// A short transfer can resolve without an exception. Skip the cached
// partial on retry. An auto-decoded response has a different size by design.
tries = 0;
globalThis.fetch = async (name, options) => {
  tries++;
  if (tries === 1) return new Response(index.slice(0, 10), { headers: { 'Content-Length': String(index.byteLength) } });
  assert.equal(options.cache, 'reload');
  return new Response(index, { headers: { 'Content-Length': '33', 'Content-Encoding': 'gzip' } });
};
assert.deepEqual(await asset(path), index);
assert.equal(tries, 2);

// If the retry also fails, Lamp gets the last attempt and can show
// its usual error or version notice. Don't retry a 404 in a loop.
for (const status of [503, 404]) {
  tries = 0;
  globalThis.fetch = async () => { tries++; return new Response(null, { status }); };
  assert.deepEqual(Buffer.from(await asset(path)), Buffer.from(index));
  assert.equal(tries, status === 404 ? 1 : 2);
}

// The build number is part of a published map's cache key. Only those
// relative reads can safely outlive the server's normal freshness window.
location.hostname = 'game.play.lamp.dev';
location.pathname = '/w/test/play/27/';
const modes = [];
globalThis.fetch = async (name, options) => {
  modes.push(options?.cache);
  if (modes.length === 1) return new Response(index.slice(0, 2), { headers: { 'Content-Length': String(index.byteLength) } });
  return new Response(index);
};
readAhead(['./data/ground.bin.gz']);
assert.deepEqual(await asset('./data/ground.bin.gz'), index);
assert.deepEqual(modes, ['force-cache', 'reload']);
for (const file of ['data/yards/-2_8.bin.gz', 'data/addresses.json', 'data/theride.json.gz']) {
  await asset(file);
  assert.equal(modes.at(-1), 'force-cache');
}
for (const file of ['data/addresses.json?live', 'https://example.org/data/live.json', 'data/../live.json', 'assets/dog-barks.wav']) {
  await asset(file);
  assert.equal(modes.at(-1), undefined);
}
location.pathname = '/w/test/play/latest/';
await asset(path);
assert.equal(modes.at(-1), undefined);
location.pathname = '/w/test/play/27/index.html';
await asset(path);
assert.equal(modes.at(-1), 'force-cache');
location.hostname = 'example.org';
await asset(path);
assert.equal(modes.at(-1), undefined);

// With no length header, the first sign of an interrupted response may be
// an incomplete gzip stream or a JSON parse error. Retry exactly once.
location.hostname = 'game.play.lamp.dev';
const compressed = gzipSync(Buffer.from(index));
const gz = 'data/theride.json.gz';
const sample = JSON.parse(new TextDecoder().decode(index));
function serve(file, ...responses) {
  modes.length = 0;
  globalThis.fetch = async (name, options) => {
    assert.equal(name, file);
    modes.push(options?.cache);
    return new Response(responses.shift());
  };
}
for (const short of [compressed.subarray(0, -5), compressed.subarray(0, 1)]) {
  serve(gz, short, compressed);
  if (short.length > 1) readAhead([gz]);
  assert.deepEqual(await unzipped(gz), index);
  assert.deepEqual(modes, ['force-cache', 'reload']);
}
serve(gz, compressed.subarray(0, -5), compressed.subarray(0, -5));
await assert.rejects(unzipped(gz));
assert.deepEqual(modes, ['force-cache', 'reload']);
serve(gz, index);
assert.deepEqual(await unzipped(gz), index);
assert.deepEqual(modes, ['force-cache']);
for (const file of [path, gz]) {
  serve(file, index.slice(0, 22), file === gz ? compressed : index);
  readAhead([file]);
  assert.deepEqual(await jsonAsset(file), sample);
  assert.deepEqual(modes, ['force-cache', 'reload']);
}
serve(path, '{', '{');
await assert.rejects(jsonAsset(path), SyntaxError);
assert.deepEqual(modes, ['force-cache', 'reload']);
delete location.hostname;
delete location.pathname;

const reads = new Map();
globalThis.fetch = async name => {
  reads.set(name, (reads.get(name) || 0) + 1);
  return bundled(name);
};
// Claim both an in-flight and a completed transfer. A later read must
// see a replacement file and must never inherit a consumed buffer.
const upcoming = ['data/woods.bin.gz', 'data/curb-cuts.bin.gz', path];
readAhead(upcoming);
readAhead([path]);
assert.deepEqual([...reads.values()], [1, 1, 1]);
await new Promise(resolve => setTimeout(resolve, 0));
await loadYardData();
assert.deepEqual([...reads.values()], [1, 1, 1]);
assert.deepEqual(await asset(path), index);
assert.equal(reads.get(path), 2);
assert.equal(yardSquares().length, Object.keys(JSON.parse(new TextDecoder().decode(index)).tiles).length);
reads.clear();
const key = yardSquares()[0];
const [a, b] = await Promise.all([squareYards(key), squareYards(key)]);
assert.deepEqual(a, b);
assert.notEqual(a.lawns, b.lawns);
assert(a.lawns.length || a.driveways.length);
assert.deepEqual(await squareYards(key), a);
const outside = await squareYards(999 * 100000);
assert.equal(outside.lawns.length + outside.driveways.length, 0);
assert.deepEqual([...reads.values()], [1]);
const [tile] = reads.keys();
await loadYardData();
await squareYards(key);
assert.equal(reads.get(tile), 2);
console.log('Passed local and web reads, versioned map caching, startup read-ahead, interrupted transfers, HTTP errors and shared yards');
