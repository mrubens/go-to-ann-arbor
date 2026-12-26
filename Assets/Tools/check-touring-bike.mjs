// node Assets/Tools/check-touring-bike.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { Vector3, Quaternion, Group } = await import('three/webgpu');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { dropBike, updateBikeFall, standBike } = await import('../../Web/js/bike-fall.js');
const { PersonRig, PERSON_BONES: B } = await import('../../Web/js/pedestrians.js');
globalThis.__menorahWatch?.unref();
const v = (...p) => new Vector3(...p);
const { steerBicycle, sizeTouringBike, balanceBicycle, plantBicycleFoot } =
  await import('../../Web/js/player-bicycle.js');

const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), { scene: new Group() });
const bike = cm.createCyclistEntity();
const { bikeFrame: frame, leanPivot: root, headLight, crankPivot, pedals, frontWheel, rearWheel } = bike;
const { steering } = frame;
const rig = new PersonRig({ seed: 4.2, scale: 1, girth: 1, hair: 0.15 });
const pos = (o) => o.getWorldPosition(v());
const q = new Quaternion();
const bone = (b) => rig.boneTransform(b, v(), q);
bike.riderRig = rig;
let count = 0;
for (const scale of [0.76, 0.8, 0.86, 0.92, 0.98, 1, 1.08]) {
  let grip = 0,
    axle = 0,
    foot = 0,
    arm = 0;
  for (const female of [false, true]) {
    rig.applyLook({ seed: 4.2, scale, female });
    sizeTouringBike(bike);
    for (const speed of [-4, 0, 1, 3.8, 5, 8, 15])
      for (const input of [-1, -0.75, -0.25, 0, 0.25, 0.75, 1]) {
        bike.mesh.position.set(226, 2, -165);
        bike.mesh.rotation.y = 1.7;
        root.rotation.z = -input * 0.3;
        const rate = input * 2.15 * Math.sign(speed);
        steerBicycle(frame, input, speed, rate);
        assert.ok(input === 0 ? steering.angle === 0 : steering.angle * input > 0);
        frontWheel.rotation.x = 0.85;
        const fork = frontWheel.getWorldQuaternion(new Quaternion());
        const across = steering.across.clone().transformDirection(root.matrixWorld);
        assert.ok(v(1, 0, 0).applyQuaternion(fork).dot(across) > 0.99999);
        assert.ok(Math.abs(pos(headLight.target).sub(pos(headLight)).normalize().dot(across)) < 0.00001);
        const rear = pos(rearWheel);
        for (let n = 0; n < 20; n++) {
          const phase = n * 0.1 * Math.PI;
          crankPivot.rotation.x = phase;
          for (const p of pedals) p.rotation.x = -phase;
          rig.ride(root, phase, frame, null, n % 2);
          for (let i = 0; i < 2; i++) {
            const s = i ? -1 : 1;
            const target = steering.pivot.localToWorld(v(s * frame.gripHalf, frame.bars.y, frame.bars.z));
            grip = Math.max(grip, rig.handAt(i, v()).distanceTo(target));
            const palm = bone(i ? B.GRIP_R : B.GRIP_L);
            const wrist = v(0, 0.07 * scale, 0)
              .applyQuaternion(q)
              .add(palm);
            axle = Math.max(axle, 1 - v(1, 0, 0).applyQuaternion(q).dot(across));
            arm = Math.max(arm, Math.abs(bone(i ? B.FOREARM_R : B.FOREARM_L).distanceTo(wrist) - 0.255 * scale));
            const ankle = bone(i ? B.FOOT_R : B.FOOT_L);
            const pedal = v(0, -0.06 * scale - 0.012 * root.scale.x, 0.135 * 0.85 * scale)
              .applyQuaternion(q)
              .add(ankle);
            foot = Math.max(foot, pedal.distanceTo(pos(pedals[i])));
          }
          count++;
        }
        assert.ok(pos(rearWheel).distanceTo(rear) < 0.00001);
      }
  }
  assert.ok(
    grip < 0.001 && axle < 1e-5 && foot < 0.001 && arm < 0.001,
    JSON.stringify({ scale, grip, axle, foot, arm })
  );
}
const { createDriverHorn } = await import('../../Web/js/car-horn.js');
for (const hz of [15, 24, 30, 60, 120]) {
  let notes = 0,
    ring = 0,
    brake = 0;
  steerBicycle(frame, 0, 0, 0);
  // One tap, full braking, release. Both levers squeeze towards the grip.
  const horn = createDriverHorn(
    {
      unlock() {},
      honk() {
        notes++;
      }
    },
    {}
  );
  horn.press(bike);
  for (let n = 0; n < hz; n++) {
    steerBicycle(frame, 0.65, 4.5, 1.39, 1 / hz, n < hz / 3 ? 1 : 0);
    rig.ride(root, n / hz, frame);
    for (let i = 0; i < 2; i++) {
      const target = root.localToWorld(steering.grips[i].clone());
      assert.ok(rig.handAt(i, v()).distanceTo(target) < 0.001);
    }
    assert.equal(steering.levers[0].rotation.y, -steering.levers[1].rotation.y);
    brake = Math.max(brake, steering.levers[0].rotation.y);
    ring = Math.max(ring, -steering.striker.rotation.y);
  }
  assert.equal(notes, 1);
  assert.ok(brake > 0.4 && ring > 0.32);
  assert.ok(steering.ring === 0 && steering.brake < 0.0001);
}
const initial = steering.angle;
dropBike({ solidAt: () => false }, bike, 7, 0, 0);
updateBikeFall(bike, false, 0.27);
assert.ok(steering.angle > 0 && steering.angle < initial);
updateBikeFall(bike, false, 0.4);
assert.equal(steering.angle, 0);
standBike(bike);
assert.equal(bike.leanPivot.parent, bike.mesh);
let worstHand = 0,
  worstFoot = 0,
  worstPedal = 0,
  peak = 0,
  stops = 0;
for (const hz of [15, 24, 30, 60, 120])
  for (const scale of [0.76, 0.92, 1, 1.08])
    for (const slope of [-0.09, 0, 0.09])
      for (const step of [-0.095, 0, 0.095])
        for (const phase of [0, 1.4, 2.3, 3.9, 5.4]) {
          bike.mesh.position.set(4213, 6.2, -123);
          bike.mesh.rotation.set(slope, 0, 0);
          bike.leanAngle = 0;
          bike.pedalPhase = phase;
          rig.applyLook({ seed: 4.2, scale });
          const size = sizeTouringBike(bike);
          const ground = {
            getGroundHeight(x, z) {
              return bike.mesh.position.y - Math.tan(slope) * (z - bike.mesh.position.z) + step;
            }
          };
          let previous = null;
          const dt = 1 / hz;
          for (let n = 0; n <= hz; n++) {
            const t = n * dt,
              stopping = t < 0.55;
            bike.speed = stopping ? Math.max(0, 1.65 - 6.5 * t) : (t - 0.55) * 2.5 + 0.1;
            const input = step === 0 ? 0 : Math.sign(step);
            steerBicycle(frame, input, bike.speed, 0, dt, +stopping);
            balanceBicycle(bike, dt, stopping);
            plantBicycleFoot(bike, ground);
            const leg = frame.support.side > 0 ? 0 : 1;
            crankPivot.rotation.x = bike.pedalPhase;
            rig.ride(root, bike.pedalPhase, frame);
            const head = bone(B.HEAD);
            if (previous) peak = Math.max(peak, head.distanceTo(previous) * hz);
            previous = head;
            for (let i = 0; i < 2; i++) {
              const hand = rig.handAt(i, v());
              worstHand = Math.max(worstHand, hand.distanceTo(root.localToWorld(steering.grips[i].clone())));
              const ankle = bone(i ? B.FOOT_R : B.FOOT_L);
              if (i === leg && frame.rest === 1) worstFoot = Math.max(worstFoot, ankle.distanceTo(frame.support.foot));
              if (i !== leg || frame.rest === 0) {
                const p = v(0, -0.06 * scale - 0.012 * size, 0.135 * 0.85 * scale)
                  .applyQuaternion(q)
                  .add(ankle);
                worstPedal = Math.max(worstPedal, p.distanceTo(pos(pedals[i])));
              }
            }
            if (t > 0.4 && t < 0.55) assert.equal(frame.rest, 1);
            if (t >= 0.5 && t < 0.55) assert.ok(frame.support.side * Math.sin(bike.pedalPhase) > 0.85);
            if (t > 0.95) assert.equal(frame.rest, 0);
          }
          stops++;
        }
assert.ok(
  worstHand < 0.001 && worstFoot < 0.001 && worstPedal < 0.001 && peak < 2,
  JSON.stringify({ worstHand, worstFoot, worstPedal, peak })
);
console.log(count, 'steering and reach poses, fall and recovery,', stops, 'stops and starts passed');

// Back a turning bike out of a rack. Once a shoe lands, the actual
// foot bone should stay planted even when the bars turn the other way.
let planted = 0, drift = 0, miss = 0, swingSpeed = 0;
for (const hz of [15, 30, 60, 120]) for (const scale of [.76, .92, 1.08]) {
  rig.applyLook({ seed: 4.2, scale });
  sizeTouringBike(bike);
  for (const grade of [-.09, 0, .09]) {
    const floor = { getGroundHeight: (_, z) => (z + 500) * grade };
    const dt = 1 / hz, previous = [null, null];
    const feet = new Set();
    let yaw = 0, x = 1100, z = -500;
    for (let i = 0; i < 6 * hz; i++) {
      const t = i * dt;
      bike.speed = t < .4 || t > 5.3 ? 0 : -Math.min(1.2, (t - .4) * 3);
      const turn = Math.sin(2 * t);
      yaw += turn * bike.speed * .55 * dt;
      x += bike.speed * dt * Math.sin(yaw);
      z += bike.speed * dt * Math.cos(yaw);
      bike.mesh.position.set(x, floor.getGroundHeight(x, z), z);
      bike.mesh.rotation.set(-Math.atan(grade * Math.cos(yaw)), yaw, 0, 'YXZ');
      balanceBicycle(bike, dt, false);
      steerBicycle(frame, turn, bike.speed, 0, dt);
      plantBicycleFoot(bike, floor);
      rig.ride(root, bike.pedalPhase, frame);
      if (frame.back?.weight !== 1) continue;
      for (const id of [0, 1]) {
        const foot = bone(id ? B.FOOT_R : B.FOOT_L);
        const shoe = frame.back.feet[id], prior = previous[id];
        if (shoe.down) {
          feet.add(id);
          miss = Math.max(miss, Math.abs(foot.y - .08 * scale - floor.getGroundHeight(foot.x, foot.z)));
          if (prior?.down) {
            drift = Math.max(drift, prior.foot.distanceTo(foot));
            planted++;
          }
        }
        if (prior) swingSpeed = Math.max(swingSpeed, prior.foot.distanceTo(foot) * hz);
        previous[id] = { foot, down: shoe.down };
      }
    }
    assert.equal(feet.size, 2);
    assert.equal(frame.back.weight, 0);
    assert.equal(frame.rest, 1);
  }
}
console.log('Walking a bike backwards', { planted, drift, miss, swingSpeed });
assert.ok(planted > 5000 && drift < .002 && miss < .002 && swingSpeed < 5);
