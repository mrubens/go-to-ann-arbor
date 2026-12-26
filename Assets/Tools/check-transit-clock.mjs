import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './offline-scene.mjs';
globalThis.Path2D = class extends Path2D {
  roundRect() {}
  arc() {}
  closePath() {}
  bezierCurveTo() {}
  quadraticCurveTo() {}
};

const THREE = await import('three/webgpu');
const {
  detroitInstant,
  setCalendarTime,
  setClockPreset,
  transitClock: clock,
  gameMoment
} = await import('../../Web/js/game-clock.js');
const { createSchedule, loadTheRide } = await import('../../Web/js/theride.js');
const { createTrafficSystem } = await import('../../Web/js/traffic.js');
const { buildRailways } = await import('../../Web/js/railways.js');
globalThis.__menorahWatch?.unref();

const service = (date, hm) => setCalendarTime(detroitInstant(date, hm));
assert(clock.live);
service('2026-03-08', '01:59');
const rev = clock.revision;
const start = gameMoment();
clock.advance(90);
assert(!clock.live);
assert.equal(gameMoment(), start);
assert.equal(clock.now, detroitInstant('2026-03-08', '03:00') + 30000);
setClockPreset('now');
assert.equal(clock.revision, rev);
setClockPreset('midnight');
assert.equal(clock.now, detroitInstant('2026-03-08', '23:00'));
setClockPreset('now');
assert.equal(clock.now, start);
service('2026-11-01', '01:15');
setClockPreset('midday');
assert.equal(clock.now, detroitInstant('2026-11-01', '12:00'));
setClockPreset('now');

const line = JSON.parse(readFileSync(new URL('../../Web/data/wolverine.json', import.meta.url)));
const rails = buildRailways(new THREE.Group(), [], line);
const train = rails.trains.find((t) => t.timetable);
const feed = await Promise.all(['theride', 'umbus'].map((s) => loadTheRide('./data/' + s + '.json.gz')));
assert(feed.every(Boolean));
let seed = 628;
Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const traffic = createTrafficSystem(new THREE.Group(), [], [], [], [], feed);
// Keep the two morning departure lanes available after the clock jump.
// A randomly placed car can legitimately defer either bus until later.
traffic.setTrafficShare(0);
globalThis.document = undefined;
const focus = new THREE.Vector3(847, 40, 39);
const dt = 1 / 30;
let sim = 0;
const update = () => {
  clock.advance(dt);
  traffic.update(dt, (sim += dt), focus, null, 'person');
};
const active = () => traffic.buses.filter((b) => b.edge);
service('2026-12-09', '09:10');
update();
const morning = active().length;
assert.ok(morning > 0);
for (const b of active()) assert.equal(b.serviceVersion, clock.revision);
const scheds = feed.map((data) => createSchedule(data, traffic.network));
const serviceCount = () => scheds.map((s) => s.activeTrips(clock.now).length);
const jobs = serviceCount();
assert(jobs.every((n) => n > 0));
const { trip } = scheds[0].activeTrips(clock.now)[0];
const startSec = scheds[0].secondsInto(trip, clock.now);
const signs = feed[0].stops.map((_, i) => scheds[0].departures(i, clock.now, 1)[0]);
const stop = signs.findIndex((d) => d && d.secs > 30 && d.secs < 400);
assert(stop >= 0);
clock.advance(25);
assert.equal(scheds[0].secondsInto(trip, clock.now), startSec + 25);
assert.equal(scheds[0].departures(stop, clock.now, 1)[0].secs, signs[stop].secs - 25);
service('2026-12-09', '03:10');
update();
assert.deepEqual(serviceCount(), [0, 0]);
assert.equal(active().length, 0);
service('2026-12-09', '09:10');
focus.set(648, 39, 470);
update();
assert(active().length > 0);
for (const b of active()) assert.equal(b.serviceVersion, clock.revision);

// The 9:10 NX used to turn off its route just beyond the CCTC.
// Check both the continuation of the trip and the last half block.
const blue = scheds[1];
const north = feed[1].trips.find((t) => blue.label(t).short === 'NX' && blue.label(t).headsign === 'North Campus');
assert.ok(north);
const cctc = north.findIndex((v, i) => i >= 5 && (i - 5) % 3 === 0 && blue.stopName(v).includes('Ruthven'));
assert.ok(cctc >= 5);
const atCampus = blue.placeAt(north, north[cctc + 1], 6);
assert.ok(atCampus);
const { route, next } = atCampus;
assert.equal(blue.stopName(route.stops[next + 1].stop), 'Power Center');
assert.equal(route.stops.at(-1).stop, north.at(-3));
for (let i = 1; i < route.edges.length; i++) {
  assert(route.edges[i - 1].moves.some((m) => m.to === route.edges[i]));
}
for (let i = 1; i < route.stops.length; i++) assert(route.stops[i].d > route.stops[i - 1].d);

// A rider keeps their vehicle across a calendar jump. Other unseen
// buses may be replaced from the new service day.
const bus = active().find((b) => b.route.stops[b.stopIx + 1]);
assert.ok(bus);
bus.dwellUntil = sim + 10;
bus.speed = 0;
const before = bus.stopIx;
bus.stopIx = bus.route.stops.length - 1;
assert.equal(traffic.boardBus(bus.x, bus.z, 7, true), false);
bus.stopIx = before;
const ride = traffic.boardBus(bus.x, bus.z, 7);
assert.ok(ride);
assert.equal(traffic.requestBusStop(), false);
bus.dwellUntil = 0;
assert.equal(traffic.requestBusStop(), true);
assert.equal(traffic.requestBusStop(), false);
assert.equal(traffic.busRide().call.age, 0);
bus.dwellUntil = sim + 10;
service('2026-12-09', '03:10');
update();
assert.equal(traffic.busRide()?.route, ride.route);
assert(traffic.leaveBus());
assert.equal(traffic.busRide(), null);
assert.equal(traffic.requestBusStop(), false);

let frames = 0;
for (const date of ['2026-12-23', '2026-04-16', '2028-07-09']) {
  service(date, '12:25');
  clock.advance(35);
  const tick = () => {
    clock.advance(dt);
    rails.update(dt);
    frames++;
  };
  tick();
  assert(!train.hidden);
  assert.equal(train.stopKey[0], '350');
  let speed = train.v;
  let s = train.s;
  for (let i = 0; i < 810; ++i) {
    tick();
    assert(train.v <= speed + 0.0001);
    assert((train.s - s) * train.dir >= -0.0001, 'rolled backwards while braking');
    speed = train.v;
    s = train.s;
  }
  assert.equal(train.v, 0);
  assert(Math.abs(train.s - train.platform - (train.dir * train.length) / 2) < 0.01);
  clock.advance(120);
  tick();
  assert(train.v > 0);
  service(date, '02:40');
  tick();
  assert(train.hidden);
}
setCalendarTime(null);
assert(clock.live);
assert(Math.abs(clock.now - Date.now()) < 100);
console.log({ morning, jobs, frames });
