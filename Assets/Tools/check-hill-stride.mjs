// node Assets/Tools/check-hill-stride.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { PersonRig, PERSON_BONES: B } = await import('../../Web/js/pedestrians.js');
const { solePitch } = await import('../../Web/js/step-contact.js');
globalThis.__menorahWatch?.unref();

// A curb shouldn't cant a shoe. An equally tall rise spread over
// its length should. Measure the rendered sole on each side of the toe joint.
assert.equal(solePitch(0, 0, 0.09, 0.08, 0.22), 0);
assert.equal(solePitch(0, 0.09, 0.09, 0.08, 0.22), 0);
assert(Math.abs(solePitch(0, 0.024, 0.09, 0.08, 0.22) + Math.atan(0.3)) < 1e-8);

const p = new THREE.Vector3(),
  q = new THREE.Quaternion(),
  origin = new THREE.Vector3();
function clearance(rig, ankle, floor) {
  const a = rig.pose;
  let min = Infinity;
  for (const d of [-0.078, 0, 0.13, 0.192]) {
    const offset = 8 * (d > 0.13 ? ankle + 1 : ankle);
    p.copy(rig.bind[ankle]);
    p.y -= d > 0.19 ? 0.079 : 0.08;
    p.z += d;
    p.applyQuaternion(q.fromArray(a, offset))
      .multiplyScalar(a[offset + 7])
      .add(origin.fromArray(a, offset + 4));
    min = Math.min(min, p.y - floor(p.x, p.z));
  }
  return min;
}

let planted = 0,
  flying = 0,
  low = 0,
  high = 0,
  highestSwing = 0;
for (const fps of [24, 60, 120])
  for (const rate of [-1.5, 1.35, 2.43, 3.08, 4.28, 6.16]) {
    for (const steepness of [-0.38, -0.12, 0.12, 0.38])
      for (const player of [true, false]) {
        const floor = (x, z) => 13 + steepness * z;
        const ground = (_, x, z) => floor(x, z);
        const rig = new PersonRig({ seed: 513.4, scale: 0.94, female: true });
        if (player) rig.soleFloor = floor;
        const heading = rate < 0 ? Math.PI : 0;
        for (let i = 0; i <= fps * 4; i++) {
          rig.update(1 / fps, 0, (i * Math.abs(rate)) / fps, heading, ground);
          if (i < fps) continue;
          for (const [index, foot] of rig.feet.entries()) {
            const gap = clearance(rig, index ? B.FOOT_R : B.FOOT_L, floor);
            assert(Number.isFinite(gap));
            if (foot.swing || foot.contact < 0.77) {
              highestSwing = Math.max(highestSwing, gap);
              flying++;
            } else {
              low = Math.min(low, gap);
              high = Math.max(high, gap);
              assert(Math.abs(Math.tan(foot.groundPitch) + Math.cos(foot.yaw) * steepness) < 1e-5);
              planted++;
            }
          }
        }
      }
  }
assert(planted > 10000 && flying > 20000);
assert(high < 0.05 && low > -0.01, 'Sole lost contact with hillside ' + [low, high]);
assert(highestSwing < 0.35, 'Swing climbed the whole hill in one step ' + highestSwing);
// A sprint can look well past the balcony railing. The predicted
// landing must stay on the balcony until the runner actually leaves it.
for (const fps of [25, 60, 120])
  for (const speed of [2.43, 8.2])
    for (const edge of [6.12, -6.12]) {
      const rig = new PersonRig({ seed: 7, scale: 1 });
      const floor = (_, x, z) => (z < 20 ? 10 : 10 + edge);
      rig.soleFloor = (x, z) => floor(null, x, z);
      for (let i = 0; i <= (21 * fps) / speed; i++) {
        const z = Math.min((i * speed) / fps, 19.51);
        rig.update(1 / fps, 0, z, 0, floor);
        assert(rig.pelvisY > 10.5 && rig.pelvisY < 11.3, 'Reached off balcony ' + [fps, speed, z, rig.pelvisY]);
        for (const foot of rig.feet) {
          if (foot.swing) assert(foot.ty === 10, 'Wrong floor for next step ' + [fps, speed, z, foot.tz, foot.ty]);
        }
      }
    }
console.log('Hill stride passed', { planted, flying, low, high, highestSwing });
