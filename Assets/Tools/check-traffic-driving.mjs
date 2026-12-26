// node Assets/Tools/check-traffic-driving.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';

const THREE = await import('three/webgpu');
const { createTrafficSystem } = await import('../../Web/js/traffic.js');
const { groundHeight, loadTerrain } = await import('../../Web/js/terrain.js');
const { vehicleContact } = await import('../../Web/js/vehicle-physics.js');
const { signalPhase } = await import('../../Web/js/city-config.js');
globalThis.__menorahWatch?.unref();

let seed = 1234;
Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const traffic = createTrafficSystem(new THREE.Group(), [], [], [], []);
globalThis.document = undefined;
const { network, cars } = traffic;
const fleet = cars.filter(v => v.bodyType === 'sedan' && !v.cruiser && !v.tr && !v.reserve);
const [car, following, opposing] = fleet;
const dt = 1 / 25;
let clock = 30;
function street(name, x, z) {
  const e = network.edges.find(e => e.street === name && Math.hypot(e.sx - x, e.sz - z) < .6);
  assert.ok(e, name);
  return e;
}
function point(e, s, i = 0) {
  const x = e.sx + e.dx * s + e.rx * e.lanes[i], z = e.sz + e.dz * s + e.rz * e.lanes[i];
  return { x, y: groundHeight(x, z), z };
}
function begin() {
  traffic.setStillBodies([]);
  for (const v of cars) { v.held = true; v.edge = null; }
}
function put(v, edge, s, speed, turn = 'S', lane = 0) {
  const { x, z } = point(edge, s, lane);
  const move = edge.moves.find(m => m.turn === turn && m.out[lane] >= 0);
  assert.ok(move, edge.street + ' ' + turn);
  Object.assign(v, {
    edge, move, lane, s, speed, x, z, prevX: x, prevZ: z, tx: edge.dx, tz: edge.dz, yaw: Math.atan2(edge.dx, edge.dz),
    v0: 11.8, laneTimer: 0, laneSignal: 0, nextOvertake: 0, dl: 0, dlv: 0, delta: 0, nose: 0, acc: 0, wait: 0,
    vx: 0, vz: 0, yawRate: 0, yawVel: 0, yawOffset: 0, pullUntil: 0, shaken: 0, impactTime: 0, holdUntil: 0,
    conn: null, commit: null, trail: null, turningFrom: null, parked: false, passing: null, stoppedAt: null, rtorAt: null, readyNode: null
  });
}
function step(focus) { traffic.update(dt, clock += dt, focus, null, 'person'); }
function body(v) {
  return { x: v.x, z: v.z, sin: Math.sin(v.yaw), cos: Math.cos(v.yaw), halfW: v.halfWidth, halfL: v.half };
}

// A short connector where W Liberty gains a turn lane just before Seventh.
// A straight driver should neither brake for a hairpin nor move backwards.
begin();
const split = street('W Liberty St', -904, 205.7);
put(car, split, 2, 9);
const through = car.move.to;
for (let i = 0; i < 90; i++) {
  const x = car.x, z = car.z;
  step(split.to);
  assert.ok((car.x - x) * split.dx + (car.z - z) * split.dz > 0, 'forward motion at lane split');
  assert.ok(car.speed > 7 && Math.abs(car.nose) < .25, 'stay aligned through the split');
  if (car.edge === through) car.move = through.moves.find(m => m.turn === 'S');
}
assert.ok(car.edge === through);
assert.ok(car.s > 13 && Math.abs(car.dl) < .8);

// Stop and turn on a tight residential corner. Countersteering on the way
// out must not light the opposite indicator.
begin();
const corner = street('Eberwhite Blvd', -1078.5, 659.6);
put(car, corner, corner.len - 30, 10, 'R');
const exit = car.move.to;
let stop = 0, curve = 0;
for (let i = 0; i < 500 && (car.edge === corner || car.s < 19); i++) {
  step(corner.to);
  if (!car.conn && car.edge === corner && car.speed < .15) stop += dt;
  if (car.conn) { curve++; assert.equal(car.blink, 1); }
  assert.notEqual(car.blink, -1);
  assert.ok(Math.abs(car.dl) < 1.35, 'avoid swerving into the next lane');
}
assert.ok(stop > .4 && curve > 10 && car.edge === exit && car.s >= 19, 'stop, turn, clear the corner');

// Freeze out incidental pedestrian arrivals at this one junction. A person
// across the entry must keep priority even after the full stop on red.
begin();
const william = street('W William St', -121, 186);
put(car, william, william.len - car.half - 1, 0, 'R');
const n = william.to, oldOffset = n.offset;
assert.ok(n.signal);
n.offset = (william.axisIndex ? 12 : 44) - clock;
const walker = { side: william.inSide, waiting: true };
for (let i = 0; i < 200 && !car.conn; i++) {
  n.walkers.length = 0;
  if (i < 70) n.walkers.push(walker);
  step(n);
  assert.equal(signalPhase(clock + n.offset, william.axisIndex === 0, n.leftPhase), 'red');
  if (i < 70) assert.equal(car.speed, 0);
  assert.ok(car.acc > -1, 'finish pulling away without restarting the red-light wait');
}
n.offset = oldOffset;
assert.ok(car.conn, 'cleared the line on red once the crosswalk was free');

// A slower car in the left lane on Plymouth. When the gap is clear the
// follower signals once, crosses the stripe smoothly and stays in its lane.
begin();
const plymouth = street('Plymouth Rd', 1516.9, -1887.6);
put(car, plymouth, 12, 10);
put(following, plymouth, 39, 0);
following.parked = true;
const mid = point(plymouth, 50);
let signalled = false;
for (let i = 0; i < 160; i++) {
  step(mid);
  if (car.blink === 1) signalled = true;
  assert.notEqual(car.blink, -1);
  assert.ok(Math.abs(car.dlv) < 3 && !vehicleContact(body(car), body(following), {}));
}
assert.ok(signalled && car.lane === 1 && Math.abs(car.dl) < .3 && car.s > following.s + 4);

// The real stationary-body path for an abandoned vehicle. Repeat with
// an angled obstruction and with a sedan approaching in the passing lane.
const liberty = street('W Liberty St', -1098, 260);
for (const [angle, oncoming, second] of [[0, false], [Math.PI / 2, false], [0, true], [0, false, 16]]) {
  begin();
  const position = point(liberty, 70), heading = Math.atan2(liberty.dx, liberty.dz) + angle;
  const stops = [position];
  if (second) stops.unshift(point(liberty, 70 + second));
  traffic.setStillBodies(stops.map(position => ({ position, heading, boxW: .92, boxL: 2.22 })));
  const obstacles = stops.map(p => ({ ...p, cos: Math.cos(heading), sin: Math.sin(heading), halfW: .92, halfL: 2.22 }));
  put(car, liberty, 44, 9);
  put(following, liberty, 26, 9);
  if (oncoming) put(opposing, liberty.reverse, liberty.reverse.len - 110, 9);
  let waited = false, passed = false;
  const clear = 100 + (second || 0);
  for (let i = 0; i < 700 && following.s < clear; i++) {
    step(position);
    if (oncoming && opposing.edge === liberty.reverse && car.s + opposing.s < liberty.len) {
      assert.ok(Math.abs(car.dl) < .2 && !car.passing, 'wait in lane for oncoming traffic');
      assert.equal(vehicleContact(body(car), body(opposing), {}), false);
      waited = true;
    }
    if (car.passing) passed = true;
    for (const v of [car, following]) {
      for (const obstacle of obstacles) assert.equal(vehicleContact(body(v), obstacle, {}), false, 'clear both ends');
    }
    assert.equal(vehicleContact(body(car), body(following), {}), false, 'keep a following gap');
  }
  assert.ok(passed && (waited || !oncoming) && following.s >= clear, 'both cars got around the obstacle');
  assert.ok(!liberty.reverse.passBy && !car.passing && !following.passing && Math.abs(following.dl) < .5);
}
// No gap at all. Wait on our side and move away when a lane frees up.
begin();
const blocked = [liberty, liberty.reverse].map(e => ({
  position: point(e, e === liberty ? 70 : e.len - 70), heading: Math.atan2(e.dx, e.dz), boxW: .9, boxL: 2.2
}));
traffic.setStillBodies(blocked);
put(car, liberty, 37, 10);
for (let i = 0; i < 240; i++) {
  step(blocked[0].position);
  assert.ok(!car.passing && Math.abs(car.dl) < .15);
}
assert.ok(car.speed < .1 && car.s < 62);
traffic.setStillBodies([blocked[0]]);
for (let i = 0; i < 300 && car.s < 100; i++) step(blocked[0].position);
assert.ok(car.s >= 100 && !car.passing);
// The player is still driving. The car behind queues on Liberty and
// indicates to change lanes on Plymouth, even at low frame rates.
function approach(e, speed, gap, h, oncoming = false) {
  begin();
  put(car, e, 70 - gap, speed);
  const p = { position: point(e, 70), heading: Math.atan2(e.dx, e.dz) + (oncoming ? Math.PI : 0),
    speed: oncoming ? 9 : 0, angularVel: 0, boxW: .96, boxL: 2.26 };
  let warned = false, blink = false;
  for (let t = 0; t < 7; t += h) {
    traffic.update(h, clock += h, p.position, p, 'car');
    if (oncoming) {
      if (car.panic) return true;
      p.position.x -= e.dx * p.speed * h;
      p.position.z -= e.dz * p.speed * h;
      if (car.s > 60 - 9*t) break;
      continue;
    }
    warned ||= car.panic;
    blink ||= car.blink === 1;
    assert.equal(p.speed, 0, 'no nudge from the driver behind');
    assert.equal(car.impactTime, 0);
    if (e === liberty) assert.ok(Math.abs(car.dl) < .08, 'stay off the shoulder in a queue');
    if (car.s > 80) break;
  }
  if (oncoming) return false;
  assert.ok(!warned, 'no panic or horn in a queue');
  if (e === liberty) assert.ok(car.speed < .15 && car.s > 60 && car.s < 65.5);
  else assert.ok(blink && car.lane === 1 && car.s > 80);
}
for (const hz of [15, 30, 60]) {
  approach(liberty, 11.5, 23, 1 / hz);
  approach(liberty, 8.5, 32, 1 / hz);
  approach(plymouth, 11.5, 32, 1 / hz);
}
assert.ok(approach(liberty, 10, 35, .04, true), 'oncoming car still provokes emergency avoidance');
// At Fletcher opposite turns share a green. Two scheduled buses can pull
// up side by side. Exercise both update orders with a 13 cm gap between
// the sides and check their full rotating bodies until both have turned.
const fletcher = street('Fletcher St', 924.47, -108.4);
for (const reverse of [false, true]) {
  begin();
  const [left, right] = traffic.buses.slice(0, 2);
  const a = reverse ? right : left, b = reverse ? left : right;
  put(a, fletcher, fletcher.len - a.half - .62, 0, 'L', 0);
  put(b, fletcher, fletcher.len - b.half - .62, 0, 'R', 1);
  const focus = point(fletcher, 50);
  for (let t = 0; t < 95 && (a.edge === fletcher || b.edge === fletcher); t += dt) {
    step(focus);
    assert.ok(!vehicleContact(body(a), body(b), {}), 'bus tails clear the other lane');
  }
  for (const bus of [a, b]) assert.equal(bus.edge?.street, 'E Huron St', 'both buses clear Fletcher');
}
// A driver on the hill is only a few metres away, regardless of the
// street's elevation. Use the same list for the clustered and road lights.
await loadTerrain();
begin();
put(car, liberty, 35, 8);
const lens = new THREE.PerspectiveCamera(65, 16/9, .1, 220);
const y = groundHeight(car.x, car.z);
assert(y > 20);
lens.position.set(car.x - 11*liberty.dx, y + 1.65, car.z - 11*liberty.dz);
lens.lookAt(car.x, y + .6, car.z);
traffic.update(dt, clock+=dt, lens.position, null, 'person', lens);
assert(traffic.lamps.vehicles.includes(car));
assert(Math.abs(Math.sqrt(car._camDistSq) - lens.position.distanceTo(new THREE.Vector3(car.x,car._gy,car.z))) < .001);
assert.equal(car._braking, Number(car.acc < -.8 || car.speed < .3));
assert(car._lampSpec.headlight[1] > 0);
// Dispatch on N Division just after the ambulance committed to lane
// two. The faster route to the hospital turns onto single-lane Ann.
// Reserving lane two on Ann on the next tick used to stop the game.
const ambulance = cars.find(v => v.ambulance);
if (ambulance) {
  begin();
  const division = street('N Division St', 374.75, -222.3);
  put(ambulance, division, division.len - ambulance.half - 1.7, 11.7, 'S', 1);
  const straight = ambulance.move;
  ambulance.commit = division.to;
  ambulance.out = straight.out[1];
  ambulance.goal = null;
  ambulance.nextRun = 0;
  assert.equal(ambulance.out, 1);
  const here = point(division, ambulance.s, 1);
  for (let i = 0; i < 260 && ambulance.edge === division; i++) {
    step(here);
    assert.equal(ambulance.goal, 'hospital');
    if (ambulance.edge === division) assert(ambulance.move === straight, 'cannot change a reserved exit');
  }
  assert(ambulance.edge === straight.to, 'complete the crossing before rerouting');
}

// At Barton a driver leaving the turn lane for the middle lane
// can get stuck diagonally over the stripe when the queue stops.
// The offset from the new lane is not an empty shoulder.
const barton = street('Plymouth Rd', 1515.33, -1886.36);
for (const lane of [1, 2, 0]) {
  begin();
  put(car, barton, 31.3, 0, 'S', 1);
  car.dl = 2.386;
  car.x += barton.rx * car.dl;
  car.z += barton.rz * car.dl;
  car.nose = -.72;
  car.yaw -= car.nose;
  car.laneSignal = -1;
  car.shaken = clock + 10;
  put(following, barton, 7, 8, lane === 2 ? 'R' : 'S', lane);
  following.laneTimer = 10;
  const here = point(barton, 22);
  for (let i = 0; i < 125; i++) {
    step(here);
    assert(!vehicleContact(body(following), body(car), {}), 'leave room beside a stopped merge in lane ' + lane);
  }
  if (lane) assert(following.s < car.s - 4);
  else assert(following.s > car.s + 3, 'keep the remaining through lane moving');
}

// The east and west sides of William don't line up. A driver
// turning left must leave the through lane open on a shared green.
begin();
const eastWilliam = william.opposite;
n.offset = 44 - clock;
put(car, william, william.len - 12, 6, 'L');
put(opposing, eastWilliam, eastWilliam.len - 25, 6);
let wentFirst = false;
for (let i = 0; i < 450 && (car.edge === william || opposing.edge === eastWilliam); i++) {
  n.walkers.length = 0;
  step(n);
  if (opposing.edge !== eastWilliam && car.edge === william) wentFirst = true;
  assert(!vehicleContact(body(car), body(opposing), {}), 'wait outside the oncoming lane at Main');
}
n.offset = oldOffset;
assert(wentFirst && car.edge !== william, 'wait, then clear the crossing');

// On Washtenaw, the two left turns onto Hill overlap. Make
// sure both get through without meeting in the middle.
const hill = street('Washtenaw Ave', 1732.72, 860.92);
const otherSide = hill.opposite, hillTime = hill.to.offset;
for (const [a, b] of [[24, 14], [6, 26]]) {
  begin();
  hill.to.offset = 9 - clock;
  put(car, hill, hill.len - a, 6, 'L');
  put(opposing, otherSide, otherSide.len - b, 6, 'L');
  for (let i = 0; i < 550 && (car.edge === hill || opposing.edge === otherSide); i++) {
    hill.to.walkers.length = 0;
    step(hill.to);
    assert(!vehicleContact(body(car), body(opposing), {}), 'avoid cutting through the opposing left turn');
  }
  assert(car.edge !== hill && opposing.edge !== otherSide, 'both left turns clear on the same green');
}
// The east leg of Hill begins before the left turn clears the
// outside through lane. Start one car partway through that turn.
begin();
hill.to.offset = 9 - clock;
put(car, hill, hill.len - 16, 10, 'S', 1);
car.laneTimer = 20;
put(opposing, otherSide, otherSide.len, 4, 'L');
opposing.conn = network.connector(otherSide, 0, opposing.move.to, 0);
opposing.out = 0;
opposing.cs = 18;
opposing.yielding = false;
const turning = network.curvePoint(opposing.conn, opposing.cs, {});
Object.assign(opposing, { x: turning.x, z: turning.z, tx: turning.dx, tz: turning.dz,
  yaw: Math.atan2(turning.dx, turning.dz) });
for (let i = 0; i < 500 && car.edge === hill; i++) {
  hill.to.walkers.length = 0;
  step(hill.to);
  assert(!vehicleContact(body(car), body(opposing), {}), 'hold through traffic until the back bumper clears');
}
assert(car.edge !== hill && opposing.edge !== otherSide, 'both vehicles clear Hill');
hill.to.offset = hillTime;

// The flatbed is longer than the last block of State before Liberty.
// Queue behind its tail even while the truck occupies the short block.
const truck = cars.find(v => v.bodyType === 'rollback');
if (truck) {
  begin();
  const state = street('S State St', 621.39, -58.7);
  put(truck, state, state.len - 12, 6);
  put(car, state, state.len - 34, 7);
  car.laneTimer = 25;
  const short = truck.move.to, time = short.to.offset;
  short.to.offset = 44 - clock;
  for (let i = 0; i < 1075 && car.edge === state; i++) {
    short.to.walkers.length = state.to.walkers.length = 0;
    step(state.to);
    assert(!vehicleContact(body(truck), body(car), {}), 'keep the tail of the ramp truck clear');
    if (i === 240) assert(truck.edge === short && car.speed < .2 && truck.speed < .2);
  }
  short.to.offset = time;
  assert(car.edge !== state && truck.edge !== short, 'let both vehicles clear on green');
}

console.log('Traffic OK. Lane split, cornering, red-light yield, lane changes, queues, emergency avoidance and paired bus turns.');
