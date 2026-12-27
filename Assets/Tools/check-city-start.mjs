// node Assets/Tools/check-city-start.mjs
import assert from 'node:assert/strict';
import { groundCutters } from '../../Web/js/ground-cutters.js';
import { nextTask } from '../../Web/js/next-task.js';

// Force the timer-free fallback. Each caller still gets a separate task.
const scheduler = globalThis.scheduler;
globalThis.scheduler = undefined;
globalThis.window = globalThis;
const order = [];
const a = nextTask().then(() => { order.push('a'); queueMicrotask(() => order.push('between')); });
const b = nextTask().then(() => order.push('b'));
await Promise.resolve();
assert.deepEqual(order, []);
await Promise.all([a, b]);
assert.deepEqual(order, ['a', 'between', 'b']);
globalThis.scheduler = scheduler;

const workers = [];
globalThis.Worker = class {
  constructor(url, options) {
    assert.ok(url.href.endsWith('/drape-worker.js'));
    assert.equal(options.type, 'module');
    this.sent = [];
    workers.push(this);
  }
  postMessage(data, transfer) {
    assert.ok(!this.closed);
    this.sent.push(structuredClone(data, { transfer }));
  }
  finish() { this.onmessage({ data: this.sent.at(-1).pieces }); }
  terminate() { assert.ok(!this.closed); this.closed = true; }
};

const pool = groundCutters(), city = { sheet: 42 };
function send(slot, ground = city) {
  const buf = new Uint8Array([slot + 1]);
  const done = pool.cut(slot, ground, buf, [buf.buffer]);
  assert.equal(buf.byteLength, 0);
  return done;
}
const batch = [send(0), send(1)];
assert.equal(workers.length, 2);
await assert.rejects(pool.cut(0, city, [], []), /busy/);
workers[1].finish();
workers[0].finish();
assert.deepEqual(await Promise.all(batch), [new Uint8Array([1]), new Uint8Array([2])]);

const again = send(1);
workers[1].finish();
await again;
assert.equal(workers.length, 2);
assert.deepEqual(workers[1].sent.map(p => p.ground), [city, null]);
const changed = send(1, { sheet: 43 });
assert.equal(workers[1].sent.at(-1).ground.sheet, 43);
workers[1].onerror(new Error('interrupted'));
await assert.rejects(changed, /interrupted/);
assert.ok(workers[1].closed);
const replacement = send(1);
assert.equal(workers.length, 3);
assert.deepEqual(workers[2].sent[0].ground, city);
workers[2].finish();
await replacement;
const interrupted = send(0);
pool.close();
await assert.rejects(interrupted, /stopped/);
pool.close();
assert.ok(workers.every(w => w.closed));
await assert.rejects(pool.cut(1, city, [], []), /stopped/);
console.log('Startup workers reuse each survey, isolate failed batches and release all slots. Browser fallback yields between jobs.');
