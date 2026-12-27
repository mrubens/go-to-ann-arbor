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
