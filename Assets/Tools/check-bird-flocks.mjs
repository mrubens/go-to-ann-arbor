// Compare what goes to the instance buffer with the close-up skeleton.
// Run with node Assets/Tools/check-bird-flocks.mjs.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { Vector3, Quaternion, Euler } = await import('three/webgpu');
const { BIRD_FOLDED, createBirdKit, drawFarBird, finishBirdBatch } = await import('../../Web/js/animal-birds.js');
globalThis.__menorahWatch?.unref();

function outermost(position) {
  let i = 0;
  for (let j = 1; j < position.count; j++) if (position.getX(j) > position.getX(i)) i = j;
  return i;
}

const v = new Vector3(),
  offset = new Vector3(),
  tip = new Vector3(),
  turn = new Quaternion();
let samples = 0,
  worst = 0;
for (const kind of ['mallard', 'woodduck', 'goose', 'heron']) {
  const kit = createBirdKit(kind, { farCount: 2 }),
    rig = kit.make(),
    S = kit.spec;
  const near = rig.mesh.geometry.attributes.position;
  const i = outermost(near);
  const pose = kind === 'heron' ? { trail: 1, retract: 1 } : { legsUp: 1 };
  if (kind === 'mallard' || kind === 'woodduck') {
    assert(kit.far.flightB, 'both plumages fly');
    const a = kit.far.flight,
      b = kit.far.flightB;
    assert.notEqual(a.material, b.material);
    assert.equal(a.geometry.attributes.position, b.geometry.attributes.position);
    assert.notEqual(a.geometry.attributes.flightPose, b.geometry.attributes.flightPose);
  }
  for (const far of [kit.far.flight, kit.far.flightB].filter(Boolean)) {
    const attrs = far.geometry.attributes;
    const j = outermost(attrs.position);
    for (const [beat, glide] of [
      [1, 0],
      [0.8, 0],
      [0.25, 0],
      [0.45, 0.8],
      [0, 1]
    ]) {
      for (let frame = 0; frame <= 36; frame++) {
        far.count = 0;
        for (let k = 0; k < 2; k++) {
          const b = {
            spec: S,
            x: 137,
            y: 5,
            z: -84,
            q: new Quaternion().setFromEuler(new Euler(0.19, k ? 1.5 : 0, k ? 0.37 : -0.12)),
            scale: k ? 1.12 : 0.83,
            p: { ...BIRD_FOLDED, ...pose, fold: 0, beat, glide, flap: k ? 1 - frame / 36 : frame / 36 }
          };
          drawFarBird(b, far);
          kit.pose(rig, b.p);
          rig.mesh.updateMatrixWorld(true);
          rig.mesh.skeleton.update();
          rig.mesh.applyBoneTransform(i, v.fromBufferAttribute(near, i)).applyQuaternion(b.q).multiplyScalar(b.scale);

          tip.fromBufferAttribute(attrs.position, j).applyQuaternion(b.q).multiplyScalar(b.scale);
          turn.fromBufferAttribute(attrs.flightTurn, k);
          for (const [n, attr] of [attrs.upstroke, attrs.downstroke, attrs.sweep, attrs.folded].entries()) {
            tip.addScaledVector(
              offset.fromBufferAttribute(attr, j).applyQuaternion(turn),
              attrs.flightPose.array[4 * k + n]
            );
          }
          const error = tip.distanceTo(v) / (b.scale * S.wing.half);
          assert(error < 0.107, kind + ' wingtip discontinuity ' + error);
          worst = Math.max(worst, error);
          samples++;
        }
        finishBirdBatch(far);
        assert(far.visible && far.count === 2);
      }
    }
    far.count = 0;
    finishBirdBatch(far);
    assert(!far.visible);
  }
  kit.dispose();
}
console.log({ samples, worstWingtipFraction: worst });
