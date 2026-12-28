import { LIFE, mild } from './street-life.js';
import { stroll } from './indoor-walk.js';
import { coffeeBar } from './coffee-order.js';
import { doorLeaves } from './room-walls.js';
import {
  F,
  X,
  Z,
  C,
  S,
  ANGLE,
  LEVEL,
  HIGH,
  local,
  world,
  corners,
  bounds,
  footprint,
  WEST,
  MALL,
  NORTH,
  SOUTH,
  AXIS,
  entrances,
  portals,
  porch,
  STAIR,
  TURN,
  END,
  MID,
  SIDE,
  RUN,
  STEP,
  TREADS,
  spaces,
  partitions,
  chairs,
  fixtures,
  RAIL,
  tables
} from './league-site.js';
import { prepareLeague, furnishLeague, backdrop } from './league-rooms.js';
import { garden } from './league-garden.js';

const lime = [0.809, 0.755, 0.643],
  edge = [0.64, 0.575, 0.476],
  brass = [0.825, 0.59, 0.278],
  bronze = [0.24, 0.15, 0.086],
  wood = [0.36, 0.205, 0.123],
  slate = [0.259, 0.31, 0.305],
  blue = [0.186, 0.244, 0.282];
const both = [-1, 1];

// Open only the ground storey. The existing masonry, dormers, roof,
// clocklike finials and the fanlight on Ingalls Mall stay in place.
export function leaguePortals(B, T, e, brick, stone) {
  const centers = [];
  for (const p of portals.slice(1)) {
    if (p.nx * e.nx + p.nz * e.nz < 0.99) continue;
    const u = (p.x - e.ax) * e.tx + (p.z - e.az) * e.tz;
    const d = (p.x - e.ax) * e.nx + (p.z - e.az) * e.nz;
    if (u > 0 && u < e.L && Math.abs(d) < 0.01) centers.push({ u, p });
  }
  if (!centers.length) return false;
  centers.sort((a, b) => a.u - b.u);
  function box(a, b, y, Y, d, D, c) {
    T.ebox(e, a, b, F + y, F + Y, d, D, c);
  }
  const point = (a, y, d) => [e.ax + e.tx * a + e.nx * d, F + y, e.az + e.tz * a + e.nz * d];
  function quad(m, a, b, y, Y, d, c) {
    B.quad(m, point(a, y, d), point(a, Y, d), point(b, Y, d), point(b, y, d), c);
  }
  const east = e.nx > 0.9;
  function span(a, b) {
    if (b <= a) return;
    const w = b - a;
    box(a, b, -0.11, 0.8, -0.13, 0.037, brick);
    box(a, b, 0.7, 0.86, -0.16, 0.128, stone);
    box(a, b, 3.57, 4.46, -0.14, 0.02, brick);
    if (!east || w < 4) {
      box(a, b, 0.8, 3.57, -0.14, 0.02, brick);
      if (w > 3.6)
        for (let i = 0, n = Math.floor(w / 3); i < n; i++) {
          const u = a + (w * (i + 0.5)) / n;
          T.earch(e, u, F + 1.04, F + 3.32, 1.5, 0.042, blue);
          box(u - 0.876, u + 0.876, 0.9, 1.04, 0.023, 0.153, stone);
          box(u - 0.039, u + 0.039, 1.02, 3.26, 0.049, 0.078, bronze);
          box(u - 0.75, u + 0.75, 2.44, 2.508, 0.049, 0.078, bronze);
        }
      return;
    }
    // The oak window seats face the garden through real glass.
    for (let i = 0, n = Math.floor(w / 2.76); i < n; i++) {
      const u = a + (w * i) / n,
        v = u + w / n,
        A = u + 0.38,
        D = v - 0.38;
      box(u, A, 0.79, 3.57, -0.185, 0.03, brick);
      box(D, v, 0.79, 3.57, -0.185, 0.03, brick);
      box(A - 0.081, A + 0.015, 0.845, 3.6, -0.161, 0.096, stone);
      box(D - 0.015, D + 0.081, 0.845, 3.6, -0.161, 0.096, stone);
      box(A - 0.09, D + 0.09, 3.57, 3.73, -0.12, 0.124, stone);
      quad(B.see, A, D, 0.855, 3.6, -0.054, [0.27, 0.345, 0.41]);
      for (let j = 0; j <= 4; j++) {
        const x = A + ((D - A) * j) / 4;
        box(x - 0.029, x + 0.029, 0.824, 3.599, -0.12, 0.011, wood);
      }
      for (const y of [0.86, 1.86, 2.86, 3.55]) box(A, D, y - 0.032, y + 0.032, -0.12, 0.011, wood);
    }
  }
  let a = 0;
  for (const { u, p } of centers) {
    const w = p.width / 2,
      A = u - w,
      D = u + w;
    span(a, A);
    box(A, D, p.head, 4.44, -0.18, 0.017, brick);
    for (const sign of both) {
      const j = u + sign * (w + 0.135);
      box(j - 0.135, j + 0.135, -0.06, p.head + 0.96, -0.243, 0.21, stone);
      for (const y of [0, p.head - 0.14, p.head + 0.64]) box(j - 0.17, j + 0.17, y, y + 0.145, -0.203, 0.257, edge);
    }
    box(A - 0.35, D + 0.35, p.head + 0.8, p.head + 0.98, -0.18, 0.284, stone);
    quad(B.glass, A, D, p.head, p.head + 0.8, 0.042, blue);
    for (let j = 0; j < 7; j++) {
      const x = A + (j * p.width) / 6;
      box(x - 0.021, x + 0.021, p.head, p.head + 0.8, 0.043, 0.104, brass);
    }
    box(A, D, p.head, p.head + 0.09, -0.19, 0.15, bronze);
    box(A, D, p.head + 0.36, p.head + 0.41, 0.043, 0.101, brass);
    a = D;
  }
  span(a, e.L);
  return true;
}

function leagueDoor(p) {
  const pair = doorLeaves(p, p.width, p.head, F, wood, brass);
  for (const d of pair) {
    const leaf = d.leaf;
    d.leaf = (B, T) => {
      leaf(B, T);
      const b = (u, v, y, Y, t, w, c) => T.ebox(d.e, u, v, F + y, F + Y, t, w, c);
      const r = d.u1;
      b(0.01, r - 0.01, 0.07, 0.93, -0.05, 0.05, wood);
      b(0.11, r - 0.11, 0.19, 0.81, -0.056, 0.056, bronze);
      for (const k of [0.14, 0.52]) b(r * k, r * (k + 0.34), 0.237, 0.764, -0.063, 0.063, wood);
      b(0, r, 0.033, 0.143, -0.07, 0.07, brass);
      for (let i = 1; i < 3; i++) {
        const x = (i * r) / 3;
        b(x - 0.017, x + 0.017, 1, p.head - 0.08, -0.03, 0.03, wood);
      }
      for (let i = 1; i < 3; i++) {
        const y = 1 + (i * (p.head - 1.04)) / 3;
        b(0.034, r - 0.036, y - 0.016, y + 0.016, -0.038, 0.038, wood);
      }
    };
  }
  return pair;
}

function foundations(B, T, solid) {
  const e = { ax: X, az: Z, tx: C, tz: -S, nx: S, nz: C };
  function box(x, z, u, v, y, Y, c) {
    T.ebox(e, x, u, F + y, F + Y, z, v, c);
  }
  for (const d of entrances)
    for (let i = 0; i < d.n; ++i) {
      const [x, z, u, v, y] = porch(d, i);
      box(x, z, u, v, -1.74, y - 0.064, i ? edge : lime);
      box(x - 0.014, z - 0.014, u + 0.014, v + 0.014, y - 0.064, y, lime);
    }
  // Covered North University drop-off and the buttresses outside the
  // carriageway. Keep both glass leaves clear of the canopy columns.
  const z = SOUTH + 4.16;
  box(AXIS - 4.13, SOUTH, AXIS + 4.13, z, 3.66, 3.92, slate);
  box(AXIS - 4.24, SOUTH, AXIS + 4.24, z + 0.12, 3.91, 4.08, edge);
  box(AXIS - 4.16, SOUTH, AXIS + 4.16, z + 0.09, 3.48, 3.68, lime);
  for (const sign of both) {
    const x = AXIS + sign * 3.67;
    box(x - 0.22, z - 0.75, x + 0.22, z - 0.31, -1.27, 3.61, lime);
    for (const y of [-0.83, 0.18, 3.16]) box(x - 0.32, z - 0.85, x + 0.32, z - 0.21, y, y + 0.26, edge);
    solid(x - 0.31, z - 0.84, x + 0.31, z - 0.22, -1.28, 3.57);
  }
  solid(AXIS - 4.18, SOUTH, AXIS + 4.18, z + 0.09, 3.51, 4.08);
}

function outside(solid, roof) {
  for (let j = 0; j < footprint.length; j++) {
    const [x, z] = footprint[j],
      [X, Z] = footprint[(j + 1) % footprint.length];
    const side = x === X,
      t = side ? x : z;
    const low = Math.min(...(side ? [z, Z] : [x, X])),
      high = Math.max(...(side ? [z, Z] : [x, X]));
    const spans = entrances
      .filter((d) => (side ? d.nx && (d === WEST ? t === 0 : d.x === t) : d.nz && d.z === t))
      .map((d) => ({ d, u: side ? d.z : d.x }))
      .filter(({ u }) => u > low && u < high)
      .sort((a, b) => a.u - b.u);
    const near = t === 0 ? -0.61 : t - 0.14,
      far = t === 0 ? 0.23 : t + 0.14;
    function fill(a, b, y) {
      if (side) solid(near, a, far, b, y, roof);
      else solid(a, near, b, far, y, roof);
    }
    let at = low;
    for (const { d, u } of spans) {
      fill(at, u - d.width / 2, -2);
      fill(u - d.width / 2, u + d.width / 2, d.head);
      at = u + d.width / 2;
    }
    fill(at, high, -2);
  }
}

export function buildLeague(B, T, { solidBox, seatAt, inShop, masonry }, arrivalRing, maxY) {
  const walls = [],
    rooms = [],
    decks = [],
    flights = [],
    people = [],
    camera = [];
  function solid(x, z, u, v, y, Y, thin = false) {
    const [a, b] = world((x + u) / 2, (z + v) / 2);
    solidBox({ solids: walls }, a, b, C, -S, (u - x) / 2, (v - z) / 2, F + y, F + Y);
    const c = walls.at(-1);
    c.thin = thin;
    c.solid = true;
    if (Y - y > 1.2) camera.push({ x, z, u, v, y, Y });
    return c;
  }
  const deck = (x, z, u, v, y) => decks.push({ ring: corners(x, z, u, v), top: F + y });
  function flight(x, z, u, v, dx, dz, top, tread, riser) {
    const ring = corners(x, z, u, v);
    const [ox, oz] = world(dx < 0 ? u : x, dz < 0 ? v : z);
    flights.push({ ...bounds(ring), ox, oz, ux: C * dx + S * dz, uz: C * dz - S * dx, flight: true, y0: F + top, tread, riser });
  }
  outside(solid, maxY - F);
  partitions(solid);
  foundations(B, T, solid);
  for (const e of entrances) {
    for (let i = 0; i < e.n; i++) deck(...porch(e, i));
    const [x, z, X, Z] = porch(e, 1),
      [a, b, A, D] = porch(e, e.n - 1);
    flight(Math.min(x, a), Math.min(z, b), Math.max(X, A), Math.max(Z, D), e.nx, e.nz, 0, 0.36, 0.16);
  }
  for (const [x, z, u, v, y, Y] of spaces) {
    const ring = corners(x, z, u, v);
    rooms.push({ ring, floor: F + y, ceil: F + Y, bounds: bounds(ring) });
    if (x !== STAIR || z !== MID - SIDE) deck(x, z, u, v, y);
  }
  for (const i of [0, 1]) {
    const z = MID + (i - 1) * SIDE,
      v = z + SIDE;
    flight(STAIR, z, TURN, v, i ? 1 : -1, 0, i ? LEVEL : LEVEL / 2, RUN, STEP);
    for (let j = 0; j < TREADS; j++) {
      const x = STAIR + j * RUN;
      deck(x, z, x + RUN, v, i ? LEVEL - STEP * j : STEP * (j + 1));
    }
  }
  deck(TURN, MID - SIDE, END, MID + SIDE, LEVEL / 2);
  // Follow the top of the return rail. A single full-height slab
  // leaves an invisible wall through the space above the landing.
  for (let i = 0; i < TREADS; i++) {
    const x = STAIR + i * RUN;
    solid(x, MID - 0.139, x + RUN, MID + 0.139, -0.14, LEVEL - STEP * i + 1.068, true);
  }
  for (const [x, z, u, v, y, Y] of fixtures) solid(x, z, u, v, y - 0.05, Y, true);
  for (const [x, z] of tables) solid(x - 0.67, z - 0.58, x + 0.67, z + 0.58, -0.03, 0.79, true);
  function member(x, z, y, h, pose, data) {
    const [a, b] = world(x, z),
      place = inShop(a, b, h + ANGLE, pose, data);
    place.y = F + y;
    people.push(place);
    return place;
  }
  for (const { x, z, y, yaw, pose, style } of chairs) {
    const small = style === 'cafe' || style === 'banquet';
    const cafe = style === 'cafe',
      h = small ? 0.46 : 0.445,
      radius = small ? 0.295 : 0.426;
    solid(x - radius, z - radius, x + radius, z + radius, y - 0.03, y + 0.948, true);
    const [a, b] = world(x, z);
    const seat = seatAt(B, a, F + y + h, b, Math.sin(yaw + ANGLE), Math.cos(yaw + ANGLE), 'chair');
    seat.baseY = F + y;
    const face = Math.sin(yaw),
      ahead = Math.cos(yaw);
    const offset = style === 'window' ? 1.58 : 1.76;
    const [cx, cz] = world(x + offset * face - 1.05 * ahead, z + offset * ahead + 1.05 * face);
    seat.tableView = { x: cx, z: cz, tx: a, tz: b };
    if (pose) member(x, z, y, yaw, pose, { seat, h, table: cafe, hold: cafe ? 'cup' : null }).cafe = cafe;
  }
  member(4.36, -5.89, 0, 0, 'counter', { h: 1.06, role: 'staff' });
  member(15.694, -34.08, 0, Math.PI / 2, 'counter', { h: 1.2, role: 'staff' });
  const [machine, rail] = world(...RAIL);
  const [sx, sz] = world(RAIL[0], RAIL[1] + 1.05);
  const server = inShop(sx, sz, Math.PI + ANGLE, 'counter', { h: 1, role: 'staff', roam: [1.5, C, -S] });
  server.y = F;
  server.cafe = true;
  people.push(server);
  guests(member);
  garden(B, T, solid, seatAt, masonry);
  const [x, z] = world(...MALL);
  // In game the lounge hearth burns during opening hours in cold weather.
  const [hx, hz] = world(5.52, -14.885);
  const open = ({ hour }) => hour >= 7 && hour < 23;
  const hearth = {
    x: hx,
    z: hz,
    y: F + 0.664,
    get lit() {
      return open(LIFE) && !mild(LIFE);
    }
  };
  let pending, ready, fire;
  function advance() {
    pending ??= prepareLeague();
    ready = pending.next().value;
    return !!ready;
  }
  const study = (x, z, y = 0) => {
    const [a, b] = world(x, z);
    return { x: a, z: b, y: F + y + 1.2 };
  };
  B.walkIns.push({
    key: 'League',
    name: 'Michigan League',
    arrivalRing,
    arrive: { x, z },
    doors: portals.flatMap(leagueDoor),
    rooms,
    decks,
    flights,
    people,
    hearth,
    animate() {
      fire.visible = hearth.lit;
    },
    coffeeBar: coffeeBar(machine, rail, server, ANGLE),
    studyHall: [study(30, 23), study(7, -10), study(29, 22, LEVEL)],
    open,
    present: (p, { hour }) => !p.cafe || hour < 18,
    blocked(x, y, z, m) {
      const [a, b] = local(x, z),
        h = y - F;
      for (const r of camera) if (h > r.y - m && h < r.Y + m && a > r.x - m && a < r.u + m && b > r.z - m && b < r.v + m) return true;
      if (a > STAIR && a < TURN && b > MID - SIDE && b < MID + SIDE) {
        const height = (STEP * (a - STAIR)) / RUN;
        return h < (b < MID ? height : LEVEL - height) + 0.19 + m;
      }
      return false;
    },
    nearby(x, y, z, foot, margin) {
      const [a, b] = local(x, z);
      const close =
        a > -17 - margin && a < 54 + margin && b > NORTH - 13 - margin && b < SOUTH + 14 + margin && y < F + HIGH + margin + 3;
      if (!close) pending = ready = null;
      return close && (margin > 0 || (a > -4 && b > NORTH - 4 && b < SOUTH + 4 && a < 48) || advance());
    },
    canPrecompile(x, y, z) {
      const [a, b] = local(x, z);
      return a < -4 || b < NORTH - 4 || b > SOUTH + 4 || a > 48;
    },
    furnish(b, t, near, group) {
      if (!near) {
        backdrop(b, t);
        return;
      }
      while (!ready) advance();
      const current = (fire = furnishLeague(group, ready));
      current.geometry.addEventListener('dispose', () => {
        if (fire === current) fire = null;
      });
      pending = ready = null;
    }
  });
  return walls;
}

// Give the guests destinations. Keep the four routes separate and
// leave both sides of the service counter free for an order.
function guests(member) {
  function visit(y, delay, ...points) {
    const [x, z, u, v] = points[0];
    const spot = member(x, z, y, Math.atan2(u - x, v - z), 'stand');
    const stops = points.map(([a, b, c, d, h, pause]) => {
      const [x, z] = world(a, b),
        [tx, tz] = world(c, d);
      return { x, z, tx, tz, h, pause };
    });
    stroll(spot, delay, stops, (rig, phase, t, at, p, dt) => {
      const dist = Math.hypot(p.tx - at.x, p.tz - at.z);
      const tilt = Math.atan2(rig.s * 1.62 - p.h, dist);
      rig.lookAround(dt, Math.sin(t * 0.97 + phase * 6) * 0.186, tilt + 0.05 * Math.sin(t * 1.15));
    });
    return spot;
  }
  // Information desk to the fireplace.
  visit(
    0,
    3.2,
    [4.84, -3.52, 4.36, -5.89, 1.54],
    [11.43, -3.18, 11.37, -8, 2.13, 0.73],
    [11.49, -14.5, 5.12, -14.9, 1, 0.4],
    [6.76, -14.89, 5.16, -14.8, 0.87]
  );
  // Look out into the garden and check the Lydia box office.
  visit(
    0,
    6.1,
    [22.79, -11.18, 26.76, -11.8, 1.15],
    [20.33, -17.42, 23.6, -20, 2.1, 1.4],
    [20.14, -27.1, 16.5, -34, 1.6, 0.65],
    [17.996, -34.07, 15.69, -34.1, 1.65]
  );
  // Choose something from the cold case before getting in line.
  visit(0, 1.7, [26.7, 15.38, 26.39, 14.2, 1.09], [37.39, 15.66, 36.02, 14.05, 0.98], [37.4, 32.97, 37.51, 34.52, 1.14]).cafe = true;
  // From the books on the upper landing into the ballroom.
  visit(
    LEVEL,
    4.31,
    [13.84, 20.73, 12.54, 21, 1.31],
    [17.7, 21.22, 19.4, 26.9, 2.9, 0.78],
    [18.36, 30.71, 23.92, 30.7, 2.68, 0.63],
    [26.19, 30.7, 31, 15.61, 3.21]
  );
}
