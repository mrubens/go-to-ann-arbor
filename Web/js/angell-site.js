// The lobby and observation deck share the same elevator landing.
// Metres in the city survey, including the height of each floor.
export const LOBBY = 42.04,
  DECK = 64.12;
export const PORTICO = { x: 680.4, z: 320, nx: -1, nz: 0 };
export const LIFT = { x: 697.42, z: 320 };
export const DOME = { x: 688.25, z: 320, radius: 3.52 };
export const TELESCOPES = [
  { x: 696.7, z: 335.4 },
  { x: 681.8, z: 305.1 }
];

// Only dated open houses go on the calendar. The deck itself is an
// overlook even when the Student Astronomical Society isn't hosting.
const evenings = new Map([
  ['2026-09-11', 21],
  ['2026-09-25', 21],
  ['2026-10-09', 21],
  ['2026-10-23', 21],
  ['2026-11-06', 20],
  ['2026-11-20', 20],
  ['2026-12-04', 20],
  ['2027-01-29', 20],
  ['2027-02-12', 20],
  ['2027-02-26', 20],
  ['2027-03-19', 21],
  ['2027-04-02', 21],
  ['2027-04-16', 21]
]);
export function angellEvent(date) {
  const start = evenings.get(date);
  if (start)
    return {
      type: 'observatory',
      title: 'Astronomy open house',
      place: 'Angell Hall · Fifth floor',
      to: 'angell',
      time: start + ':30',
      when: start - 12 + '–' + (start - 10) + ' PM'
    };
}
export function openHouse({ year, month, day, hour }) {
  if (hour < 20 || hour >= 23) return false;
  const start = evenings.get(year + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0'));
  return start != null && hour >= start && hour < start + 2;
}

const goUp = { label: 'Elevator to observatory', x: 695.38, z: LIFT.z, heading: 0, floor: DECK };
const goDown = { label: 'Elevator to lobby', x: 694.8, z: LIFT.z, heading: -Math.PI / 2, floor: LOBBY };
const observe = TELESCOPES.map((tube) => ({ label: 'Look through telescope', tube }));
export function angellAction({ x, y, z }) {
  if (Math.abs(z - LIFT.z) < 1.92 && x > LIFT.x - 2.43 && x <= LIFT.x) {
    if (Math.abs(y - LOBBY) < 0.45) return goUp;
    if (Math.abs(y - DECK) < 0.45) return goDown;
  }
  if (Math.abs(y - DECK) < 0.46) return observe.find(({ tube }) => Math.hypot(tube.x - x, tube.z - z) < 2.17);
}
