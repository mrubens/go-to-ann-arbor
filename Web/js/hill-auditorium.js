import { auditoriumPose } from './seats.js';
import { doorLeaves } from './room-walls.js';
import {
  CENTRE,
  FRONT,
  FLOOR,
  BAYS,
  DOOR,
  HEAD,
  STOOP,
  MAIN,
  MEZZ,
  BALCONY,
  STAGE,
  LOBBY,
  LANDING,
  RETURN,
  WALL,
  WING,
  SIDES,
  lip,
  fan,
  bend,
  stageWidth,
  caseWidth,
  caseFront,
  wallEnd,
  tiers,
  frontHeight,
  rowHeight,
  rowZ,
  sections,
  flights,
  chairAt,
  stepHeight,
  stepZ
} from './hill-site.js';
import { prepareHill, furnishHill } from './hill-hall.js';

// Row treads continue through the aisles. Half a rise between rows on
// the steep balcony keeps the last few steps walkable in either direction.
export function riserAt(t, z) {
  const n = t.rise > 0.25 ? 2 : 1;
  const i = Math.floor(((z - t.first) * n) / t.pitch + 0.5) / n;
  return rowHeight(t, Math.max(0, Math.min(t.count - 1, i)));
}

// Positions for the dynamic height query and chase camera are in world
// coordinates. The auditorium drawing uses local x and y throughout.
function floorAt(X, z, Y) {
  const x = X - CENTRE,
    u = Math.abs(x),
    y = Y - FLOOR;
  if (z < 31 || z > FRONT || u > WALL) return -Infinity;
  if (z <= lip(x) && u <= stageWidth && y + 0.62 >= STAGE) return FLOOR + STAGE;
  if (z > LANDING && u > 11 && z < RETURN) return -Infinity;
  if (z > LOBBY && u > WING) return -Infinity;
  const q = z + bend(x);
  for (let k = tiers.length - 1; k >= 2; k--) {
    const t = tiers[k];
    if (q < t.front || (k === 2 && z > LANDING)) continue;
    const level = riserAt(t, q);
    if (level <= y + 0.62) return FLOOR + level;
  }
  return -Infinity;
}

function blocked(X, Y, z, margin) {
  const x = X - CENTRE,
    u = Math.abs(x),
    y = Y - FLOOR;
  const organWall = caseFront + (Math.max(0, u - caseWidth) * (wallEnd - caseFront)) / (fan(wallEnd) - caseWidth);
  if (u > fan(z) - margin || z < organWall + 0.23 + margin) return true;
  if (z < LANDING) {
    const q = z + bend(x);
    for (const t of tiers) {
      if (!t.rise || q < t.front - margin) continue;
      const h = riserAt(t, q);
      if (y >= h - 0.52 - margin && y < h + margin) return true;
    }
  } else {
    for (const f of flights) {
      if (f.top === STAGE || Math.abs(x - f.x) > f.width / 2 + margin || z >= RETURN) continue;
      const h = f.y + ((f.top - f.y) * (z - f.from)) / (f.to - f.from);
      if (y >= h - 0.4 - margin && y < h + 0.23 + margin) return true;
    }
  }
  return false;
}

export function buildHill(B, { seatAt, inShop, solidBox }) {
  function chair(x, y, z, dx, dz, h) {
    const seat = seatAt(B, CENTRE + x, FLOOR + y + h, z, dx, dz, 'chair');
    seat.baseY = FLOOR + y;
    seat.fitPose = auditoriumPose;
    return seat;
  }
  const rooms = [],
    decks = [],
    stairs = [],
    doors = [],
    people = [],
    tallFittings = [],
    walls = [];
  const rect = (a, z, b, Z) => [CENTRE + a, z, CENTRE + b, z, CENTRE + b, Z, CENTRE + a, Z];
  function room(w, z, Z, y, h, acoustics) {
    rooms.push({
      acoustics,
      ring: rect(-w, z, w, Z),
      floor: FLOOR + y,
      ceil: FLOOR + h,
      bounds: { x0: CENTRE - w, x1: CENTRE + w, z0: z, z1: Z }
    });
  }
  const deck = (a, z, b, Z, y) => decks.push({ ring: rect(a, z, b, Z), top: FLOOR + y });
  function solid(a, z, b, Z, y, h, thin = false) {
    const minY = FLOOR + y,
      maxY = FLOOR + h;
    walls.push({ minX: CENTRE + a, maxX: CENTRE + b, minZ: z, maxZ: Z, minY, maxY, keepsSurvey: true, solid: true, thin });
    if (h - y > 1.4) tallFittings.push({ x0: CENTRE + a, z0: z, x1: CENTRE + b, z1: Z, minY, maxY });
  }
  const fittings = { solids: walls };
  function strip(x, z, X, Z, thickness, bottom, top) {
    solidBox(
      fittings,
      CENTRE + (x + X) / 2,
      (z + Z) / 2,
      X - x,
      Z - z,
      Math.hypot(X - x, Z - z) / 2,
      thickness / 2,
      FLOOR + bottom,
      FLOOR + top
    );
  }
  const ceiling = 13.98;
  room(WALL, 31.7, LANDING, MAIN, ceiling, 'auditorium');
  // roomAt takes the first match at foot height. Let the full-height
  // stairwells own the overlap so the camera never aims down at the
  // lobby ceiling as the player climbs past it.
  for (const s of SIDES) {
    const x = s < 0 ? -WING : 11;
    rooms.push({
      ring: rect(x, LANDING - 0.15, x + 6.06, FRONT - 0.7),
      floor: FLOOR,
      ceil: FLOOR + ceiling,
      bounds: { x0: CENTRE + x, x1: CENTRE + x + 6.06, z0: LANDING - 0.15, z1: FRONT - 0.7 }
    });
  }
  room(WING, LANDING, FRONT, MAIN, 5.24);
  room(WING, LANDING, FRONT - 0.84, BALCONY, ceiling);
  deck(-WALL, 31.7, WALL, LANDING, 0);
  deck(-WING, LANDING, WING, FRONT, 0);
  STOOP.forEach((h, i) => deck(-16.55, FRONT, 16.55, FRONT + 0.54 + i * 0.41, h));
  const wood = [0.36, 0.18, 0.096],
    brass = [0.87, 0.69, 0.38];
  for (const x of BAYS) doors.push(...doorLeaves({ x: CENTRE + x, z: FRONT, nx: 0, nz: 1 }, DOOR, HEAD, FLOOR, wood, brass));

  function openings(at, centres, width, w, bottom, top) {
    let start = -w;
    for (const x of [...centres].sort((a, b) => a - b)) {
      solid(start, at - 0.24, x - width / 2, at, bottom, top);
      start = x + width / 2;
    }
    solid(start, at - 0.24, w, at, bottom, top);
  }
  openings(FRONT, BAYS, DOOR, 17.55, -2, 15);
  solid(-17.55, FRONT - 0.87, 17.55, FRONT, HEAD, 15);
  openings(LOBBY, [0, -5.43, 5.43, -12.44, 12.44], 2.45, 14.1, -0.3, 5.24);
  solid(-14.1, LOBBY - 0.24, 14.1, LOBBY, 3.05, 5.24);
  solid(-26.75, 30.1, 26.1, 31.7, -2, 17);
  for (const s of SIDES) {
    const side = (a, z, b, Z, y, h, thin) => solid(s > 0 ? a : -b, z, s > 0 ? b : -a, Z, y, h, thin);
    side(WALL, 31, s > 0 ? 26.1 : 26.8, 70.5, -2, 15);
    side(WING, LANDING, WALL, 70.5, -2, 15);
    side(WING, 70.5, 17.55, FRONT, -2, 15);
    strip(s * fan(31), 31, s * WALL, 51, 0.36, -1, 15);
    // Double doors swung open towards the auditorium.
    for (const x of [0, -5.43, 5.43, -12.44, 12.44]) {
      const edge = x + s * 1.213;
      solid(edge - 0.04, LOBBY - 1.22, edge + 0.04, LOBBY, -0.1, 2.93, true);
    }
    // The organ case and the public edge of the stage.
    side(0, 31.6, caseWidth + 0.17, caseFront + 0.32, STAGE, 13, true);
    strip(s * caseWidth, caseFront, s * fan(wallEnd), wallEnd, 0.2, -0.25, 13);
    side(stageWidth, 31.6, stageWidth + 0.17, lip(stageWidth), 0, STAGE);
    for (const [a, b] of [
      [0, 4],
      [4, 8.17],
      [10.53, stageWidth]
    ])
      strip(s * a, lip(a) - 0.1, s * b, lip(b) - 0.1, 0.28, -0.25, STAGE - 0.02);
    // Prevent walking out into the gap above the stair flights.
    side(11, LANDING, 11.16, RETURN - 0.04, BALCONY - 0.5, BALCONY + 1.08, true);
    side(11, LANDING, 11.16, LOBBY, MEZZ - 0.41, MEZZ + 1.05, true);
    side(11, LOBBY, 11.16, RETURN, MEZZ - 0.41, BALCONY + 1, true);
    side(14.05, LANDING, 14.19, RETURN, -0.1, BALCONY + 1, true);
    side(14.05, RETURN, WING, RETURN + 0.13, MEZZ, BALCONY + 1, true);
    side(14.05, LANDING, WING, LANDING + 0.1, -0.3, MEZZ - 0.2);
    side(10.92, LANDING, WING, LANDING + 0.1, BALCONY - 0.52, BALCONY + 1, true);
    side(9.3, 72.04, 11, 72.6, -0.1, 0.44, true);
    for (const dx of [-0.4, 0.4]) {
      const seat = chair(10.15 * s + dx, 0, 72.38, 0, 1, 0.44);
      seat.tableView = { x: seat.x + s * 1.35, z: 74.76, tx: seat.x, tz: seat.z };
    }
  }
  solid(-11, LANDING, 11, LANDING + 0.18, MEZZ - 0.21, BALCONY - 0.46);
  // Steinway and bench.
  solid(-4.8, 35.52, -1.96, 37.13, STAGE - 0.1, STAGE + 1.56, true);
  solid(-5.51, 35.88, -5.08, 36.82, STAGE, STAGE + 0.445, true);

  const piano = chair(-5.295, STAGE, 36.35, 1, 0, 0.445);
  piano.tableView = { x: CENTRE - 7.28, z: 34.72, tx: CENTRE - 3.9, tz: 37.08 };
  for (const f of flights) {
    const lo = f.x - f.width / 2,
      hi = f.x + f.width / 2;
    const z0 = Math.min(f.from, f.to),
      z1 = Math.max(f.from, f.to);
    stairs.push({
      ox: CENTRE + f.x,
      oz: f.to,
      ux: 0,
      uz: Math.sign(f.from - f.to),
      y0: FLOOR + f.top,
      tread: (z1 - z0) / f.count,
      riser: (f.top - f.y) / f.count,
      flight: true,
      x0: CENTRE + lo,
      x1: CENTRE + hi,
      z0,
      z1
    });
    for (let i = 0; i < f.count; ++i) {
      const a = stepZ(f, i),
        b = stepZ(f, i + 1);
      deck(lo, Math.min(a, b), hi, Math.max(a, b), stepHeight(f, i));
    }
    if (f.top === STAGE) for (const X of [lo, hi]) solid(X - 0.04, z0, X + 0.04, z1, -0.1, STAGE, true);
  }

  for (const t of tiers) {
    if (t.rise) {
      const h = frontHeight(t);
      for (let x = -WALL; x < WALL - 0.1; x += 2.7)
        strip(x, t.front - bend(x), x + 2.7, t.front - bend(x + 2.7), 0.2, h - 0.52, h + 1.08);
    }
    for (let i = 0; i < t.count; i++) {
      const y = rowHeight(t, i),
        z = rowZ(t, i);
      for (const [a, b] of sections(t, i)) {
        // A single chord per bank, including arms and folded seat backs.
        strip(a, z - bend(a) + 0.1, b, z - bend(b) + 0.1, 0.78, y - 0.12, y + 0.99);
        for (const index of [0, -1]) {
          const { x, yaw } = chairAt(a, b, index);
          const seat = chair(x, y, z - bend(x), -Math.sin(yaw), -Math.cos(yaw), 0.46);
          // Sit looking toward the stage, just off the outside shoulder.
          // The room volume below a balcony starts at the orchestra.
          seat.tableView = {
            x: seat.x + Math.sin(yaw) + (index ? 0.41 : -0.41),
            z: seat.z + Math.cos(yaw),
            tx: CENTRE,
            ty: FLOOR + 5.1,
            tz: 34
          };
          if ((i === 4 && a > 6 && a < 8 && index === 0) || (i === 2 && b < -6 && b > -8 && index === -1)) {
            const p = inShop(seat.x, seat.z, seat.yaw, 'sit', { seat, h: 0.46 });
            p.y = FLOOR + y;
            people.push(p);
          }
        }
      }
    }
  }

  // Keep unfinished CPU work private to this visit. A player can
  // turn back halfway across the plaza without uploading anything.
  let pending, ready, action;
  function advance() {
    pending ??= prepareHill();
    ready = pending.next().value;
    return !!ready;
  }
  B.walkIns.push({
    key: 'Hill',
    name: 'Hill Auditorium',
    rooms,
    decks,
    doors,
    flights: stairs,
    tallFittings,
    floorAt,
    blocked,
    people,
    // The ordinary circular shop radius would reach across North
    // University. Warm the hall on foot, or wake it on a saved indoor
    // position. Keep it while leaving so the open doors never see a swap.
    nearby(x, y, z, onFoot, margin) {
      const u = Math.abs(x - CENTRE);
      const close =
        y < FLOOR + ceiling + margin &&
        z > 31 - margin &&
        ((u <= WALL + margin && z <= FRONT + margin) || (onFoot && u <= WING + 5 + margin && z <= FRONT + 12 + margin));
      // The key action owns the room's live vertex buffers.
      if (!close) pending = ready = action = null;
      return close && (margin > 0 || z <= FRONT + 3.6 || advance());
    },
    // Behind closed doors we have time to link the two programs.
    // A save inside the room needs its contents on the first frame.
    canPrecompile: (x, y, z) => z > FRONT + 3.6,
    arrive: { x: CENTRE, z: 88.2 },
    open: ({ hour }) => hour >= 8 && hour < 23,
    studyHall: { x: CENTRE, y: FLOOR + 2, z: 52 },
    get instrument() {
      return action;
    },
    furnish(b, tools, near, group) {
      action = null;
      if (near) {
        // A saved position inside the hall needs all batches this frame.
        while (!ready) advance();
        action = furnishHill(group, ready);
        action.seat = piano;
        pending = ready = null;
      } else b.box(CENTRE - WING, CENTRE + WING, FLOOR, FLOOR + 4.6, 79.6, 79.8, [0.22, 0.12, 0.07], b.room);
    }
  });
  // As with the Union, campus-landmarks.js handles survey replacement.
  return { colliders: walls, replaces: [] };
}
