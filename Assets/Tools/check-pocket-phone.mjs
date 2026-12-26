import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { PersonRig } = await import('../../Web/js/pedestrians.js');
const { createPocketPhones } = await import('../../Web/js/pocket-phone.js');
globalThis.__menorahWatch?.unref();

const mat = new THREE.Matrix4();
const at = new THREE.Vector3(),
  prev = at.clone(),
  hand = at.clone(),
  head = at.clone(),
  normal = at.clone();
const q = new THREE.Quaternion(),
  root = new THREE.Object3D();
const floor = () => 2;
root.position.set(12, 2, -15);
const metrics = { reads: 0, frames: 0, speed: 0, worstAngle: 0, reach: 0 };
for (const fine of [false, true]) {
  const phones = createPocketPhones(12, fine);
  const { mesh } = phones;
  for (const blocker of [{ cup: {} }, { dog: {} }, { speed: 2.6 }, { route: { hike: true } }]) {
    const p = { speed: 1.2, ...blocker };
    phones.choose(p, 0);
    assert.equal(p.phone, null);
  }
  for (const hz of [15, 24, 30, 60, 120])
    for (const s of [0.9, 1, 1.11])
      for (const seat of [true, false]) {
        const rig = new PersonRig({ seed: 2 * s, scale: s, female: s <= 1 });
        const p = { rig, speed: 1.45, v: 0, seat, waiting: true };
        const pose = {
          hip: [0, 0.46, -0.04],
          shoulder: [0, 0.98, -0.1],
          hands: [
            [0.16, 0.59, 0.25],
            [-0.16, 0.59, 0.25]
          ],
          head: [0.14, 0.1],
          foot: [0.13, 0.07, 0.45]
        };
        phones.choose(p, 0.18);
        const dt = 1 / hz;
        let held = 0,
          lit = 0;
        const cut = seat ? 6.8 : 2.4;
        for (let i = 0; i < 8 * hz; i++) {
          const t = i * dt;
          if (t >= cut) {
            if (seat) p.heard = { start: cut, end: cut + 1.05 };
            else {
              p.waiting = false;
              p.v = 1.3;
            }
          }
          const yaw = t * 0.52;
          root.rotation.y = yaw;
          phones.begin();
          const reading = phones.check(p, t, dt);
          if (t >= cut) assert(!reading);
          if (!reading) rig.lookAround(dt);
          if (seat) rig.perch(root, pose);
          else rig.update(dt, 12, -15, yaw, floor);
          phones.add(p, t);
          phones.end();
          assert(rig.pose.every(Number.isFinite));
          if (t >= cut + 0.4) assert(!mesh.visible);
          if (!mesh.visible) continue;
          mesh.getMatrixAt(0, mat);
          assert(Math.abs(mat.determinant() - 1) < 0.001);
          at.setFromMatrixPosition(mat);
          rig.handAt(1, hand);
          rig.headTransform(head, q);
          assert(at.distanceTo(hand) < 0.043);
          metrics.reach = Math.max(metrics.reach, at.distanceTo(head));
          if (held) metrics.speed = Math.max(metrics.speed, prev.distanceTo(at) / dt);
          if (p.phone.lift > 0.98) {
            normal.set(0, 0, -1).transformDirection(mat);
            const angle = normal.angleTo(head.sub(at));
            metrics.worstAngle = Math.max(metrics.worstAngle, angle);
            assert(mesh.geometry.attributes.wake.getX(0) > 0.75);
            lit++;
          }
          prev.copy(at);
          held++;
        }
        assert(lit > hz * 0.4);
        metrics.frames += held;
        metrics.reads++;
        for (const why of [{ dog: {} }, { hold: 1 }, { conversation: {} }, { rig: { pet: {} } }]) {
          for (let n = 0; n < 3 * hz; n++)
            assert(!phones.check({ ...p, waiting: true, seat: true, ...why }, 100 + n * dt, dt));
        }
      }
}
console.log(metrics);
assert(metrics.worstAngle < 0.51);
assert(metrics.speed < 5.9);
