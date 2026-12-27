import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { PersonRig, PERSON_BONES: B } = await import('../../Web/js/pedestrians.js');
const { createTakeaway } = await import('../../Web/js/takeaway.js');

const clocked = createTakeaway(4, true);
const mat = new THREE.Matrix4();
const at = new THREE.Vector3(),
  grip = new THREE.Vector3(),
  head = new THREE.Vector3(),
  q = new THREE.Quaternion();
const lip = new THREE.Vector3(),
  prev = new THREE.Vector3(),
  sip = new THREE.Vector3(),
  elbow = new THREE.Vector3();
const floorAt = () => 8;
const metrics = { contacts: 0, samples: 0, worstGap: 0, maxGrip: 0, maxSpeed: 0, elbow: 0, aborted: 0 };
for (const hz of [24, 30, 60, 120])
  for (const s of [0.91, 0.97, 1.06])
    for (const v of [0, 1.1, 1.75, 'sitting']) {
      const rig = new PersonRig({ seed: 0.534, scale: s, female: s < 0.98 });
      const seat = v === 'sitting';
      const p = { rig, speed: 1.33, v: seat ? 0 : v, seat };
      const root = new THREE.Object3D();
      root.position.y = 8;
      const pose = {
        hip: [0, 0.46, -0.04],
        shoulder: [0, 0.98, -0.1],
        hands: [
          [0.16, 0.59, 0.25],
          [-0.16, 0.59, 0.25]
        ],
        head: [0.12, 0.09],
        foot: [0.13, 0.07, 0.45],
        standing: false
      };
      for (const skip of [{ dog: {} }, { speed: 2.6 }, { route: { hike: true } }]) {
        const other = { ...p, ...skip };
        clocked.choose(other, 1, 1, 9, true, 0);
        assert.equal(other.cup, null);
      }
      clocked.choose(p, 1, 1, 2, true, 0);
      assert.equal(p.cup, null);
      clocked.choose(p, 1, 1, 9, true, 0);
      assert(p.cup);
      p.cup.phase = 0;
      p.cup.period = 3;
      const dt = 1 / hz;
      for (let f = 0; f < 6 * hz; f++) {
        const t = f * dt;
        const yaw = t * 0.6;
        const x = -92 + (p.v / 0.6) * (1 - Math.cos(yaw)),
          z = 57 + (p.v / 0.6) * Math.sin(yaw);
        p.node = t > 4.1 && t < 4.7;
        clocked.begin();
        if (!clocked.sip(p, t, dt)) rig.lookAround(dt, 0.23);
        if (seat) rig.perch(root, pose);
        else rig.update(dt, x, z, yaw, floorAt);
        clocked.add(p, t);
        clocked.end(t, dt, floorAt);
        assert(rig.pose.every(Number.isFinite));
        assert.equal(clocked.mesh.count, 1);
        clocked.mesh.getMatrixAt(0, mat);
        assert(Math.abs(mat.determinant() - 1) < 0.001);
        at.setFromMatrixPosition(mat);
        rig.handAt(0, grip);
        metrics.samples++;
        metrics.maxGrip = Math.max(metrics.maxGrip, at.distanceTo(grip));
        if (f > 1) metrics.maxSpeed = Math.max(metrics.maxSpeed, at.distanceTo(prev) * hz);
        prev.copy(at);
        rig.headTransform(head, q);
        // Lower lip at y=1.552, about 88 mm in front of the face origin.
        lip.set(0, 1.552-1.52, .088+.012).multiplyScalar(s).applyQuaternion(q).add(head);
        if (p.cup.sip > 0.999) {
          sip.set(0, .077, -.035).applyMatrix4(mat);
          metrics.worstGap = Math.max(metrics.worstGap, sip.distanceTo(lip));
          metrics.contacts++;
        }
        rig.boneTransform(B.FOREARM_L, elbow, q);
        metrics.elbow = Math.max(metrics.elbow, elbow.distanceTo(grip) / s);
        if (t > 4.6 && t < 5.4) {
          assert(p.cup.sip < 0.001);
          metrics.aborted++;
        }
      }
      clocked.drop(p, 6);
      assert(!p.cup);
      for (let f = 0; f < 10.5 * hz; f++) {
        clocked.begin();
        clocked.end(6 + f * dt, dt, floorAt);
        if (f < 9 * hz) {
          assert.equal(clocked.mesh.count, 1);
          clocked.mesh.getMatrixAt(0, mat);
          assert(at.setFromMatrixPosition(mat).y >= 8.02);
          if (f > hz * 2) assert(at.y < 8.05);
        }
      }
      assert.equal(clocked.mesh.count, 0);
    }
console.log(metrics);
assert(metrics.contacts > 2000 && metrics.maxGrip < 0.0001 && metrics.worstGap < 0.01);
assert(metrics.elbow < 0.43 && metrics.maxSpeed < 4);
