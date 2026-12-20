// The River Street lot bends around the north approach to Broadway.
// The last row was draped up the bank beside the bridge. Move the elbow
// towards the open field, keeping both rows and their connecting aisle.
const x = 541.7, z = -909.4; // north end of the span
const length = Math.hypot(95.4, 66.7);
const east = 95.4 / length, north = 66.7 / length;

export function fitRiverLot(ring) {
  for (const p of ring) {
    if (p.x < 500) continue;
    const shift = p.x < 520 ? 10 : 13;
    p.x -= north * shift;
    p.z -= east * shift;
  }
}

const ramp = t => Math.min(1, Math.max(0, t));

// Grade the strip at the foot of the bank on the survey grid before
// triangulation. Asphalt, paint, parked cars and physics share the slope.
// Measure along and out from Broadway so the road keeps its own grade.
export function gradeRiverLot({ x0, z0, step, cols, rows, heights }) {
  const firstX = Math.max(0, Math.floor((435 - x0) / step));
  const lastX = Math.min(cols - 1, Math.ceil((610 - x0) / step));
  const firstZ = Math.max(0, Math.floor((-1030 - z0) / step));
  const lastZ = Math.min(rows - 1, Math.ceil((-878 - z0) / step));
  for (let j = firstZ; j <= lastZ; j++) for (let i = firstX; i <= lastX; i++) {
    const dx = x0 + i * step - x, dz = z0 + j * step - z;
    const along = east * dx - north * dz, out = -north * dx - east * dz;
    const blend = ramp((along + 64) / 26) * ramp((88 - along) / 20)
      * ramp((out - 16) / 7) * ramp((79 - out) / 19);
    if (!blend) continue;
    const index = j * cols + i;
    const h = 8.8 + .003 * along - .027 * (out - 26);
    heights[index] += (h - heights[index]) * blend;
  }
}
