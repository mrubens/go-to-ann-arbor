// Both entrance leaves fold away from the centre. Keep the threshold
// and head aligned with the cut in the wall, including the glass.
export function doorLeaves(site, width, head, floor, trim = [0.36, 0.39, 0.41], pull = [0.76, 0.74, 0.69]) {
  const { x, z, nx, nz } = site;
  return [-1, 1].map((s) => {
    const tx = s * nz,
      tz = -s * nx,
      e = { ax: x - (tx * width) / 2, az: z - (tz * width) / 2, tx, tz, nx, nz };
    const end = width / 2 - 0.012;
    return {
      e,
      opening: { x, z, halfWidth: width / 2, height: head, canopy: site.canopy },
      silent: s > 0,
      u0: 0,
      u1: end,
      y0: floor,
      d: 0,
      leaf(B, T) {
        const bar = (a, b, lo, hi) => T.ebox(e, a, b, floor + lo, floor + hi, -0.042, 0.042, trim);
        bar(0, 0.066, 0, head);
        bar(end - 0.065, end, 0, head);
        bar(0.066, end - 0.065, 0, 0.18);
        bar(0.066, end - 0.065, head - 0.085, head);
        const at = (u, h) => [e.ax + tx * u, floor + h, e.az + tz * u];
        B.quad(B.see, at(0.066, 0.18), at(end - 0.065, 0.18), at(end - 0.065, head - 0.085), at(0.066, head - 0.085), trim);
        T.ebox(e, end - 0.18, end - 0.145, floor + 0.83, floor + 1.41, 0.11, 0.145, pull);
        for (const v of [0.86, 1.36]) T.ebox(e, end - 0.18, end - 0.145, floor + v, floor + v + 0.035, 0.014, 0.11, pull);
        T.ebox(e, 0.09, end - 0.09, floor + 0.93, floor + 1.01, -0.12, -0.05, pull);
      }
    };
  });
}

// One span for both the wall mesh and its collision shape. Give a
// doorway in metres along the wall, with the height of its lintel.
// The top stays solid for a jump or a camera above the opening.
export function wallSections(length, bottom, doors = []) {
  const out = [];
  let u = 0;
  for (const { start, end, head } of doors) {
    const a = Math.max(u, start), b = Math.min(length, end);
    if (b <= a) continue;
    if (a > u) out.push([u, a, bottom]);
    out.push([a, b, head]);
    u = b;
  }
  if (length > u) out.push([u, length, bottom]);
  return out;
}

// World endpoints along the centre of a wall or rail. Use an oriented
// box even on a diagonal so the camera and a wide bumper meet its face.
export function wallBox(ax, az, bx, bz, depth, minY, maxY) {
  const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz);
  const cx = (ax + bx) / 2, cz = (az + bz) / 2, cs = dx / length, sn = -dz / length;
  const hx = length / 2, hz = depth / 2;
  const x = Math.abs(dx) / 2 + Math.abs(sn) * hz, z = Math.abs(dz) / 2 + Math.abs(cs) * hz;
  return { minX: cx - x, maxX: cx + x, minZ: cz - z, maxZ: cz + z, minY, maxY,
    keepsSurvey: true, obb: { cx, cz, hx, hz, cs, sn } };
}
