// node Assets/Tools/check-ross.mjs [full|light|slow|phone]
// Enter from either street, cross underneath the bridge, take the stairs
// and follow the same path in reverse using real city collision shapes.
import assert from 'node:assert/strict';
import { checkTier } from './offline-scene.mjs';

location.search = '?tier=' + checkTier();
globalThis.Path2D = class extends Path2D {
  roundRect() {}
  arc() {}
};
const THREE = await import('three/webgpu');
const { createSeats } = await import('../../Web/js/seats.js');
const { PersonRig } = await import('../../Web/js/pedestrians.js');
const { buildMoreLandmarks, buildWalkIns } = await import('../../Web/js/more-landmarks.js');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { setStreetLife } = await import('../../Web/js/street-life.js');
const { TIER } = await import('../../Web/js/device-tier.js');
const { TAPPAN, MALL, FLOOR, LANDING, STAIR } = await import('../../Web/js/ross-site.js');
globalThis.__menorahWatch?.unref();

const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
await loadTerrain();
const colliders = [],
  seats = [],
  specs = [],
  group = new THREE.Group();
buildMoreLandmarks(group, colliders, seats, specs);
const sp = specs.find((s) => s.key === 'Ross');
assert(sp);
const hall = group.getObjectByName('Ross Winter Garden');
assert(hall);
const walkIns = buildWalkIns(group, [sp]);
const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), {
  walkIns,
  nearColliders: () => colliders,
  rampTop: () => -Infinity,
  isPointOnSidewalk: () => true
});
const visitor = {
  type: 'person',
  position: new THREE.Vector3(),
  cameraTargetOffset: new THREE.Vector3(),
  speed: 0,
  heading: 0,
  chaseDistance: 2,
  chaseHeight: 2,
  grounded: true
};
Object.assign(cm, { activeMode: 'person', entities: { person: visitor }, keys: { forward: 1 }, groundShadow() {}, meetOwnCar() {} });
const spot = (x, z, h = 0) => new THREE.Vector3(x, FLOOR + h, z);
const step = (x, z, h = 0) => cm.getGroundHeight(x, z, 'person', FLOOR + h);
const clear = (x, z, h = 0) => cm.canStandAt(spot(x, z, h));
setStreetLife('midday');

// The entry, tall central mass and southern wing are three records in
// the city survey. Leaving one in place can fill the atrium with brick.
const base = colliders.find((c) => c.minX === 900 && c.minZ === 734 && c.replaces);
assert.equal(new Set(base.replaces).size, 3);
const material = hall.geometry;
for (const name of ['position', 'normal', 'color', 'uv', 'finish'])
  assert(material.getAttribute(name).array.every(Number.isFinite), 'Invalid ' + name);
assert(material.index.count < 3 * 62000, 'Review hall geometry on low-end devices');
assert.equal(sp.doors.length, 4);
for (const [x, z] of [
  [875, 783],
  [866, 778],
  [908, 716],
  [897, 789],
  [884, 754]
]) {
  const ground = groundHeight(x, z);
  assert(ground <= FLOOR - 0.21 && ground >= FLOOR - 0.61, 'Tile clearance at ' + [x, z, ground]);
  assert.equal(cm.getGroundHeight(x, z, 'person', ground), FLOOR);
}
assert(groundHeight(858, 780) < FLOOR - 1.4, 'Court was filled in');
assert(clear(858, 792.6), 'No route out from under railing');
assert(walkIns.entrances()[0].arrive.x < TAPPAN.x);

const bells = [];
function tick(x, z, h = 0) {
  for (let frame = 0; frame < 16; frame++) walkIns.update(0.05, x, FLOOR + h, z, true, (key) => bells.push(key));
}
for (const { x, z, nx, nz } of [TAPPAN, MALL]) {
  tick(x, z);
  assert.deepEqual(bells.splice(0), ['Ross']);
  const shop = walkIns.roomAt(x - nx, FLOOR, z - nz).shop;
  assert(shop.near);
  const both = shop.doors.filter((d) => d.t === 1);
  assert.equal(both.length, 2);
  assert.equal(both[0].pivot.rotation.y, -both[1].pivot.rotation.y);
  const eye = new THREE.Vector3(x + 4 * nx, FLOOR + 2.52, z + 4 * nz);
  assert(walkIns.followDoor(eye, spot(x, z)));
  assert(!walkIns.followDoor(eye, spot(x + nz * 1.85, z - nx * 1.85)));
  for (let offset = -0.9; offset <= 0.9; offset += 0.05) assert(clear(x + offset * nz, z - offset * nx));
  for (const side of [-1, 1]) assert(!clear(x + nz * side * 1.67, z - nx * side * 1.67), 'Walked through glass');
}
tick(872, 791);
assert(walkIns.roomAt(872, FLOOR, 791)?.shop.near);
const busy = () => seats.filter((s) => s.busy?.() && walkIns.roomAt(s.x, s.y, s.z));
assert.equal(busy().length, sp.people.length);
assert(sp.people.length > 0);
for (const seat of busy()) assert(walkIns.peopleContact(spot(seat.x, seat.z)));
assert(!clear(874, 762.13), 'Passed through pier');
assert(!clear(896, 753.1), 'Passed through horses');
assert(!clear(885.6, 774, LANDING), 'Passed through glass rail');
assert(clear(885.6, 774), 'Guard extends to ground');

function follow(route, initial = 0) {
  let h = initial;
  for (let j = 1; j < route.length; j++) {
    const [a, b] = route[j - 1],
      [c, d] = route[j];
    const n = Math.ceil(Math.hypot(a - c, b - d) / 0.093);
    for (let k = 0; k <= n; k++) {
      const x = a + ((c - a) * k) / n,
        z = b + ((d - b) * k) / n;
      const next = step(x, z, h) - FLOOR;
      assert(Math.abs(next - h) < 0.18, 'Abrupt rise or drop at ' + [x, z, h, next]);
      h = next;
      assert(clear(x, z, h), 'Obstructed at ' + [x, z, h]);
      if (x > TAPPAN.x && z > MALL.z) assert(walkIns.roomAt(x, FLOOR + h, z), 'Lost room at ' + [x, z]);
    }
  }
  return h;
}
const pass = [
  [864.2, 756],
  [891.2, 756],
  [891.2, 739],
  [908, 739],
  [908, 713.9]
];
assert.equal(follow(pass), 0);
assert.equal(follow([...pass].reverse()), 0);
const stair = [
  [STAIR.x, 756],
  [STAIR.x, 739],
  [887, 739],
  [887, 789]
];
assert(Math.abs(follow(stair) - LANDING) < 0.001);
assert(Math.abs(follow([...stair].reverse(), LANDING)) < 0.001);

// Approach at walking and sprint speeds. Check both the foot height
// and the clearance of a standing adult once a run has started.
for (const fps of [25, 60, 120])
  for (const sprint of [false, true]) {
    function walk(x, z, h, yaw, metres, expected) {
      visitor.position.set(x, FLOOR + h, z);
      visitor.heading = yaw;
      visitor.speed = 0;
      visitor.grounded = true;
      for (let f = 0; f < fps * 22; f++) {
        cm.movePerson(visitor, 1 / fps, sprint);
        const p = visitor.position;
        if (Math.hypot(p.x - x, p.z - z) > metres) {
          assert(Math.abs(p.y - FLOOR - expected) < 0.1, 'Missed level ' + [p.y - FLOOR, expected]);
          return;
        }
      }
      assert.fail('Stopped on walk from ' + [x, z, yaw] + ' at ' + visitor.position.toArray());
    }
    walk(864.4, 756, 0, Math.PI / 2, 27, 0);
    walk(891, 756, 0, Math.PI, 16, 0);
    walk(894, 739, 0, Math.PI / 2, 13, 0);
    walk(908, 739, 0, Math.PI, 24.3, 0);
    walk(STAIR.x, 755, 0, Math.PI, 14, LANDING);
    walk(STAIR.x, 741, LANDING, 0, 14, 0);
  }
// Start with closed doors. At a sprint they must clear the shoulder view
// before we cross, including at the lowest supported simulation rate.
// Use the quiet hours so an arriving student can't open the doors.
setStreetLife('midnight');
for (const { x, z, nx, nz } of [TAPPAN, MALL]) {
  for (const fps of [25, 60, 120]) {
    const dt = 1 / fps;
    tick(878, 756);
    for (let side = -5; side <= 5; side += 8.2 * dt)
      walkIns.update(dt, x + nx * 3.25 + nz * side, FLOOR, z + nz * 3.25 - nx * side, true);
    assert(
      walkIns.roomAt(x - nx, FLOOR, z - nz).shop.doors.every((d) => d.t === 0),
      'Opened for a passerby'
    );
    for (const direction of [-1, 1]) {
      tick(878, 756);
      for (let d = 5.5; d >= -3; d -= 8.2 * dt) {
        const at = spot(x + nx * d * direction, z + nz * d * direction);
        walkIns.update(dt, at.x, at.y, at.z, true);
        const eye = spot(at.x + nx * 4 * direction, at.z + nz * 4 * direction, 2.3);
        const through = walkIns.followDoor(eye, at);
        if (Math.abs(d) < 0.42) assert(through, 'Camera hit glass at ' + [x, z, d, fps, direction]);
        if (d < -2) assert(!through, 'Camera stuck in doorway');
      }
    }
  }
}
tick(871, 767);
assert(!busy().length);

// Stand within F reach without walking through a table. Check all of
// the seats while the hall is empty, then try with students present.
const localSeats = seats.filter((s) => s.indoor && walkIns.roomAt(s.x, s.y, s.z));
assert(localSeats.length >= 48);
cm.seats = createSeats({ seats: localSeats });
visitor.rig = new PersonRig({ seed: 4.2, scale: 1 });
function trySeat(s) {
  if (s.busy?.()) {
    cm.sitDown(s);
    assert(!visitor.sitting, 'Shared a chair with a student');
    return;
  }
  for (let i = 0; i < 16; i++) {
    const a = s.yaw + (i * Math.PI) / 8;
    const x = s.x + Math.sin(a) * 1.05,
      z = s.z + Math.cos(a) * 1.05;
    if (!clear(x, z) || cm.seats.nearest(x, z, 1.5, FLOOR)?.seat !== s) continue;
    visitor.position.set(x, FLOOR, z);
    visitor.heading = a + Math.PI;
    cm.sitDown(s);
    assert(s.taken === visitor);
    cm.standUp();
    assert(!visitor.sitting && !s.taken && cm.canStandAt(visitor.position));
    return;
  }
  assert.fail('No clear approach to ' + [s.kind, s.x, s.z]);
}
localSeats.forEach(trySeat);
assert.equal(follow(pass), 0);
tick(0, 0);
assert(!walkIns.roomAt(872, FLOOR, 791).shop.near);
setStreetLife('midday');
tick(TAPPAN.x, TAPPAN.z);
localSeats.forEach(trySeat);
assert.equal(busy().length, sp.people.length);
console.log(
  'Ross',
  TIER.name,
  material.index.count / 3,
  'triangles. Both entrances, through walk, gallery, stairs, camera, seats and return visit passed.'
);
