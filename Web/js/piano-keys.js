// Drawing, touch projection and the sounding strings share this scale.
// Local x runs from the open key fronts toward the strings. The player
// faces east, so the bass is at the north end (small z).
import { CENTRE, FLOOR, STAGE } from './hill-site.js';

export const BACK = -4.586,
  WIDTH = 0.0266;
const names = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const keys = [];
let naturals = 0;
for (let pitch = 21; pitch <= 108; pitch++) {
  const name = names[pitch % 12];
  const black = name.endsWith('♯');
  const z = 36.32 + (naturals - 26 + (black ? 0 : 0.5)) * WIDTH;
  if (!black) naturals++;
  keys.push({
    id: pitch - 21,
    pitch,
    name,
    note: name + (Math.floor(pitch / 12) - 1),
    black,
    z,
    front: black ? -4.698 : -4.762,
    top: STAGE + (black ? 0.765 : 0.749),
    width: black ? 0.015 : WIDTH - 0.00085
  });
}

// Each stop includes its upper tonic. The extra stop at the left
// includes A0 through B0, which sit below the seven complete octaves.
export const octaves = [21, 24, 36, 48, 60, 72, 84, 96].map((first) => {
  const range = keys.filter((k) => k.pitch >= first && k.pitch <= first + 12);
  let i = 0;
  const controls = range.map((key) => ({
    key,
    letter: key.black ? 'WERTYUI'[i - 1] : 'ASDFGHJK'[i++]
  }));
  return { controls, z: (range[0].z + range.at(-1).z) * 0.5, label: range[0].note + ' – ' + range.at(-1).note };
});

export function atPiano({ x, y, z }) {
  return Math.abs(x - (CENTRE - 5.38)) < 0.94 && Math.abs(z - 36.32) < 1.32 && Math.abs(y - FLOOR - STAGE) < 0.44;
}

// A light tap must still bottom out even if both input events fell
// between frames. Once a key is at rest, stop touching the vertex buffer.
export function pianoAction(geometry, spans) {
  const { position, color } = geometry.attributes;
  const held = new Set(),
    moving = new Map(),
    originals = [];
  function rock(key, depth) {
    const [start, end] = spans[key.id];
    const { slice, finish } = (originals[key.id] ??= {
      slice: position.array.slice(start * 3, end * 3),
      finish: color.array.slice(start * 3, end * 3)
    });
    const pivot = BACK + 0.12;
    const angle = (depth * (key.black ? 0.008 : 0.01)) / (pivot - key.front);
    const c = Math.cos(angle),
      s = Math.sin(angle);
    for (let i = 0; i < slice.length; i += 3) {
      const dx = slice[i] - pivot,
        dy = slice[i + 1] - key.top;
      position.array[start * 3 + i] = pivot + dx * c - dy * s;
      position.array[start * 3 + i + 1] = key.top + dx * s + dy * c;
      // Tint the key itself. A flat overlay on a natural would also
      // light half the neighbouring sharp, especially near the rim.
      const t = depth * (0.28 + (0.72 * (BACK - slice[i])) / (BACK - key.front));
      color.array[start * 3 + i] = finish[i] * (1 + (key.black ? 31 : 0.2) * t);
      color.array[start * 3 + i + 1] = finish[i + 1] * (1 + (key.black ? 12 : -0.39) * t);
      color.array[start * 3 + i + 2] = finish[i + 2] * (1 - 0.97 * t);
    }
    position.addUpdateRange(start * 3, slice.length);
    color.addUpdateRange(start * 3, slice.length);
  }
  return {
    name: 'piano',
    down(key) {
      if (held.has(key)) return;
      held.add(key);
      const depth = moving.get(key)?.depth ?? 0;
      moving.set(key, { depth, striking: true });
    },
    up(key) {
      held.delete(key);
    },
    step(dt, paint) {
      let dirty = false;
      for (const [key, k] of moving) {
        const before = k.depth;
        if (k.striking) {
          k.depth = Math.min(1, before + dt / 0.034);
          if (k.depth === 1) k.striking = false;
        } else if (!held.has(key)) k.depth = Math.max(0, before - dt / 0.082);
        if (!k.depth && !k.striking) moving.delete(key);
        if (before === k.depth) continue;
        const depth = k.depth * k.depth * (3 - 2 * k.depth);
        rock(key, depth);
        paint?.(key, depth);
        dirty = true;
      }
      if (dirty) position.needsUpdate = color.needsUpdate = true;
    },
    reset() {
      held.clear();
      if (!moving.size) return;
      for (const key of moving.keys()) rock(key, 0);
      moving.clear();
      position.needsUpdate = color.needsUpdate = true;
    }
  };
}
