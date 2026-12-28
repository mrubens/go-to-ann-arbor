import { doorLeaves } from './room-walls.js';
import {
  FLOOR,
  X,
  Z,
  ENTRY,
  WIDTH,
  HEAD,
  EIGHT,
  NINE,
  BELFRY,
  EAVES,
  ROOF,
  HALF,
  WALL,
  FOOT,
  TURN,
  NORTH,
  DIVIDER,
  SOUTH,
  doors,
  stairs,
  platforms,
  UPPER,
  entryPads,
  liftWall,
  posts,
  CABIN,
  CABIN_ENTRY
} from './burton-site.js';
import { prepareTower, furnishTower, distantTower } from './burton-rooms.js';

const rect = (x, z, w, d) => [x + X, z + Z, w + X, z + Z, w + X, d + Z, x + X, d + Z];
const jamb = [0.209, 0.19, 0.166],
  bronze = [0.74, 0.59, 0.36];

function blocked(x, y, z, m) {
  if (y < FLOOR + EIGHT - 0.22 || y > FLOOR + BELFRY + m + 0.13) return false;
  for (const { stride: f } of stairs) {
    if (x < f.x0 - m || x > f.x1 + m || z < f.z0 - m || z > f.z1 + m) continue;
    if (y < f.y0 - ((x - f.ox) * f.ux * f.riser) / f.tread + m + 0.09) return true;
  }
  return false;
}

// Lead the lens through the same opening as the player. Following a
// tall room into the slab and then changing floors in a single step
// made the view jump just as the first few bells came into sight.
function frameStairs(cam, at) {
  const top = FLOOR + BELFRY;
  cam.y = Math.min(cam.y, top + 2.24);
  const x = at.x - X,
    z = at.z - Z;
  if (at.y < FLOOR + EIGHT - 0.4 || (at.y > top - 0.1 && x > FOOT + 0.5) || z < NORTH || z > SOUTH) return;
  if (z > DIVIDER && at.y > FLOOR + NINE - 1) {
    const lip = TURN - 0.53;
    if (cam.x > at.x) {
      // Pass the lip before raising the lens through the opening.
      const offset = x - (lip - 1.83);
      cam.y = Math.min(cam.y, top - 0.49 + Math.max(0, -offset) * 0.96);
      cam.x = Math.min(cam.x, X + lip + Math.max(0, offset) + Math.max(0, -x) * 0.64);
    } else {
      // Descending, allow the arm to pass the far edge of the hole
      // only while it is clear of the slab. Follow the continuous
      // grade here. Multiplying out each step makes the view lurch.
      const run = Math.max(0, Math.min(1, (TURN - x) / (TURN - FOOT)));
      const y = FLOOR + NINE + run * (BELFRY - NINE) + cam.y - at.y;
      const reach = Math.max(0, top - 0.65 - y, y - top - 0.63) * 2.7 + Math.max(0, FOOT + 0.45 - x) * 2.86;
      cam.x = Math.max(cam.x, Math.min(at.x, X + FOOT + 0.53 - reach));
    }
  } else if (z < DIVIDER && at.y < FLOOR + NINE + 0.5 && cam.x > at.x) {
    const d = Math.max(1.1, (cam.y - at.y - 0.63) * 1.64);
    cam.x = Math.min(cam.x, at.x + d + Math.max(0, FOOT - x));
  }
}

export function buildBurton(B, { surveyAt }) {
  const s = surveyAt(X, Z);
  if (!s) return;
  const rooms = [],
    decks = [],
    walls = [],
    tallFittings = [],
    leaves = [];
  const deck = (x, z, w, d, level) => decks.push({ ring: rect(x, z, w, d), top: FLOOR + level });
  function room(x, z, w, d, y, h) {
    rooms.push({
      ring: rect(x, z, w, d),
      bounds: { x0: X + x, x1: X + w, z0: Z + z, z1: Z + d },
      floor: FLOOR + y,
      ceil: FLOOR + h
    });
  }
  function solid(x, z, w, d, y, h, camera = true) {
    const minY = FLOOR + y,
      maxY = FLOOR + h;
    walls.push({ minX: X + x, minZ: Z + z, maxX: X + w, maxZ: Z + d, minY, maxY, solid: true, keepsSurvey: true, thin: true });
    if (camera) tallFittings.push({ x0: X + x, x1: X + w, z0: Z + z, z1: Z + d, minY, maxY });
  }
  function rail(x, z, w, d, y, h) {
    solid(x - 0.062, z - 0.062, w + 0.062, d + 0.062, y, h, false);
  }

  room(-ENTRY, -ENTRY, ENTRY, ENTRY, 0, 4.21);
  deck(-ENTRY - 0.02, -ENTRY - 0.02, ENTRY + 0.02, ENTRY + 0.02, 0);
  for (const p of entryPads) deck(...p);
  for (const e of doors) leaves.push(...doorLeaves(e, WIDTH, HEAD, FLOOR, jamb, bronze));

  // Separate the two swinging openings from the fixed walls. The
  // casing above each opening remains solid against a jump.
  for (const [a, b, y] of [
    [-HALF, -WIDTH / 2, -1],
    [WIDTH / 2, HALF, -1],
    [-WIDTH / 2, WIDTH / 2, HEAD]
  ]) {
    solid(a, -HALF, b, -WALL, y, 4.28, false);
    solid(WALL, a, HALF, b, y, 4.28, false);
  }
  solid(-HALF, -HALF, -WALL, HALF, -1, 4.28);
  solid(-HALF, WALL, HALF, HALF, -1, 4.28);
  for (const y of [0, EIGHT]) solid(-WALL, -1.69, liftWall, 1.69, y, y + 3.09);

  // There is a little more than three metres of headroom over
  // the ninth-floor landing. The open stairwell connects levels.
  // In the opening, keep the lens in the stairwell all the way
  // through the belfry floor instead of stepping onto the slab.
  room(FOOT, DIVIDER, TURN, SOUTH, NINE - 0.12, EAVES);
  room(-WALL, -WALL, WALL, WALL, BELFRY, EAVES);
  room(-WALL, -WALL, WALL, WALL, EIGHT, BELFRY - 0.19);
  deck(-WALL, -WALL, WALL, WALL, EIGHT);
  deck(TURN, NORTH, WALL, SOUTH, NINE);
  for (const { steps } of stairs) for (const p of steps) deck(...p);
  for (const p of platforms) {
    deck(...p, BELFRY);
    // Leave a full riser of clearance beside the last tread.
    solid(...p, BELFRY - 0.2, BELFRY - 0.18);
  }
  for (const r of UPPER) rail(...r, BELFRY - 0.2, BELFRY + 1.08);
  rail(FOOT, NORTH, WALL, NORTH, EIGHT - 0.1, NINE + 1);
  rail(FOOT, DIVIDER, TURN, DIVIDER, EIGHT - 0.1, BELFRY - 0.08);
  rail(FOOT, SOUTH, WALL, SOUTH, EIGHT - 0.1, BELFRY - 0.08);
  rail(FOOT, DIVIDER, FOOT, SOUTH, EIGHT - 0.1, BELFRY - 0.21);
  for (const side of [-1, 1]) {
    const lo = side < 0 ? -HALF : WALL,
      hi = side < 0 ? -WALL : HALF;
    solid(lo, -HALF, hi, HALF, EIGHT - 0.2, EAVES, false);
    solid(-HALF, lo, HALF, hi, EIGHT - 0.2, EAVES, false);
  }
  solid(-HALF, -HALF, HALF, HALF, EAVES, ROOF, false);
  for (const [x, z] of posts) solid(x - 0.15, z - 0.15, x + 0.15, z + 0.15, BELFRY, BELFRY + 8.7);
  const [a, b, c, d] = CABIN;
  solid(a, b, c, b + 0.106, BELFRY, BELFRY + 2.76);
  for (const x of [a, c - 0.105]) {
    solid(x, b, x + 0.105, d, BELFRY, BELFRY + 2.76);
    solid(x === a ? a : CABIN_ENTRY / 2, d - 0.11, x === a ? -CABIN_ENTRY / 2 : c, d, BELFRY, BELFRY + 2.76);
  }
  solid(a, b, c, d, BELFRY + 2.64, BELFRY + 2.87);
  solid(-1.37, -4.28, 1.37, -3.09, BELFRY, BELFRY + 1.54, false);
  solid(-0.98, -2.67, 0.98, -2.21, BELFRY, BELFRY + 0.58, false);

  let pending, ready, action;
  function advance() {
    if (ready) return true;
    pending ??= prepareTower();
    const result = pending.next();
    if (result.done) ready = result.value;
    return result.done;
  }
  const radius = (x, z) => Math.max(Math.abs(x - X), Math.abs(z - Z));
  const first = doors[0],
    second = doors[1];
  B.walkIns.push({
    key: first.key,
    name: first.name,
    arrive: first.arrive,
    otherEntrances: [{ key: second.key, name: second.name, arrive: second.arrive, door: 2 }],
    frameCamera: frameStairs,
    rooms,
    decks,
    flights: stairs.map((s) => s.stride),
    tallFittings,
    blocked,
    doors: leaves,
    people: [],
    open: () => true,
    nearby(x, y, z, onFoot, margin) {
      const r = radius(x, z);
      if (r > (onFoot ? 22 : 11) + margin || y > FLOOR + EAVES + 5 + margin) {
        pending = ready = action = null;
        return false;
      }
      return margin > 0 || r <= 10 || advance();
    },
    canPrecompile: (x, y, z) => radius(x, z) > 10,
    get instrument() {
      return action;
    },
    furnish(b, t, near, group) {
      action = null;
      if (!near) return distantTower(b);
      while (!ready) advance();
      action = furnishTower(group, ready);
      pending = ready = null;
    }
  });
  return { s, colliders: walls };
}
