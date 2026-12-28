// Coordinates in city metres. North is -z. Keep the terrain worker
// independent of Three, drawing code and the rest of the landmark data.
export const DIAG = { x: 838.5, z: 338.56, nx: 0, nz: -1 };
export const UGLI = { x: 927.5, z: 406.5, nx: 0, nz: -1 };
export const LAW_FLOOR = 40.432;
export const HATCHER = 42.1,
  SHAPIRO = 40.13,
  BRIDGE = 48.3;

export const rect = (x0, z0, x1, z1) => [x0, z0, x1, z0, x1, z1, x0, z1];

// Keep all three mapped picnic tables beside the library. The two
// nearest ones otherwise sit halfway inside the extended atrium.
export function campusFixture(x, z) {
  if (x === 930.7 && z === 412.4) return [x, z, 934.7, 403.2, 0];
  if (x === 937.2 && z === 418) return [x, z, 938.5, 403.2, 0];
  if (x === 939.5 && z === 421.9) return [x, z, 942.3, 403.2, 0];
}

// Posts on the old walks now fall inside Biological Sciences. Keep
// their lamp, pool of light and collision together by the new walks.
export function museumPost(x, z) {
  if (x < 1098 || x > 1211 || z < 45 || z > 103) return;
  if (x === 1154.2 && z === 101.9) return [1158.4, 106.9];
  if (x === 1109.5 && z === 87.7) return [1107.8, 97.6];
  if (x === 1107.4 && z === 71.9) return [1085.7, 65.2];
  if (x === 1099.7 && z === 59.5) return [1097.9, 46.8];
  if (x === 1161.3 && z === 63.2) return [1163.6, 59.4];
  if (x === 1168.8 && z === 68.3) return [1172.7, 56.1];
  if (x === 1180.7 && z === 58.5) return [1181.9, 54.2];
  if (x === 1209.1 && z === 46.3) return [1206.8, 40.7];
}

// Pads end just outside the entry steps. Leave the path below
// the bridge and the hill up to the Diag at their existing grades.
const pads = [
  [1135, 99, 1161, 106, 43.42], // Museum of Natural History, level plaza
  [1149, 59, 1156, 69, 43.42],
  [1092, 69, 1145, 99, 43.42], // West Atrium and Darwin's Café
  // The hill under the east stacks pokes through the parquet. Only
  // cut the high side. Raising the west end would lift the Quad paths.
  [703.84, 636.41, 780.16, 651.59, LAW_FLOOR - 0.18, true],
  [737, 623, 747, 631, 39.4], // Law Quad steps
  [737.5, 538.5, 742.5, 554, 39.29], // Lawyers Club walk
  [599.3, 487, 606.8, 498, 40.51], // foot of Michigan Union's State Street steps
  [562.2, 450.2, 573.8, 461.1, 39.34], // plaza level of the north entrance
  [669, 299.9, 678, 340, 40.35], // Angell Hall, base of State Street steps
  [822, 336, 855, 355, HATCHER],
  [904, 405, 937, 432, SHAPIRO]
];
export function gradeCampus({ x0, z0, step, cols, rows, heights }, pins) {
  const margin = 7;
  for (const [xMin, zMin, xMax, zMax, floor, cutOnly] of pads) {
    const pad = Math.min(step, 3.5);
    const i0 = Math.max(0, Math.floor((xMin - pad - margin - x0) / step)),
      i1 = Math.min(cols - 1, Math.ceil((xMax + pad + margin - x0) / step));
    const j0 = Math.max(0, Math.floor((zMin - pad - margin - z0) / step)),
      j1 = Math.min(rows - 1, Math.ceil((zMax + pad + margin - z0) / step));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = x0 + i * step,
          z = z0 + j * step,
          k = j * cols + i;
        const d = Math.max(xMin - x, x - xMax, zMin - z, z - zMax) - pad;
        if (d >= margin || (cutOnly && heights[k] <= floor - 0.31)) continue;
        if (d <= 0) pins?.push(k);
        const t = Math.max(0, d / margin),
          y = floor - 0.31;
        heights[k] = y + (heights[k] - y) * t * t * (3 - 2 * t);
      }
  }
}
