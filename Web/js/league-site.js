// U-M's League. Level the long runs of the 0.5 m survey in the axes of
// the Ingalls Mall entrance. +x looks through the arch, +z to North U.
// This keeps the courtyard open and the five door reveals square.
export const X = 867.25,
  Z = 40.5,
  F = 41.69,
  LEVEL = 5.1,
  CEIL = 4.76,
  HIGH = 12.6;
export const ANGLE = Math.atan2(1, 28),
  S = Math.sin(ANGLE),
  C = Math.cos(ANGLE);
export const world = (x, z) => [X + C * x + S * z, Z - S * x + C * z];
export const local = (x, z) => [C * (x - X) - S * (z - Z), S * (x - X) + C * (z - Z)];
export const corners = (x, z, u, v) =>
  [
    [x, z],
    [u, z],
    [u, v],
    [x, v]
  ].flatMap(([i, j]) => world(i, j));
export function bounds(ring) {
  let x0 = Infinity,
    x1 = -Infinity,
    z0 = Infinity,
    z1 = -Infinity;
  for (let i = 0; i < ring.length; i += 2) {
    const x = ring[i],
      z = ring[i + 1];
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  return { x0, x1, z0, z1 };
}
export const EAST = 25.27,
  NORTH = -45.8,
  SOUTH = 38.26;
export const footprint = [
  [0, -7],
  [4, -7],
  [4, -25.25],
  [7.6, -25.25],
  [7.6, NORTH],
  [47.44, NORTH],
  [47.44, -19.75],
  [37.88, -19.75],
  [37.88, -25.15],
  [EAST, -25.15],
  [EAST, -1.04],
  [29.74, -1.04],
  [29.74, 1.25],
  [41.9, 1.25],
  [41.9, 11.54],
  [46.28, 11.54],
  [46.28, 17.14],
  [42.12, 17.14],
  [42.12, 20],
  [46.8, 20],
  [46.8, SOUTH],
  [7.72, SOUTH],
  [7.72, 23.22],
  [4.17, 23.22],
  [4.17, 7],
  [0, 7]
];
export const ring = footprint.flatMap(([x, z]) => world(x, z));

export const WEST = { x: -0.542, z: 0, nx: -1, nz: 0, width: 2.26, head: 2.36, n: 6, landing: 1.53, half: 2.48 };
export const MALL = [-9.7, -1.55];
export const AXIS = 18.72,
  NORTH_DOOR = { x: AXIS, z: NORTH, nx: 0, nz: -1, width: 2.56, head: 2.65, n: 5, landing: 1.46, half: 2.25 };
export const SOUTH_DOOR = { x: AXIS, z: SOUTH, nx: 0, nz: 1, width: 2.66, head: 2.73, n: 4, landing: 1.9, half: 3.29 };
export const GARDEN = [-20.36, -3.28].map((z) => ({
  x: EAST,
  z,
  nx: 1,
  nz: 0,
  width: 2.25,
  head: 2.56,
  n: 4,
  landing: 1.08,
  half: 1.84
}));
export const entrances = [WEST, SOUTH_DOOR, NORTH_DOOR, ...GARDEN];
export const portals = entrances.map(({ x, z, nx, nz, width, head }) => {
  const [a, b] = world(x, z);
  return { x: a, z: b, nx: C * nx + S * nz, nz: C * nz - S * nx, width, head };
});
export function porch(d, i) {
  const lo = i === 0 ? -0.59 : d.landing + (i - 1) * 0.36;
  const hi = d.landing + i * 0.36;
  const { x, z, nx, nz, half } = d;
  return [
    x + Math.min(lo * nx, hi * nx) - Math.abs(nz) * half,
    z + Math.min(lo * nz, hi * nz) - Math.abs(nx) * half,
    x + Math.max(hi * nx, lo * nx) + Math.abs(nz) * half,
    z + Math.max(hi * nz, lo * nz) + Math.abs(nx) * half,
    -i * 0.16
  ];
}
export const LOBBY = 6.69,
  GALLERY = 15.26,
  WAY = 21.68;
// Stair under the long garden windows. The outer route arrives on the
// concourse, with sightlines to the entrance of the ballroom.
export const STAIR = WAY,
  TURN = 27.77,
  END = 31.64,
  MID = 7.06,
  SIDE = 4.48;
export const TREADS = 15;
export const RUN = (TURN - STAIR) / TREADS;
export const STEP = LEVEL / (TREADS * 2);
export const STAIR_TOP = MID + SIDE;
export const BALL = 13.4,
  BACK = 37.92;

// Hall, two long corridors and the room on either side of the stair.
// Geometry and collision use the same cuts through the floor and walls.
export const CONCOURSE = 12.23,
  LOUNGE = 4.29,
  FAR = -24.88,
  EAST_END = 41.48;
export const LANDING = MID - SIDE;
export const spaces = [
  [WEST.x, -LOBBY, GALLERY, LOBBY, 0, CEIL],
  [GALLERY, NORTH, WAY, SOUTH, 0, CEIL],
  [LOUNGE, FAR, GALLERY, -LOBBY, 0, CEIL],
  [WAY, -25.15, EAST, -1.04, 0, CEIL],
  [STAIR, LANDING, END, STAIR_TOP, 0, 11.48],
  [WAY, BALL, EAST_END, BACK, 0, CEIL],
  [CONCOURSE, LANDING, WAY, BACK, LEVEL, 11.48],
  [WAY, BALL, EAST_END, BACK, LEVEL, HIGH]
];
export const RAIL = [33.52, 34.45];
export const LOUNGE_ENTRY = 11.37,
  LOUNGE_HALF = 1.505;
export const ENTRY = [18.12, 30.7],
  OPEN = 1.72;
export function partitions(wall) {
  const along = (x, a, b, y = 0, Y = CEIL) => wall(x - 0.104, a, x + 0.104, b, y, Y);
  const across = (z, a, b, y = 0, Y = CEIL) => wall(a, z - 0.104, b, z + 0.104, y, Y);
  // Doors to the lounge. Leave two routes to the windows and café.
  across(-LOBBY, 0, LOUNGE_ENTRY - LOUNGE_HALF);
  across(-LOBBY, LOUNGE_ENTRY + LOUNGE_HALF, GALLERY);
  across(-LOBBY, LOUNGE_ENTRY - LOUNGE_HALF, LOUNGE_ENTRY + LOUNGE_HALF, 3.26);
  across(LOBBY, 0, GALLERY);
  across(FAR, LOUNGE, GALLERY);
  along(LOUNGE, FAR, -LOBBY);
  along(GALLERY, NORTH, -16.2);
  along(GALLERY, -12.84, -LOBBY);
  along(GALLERY, -16.2, -12.84, 3.26);
  along(GALLERY, LOBBY, SOUTH);
  along(WAY, NORTH, -25.15);
  along(WAY, -1.04, LANDING);
  along(WAY, MID, STAIR_TOP, 0, CEIL);
  along(WAY, STAIR_TOP, BALL);
  along(WAY, BACK, SOUTH);
  across(-25.15, WAY, EAST);
  across(-1.04, WAY, EAST);
  // The return flight opens west onto the concourse. No floor below it.
  across(LANDING, STAIR, END, 0, 11.48);
  across(STAIR_TOP, STAIR, END, 0, 11.48);
  along(END, LANDING, STAIR_TOP, 0, 11.48);
  along(STAIR, LANDING, MID, LEVEL - 0.34, 11.48);
  along(STAIR, STAIR_TOP, BALL, LEVEL, 11.48);
  along(CONCOURSE, LANDING, BACK, LEVEL, 11.48);
  across(LANDING, CONCOURSE, STAIR, LEVEL, 11.48);
  across(BACK, CONCOURSE, WAY, LEVEL, 11.48);
  for (const y of [0, LEVEL]) {
    const Y = y ? HIGH : CEIL;
    across(BALL, WAY, EAST_END, y, Y);
    across(BACK, WAY, EAST_END, y, Y);
    along(EAST_END, BALL, BACK, y, Y);
    let last = BALL;
    for (const z of ENTRY) {
      along(WAY, last, z - OPEN, y, Y);
      along(WAY, z - OPEN, z + OPEN, y + 3.31, Y);
      last = z + OPEN;
    }
    along(WAY, last, BACK, y, Y);
  }
}

const east = Math.PI / 2,
  north = Math.PI;
export const tables = [
  [26.35, 21],
  [30.82, 21],
  [35.29, 21],
  [39.26, 21],
  [26.35, 26.45],
  [30.82, 26.45],
  [35.29, 26.45],
  [39.26, 26.45]
];
export const chairs = [
  // High backed leather chairs around the fire.
  ...[-10.41, -19.52, -22.96].flatMap((z, i) =>
    [6.43, 9.46].map((x, j) => ({
      x,
      z,
      y: 0,
      yaw: j ? -east : east,
      style: 'club',
      pose: (i === 0 && !j) || (i === 2 && j) ? 'sit' : null
    }))
  ),
  // The six seats recessed in the gallery sit clear of the garden doors.
  ...[-17.08, -14.79, -12.5, -10.21, -7.92, -5.63].map((z, i) => ({
    x: 24.49,
    z,
    y: 0,
    yaw: -east,
    style: 'window',
    pose: i === 2 ? 'sit' : null
  })),
  ...tables.flatMap(([x, z], i) =>
    [-1, 1].map((s, j) => ({
      x,
      z: z + s * 1.013,
      y: 0,
      yaw: j ? north : 0,
      style: 'cafe',
      pose: [0, 3, 9, 10, 11, 14].includes(2 * i + j) ? 'sit' : null
    }))
  ),
  ...[16.6, 18.8, 21, 23.2, 25.4, 27.6, 29.8, 32, 34.2].map((z, i) => ({
    x: 40.52,
    z,
    y: LEVEL,
    yaw: -east,
    style: 'banquet',
    pose: i === 3 || i === 7 ? 'sit' : null
  })),
  ...[7.45, 9.42, 15.4, 25.5, 32.7].map((z) => ({ x: 13.03, z, y: LEVEL, yaw: east, style: 'club' }))
];
// Fixtures stand in the same local axes as the fitted panels.
// The café equipment has a clear patch at each end for a coffee.
export const fixtures = [
  [4.26, -17.24, 5.32, -12.53, 0, 3.72, 'fire'],
  [4.25, -24.63, 4.86, -17.27, 0, 2.88, 'case'],
  [4.25, -12.51, 4.86, -7.04, 0, 2.88, 'case'],
  ...[-10.41, -19.52, -22.96].map((z) => [7.48, z - 0.44, 8.4, z + 0.44, 0, 0.58, 'low']),
  [2.46, -5.42, 7.68, -4.48, 0, 1.07, 'info'],
  [5.47, 5.27, 11.38, 6.46, 0, 0.84, 'sofa'],
  [6.21, 3.58, 10.68, 4.61, 0, 0.42, 'low'],
  [16.18, -37.65, 17.04, -31.12, 0, 1.24, 'ticket'],
  [24.21, BALL, 28.67, 14.28, 0, 2.01, 'fridge'],
  [29.48, BALL, 39.91, 14.36, 0, 1.5, 'shelf'],
  [26.3, RAIL[1], 41.46, RAIL[1] + 0.78, 0, 1, 'counter'],
  [26.31, 37.18, 41.46, 37.9, 0, 2.71, 'display'],
  [23.56, 34.23, 26.3, 35.23, 0, 1.49, 'pastry'],
  [27.03, BALL, 35.9, 15.67, LEVEL, LEVEL + 0.61, 'dais'],
  [12.34, 18.8, 12.74, 23.1, LEVEL, LEVEL + 3, 'case']
];
