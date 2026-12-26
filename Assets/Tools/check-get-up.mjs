// Check both kinds of landing, including poses that twist the torso
// away from the legs, and a few people who fell out of camera view.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { Quaternion, Vector3 } = await import('three/webgpu');
const { PersonRig, PERSON_BONES: B, PEDESTRIAN_DIVE_DURATION } = await import('../../Web/js/pedestrians.js');
globalThis.__menorahWatch?.unref();

const flat = () => 0,
  dt = 1 / 60;
const rig = new PersonRig({ seed: 4.2, scale: 1, hair: 0.2, girth: 1 });
const joint = () => new Vector3();
function pose() {
  return {
    p: Array.from({ length: B.GRIP_R + 1 }, joint),
    q: Array.from({ length: B.TOE_R + 1 }, () => new Quaternion())
  };
}
let last = pose(),
  now = pose();
function read() {
  const swap = last;
  last = now;
  now = swap;
  now.q.forEach((q, i) => rig.boneTransform(i, now.p[i], q));
  rig.handAt(0, now.p[B.GRIP_L]);
  rig.handAt(1, now.p[B.GRIP_R]);
}
const toe = joint();
let back = 0,
  worst = 0,
  worstTurn = 0,
  frames = 0;
const count = 360;
for (let i = 0; i < count; i++) {
  let seed = i * 376745 + 124;
  const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const scale = 0.76 + 0.32 * rnd(),
    female = rnd() > 0.5,
    yaw = rnd() * Math.PI * 2,
    angle = rnd() * Math.PI * 2,
    speed = rnd() * 18 + 1;
  rig.applyLook({ seed: i * 0.07 + 3.2, scale, female });
  rig.reset(0, 0, yaw, flat);
  for (let j = 0; j < 8; j++) rig.update(dt, 0, 0, yaw, flat);
  rig.startRagdoll(
    Math.sin(angle) * speed,
    rnd() * 5 + 1,
    Math.cos(angle) * speed,
    (rnd() - 0.5) * 10,
    (rnd() - 0.3) * 8
  );
  const seen = i % 11 !== 0;
  for (let frame = 0; ; frame++) {
    assert.ok(frame < 480, 'never settled ' + i);
    const done = rig.stepRagdoll(dt, flat, null, seen, 0.4);
    if (seen || done) {
      if (!seen) rig.solveRagdoll();
      read();
      for (const b of [B.TOE_L, B.TOE_R]) {
        toe.set(0, -0.02, 0.072).applyQuaternion(now.q[b]).multiplyScalar(scale).add(now.p[b]);
        assert.ok(toe.y >= -0.003, 'toe through pavement ' + i + ' ' + toe.y);
        if (frame && seen) worstTurn = Math.max(worstTurn, now.q[b].angleTo(last.q[b]));
      }
    }
    if (done) break;
  }
  back += Number(rig.rag.back);
  const heading = (rig.yaw = rig.ragdollHeading());
  rig.ragdolling = false;
  // Clock subtraction at a busy intersection can round the first
  // frame very slightly below the nominal 1.15 s mark.
  for (let j = 0; j <= Math.round((PEDESTRIAN_DIVE_DURATION - 1.15) / dt); j++) {
    rig.update(dt, rig.x, rig.z, heading, flat, null, 0, true, 1.15 - 1e-12 + dt * j);
    read();
    frames++;
    let step = 0;
    for (let b = 0; b < now.p.length; b++) {
      assert.ok(now.p[b].y >= 0, 'sunken joint ' + i + ' ' + b);
      step = Math.max(step, now.p[b].distanceTo(last.p[b]));
      if (b < now.q.length) assert.ok(now.q[b].angleTo(last.q[b]) < 0.42, 'twist on push-off ' + i + ' ' + b);
    }
    if (j === 0) assert.ok(step < 0.0001, 'pop at transition ' + i + ' ' + step);
    // One foot carries the weight while the other steps in.
    if (j >= 56) {
      const supporting = rig.rag.back ? B.FOOT_R : B.FOOT_L;
      const a = now.p[supporting],
        b = last.p[supporting];
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.002, 'slide on final step ' + i);
      assert.ok(Math.abs(a.y - 0.08 * scale) < 0.006, 'lost support ' + i);
    }
    worst = Math.max(worst, step);
  }
  assert.ok(now.p[B.PELVIS].y > 0.95 * scale);
  rig.update(dt, rig.x, rig.z, heading, flat);
  assert.ok(!rig.diving && !rig.rag.rest);
}
assert.ok(back > 80 && count - back > 80);
assert.ok(worst < 0.22, 'jump between poses ' + worst);
assert.ok(worstTurn < 1.6, 'boot flipped ' + worstTurn);
console.log({ count, back, frames, worst, worstTurn });
