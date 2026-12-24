import { blockAt } from './city-config.js';
import { groundHeight } from './terrain.js';
import { surfaceAt, SURFACE } from './road-feel.js';
import { trailGrid } from './trail-grid.js';
import { TRAILS } from './hiking-trails.js';
import { onB2B } from './b2b-route.js';
import { cityUniforms } from './tsl-materials.js';
import { yardBounds, inAnyYard } from './lawn-patches.js';

export function createParkSurface(chips, dirt, paving) {
  const bounds = ring => yardBounds([ring]);
  const beds = chips.map(bounds), fields = dirt.map(bounds), pads = paving.map(bounds);
  return (x, z) => {
    if (inAnyYard(beds, x, z)) return 'chips';
    if (inAnyYard(fields, x, z)) return 'dirt';
    if (inAnyYard(pads, x, z)) return 'pavement';
    return null;
  };
}

// Called only on a planted foot. Use the sole's position, since a walker
// on a path's edge can have one shoe on the lawn and one on the paving.
export function stepSurface({ x, y, z }, cm, parkSurface, onPaving) {
  if (cm.walkIns?.roomAt(x, y + .5, z)) return 'pavement';
  const kind = surfaceAt(x, z);
  if (kind === SURFACE.boards) return 'boards';
  // A platform, roof or vehicle doesn't inherit the surface underneath.
  if (Math.abs(y - groundHeight(x, z)) > .4) return 'pavement';
  if (cityUniforms.uSnow.value >= .06) return 'snow';
  const park = parkSurface?.(x, z);
  if (park) return park;
  if (kind === SURFACE.gravel || kind === SURFACE.dirt) return 'dirt';
  const block = blockAt(x, z);
  if (!(block?.lawn || block?.park > .6) || kind === SURFACE.brick) return 'pavement';
  if (onPaving?.(x, z) || trailGrid(TRAILS).hardClearance(x, z) <= 0 ||
      onB2B(x, z, 0) || cm.tennisTop?.(x, z, 0) > 0) return 'pavement';
  return 'grass';
}
