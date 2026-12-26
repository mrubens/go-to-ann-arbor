import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';

// At Catherine the city's narrow building outline is a walkway over
// Glen, connecting M61 to the high side of the hill by the library.
// Supports and the rolled top of the fence follow the street photo
// on p.29 of the July 2025 Ann Arbor Road Safety Audit.
const WEST = 1025.12,
  EAST = 1122.3,
  TURN = 1036,
  APRON = 1117.5,
  CENTRE = -410.75;
const RADIUS = 1.51;
export const GLEN = 'U-M M61 Glen Structure';
export function glenDoor(a, b, k) {
  if (k !== 1 || a.x < 1022 || b.x < 1022 || (a.z - CENTRE) * (b.z - CENTRE) >= 0) return null;
  const at = (z) => ({ x: a.x + ((b.x - a.x) * (z - a.z)) / (b.z - a.z), z });
  const gap = Math.sign(b.z - a.z) * 1.55;
  return [
    [a, at(CENTRE - gap)],
    [at(CENTRE + gap), b]
  ];
}
export const glenLanding = (x, z, k) => k === 1 && x > WEST - 7 && Math.abs(z - CENTRE) < 3.45;

export function glenWalkZ(x) {
  return x < TURN ? CENTRE + ((x - WEST) * 3.38) / (TURN - WEST) : -407.37 - ((x - TURN) * 0.85) / (EAST - TURN);
}

// The handler and the dog each query their own floor. Keep the
// landing continuous across the two angled ends of the garage opening.
const GRADE = 0.041;
const rise = (x) => Math.max(0, x - APRON) * GRADE;

export function glenHeight(x, z, y) {
  return x >= WEST - 0.23 && x <= EAST && Math.abs(z - glenWalkZ(x)) <= RADIUS ? y + rise(x) : -Infinity;
}

// Built into the existing garage draw. With one shared level there is
// no seam in the walking surface at the opening in the spandrel.
export function addGlenSkywalk({ y, parts, blocks, colliders, buildings, painted, obbOf, lean }) {
  const survey = buildings.find(
    (b) => Math.abs(b.cx - 1070.25) < 1 && Math.abs(b.cz + 408) < 1 && b.maxX - b.minX > 95
  );
  if (survey) blocks.push(survey);
  const concrete = 0xb8afa3,
    lip = 0xd3cabc,
    joint = 0x847d74,
    rib = 0x99938b,
    rail = 0x44484a;
  const box = (x0, x1, y0, y1, z0, z1, colour, slope = 0) => {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    if (slope) {
      g.applyMatrix4(new THREE.Matrix4().makeShear(0, slope, 0, 0, 0, 0));
    }
    parts.push(painted(g.translate((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5), colour));
  };
  for (const [x0, x1] of [
    [WEST, TURN],
    [TURN, APRON],
    [APRON, EAST]
  ]) {
    const first = parts.length;
    const z0 = glenWalkZ(x0),
      z1 = glenWalkZ(x1);
    const slope = (z1 - z0) / (x1 - x0),
      z = (z0 + z1) * 0.5;
    const strip = (d, width, h0, h1, colour) =>
      box(x0, x1, y + h0, y + h1, z + d - width * 0.5, z + d + width * 0.5, colour, slope);
    strip(0, 2 * RADIUS, -0.33, 0, 0xb5afa4);
    for (const d of [-0.65, 0.65]) strip(d, 0.26, -0.72, -0.31, rib);
    const deck = obbOf(x0, z0, x1, z1, (2 * RADIUS) / Math.hypot(1, slope), 0, y - 0.83, y);
    delete deck.thin;
    deck.stepOn = (x, z, feet, mode, step) => feet + step >= y;
    colliders.push(deck);
    const n = Math.round((x1 - x0) / 1.52);
    for (const sign of [-1, 1]) {
      const d = sign * (RADIUS - 0.04);
      strip(d, 0.25, -0.83, 0.39, concrete);
      strip(d, 0.276, 0.39, 0.445, lip);
      strip(d, 0.26, -0.39, -0.355, joint);
      for (const [height, inset] of [
        [0.64, 0],
        [1.1, 0],
        [1.55, 0.035],
        [1.89, 0.179],
        [2.14, 0.43]
      ]) {
        strip(d - sign * inset, 0.036, height - 0.017, height + 0.017, rail);
      }
      colliders.push(obbOf(x0, z0 + d, x1, z1 + d, 0.26, 0, y - 0.83, y + 2.14));
      for (let j = 0; j < n; j++) {
        const x = x0 + ((j + 0.5) * (x1 - x0)) / n,
          z = glenWalkZ(x) + d;
        box(x - 0.026, x + 0.026, y + 0.44, y + 1.54, z - 0.029, z + 0.029, rail);
        const curve = (bottom, top, inset, reach) => {
          const t = sign * (reach - inset),
            h = top - bottom;
          const bar = new THREE.BoxGeometry(0.052, Math.hypot(t, h) + 0.021, 0.058);
          bar.rotateX(Math.atan2(t, h)).translate(x, y + (top + bottom) * 0.5, z - sign * (inset + reach) * 0.5);
          parts.push(painted(bar, rail));
        };
        curve(1.52, 1.89, 0, 0.179);
        curve(1.89, 2.14, 0.179, 0.43);
        if (j % 2 === 0 && !lean) {
          box(x - 0.044, x + 0.044, y + 0.44, y + 0.55, z - 0.054, z + 0.054, rail);
          const seam = z + sign * 0.128;
          box(x - 0.012, x + 0.012, y - 0.824, y + 0.39, seam - 0.006, seam + 0.006, joint);
        }
      }
    }
    if (!lean)
      for (let j = 1; j < n; j += 2) {
        const x = x0 + (j * (x1 - x0)) / n,
          z = glenWalkZ(x);
        box(x - 0.009, x + 0.009, y, y + 0.003, z - 1.35, z + 1.35, joint);
      }

    // A short incline meets the paved path clear of the library wall.
    if (x0 === APRON) {
      const grade = new THREE.Matrix4().makeShear(GRADE, 0, 0, 0, 0, 0).setPosition(0, -APRON * GRADE, 0);
      for (let i = first; i < parts.length; ++i) parts[i].applyMatrix4(grade);
    }
  }
  // Pairs of concrete legs set back from the two curbs. The steep
  // eastern bank meets the deck just beyond the last bent.
  for (const x of [1029, 1036, 1062.6, 1077.7, 1090.7, 1102.8, 1112.1]) {
    const z = glenWalkZ(x);
    const base = Math.min(groundHeight(x, z - 1), groundHeight(x, z + 1)) - 0.5;
    if (y - base <= 1.19) continue;
    box(x - 0.52, x + 0.52, y - 1.19, y - 0.75, z - 1.56, z + 1.56, rib);
    const h = base + (y - 1.19 - base) * 0.46;
    if (y - base > 3) box(x - 0.27, x + 0.27, h - 0.18, h + 0.18, z - 1, z + 1, concrete);
    for (const offset of [-1, 1]) {
      const cz = z + offset;
      box(x - 0.36, x + 0.36, base, y - 1.18, cz - 0.33, cz + 0.33, concrete);
      box(x - 0.392, x + 0.392, y - 1.63, y - 1.17, cz - 0.39, cz + 0.39, rib);
      colliders.push({
        minX: x - 0.36,
        maxX: x + 0.36,
        minZ: cz - 0.33,
        maxZ: cz + 0.33,
        minY: base,
        maxY: y - 0.84,
        thin: true,
        keepsSurvey: true
      });
    }
  }
}
