// node Assets/Tools/check-law.mjs [full|light|slow|phone]
import assert from 'node:assert/strict';
import { visit } from './walk-campus.mjs';

const { sp, cm, point, walk, entrances, clear, height, room, tick, trace, stride, checkSeats, finish, colliders } = visit('Law', 34000);
const { LANDMARKS } = await import('../../Web/js/city-config.js');
const { groundHeight } = await import('../../Web/js/terrain.js');
const { lawnExclusions, plantPatch, yardBounds } = await import('../../Web/js/lawn-patches.js');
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
// Searches use the marker centre. A tap may hit any part of the
// room. Keep both on the same arrival, without snagging paths below.
for (const key of ['Law', 'Museum', 'Angell', 'Hatcher', 'Shapiro', 'Union', 'Ross']) {
  const pin = LANDMARKS.find(l => l.id === key.toLowerCase());
  assert.equal(walk.entranceAt(pin.x, pin.z)?.key, key);
}
for (const [x, z] of [[720.5, 644], [756, 645], [740.65, 632], [740.65, 628], [740.65, 626]]) {
  assert.deepEqual(walk.entranceAt(x, z).arrive, { x: 740.65, z: 616.7 });
}
assert.equal(walk.entranceAt(740.65, 616.7), undefined);
assert.equal(walk.entranceAt(891.5, 417), undefined);
assert.equal(walk.entranceAt(740, 546), undefined);

// The eastern rise used to bring both the lawn mesh and its blades
// above the floor. Keep the lawn on the other side of the walls.
const { ring, bounds: b } = sp.rooms.find(r => r.bounds.x0 < 710);
assert(walk.footprints.includes(ring));
for (let z = b.z0; z < b.z1; z += .25) for (let x = b.x0; x < b.x1; x += .25)
  assert(groundHeight(x, z) + .35 < F, 'Terrain intrusion at ' + [x, z]);
const exclude = lawnExclusions({ parking: [], trails: [], parkSurfaces: walk.footprints });
const yard = { lawns: [yardBounds([[750, 640, 760, 640, 760, 660, 750, 660]])], paved: [] };
const roots = new Float32Array(37 * 37 * 4);
assert.equal(plantPatch(roots, 37, 750, 640, yard, exclude(750, 640), groundHeight), 0);
assert(plantPatch(roots, 37, 750, 650, yard, exclude(750, 650), groundHeight) > 100);

// Recover a visitor saved below the west end without moving them
// down the aisle or moving an upper-level visitor to a lower floor.
const visitor = cm.entities.person;
visitor.mesh = { position: point(), rotation: {} };
visitor.crowd = { begin() {}, add() {}, end() {} };
cm._pressedCodes = new Set();
for (const [x, z, y] of [[720.5, 644, 39.68], [740.65, 632, 39.34], [740.65, 628, null], [756, 645, null]]) {
  assert.deepEqual(cm.teleportActiveTo(x, z, Math.PI, y), { x, z });
  assert.equal(visitor.position.y, F);
}
// Keep the door open for a second body, and the camera continuous
// when the dog comes within a metre of the door's elevation.
const { door } = entrances[0];
tick(door.x, F, door.z);
for (let i = 0; i < 20; i++)
  walk.update(.05, door.x, F, door.z + 3, true, null, point(door.x, F, door.z));
assert.equal(door.t, 1);
tick(door.x, F, door.z + 3);
assert.equal(door.t, 0);
for (const direction of [1, -1]) {
  const arm = z => {
    const at = point(door.x, height(door.x, F, z), z);
    const lens = point(at.x, at.y + 1.2, z - direction * 4.7);
    walk.followDoor(lens, at);
    return Math.abs(z - lens.z);
  };
  assert(Math.abs(arm(624.93) - arm(625.04)) < .3, 'View jumped at the first step');
}
const eye = point(754.25, F + 1.26, 640.63);
assert(walk.keepIndoors(eye, point(756, F + .5, 645), point(756, F, 645)));
assert(eye.x > 754.5 || eye.z > 641.85, 'Low chase camera inside brass lamp');
finish();
