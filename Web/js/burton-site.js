// Keep the room drawing, exterior and navigation on the same datum.
// 42-foot square. The 120-foot bell chamber is measured from grade.
// Local x points east over Ingalls Mall. Local z points to the Diag.
export const X = 797.9,
  Z = 23.55,
  FLOOR = 40.64,
  HALF = 6.4;
export const BELFRY = 36.3,
  RISE = 0.17,
  EIGHT = BELFRY - RISE * 39,
  NINE = EIGHT + RISE * 20;
export const EAVES = 47.4,
  ROOF = 58.2;
export const ENTRY = 6.04,
  WIDTH = 2.34,
  HEAD = 2.72;
export const doors = [
  { key: 'Burton', name: 'Burton Memorial Tower', x: X + ENTRY, z: Z, nx: 1, nz: 0, arrive: { x: X + 16, z: Z } },
  { key: 'BurtonNorth', name: 'Burton Tower · North', x: X, z: Z - ENTRY, nx: 0, nz: -1, arrive: { x: X, z: Z - 15 } }
];

const up = {
  notice: 'Floor 8 · 39 steps to the bells',
  label: 'Elevator to floor 8',
  x: X - 4.06,
  z: Z,
  floor: FLOOR + EIGHT,
  heading: Math.PI / 2
};
const down = {
  notice: 'Lobby · Ingalls Mall',
  label: 'Elevator to lobby',
  x: X - 3.35,
  z: Z,
  floor: FLOOR,
  heading: Math.PI / 2
};
export function liftAt({ x, y, z }) {
  if (Math.abs(z - Z) > 1.53 || x < X - 5.8 || x > X - 2.8) return;
  if (Math.abs(y - FLOOR) < 0.46) return up;
  if (Math.abs(y - FLOOR - EIGHT) < 0.46) return down;
}

// The lift stops two flights short of the public walkway. One landing,
// two opposing runs. The deck has a well only over the returning run.
export const FOOT = -2.18,
  TURN = 3.52,
  NORTH = -1.22,
  DIVIDER = 1.2,
  SOUTH = 3.62,
  WALL = 5.78;
function flight(start, end, z, far, y, count) {
  const delta = (end - start) / count;
  const steps = Array.from({ length: count }, (_, i) => {
    const x = start + delta * i;
    return [Math.min(x, x + delta), z, Math.max(x, x + delta), far, y + (i + 1) * RISE];
  });
  const stride = {
    x0: X + FOOT,
    z0: Z + z,
    x1: X + TURN,
    z1: Z + far,
    ox: X + end,
    oz: Z + z,
    y0: FLOOR + y + count * RISE,
    ux: -Math.sign(delta),
    uz: 0,
    tread: Math.abs(delta),
    riser: RISE,
    flight: true
  };
  return { start, end, z, far, y, steps, stride };
}
export const stairs = [flight(FOOT, TURN, NORTH, DIVIDER, EIGHT, 20), flight(TURN, FOOT, DIVIDER, SOUTH, NINE, 19)];
export const platforms = [
  [-WALL, -WALL, WALL, DIVIDER],
  [-WALL, SOUTH, WALL, WALL],
  [-WALL, DIVIDER, FOOT, SOUTH],
  [TURN, DIVIDER, WALL, SOUTH]
];
export const UPPER = [
  [FOOT, DIVIDER, TURN, DIVIDER],
  [FOOT, SOUTH, TURN, SOUTH],
  [TURN, DIVIDER, TURN, SOUTH]
];
export const liftWall = -5.45;
export const entryPads = [
  [ENTRY, -1.85, ENTRY + 1.45, 1.85, -0.13],
  [-1.85, -ENTRY - 1.39, 1.85, -ENTRY, -0.12]
];

// A small glazed playing cabin beneath the wires, clear of the walk
// round the bells. West and east posts carry the longer I beams.
export const posts = [
  [-4, -3.83],
  [4, -3.83],
  [-4, 0.84],
  [4, 0.84],
  [4, 3.9]
];
export const CABIN = [-1.88, -4.42, 1.88, -0.38];
export const CABIN_ENTRY = 2.24;
