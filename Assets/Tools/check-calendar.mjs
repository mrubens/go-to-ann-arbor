import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { calendarTime, detroitInstant, detroitParts, setCalendarTime, isoDay, gameMoment, gameTime, setClockPreset } = await import('../../Web/js/game-clock.js');
const { LIFE, setStreetLife } = await import('../../Web/js/street-life.js');
const { seasonDate, refreshSeason, onSeason } = await import('../../Web/js/seasons.js');
const { townTime } = await import('../../Web/js/town-clock.js');
const { calendarWeather, weatherAt } = await import('../../Web/js/calendar-weather.js');
const { onThisDay, seasonTips } = await import('../../Web/js/ann-arbor-events.js');

assert.equal(detroitInstant('2025-02-29', '09:01'), null);
assert.equal(detroitInstant('2024-02-29', '24:01'), null);
assert.equal(detroitInstant('2026-03-08', '02:15'), null);
assert.equal(detroitInstant('2026-11-01', '01:15'), Date.parse('2026-11-01T05:15Z'));
assert.equal(detroitInstant('2026-07-06', '21:10'), Date.parse('2026-07-07T01:10Z'));
const date = '2025-02-15', ms = detroitInstant(date, '10:25');
assert.equal(ms, Date.parse('2025-02-15T15:25Z'));
let days = [];
onSeason(day => days.push(day));
setCalendarTime(ms);
refreshSeason();
setStreetLife('now', { kind: 'snow', tempF: 27 });
assert.equal(isoDay(detroitParts()), date);
assert.equal(seasonDate(), date);
assert.equal(days.at(-1), 45);
assert.deepEqual([LIFE.year, LIFE.month, LIFE.day, LIFE.weekday, LIFE.snow], [2025, 2, 15, 6, true]);
assert.equal(townTime().hour, LIFE.hour);
assert.equal(gameMoment(), ms);
assert.deepEqual(gameTime(), { sec: 37500, live: false });
setClockPreset('midnight');
assert.equal(gameTime().sec, 23 * 3600);
assert.equal(isoDay(detroitParts(gameMoment())), date);
setClockPreset('now');
setCalendarTime(detroitInstant('2026-02-15', '15:00'));
assert.ok(refreshSeason(), 'a different year on the same ordinal day');
assert.ok(onThisDay('2026-12-25').some(e => e.type === 'lights'));
assert.ok(seasonTips(date, ms).some(e => e.type === 'ice'));
setCalendarTime(null);
refreshSeason();
assert.equal(calendarTime(), null);
assert.equal(gameTime().live, true);

const hourly = { time: [15, 16, 17, 18, 19].map(h => Date.UTC(2025, 1, 15, h) / 1000),
  temperature_2m: [27, 49, 61, 50, null], weather_code: [73, 61, 95, 0, 1],
  snow_depth: [.17], snowfall: [.7], wind_speed_10m: [4], wind_direction_10m: [90] };
const H = 36e5;
assert.equal(weatherAt(hourly, ms, 'Historical estimate').wind[0], -4);
assert.equal(weatherAt(hourly, ms, 'Historical estimate').depth, .17);
assert.equal(weatherAt(hourly, ms + H).kind, 'rain');
assert.equal(weatherAt(hourly, ms + 2 * H).thunder, 'here');
assert.equal(weatherAt(hourly, ms + 3 * H).amount, 0);
assert.equal(weatherAt(hourly, ms + 4 * H), null);
assert.equal(weatherAt(hourly, ms - H), null);
const saved = globalThis.fetch;
let urls = [];
globalThis.fetch = async url => {
  urls.push(new URL(url));
  return Response.json({ hourly });
};
try {
  const [a, b] = await Promise.all([calendarWeather(ms), calendarWeather(ms + H)]);
  assert.equal(a.kind, 'snow');
  assert.equal(b.kind, 'rain');
  assert.equal(urls.length, 1);
  assert.equal(urls[0].searchParams.get('start_date'), date);
  assert.equal(urls[0].searchParams.get('end_date'), '2025-02-16');
  assert.equal(await calendarWeather(Date.now() + 20 * 864e5), null);
  assert.equal(urls.length, 1);
  globalThis.fetch = async () => { throw new Error('offline'); };
  assert.equal(await calendarWeather(ms - 24 * H), null);
} finally { globalThis.fetch = saved; }
const THREE = await import('three/webgpu');
const { LightingSystem } = await import('../../Web/js/lighting.js');
// Simulate a retained light reading an earlier clock during a live
// update. The picker supplies the instant even when both skies are 'now'.
const lighting = new LightingSystem(new THREE.Scene());
try {
  const noon = detroitInstant('2026-12-14','12:00');
  const midnight = detroitInstant('2026-12-14','00:00');
  setCalendarTime(midnight);
  lighting.weather = { kind: 'snow' };
  lighting.applyPreset('now', true);
  assert.equal(lighting.lookId, 'midnight');
  assert.ok(lighting.uNightFactor.value > .8);
  lighting.applyPreset('now', true, 0, noon);
  assert.equal(lighting.lookId, 'midday');
  assert.equal(lighting.uNightFactor.value, 0);
  assert.ok(lighting.shown.skySunDir.y > .35);
  lighting.weather = { kind: 'cloudy' };
  lighting.applyPreset('now', true, 0, detroitInstant('2026-12-21','12:00'));
  assert.equal(lighting.uNightFactor.value, 0);
  lighting.applyPreset('now', true, 0, midnight);
  assert.ok(lighting.uNightFactor.value > .8);
} finally {
  setCalendarTime(null);
  lighting.release();
}
// The first mid-session snow change spreads new shader work across
// frames. Shared materials enter once and excluded materials stay dry.
const { dressForSnow, prepareSnow, spreadSnowWork } = await import('../../Web/js/snow-cover.js');
globalThis.__menorahWatch?.unref();
const mats = Array.from({ length: 4 }, () => new THREE.MeshStandardNodeMaterial());
mats[3].userData.snow = 0;
const group = new THREE.Group(), queue = new Set();
for (const m of [...mats, mats[0]]) group.add(new THREE.Mesh(new THREE.BoxGeometry(), m));
dressForSnow(group, null, queue);
assert.equal(queue.size, 3);
assert.equal(prepareSnow(queue, 1), false);
assert.ok(mats[0].userData.snowDressed && !mats[1].userData.snowDressed);
assert.equal(prepareSnow(queue, 2), true);
assert.ok(!mats[3].userData.snowDressed);
assert.equal(dressForSnow(group), 0);
// Keep nearby materials in different batches even if the last column
// is short. Returning to the same queue after a thaw must lose no work.
const blocks = Array.from({ length: 409 }, () => new THREE.MeshStandardNodeMaterial());
const pending = new Set(blocks);
spreadSnowWork(pending);
assert.equal(pending.size, blocks.length);
assert.equal(prepareSnow(pending), false);
assert.equal(blocks.slice(0, 30).filter(m => m.userData.snowDressed).length, 1);
while (pending.size) prepareSnow(pending);
assert.ok(blocks.every(m => m.userData.snowDressed));
console.log('Ann Arbor clock, DST, seasonal changes, street life, weather estimates and offline behavior passed.');
