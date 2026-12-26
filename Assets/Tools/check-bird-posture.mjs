// node Assets/Tools/check-bird-posture.mjs
// Look at the skinned surface. Joint coordinates alone won't catch a
// folded wing hanging through the pond or a bill pecking above the grass.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { Vector3, Quaternion } = await import('three/webgpu');
const { BIRD_FOLDED, BIRD_SPECIES, createBirdKit } = await import('../../Web/js/animal-birds.js');
globalThis.__menorahWatch?.unref();

const v = new Vector3();
let pecks = 0,
  poses = 0,
  worst = 0;
for (const [kind, S] of Object.entries(BIRD_SPECIES)) {
  const kit = createBirdKit(kind),
    body = kit.make();
  const { mesh, bones, index } = body;
  const { position, skinIndex } = mesh.geometry.attributes;
  const wings = [],
    feet = [],
    bill = [];
  for (let i = 0; i < position.count; i++) {
    const name = bones[skinIndex.getX(i)].name;
    if (/^(shoulder|elbow|hand)/.test(name)) wings.push(i);
    if (name.startsWith('foot')) feet.push(i);
    if (name === 'head' || name === 'jaw') bill.push(i);
  }
  const pose = (p) => {
    kit.pose(body, { ...BIRD_FOLDED, ...p });
    mesh.updateMatrixWorld(true);
    mesh.skeleton.update();
    assert(mesh.skeleton.boneMatrices.every(Number.isFinite), kind);
    poses++;
  };
  function bounds(vertices) {
    const range = { left: 0, right: 0, top: -Infinity, bottom: Infinity, front: -Infinity };
    for (const i of vertices) {
      mesh.applyBoneTransform(i, v.fromBufferAttribute(position, i));
      range.left = Math.max(range.left, v.x);
      range.right = Math.max(range.right, -v.x);
      range.top = Math.max(range.top, v.y);
      range.bottom = Math.min(range.bottom, v.y);
      range.front = Math.max(range.front, v.z);
    }
    return range;
  }
  pose({});
  const rest = bounds(wings);
  for (const extent of [rest.left, rest.right]) {
    assert(extent > S.w && extent < 1.42 * S.w, kind + ' wings lie along both flanks');
  }
  assert(rest.bottom > S.cy - S.h * 0.4, kind + ' folded wings clear the lower belly');
  const foot = bounds(feet);
  assert(foot.bottom > -0.004 && foot.bottom < 0.005, kind + ' standing height');

  if (!['heron', 'hawk', 'downy'].includes(kind)) {
    for (let j = 0; j < 12; j++) {
      pose({ graze: 1, time: j / 9 });
      const distance = bounds(bill).bottom;
      worst = Math.max(worst, Math.abs(distance));
      assert(Math.abs(distance) < 0.013, kind + ' peck at ' + distance);
      assert(Math.abs(bounds(feet).bottom) < 0.008, kind + ' feet stay planted');
      pecks++;
    }
  }

  const heron = kind === 'heron';
  const fly = heron ? { trail: 1, retract: 1 } : { legsUp: 1 };
  pose({ ...fly, fold: 0, glide: 1 });
  const span = bounds(wings),
    folded = bounds(feet);
  assert(Math.min(span.left, span.right) > S.wing.half, kind + ' opens both wings');
  assert(folded.bottom > S.cy - 1.08 * S.h && folded.front < -0.2 * S.len, kind + ' trails feet');
  if (heron) {
    assert(folded.front < -1.6 * S.len, 'heron extends both legs');
    assert(bounds(bill).top < S.cy + 0.21, 'heron draws its neck in');
  }
  for (let j = 0; j <= 40; j++) {
    const open = j / 40;
    pose({
      fold: 1 - open,
      beat: open,
      flap: j / 10,
      legsUp: open * (fly.legsUp || 0),
      trail: open * (fly.trail || 0),
      retract: open * (fly.retract || 0)
    });
  }
  if (S.float) {
    for (const [side, phase] of [
      ['L', 0],
      ['R', Math.PI]
    ]) {
      pose({ paddle: 1, afloat: 1, time: phase / 7 });
      const active = bones[index['foot' + side]].scale.x;
      pose({ paddle: 1, afloat: 1, time: (phase + Math.PI) / 7 });
      const folded = bones[index['foot' + side]].scale.x;
      assert(active > 0.95 && folded < 0.55, kind + ' presents the web on alternate power strokes');
    }
  }
  // Turning across the body from an opposite gaze must follow the
  // chosen shoulder, including frames either side of the 180° wrap.
  if (!heron && kind !== 'hawk') {
    const prev = new Quaternion(),
      curr = new Quaternion();
    for (const seed of [1, 4]) {
      for (const yaw of [0.8, -0.8]) {
        for (let j = 0; j <= 80; j++) {
          const tuck = j / 80;
          pose({ tuck, yaw: yaw * (1 - tuck), alert: 1 - tuck, seed });
          bones[index.head].getWorldQuaternion(curr);
          if (j) assert(curr.angleTo(prev) < 0.065, kind + ' turns without snapping');
          prev.copy(curr);
        }
        assert(v.set(0, 0, 1).applyQuaternion(curr).z < -0.5, kind + ' reaches back to preen');
      }
    }
  }
  // The pool may hand the same rig to a standing bird next frame.
  pose({});
  assert.deepEqual(bounds(wings), rest, kind + ' resets wing transforms');
  assert.deepEqual(bounds(feet), foot, kind + ' resets toe spread and leg angles');
  kit.dispose();
}
console.log({ kinds: Object.keys(BIRD_SPECIES).length, poses, pecks, worstContactMm: worst * 1000 });
