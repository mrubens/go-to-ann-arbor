// node Assets/Tools/check-libraries.mjs [full|light|slow|phone]
import assert from 'node:assert/strict';
import { visit } from './walk-campus.mjs';
import { HATCHER as F, SHAPIRO as S, BRIDGE as U } from '../../Web/js/campus-sites.js';
const { sp, walk, colliders, room, clear, height, tick, entrances, trace, stride, checkSeats, finish } = visit(
  'Hatcher',
  44000
);

const mass = colliders.find((c) => c.replaces && c.minX === 811 && c.minZ === 339.25);
assert.equal(new Set(mass.replaces).size, 4);
assert.deepEqual(
  entrances.map((e) => e.key),
  ['Hatcher', 'Shapiro']
);
assert.equal(sp.doors.length, 12);
assert(checkSeats() >= 60);
for (const x of [826.5, 832.5, 838.5, 844.5, 850.5]) {
  tick(x, F, 338.5);
  for (let offset = -0.77; offset < 0.78; offset += 0.077) assert(clear(x + offset, F, 338.56));
  assert.equal(
    trace(
      [
        [x, 335.1],
        [x, 340.3]
      ],
      F - 0.12,
      false
    ),
    F
  );
}
const through = [
  [838.5, 339],
  [838.5, 369],
  [838.5, 417],
  [931.5, 417],
  [932.4, 423]
];
assert.equal(trace(through, F), S);
assert.equal(trace([...through].reverse(), S), F);
const exit = [
  [931.5, 417],
  [929.68, 417],
  [929.68, 413],
  [927.5, 413],
  [927.5, 406.59]
];
assert.equal(trace(exit, S), S);
assert.equal(trace([...exit].reverse(), S), S);
for (const x of [834.09, 842.91]) {
  const reading = [
    [838.5, 369],
    [x, 369],
    [x, 352],
    [838.5, 352],
    [838.5, 341]
  ];
  assert.equal(trace(reading, U), U);
  assert.equal(trace([...reading].reverse(), U), U);
}
stride(838.5, F, 340, 838.5, U, 370);
stride(838.5, U, 370, 838.5, F, 340);
stride(881, U, 417, 931, S, 417);
stride(931, S, 417, 881, U, 417);
const base = height(892, 40, 417);
assert(base < U - 6);
assert(clear(892, base, 415) && clear(892, base, 419));
assert(!room(892, base, 417));
assert.equal(walk.top(892, 417, base), -Infinity);
assert.equal(walk.top(892, 417, U), U);
assert(
  trace(
    [
      [892, 407],
      [892, 427]
    ],
    base,
    false
  ) <
    U - 6
);
assert(!clear(892, U, 415) && !clear(892, U, 419));
assert(!clear(892, U - 1.6, 417));
assert(walk.shelters().some((r) => r.x0 < 892 && r.x1 > 892 && r.z0 < 417 && r.z1 > 417 && r.y0 < base && r.y1 > U + 2));
finish();
