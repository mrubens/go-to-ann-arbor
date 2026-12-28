// node Assets/Tools/check-museum.mjs [full|light|slow|phone]
import assert from 'node:assert/strict';
import { visit } from './walk-campus.mjs';

const { sp, cm, walk, entrances, clear, height, tick, trace, stride, checkSeats, finish, colliders } = visit('Museum', 46000);
const F = entrances[0].door.y,
  H = F + 6.12;
assert.equal(sp.doors.length, 6);
assert.equal(sp.people.length, 9);
assert.equal(checkSeats(), 19);
assert.deepEqual(
  entrances.map((e) => e.key),
  ['Museum', 'MuseumNorth', 'MuseumWest']
);
assert(
  colliders.some(
    (c) => Array.isArray(c.replaces) && c.replaces.some((b) => b.minX === 1080.5) && c.replaces.some((b) => b.minX === 1198.5)
  )
);
assert(walk.shelters().some((s) => s.x0 < 1147 && s.x1 > 1147 && s.z0 < 86 && s.z1 > 86 && s.y1 > 65));
for (const {
  door: { x, z, nz }
} of entrances) {
  tick(x, F, z);
  const lane = [
    [x, z + 4 * nz],
    [x, z - 2 * nz]
  ];
  const outside = height(x, F, lane[0][1]);
  assert.equal(trace(lane, outside, false), F);
  assert.equal(trace(lane.reverse(), F, false), outside);
}
// North exit under the span, around both sides of the display
// and out through the cafe. Check all the way back as well.
const loop = [
  [1152.41, 65.3],
  [1152.41, 78.53],
  [1152.876, 81.46],
  [1152.876, 89.615],
  [1152.642, 94],
  [1147.5, 94],
  [1147.5, 101.4],
  [1147.5, 94],
  [1140, 94],
  [1140, 79.168],
  [1140, 89.455],
  [1101.25, 89.455],
  [1101.25, 74],
  [1101.25, 94.92]
];
assert.equal(trace(loop, F), F);
assert.equal(trace(loop.reverse(), F), F);
for (const [x, z] of [
  [1110.71, 93.221],
  [1119, 89.45],
  [1127.64, 92.43],
  [1101.61, 79],
  [1149.84, 75.43]
])
  assert.equal(height(x, F, z), F);

const overlook = [
  [1155.9, 94],
  [1155.9, 74.48],
  [1139.78, 74.48],
  [1139.78, 95.68]
];
assert.equal(trace(overlook, F), H);
assert.equal(trace(overlook.reverse(), H), F);
// Run towards the railing at each end, where the next projected
// footfall can lie over the distant surface at the bottom.
stride(1139.7, H, 74.36, 1139.7, H, 95.73);
stride(1139.7, H, 95.73, 1139.7, H, 73.21);
for (const x of [1155.04, 1156.76]) {
  stride(x, F, 94, x, H, 73.83);
  stride(x, H, 73.83, x, F, 94);
}
assert(clear(1147.6, F, 74.3) && clear(1147.6, H, 74.3));
for (const [x, z, y = F] of [
  [1145.7, 85],
  [1149.1, 87],
  [1143.81, 104.5],
  [1151.19, 104.5],
  [1147.36, 76.93, H],
  [1141.417, 87, H],
  [1138, 78],
  [1159.02, 99],
  [1119, 87],
  [1123.85, 93.221],
  [1108, 69.05],
  [1109.88, 78.53]
]) {
  assert(!clear(x, y, z), 'Missing glass, wall, rail, exhibit or furniture ' + [x, y, z]);
}
// Look up at the suspended skeletons from the gallery floor and
// across the rail from the bridge. At full zoom the ceiling limit
// used to make the lens turn back down part way through a drag.
window.addEventListener = document.addEventListener = () => {};
const THREE = await import('three/webgpu');
const { CameraSystem } = await import('../../Web/js/cameras.js');
const p = cm.entities.person;
const cam = new THREE.PerspectiveCamera(56, 16 / 9);
const cs = new CameraSystem({ style: {}, addEventListener() {} }, cm, cam);
const direction = new THREE.Vector3();
let time = 0;
for (const hz of [25, 60, 120]) {
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) cs.update(1 / hz, (time += 1 / hz));
    return cam.getWorldDirection(direction).y;
  };
  for (const zoom of [0.45, 1, 2.4]) {
    for (const [y, z, heading] of [
      [F, 96, Math.PI],
      [H, 74.5, 0]
    ]) {
      p.position.set(1147.5, y, z);
      p.heading = heading;
      p.speed = 0;
      tick(...p.position.toArray());
      cs.resetForTeleport();
      cs.zoomMultiplier = zoom;
      cs.isDragging = true;
      let last = step(2 * hz);
      assert(last < 0 && last > -0.07, 'Missing the top of the exhibit');
      for (let i = 1; i <= hz; i++) {
        cs.orbitPitchOffset = 0.09 - (1.22 * i) / hz;
        const next = step();
        assert(next >= last - 0.0001, 'Looking up reversed at ' + [zoom, i, hz]);
        assert(cam.position.y > y + 1.25, 'Rail between visitor and lens');
        last = next;
      }
      assert(last > 0.81, 'Cannot tilt to see the whales');
      cs.isDragging = false;
      p.speed = 2;
      assert(step(2 * hz) < 0, 'Stuck facing the ceiling after moving');
    }
  }
  p.position.set(1122.5, F, 89.6);
  p.heading = Math.PI / 2;
  p.speed = 0;
  cs.zoomMultiplier = 1;
  assert(step(2 * hz) < -0.14, 'Lost the closer framing in the café');
}
// The same material crosses the glass doors in both directions.
const { cityUniforms } = await import('../../Web/js/tsl-materials.js');
const before = cityUniforms.uInteriorGlow.value;
cm.scene = new THREE.Group();
const player = cm.createPersonEntity();
cm.entities.person = player;
const lightAt = (z, frames) => {
  player.position.set(1147.5, F, z);
  for (let i = 0; i < frames; i++) cm.poseCharacters(1 / 30);
  return player.crowd.roomLight.value;
};
cityUniforms.uInteriorGlow.value = 1.55;
assert.equal(lightAt(106, 1), 0);
const first = lightAt(97, 1);
const lit = lightAt(97, 30);
assert(first > 0 && first < lit && lit > 0.5);
cityUniforms.uInteriorGlow.value = 0.24;
assert(lightAt(97, 30) < lit / 2);
assert(lightAt(106, 30) < 0.001);
// A dog on its lead is lit too, by where it stands, and so is its handler.
const { dogRig, ROOM_LIGHT, DOG_ROWS } = await import('../../Web/js/dog-stride.js');
assert(ROOM_LIGHT < DOG_ROWS * 4);
const mode = cm.activeMode, pet = cm.dog;
const dog = cm.dog = { rig: dogRig(1), active: true, riding: false, position: new THREE.Vector3(1147.5, F, 97) };
cityUniforms.uInteriorGlow.value = 1.55;
for (const m of ['dog', 'person']) {
  cm.activeMode = m;
  dog.position.z = 97;
  assert(lightAt(106, 45) < 0.001 && dog.rig.pose[ROOM_LIGHT] > 0.5, 'Dog indoors, handler still outside');
  dog.position.z = 106;
  assert(lightAt(97, 45) > 0.5 && dog.rig.pose[ROOM_LIGHT] < 0.001, 'Handler indoors, dog still outside');
}
cm.activeMode = mode;
cm.dog = pet;
cityUniforms.uInteriorGlow.value = before;
cm.entities.person = p;
finish();
