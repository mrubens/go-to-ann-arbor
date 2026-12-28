// Short, independent routes between works on the same wall. Each
// stopping place is measured out from its frame with room for someone
// else to read the label. The standing spot doubles as the collider.
import { collection } from './umma-art.js';
import { stroll } from './indoor-walk.js';

const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function at(id, distance, side) {
  const art = collection.find((a) => a.id === id);
  const { x, z, nx, nz } = art;
  return { x: x + nx * distance + nz * side, z: z + nz * distance - nx * side, tx: x, tz: z, art };
}

function browse(visitor, delay, ...stops) {
  const first = stops[0];
  const spot = visitor(first.x, first.z, first.art.level, first.tx - first.x, first.tz - first.z, 'stand');
  stroll(spot, delay, stops, (rig, phase, elapsed, spot, { art: a }, dt) => {
    const reading = elapsed > 2.8 && elapsed < 5.15;
    const offset = reading ? a.w / 2 + 0.42 : Math.sin(elapsed * 1.22 + phase * 6) * a.w * 0.26;
    const tx = a.x + a.nz * offset - spot.x,
      tz = a.z - a.nx * offset - spot.z;
    const target = reading ? 1.31 : a.y - a.level + 0.22 * a.h * Math.sin(elapsed * 1.7);
    rig.lookAround(dt, angle(Math.atan2(tx, tz) - spot.yaw), Math.atan2(1.62 * rig.s - target, Math.hypot(tx, tz)));
  });
}

export function museumVisitors(visitor) {
  browse(visitor, 7, at('campus', 6.42, 1.71), at('campus', 3.55, 3.55));
  browse(visitor, 4.5, at('studies', 2.16, -0.38), at('villa', 1.76, 0.34));
  browse(visitor, 11.6, at('rain', 2.45, -0.54), at('annie', 1.7, -0.48));
  browse(visitor, 1.8, at('poem', 1.85, 0.37), at('procession', 2.22, -0.27), at('blossoms', 2, 0.44));
  browse(visitor, 9.3, at('wave', 2.3, 0.42), at('winter', 1.97, -0.27));
}
