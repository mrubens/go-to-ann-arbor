// Lamp: the time the game shows, for things that tell it (Burton Tower's clock faces and its bells, burton-bells.js).
// Under "Now" it is Ann Arbor's real time (America/Detroit); under a time preset it stands still at an hour that suits
// the look (the Night button says 23:00). lighting.js applyPreset says which is on.
import { hot } from '../lamp-game.js';

// seconds after local midnight each preset's clock shows
const PRESET_TIME = { midday: 12 * 3600, golden: 19 * 3600 + 30 * 60, twilight: 20 * 3600 + 40 * 60, midnight: 23 * 3600 };

// Only the simulated world reads this clock. Cooldowns, physics, network
// refreshes, saves and the real "Now" observation still use the system clock.
// A live code change can keep the old sky, moon and tower while making
// a new picker. Both generations must read the same simulated clock.
const clock = hot(import.meta).keep('worldClock', () => ({ pinned: null, preset: 'now' }));
export const worldNow = () => clock.pinned ?? Date.now();
export const calendarTime = () => clock.pinned;
export function setCalendarTime(ms) {
  if (ms !== null && !Number.isFinite(ms)) throw new RangeError('Invalid calendar time');
  clock.pinned = ms;
  resetTransit();
}

function setClockPreset(id) {
  const next = id || 'now';
  if (clock.preset === next) return;
  clock.preset = next;
  resetTransit();
}

// Detroit's offset from UTC (s), worked out again each minute (it changes twice a year)
let offset = 0, offsetAt = -Infinity;
const PARTS = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Detroit', year: 'numeric', month: 'numeric', day: 'numeric',
  hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23'
});
export function detroitParts(ms = worldNow()) {
  const p = {};
  for (const { type, value } of PARTS.formatToParts(new Date(ms))) if (type !== 'literal') p[type] = +value;
  return p;
}
export const two = n => String(n).padStart(2, '0');
export const isoDay = ({ year, month, day }) => `${year}-${two(month)}-${two(day)}`;

// Match a wall-clock minute independently of the browser's timezone. Try
// Detroit's daylight offset first on a repeated hour. A skipped minute
// or an impossible date has no matching instant.
export function detroitInstant(ymd, hm) {
  if (!/^\d{4}-\d\d-\d\d$/.test(ymd) || !/^\d\d:\d\d$/.test(hm)) return null;
  const [y, m, d] = ymd.split('-').map(Number), [h, minute] = hm.split(':').map(Number);
  for (const west of [4, 5]) {
    const ms = Date.UTC(y, m - 1, d, h + west, minute);
    const p = detroitParts(ms);
    if (p.year === y && p.month === m && p.day === d && p.hour === h && p.minute === minute) return ms;
  }
  return null;
}

function detroitOffset(ms) {
  if (Math.floor(ms / 60e3) === Math.floor(offsetAt / 60e3)) return offset;
  const p = detroitParts(ms);
  const asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  offset = Math.round((asUTC - Math.floor(ms / 1000) * 1000) / 1000);
  offsetAt = ms;
  return offset;
}

// { sec: seconds after local midnight (with fractions), live: true under "Now" }
function gameTime(ms = worldNow()) {
  const { preset, pinned } = clock;
  if (preset !== 'now' && PRESET_TIME[preset] != null) return { sec: PRESET_TIME[preset], live: false };
  const local = ms / 1000 + detroitOffset(ms);
  return { sec: ((local % 86400) + 86400) % 86400, live: pinned == null };
}

let presetDay, presetId, presetMoment;
// the moment the game shows, as a Date's milliseconds: now under "Now", and under a preset today at its hour (for the
// stars, sky-stars.js)
function gameMoment(ms = worldNow()) {
  const { preset } = clock;
  if (preset === 'now' || PRESET_TIME[preset] == null) return ms;
  const offset = detroitOffset(ms);
  const day = Math.floor((ms / 1000 + offset) / 86400);
  if (presetId === preset && presetDay === day) return presetMoment;
  presetId = preset;
  presetDay = day;
  const estimate = (day * 86400 + PRESET_TIME[preset] - offset) * 1000;
  // A preset may fall on the other side of a Detroit clock change.
  presetMoment = estimate + (offset - detroitOffset(estimate)) * 1000;
  return presetMoment;
}

// The selected sky stays still for photos, but riders must be able to
// wait for the next bus. Start the timetable at the chosen moment and
// advance it with play. Weather refreshes don't rewind a trip in progress.
function resetTransit() {
  clock.service = clock.pinned == null && !PRESET_TIME[clock.preset] ? null : gameMoment();
  clock.revision = (clock.revision || 0) + 1;
}
if (clock.revision == null) resetTransit();

export const transitClock = {
  get live() { return clock.service == null; },
  get revision() { return clock.revision; },
  get now() { return clock.service ?? Date.now(); },
  advance(dt) {
    if (!this.live && dt > 0 && Number.isFinite(dt)) clock.service += dt * 1000;
  }
};

export { setClockPreset, gameTime, gameMoment, PRESET_TIME };
