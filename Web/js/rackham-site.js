// Horace H. Rackham Building. Local x runs east from the centreline,
// z is city z (positive south) and heights are relative to the front sill.
// Both the low-res terrain and the 10 m survey fit under this same rake.
export const CENTRE = 833.5,
  FLOOR = 42.72,
  FRONT = -105.8,
  LOBBY = -116.6,
  ORIGIN = -148.25;
export const HALF = 16.13,
  WING = 24.78,
  LAND = 21.55,
  LEVEL = 5.28,
  HIGH = LEVEL + 10.24;
export const SIDES = [-1, 1],
  BAYS = [0, -5.55, 5.55],
  DOOR = 2.34,
  HEAD = 3.24;
export const ARCHES = [0, -7.55, 7.55],
  PORTAL = 2.88;
export const APRON = 5.18,
  BASE = -1.32,
  STAGE = BASE + 1.02,
  ARCADE = 28.33,
  RADIUS = 31.65,
  CEILING = 8.08;
export const at = (angle, r) => [Math.sin(angle) * r, ORIGIN + Math.cos(angle) * r];
export const height = (r) => BASE * Math.max(0, Math.min(1, (26.74 - r) / 19.02));
export const round = (r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => at(a + ((b - a) * i) / n, r));
export const piers = SIDES.flatMap((s) => Array.from({ length: 7 }, (_, i) => (s * (i + 1) * Math.PI) / 16));
export const angle = 0.59,
  stageTread = 0.266,
  reach = 5.07,
  stairWidth = 1.84;
export function stagePoint(s, r, u) {
  return [s * (r * Math.sin(angle) + u * Math.cos(angle)), ORIGIN + r * Math.cos(angle) - u * Math.sin(angle)];
}
export const lectern = { x: -0.74, z: ORIGIN + 2.74 };

// The whole stair fits between the plaza and the threshold. A few
// bottom treads disappear naturally on the coarser phone hillside.
export const steps = Array.from({ length: 16 }, (_, i) => ({
  end: -102.56 + i * 0.438,
  y: -0.17 * i
}));
export const divider = -111.2;
export const stairs = SIDES.flatMap((s) => [
  { from: s * HALF, to: s * LAND, z: LOBBY, far: divider, y: 0 },
  { from: s * LAND, to: s * HALF, z: divider, far: FRONT, y: LEVEL / 2 }
]);
export const count = 15;
export const tread = (f, i) => f.from + (i * (f.to - f.from)) / count;
export const rise = (f, i) => f.y + (i * LEVEL) / (count * 2);

// U-M SMTD, https://smtd.umich.edu/wp-content/uploads/2022/06/RA-seatchart.pdf
// Same capacity by section. The game opens up the stage steps and
// centre cross aisle. Leave breaks in R instead of packing it solid.
const front = [
  [6, 8, 10, 12, 14, 16],
  [12, 15, 17, 19, 21, 23],
  [7, 9, 13, 15, 17, 20]
];
const rear = [
  [9, 10, 11, 12, 13, 14, 15, 16, 17, 6],
  [13, 14, 15, 16, 17, 18, 19, 20, 21, 17],
  [14, 15, 16, 17, 18, 19, 20, 21, 22, 12],
  [13, 14, 15, 16, 17, 18, 19, 20, 21, 17],
  [11, 12, 13, 14, 15, 16, 17, 18, 19, 14]
];
export const aisles = [1.5, 4.5, 7.5].map((n) => (n * Math.PI) / 16);
export const frontAisle = angle;
export function* banks() {
  for (const near of [true, false]) {
    const rows = near ? front : rear;
    for (let j = 0; j < rows.length; ++j) {
      const k = (rows.length - 1) / 2 - j;
      for (let i = 0; i < rows[j].length; ++i) {
        const row = (near ? 0 : 6) + i;
        const r = near ? 8.18 + 1.08 * i : 16.34 + 1.09 * i;
        const seats = rows[j][i];
        const offset = near ? frontAisle : aisles[0];
        const mid = k * offset * 2;
        const span = 2 * offset - 2.1 / r;
        const extent = near && k ? (1.44 - frontAisle) * r - 1.05 : span * r;
        const width = Math.min(0.627, extent / (row === 15 ? 23 : seats));
        const trim = (span - (seats * width) / r) / 2;
        const start = mid - span / 2 + (Math.abs(k) === (near ? 1 : 2) && i !== 9 ? (k > 0 ? 0 : 2 * trim) : trim);
        const pack = (a, n) => ({ row, section: (near ? 1 : 4) + j, r, y: height(r), width, a, n });
        if (row !== 15) yield pack(start, seats);
        else {
          const left = Math.floor(seats / 2);
          yield pack(mid - span / 2, left);
          yield pack(mid + span / 2 - ((seats - left) * width) / r, seats - left);
        }
      }
    }
  }
}
export const seatAngle = ({ a, r, width }, i) => a + ((i + 0.5) * width) / r;

// Octagonal study tables, smaller reading lamps and high-backed
// chairs. The inner side of each table is clear to the centre aisle.
export const reading = SIDES.flatMap((s) =>
  [-11.1, -5.55, 0, 5.55, 11.1].map((x, i) => ({
    x,
    z: divider + s * 2.83,
    style: (i + (s > 0 ? 1 : 0)) % 3,
    lamp: s < 0,
    reader: (s > 0 && i === 1) || (s < 0 && (i === 2 || i === 4))
  }))
);
