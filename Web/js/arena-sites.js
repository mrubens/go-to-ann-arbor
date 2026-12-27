import { rinkWidth, rinkLength, rinkCorner } from './hockey-rink.js';

// City metres. The loading lanes miss the goal frames at Yost and
// the two curbs and adjoining buildings on the north side of Crisler.
export const YOST = { x: 607.75, z: 1341.5, level: 25.43, gate: 604.25, half: 4.25, state: 1340, stateHalf: 5.25 };
export const CRISLER = { x: 142.5, z: 1623, level: 36.72, north: 139, south: 142.5, half: 5.25 };

// Keep the covered floors, ice and access lanes clear of lawn tufts.
export const yostFloor = [582.5, 1284, 633, 1284, 633, 1390, 582.5, 1390];
const { x, z } = CRISLER;
export const crislerFloor = [
  x - 50,
  z - 32,
  x - 24,
  z - 63,
  x + 24,
  z - 63,
  x + 50,
  z - 32,
  x + 50,
  z + 32,
  x + 24,
  z + 63,
  x - 24,
  z + 63,
  x - 50,
  z + 32
];
export const serviceDrives = [
  [600, 1250, 608.5, 1250, 608.5, 1284, 600, 1284],
  [600, 1390, 608.5, 1390, 608.5, 1425, 600, 1425],
  [633, 1334.75, 640, 1334.75, 640, 1345.25, 633, 1345.25]
];

// Level the playing areas in the same height field as the wheels and
// contact shadows. Lose the change in grade under the stands. On the
// north approach to Crisler the drive slopes up from the street.
export function gradeArenas({ x0, z0, step, cols, rows, heights }) {
  const pins = [];
  for (const site of [YOST, CRISLER]) {
    const west = Math.max(0, Math.floor((site.x - 50 - x0) / step));
    const east = Math.min(cols - 1, Math.ceil((site.x + 50 - x0) / step));
    const north = Math.max(0, Math.floor((site.z - 72 - z0) / step));
    const south = Math.min(rows - 1, Math.ceil((site.z + 72 - z0) / step));
    for (let j = north; j <= south; j++)
      for (let i = west; i <= east; i++) {
        const u = Math.abs(x0 + i * step - site.x),
          v = z0 + j * step - site.z;
        const k = i + j * cols;
        // Keep the edge samples when simplifying the ground on phones.
        // Losing a single one can bring the lawn up through the ice.
        const lane = Math.abs(x0 + i * step - CRISLER.north);
        if (site === YOST ? u < 22 && Math.abs(v) < 49 : (u < 28 && Math.abs(v) < 22) || (u < 13 && Math.abs(v) < 64)) pins.push(k);
        const edge = site === YOST ? Math.max(u - 21, Math.abs(v) - 43) : Math.max((u - 29) * 0.95, -v - 30, v - 33);
        const t = Math.max(0, edge / (site === YOST ? 7 : 14));
        if (t < 1) heights[k] = site.level + (heights[k] - site.level) * t * t * (3 - 2 * t);
        if (site === CRISLER && lane < 19 && v < -18 && v > -70) {
          // Four metres up from the north lot. Ease over the full run
          // so a fast car stays on the ground as it reaches the court.
          const p = Math.min(1, (-v - 18) / 50);
          const road = site.level + (32.27 - site.level) * p * p * (3 - 2 * p);
          heights[k] = road + (heights[k] - road) * Math.max(0, (lane - 11) / 8);
        }
      }
  }
  return pins;
}

export function arenaApproach(x, z) {
  return (
    (Math.abs(x - YOST.gate) < YOST.half + 2 && z > 1248 && z < 1448) ||
    (Math.abs(x - CRISLER.north) < CRISLER.half + 2.8 && z > 1510 && z < 1563) ||
    (Math.abs(x - CRISLER.south) < CRISLER.half + 1.7 && z > 1682 && z < 1718)
  );
}

// Fade the sky light into the house lights across the opening. Only
// consider floor level so a helicopter over the roof sees the normal sky.
export function arenaLight({ x, y, z }) {
  if (!arenaSurface(x, z, y)) return 0;
  const edge = x > 500 ? Math.min(z - 1284, 1390 - z, 633 - x, x - 582.5) : Math.min(z - 1561, 1685 - z);
  const t = Math.min(1, edge / 7);
  return t * t * (3 - 2 * t);
}

// Same rounded corners as the boards. Keep winter traction even with
// the July sun outside, and the court and the covered approaches dry.
export function arenaSurface(x, z, y) {
  if (z < 1284 || z > 1685) return null;
  if (x > 582.5 && x < 633 && z < 1390 && !(y > YOST.level + 5)) {
    const u = Math.max(0, Math.abs(x - YOST.x) - (rinkWidth - rinkCorner));
    const v = Math.max(0, Math.abs(z - YOST.z) - (rinkLength - rinkCorner));
    return u * u + v * v < rinkCorner * rinkCorner ? 'ice' : 'floor';
  }
  if (z > 1561 && x > 93 && x < 192 && !(y > CRISLER.level + 5)) {
    const u = (x - CRISLER.x) / 47,
      v = (z - CRISLER.z) / 61;
    if (u * u + v * v <= 1 || Math.abs(x - (v < 0 ? CRISLER.north : CRISLER.south)) < CRISLER.half) return 'floor';
  }
  return null;
}
