import { doorLeaves } from './room-walls.js';
import { auditoriumPose } from './seats.js';
import { screenView } from './rackham-slides.js';
import { rackhamExterior, distantRackham } from './rackham-building.js';
import { prepareRackham, furnishRackham } from './rackham-rooms.js';
import {
  CENTRE,
  FLOOR,
  FRONT,
  LOBBY,
  ORIGIN,
  HALF,
  WING,
  LAND,
  LEVEL,
  HIGH,
  SIDES,
  BAYS,
  DOOR,
  HEAD,
  ARCHES,
  PORTAL,
  APRON,
  BASE,
  STAGE,
  ARCADE,
  RADIUS,
  CEILING,
  at,
  height,
  round,
  piers,
  angle,
  reach,
  stairWidth,
  stagePoint,
  stageTread,
  lectern,
  steps,
  divider,
  stairs,
  count,
  tread,
  rise,
  banks,
  seatAngle,
  reading
} from './rackham-site.js';

function inFan(x, z, r, m = 0) {
  return z >= ORIGIN + m && (r <= RADIUS - m || (x < 10.8 - m && z >= -119));
}

function floorAt(X, z) {
  if (z > LOBBY || z < ORIGIN) return -Infinity;
  const u = Math.abs(X - CENTRE);
  const dz = z - ORIGIN;
  const r = Math.hypot(u, dz);
  if (!inFan(u, z, r)) return -Infinity;
  // Clip the two slots from the stage lip, down to the top treads.
  if (r <= APRON) {
    const step = u * Math.sin(angle) + dz * Math.cos(angle);
    const side = u * Math.cos(angle) - dz * Math.sin(angle);
    if (step < reach || Math.abs(side) > stairWidth / 2) return FLOOR + STAGE;
  }
  return FLOOR + height(r);
}

function blocked(X, Y, z, m) {
  const u = Math.abs(X - CENTRE);
  const y = Y - FLOOR;
  if (z < LOBBY) {
    const r = Math.hypot(u, z - ORIGIN);
    if (!inFan(u, z, r, m + 0.09) || y < height(r) + m) return true;
    if (r <= APRON && y < STAGE + m) return true;
    if (r >= ARCADE - 0.39 - m && y > 4.18 - m) return true;
    if (Math.abs(r - ARCADE) < 0.57 + m) {
      const a = Math.atan2(u, z - ORIGIN);
      return piers.some((p) => Math.abs(a - p) * ARCADE < 0.52 + m);
    }
  } else if (u > HALF && u < LAND) {
    const h = (LEVEL * (u - HALF)) / (2 * (LAND - HALF));
    const y0 = z < divider ? h : LEVEL - h;
    return y < y0 + 0.19 + m;
  }
  return false;
}

export function buildRackham(B, T, { surveyAt, seatAt, inShop, solidBox }) {
  const s = surveyAt(CENTRE, -132);
  if (!s) return;
  const walls = [],
    rooms = [],
    decks = [],
    flights = [],
    tallFittings = [],
    people = [];
  const rect = (x, z, X, Z) => [CENTRE + x, z, CENTRE + X, z, CENTRE + X, Z, CENTRE + x, Z];
  function room(x, z, X, Z, floor, ceil, ring = rect(x, z, X, Z)) {
    rooms.push({
      ring,
      floor: FLOOR + floor,
      ceil: FLOOR + ceil,
      bounds: { x0: CENTRE + x, x1: CENTRE + X, z0: z, z1: Z }
    });
  }
  const deck = (x, z, X, Z, y) => decks.push({ ring: rect(x, z, X, Z), top: FLOOR + y });
  function wall(x, z, X, Z, y, Y, thin = false) {
    const minX = CENTRE + x,
      maxX = CENTRE + X,
      minY = FLOOR + y,
      maxY = FLOOR + Y;
    walls.push({ minX, minZ: z, maxX, maxZ: Z, minY, maxY, thin, keepsSurvey: true, solid: true });
    if (Y - y > 1.36) tallFittings.push({ x0: minX, x1: maxX, z0: z, z1: Z, minY, maxY });
  }
  function side(sign, a, z, b, Z, y, Y, thin) {
    wall(sign > 0 ? a : -b, z, sign > 0 ? b : -a, Z, y, Y, thin);
  }
  function strip([x, z], [X, Z], t, y, Y) {
    solidBox(
      { solids: walls },
      CENTRE + (x + X) / 2,
      (z + Z) / 2,
      X - x,
      Z - z,
      Math.hypot(X - x, Z - z) / 2,
      t / 2,
      FLOOR + y,
      FLOOR + Y
    );
  }
  function curve(r, a, b, n, t, y, Y) {
    const points = round(r, a, b, n);
    for (let i = 0; i < n; ++i) strip(points[i], points[i + 1], t, y, Y);
  }
  function openings(at, xs, width, end, y, head, Y) {
    let a = -end;
    for (const x of [...xs].sort((a, b) => a - b)) {
      wall(a, at - 0.14, x - width / 2, at, y, Y);
      a = x + width / 2;
    }
    wall(a, at - 0.14, end, at, y, Y);
    wall(-end, at - 0.14, end, at, head, Y);
  }
  function chair(x, z, y, yaw, occupied, pose = 'sit') {
    const seat = seatAt(B, CENTRE + x, FLOOR + y + 0.46, z, Math.sin(yaw), Math.cos(yaw), 'chair');
    seat.baseY = FLOOR + y;
    seat.fitPose = auditoriumPose;
    if (occupied) {
      const p = inShop(seat.x, seat.z, seat.yaw, pose, { seat, h: 0.46 });
      p.y = seat.baseY;
      if (pose === 'read') p.book = { y: 0.814, edge: 1.32 - 0.626 - 0.139 };
      people.push(p);
    }
    return seat;
  }

  rackhamExterior(B, T, wall);
  const doors = BAYS.flatMap((x) =>
    doorLeaves({ x: CENTRE + x, z: FRONT, nx: 0, nz: 1 }, DOOR, HEAD, FLOOR, [0.18, 0.17, 0.13], [0.87, 0.65, 0.31])
  );
  openings(FRONT, BAYS, DOOR, HALF, -3, HEAD, 17.5);
  openings(LOBBY, ARCHES, PORTAL, HALF, -3, 3.31, LEVEL);
  wall(-HALF, LOBBY - 0.3, HALF, LOBBY, LEVEL, 17);
  // A landing, fourteen visible risers and the bottom course buried
  // in the sloping apron. The stone cheeks protect the high edges.
  for (const { end, y } of steps) deck(-11.75, FRONT, 11.75, end, y);
  const n = steps.length - 1,
    last = steps[n];
  flights.push({
    ox: CENTRE,
    oz: steps[0].end,
    ux: 0,
    uz: 1,
    y0: FLOOR,
    flight: true,
    x0: CENTRE - 11.75,
    x1: CENTRE + 11.75,
    z0: steps[0].end,
    z1: last.end,
    tread: (last.end - steps[0].end) / n,
    riser: -last.y / n
  });
  room(-HALF, LOBBY, HALF, FRONT, 0, LEVEL - 0.3);
  room(-HALF, LOBBY, HALF, FRONT, LEVEL, HIGH);
  for (const h of [0, LEVEL]) deck(-HALF, LOBBY, HALF, FRONT, h);
  for (const sign of SIDES) {
    const x = sign > 0 ? HALF : -WING;
    room(x, LOBBY, x + WING - HALF, FRONT, 0, 11.44);
    deck(sign > 0 ? LAND : -WING, LOBBY, sign > 0 ? WING : -LAND, FRONT, LEVEL / 2);
    side(sign, HALF, LOBBY, WING, LOBBY + 0.17, -3, 12.1);
    side(sign, HALF, FRONT - 0.17, WING, FRONT, -3, 12.1);
    side(sign, HALF, divider - 0.14, LAND, divider + 0.14, 0, LEVEL + 1.16, true);
    side(sign, HALF - 0.1, LOBBY, HALF + 0.12, divider, LEVEL - 0.28, 11.45);
    side(sign, HALF - 0.1, divider, HALF + 0.12, FRONT, -1, LEVEL - 0.49);
    side(sign, HALF, LOBBY, HALF + 0.24, FRONT, 11.45, 16);
    side(sign, 11.75, FRONT, 12.6, -96.24, -3.5, 0.42);
    // Lobby directory tables and bronze-studded leaves folded in.
    for (const c of [3.81, 11.72]) {
      side(sign, c - 1.21, LOBBY + 0.17, c + 1.21, LOBBY + 0.77, -0.1, 0.48, true);
      for (const dx of [-0.56, 0.56]) {
        const seat = chair(sign * c + dx, LOBBY + 0.49, 0, 0, false);
        seat.tableView = { x: seat.x + sign * 1.45, z: LOBBY + 2.78, tx: seat.x, tz: seat.z };
      }
    }
    side(sign, 2.68, -112.17, 4.62, -110.23, -0.08, 0.94, true);
    for (const x of ARCHES) {
      const u = x + sign * (PORTAL / 2 - 0.06);
      wall(u - 0.052, LOBBY - 1.38, u + 0.052, LOBBY, -0.05, 3.25, true);
    }
  }
  for (const f of stairs) {
    const x0 = Math.min(f.from, f.to),
      x1 = Math.max(f.from, f.to);
    flights.push({
      x0: CENTRE + x0,
      z0: f.z,
      x1: CENTRE + x1,
      z1: f.far,
      ox: CENTRE + f.to,
      oz: f.z,
      ux: Math.sign(f.from - f.to),
      uz: 0,
      flight: true,
      y0: FLOOR + rise(f, count),
      tread: (x1 - x0) / count,
      riser: LEVEL / (2 * count)
    });
    for (let i = 0; i < count; ++i) {
      const a = tread(f, i),
        b = tread(f, i + 1);
      deck(Math.min(a, b), f.z, Math.max(a, b), f.far, rise(f, i + 1));
    }
  }
  for (const { x, z, reader } of reading) {
    wall(x - 0.85, z - 0.85, x + 0.85, z + 0.85, LEVEL - 0.1, LEVEL + 0.8, true);
    for (const sign of SIDES) {
      const a = x + sign * 1.32;
      wall(a - 0.39, z - 0.38, a + 0.39, z + 0.38, LEVEL - 0.1, LEVEL + 0.97, true);
      const seat = chair(a, z, LEVEL, (-sign * Math.PI) / 2, reader && sign === 1, 'read');
      seat.tableView = { x: CENTRE + a + sign, z: z + (z > divider ? -2.3 : 2.3), tx: CENTRE + x, tz: z };
    }
  }
  // A single raked floor under all six aisles. The back of the arcade
  // opens out into a short straight gallery where it meets the lobby.
  const join = Math.asin(10.8 / RADIUS);
  const edge = [...round(RADIUS, -Math.PI / 2, -join, 18), [-10.8, LOBBY], [10.8, LOBBY], ...round(RADIUS, join, Math.PI / 2, 18)];
  room(
    -RADIUS,
    ORIGIN,
    RADIUS,
    LOBBY,
    BASE,
    CEILING,
    edge.flatMap(([x, z]) => [CENTRE + x, z])
  );
  for (let i = 0; i < edge.length - 1; i++) {
    if (edge[i][1] !== LOBBY || edge[i + 1][1] !== LOBBY) strip(edge[i], edge[i + 1], 0.3, -3, 10.5);
  }
  wall(-RADIUS, ORIGIN - 1.4, RADIUS, ORIGIN + 0.21, -3, 11);
  for (const a of piers) {
    const [x, z] = at(a, ARCADE);
    solidBox({ solids: walls }, CENTRE + x, z, Math.cos(a), -Math.sin(a), 0.52, 0.46, FLOOR - 0.1, FLOOR + 4.18);
  }
  const gap = Math.asin(stairWidth / (2 * APRON));
  curve(APRON - 0.08, gap - angle, angle - gap, 6, 0.2, -2, STAGE - 0.015);
  for (const sign of SIDES) {
    curve(APRON - 0.08, sign * (angle + gap), (sign * Math.PI) / 2, 6, 0.2, -2, STAGE - 0.015);
    side(sign, 4.78, ORIGIN, 5.86, ORIGIN + 1.06, -2, 7.68);
    const outer = reach + stageTread * 6;
    const [x, z] = stagePoint(sign, reach, 0);
    const [u, v] = stagePoint(sign, outer, 0);
    for (const a of SIDES) {
      const w = (a * stairWidth) / 2;
      strip(stagePoint(sign, reach, w), stagePoint(sign, outer, w), 0.074, BASE, STAGE + 0.89);
    }
    const bounds = [];
    for (let i = 0; i < 6; ++i) {
      const r = reach + i * stageTread;
      const step = [0, 1, 2, 3].map((j) =>
        stagePoint(sign, r + (j < 2 ? 0 : stageTread), ((j === 0 || j === 3 ? -1 : 1) * stairWidth) / 2)
      );
      bounds.push(...step);
      decks.push({ ring: step.flatMap(([a, b]) => [CENTRE + a, b]), top: FLOOR + STAGE - 0.17 * i });
    }
    const xs = bounds.map((p) => p[0]),
      zs = bounds.map((p) => p[1]);
    flights.push({
      x0: CENTRE + Math.min(...xs),
      z0: Math.min(...zs),
      x1: CENTRE + Math.max(...xs),
      z1: Math.max(...zs),
      ox: CENTRE + x,
      oz: z,
      ux: (u - x) / (outer - reach),
      uz: (v - z) / (outer - reach),
      y0: FLOOR + STAGE,
      tread: stageTread,
      riser: 0.17,
      flight: true
    });
  }
  wall(lectern.x - 0.39, lectern.z - 0.31, lectern.x + 0.39, lectern.z + 0.31, STAGE, STAGE + 1.15, true);

  let pending, ready, projector;
  // A single long chord would cut a corner of the aisle. Keep each
  // segment short enough to stay under the cushions on tight bends.
  for (const bank of banks()) {
    const { a, r, n, y, width, row, section } = bank;
    curve(r + 0.05, a, a + (n * width) / r, Math.ceil(n / 4), 0.77, y - 0.15, y + 0.98);
    for (const i of [0, n - 1]) {
      const theta = seatAngle(bank, i);
      const [x, z] = at(theta, r);
      const visitor =
        (row === 4 && section === 2) ||
        (row === 9 && (section === 5 || section === 7)) ||
        (row === 12 && section === 6) ||
        (row === 2 && section === 3);
      const seat = chair(x, z, y, Math.PI + theta, visitor && (i === 0 || row === 4));
      const side = i ? 0.37 : -0.37;
      const show = screenView(theta, r);
      seat.tableView = {
        get focus() {
          return projector?.playing ? show : null;
        },
        x: seat.x + Math.sin(theta) + side * Math.cos(theta),
        z: z + Math.cos(theta) - side * Math.sin(theta),
        tx: CENTRE,
        ty: FLOOR + 2.05,
        tz: ORIGIN + 1.66
      };
    }
  }

  function advance() {
    pending ??= prepareRackham();
    ready = pending.next().value;
    return !!ready;
  }
  B.walkIns.push({
    name: 'Rackham Building',
    key: 'Rackham',
    arrivalRing: s.ring,
    doors,
    rooms,
    decks,
    flights,
    tallFittings,
    people,
    floorAt,
    blocked,
    studyHall: [
      { x: CENTRE, z: divider, y: FLOOR + LEVEL + 1 },
      { x: CENTRE + 2, z: -132, y: FLOOR + 0.5 }
    ],
    arrive: { x: CENTRE, z: -92.5 },
    open: ({ hour }) => hour >= 8 && hour < 22,
    nearby(x, y, z, foot, margin) {
      const u = Math.abs(x - CENTRE);
      const close =
        y < FLOOR + HIGH + margin &&
        z > ORIGIN - 1 - margin &&
        ((u < RADIUS + margin && z <= FRONT + margin) || (foot && u < HALF + 4 + margin && z <= FRONT + 13 + margin));
      if (!close) pending = ready = null;
      return close && (margin > 0 || z < FRONT + 4 || advance());
    },
    get projector() {
      return projector;
    },
    animate(dt, x, y, z) {
      projector.update(dt, z < LOBBY);
    },
    canPrecompile: (x, y, z) => z > FRONT + 4,
    furnish(b, tools, near, group) {
      if (near) {
        while (!ready) advance();
        const installed = (projector = furnishRackham(group, ready));
        ready.geometry.addEventListener('dispose', () => {
          if (projector === installed) projector = null;
        });
        pending = ready = null;
      } else {
        distantRackham(b);
      }
    }
  });
  return { s, colliders: walls };
}
