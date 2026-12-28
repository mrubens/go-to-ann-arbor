// node Assets/Tools/check-angell.mjs [full|light|slow|phone]
import assert from 'node:assert/strict';
import { visit } from './walk-campus.mjs';
import { DECK as R, LOBBY as F, LIFT, DOME, TELESCOPES, angellAction, openHouse } from '../../Web/js/angell-site.js';
const { onThisDay } = await import('../../Web/js/ann-arbor-events.js');
const { sp, cm, walk, point, clear, room, trace, tick, stride, height, checkSeats, finish } = visit('Angell', 33000);
assert.equal(sp.doors.length, 8);
for (const z of [310, 320, 330]) {
  tick(680.4, F, z);
  const up = [
    [665, z],
    [677, z],
    [681, z],
    [687, z]
  ];
  assert.equal(trace(up, height(665, 40, z), false), F);
  assert(Math.abs(trace([...up].reverse(), F, false) - 40) < 0.3);
}
const grade = height(666, 40, 320);
stride(666, grade, 320, 686, F, 320);
stride(686, F, 320, 666, grade, 320);
assert.equal(
  trace(
    [
      [681, 320],
      [696.39, 320]
    ],
    F
  ),
  F
);
const actions = (x, y, z) => angellAction({ x, y, z })?.label;
for (const [h, name] of [
  [F, 'observatory'],
  [R, 'lobby']
]) {
  assert(actions(696.19, h, 320).endsWith(name));
  assert(!actions(690, h, 320));
  assert(clear(695.45, h, LIFT.z));
  assert(room(695.45, h, LIFT.z));
  assert(!clear(697.4, h, 320));
}
const exit = [
  [695.41, 320],
  [695.41, 327.1],
  [695.41, 330]
];
assert.equal(trace(exit, R, false), R);
assert.equal(trace([...exit].reverse(), R, false), R);
assert(!room(695.41, R, 329));
assert(!actions(696.19, 55, 320));
for (const { x, z } of TELESCOPES) {
  assert(!clear(x, R, z));
  assert.equal(actions(x, R, z + 0.91), 'Look through telescope');
  assert.equal(angellAction({ x, y: R, z: z + 0.91 }).tube.x, x);
  assert(!actions(x, F, z));
}
assert.equal(
  trace(
    [
      [695.4, 330],
      [696.72, 332],
      [696.72, 334.41],
      [699, 331],
      [699, 302],
      [682.1, 302],
      [682.1, 303.86],
      [680.92, 303.86],
      [680.92, 308],
      [681, 338],
      [698, 338]
    ],
    R,
    false
  ),
  R
);
assert(!clear(DOME.x, R, DOME.z));
assert(!clear(680.1, R, 316));
assert(!clear(699.93, R, 316));
assert(clear(688.25, F, 320));
assert.equal(walk.top(688.25, 320, F), F);
assert.equal(walk.top(688.25, 320, R), R);
assert.equal(checkSeats(), 12);

// Exercise a real return from the fifth floor. A stale roof contact at
// the same x,z used to leave both feet on the roof until the next step.
const visitor = cm.entities.person;
visitor.mesh = { position: point(), rotation: {} };
visitor.crowd = { begin() {}, add() {}, end() {} };
cm._pressedCodes = new Set();
const ride = (from, to) => {
  const { x, z, heading, floor } = angellAction({ x: 696, y: from, z: 320 });
  assert.equal(floor, to);
  const landing = cm.teleportActiveTo(x, z, heading, floor);
  assert.deepEqual(landing, { x, z });
  assert.equal(visitor.position.y, to);
  const hips = visitor.rig.pelvisY - to;
  assert(hips > 0.35 && hips < 1.41, 'Elevator lost player ' + hips);
};
ride(F, R);
assert.equal(cm.personRoof(695.38, 320, R), R);
ride(R, F);

const { setCalendarTime } = await import('../../Web/js/game-clock.js');
const { setStreetLife } = await import('../../Web/js/street-life.js');
for (const [ms, count] of [
  ['2026-11-21T01:30Z', 6],
  ['2026-11-21T03:00Z', 0]
]) {
  setCalendarTime(Date.parse(ms));
  setStreetLife('now');
  tick(695, R, 333);
  const onDeck = sp.people.filter((p) => p.y === R && p.here);
  assert.equal(onDeck.length, count);
  for (const p of onDeck) assert(walk.peopleContact(point(p.x, p.y, p.z)));
}
setCalendarTime(null);
assert(!onThisDay('2026-11-21').some((e) => e.to === 'angell'));
for (const date of ['2026-09-11', '2026-09-25', '2026-10-23', '2026-11-20', '2026-12-04', '2027-02-26', '2027-04-16']) {
  const evt = onThisDay(date).find((e) => e.to === 'angell');
  const [year, month, day] = date.split('-').map(Number),
    hour = Number(evt.time.slice(0, 2));
  assert(openHouse({ year, month, day, hour }));
  assert(!openHouse({ year, month, day, hour: hour + 2 }));
  assert(!openHouse({ year: year + 1, month, day, hour }));
}
finish();
