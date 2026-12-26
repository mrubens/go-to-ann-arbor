// A paddling bird pushes out a wavelet with each kick. A landing
// also throws droplets and briefly leaves a narrow strip of wash.
// Use the river's existing normals so each crest catches the light,
// including in reflections. Paddling and swimming have priority.
import { waterLevel } from './terrain.js';
import { paddlePhase } from './bird-steps.js';

const empty = [];
export function waterfowlTrail(ripples, drop, ring, random, crossings = []) {
  const slots = ripples.map(() => ({ age: Infinity, held: false }));
  const tracks = new WeakMap();

  function disturb(x, z, strength, distance) {
    let best = null;
    for (const slot of slots) {
      if (slot.held) continue;
      if (!best || slot.age > best.age) best = slot;
    }
    if (!best) return;
    const priority = strength > 0.5 || distance < best.distance * 0.38;
    if (best.age < (priority ? 0.3 : 1.12)) return;
    best.x = x;
    best.z = z;
    best.age = 0;
    best.strength = strength;
    best.distance = distance;
  }

  function scatter(b, level, scale, landing) {
    const s = Math.sin(b.heading),
      c = Math.cos(b.heading);
    ring(b.x, level, b.z, 0.12 * scale, 0.35 * scale, 0.96, 0.45, b.heading, 1.65);
    for (let i = 0; i < 14 * scale; i++) {
      const d = drop(0.013);
      const side = i % 2 ? 1 : -1,
        along = (random() - 0.5) * 0.23 * scale;
      const across = side * (0.04 + 0.05 * random()) * scale;
      const out = side * (0.38 + random() * 0.65) * scale;
      const v = landing ? random() * 0.63 : -random() * 1.35;
      d.x = b.x + c * across + s * along;
      d.y = level + 0.018;
      d.z = b.z - s * across + c * along;
      d.vx = c * out + s * v;
      d.vy = (0.62 + random() * 1.06) * scale;
      d.vz = -s * out + c * v;
      d.floor = level;
      d.age = 0;
      d.life = 0.65;
      d.r = (0.003 + random() * 0.005) * scale;
    }
  }

  return (birds, camera, dt, strokes) => {
    if (dt <= 0) return;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      // The controller and swimmer have already written this frame.
      slot.held = strokes?.[i]?.age < 4;
      slot.age = slot.held ? Infinity : slot.age + dt;
    }
    // Kayakers and the Gallup fleet use whatever slots are left after
    // the player's stroke. Drain even when the birds aren't loaded.
    for (let i = 0; i < crossings.length; i += 3) {
      const x = crossings[i], z = crossings[i + 1];
      disturb(x, z, crossings[i + 2], (camera.x - x) ** 2 + (camera.z - z) ** 2);
    }
    crossings.length = 0;
    for (const b of birds ?? empty) {
      const d2 = (camera.x - b.x) ** 2 + (camera.z - b.z) ** 2;
      if (d2 > 38 ** 2 || (b.mode !== 'water' && b.mode !== 'air')) {
        tracks.delete(b);
        continue;
      }
      const wet = b.mode === 'water',
        dip = b.p.dabble > 0.45;
      const beat = Math.floor((paddlePhase(b.p) - 0.9) / Math.PI);
      const tr = tracks.get(b);
      if (!tr) {
        tracks.set(b, { wet, dip, beat });
        continue;
      }
      const changed = wet !== tr.wet;
      const kick = beat !== tr.beat && b.p.paddle > 0.25;
      if (changed || (wet && (kick || dip !== tr.dip))) {
        const scale = b.scale * (b.kind === 'goose' ? 1.34 : 0.91);
        const level = waterLevel(b.x, b.z);
        if (level != null && (wet || b.flight?.t <= 0.15)) {
          const at = changed ? 0 : (dip !== tr.dip ? 0.26 : -0.135) * scale;
          const across = !changed && kick ? (beat % 2 ? -0.06 : 0.06) * scale : 0;
          const s = Math.sin(b.heading),
            c = Math.cos(b.heading);
          disturb(b.x + s * at + c * across, b.z + c * at - s * across, (changed ? 0.73 : 0.34) * scale, d2);
          if (changed) scatter(b, level, scale, wet);
        }
      }
      tr.wet = wet;
      tr.beat = beat;
      tr.dip = dip;
    }
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      if (slot.held) continue;
      const v = ripples[i].value;
      if (slot.age < 1.92) {
        const fade = Math.min(1, slot.age * 11, (1.92 - slot.age) * 2.4);
        v.set(slot.x, slot.z, slot.age, slot.strength * fade);
      } else v.w = 0;
    }
  };
}
