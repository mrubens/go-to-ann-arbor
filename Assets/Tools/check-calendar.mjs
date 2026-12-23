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
// Every listing goes somewhere: a place in the Teleport menu, the Pioneer
// tailgates, or a fire that is really burning at that moment.
{
  const { TELEPORT_LOCATIONS } = await import('../../Web/js/city-config.js');
  const { fireNear, fireChance, gather } = await import('../../Web/js/backyard-fires.js');
  const { sunTimes } = await import('../../Web/js/lighting.js');
  const { inPark } = await import('../../Web/js/outdoors.js');
  const seen = new Set();
  let fires = 0;
  for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += 864e5) {
    const day = new Date(t).toISOString().slice(0, 10), { set } = sunTimes(detroitInstant(day, '12:00'));
    for (const e of [...onThisDay(day), ...seasonTips(day, set)]) {
      const at = detroitInstant(day, e.time);
      assert.ok(at, `${day} ${e.title} has a time`);
      seen.add(e.to);
      if (e.to === 'tailgate') continue;
      if (e.to !== 'fire') { assert.ok(TELEPORT_LOCATIONS[e.to], `${day} ${e.title} has a place`); continue; }
      const spot = fireNear(at, { x: 1000, z: 1000 });
      assert.ok(spot, `${day} has a fire to visit`);
      setCalendarTime(at);
      setStreetLife('now', { kind: 'fair', amount: 0, tempF: 60 });
      const p = detroitParts(set), sunset = p.hour + p.minute / 60;
      assert.ok(gather(LIFE, fireChance(LIFE, LIFE.hour, sunset, null, 0), LIFE.hour, sunset)
        .some(([x, z]) => x === spot.fire.x && z === spot.fire.z), `${day}'s fire is lit in town`);
      assert.ok(Math.hypot(spot.x - spot.fire.x, spot.z - spot.fire.z) > 2.6);
      fires++;
    }
  }
  assert.ok(fires > 15);
  for (const to of ['market','mainst','diag','buhr','gallup','doyle','countyfarm','arb','tailgate','stadium','yost','crisler','fisher','hutchins'])
    assert.ok(seen.has(to), to);
  assert.ok(inPark(TELEPORT_LOCATIONS.countyfarm.x, TELEPORT_LOCATIONS.countyfarm.z), 'fireflies need a park');
}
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
// The normal warm-up includes the snow path, even at zero depth. A
// change of depth must leave the materials and their shader versions alone.
const { dressForSnow, groundCover } = await import('../../Web/js/snow-cover.js');
const { cityUniforms } = await import('../../Web/js/tsl-materials.js');
globalThis.__menorahWatch?.unref();
const mats = Array.from({ length: 4 }, () => new THREE.MeshStandardNodeMaterial());
mats[1].userData.plowed = true;
mats[2].userData.snowSurface = 'grass';
mats[3].userData.snow = 0;
const group = new THREE.Group();
for (const m of [...mats, mats[0]]) group.add(new THREE.Mesh(new THREE.BoxGeometry(), m));
assert.equal(dressForSnow(group), 3);
assert.ok(!mats[3].userData.snowDressed);
const versions = mats.map(m=>m.version);
for (const depth of [.095, .01, 0, .12, 0]) {
  cityUniforms.uSnow.value = groundCover(depth);
  assert.equal(dressForSnow(group), 0);
  assert.deepEqual(mats.map(m=>m.version), versions);
}
console.log('Ann Arbor clock, DST, seasonal changes, street life, weather estimates and offline behavior passed.');
