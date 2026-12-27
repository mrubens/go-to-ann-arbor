// Grounding for player bikes and cars. The physics runs on the driveable
// terrain through a block. In the render the paving stands above it.
// Evaluate each axle independently, leaving the jump and collision
// coordinates alone, including where something else supports the bike.
import { blockAt } from './city-config.js';
import { footbridgeTop, landingRise, riverbedHeight } from './terrain.js';
import { b2bTop } from './b2b-trail.js';
import { LIFT } from './ground-lifts.js';
import { curbCuts } from './yards.js';
import { drivewayCuts } from './driveway-cuts.js';
import { TRAILS } from './hiking-trails.js';
import { trailGrid } from './trail-grid.js';
import { yardBounds } from './lawn-patches.js';
import { arenaSurface } from './arena-sites.js';

// Roof footprints can lie in holes in the driveway survey. Keep their
// concrete in the same 20 m cells for the tyres, planting and lawn blades.
const aprons = new Map();
export function setForecourts(footprints) {
  aprons.clear();
  for (const f of footprints) {
    const { apron, world } = f;
    const ring = apron.flatMap(([u, v]) => world(u, v));
    const { x0, x1, z0, z1 } = yardBounds([ring]);
    for (let a = Math.floor(x0 / 20); a <= Math.floor(x1 / 20); a++) {
      for (let b = Math.floor(z0 / 20); b <= Math.floor(z1 / 20); b++) {
        const key = a * 100000 + b;
        if (!aprons.has(key)) aprons.set(key, []);
        aprons.get(key).push(f);
      }
    }
  }
}

export function forecourtAt(x, z) {
  const pads = aprons.get(Math.floor(x / 20) * 100000 + Math.floor(z / 20));
  if (!pads) return null;
  for (const f of pads) {
    const dx = x - f.cx, dz = z - f.cz, u = dx * f.ux + dz * f.uz, v = dz * f.ux - dx * f.uz;
    const [a, , b] = f.apron;
    if (a[0] <= u && u <= b[0] && a[1] <= v && v <= b[1]) return f;
  }
  return null;
}

export function blockLift(x, z, paved, radius = 0) {
  if (arenaSurface(x, z)) return LIFT.paving + LIFT.over;
  const b = blockAt(x, z);
  // The apron is biased forward by drawOver to survive depth
  // quantization. Match its effective depth as well as its geometry.
  const pad = forecourtAt(x, z);
  if (pad) return Math.max(LIFT.paving + LIFT.over, pad.lift(x, z, radius));
  const top = !b ? 0 : paved?.(x, z, true) ? LIFT.paving + LIFT.over : b.lawn ? LIFT.lawn : LIFT.slab;
  return trailGrid(TRAILS).lift(x, z, top);
}

// The tyre starts climbing a curb when its circumference touches the
// corner. Find it along the direction of travel, only at a transition.
function rise(x, z, ux, uz, radius, paved) {
  const at = blockLift(x, z, paved, radius);
  // A lowered driveway mouth meets the road, so the wheel rolls
  // up the ramp rather than climbing a full-height step.
  const ramp = drivewayCuts(curbCuts()).support(x, z, ux, uz, radius, blockLift, paved);
  if (ramp >= 0) return ramp;
  if (at) return at;
  let lift = 0;
  for (let sign = -1; sign <= 1; sign += 2) {
    let lo = 0, hi = radius;
    if (!blockAt(x + sign * ux * hi, z + sign * uz * hi)) continue;
    for (let i = 0; i < 5; i++) {
      const d = .5 * (lo + hi);
      if (blockAt(x + sign * ux * d, z + sign * uz * d)) hi = d;
      else lo = d;
    }
    lift = Math.max(lift, LIFT.curb + Math.sqrt(radius * radius - hi * hi) - radius);
  }
  return lift;
}

// A tyre at the end of a bridge can still be on the timber while
// the other is on the path. Fit the two contacts at their actual
// height, including the deck even when it's metres above the bank.
export function fitCrossing(t, p, yaw, halfBase, radius, ground, paved, routes) {
  const deck = footbridgeTop(p.x, p.z);
  if (Math.abs(p.y - deck) > 0.48 && !landingRise(p.x, p.z, p.y)) return false;
  const ux = Math.sin(yaw),
    uz = Math.cos(yaw);
  const tyre = (d) => {
    const x = p.x + ux * d,
      z = p.z + uz * d;
    const top = footbridgeTop(x, z);
    let bank = ground(x, z);
    if (bank > p.y + 1) bank = riverbedHeight(x, z);
    // At the Maiden Lane junction the curb starts less than one
    // wheelbase from the path. Roll up its corner as on the street.
    const lift = top >= bank && top <= p.y + 1
      ? blockLift(x, z, paved)
      : rise(x, z, ux, uz, radius, paved);
    return Math.max(
      bank + lift,
      routes?.top(x, z) ?? -Infinity,
      b2bTop(x, z),
      top > p.y + 1 ? -Infinity : top
    );
  };
  let angle = 0,
    height;
  for (let k = 0; k < 3; k++) {
    const run = halfBase * Math.cos(angle),
      offset = radius * Math.sin(angle);
    const f = tyre(run - offset),
      b = tyre(-run - offset);
    if (Math.abs(f - p.y) > 0.76 || Math.abs(b - p.y) > 0.76) return false;
    height = (f + b) * 0.5 + radius * (1 - Math.cos(angle));
    angle = Math.asin(Math.max(-0.74, Math.min(0.74, (f - b) / (2 * halfBase))));
  }
  t.pitch = angle;
  t.rise = height - p.y;
  return true;
}

export function fitBicycle(t, p, yaw, halfBase, radius, ground, paved, dockLift, entryWheel, routes) {
  const oldRise = t.rise || 0;
  t.rise = 0;
  if (fitCrossing(t, p, yaw, halfBase, radius, ground, paved, routes)) return;
  // Keep the controller's height on other raised surfaces.
  if (Math.abs(ground(p.x, p.z) - p.y) > .035) return;
  const ux = Math.sin(yaw), uz = Math.cos(yaw);
  const dx = halfBase * ux, dz = halfBase * uz;
  let f = ground(p.x + dx, p.z + dz), b = ground(p.x - dx, p.z - dz);
  if (Math.abs(f - p.y) > .33 || Math.abs(b - p.y) > .33) return;
  f += rise(p.x + dx, p.z + dz, ux, uz, radius, paved);
  b += rise(p.x - dx, p.z - dz, ux, uz, radius, paved);
  if (dockLift) {
    f += dockLift(p.x + dx, p.z + dz);
    b += dockLift(p.x - dx, p.z - dz);
  }
  t.rise = (f + b) * .5 - p.y;
  t.pitch = Math.atan2(f - b, halfBase * 2);
  if (!entryWheel) return;
  const limit = p.y + Math.max(.2, oldRise) + .49;
  const wheel = (d) => entryWheel(p.x + ux*d, p.z + uz*d, ux, uz, radius, limit);
  if (wheel(halfBase) <= f && wheel(-halfBase) <= b) return;
  // On a short, steep flight both axle centres move downhill as
  // the frame pitches. Fit one rigid wheelbase to the two contacts.
  let lo = -.66, hi = .66;
  for (let i = 0; i < 11; i++) {
    const angle = (lo + hi)*.5, s = Math.sin(angle), c = Math.cos(angle);
    const front = Math.max(f, wheel(halfBase*c-radius*s));
    const rear = Math.max(b, wheel(-halfBase*c-radius*s));
    const error = (front-rear)*.5 - halfBase*s;
    t.pitch = angle;
    t.rise = (front+rear)*.5 + radius*(1-c) - p.y;
    if (Math.abs(error) < .0004) break;
    if (error > 0) lo = angle;
    else hi = angle;
  }
}

// Same continuous drive plane as the bike, at all four tyre centres.
// A bridge edge, roof, pile or elevated structure keeps its own pose.
// During a crash the rigid body already supplies the full terrain
// rotation and height. In that case fit just the extra paving underneath.
export function sampleTyres(set, p, yaw, ground, paved, pitch, roll, pavingOnly = false) {
  if (!pavingOnly && (Math.abs(pitch) > .41 || Math.abs(roll) > .38 || Math.abs(ground(p.x, p.z) - p.y) > .035)) return false;
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const dz = Math.tan(pitch), dx = -Math.tan(roll);
  for (let i = 0; i < 4; ++i) {
    const l = i < 2 ? set.z : -set.z, w = i % 2 ? set.x : -set.x;
    const x = p.x + c * w + s * l, z = p.z - s * w + c * l;
    const height = pavingOnly ? 0 : ground(x, z);
    if (!pavingOnly && Math.abs(height - p.y - dz * l - dx * w) > .17) return false;
    set.ground[i] = height + rise(x, z, s, c, set.radius, paved);
  }
  return true;
}
