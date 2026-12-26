// node Assets/Tools/check-parked-doors.mjs
import './offline-scene.mjs';
import assert from 'node:assert/strict';
const THREE = await import('three/webgpu');
const { buildParkedCars } = await import('../../Web/js/parked-cars.js');
const { PersonRig } = await import('../../Web/js/pedestrians.js');
const { createParkedDoors, parkedSeat, curbDoorAngle } = await import('../../Web/js/parked-door.js');
const { TELEPORT_LOCATIONS: places } = await import('../../Web/js/city-config.js');
globalThis.__menorahWatch?.unref();

const parked = buildParkedCars(new THREE.Group());
const group = new THREE.Group(),
  atDoor = createParkedDoors(group, parked);
const here = new THREE.Vector3();
const camera = { position: here };
const cars = [],
  matrix = new THREE.Matrix4();
function inspect(id) {
  const { x, z } = places[id];
  here.set(x, 2, z);
  parked.update(camera);
  parked.stallsNear(x, z, 50, cars);
  return cars.map((s) => s.occ).filter((c) => c?.slot && parkedSeat(c.kind));
}
function visible(c) {
  c.slot.getMatrixAt(c.n, matrix);
  return Math.abs(matrix.elements[13] - c.mat.elements[13]) < 0.01;
}
function prepare(c, angle = 1.1) {
  const { door } = parkedSeat(c.kind);
  const feet = new THREE.Vector3(c.halfW + 0.59, 0, door.back - 0.148).applyMatrix4(c.mat);
  const p = { rig: new PersonRig({ seed: 11.1 }) };
  const handle = atDoor(c, angle, feet);
  return { p, feet, handle };
}

// Here left is world +X, and e.rx points to the driver's right.
const approaching = { s: 7, v: { speed: 9, half: 2.4, halfWidth: 0.96 } };
const lane = { e: { rx: -1, rz: 0, occ: [[approaching]] }, lane: 0, s: 24, off: 2.85 };
const car = { yaw: 0, kind: 'sedan' };
const restricted = curbDoorAngle(car, lane, 1.1);
assert.ok(restricted > 0 && restricted < 1.1);
approaching.v.halfWidth = 1.31;
assert.equal(curbDoorAngle(car, lane, 1.1), 0);
assert.equal(curbDoorAngle(car, { ...lane, off: -lane.off }, 1.1), 1.1);
approaching.s = 33;
assert.equal(curbDoorAngle(car, lane, 1.1), 1.1);
approaching.v.tail = 7;
assert.equal(curbDoorAngle(car, lane, 1.1), 0);

const seen = new Set();
for (const id of ['mainst', 'theater', 'diag', 'dairy', 'gallup']) {
  if (!places[id]) continue;
  for (const c of inspect(id)) {
    if (seen.has(c.kind)) continue;
    seen.add(c.kind);
    const { p, handle, feet } = prepare(c);
    assert.ok(visible(c));
    handle.step(p, 0, 80);
    assert.ok(visible(c) && group.children.length === 0);
    let high = -Infinity,
      low = Infinity,
      last = null,
      leftSeat = false;
    for (let i = 0; i <= 60; i++) {
      handle.step(p, i / 60, 7);
      assert.ok(!visible(c), 'no closed door under the moving one');
      assert.equal(group.children.length, 1);
      const car = group.children[0],
        hinge = car.children[0];
      const head = p.rig.headPosition;
      assert.ok(Number.isFinite(head.length()));
      assert.ok(!last || last.distanceTo(head) < 0.19, c.kind + ' continuous movement');
      last = head.clone();
      high = Math.max(high, head.y);
      low = Math.min(low, head.y);
      if (i === 30) {
        assert.ok(Math.abs(hinge.rotation.y + 1.1) < 0.001);
        assert.ok(
          hinge.matrixWorld.elements[12] ** 2 + hinge.matrixWorld.elements[14] ** 2 > 1,
          'moving hinge receives world transform'
        );
        assert.ok(Math.abs(car.matrixWorld.elements[13] - c.mat.elements[13]) < 0.001);
        leftSeat = true;
      }
    }
    assert.ok(leftSeat && high - low > 0.18, c.kind + ' stood up');
    assert.ok(Math.hypot(p.x - feet.x, p.z - feet.z) < 0.001);
    handle.step(p, 0.45, 3);
    handle.close();
    handle.close();
    assert.ok(!group.children.length && visible(c), 'interrupted entry restores the original batch');
  }
}
assert.ok(seen.size >= 5);
const list = inspect('mainst');
const a = list.find((c, i) => list.some((d, j) => j > i && d.kind === c.kind));
const b = list.find((d) => d !== a && d.kind === a.kind);
const first = prepare(a),
  second = prepare(b, 0.55);
first.handle.step(first.p, 0.55, 7);
second.handle.step(second.p, 0.55, 8);
assert.equal(group.children.length, 2);
assert.notEqual(group.children[0].children[0].rotation.y, group.children[1].children[0].rotation.y);
here.x += 33;
parked.update(camera);
assert.ok(!visible(a) && !visible(b), 'rebatching keeps both doors active');
first.handle.close();
assert.ok(visible(a) && !visible(b));
second.handle.close();
assert.ok(visible(a) && visible(b));
console.log('Door, driver and shell stayed together for', [...seen].join(', '));
