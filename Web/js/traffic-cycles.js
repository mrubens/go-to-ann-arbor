// Riders on the B2B and on city streets use the same drivetrain and
// grip targets as a borrowed bicycle. Only moving parts need new instances.
import * as THREE from 'three/webgpu';
import { createContactShadowMaterial } from './tsl-materials.js';
import { carAttributes } from './cars.js';
import { commuterFrame, PEDALLED } from './cycle-transfer.js';
import { buildMotoWheel, createMotoMaterial, movingCycle } from './motorcycles.js';
import { crankSet, plantFoot, readyPedal, setForkAngle } from './player-bicycle.js';

const { clamp, damp, lerp } = THREE.MathUtils;

function batch(geometry, capacity) {
  carAttributes(geometry, capacity, null);
  const m = new THREE.InstancedMesh(geometry, createMotoMaterial(), capacity);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// Both types have wire spokes. Within each type
// the two tyres match. The chainsets match across both kinds.
export function trafficCycles(counts) {
  const capacity = Math.max(1, counts.bicycle + counts.ebike);
  const frame = PEDALLED.bicycle;
  const { crankPivot, pedals } = crankSet(createMotoMaterial(), frame.bracket, frame.crankLength);
  const cranks = batch(crankPivot.geometry, capacity),
    shoes = batch(pedals[0].geometry, 2 * capacity);
  const foot = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    createContactShadowMaterial({ round: true, foot: true }),
    capacity
  );
  foot.renderOrder = 998;
  const patch = new THREE.Object3D();
  const meshes = [cranks, shoes, foot];
  function build(spec, n) {
    const pair = movingCycle(spec);
    const body = batch(pair.frame, n);
    const fork = batch(pair.fork, n);
    // Same slots as the frame, including the bike's paint and lamps.
    for (const id of ['paintColor', 'carState']) fork.geometry.setAttribute(id, body.geometry.attributes[id]);
    const wheels = batch(buildMotoWheel(spec, true), 2 * n);
    meshes.push(fork, wheels);
    const front = new THREE.Object3D(),
      rear = new THREE.Object3D();
    front.position.set(0, spec.rf, spec.wb / 2);
    rear.position.set(0, spec.rr, -spec.wb / 2);
    const steered = new THREE.Matrix4(),
      m = new THREE.Matrix4();
    function draw(v, root) {
      const { bikeFrame: f, pedalPhase } = v.cycle;
      if (f.rest > 0.74 && !v.riderOff) {
        const s = v.riderRig.s;
        const size = THREE.MathUtils.smoothstep(f.rest, 0.74, 1) * s;
        patch.quaternion.copy(f.support.level);
        patch.position
          .set(0, 0.018 - 0.08 * s, 0.072 * s)
          .applyQuaternion(patch.quaternion)
          .add(f.support.foot);
        patch.scale.set(0.31 * size, 1, 0.56 * size);
        patch.updateMatrix();
        foot.setMatrixAt(foot.count++, patch.matrix);
      }
      const pivot = f.steering.pivot;
      pivot.updateMatrix();
      steered.multiplyMatrices(root.matrix, pivot.matrix);
      fork.setMatrixAt(fork.count++, steered);
      front.rotation.x = rear.rotation.x = v.wheelSpin;
      front.updateMatrix();
      rear.updateMatrix();
      wheels.setMatrixAt(wheels.count++, m.multiplyMatrices(steered, front.matrix));
      wheels.setMatrixAt(wheels.count++, m.multiplyMatrices(root.matrix, rear.matrix));
      crankPivot.rotation.x = pedalPhase;
      for (const p of pedals) p.rotation.x = -pedalPhase;
      crankPivot.updateMatrixWorld();
      cranks.setMatrixAt(cranks.count++, m.multiplyMatrices(root.matrix, crankPivot.matrix));
      for (const p of pedals) shoes.setMatrixAt(shoes.count++, m.multiplyMatrices(root.matrix, p.matrixWorld));
    }
    return { body, draw };
  }
  return { build, meshes };
}

const road = new THREE.Object3D();
export function pedalBike(v, spec, yaw, dt, ground) {
  const cycle = (v.cycle ??= {
    bikeFrame: commuterFrame(spec.name, new THREE.Object3D()),
    pedalPhase: v.wheelSpin,
    cadence: 0,
    effort: 0
  });
  const frame = cycle.bikeFrame;
  const speed = Math.max(0, v.speed);
  cycle.speed = speed;
  const follow = (wheel) => ground(v, v.x + Math.sin(yaw) * wheel, v.z + Math.cos(yaw) * wheel);
  // The four-metre car footprint can straddle the entire approach to a
  // bridge. Fit the tyres to the planks under this bike's short wheelbase.
  const half = spec.wb * 0.5;
  const front = follow(half),
    rear = follow(-half);
  v._tp = Math.atan2(front - rear, spec.wb);
  v._gy = (front + rear) * 0.5;
  v._tr = 0;
  const angle = clamp(Math.atan((spec.wb * v.yawRate) / Math.max(0.95, speed)), -0.73, 0.73);
  setForkAngle(frame, damp(frame.steering.angle, angle, 13, dt));
  // Look into turns. A quick glance over the left shoulder goes with
  // the warning bell, before pulling alongside another trail user.
  const check = v.ride?.passing && v.ride.sinceBell < 0.45;
  const glance = v.ride?.curve?.look ?? angle * 0.68;
  v.riderRig.lookAround(dt, check ? 1.21 : glance, check ? 0.04 : 0);
  frame.steering.brake = damp(frame.steering.brake, clamp(-v.acc * 0.36, 0, 1), 12, dt);
  // Disengage on a descent, under braking or when the rider has come off.
  // On an electric assist the motor takes a little of the work.
  const push = !v.riderOff && v.acc > -0.76 && v._tp > -0.046;
  const assist = spec.name === 'ebike';
  const cadence = push ? Math.min(9.2, speed * (assist ? 1.18 : 1.42)) : 0;
  cycle.cadence = damp(cycle.cadence, cadence, cadence ? 5 : 9, dt);
  cycle.effort = damp(
    cycle.effort,
    push ? clamp((v.acc * 0.36 + v._tp * 4 + 0.14) * (assist ? 0.53 : 1), 0, 1) : 0,
    5,
    dt
  );
  cycle.pedalPhase += cycle.cadence * dt;
  readyPedal(cycle, dt, speed < 0.72 && v.acc < -0.12);
  const lean = lerp(v.roll, -0.084 * frame.support.side, frame.rest);
  frame.counterLean = -lean * 0.23 + Math.sin(cycle.pedalPhase) * cycle.effort * 0.03;
  if (frame.rest) {
    road.position.set(v.x, v._gy, v.z);
    road.rotation.set(-v._tp, yaw, 0, 'YXZ');
    plantFoot(frame, road, 1, v.riderRig.s, (x, z) => ground(v, x, z));
  }
  return lean;
}
