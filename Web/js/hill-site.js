// Hill Auditorium. Metres east of the organ centreline, city z (south),
// and heights above the North University threshold. Keep these independent
// of the terrain sample spacing on desktop and mobile.
export const CENTRE = 769.35,
  FRONT = 81.6,
  FLOOR = 41.55;
export const BAYS = [0, -6.22, 6.22, -12.44, 12.44],
  DOOR = 2.4,
  HEAD = 2.72;
// The low end of the plaza falls another 53 cm on the coarser
// terrain. Carry the last two treads into the higher paving uphill.
export const STOOP = [0, -0.19, -0.38, -0.57, -0.76, -0.95];
export const MAIN = 0,
  MEZZ = 5.7,
  BALCONY = 11.1,
  STAGE = 1.08;
export const LOBBY = 70.6,
  LANDING = 68.65,
  RETURN = 78.55;
export const SIDES = [-1, 1],
  WALL = 21.6,
  WING = 17.06;
export const bend = (x) => (x * x) / 112;
export const lip = (x) => 41.12 - bend(x);
export const stageWidth = 12.2;
export const caseWidth = 6.46,
  caseFront = 32.73,
  wallEnd = 35.48;
export const fan = (z) => Math.min(WALL, 11.5 + (z - 31) * 0.505);

// UMS seat map, compressed to leave the end seats, aisles and two
// crossovers navigable even with a dog. The radius is common to the
// rows, risers, guardrails and collision strips.
export const tiers = [
  { front: 42, first: 44.98, count: 7, pitch: 0.97, rise: 0, back: MAIN, width: 11.9 },
  { front: 52, first: 53.74, count: 12, pitch: 0.97, rise: 0, back: MAIN, width: 18.4 },
  { front: 56.17, first: 58.46, count: 7, pitch: 0.95, rise: 0.2, back: MEZZ, width: 18.4 },
  { front: 61, first: 63.12, count: 8, pitch: 0.91, rise: 0.36, back: BALCONY, width: 18.4 }
];
export const frontHeight = (t) => t.back - (t.count - 1) * t.rise;
export const rowHeight = (t, i) => frontHeight(t) + i * t.rise;
export const rowZ = (t, i) => t.first + i * t.pitch;
export function sections(t, row) {
  const end = t.width + (t.width < 13 ? row * 0.33 : row * 0.072);
  // One concession to the game camera: keep the centre doors aligned
  // with an uninterrupted aisle instead of ending at a chair back.
  const blocks = t.rise
    ? [[-4.28, 4.28]]
    : [
        [-4.28, -1.17],
        [1.17, 4.28]
      ];
  for (const s of SIDES) {
    const span = (lo, hi) => blocks.push(s > 0 ? [lo, hi] : [-hi, -lo]);
    if (t.width < 13) span(6.57, end);
    else {
      span(6.57, 11.55);
      span(13.74, end);
    }
  }
  return blocks;
}

// Stairs to the mezzanine run north along both side walls. The return
// flights lead south to the rear of the balcony. One short flight either
// side of the apron reaches the stage from the front cross aisle.
export const flights = SIDES.flatMap((s) => [
  { x: s * 15.58, width: 2.82, from: RETURN, to: LANDING, y: MAIN, top: MEZZ, count: 32 },
  { x: s * 12.62, width: 2.82, from: LANDING, to: RETURN, y: MEZZ, top: BALCONY, count: 30 },
  { x: s * 9.35, width: 2.35, from: 42.02, to: 40.12, y: MAIN, top: STAGE, count: 6 }
]);
// Even spacing along the row with a small increase in chair width on
// the curves. Negative indices count from the other end of the bank.
export function chairAt(a, b, i) {
  const n = Math.round((b - a) / 0.61);
  const pitch = (b - a) / n;
  const x = a + pitch * ((i < 0 ? n + i : i) + 0.5);
  const yaw = Math.atan(x / 56);
  return { n, x, yaw, width: pitch / Math.cos(yaw) };
}

export const stepHeight = (f, i) => f.y + ((i + 1) * (f.top - f.y)) / f.count;
export const stepZ = (f, i) => f.from + (i * (f.to - f.from)) / f.count;
