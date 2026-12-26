import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { Object3D, Matrix4, Vector3, Quaternion } = await import('three/webgpu');
const { BusPassenger } = await import('../../Web/js/bus-passenger.js');
const { coachView, RIDER, stepBusLoops, CORD, pullCord, STOP_LAMP, busSpeaker } = await import('../../Web/js/bus-layout.js');
const { PersonRig, PERSON_BONES } = await import('../../Web/js/pedestrians.js');
const { HEIGHT_MIN, HEIGHT_MAX } = await import('../../Web/js/avatar-looks.js');
globalThis.__menorahWatch?.unref();

const { listeningSpace } = await import('../../Web/js/audio-acoustics.js');
const cm = { viewInside: true, entities: { person: { onBus: true } } };
assert.equal(listeningSpace(cm, {}), 'bus');
cm.viewInside = false;
assert.equal(listeningSpace(cm, {}), null);
cm.viewInside = true;
cm.entities.person.onBus = false;
assert.equal(listeningSpace(cm, {}), null);
const chime = {}, lamp = new Vector3();
const bus = new Object3D(),
  inv = new Matrix4(),
  eye = new Vector3(),
  at = new Vector3(),
  q = new Quaternion();
let samples = 0,
  maxGap = 0,
  cordGap = 0;
for (const scale of [HEIGHT_MIN, 0.89, 1, HEIGHT_MAX])
  for (const female of [true, false]) {
    const rig = new PersonRig({ seed: 3.5, scale, female });
    const rider = new BusPassenger();
    let rings = 0;
    for (let i = 0; i < 300; i++) {
      const a = i / 30,
        yaw = Math.sin(a) * Math.PI,
        pitch = 0.18 + 0.5 * Math.cos(a * 1.8);
      bus.position.set(1114 + 17 * Math.sin(a), 42 + 0.4 * Math.cos(a), 184 - 11 * a);
      bus.rotation.set(0.09 * Math.sin(a * 2), a, 0.12 * Math.cos(a * 2.7), 'YXZ');
      bus.updateMatrixWorld();
      inv.copy(bus.matrixWorld).invert();
      const speaker = busSpeaker(bus.matrixWorld, chime);
      assert.ok(lamp.copy(STOP_LAMP).applyMatrix4(bus.matrixWorld).distanceTo(speaker) < 1e-7);
      rider.acc = i > 120 && i < 170 ? -7 : 2.1;
      rider.bend = 2 * Math.sin(a);
      if (i % 100 === 0) rider.call = { age: 0 };
      rider.call.age = (i % 100) / 30;
      rider.step(bus.matrixWorld, 1 / 30, yaw, pitch, i % 100 < 70, scale);
      rig.perch(rider.root, rider);
      if (rider.chime) rings++;
      if (rider.call.age >= 0.33 && rider.call.age <= 0.57) {
        const hand = rig.handAt(1, new Vector3()).applyMatrix4(inv);
        const cord = new Vector3(CORD.x, CORD.y - pullCord(rider.call.age), CORD.z);
        cordGap = Math.max(cordGap, hand.distanceTo(cord));
      }
      assert(rig.pose.every(Number.isFinite));
      coachView(bus.matrixWorld, true, eye, at, yaw, pitch, 0, rider);
      assert(Math.abs(eye.distanceTo(at) - 40) < 1e-6);
      // Passenger shader hides the collar only within 32 cm of the head.
      maxGap = Math.max(maxGap, eye.distanceTo(rig.headPosition));
      const local = (b) => rig.boneTransform(b, new Vector3(), q).applyMatrix4(inv);
      const hip = local(PERSON_BONES.PELVIS);
      assert(Math.abs(hip.z - RIDER.z) < 0.025 && Math.abs(hip.x - RIDER.x) < 0.06);
      assert(Math.abs(hip.y - (RIDER.y + 0.517)) < 0.002);
      for (const foot of [PERSON_BONES.FOOT_L, PERSON_BONES.FOOT_R]) {
        const sole = local(foot);
        assert(sole.z > RIDER.z + 0.22 && sole.z < RIDER.z + 0.54);
        assert(sole.y > RIDER.y + 0.045 && sole.y < RIDER.y + 0.22);
      }
      samples++;
    }
    assert.equal(rings, 3);
  }
assert(maxGap < 0.3);
// A standing strap follows the bend and swings forward as the
// vehicle slows, then settles at the stop. Also try a phone hitch.
for (const hz of [12, 30, 60, 120]) {
  const bus = {};
  for (let f = 0; f < 4 * hz; f++) stepBusLoops(bus, 1 / hz, -2, 1.5);
  assert(Math.abs(bus.loops.x + 1.5 / 9.81) < 0.002);
  assert(Math.abs(bus.loops.z - 2 / 9.81) < 0.002);
  stepBusLoops(bus, 0.63, 28, -33);
  for (let f = 0; f < 5 * hz; f++) {
    const { x, z } = stepBusLoops(bus, 1 / hz, 0, 0);
    assert(Math.hypot(x, z) < 0.52);
  }
  assert(Math.hypot(bus.loops.x, bus.loops.z) < 0.001);
}
console.log({ samples, maxGap, cordGap });
assert(cordGap < 0.027);
