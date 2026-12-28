// node Assets/Tools/check-union.mjs [full|light|slow|phone]
import assert from 'node:assert/strict';
import { visit } from './walk-campus.mjs';
import { LEVEL as F, PLAZA as P, EAST, NORTH } from '../../Web/js/union-site.js';
const { sp, walk, clear, height, room, tick, stride, trace, finish, checkSeats, entrances, colliders } = visit(
  'Union',
  17000
);
const { x } = NORTH,
  { z } = EAST;
assert.equal(sp.doors.length, 4);
assert.equal(entrances.length, 2);
const passage = [
  [601.9, z],
  [580.03, z],
  [567, 493],
  [x, 488.8],
  [x, 480],
  [x, 470.4],
  [x, 461],
  [x, 455.03]
];
const front = [[611.73, z], [606.63, z], [604, z], passage[0]];
const back = [passage.at(-1), [x, 451]];
const low = height(x, P, 451),
  street = height(611.73, F, z);
tick(EAST.x, F, z);
assert.equal(trace(front, street, false), F);
assert.equal(trace(passage, F), P);
assert.equal(trace(back, P, false), low);
tick(x, P, NORTH.z);
assert.equal(trace(back.reverse(), low, false), P);
assert.equal(trace([...passage].reverse(), P), F);
assert.equal(trace(front.reverse(), F, false), street);
for (const i of [-0.83, 0, 0.83]) {
  stride(610, street, z + i, 598, F, z + i);
  stride(600, F, z + i, 611.73, street, z + i);
  stride(x + i, low, 451, x + i, F, 469);
  stride(x + i, F, 469, x + i, low, 451);
}
for (const [a, b] of [
  [600, 486],
  [600, 499],
  [574, 460],
  [562, 460],
  [576, 479],
  [568, 506],
  [553.5, 490]
]) {
  assert(!clear(a, F, b), 'Lost wall at ' + [a, b]);
}
assert(clear(567, F, 493));
assert(!room(606, F, z));
assert.equal(walk.stairAt(568, 464, height(568, F, 464))?.flight, true);
assert.equal(sp.people.length, 12);
assert.equal(checkSeats(), 46);
assert(colliders.some((k) => k.reshapes?.to.minZ > 537));
finish();
