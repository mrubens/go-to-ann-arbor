// Platform wall of the Michigan Central depot, looking east along the
// tracks. Positive v points toward Depot St and the parking across it.
const length = Math.hypot(28.5, 14);
export const depotWall = { ax: 509, az: -858, tx: 28.5 / length, tz: 14 / length };
const { ax, az, tx, tz } = depotWall;
export const depotPlan = (u, v) => [ax + tx * u - tz * v, az + tz * u + tx * v];

const ramp = n => Math.min(1, Math.max(0, n));

// Cut the back row into the foot of the hill. Set a slight crossfall
// toward the street, following the rise of Depot at either end. Feather
// back into the bank below the houses, away from the road and overpass.
export function gradeDepotLot({ x0, z0, step, cols, rows, heights }) {
  const left = Math.max(0, Math.floor((471 - x0) / step));
  const right = Math.min(cols - 1, Math.ceil((590 - x0) / step));
  const begin = Math.max(0, Math.floor((-852 - z0) / step));
  const end = Math.min(rows - 1, Math.ceil((-769 - z0) / step));
  for (let j = begin; j <= end; ++j) for (let i = left; i <= right; ++i) {
    const x = x0 + i * step - ax, z = z0 + j * step - az;
    const u = x * tx + z * tz, v = z * tx - x * tz;
    const bank = 37 + 3 * ramp((u - 53) / 15);
    // The uphill end meets High St at an angle. Finish the transition
    // below its roadside rail, leaving the road bench at survey grade.
    const toHigh = ramp((-783 - (az + z)) / 8);
    const blend = ramp((u + 13) / 11) * ramp((98 - u) / 10)
      * ramp((v - 19) / 3) * Math.min(toHigh, 1 - ramp((v - bank) / 10) ** 2);
    if (!blend) continue;
    const y = 8.86 + .014 * (v - 21) - .54 * ramp((14 - u) / 14)
      + .19 * ramp((u - 47) / 17) + .033 * Math.max(0, u - 64) + .023 * Math.max(0, u - 80);
    const k = j * cols + i;
    heights[k] += (y - heights[k]) * blend;
  }
}
