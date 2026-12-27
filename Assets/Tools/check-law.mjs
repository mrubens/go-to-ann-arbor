// node Assets/Tools/check-law.mjs [full|phone|xbox]
import assert from 'node:assert/strict';
import { visit } from './walk-campus.mjs';

const { sp, walk, entrances, clear, height, room, tick, trace, stride, checkSeats, finish, colliders } = visit('Law', 34000);
const F = entrances[0].door.y;
assert.equal(sp.doors.length, 4);
assert.equal(sp.people.length, 12);
assert.equal(checkSeats(), 80);
assert(colliders.some((c) => Array.isArray(c.replaces) && c.replaces.some((b) => b.minZ === 536.5)));
assert(walk.shelters().some((s) => s.x0 < 740 && s.x1 > 740 && s.z0 < 546 && s.z1 > 546 && s.y1 > 42));
const north = height(740, 39, 533);
for (const x of [738.6, 740, 741.4]) {
  const south = trace(
    [
      [x, 533],
      [x, 561]
    ],
    north,
    false
  );
  stride(x, north, 533, x, south, 561);
  stride(x, south, 561, x, north, 533);
  assert(!room(x, 39.3, 546));
}
const aisle = [
  [742, 644],
  [705, 644],
  [779, 644],
  [742, 644]
];
for (const i of [0, 2]) {
  const { x, z } = sp.doors[i].opening;
  tick(x, F, z);
  const inner = [[x, 629.84], [x, 635.3], ...aisle, [x, 639.14], [x, 629.84]];
  const path = [[740, 533], [740, 556], [741, 591], [x, 620], inner[0]];
  assert.equal(trace(path, north, false), F);
  assert.equal(trace(inner, F), F);
  assert.equal(trace(path.reverse(), F, false), north);
  const foot = height(x, 39.4, 622);
  for (const a of [x - 0.49, x, x + 0.49]) {
    stride(a, foot, 622, a, F, 642);
    stride(a, F, 642, a, foot, 622);
  }
  assert(entrances[0].door.halfWidth > 1);
}
assert(clear(740, F, 650.5)); // step up to the books
for (const [x, z] of [
  [742, 629.3],
  [739, 630],
  [745.6, 632],
  [730, 636],
  [778, 652],
  [755, 660],
  [745, 545],
  [736, 545],
  [729.6, 639.8]
]) {
  assert(!clear(x, F, z), 'Missing wall or table ' + [x, z]);
}
finish();
