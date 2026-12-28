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
// Cold start. Three layers queue at once on the same pair. Check that
// a failed lane can restart without dropping a layer or resending the
// other lane's survey. Shutting down must also stop work still queued.
const start = groundCutters();
const queue = (slot, v) => {
  const p = new Uint8Array([v]);
  return start.enqueue(slot, city, p, [p.buffer]);
};
const before = workers.length;
const pending = [queue(0, 1), queue(1, 2), queue(0, 3), queue(1, 4), queue(0, 5)];
await Promise.resolve();
assert.equal(workers.length, before + 2);
const [left, right] = workers.slice(before);
assert.deepEqual(left.sent.map(s => s.pieces[0]), [1]);
right.finish();
left.onerror(new Error('lost first worker'));
await assert.rejects(pending[0], /lost first/);
assert.deepEqual(await pending[1], new Uint8Array([2]));
assert.ok(left.closed);
assert.equal(workers.length, before + 3);
const fresh = workers.at(-1);
assert.deepEqual(fresh.sent.map(s => s.ground), [city]);
assert.deepEqual(right.sent.map(s => s.ground), [city, null]);
right.finish();
fresh.finish();
assert.deepEqual(await Promise.all(pending.slice(2, 4)), [new Uint8Array([3]), new Uint8Array([4])]);
assert.deepEqual(fresh.sent.map(s => s.ground), [city, null]);
const last = queue(0, 6);
start.close();
await Promise.all([pending[4], last].map(p => assert.rejects(p, /stopped/)));
assert.equal(workers.length, before + 3);
assert.ok(workers.every(w => w.closed));
console.log('Startup workers reuse each survey, isolate failed batches and release all slots. Browser fallback yields between jobs.');
