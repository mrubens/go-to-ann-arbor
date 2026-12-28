// node Assets/Tools/check-parking-traffic.mjs
import './offline-scene.mjs';
import assert from 'node:assert/strict';
const THREE = await import('three/webgpu');
const { createTrafficSystem } = await import('../../Web/js/traffic.js');
const { groundHeight } = await import('../../Web/js/terrain.js');
globalThis.__menorahWatch?.unref();

let seed = 994;
Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const traffic = createTrafficSystem(new THREE.Group(), [], [], [], []);
globalThis.document = undefined;
const { cars, network, playerBody: player } = traffic;

const e = network.edges.find(
  (e) => e.street === 'S Main St' && e.len > 58 && e.moves.some((m) => m.turn === 'S' && m.out[0] >= 0)
);
assert.ok(e);
for (const v of cars) {
  v.held = true;
  v.edge = null;
}
const point = (s, off = 0) => {
  const x = e.sx + e.dx * s + e.rx * (e.lanes[0] + off),
    z = e.sz + e.dz * s + e.rz * (e.lanes[0] + off);
  return { x, z, y: groundHeight(x, z) };
};
const focus = point(20);
// Main Street and the market have arrival points on active lanes.
const passing = { ...point(12), edge:e, ay:focus.y, speed:10, half:2.5,
  yaw:Math.atan2(e.dx,e.dz), yawOffset:0, halfWidth:.91, halfL:2.5 };
traffic.vehicles.push(passing);
assert.ok(traffic.blocksArrival(point(12), 0, {}, 'person'));
assert.ok(traffic.blocksArrival(point(18), 0, {}, 'dog'), 'moving into the landing');
assert.ok(!traffic.blocksArrival(point(8), 0, {}, 'person'), 'already passed');
assert.ok(!traffic.blocksArrival(point(12, 4), 0, {}, 'person'), 'beside the car');
assert.ok(!traffic.blocksArrival({ ...point(12), y:focus.y + 5 }, 0, {}, 'person'), 'overpass');
assert.equal(passing.speed, 10);
traffic.vehicles.pop();
let clock = 30;
const step = () => traffic.update(1 / 30, (clock += 1 / 30), focus, null, 'person');
step();
assert.ok(traffic.laneFree(e, 0, 22, 38));
Object.assign(player, point(10), { mode: 'person', active: true, halfL: 0.32, halfW: 0.32, vx: 0, vz: 0 });
assert.ok(traffic.laneFree(e, 0, 22, 38), 'foot traffic standing behind the bay');
Object.assign(player, point(28, 2.4));
assert.ok(traffic.laneFree(e, 0, 22, 38), 'sidewalk, looking at the car');
Object.assign(player, { vx: -e.rx * 1.1, vz: -e.rz * 1.1 });
assert.ok(!traffic.laneFree(e, 0, 22, 38), 'crossing in front');
Object.assign(player, point(10), { mode: 'car', vx: 10 * e.dx, vz: 10 * e.dz, halfL: 2.3, halfW: 0.91 });
assert.ok(!traffic.laneFree(e, 0, 22, 38), 'approaching the merge');
player.active = false;

assert.equal(traffic.reserveDeparture('sedan'), null, 'everyone is busy');
const spare = cars.find((v) => v.bodyType === 'sedan' && !v.tr && !v.freewayCar && !v.cruiser && !v.reserve);
spare.held = false;
assert.equal(traffic.reserveDeparture('sedan'), spare);
assert.equal(traffic.reserveDeparture('sedan'), null, 'cannot take the same driver twice');
for (let i = 0; i < 120; i++) {
  step();
  assert.ok(spare.parking && !spare.edge, 'nobody else spawns in a reserved slot');
}
const v = traffic.joinFromPark(spare, { kind: 'sedan', hex: 0xadbdd1, style: 2 }, e, 0, 24, 4);
assert.equal(v, spare);
assert.ok(!v.parking);
assert.equal(v.edge, e);
assert.equal(v.speed, 4);
assert.equal(v.style, 2);
assert.ok(v.move);
assert.ok(Math.hypot(v.x - point(24).x, v.z - point(24).z) < 0.1, 'same position at handoff');
for (let i = 0; i < 28; i++) step();
assert.ok(v.s > 25 && v.edge === e);
assert.equal(traffic.reserveDeparture('sedan'), null, 'a nearby car stays on the street');
console.log('Parking handoff and merge checks passed on', e.street);
