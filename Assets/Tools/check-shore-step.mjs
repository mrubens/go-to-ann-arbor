// node Assets/Tools/check-shore-step.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { PersonRig, PERSON_BONES: B } = await import('../../Web/js/pedestrians.js');
const { prepareShoreStep, finishShoreStep, leaveShore } = await import('../../Web/js/shore-step.js');
const { Vector3, Quaternion } = await import('three/webgpu');
globalThis.__menorahWatch?.unref();

const q = new Quaternion(),
  shoe = new Vector3(),
  toe = new Vector3(),
  h = new Vector3(),
  hand = new Vector3();
const pelvis = new Vector3(),
  chest = new Vector3(),
  tip = new Vector3();
let n = 0;
function cross(out, grade, scale, phase, speed, hz) {
  const yaw = 0.8,
    s = Math.sin(yaw),
    c = Math.cos(yaw),
    dt = 1 / hz;
  const rig = new PersonRig({ scale, seed: 4.2 });
  const p = { rig, heading: yaw, position: new Vector3() };
  const floor = (x, z) => (out ? -1.05 : -1.3) + (x * s + z * c) * grade * (out ? 1 : -1);
  rig.soleFloor = floor;
  rig.swimPhase = phase;
  let last = null,
    transition = 0;
  for (let i = -hz; i <= 0.75 * hz; i++) {
    const r = i * speed * dt,
      swimming = out ? i < 0 : i >= 0;
    const x = r * s,
      z = r * c;
    p.position.set(x, swimming ? -1 : floor(x, z), z);
    p.swimming = swimming;
    prepareShoreStep(p);
    if (swimming) rig.swim(dt, x, 0, z, yaw, Math.min(1, speed / 1.8));
    else rig.update(dt, x, z, yaw, (_, x, z) => floor(x, z));
    finishShoreStep(p, dt);
    const frame = [rig.headTransform(h, q).clone(), rig.handAt(0, hand).clone(), rig.handAt(1, hand).clone()];
    if (i >= 0 && p.shoreStep) {
      assert(frame[0].distanceTo(last[0]) < 7.5 * dt, 'head snapped on crossing');
      for (const j of [1, 2]) assert(frame[j].distanceTo(last[j]) < 11 * dt, 'hand snapped on crossing');
      assert(p.waterStance >= 0 && p.waterStance <= 1);
      rig.boneTransform(B.PELVIS, pelvis, q);
      rig.chestTransform(chest, q);
      assert(Math.abs(chest.distanceTo(h) - scale * rig.bind[B.HEAD].distanceTo(rig.bind[B.CHEST])) < 1e-5);
      assert(Math.abs(chest.distanceTo(pelvis) - scale * rig.bind[B.PELVIS].distanceTo(rig.bind[B.CHEST])) < 1e-5);
      for (const b of [B.FOOT_L, B.FOOT_R]) {
        rig.boneTransform(b, shoe, q);
        for (const f of [-0.055, 0.05, 0.17]) {
          tip.set(0, -0.074, f).multiplyScalar(scale).applyQuaternion(q).add(shoe);
          assert(tip.y > floor(tip.x, tip.z) - 0.015, 'boot under bed');
        }
        rig.boneTransform(b + 1, toe, q);
        assert(Math.abs(toe.distanceTo(shoe) - scale * rig.bind[b + 1].distanceTo(rig.bind[b])) < 1e-5);
      }
      transition++;
    }
    last = frame;
  }
  assert(transition >= 0.4 * hz && transition < 0.6 * hz);
  assert.equal(p.waterStance, +!out);
  assert.equal(p.shoreStep, null);
  leaveShore(p);
  assert(!p.waterStance && !p.waterPose);
  n++;
}
for (const hz of [15, 30, 60, 120])
  for (const out of [false, true])
    for (const phase of [0, 0.3, 0.65, 0.85])
      for (const grade of [0.15, 0.3, 0.45])
        for (const scale of [0.91, 1, 1.08])
          for (const speed of [1.3, 1.8, 2.5]) cross(out, grade, scale, phase, speed, hz);

const rig = new PersonRig({ scale: 1, seed: 1 });
rig.reset(30, 0, 0, () => 0);
rig.update(1 / 30, 30, 0, 0, () => 0);
const person = { rig, position: new Vector3(0, 0, 0), swimming: true, heading: 0 };
prepareShoreStep(person);
assert(!person.shoreStep && person.waterStance === 1, 'never interpolate through a teleport');
console.log(n, 'crossings at 15–120 Hz. Head, hands, spine, boots and teleport passed.');
