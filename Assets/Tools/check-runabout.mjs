import assert from 'node:assert/strict';
import '../../Assets/Tools/offline-scene.mjs';
const { Vector3, Quaternion, Group } = await import('three/webgpu');
const { playerRunabout } = await import('../../Web/js/runabout.js');
const { boatEye } = await import('../../Web/js/boat-seat.js');
const { PersonRig, PERSON_BONES: B } = await import('../../Web/js/pedestrians.js');
globalThis.__menorahWatch?.unref();
const v = (...p) => new Vector3(...p);
const root = new Group(),
  boat = playerRunabout(),
  q = new Quaternion();
const rig = new PersonRig({ seed: 4.2, scale: 1, girth: 1, hair: 0.15 });
const k = {
  boat: 'motorboat',
  tiltPivot: root,
  seat: v(-0.52, 0.4, -0.36),
  hands: [v(), v()],
  position: v(),
  heading: 0,
  rev: 1,
  speed: 18,
  paddlerRig: rig
};
root.add(boat.group);
const bone = (b) => rig.boneTransform(b, v(), q);
let n = 0;
for (const scale of [0.76, 0.8, 0.86, 0.92, 0.98, 1, 1.08]) {
  let arm = 0,
    grip = 0,
    head = 0,
    sole = 0;
  for (const female of [true, false]) {
    rig.applyLook({ seed: 4.2, scale, female });
    for (let i = 0; i <= 60; i++) {
      k.steer = i / 30 - 1;
      root.position.y = 0.14;
      root.rotation.set(-0.12, 0, k.steer * 0.22);
      boat.steer(k, 1 / 30);
      rig.paddle(root, k.seat, k.hands, k.twist, 'motorboat', boat);
      const eye = boatEye(k, v()).sub(rig.headPosition);
      head = Math.max(head, eye.length());
      const pov = root.worldToLocal(boatEye(k, v()));
      assert(Math.abs(pov.x + 0.52) < 1e-5);
      const sight = pov.y - Math.tan(0.18) * (1.04 - pov.z);
      assert(sight > 0.9385, 'dashboard blocks water');
      assert(pov.y < 1.33, 'above the windscreen');
      assert(Math.abs(boat.motor.rotation.y + 0.5 * k.steer) < 1e-5);

      for (let j = 0; j < 2; j++) {
        const hand = bone(j ? B.GRIP_R : B.GRIP_L);
        const wrist = v(0, 0.07 * scale, 0)
          .applyQuaternion(q)
          .add(hand);
        const err = hand.distanceTo(k.hands[j].clone().applyMatrix4(root.matrixWorld));
        grip = Math.max(err, grip);
        const delt = bone(j ? B.FOREARM_R : B.FOREARM_L).distanceTo(wrist) - 0.255 * scale;
        arm = Math.max(arm, Math.abs(delt));

        const ankle = bone(j ? B.FOOT_R : B.FOOT_L);
        const foot = v(0, -0.08 * scale, -0.07 * scale)
          .applyQuaternion(q)
          .add(ankle);
        sole = Math.max(sole, Math.abs(root.worldToLocal(foot).y - boat.floor));
      }
      n++;
    }
  }
  assert(arm < 0.001 && grip < 0.001, 'arm or hand left the helm');
  assert(head < 0.19, 'camera through neighbouring seat');
  assert(sole < 0.001, 'heel misses the deck');
}
let transparent = 0;
boat.group.traverse((m) => {
  if (!m.isMesh) return;
  for (const attribute of Object.values(m.geometry.attributes)) assert(attribute.array.every(Number.isFinite));
  if (m.material.transparent && !m.material.depthWrite) transparent++;
});
assert(transparent > 0, 'opaque windscreen');
console.log(n, 'runabout turns, shoes on deck and both hands on the wheel');
