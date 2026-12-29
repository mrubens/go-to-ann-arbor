// node Assets/Tools/check-league.mjs [full|light|slow|phone]
import assert from 'node:assert/strict';
import { visit } from './walk-campus.mjs';
import {
  world,
  local,
  MALL,
  F,
  entrances as doors,
  ANGLE,
  AXIS,
  NORTH,
  SOUTH,
  LEVEL,
  MID,
  SIDE,
  STAIR,
  LOUNGE_ENTRY,
  BALL,
  ENTRY
} from '../../Web/js/league-site.js';
const { setStreetLife } = await import('../../Web/js/street-life.js');
const { groundHeight } = await import('../../Web/js/terrain.js');
const { TRAILS } = await import('../../Web/js/hiking-trails.js');
const { TELEPORT_LOCATIONS } = await import('../../Web/js/city-config.js');
const { createSeats } = await import('../../Web/js/seats.js');
const { PersonRig } = await import('../../Web/js/pedestrians.js');
const { sp, cm, walk, group, seats, point, room, clear, height, tick, trace, stride, checkSeats, finish } = visit('League', 64000, {
  deferred: true
});
const model = group.getObjectByName(sp.name).geometry;
const shade = model.getAttribute('bounce');
assert.equal(shade.count, model.getAttribute('position').count);
assert(
  shade.array.some((i) => i !== 0),
  'No baked light'
);
assert.equal(doors.length, 5);
assert.equal(sp.doors.length, 10);
const arrival = TELEPORT_LOCATIONS.league;
assert(Math.hypot(arrival.x - sp.arrive.x, arrival.z - sp.arrive.z) < 0.03);
const at = ([x, z], y = 0) => {
  const [a, b] = world(x, z);
  return [a, y === null ? height(a, groundHeight(a, b), b) : F + y, b];
};
const hearth = group.getObjectByName('League hearth');
for (const [time, tempF, lit] of [
  ['midday', 40, true],
  ['midday', 70, false],
  ['midnight', 30, false],
  ['midday', 24, true]
]) {
  setStreetLife(time, { tempF });
  tick(...at([9, -13]));
  assert.equal(sp.hearth.lit, lit);
  assert.equal(hearth.visible, lit);
}
setStreetLife('midday');
// The north steps put most of the guests in the far batch. Count
// actual instances, including people outside the current camera view.
for (const p of [
  [0, 0],
  [20, -41],
  [33, 31]
]) {
  tick(...at(p));
  const drawn = ['Near', 'Middle', 'Far'].reduce((n, name) => n + group.getObjectByName('WalkInPeople' + name).count, 0);
  const { walkers } = walk.roomAt(...at([7, 1])).shop;
  assert.equal(walkers.length, 1);
  assert.equal(drawn, [...sp.people, ...walkers].filter((p) => p.here).length, 'An invisible person still blocks the hall');
}
// Hold the corridors empty for the geometry pass. We exercise the
// collisions with the moving occupants separately below.
setStreetLife('midnight');
tick(...at([0, 0]));
const walkBoth = (a, b) => {
  stride(...a, ...b);
  stride(...b, ...a);
};
function follow(path, start = 0, end = start, inside = true) {
  const route = path.map((p) => world(...p));
  const y = at(path[0], start)[1];
  const Y = at(path.at(-1), end)[1];
  assert(Math.abs(trace(route, y, inside) - Y) < 0.06);
  assert(Math.abs(trace(route.reverse(), Y, inside) - y) < 0.06);
}
for (const { x, z, nx, nz } of doors) {
  const outer = [x + nx * 4.4, z + nz * 4.4],
    inner = [x - nx * 2.35, z - nz * 2.35];
  follow([outer, inner], null, 0, false);
  walkBoth(at(outer, null), at(inner));
  const [a, b] = world(x, z);
  tick(a, F, b);
  const hall = walk.roomAt(...at(inner)).shop;
  const pair = hall.doors.filter((d) => Math.hypot(d.x - a, d.z - b) < 0.03);
  assert.equal(pair.length, 2);
  assert(pair.every((d) => d.t === 1));
}
follow([MALL, [0, 0], [4, 0]], null, 0, false);
walkBoth(at(MALL, null), at([0, 0]));
follow([
  [0, 0],
  [AXIS, 0],
  [AXIS, NORTH + 0.87],
  [AXIS, SOUTH - 1]
]);
follow([
  [LOUNGE_ENTRY, 0],
  [LOUNGE_ENTRY, -14.55],
  [5.918, -14.55],
  [AXIS, -14.55]
]);
follow([
  [AXIS, ENTRY[0]],
  [29, ENTRY[0]],
  [29, ENTRY[1]],
  [AXIS, ENTRY[1]]
]);
const low = MID - SIDE / 2,
  high = MID + SIDE / 2;
follow(
  [
    [7, 0],
    [AXIS, 0],
    [AXIS, low],
    [29.6, low],
    [29.6, high],
    [AXIS, high],
    [AXIS, ENTRY[0]],
    [34, ENTRY[0]]
  ],
  0,
  LEVEL
);
walkBoth(at([AXIS, low]), at([29.6, low], LEVEL / 2));
walkBoth(at([29.6, high], LEVEL / 2), at([AXIS, high], LEVEL));
follow(
  [
    [AXIS, ENTRY[1]],
    [31, ENTRY[1]],
    [31, BALL + 3.51]
  ],
  LEVEL
);
assert(!clear(...at([STAIR + 1, MID], LEVEL - 1)));

// The walk to Fletcher includes both the new arch and the old diagonal.
// Follow the real paths used by passing pedestrians on the perimeter.
follow(
  [
    [54, -10.36],
    [44.87, -10.36]
  ],
  null,
  null,
  false
);
assert(!clear(...at([47.17, -14.04], null)));
let loop = 0;
for (const t of TRAILS) {
  if (!(t[2] >= 895 && t[2] < 913 && t[3] > 15 && t[3] < 37)) continue;
  const path = [];
  for (let i = 2; i < t.length; i += 2) path.push(local(t[i], t[i + 1]));
  assert.equal(t[0], 0, 'Paved garden path');
  follow(path, null, null, false);
  loop++;
}
assert(loop >= 4);
setStreetLife('midday');
tick(...at([7, 0]));
assert.equal(checkSeats(), 42);
const benches = seats.filter((s) => s.kind === 'bench' && s.x > 895 && s.x < 915 && s.z > 13 && s.z < 42 && s.box?.solid);
assert.equal(benches.length, 8);
const p = cm.entities.person;
cm.seats = createSeats({ seats: benches, boxOf: (s) => s.box });
cm.keys = {};
for (const s of benches) {
  const x = s.x + Math.sin(s.yaw) * 1.094,
    z = s.z + Math.cos(s.yaw) * 1.094;
  const y = height(x, s.baseY, z);
  const b = cm.seats.nearest(x, z, 1.5, y).seat;
  assert.equal(b.x, s.x);
  assert(clear(x, y, z));
  p.position.set(x, y, z);
  p.heading = s.yaw + Math.PI;
  p.rig.reset(x, z, p.heading, (cm, x, z) => cm.personFloor(x, z, true), cm);
  cm.sitDown(b);
  assert(p.sitting?.motion, 'Bench out of reach');
  for (let i = 0; i < 110; i++) cm.movePerson(p, 1 / 30, false);
  assert(p.sitting && b.taken === p);
  cm.standUp();
  for (let i = 0; i < 110 && p.sitting; i++) cm.movePerson(p, 1 / 30, false);
  assert(!p.sitting && !b.taken && cm.canStandAt(p.position));
}

// Walk against the *real* angled rail with ordinary collisions enabled.
// At the far end the offset can exceed the whole handoff tolerance.
const { barista, rail, west, east, lineZ } = sp.coffeeBar;
const floor = (cm, x, z) => cm.personFloor(x, z, true);
for (const [i, dt] of [1 / 30, 1 / 20, 1 / 60, 1 / 25].entries()) {
  const x = i < 2 ? west : east;
  p.position.set(x, F, lineZ(x, -1.38));
  p.heading = ANGLE;
  p.grounded = true;
  p.verticalVel = p.speed = 0;
  p.rig = new PersonRig({ scale: [0.76, 0.91, 1.08, 1][i], seed: 7.13 });
  p.rig.leash = i % 2 ? 1 : -1;
  p.rig.reset(p.position.x, p.position.z, p.heading, floor, cm);
  tick(x, F, rail - 0.7);
  const o = walk.counter;
  cm.visitSerial = i;
  assert.equal(o.shop.sp, sp);
  assert(barista.here);
  assert.equal(o.action(p, null, cm), 'Order coffee');
  let t = 0,
    flow = 0,
    steam = 0;
  function frame() {
    t += dt;
    o.update(cm, dt);
    cm.movePerson(p, dt, false);
    p.rig.update(dt, p.position.x, p.position.z, p.heading, floor, cm);
    o.poseGuest(cm, p);
    walk.update(dt, p.position.x, p.position.y, p.position.z, true);
    if (o.shop.brewer.takeSteam()) steam++;
    if (o.cup?.visible && o.waiting) {
      const stream = o.cup.parent.getObjectByName('Espresso');
      if (!stream?.visible) return;
      const liquid = point(0, 0, 0).setFromMatrixPosition(stream.matrixWorld);
      const drink = point(0, 0, 0).setFromMatrixPosition(o.cup.matrixWorld);
      assert(Math.hypot(liquid.x - drink.x, liquid.z - drink.z) < 0.002, 'Pour missed the cup');
      assert(Math.abs(drink.y - F - 1.1216) < 0.001, 'Cup off the drip tray');
      assert(o.cup.parent.getObjectByName('Coffee lid').visible);
      flow += dt;
    }
  }
  while (t < 13 && !o.carrying) frame();
  assert(o.carrying, 'Stalled order ' + i);
  assert.equal(steam, 1);
  assert(flow > 1.95 && flow < 2.11);
  assert.equal(o.cup.geometry.drawRange.count, Infinity);
  assert(Math.abs(p.position.z - lineZ(p.position.x, -0.48)) < 0.04);
  assert(Math.abs(o.offer.z - lineZ(o.offer.x, 0.14)) < 0.001);
  o.consume();
  for (let i = 0; i < 3.1 / dt; i++) frame();
  assert.equal(o.sips, 1);
  cm.visitSerial++;
  frame();
  assert(!o.carrying && !o.cup.visible);
}
for (const [hour, active] of [
  [6.75, false],
  [7, true],
  [17.98, true],
  [18, false],
  [22, false]
]) {
  const life = { hour };
  assert.equal(sp.open(life) && sp.present(barista, life), active);
}
// Follow a full round trip, including each turn off the main corridor.
// Check the live position used by rendering and by the person's collider.
const lobby = at([7, 1]);
const guests = walk.roomAt(...lobby).shop.folk.filter((p) => p.spot.stroll && !p.spot.entrance);
assert.equal(guests.length, 4);
for (const g of guests) g.path = { x: g.spot.x, z: g.spot.z, travel: 0, stride: 0 };
for (let i = 0; i < 1810; i++) {
  const dt = i % 2 ? 0.068 : 0.083;
  walk.update(dt, ...lobby, true);
  for (const [k, { spot, rig, path }] of guests.entries()) {
    const { x, y, z } = spot;
    const distance = Math.hypot(x - path.x, z - path.z);
    assert(distance <= dt * 1.08 && Math.hypot(x - rig.x, z - rig.z) < 1e-6);
    path.x = x;
    path.z = z;
    path.travel += distance;
    path.stride = Math.max(path.stride, rig.gait);
    if (i % 3) continue;
    assert(spot.here && room(x, y, z) && height(x, y, z) === y);
    assert(walk.peopleContact(point(x, y, z)));
    spot.here = false;
    assert(clear(x, y, z), 'Guest ' + k + ' ran into a fixture or another guest at ' + local(x, z));
    spot.here = true;
  }
}
for (const { path } of guests) assert(path.travel > 37 && path.stride > 0.72);
const guest = guests[2].spot,
  dog = point(...at([37.395, 24]));
let pause = 0;
for (let i = 0; i < 1700 && pause < 85; i++) {
  walk.update(0.085, ...lobby, true, null, dog);
  const d = Math.hypot(guest.x - dog.x, guest.z - dog.z);
  if (i > 140) assert(d >= 0.889);
  if (d < 0.9) pause++;
}
assert(pause > 80, 'The visitor should stop for a dog');
for (let i = 0; i < 120; i++) walk.update(0.05, ...lobby, true);
assert(Math.hypot(guest.x - dog.x, guest.z - dog.z) > 3);
finish();

// Unload during the asynchronous shader compile. It mustn't swap the
// newer League out when the old compile finishes, or retain its atlas.
let resolve,
  retired = 0;
const compile = (g) => {
  const model = g.getObjectByName(sp.name);
  model.geometry.addEventListener('dispose', () => retired++);
  model.material.addEventListener('dispose', () => retired++);
  return new Promise((r) => (resolve = r));
};
const [x, z] = world(-14, 0);
const approach = () => walk.update(0.03, x, F, z, true, null, null, compile);
approach();
assert(!resolve, 'Built the entire League in one frame');
for (let i = 0; i < 72 && !resolve; i++) approach();
assert(resolve);
tick(0, 0, 0);
tick(...at([8, 0]));
const restored = group.getObjectByName(sp.name);
assert(restored);
resolve();
await Promise.resolve();
assert.equal(retired, 2);
assert.equal(group.getObjectByName(sp.name), restored);
tick(0, 0, 0);
assert(!group.getObjectByName(sp.name));
console.log('Garden paths, eight bench places, four coffee handoffs and deferred return passed.');
