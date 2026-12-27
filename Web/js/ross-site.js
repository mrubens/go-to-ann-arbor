// Game metres, +x east and +z south. Street and exit align with the
// visitor map, simplified to keep both doors usable with a dog in tow.
// https://michiganross.umich.edu/sites/default/files/media/documents/2025/02/22_ross_walking_tour-web.pdf
// https://www.kpf.com/project/ross-school-of-business
export const TAPPAN = { x: 865.5, z: 756, nx: -1, nz: 0 };
export const MALL = { x: 908, z: 715, nx: 0, nz: -1 };
export const FLOOR = 38.02,
  LANDING = 4.8;
export const STAIR = { x: 878, half: 1.94, start: 753, end: 742.5, count: 30 };

// Measure relative to the sidewalk just north of the canopy. The
// sunken garden immediately south of it is four metres lower. See
// Assets/Tools/study-campus-roofs.py for the survey and sample locations.
export const heights = { auditorium: 11.1, garden: 15.2, tower: 30.5, south: 28.1, low: 10.8 };
export const rect = (x0, z0, x1, z1) => [x0, z0, x1, z0, x1, z1, x0, z1];
export const garden = [
  TAPPAN.x,
  752.5,
  871,
  752.5,
  871,
  735,
  903,
  735,
  903,
  MALL.z,
  913,
  MALL.z,
  913,
  744.5,
  900,
  744.5,
  900,
  793,
  TAPPAN.x,
  793
];

// Keep the two sills at sidewalk level. Cut the high patches under
// the tile, leaving the dip outside the west-facing windows intact.
export function gradeRoss({ x0, z0, step, cols, rows, heights }, pins) {
  const west = Math.max(0, Math.floor((850 - x0) / step)),
    east = Math.min(cols - 1, Math.ceil((925 - x0) / step));
  const north = Math.max(0, Math.floor((697 - z0) / step)),
    south = Math.min(rows - 1, Math.ceil((807 - z0) / step));
  for (let j = north; j <= south; j++)
    for (let i = west; i <= east; i++) {
      const x = x0 + i * step,
        z = z0 + j * step,
        k = j * cols + i;
      const entry = Math.max(855 - x, x - 876, Math.abs(z - TAPPAN.z) - 6);
      // Include the last terrain sample outside each edge. A player
      // arriving at a pin in the lounge must spawn within a step of it.
      const room = Math.max(865.5 - x, x - 913, 715 - z, z - 793) - Math.min(step, 4);
      const overlook = Math.max(852 - x, x - 853, 756 - z, z - 796);
      const southExit = Math.max(853 - x, x - 865, 792 - z, z - 795);
      const edge = Math.min(entry, room, overlook, southExit);
      if (edge >= 7) continue;
      if (edge <= 0) pins?.push(k);
      // Keep the outside strip level up to the rail. With two samples
      // to the next wall, the intervening courtyard remains below it.
      const mix = Math.max(0, Math.min(1, edge / (x < 865.5 && z > 760 ? 3.5 : 7)));
      const target = FLOOR - 0.31;
      heights[k] = target + (heights[k] - target) * mix * mix * (3 - 2 * mix);
    }
}
