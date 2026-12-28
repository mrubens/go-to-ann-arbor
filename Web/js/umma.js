// The walls, treads, seats and collection positions survive between
// visits. The two floors of gallery detail only exist up close.
import { doorLeaves, wallBox } from './room-walls.js';
import {
  FLOOR,
  HALL,
  UPPER,
  entries,
  wings,
  decks,
  corners,
  gallery,
  portico,
  stairs,
  threshold,
  stoops,
  partitions,
  benches,
  tables,
  rails,
  bar,
  desk,
  machine,
  statues
} from './umma-site.js';
import { museumExterior } from './umma-building.js';
import { prepareMuseum, furnishMuseum, distantMuseum } from './umma-rooms.js';
import { preparePrints, viewableArt } from './umma-art.js';
import { caseBounds } from './umma-ceramics.js';
import { museumVisitors } from './umma-visitors.js';
import { coffeeBar } from './coffee-order.js';

// Visitors keep the galleries busy into the evening. The café opens
// earlier on weekdays and closes before the reading benches empty.
const cafeOpen = ({ hour, weekday }) => hour >= (weekday === 0 || weekday === 6 ? 11 : 8) && hour < 17;
const visiting = ({ hour }) => hour >= 9 && hour < 21;
const rect = (x, z, X, Z) => [x, z, X, z, X, Z, x, Z];
const iron = [0.16, 0.18, 0.19],
  brass = [0.84, 0.69, 0.42];

// The stair inclines share a full-height camera room with their gallery.
// Don't let the lens rise back up through a tread or hide below a landing.
function blocked(x, Y, z, m) {
  const y = Y - FLOOR;
  if (y < -0.3) return true;
  for (const s of stairs) {
    if (x < s.x - m || x > s.X + m || z < s.z - m || z > s.Z + m) continue;
    const f = s.stride;
    const h = s.Y - (((x - f.ox) * f.ux + (z - f.oz) * f.uz) * f.riser) / f.tread;
    if (y < h + m + 0.12) return true;
  }
  return false;
}

export function buildUMMA(B, T, group, { surveyAt, seatAt, inShop }) {
  const s = surveyAt(705, 450);
  if (!s) return;
  const walls = [],
    rooms = [],
    floors = [],
    flights = [],
    tallFittings = [],
    doors = [],
    people = [];
  function solid(x, z, X, Z, y, Y, thin = false, camera = true) {
    const minY = FLOOR + y,
      maxY = FLOOR + Y;
    walls.push({ minX: x, minZ: z, maxX: X, maxZ: Z, minY, maxY, keepsSurvey: true, solid: true, thin });
    if (camera) tallFittings.push({ x0: x, z0: z, x1: X, z1: Z, minY, maxY });
  }
  function deck(x, z, X, Z, y) {
    floors.push({ ring: rect(x, z, X, Z), top: FLOOR + y });
  }

  for (const [x, z, X, Z, y, Y] of wings) {
    rooms.push({ ring: rect(x, z, X, Z), bounds: { x0: x, z0: z, x1: X, z1: Z }, floor: FLOOR + y, ceil: FLOOR + Y });
    deck(x, z, X, Z, y);
  }
  for (const [x, z, X, Z] of decks) {
    deck(x, z, X, Z, UPPER);
    // Collide with the underside. The deck itself supports the feet.
    // A chest on the penultimate tread already overhangs the landing.
    solid(x, z, X, Z, UPPER - 0.36, UPPER - 0.25, true);
  }
  for (const ring of corners) floors.push({ ring, top: FLOOR + UPPER });
  for (const step of stoops) deck(...step);
  for (const stair of [portico, threshold, ...stairs]) {
    flights.push(stair.stride);
    for (const step of stair.steps) deck(...step);
    const { x, z, X, Z, y, Y, stride } = stair;
    for (const sign of [-1, 1]) {
      const a = stride.ux ? x : (sign === 1 ? X : x) - sign * 0.085;
      const b = stride.uz ? z : (sign === 1 ? Z : z) - sign * 0.085;
      const w = stride.ux ? X : a + 0.061;
      const d = stride.uz ? Z : b + 0.061;
      solid(stride.ux ? a : a - 0.061, stride.uz ? b : b - 0.061, w, d, y - 0.35, Y + 1.05, true, false);
    }
  }
  for (const [x, z, X, Z] of rails) {
    const wall = wallBox(x, z, X, Z, 0.12, FLOOR + UPPER - 0.36, FLOOR + UPPER + 1.1);
    wall.thin = true;
    walls.push(wall);
  }
  for (const [x, z] of gallery)
    for (const [a, b] of [
      [HALL, UPPER],
      [UPPER, 11.83]
    ])
      solid(x - 0.29, z - 0.29, x + 0.29, z + 0.29, a, b, true);
  for (const box of partitions) solid(...box, -0.2, 11.9);
  for (const e of entries) {
    doors.push(...doorLeaves(e, e.width, e.head, FLOOR + e.y, e.y ? [0.31, 0.22, 0.17] : iron, brass));
    // Straddle the half-open footprint edge on either side of the glass.
    deck(e.x - 0.12, e.z - e.width / 2, e.x + 0.12, e.z + e.width / 2, e.y);
  }
  const linings = museumExterior(B, T, group, solid);

  // Visitor poses share the public benches. They vacate the seats after
  // hours, leaving the same route through the museum open at night.
  function visitor(x, z, y, fx, fz, pose, options) {
    const v = inShop(x, z, Math.atan2(fx, fz), pose, options);
    v.y = FLOOR + y;
    people.push(v);
    return v;
  }
  function sit(x, z, y, fx, fz, occupied, cafe = false) {
    const seat = seatAt(B, x, FLOOR + y + 0.46, z, fx, fz, 'chair');
    seat.baseY = FLOOR + y;
    seat.tableView = { tx: x + fx * 0.5, tz: z + fz * 0.5, x: x + fz * 2.02 - fx * 0.42, z: z - fx * 2.02 - fz * 0.42 };
    if (occupied) visitor(x, z, y, fx, fz, 'sit', { seat, h: 0.46, table: cafe, hold: cafe ? 'cup' : null }).cafe = cafe;
  }
  for (const [i, [x, z, y, fx, fz]] of benches.entries()) {
    const w = fx ? 0.36 : 1.23,
      d = fz ? 0.36 : 1.23;
    solid(x - w, z - d, x + w, z + d, y, y + 0.46, true, false);
    for (const side of [-1, 1]) sit(x + side * fz * 0.58, z - side * fx * 0.58, y, fx, fz, side > 0 && (i === 2 || i === 4));
  }
  for (const [i, [x, z]] of tables.entries()) {
    solid(x - 0.47, z - 0.47, x + 0.47, z + 0.47, 0, 0.76, true, false);
    for (const dir of [-1, 1]) {
      const a = x - dir * 0.86;
      solid(a - 0.24, z - 0.24, a + 0.24, z + 0.24, 0, 0.81, true, false);
      sit(a, z, 0, dir, 0, i === 2 || (i === 4 && dir === 1), true);
    }
  }
  solid(...caseBounds, UPPER, UPPER + 3.17, true, false);
  solid(...desk, 0, 1.05, true, false);
  solid(...bar, 0, 0.99, true, false);
  solid(723.35, 430.55, 736, 431.5, 0, 2.2, true);
  for (const { x, z } of statues) solid(x - 0.57, z - 0.57, x + 0.57, z + 0.57, HALL, HALL + 2.6, true);
  visitor(710.43, 439.8, 0, -1, 0, 'counter', { role: 'staff', h: 1.04 });
  const barista = visitor(machine, bar[1] + 1.05, 0, 0, -1, 'counter', { role: 'staff', h: 1, roam: [1.5, 1, 0] });
  barista.cafe = true;
  museumVisitors(visitor);

  let pending, ready;
  function advance() {
    pending ??= prepareMuseum(linings);
    ready = pending.next().value;
    return !!ready;
  }
  function close(x, z, m) {
    return wings.some(([a, b, A, B]) => x >= a - m && x <= A + m && z >= b - m && z <= B + m);
  }
  B.walkIns.push({
    key: entries[0].key,
    name: entries[0].name,
    arrive: entries[0].arrive,
    otherEntrances: entries.slice(1).map(({ key, name, arrive }, i) => ({ key, name, arrive, door: 2 * (i + 1) })),
    rooms,
    decks: floors,
    flights,
    doors,
    tallFittings,
    blocked,
    people,
    coffeeBar: coffeeBar(machine, bar[1], barista),
    artworkAt: (actor, camera) => viewableArt(actor, camera, tallFittings),
    open: (life) => visiting(life) || cafeOpen(life),
    present: (v, life) => (v.cafe ? cafeOpen(life) : visiting(life)),
    studyHall: [
      { x: 705, y: FLOOR + 2, z: 472 },
      { x: 704, y: FLOOR + 2, z: 438 },
      { x: 719, y: FLOOR + 2, z: 425 }
    ],
    nearby(x, y, z, onFoot, margin) {
      if (y > FLOOR + 14 + margin || !close(x, z, (onFoot ? 12 : 0) + margin)) {
        pending = ready = null;
        return false;
      }
      if (margin) return true;
      preparePrints();
      return close(x, z, 3.6) || advance();
    },
    canPrecompile: (x, y, z) => !close(x, z, 3.6),
    furnish(b, t, near, g) {
      if (!near) return distantMuseum(b);
      while (!ready) advance();
      furnishMuseum(g, ready);
      pending = ready = null;
    }
  });
  return { s, colliders: walls };
}
