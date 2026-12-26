// A shoe can intersect the ground at the heel, sole or toe.
// Measure the final pose instead of trusting the IK target.
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { PERSON_BONES: B } = await import('../../Web/js/pedestrians.js');
const v = new THREE.Vector3(),
  q = new THREE.Quaternion(),
  origin = new THREE.Vector3();
const sole = [-0.078, -0.045, 0, 0.04, 0.09, 0.13, 0.165, 0.192, 0.203];
export function gap(rig, i, ground) {
  const ankle = i ? B.FOOT_R : B.FOOT_L,
    a = rig.pose;
  let clearance = Infinity;
  for (const t of sole) {
    const b = t <= 0.13 ? ankle : ankle + 1;
    const o = b * 8;
    v.copy(rig.bind[ankle]);
    v.y -= t > 0.2 ? 0.075 : t > 0.19 ? 0.079 : 0.08;
    v.z += t;
    v.applyQuaternion(q.fromArray(a, o))
      .multiplyScalar(a[o + 7])
      .add(origin.fromArray(a, o + 4));
    clearance = Math.min(clearance, v.y - ground(v.x, v.z));
  }
  return clearance;
}
