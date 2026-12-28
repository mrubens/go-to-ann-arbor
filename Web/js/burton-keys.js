// Burton's keyboard spans G to C with one missing bass semitone.
// The wooden handles and the position of the touch targets share this
// drawing. Each key corresponds to one casting above the playing cabin.
import { X, Z, BELFRY, FLOOR } from './burton-site.js';

const natural = [0, 2, 4, 5, 7, 9, 11];
const notes = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const bars = [];
for (let pitch = 0, key = 0; pitch <= 53; pitch++) {
  if (pitch === 1) continue;
  const step = (pitch + 7) % 12,
    low = natural.includes(step);
  const u = low ? key++ : key - 0.5;
  bars.push({
    id: bars.length,
    pitch,
    low,
    note: notes[step],
    u,
    x: (u - 15.5) * 0.069,
    y: low ? 0.824 : 0.984,
    z: low ? -2.979 : -3.179
  });
}
export const batons = bars;
export const stops = [0, 5, 17, 29, 41].map((first) => {
  const keys = bars.filter((k) => k.pitch >= first && k.pitch <= first + 12);
  return { keys, x: (keys[0].x + keys.at(-1).x) / 2 };
});
export function atBench({ x, y, z }) {
  return Math.abs(x - X) < 1.13 && Math.abs(y - FLOOR - BELFRY) < 0.42 && z > Z - 2.5 && z < Z - 0.45;
}

// Pivot each stave at its root, including the tenon. Range uploads
// touch only the moving pieces of the shared mesh. Never integrate the
// deformation. Every return stroke ends at the exact original position.
export function actionFor(geometry, spans) {
  const position = geometry.attributes.position;
  const moving = new Map();
  const keys = [];
  const hinge = -3.516;
  function swing(k, a, onMove) {
    const { offset, initial } = keys[k];
    const cos = Math.cos(a),
      sin = Math.sin(a),
      y = BELFRY + bars[k].y;
    for (let i = 0; i < initial.length; i += 3) {
      const dy = initial[i + 1] - y,
        dz = initial[i + 2] - hinge;
      position.array[offset + i + 1] = y + dy * cos - dz * sin;
      position.array[offset + i + 2] = hinge + dy * sin + dz * cos;
    }
    position.addUpdateRange(offset, initial.length);
    if (onMove) {
      const key = bars[k],
        r = key.z - hinge;
      onMove(key, key.y - r * sin, hinge + r * cos, a);
    }
  }
  return {
    name: 'carillon',
    play(k) {
      if (!keys[k]) {
        const [a, b] = spans[k];
        keys[k] = { offset: a * 3, initial: position.array.slice(a * 3, b * 3) };
      }
      moving.set(k, 0);
    },
    step(dt, onMove) {
      if (!moving.size) return;
      for (const [k, age] of moving) {
        const t = age + dt;
        const strike = Math.min(1, t / 0.055);
        const release = Math.min(1, Math.max(0, t - 0.055) / 0.25);
        const a = 0.14 * Math.sin(Math.PI * 0.5 * strike) * (1 - release * release * (3 - 2 * release));
        swing(k, a, onMove);
        if (release === 1) moving.delete(k);
        else moving.set(k, t);
      }
      position.needsUpdate = true;
    }
  };
}
