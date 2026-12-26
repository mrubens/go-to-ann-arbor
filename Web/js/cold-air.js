// Short wisps of condensation on cold days. The skid renderer already
// moves textured air with the street wind, so this only supplies sources.
import * as THREE from 'three/webgpu';
import { outdoorTemperature } from './outdoor-clothes.js';
import { BODY_SPECS } from './cars.js';
import { ballAtMouth } from './dog-fetch.js';
import { tailpipeY } from './nos-flame.js';

const smooth = THREE.MathUtils.smoothstep;
const TICK = 1 / 12;
const TAU = 2 * Math.PI;

export function createColdAir(beginPuff, random) {
  const mouth = new THREE.Vector3(),
    jet = new THREE.Vector3(),
    turn = new THREE.Quaternion();
  const chassis = new THREE.Matrix4(),
    rotation = new THREE.Euler(0, 0, 0, 'YXZ');
  let carry = 0,
    time = 0,
    intensity = 0,
    issued = 0;

  // Give the water vapour a little momentum out of the mouth or pipe.
  // After release the source keeps going and the street wind takes over.
  function puff(scale, k, pipe = false) {
    const s = beginPuff();
    s.cold = true;
    s.age = 0;
    s.x = mouth.x;
    s.y = mouth.y;
    s.z = mouth.z;
    s.vx = jet.x + 0.18 * (random() - 0.5);
    s.vz = jet.z + 0.18 * (random() - 0.5);
    s.vy = jet.y + 0.12 + random() * 0.12;
    s.r = (0.088 + random() * 0.045) * scale;
    s.k = k * intensity * (0.8 + random() * 0.3);
    s.life = (pipe ? 0.86 : 0.65) * (0.74 + random() * 0.38 + intensity * 0.23);
    s.grow = pipe ? 5.8 : 4.3;
    issued++;
  }
  function exhale(rig, speed, yaw, weight) {
    // In step with the chest's idle rise. The rig's clock includes its
    // personal offset so people at a crossing breathe at different times.
    const phase = THREE.MathUtils.euclideanModulo(rig.time * 1.7 - Math.PI * 0.5, TAU);
    const rise = Math.sin(phase * 2.05);
    if (phase < 0 || phase > 1.53 || rise <= 0 || !rig.placed) return;
    rig.headTransform(mouth, turn);
    const scale = rig.s;
    jet.set(0, 0.049, 0.124).multiplyScalar(scale).applyQuaternion(turn);
    mouth.add(jet);
    jet.set(0, -0.084, 0.82 + 0.45 * rise).applyQuaternion(turn);
    jet.x += Math.sin(yaw) * speed;
    jet.z += Math.cos(yaw) * speed;
    puff(0.89 * scale, weight * (0.08 + 0.26 * Math.sqrt(rise)));
  }
  function muzzle(dog) {
    const d = dog.rig;
    const phase = (time * 2.65) % TAU;
    if (phase > 1.47 || !d.active || dog.swim) return;
    ballAtMouth(d, mouth);
    jet.set(0, -0.03, 0.69).transformDirection(d.head).multiplyScalar(0.72);
    jet.x += Math.sin(dog.heading) * dog.speed;
    jet.z += Math.cos(dog.heading) * dog.speed;
    puff(Math.min(0.86, d.breed.scale * 0.7), 0.27);
  }
  function idle(frame, spec, speed, weight) {
    if (!spec || !Number.isFinite(spec.zRear)) return;
    const strength = (1 - smooth(Math.abs(speed), 1.4, 6)) * weight;
    if (strength <= 0) return;
    const height = tailpipeY(spec);
    // Inherit only part of the chassis motion. The plume from a departing
    // car lingers at the light and disperses as it accelerates.
    jet
      .set(0, 0.025, -1)
      .transformDirection(frame)
      .multiplyScalar(1.13 + random() * 0.48 - speed * 0.46);
    for (let x = -0.5; x <= 0.5; x++) {
      mouth.set(x, height, spec.zRear - 0.018).applyMatrix4(frame);
      puff(1.22, strength * 0.33, true);
    }
  }
  return (dt, life, cm, traffic, camera, driving) => {
    intensity = 1 - smooth(outdoorTemperature(life), 13, 41);
    if (intensity <= 0) {
      carry = 0;
      return false;
    }
    time += dt;
    carry += dt;
    if (carry < TICK) return false;
    carry %= TICK;
    issued = 0;
    const mode = cm.activeMode,
      { person, car } = cm.entities,
      dog = cm.dog,
      eye = camera.position;
    if (
      driving &&
      car.bodySpec &&
      car.gears !== false &&
      !car.bike &&
      !car.train &&
      !car.tumble &&
      !car.airborne &&
      !car.burnout &&
      Math.abs(car.speed) < 6
    ) {
      car.chassisPivot.updateWorldMatrix(true, false);
      idle(car.chassisPivot.matrixWorld, car.bodySpec, car.speed, 1);
    }
    const walking = mode === 'person' && !person.riding && !person.onBus && !person.swimming && !person.fallen;
    const walkingDog = dog?.active && !dog.riding && (walking || mode === 'dog');
    const at = walking ? person.position : walkingDog ? dog.position : null;
    if (at && !cm.walkIns?.roomAt(at.x, at.y, at.z)) {
      if ((walking && !cm.viewInside) || (walkingDog && mode === 'dog' && dog.family && dog.owner.led)) {
        exhale(person.rig, person.speed, person.heading, 1);
      }
      if (walkingDog && (mode !== 'dog' || !cm.viewInside)) muzzle(dog);
    }
    // Cap the number of emitters even when the whole intersection stops.
    let people = 0;
    for (const other of traffic.peds) {
      if (!other.placed || other.ragdoll || !other.rig?.placed || !Number.isFinite(other.speed)) continue;
      const d2 = (other.x - eye.x) ** 2 + (other.z - eye.z) ** 2;
      if (d2 > 11 ** 2) continue;
      const start = issued;
      exhale(other.rig, other.speed, other.rig.yaw, 0.8 * (1 - smooth(d2, 6 ** 2, 11 ** 2)));
      if (issued > start && ++people >= 3) break;
    }
    let cars = 0;
    for (const c of traffic.cars) {
      if (!c.edge || c.moto || c.air || c.engine === 'electric' || !(Math.abs(c.speed) < 6)) continue;
      const d2 = (c.x - eye.x) ** 2 + (c.z - eye.z) ** 2;
      if (d2 >= 23 ** 2 || !Number.isFinite(c._gy) || !Number.isFinite(c._tp)) continue;
      // Same 'YXZ' road tilt and suspension as traffic.renderCar.
      rotation.set(c.pitch - c._tp, c.yaw + c.yawOffset, c.roll - c._tr);
      chassis.makeRotationFromEuler(rotation).setPosition(c.x, c._gy, c.z);
      idle(chassis, BODY_SPECS[c.bodyType], c.speed, 0.82 * (1 - smooth(d2, 12 ** 2, 23 ** 2)));
      if (++cars >= 3) break;
    }
    return issued > 0;
  };
}
