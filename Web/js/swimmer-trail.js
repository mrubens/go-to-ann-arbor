import { Vector3 } from 'three/webgpu';
import { riverDepth, riverFlow, waterLevel } from './terrain.js';

// A passing wrist changes the reflection on the water itself. Share
// the six paddle wavelets and the existing spray draw. Only let a few
// droplets clear the surface when a hand actually breaks through.
export function swimmerTrail(drop, random) {
  const last = [new Vector3(), new Vector3()],
    tip = new Vector3(),
    velocity = new Vector3();
  const skimming = [false, false],
    lifted = [false, false];
  const flow = { x: 0, z: 0 },
    sound = { x: 0, y: 0, z: 0, intensity: 0 };
  let live = 0,
    voice = 0,
    lastPerson = null,
    stroke = false,
    idle = 0;

  function scatter(at, y, count, speed) {
    for (let j = 0; j < count; j++) {
      const d = drop(0.011);
      d.x = at.x + (random() - 0.5) * 0.09;
      d.y = y + 0.012 + random() * 0.02;
      d.z = at.z + (random() - 0.5) * 0.09;
      d.vx = velocity.x * 0.21 + (random() - 0.5) * 1.24 * speed;
      d.vz = velocity.z * 0.21 + (random() - 0.5) * 1.24 * speed;
      d.vy = 0.55 + random() * 1.24 * speed;
      d.floor = y;
      d.life = 0.53;
      d.age = 0;
      d.r = 0.0028 + random() * 0.0052;
    }
  }
  return function swim(cm, dt) {
    const { person: p, kayak: pool } = cm.entities;
    if (!p || !pool || (cm.activeMode !== 'person' && cm.activeMode !== 'dog')) {
      lastPerson = null;
      live = voice = 0;
      return;
    }
    voice = Math.max(0, voice - dt);
    const rig = p.rig,
      pos = p.position;
    const y = p.riding || p.onBus || p.fallen || (!p.swimming && !rig.damp?.x) ? null : waterLevel(pos.x, pos.z);
    const depth = y != null && riverDepth(pos.x, pos.z) > 0.08 ? y - pos.y : 0;
    let soundAt = null;
    if (depth > 0.012) {
      const useHands = p.swimming || p.waterStance > 0.27;
      const same = lastPerson === rig && stroke === useHands;
      if (!same) idle = 0;
      for (let i = 0; i < 2; i++) {
        if (useHands) {
          rig.handAt(i, tip);
          const height = tip.y - y;
          const atSurface = height > -0.065;
          velocity.subVectors(tip, last[i]).multiplyScalar(1 / Math.max(0.001, dt));
          // One catch on the reach, no burst on teleport or a pose cut.
          if (same && !skimming[i] && atSurface && height < 0.08 && velocity.lengthSq() < 100) {
            const force = Math.min(1, velocity.length() * 0.2);
            if (force > 0.1) {
              cm.kayakRipple(pool, tip.x, tip.z, 0.28 + 0.43 * force);
              live = 4;
              scatter(tip, y, Math.round(4 + 8 * force), force);
              if (!voice) {
                sound.x = tip.x;
                sound.y = y;
                sound.z = tip.z;
                sound.intensity = 0.105 + 0.085 * force;
                soundAt = sound;
                voice = 0.36;
              }
            }
          }
          skimming[i] = atSurface;
          last[i].copy(tip);
        } else {
          const foot = rig.feet[i];
          if (same && lifted[i] && !foot.swing && depth < 0.74 && Math.abs(p.speed) > 0.25) {
            const force = Math.min(1, Math.abs(p.speed) / 3);
            cm.kayakRipple(pool, foot.px, foot.pz, 0.16 + force * 0.35);
            live = 4;
            if (depth < 0.22 && force > 0.24) {
              tip.set(foot.px, y, foot.pz);
              velocity.set(0, 0, 0);
              scatter(tip, y, 5, force * 0.67);
            }
          }
          lifted[i] = foot.swing;
        }
      }
      if (useHands && Math.abs(p.speed) < 0.66 && (idle -= dt) <= 0) {
        const hand = last[Math.sin(rig.time * 4.2) > 0 ? 0 : 1];
        cm.kayakRipple(pool, hand.x, hand.z, 0.14);
        idle = 0.74;
        live = 4;
      }
      lastPerson = rig;
      stroke = useHands;
    } else lastPerson = null;
    if (live > 0) {
      live -= dt;
      const speed = depth && riverFlow(pos.x, pos.z, flow) ? Math.min(0.22, depth * 0.16) : 0;
      cm.updateRipples(pool, dt, flow.x * speed, flow.z * speed);
    }
    return soundAt;
  };
}
