import '../../Assets/Tools/offline-scene.mjs';
import assert from 'node:assert/strict';
const { Vector3, Quaternion, Group } = await import('three/webgpu');
const { PEDAL_SEAT, pedalMotion, pedalBoatGeometry } = await import('../../Web/js/pedal-boat.js');
const { PersonRig, PERSON_BONES: B } = await import('../../Web/js/pedestrians.js');
globalThis.__menorahWatch?.unref();
const boat = new Group(),
  move = pedalMotion(),
  v = (...p) => new Vector3(...p);
const seat = v(...PEDAL_SEAT),
  hands = [v(), v()],
  q = new Quaternion();
const rig = new PersonRig({ seed: 4.2, scale: 1, girth: 1, hair: 0.15 });
const bone = (b) => rig.boneTransform(b, v(), q);
const details = pedalBoatGeometry();
// The hub, cranks and tread blocks must never shear apart, even on a
// banked turn. The two seats share both axles, 180 degrees out of phase.
let n = 0;
for (const scale of [0.76, 0.8, 0.86, 0.92, 0.98, 1, 1.08]) {
  for (const rail of [1, -1]) {
    let step = 0,
      arm = 0,
      grip = 0,
      low = 1,
      minKnee = Infinity;
    for (const female of [true, false]) {
      rig.applyLook({ seed: 4.2, scale, female });
      seat.x = rail * PEDAL_SEAT[0];
      for (const turn of [-1, -0.5, 0, 0.5, 1])
        for (let k = 0; k < 48; k++) {
          const phase = (k * Math.PI) / 24;
          boat.position.set(3940, 0, 312);
          boat.rotation.set(0.08 * Math.sin(phase), phase * 0.8, 0.12 * Math.cos(phase), 'YXZ');
          move.step(phase, turn);
          move.handsAt(hands, rail < 0);
          rig.paddle(boat, seat, hands, turn * 0.08, 'paddleboat', move);
          for (let i = 0; i < 2; i++) {
            const hand = bone(i ? B.GRIP_R : B.GRIP_L);
            const wrist = v(0, 0.07 * scale, 0)
              .applyQuaternion(q)
              .add(hand);
            const use = rail > 0 || i === 1;
            if (use) {
              arm = Math.max(arm, Math.abs(bone(i ? B.FOREARM_R : B.FOREARM_L).distanceTo(wrist) - 0.255 * scale));
              grip = Math.max(grip, hand.distanceTo(hands[i].clone().applyMatrix4(boat.matrixWorld)));
            }
            const ankle = bone(i ? B.FOOT_R : B.FOOT_L);
            const tread = v(0, -0.08 * scale - 0.021, 0.108 * scale)
              .applyQuaternion(q)
              .add(ankle);
            const heel = v(0, -0.08 * scale, -0.07 * scale)
              .applyQuaternion(q)
              .add(ankle);
            const shoe = v(seat.x, 0, 0).applyMatrix4(move.plates[i]).applyMatrix4(boat.matrixWorld);
            const pin = v(seat.x + (i ? -1 : 1) * 0.128, 0, (i ? -1 : 1) * 0.097)
              .applyMatrix4(move.shaft)
              .applyMatrix4(boat.matrixWorld);
            assert(pin.distanceTo(shoe) < 0.00001, 'tread separated from the axle');
            const err = tread.distanceTo(shoe);
            step = Math.max(step, err);
            low = Math.min(low, boat.worldToLocal(heel).y);
            const knee = boat.worldToLocal(bone(i ? B.SHIN_R : B.SHIN_L));
            minKnee = Math.min(minKnee, knee.y);
          }
          n++;
        }
    }
    assert(arm < 0.001 && grip < 0.001, 'lost contact with handle or lever');
    assert(step < 0.001, 'shoe slipped off the tread');
    assert(minKnee > 0.5 && low > 0.26, 'knee or heel in the footwell');
  }
}
for (const [name, geo] of Object.entries(details)) {
  for (const attr of ['position', 'normal', 'color', 'motoPart']) {
    assert(geo.attributes[attr].array.every(Number.isFinite), name + ' missing material or shape');
  }
}
console.log(n, 'pedal boat poses');
