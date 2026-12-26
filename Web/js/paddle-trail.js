// Sample the same transforms that draw the blades. A stroke belongs
// to a single boat, even when several paddles share one instanced mesh.
import * as THREE from 'three/webgpu';
import { riverDepth, waterLevel } from './terrain.js';
import { PEDAL_WHEEL } from './pedal-boat.js';

const bladePair = () =>
  Array.from({ length: 2 }, () => ({
    last: new THREE.Vector3(),
    pole: null,
    ready: false,
    wet: false,
    film: 0,
    carry: 0
  }));
const fan = Array.from({ length: PEDAL_WHEEL.blades }, (_, i) => {
  const a = (i * 2 * Math.PI) / PEDAL_WHEEL.blades;
  return new THREE.Vector3(0, PEDAL_WHEEL.radius * Math.cos(a), PEDAL_WHEEL.radius * Math.sin(a));
});

export function paddleTrail(drop, ring, toss, crossings) {
  const player = bladePair(),
    crews = new WeakMap();
  const tip = new THREE.Vector3(),
    speed = new THREE.Vector3();
  function dip(a, dt, fleet) {
    speed.subVectors(tip, a.last).multiplyScalar(1 / dt);
    a.last.copy(tip);
    const level = waterLevel(tip.x, tip.z);
    if (level == null || riverDepth(tip.x, tip.z) < 0.025) {
      a.ready = false;
      return;
    }
    const wet = tip.y < level + (a.wet ? 0.012 : -0.012);
    if (!a.ready || dt > 0.12 || speed.lengthSq() > 24 * 24) {
      a.ready = true;
      a.wet = tip.y < level;
      a.film = a.carry = 0;
      return;
    }
    const crossing = a.wet !== wet;
    a.wet = wet;
    if (crossing) {
      const power = Math.min(1, Math.abs(speed.y) * 0.24) * (fleet ? 0.68 : 1);
      a.film = wet ? 0 : power;
      a.carry = 0;
      if (power <= 0.1) return;
      // The tip can already be well below the surface at 30 fps.
      tip.addScaledVector(speed, -THREE.MathUtils.clamp((tip.y - level) / speed.y, 0, dt));
      a.carry = power * (wet ? 23 : 14);
      if (fleet) crossings.push(tip.x, tip.z, power);
      ring(tip.x, level, tip.z, 0.05, 0.235, 0.62, 0.23 * power);
    } else if (a.film > 0.02) {
      const next = a.film * Math.exp(-dt * 9);
      a.carry += (a.film - next) * 20;
      a.film = next;
    } else return;
    while (a.carry >= 1) {
      a.carry--;
      const d = drop(),
        spread = crossing ? 0.066 : 0.033;
      const f = crossing ? 0.12 : 0.11 + toss() * 0.25;
      d.x = tip.x + (toss() - 0.5) * spread * 2;
      d.y = crossing ? level + 0.024 : tip.y;
      d.z = tip.z + (toss() - 0.5) * spread * 2;
      d.vx = speed.x * f + (toss() - 0.5) * spread * 28;
      d.vz = speed.z * f + (toss() - 0.5) * spread * 28;
      d.vy = crossing ? 0.46 + toss() * 1.75 : speed.y * f * 0.5 - 0.28;
      d.r = 0.0023 + toss() * (crossing ? 0.006 : 0.0034);
      d.streak = 0.007 + toss() * 0.007;
      d.age = 0;
      d.life = 1.1;
      d.floor = level;
    }
  }

  // Follow all eight boards. At the trailing edge of the wheel a
  // rising board sheds a little water out from under the curved cover.
  function wheel(track, matrix, phase, dt, continuous) {
    const rate = (phase - track.phase) / dt;
    track.phase = phase;
    const e = matrix.elements,
      level = waterLevel(e[12], e[14]);
    if (level == null) {
      track.ready = false;
      return;
    }
    for (let i = 0; i < fan.length; i++) {
      tip.copy(fan[i]).applyMatrix4(matrix);
      const wet = tip.y < level,
        emerged = track.wet[i] && !wet;
      track.wet[i] = wet;
      if (!emerged || !continuous || !track.ready || Math.abs(rate) < 0.4 || Math.abs(rate) > 8) continue;
      if (riverDepth(tip.x, tip.z) < 0.1) continue;
      const sign = Math.sign(rate),
        power = Math.min(1, Math.abs(rate) / 4);
      const sideX = e[0],
        sideZ = e[2];
      if (track !== playerWheel) crossings.push(tip.x, tip.z, 0.58 * power);
      ring(tip.x, level, tip.z, 0.135, 0.31, 0.94, 0.18 * power, Math.atan2(sideX, sideZ), 1.85);
      for (let j = 0; j < Math.ceil(15 * power); j++) {
        const d = drop(0.009),
          x = (toss() * 2 - 1) * PEDAL_WHEEL.halfWidth;
        const back = -sign * (0.32 + toss() * 0.98) * power,
          out = x * (1 + toss());
        d.x = tip.x + sideX * x;
        d.z = tip.z + sideZ * x;
        d.y = level + 0.02;
        d.vx = -back * sideZ + out * sideX;
        d.vz = back * sideX + out * sideZ;
        d.vy = (0.75 + toss() * 0.86) * power;
        d.floor = level;
        d.r = 0.003 + toss() * 0.005;
        d.life = 0.54;
        d.age = 0;
      }
    }
    track.ready = true;
  }
  const playerWheel = { wet: [] },
    spin = new THREE.Matrix4();
  function paddle(k, dt) {
    if (dt <= 0) return;
    const moving = k && !k.beached && k.strokeAmp > 0.02;
    const shaft = moving && k.boat === 'kayak' ? k.paddle : null;
    if (shaft) shaft.updateWorldMatrix(true, false);
    for (let i = 0; i < 2; i++) {
      const a = player[i];
      const blade = moving && k.open?.blades?.[i];
      const pole = shaft || blade?.object;
      if (pole !== a.pole) {
        a.pole = pole;
        a.ready = false;
      }
      if (!pole) continue;
      if (shaft) tip.set(i ? 1.24 : -1.24, 0, 0.01).applyMatrix4(shaft.matrixWorld);
      else pole.localToWorld(tip.copy(blade.tip));
      dip(a, dt, false);
    }
    if (moving && k.boat === 'paddleboat' && k.pedalBoat) {
      const { group, move } = k.pedalBoat;
      group.updateWorldMatrix(true, false);
      wheel(playerWheel, spin.multiplyMatrices(group.matrixWorld, move.wheel), k.stroke, dt, dt <= 0.12);
    } else playerWheel.ready = false;
  }

  function fleetStroke(boat, matrix, dt, time) {
    if (dt <= 0) return;
    let track = crews.get(boat);
    if (!track) {
      track = boat.pedal ? { wet: [] } : { blades: bladePair() };
      crews.set(boat, track);
    }
    // On re-entering view, discard water from the last visible stroke.
    const continuous = dt <= 0.12 && Math.abs(time - track.time - dt) < 0.0001;
    track.time = time;
    if (boat.pedal) return wheel(track, matrix, boat.stroke, dt, continuous);
    for (let i = 0; i < 2; i++) {
      const a = track.blades[i];
      if (!continuous) a.ready = false;
      tip.set(i ? 1.27 : -1.27, 0, 0).applyMatrix4(matrix);
      dip(a, dt, true);
    }
  }
  return { paddle, fleetStroke };
}
