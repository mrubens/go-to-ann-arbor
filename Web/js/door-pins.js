// Below street detail the full map draws small dots instead of doors.
export const DOTS_UNDER = .22;

// The name sits beside the main entrance. Keep each satellite entrance
// anchored to its sill as the map moves, including rotated storefronts.
export function withDoors(landmarks, guide) {
  if (!guide) return landmarks;
  const pins = landmarks.filter(l => !guide.byLandmark.has(l.id));
  for (const site of guide.sites.values()) {
    const door = site.doors[0];
    const short = landmarks.find(l => l.id === site.id)?.short || site.name;
    pins.push({ id: site.id, short, site, door, x: door.x, z: door.z });
  }
  return pins;
}

export function sideDoors(pin, scale) {
  const extra = [];
  if (scale < .8) return extra;
  const { site, x, z } = pin;
  for (const door of site.doors) {
    // Neighbouring arches get their own arrows once there's room.
    if (Math.hypot(door.x - x, door.z - z) * scale < 12.5 ||
        extra.some(p => Math.hypot(p.x - door.x, p.z - door.z) * scale < 9)) continue;
    extra.push({ site, door, x: door.x, z: door.z });
  }
  return extra;
}

export function doorAt(pins, point, scale) {
  // Cover the painted marker including its rim at every zoom. At
  // street level keep the extra leeway for tapping nearby entrances.
  const pixels = scale < DOTS_UNDER ? 4.5 : Math.min(11, Math.max(9, 7 * scale));
  let best, radius = pixels / scale;
  for (const p of pins) {
    const dist = Math.hypot(p.x - point.x, p.z - point.z);
    if (dist < radius) { best = p; radius = dist; }
  }
  return best;
}

const gold = '#ffda58';
const ink = '#12161c';

export function drawDoor(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r / 8, r / 8);
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = gold;
  ctx.fillRect(-4, -5, 8, 10);
  ctx.fillStyle = ink;
  ctx.fillRect(-2.4, -3.6, 4.8, 8.6);
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(-4, -5);
  ctx.lineTo(.65, -3);
  ctx.lineTo(.65, 6.6);
  ctx.lineTo(-4, 5);
  ctx.fill();
  ctx.fillRect(-5.7, 4, 11.4, 1.3);
  ctx.restore();
}

// A small chevron pointing into the building at each additional door.
export function drawEntryArrow(ctx, x, y, door) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(-door.nx, door.nz));
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(0, -3.6);
  ctx.lineTo(3.7, 2.7);
  ctx.lineTo(0, 1.5);
  ctx.lineTo(-3.7, 2.7);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}
