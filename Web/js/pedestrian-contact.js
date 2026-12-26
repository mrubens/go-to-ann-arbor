// A human driver may have their family dog along. Keep the gentle
// sidestep for rides started in dog mode and dogs riding on a bike.
export function gentleRide(entity) {
  return !!entity?.dogRider || entity?.dogPassenger?.game?.exitMode === 'dog';
}

// The segment of relative motion in the vehicle's frame against its
// padded footprint. Test the two box axes and the segment normal. A
// quick bike can pass the entire width of a walker in one frame.
export function crossed(x0, z0, x1, z1, w, l) {
  const dx = x1 - x0,
    dz = z1 - z0;
  return (
    Math.abs(x0 + x1) <= 2 * w + Math.abs(dx) &&
    Math.abs(z0 + z1) <= 2 * l + Math.abs(dz) &&
    Math.abs(x0 * dz - z0 * dx) <= w * Math.abs(dz) + l * Math.abs(dx)
  );
}
