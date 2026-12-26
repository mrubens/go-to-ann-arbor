import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { Matrix4, Vector3 } = await import('three/webgpu');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { blockAt } = await import('../../Web/js/city-config.js');
const { groundHeight } = await import('../../Web/js/terrain.js');
const { curbExit, boardFrom } = await import('../../Web/js/bus-curb.js');
const {
  BUS_DOORS: [front, rear]
} = await import('../../Web/js/bus-layout.js');
globalThis.__menorahWatch?.unref();

// Positions sampled with both doors open, from a narrow curb lane
// to a stop across several lanes at Huron and Main.
const runs = [
  ['Washington at Fifth', 208.65, -88.55, -1.61168],
  ['Ruthven', 1090.69, 170.75, -2.41456],
  ['Huron at Main', -57.22, -197.58, 1.55855],
  ['Fifth at Washington', 174.5, -84.29, 1.53014],
  ['Shapiro', 892.47, 517.58, -1.55558],
  ['Geddes at CCTC', 1107.59, 189.75, -2.41456],
  ['Chemistry', 1114.23, 211.92, 0.75554]
];
for (const [name, x, z, yaw] of runs) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const frame = new Matrix4().makeRotationY(yaw).setPosition(x, groundHeight(x, z), z);
  const ride = { x, z, yaw, frame, doorX: x + front * s - 2.55 * c, doorZ: z + front * c + 2.55 * s, stopped: true };
  const p = {
    onBus: true,
    position: new Vector3(x, groundHeight(x, z) + 0.95, z),
    cameraTargetOffset: new Vector3(),
    rig: { reset() {} }
  };
  const world = Object.assign(Object.create(ThirdPersonControllerManager.prototype), {
    colliders: [],
    activeMode: 'person',
    entities: { person: p }
  });
  world.getOffBus(ride);
  assert(!p.onBus);
  const dest = p.position;
  const block = blockAt(dest.x, dest.z);
  assert(block && !block.median, name);
  assert(world.canStandAt(dest), name);
  assert.equal(dest.y, world.getGroundHeight(dest.x, dest.z, 'person'), name);
  assert.equal(p.heading, yaw, name);
  assert((dest.x - x) * -c + (dest.z - z) * s > 1.9, name);
  assert(Math.abs((dest.x - x) * s + (dest.z - z) * c - front) < 0.3, name);
  const bus = { x, z, yaw, _gy: frame.elements[13] };
  assert(boardFrom(bus, dest.x, dest.z, false, world, blockAt), name);
  dest.y += 3;
  assert(!boardFrom(bus, dest.x, dest.z, true, world, blockAt), name);
}

// A person or car on the curb, a shelter wall, the street under a
// bridge, or an island out in the street don't count as a landing.
const frame = new Matrix4().makeTranslation(0, 1, 0);
const ride = { x: 0, z: 0, yaw: 0, frame, stopped: true };
const median = { median: true },
  sidewalk = {},
  block = (x) => (x < -6 ? sidewalk : x < -2 && x > -4 ? median : null);
const traffic = { peds: [], vehicles: [] };
const world = { getGroundHeight: (x) => (x < -6 ? 1.2 : 1), canStandAt: () => true, clearAccess: () => true, traffic };
const initial = curbExit(ride, world, block);
assert(initial.x < -6.5 && initial.x > -8 && initial.z === front);
const coach = { x: 0, z: 0, yaw: 0, _gy: 1 };
assert(boardFrom(coach, -7, front, false, world, block));
assert(!boardFrom(coach, -9.5, front, false, world, block));
assert(!boardFrom(coach, -7, rear, false, world, block));
assert(!boardFrom(coach, 2, front, true, world, block));
assert(!boardFrom(coach, -3, front, false, world, block));
// Don't place a light pole directly between the rider and the camera.
world.clearAccess = (at, x, y, z) => z >= at.z - 4 || at.x < -7.5;
const open = curbExit(ride, world, block);
assert(open.x < -7.5);
world.clearAccess = () => true;
const walker = { ...initial, placed: true };
traffic.peds.push(walker);
const clear = curbExit(ride, world, block);
assert(Math.hypot(clear.x - walker.x, clear.z - walker.z) > 0.85);
walker.placed = false;
traffic.vehicles.push({ ...initial, edge: {}, yaw: 0, _gy: 1.1, half: 3.3, halfWidth: 1 });
assert.equal(curbExit(ride, world, block).z, rear);
traffic.vehicles[0].edge = null;
assert.deepEqual(curbExit(ride, world, block), initial);
world.clearAccess = (from) => from.z === rear;
assert(!boardFrom(coach, -7, front, false, world, block));
assert.equal(curbExit(ride, world, block).z, rear);
world.clearAccess = () => true;
world.getGroundHeight = (x) => (x < -3 && x > -5 ? -3 : 1);
assert(curbExit(ride, world, block).x > -3);
world.getGroundHeight = () => -5;
assert.equal(curbExit(ride, world, block), undefined);
console.log(runs.length, 'mapped stop exits and obstructed curbs passed');
