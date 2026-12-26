// Metres along the cushion for a shorter or taller rider to reach the same cranks.
export const pedalSlide = scale => (1 - scale) * .52;

// Use the seat, not the centre of the hull, for both the cockpit and
// binoculars. Hold the horizon steady through each stroke. A rower
// sits facing astern but the player still looks in the travel direction.
export function boatEye(boat, out) {
  const { seat, position, heading } = boat;
  const scale = boat.paddlerRig?.s ?? 1;
  const side = seat?.x ?? 0;
  const height = (seat?.y ?? .02) + .79 * scale;
  const forward = boat.boat === 'rowboat' ? .012 : boat.boat === 'tube' ? -.06 :
    (seat?.z ?? -.14) + .15 * scale + (boat.boat === 'paddleboat' ? pedalSlide(scale) : 0);
  out.set(side, height, forward);
  // The runabout lifts and banks on plane. Keep the dashboard,
  // hands and seat in the same frame even through a sharp turn.
  if (boat.boat === 'motorboat' && boat.tiltPivot) {
    out.applyQuaternion(boat.tiltPivot.quaternion).add(boat.tiltPivot.position);
  }
  const sn = Math.sin(heading), cs = Math.cos(heading);
  return out.set(position.x + cs * out.x + sn * out.z, position.y + out.y, position.z - sn * out.x + cs * out.z);
}
