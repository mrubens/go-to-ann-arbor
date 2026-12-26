// node Assets/Tools/check-street-flow.mjs
import assert from 'node:assert/strict';
import { LOCAL_RANGE, streetFlow, streetRate } from '../../Web/js/street-flow.js';

const quiet = { dx: 1, dz: 0, len: 200, volume: 2 };
const busy = { ...quiet, volume: 8 };
const flow = streetFlow();
assert.equal(streetRate({}, 0.37), 0.37);
assert.equal(streetRate({ volume: 0 }, 0.37), 0.37);
for (let i = 1; i <= 11; i++) {
  assert(streetRate({ volume: i }, 0) > streetRate({ volume: i - 1 }, 0));
}
flow.add({ ...busy, closed: true }, 100, 0);
flow.add({ ...busy, len: 12 }, 2, 0);
flow.add({ ...busy, freeway: true }, 100, 0);
flow.add(busy, 100, LOCAL_RANGE + 1);
flow.add(busy, -LOCAL_RANGE, 0);
assert.equal(flow.slots(60), 0);
assert.equal(flow.pick(0.5), undefined);

function share(edge) {
  let count = 0;
  for (let i = 0; i < 1000; i++) if (flow.pick((i + 0.5) / 1000) === edge) count++;
  return count / 1000;
}
flow.add(quiet, 100, 5);
const sideStreet = flow.slots(60);
flow.add(busy, 100, 5);
assert(share(busy) > 0.8 && share(quiet) > 0.08, 'favour higher volume and keep local traffic');
assert(sideStreet > 0 && sideStreet < flow.slots(60));
assert(flow.slots(11) >= 3 && flow.slots(11) <= 5, 'leave the rest of a small fleet on the network');
assert(flow.slots(60) <= 14);
assert(flow.slots(4) <= 2);

flow.reset();
assert.equal(flow.slots(60), 0);
const other = { ...busy, dx: -1 };
flow.add(busy, 190, 0);
flow.add(other, -10, 0);
assert(share(busy) > 0.7 && share(other) > 0, 'prefer the inbound side without emptying the other lane');

flow.reset();
flow.add(busy, 100, 5);
flow.add(other, -100, 72);
assert(share(busy) > 0.88 && share(other) > 0, 'parallel streets still get some traffic');
console.log('Street traffic weights, inbound bias, closures and device limits OK.');
