// Barton Nature Area. Metres along the mapped row of piers, then
// towards Barton Pond. The power house is at the southeast end.
const dx = 32.3,
  dz = 53.9;
export const SPAN = Math.hypot(dx, dz);
export const UX = dx / SPAN,
  UZ = dz / SPAN,
  CREST = 16.14,
  POND = 14.36;
export const bartonXZ = (along, across) => [-512.5 + along * UX + across * UZ, -3217.7 + along * UZ - across * UX];

// The two water polygons here are seven metres apart. The river's
// smoothed level grid runs all the way down to the lower pool over
// about 400 m of the upper one. Restore the still surface as far as
// the pond edge, blending back inside the west bank and spillway.
export function bartonWater(x, z, y) {
  if (x < -880 || x > -315 || z < -3500 || z > -3120 || y >= POND) return y;
  const cross = (x + 512.5) * UZ - (z + 3217.7) * UX;
  const west = (x + 523.9) * 0.69 - (z + 3255.1);
  const fraction = Math.min(1, Math.max(0, (cross - 1.5) / 4, (west + 10) / 6));
  return y + (POND - y) * fraction;
}

// The map includes a pair of short footbridges that share a point
// over deep water. They are the upper landing of the canoe portage.
// Split the head at the joint. Start the ramp on the path at the crest.
export const BARTON_DOCK = [
  -551.1, -3268.7, -545.3, -3276.9, 2.8, -550, -3280.3, -545.3, -3276.9, 2.8, -545.3, -3276.9, -540.7, -3273.6, 2.8
];

export const isBartonLanding = (b) => b[0] === 2 && b[4] === -545.3 && b[5] === -3276.9;
export const correctCrossing = (b) => (b[0] === 2 && b[2] === -466.6 && b[3] === -3157.4 ? BARTON_WALK : b);

// Follow the map, rounding the jog past the pond side of the building.
// This is a concrete walk along the dam, with no open channel below.
export function bartonWalk() {
  return [
    [77, 9.2],
    [65, 9.2],
    [62, 8.8],
    [59, 6.7],
    [56, 6.15],
    [-2, 6.15],
    [-4.6, 7.91],
    [-10.5, 8.17]
  ].map((p) => bartonXZ(...p));
}

// The survey loses the abutments where the shoreline mask cuts
// across the top of the bank. Seat the two ends on dry land, including
// the short bends at the head of the stairs and west trail.
export function gradeBarton({ x0, z0, step, cols, rows, heights }) {
  const level = CREST - 0.225;
  for (let j = Math.max(0, Math.ceil((-3260 - z0) / step)); j < rows && z0 + j * step < -3137; j++) {
    const z = z0 + j * step + 3217.7;
    for (let i = Math.max(0, Math.ceil((-543 - x0) / step)); i < cols && x0 + i * step < -439; i++) {
      const x = x0 + i * step + 512.5;
      const u = x * UX + z * UZ,
        v = x * UZ - z * UX;
      // Leave room below the curved aprons for the lower river
      // even where a six-metre triangle spans the whole drop.
      const k = j * cols + i;
      const front = u < 0 ? Math.min(7.2, 4 + (u + 35) * 0.2) : 9;
      const w =
        u < 30
          ? Math.min((u + 38) / 12, (4 - u) / 4, (10 - Math.abs(v - front)) / 5)
          : Math.min((92 - u) / 9, (u - 66.5) / 4, (12 - Math.abs(v - front)) / 6);
      if (w > 0) heights[k] += (level - heights[k]) * Math.min(1, w);
      const toe = Math.min(1, (u + 4.1) / 2.8, (SPAN + 6 - u) / 4, (7.35 - v) / 3.6, (12 + v) / 5);
      if (toe > 0) {
        const bed = 5.24 + Math.max(0, v + 0.55) * 0.69;
        heights[k] += Math.min(0, bed - heights[k]) * toe;
      }
      // The stairs descend the east shoulder to the trail beside
      // the outlet. Keep a dry terrace along the foot of that slope.
      const east = Math.min(1, (u - 70) / 4, (88 - u) / 6, (v + 32) / 8, (6 - v) / 3);
      if (east > 0) {
        const slope = Math.min(level, Math.max(9.16, level + (v - 2.3) * 0.452));
        heights[k] += (slope - heights[k]) * east;
      }
      const outlet = Math.min(1, (u - 55) / 7, (77.2 - u) / 3.2, (-7.1 - v) / 4.8, (26 + v) / 7);
      if (outlet > 0) heights[k] += Math.min(0, 4.76 - heights[k]) * outlet;
    }
  }
}

export const BARTON_WALK = [2, 2.5, ...bartonWalk().flat()];

// Have the footsteps, hiking trail and dirt ribbons meet at the two
// actual ends of the walk. Otherwise the old trail bends down under it.
export function bartonTrail(t) {
  if (t[2] === -507.7 && t[3] === -3221.6) return [...t.slice(0, 2), ...BARTON_WALK.slice(-2), ...t.slice(8)];
  if (t[2] === -465.3 && t[3] === -3155.3) return [...t.slice(0, 2), ...BARTON_WALK.slice(2, 4), ...t.slice(2)];
  return t;
}

// The old end had a bench in the rail. Sit looking across the pond.
export function bartonBench(x, z) {
  if (x === -511.6 && z === -3229.7) return [x, z, ...bartonXZ(-15.2, 6.26), Math.atan2(UZ, -UX)];
}

export const BOOMS = [
  { start: -6, run: 82, drop: 12, sag: 15 },
  { start: -16, run: 112, drop: -16, sag: -27 }
];
export const sections = 24;
const offset = (line, t) => line.drop + line.sag * t * (1 - t);
export function boomPoint(line, j) {
  const t = j / sections;
  return [line.start + line.run * t, offset(line, t)];
}

// Avoid choosing a launch point between a floating boom and the dam.
export function insideBoom(x, z) {
  if (x < -555 || x > -432 || z < -3252 || z > -3124) return false;
  const u = x + 512.5,
    v = z + 3217.7;
  const s = u * UX + v * UZ,
    r = v * UX - u * UZ;
  const line = BOOMS[r > 0 ? 0 : 1],
    t = (s - line.start) / line.run;
  return t >= -0.03 && t <= 1.03 && Math.abs(r) < Math.abs(offset(line, t)) + 2.5;
}

// A boat meets the face of the structure before its depth query
// can switch pools. The crest and the power house have separate feet.
export function bartonPiers(register) {
  for (const [along, across, len, width] of [
    [SPAN / 2 - 1, 2.9, SPAN + 3.2, 10.4],
    [69.95, -1.88, 14.7, 25.26]
  ]) {
    const [x, z] = bartonXZ(along, across);
    register({ x, z, ux: -UZ, uz: UX, along: width / 2, across: len / 2 });
  }
  // The hull already includes the bow. Only block the float itself.
  for (const line of BOOMS)
    for (let j = 0; j < sections; j++) {
      const [s, r] = boomPoint(line, j),
        [end, b] = boomPoint(line, j + 1);
      const [x, z] = bartonXZ(s, -r),
        [xx, zz] = bartonXZ(end, -b);
      const len = Math.hypot(xx - x, zz - z);
      register({
        x: (x + xx) / 2,
        z: (z + zz) / 2,
        ux: (zz - z) / len,
        uz: (x - xx) / len,
        across: len / 2,
        along: 0.18
      });
    }
}

export const RELEASE = [0, 0.28, 0.92, 0.36, 0, 0, 0.85, 0.46, 0, 0];
