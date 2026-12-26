// Follow hands, ankles and tyres against the actual instanced bicycles.
// Include both full stops and acceleration into a bend.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { Group, Matrix4, Quaternion, Vector3 } = await import('three/webgpu');
const { PersonRig, PERSON_BONES: B } = await import('../../Web/js/pedestrians.js');
const { MOTO_SPECS } = await import('../../Web/js/motorcycles.js');
const { trafficCycles, pedalBike } = await import('../../Web/js/traffic-cycles.js');
globalThis.__menorahWatch?.unref();
const q = new Quaternion(),
  m = new Matrix4(),
  root = new Group();
let peakHand = 0,
  peakFoot = 0,
  peakPedal = 0,
  peakHead = 0,
  peakTyre = 0,
  poses = 0;
for (const kind of ['bicycle', 'ebike']) {
  const spec = MOTO_SPECS[kind],
    cycles = trafficCycles({ bicycle: 1, ebike: 1 }),
    parts = cycles.build(spec, 2);
  const [crank, pedals, shadow, fork, wheels] = cycles.meshes;
  for (const hz of [15, 30, 60])
    for (const scale of [0.93, 1, 1.06])
      for (const slope of [-0.076, 0, 0.1])
        for (const sign of [-1, 1]) {
          const dt = 1 / hz,
            rig = new PersonRig({ seed: 5.4, scale, girth: 1, hair: 0.14 });
          const v = { x: 110, z: -420, _gy: 6, bodyType: kind, wheelSpin: sign * 0.2, riderRig: rig };
          const ground = (c, x, z) => 6 + slope * (z - c.z);
          let prior,
            down = false;
          for (let i = 0; i < 6 * hz; i++) {
            const t = i * dt;
            if (t < 2.2) v.speed = Math.max(0, Math.min(4, 5 - 3 * t));
            else v.speed = Math.min(4, Math.max(0, 2.8 * (t - 3.2)));
            v.acc = t > 0.333 && t < 1.666 ? -3 : t > 3.2 && t < 4.63 ? 2.8 : 0;
            v.yawRate = sign * Math.min(1.2, v.speed) * Math.sin(t * 1.9);
            v.roll = -Math.atan((v.speed * v.yawRate) / 9.81);
            v.wheelSpin += (v.speed * dt) / spec.rr;
            const lean = pedalBike(v, spec, 0, dt, ground);
            const c = v.cycle,
              f = c.bikeFrame;
            root.position.set(v.x, v._gy, v.z);
            root.rotation.set(-v._tp, 0, lean, 'YXZ');
            root.updateMatrix();
            for (const batch of cycles.meshes) batch.count = 0;
            parts.draw(v, root);
            assert.equal(fork.count, 1);
            assert.equal(crank.count, 1);
            assert.equal(pedals.count, 2);
            assert.equal(wheels.count, 2);
            rig.ride(root, c.pedalPhase, f, null, c.effort);
            const bone = (id) => rig.boneTransform(id, new Vector3(), q);
            const head = bone(B.HEAD);
            if (prior) peakHead = Math.max(peakHead, head.distanceTo(prior) * hz);
            prior = head;
            if (f.rest === 1) {
              down = true;
              assert.equal(shadow.count, 1);
            }
            for (const j of [0, 1]) {
              fork.getMatrixAt(0, m);
              const grip = f.bars.clone();
              grip.x = j ? -f.gripHalf : f.gripHalf;
              peakHand = Math.max(peakHand, grip.applyMatrix4(m).distanceTo(rig.handAt(j, new Vector3())));
              const ankle = bone(j ? B.FOOT_R : B.FOOT_L);
              const supporting = f.support.side === (j ? -1 : 1);
              if (supporting && f.rest === 1) peakFoot = Math.max(peakFoot, ankle.distanceTo(f.support.foot));
              if (!supporting || !f.rest) {
                const toe = new Vector3(0, -0.06 * scale - 0.012, 0.135 * 0.85 * scale).applyQuaternion(q).add(ankle);
                pedals.getMatrixAt(j, m);
                peakPedal = Math.max(peakPedal, toe.distanceTo(new Vector3().setFromMatrixPosition(m)));
              }
              wheels.getMatrixAt(j, m);
              let lowest = Infinity;
              for (let k = 0; k < 64; k++) {
                const a = (k * Math.PI) / 32;
                const p = new Vector3(0, spec.rf * Math.cos(a), spec.rf * Math.sin(a)).applyMatrix4(m);
                lowest = Math.min(lowest, p.y - ground(v, p.x, p.z));
              }
              peakTyre = Math.max(peakTyre, Math.abs(lowest));
            }
            poses++;
          }
          assert.ok(down && v.cycle.bikeFrame.rest === 0);
        }
}
console.log({ poses, peakHand, peakFoot, peakPedal, peakHead, peakTyre });
// Allow 4 mm between the ball of the foot and its platform at full extension.
assert.ok(peakHand < 0.001 && peakFoot < 0.002 && peakPedal < 0.004 && peakHead < 2.1 && peakTyre < 0.02);
