// West is State Street. Survey 22472 is one outline, including the original
// portico on the SOUTH half and the Frankel Wing on the north. Ground plans
// and circulation follow UMMA's 2024 visitor guide. The mezzanine exhibits
// share the two public floors. All heights relative to the glass entrance.
export const FLOOR = 40.48,
  HALL = 0.68,
  UPPER = 6.28;
// The sign on the projecting canopy is visible from either plaza.
const canopy = { depth: 2.079, bottom: 3.156, height: .484, width: 5.15 };
export const entries = [
  {
    key: 'UMMA',
    name: 'University of Michigan Museum of Art',
    x: 696.5,
    z: 445,
    nx: -1,
    nz: 0,
    width: 2.68,
    head: 2.8,
    canopy,
    y: 0,
    arrive: { x: 686, z: 445 }
  },
  {
    key: 'UMMAEast',
    name: 'Museum of Art · East',
    x: 713,
    z: 445,
    nx: 1,
    nz: 0,
    width: 2.68,
    head: 2.8,
    canopy,
    y: 0,
    arrive: { x: 721.25, z: 445 }
  },
  {
    key: 'AlumniHall',
    name: 'Alumni Memorial Hall',
    x: 682,
    z: 472,
    nx: -1,
    nz: 0,
    width: 2.8,
    head: 3.34,
    y: HALL,
    arrive: { x: 671.5, z: 472 }
  }
];

// x, z, X, Z, floor, ceiling. Full-height rooms keep cameras in the two
// light wells as they pass the edge of a floor or a stair landing.
export const wings = [
  [678.5, 417.5, 738.5, 431.5, 0, 13.5],
  [678.5, 431.5, 696.5, 433, 0, 13.5],
  [696.5, 431.5, 713, 455, 0, 13.5],
  [682, 455, 719.5, 481.5, HALL, 11.8],
  [684.5, 481.5, 719.5, 489.5, HALL, 11.8],
  [719.5, 466, 725.5, 478, HALL, 11.8]
];
export const stoops = [
  [695.1, 442.6, 696.5, 447.4, -0.14],
  [713, 442.6, 714.4, 447.4, -0.14],
  [677.5, 464, 682, 480, HALL]
];

// Stair rectangles are measured from the foot of the flight to the upper
// landing. The same pitch drives the rig, visual treads and walking decks.
function flight(x, z, X, Z, y, Y, count, axis) {
  const length = axis === 'x' ? X - x : Z - z;
  const dx = axis === 'x' ? length / count : 0;
  const dz = dx ? 0 : length / count;
  const steps = [];
  for (let i = 0; i < count; i++)
    steps.push([x + i * dx, z + i * dz, X - (count - i - 1) * dx, Z - (count - i - 1) * dz, y + ((Y - y) * (i + 1)) / count]);
  return {
    x,
    z,
    X,
    Z,
    y,
    Y,
    steps,
    stride: {
      x0: x,
      z0: z,
      x1: X,
      z1: Z,
      ox: X,
      oz: Z,
      y0: FLOOR + Y,
      ux: dx ? -1 : 0,
      uz: dz ? -1 : 0,
      tread: length / count,
      riser: (Y - y) / count,
      flight: true
    }
  };
}
export const stairs = [
  flight(678.5, 420.1, 682.3, 430.3, 0, UPPER, 36, 'z'),
  flight(687.8, 485.4, 698.04, 489.5, HALL, UPPER, 32, 'x')
];
export const portico = flight(674.14, 465.6, 677.5, 478.4, HALL - 1.36, HALL, 8, 'x');
export const threshold = flight(701, 453.4, 708.5, 455, 0, HALL, 4, 'z');

export const atrium = [700.5, 421.2, 708.5, 450.25];
export const apse = [695, 466.5, 716.5, 477.5],
  cut = 2.8;
export const gallery = [
  [697.8, 466.5],
  [702.9, 466.5],
  [708, 466.5],
  [713.7, 466.5],
  [716.5, 469.3],
  [716.5, 474.7],
  [713.7, 477.5],
  [708, 477.5],
  [702.9, 477.5],
  [697.8, 477.5],
  [695, 474.7],
  [695, 469.3]
];

// Leave the stairs and both light wells open. Four triangles complete
// the chamfered corners of the apse in both geometry and support.
function outside([x, z, X, Z], [a, b, A, B]) {
  if (a >= X || A <= x || b >= Z || B <= z) return [[x, z, X, Z]];
  const out = [];
  if (b > z) out.push([x, z, X, b]);
  if (B < Z) out.push([x, B, X, Z]);
  if (a > x) out.push([x, Math.max(z, b), a, Math.min(Z, B)]);
  if (A < X) out.push([A, Math.max(z, b), X, Math.min(Z, B)]);
  return out;
}
export const decks = [atrium, apse, ...stairs.map((s) => [s.x, s.z, s.X, s.Z])].reduce(
  (all, gap) => all.flatMap((box) => outside(box, gap)),
  wings.map((r) => r.slice(0, 4))
);
export const corners = [];
for (const x of [apse[0], apse[2]])
  for (const z of [apse[1], apse[3]]) {
    const u = x === apse[0] ? cut : -cut,
      v = z === apse[1] ? cut : -cut;
    corners.push([x, z, x + u, z, x, z + v]);
  }
export const rails = [];
for (const [i, a] of gallery.entries()) rails.push([...a, ...gallery[(i + 1) % gallery.length], 'bronze']);
const [x, z, X, Z] = atrium;
rails.push([x, z, X, z], [X, z, X, Z], [X, Z, x, Z], [x, Z, x, z]);
for (const { x, z, X, Z, stride } of stairs) {
  if (stride.uz) rails.push([x, z, X, z], [X, z, X, Z]);
  else rails.push([x, z, x, Z], [x, z, X, z]);
}

// Interior walls end at the jambs. The flights always have space to
// land before a turn and the State St doors look right down the apse.
export const partitions = [
  [696.5, 454.68, 701, 455.14],
  [708.5, 454.68, 713, 455.14],
  [692.6, 455, 693, 469.35],
  [692.6, 474.65, 693, 481.86],
  [693, 461.65, 702.5, 462],
  [708, 461.65, 719.5, 462],
  [693, 481.86, 702.5, 482.2],
  [708, 481.86, 719.5, 482.2]
];

export const benches = [
  // centre, level, facing. An offset leaves access to each label.
  [688, 460, HALL, -1, 0],
  [705.6, 468.15, HALL, 0, 1],
  [705.6, 475.85, HALL, 0, -1],
  [686.8, 426.3, 0, 0, -1],
  [690, 424.9, UPPER, 0, 1],
  [720.5, 425.5, UPPER, 0, -1],
  [700.35, 464.2, UPPER, 0, -1],
  [711.75, 479.8, UPPER, 0, 1],
  [688, 469.5, UPPER, 0, 1]
];
export const tables = [
  [719, 419.65],
  [723.7, 419.65],
  [728.4, 419.65],
  [733.1, 419.65],
  [731.3, 425.4],
  [719.9, 425.4]
];
export const desk = [709.25, 437.3, 710.17, 441.95];
export const bar = [723.35, 427.35, 736, 428.1];
export const machine = 728.2;

export const statues = [
  { name: 'Flora', x: 713.49, z: 468.73 },
  { name: 'Nydia', x: 713.49, z: 475.27 }
];
