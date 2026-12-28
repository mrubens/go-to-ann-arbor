// node Assets/Tools/check-hill.mjs [full|light|slow|phone]
import assert from 'node:assert/strict';
import { visit } from './walk-campus.mjs';
import { CENTRE as C, FRONT, FLOOR as F, BAYS, SIDES, MEZZ, BALCONY, STAGE } from '../../Web/js/hill-site.js';

const { PersonRig, PERSON_BONES: B } = await import('../../Web/js/pedestrians.js');
const { Quaternion } = await import('three/webgpu');
const {
  sp,
  group,
  walk,
  point,
  cm,
  seats: allSeats,
  room,
  clear,
  tick,
  trace,
  stride,
  finish
} = visit('Hill', 78000, { deferred: true });
const route = (steps, y = 0, indoor = true) =>
  trace(
    steps.map(([x, z]) => [C + x, z]),
    F + y,
    indoor
  );
const check = (path, lo, hi, indoor = true) => {
  assert(Math.abs(route(path, lo, indoor) - F - hi) < 0.05);
  assert(Math.abs(route(path.slice().reverse(), hi, indoor) - F - lo) < 0.05);
};
assert.equal(sp.doors.length, 10);
for (const x of BAYS) {
  tick(C + x, F, FRONT);
  const door = walk.roomAt(C, F, 75).shop.doors.filter((d) => Math.abs(d.x - C - x) < 0.02);
  assert.equal(door.length, 2);
  assert(door.every((d) => d.t === 1));
  check(
    [
      [x, 81.88],
      [x, 76],
      [x, 73]
    ],
    0,
    0,
    false
  );
  for (const s of SIDES) assert(!clear(C + x + s * 1.45, F, FRONT));
}
for (const s of SIDES) {
  const aisle = s * 5.42,
    returns = s * 12.6,
    stairs = s * 15.58;
  // Keep the view on the landing as the player's feet cross the height of the adjacent lobby ceiling.
  for (const y of [5.21, 5.25]) {
    const at = point(C + stairs, F + y, 69.56);
    const eye = at.clone().add(point(s * 0.35, 2, 2.88));
    const look = at.clone().add(point(0, 1.45, -2));
    assert(walk.keepIndoors(eye, look, at));
    assert(look.y > at.y + 1.4, 'Stair camera aims into the floor');
    assert(eye.y > at.y + 1.95, 'Stair camera dropped below the landing');
  }
  check(
    [
      [0, 75],
      [aisle, 75],
      [aisle, 42.67],
      [s * 9.35, 42.67],
      [s * 9.35, 38.6],
      [0, 38.6],
      [0, 36]
    ],
    0,
    STAGE
  );
  check(
    [
      [s * 12.44, 76],
      [s * 12.44, 63],
      [returns, 51.48],
      [s * 8.5, 51.94],
      [aisle, 52.16]
    ],
    0,
    0
  );
  check(
    [
      [0, 75],
      [0, 68],
      [aisle, 67],
      [aisle, 53]
    ],
    0,
    0
  );
  check(
    [
      [0, 80],
      [stairs, 80],
      [stairs, 66.7],
      [aisle, 66.7],
      [aisle, 56.93],
      [0, 57.09]
    ],
    0,
    MEZZ - 1.2
  );
  check(
    [
      [stairs, 66.7],
      [returns, 66.7],
      [returns, 79.7],
      [0, 79.7],
      [0, 71],
      [aisle, 71],
      [aisle, 61.92],
      [0, 61.91]
    ],
    MEZZ,
    BALCONY - 2.52
  );
  for (const [x, a, b, y, Y] of [
    [stairs, 80, 67, 0, MEZZ],
    [returns, 67, 79.81, MEZZ, BALCONY],
    [s * 9.35, 42.83, 38.82, 0, STAGE]
  ]) {
    stride(C + x, F + y, a, C + x, F + Y, b);
    stride(C + x, F + Y, b, C + x, F + y, a);
  }
}
assert(room(C, F + STAGE, 37));
check(
  [
    [0, 80],
    [0, 42.06]
  ],
  0,
  0
);
assert(!clear(C + 2.5, F, 44.91));
assert(!clear(C, F + STAGE, 32.51));
assert(!clear(C - 3.7, F + STAGE, 36.1));
const hall = group.getObjectByName(sp.name),
  seats = group.getObjectByName('Hill Auditorium seats');
assert(seats?.isInstancedMesh && seats.count > 1350);
assert(seats.instanceMatrix.array.every(Number.isFinite));
assert.equal(hall.material, seats.material);

// Walk-ups have the same action as a save near the bench, but the
// people in the first row cannot operate it through the stage.
const { keyboardAt } = await import('../../Web/js/instruments.js');
const { keys } = await import('../../Web/js/piano-keys.js');
const atPiano = point(C - 6.18, F + STAGE, 36.32);
const piano = keyboardAt(atPiano, walk);
assert.equal(piano, sp.instrument);
assert.equal(piano.name, 'piano');
const { CityAcoustics } = await import('../../Web/js/audio-acoustics.js');
const ear = new CityAcoustics({ walkIns: walk, nearColliders: () => [] });
ear.update(point(C, F + 1.6, 75), 1);
const lobby = ear.room;
assert.equal(ear.space, 'shop');
ear.update(point(atPiano.x, atPiano.y + 1.2, atPiano.z), 1.2);
assert.equal(ear.space, 'shop');
assert(ear.room.wet > lobby.wet && ear.room.street < lobby.street && ear.room.trafficHz < lobby.trafficHz);
ear.update(point(C, F + 1.6, 75), 1.4);
assert.equal(ear.room, lobby);
assert.equal(piano.seat.baseY, F + STAGE);
assert(allSeats.includes(piano.seat));
assert(!keyboardAt(atPiano, null));
assert(!keyboardAt(point(C - 6.18, F, 36.32), walk));
assert(!keyboardAt(point(C - 6.18, F + STAGE, 39), walk));

// Strike every key: only its vertices move or change colour. No
// cumulative drift, even on a tap entirely between animation frames.
const { position, color } = hall.geometry.attributes;
const rest = position.array.slice(), finishAtRest = color.array.slice();
position.clearUpdateRanges();
color.clearUpdateRanges();
for (const k of keys) piano.down(k);
piano.step(.04);
assert.equal(position.updateRanges.length, 88);
assert.deepEqual(position.updateRanges, color.updateRanges);
let last = 0;
for (const { start, count } of position.updateRanges) {
  assert(start >= last);
  let drop = 0;
  for (let i = start + 1; i < start + count; i += 3) drop = Math.max(drop, rest[i] - position.array[i]);
  assert(drop > .007 && drop < .011);
  last = start + count;
}
const version = position.version;
piano.step(.05);
assert.equal(position.version, version);
for (const k of keys) piano.up(k);
piano.step(.1);
assert.deepEqual(position.array, rest);
assert.deepEqual(color.array, finishAtRest);
piano.down(keys[39]);
piano.up(keys[39]);
piano.step(.04);
assert.equal(position.version, version + 2);
piano.reset();
assert.deepEqual(position.array, rest);
assert.deepEqual(color.array, finishAtRest);

// A small avatar's feet can dangle. Forcing the soles to the floor
// used to cut both thighs through the bench, especially in the lobby.
const p = cm.entities.person,
  rotation = new Quaternion(),
  joint = point();
const local = allSeats.filter((s) => s.indoor && room(s.x, s.y, s.z));
assert(local.length > 300);
for (const scale of [0.76, 1, 1.08]) {
  p.rig = new PersonRig({ seed: 9.21, scale });
  const boneY = (b) => p.rig.boneTransform(b, joint, rotation).y;
  for (const seat of local) {
    const hipY = seat.y - seat.baseY;
    p.position.set(seat.x, seat.baseY, seat.z);
    p.heading = seat.yaw;
    p.rig.perch(cm._sitRoot(p), cm._sitPose({ seat, hipY }));
    for (const bone of [B.THIGH_L, B.THIGH_R, B.SHIN_L, B.SHIN_R]) {
      assert(boneY(bone) > seat.y + 0.02 * scale, 'Leg cuts through ' + [seat.x, seat.z, scale, bone]);
    }
    for (const sole of p.rig.seatedFeet) {
      const gap = sole.py - seat.baseY;
      assert(gap >= -0.005 && gap <= (scale >= 1 ? 0.01 : 0.12), 'Foot height ' + [seat.x, seat.z, scale, gap]);
    }
  }
}
const dropped = [];
for (const resource of [hall.geometry, seats.geometry, hall.material, hall.material.map, seats])
  resource.addEventListener('dispose', () => dropped.push(resource));
tick(0, 0, 0);
assert.equal(new Set(dropped).size, 5);
assert(!keyboardAt(atPiano, walk));
assert(!sp.instrument);
assert(!group.getObjectByName(sp.name));
// Cross North University by car, then approach the lobby on foot.
walk.update(0.05, C, F, 91, false);
assert(!group.getObjectByName(sp.name));
walk.update(0.05, C, F, sp.arrive.z, true);
assert(!group.getObjectByName(sp.name), 'All batches built on first approach frame');
tick(0, 0, 0);
// Start an asynchronous shader compile, leave, then come back before
// the first job finishes. Only the second interior can become visible.
const pending = [];
function prepare(g) {
  return new Promise((resolve) => pending.push({ g, resolve }));
}
const approach = () => {
  for (let i = 0; i < 20; i++) walk.update(0.05, C, F, sp.arrive.z, true, null, null, prepare);
  assert(!group.getObjectByName(sp.name));
};
approach();
assert.equal(pending.length, 1);
assert(!keyboardAt(atPiano, walk));
let released = false;
pending[0].g.getObjectByName(sp.name).geometry.addEventListener('dispose', () => {
  released = true;
});
tick(0, 0, 0);
approach();
assert.equal(pending.length, 2);
pending[1].resolve();
await Promise.resolve();
assert(group.getObjectByName(sp.name)?.parent === pending[1].g);
pending[0].resolve();
await Promise.resolve();
assert(released);
assert(keyboardAt(atPiano, walk));
assert(group.getObjectByName(sp.name)?.parent === pending[1].g);
tick(0, 0, 0);
walk.update(0.05, C, F + STAGE, 36, true, null, null, prepare);
assert.equal(pending.length, 2);
assert(group.getObjectByName(sp.name));
tick(C, F + STAGE, 36);
assert(group.getObjectByName(sp.name) && group.getObjectByName(sp.name) !== hall);
assert(keyboardAt(atPiano, walk) && keyboardAt(atPiano, walk) !== piano);
finish();
