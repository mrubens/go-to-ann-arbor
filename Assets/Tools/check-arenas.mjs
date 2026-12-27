// node Assets/Tools/check-arenas.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
const { YOST, CRISLER, arenaApproach, arenaLight, arenaSurface } = await import('../../Web/js/arena-sites.js');
const { TELEPORT_LOCATIONS } = await import('../../Web/js/city-config.js');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { buildLandmarks } = await import('../../Web/js/landmarks.js');
const { setRoadWeather, roadCondition } = await import('../../Web/js/road-feel.js');
const { TIER } = await import('../../Web/js/device-tier.js');
const { wallSections } = await import('../../Web/js/room-walls.js');
globalThis.__menorahWatch?.unref();

// Doors clipped across two edges of an irregular outline.
assert.deepEqual(
  wallSections(6, -1, [
    { start: -1, end: 2, head: 4 },
    { start: 5, end: 9, head: 3 }
  ]),
  [
    [0, 2, 4],
    [2, 5, -1],
    [5, 6, 3]
  ]
);
const yost = TELEPORT_LOCATIONS.yost,
  crisler = TELEPORT_LOCATIONS.crisler;
const routes = [
  ['Yost north', yost, 1403],
  ['Yost south', { x: YOST.gate, z: 1411, heading: Math.PI }, 1276],
  ['State Street', { x: 646, z: YOST.state, heading: -Math.PI / 2 }, YOST.x],
  ['Crisler south', crisler, 1556],
  ['Crisler north', { x: CRISLER.north, z: 1547, heading: 0 }, 1693]
];
for (const [name, ground] of [
  ['full', 0.1],
  ['phone', 0.35]
]) {
  Object.assign(TIER, { name, ground });
  await loadTerrain();
  const scene = new THREE.Group();
  const { colliders, seats, covered } = buildLandmarks(scene);
  const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), {
    entities: {},
    scene,
    colliders,
    activeMode: 'car',
    keys: { forward: true },
    carLook: { kind: 'supercar', hex: 0xffc524 },
    feelShove() {},
    feelRoad() {},
    isPointOnSidewalk: () => true
  });
  for (const [site, w, d, key] of [
    [YOST, 13, 30, 'Yost ice'],
    [CRISLER, 19, 12, 'Crisler court']
  ]) {
    const floor = scene.getObjectByName(key);
    assert(floor?.visible && floor.geometry.attributes.uv.count === 4);
    assert(seats.filter((p) => p.kind === 'bench' && Math.abs(p.x - site.x) < w && Math.abs(p.z - site.z) < d).length >= 10);
    assert(
      covered.some(
        ({ ring, floor, ceil }) =>
          ring.length <= 16 && ring.includes(site.x === YOST.x ? 1284 : 1686) && floor < site.level && ceil > site.level + 15
      )
    );
    for (let x = site.x - w; x <= site.x + w; x++)
      for (let z = site.z - d; z <= site.z + d; z++) {
        const delta = floor.position.y - groundHeight(x, z);
        assert(delta > 0.195 && delta < 0.264, key + ' clearance ' + delta + ' in ' + name);
      }
    assert.equal(arenaLight({ x: site.x, y: site.level + 2, z: site.z }), 1);
    assert.equal(arenaLight({ x: site.x, y: site.level + 24, z: site.z }), 0);
    assert(!cm.solidAt(site.x, site.level + 1, site.z));
    assert(!cm.hasCurb(site.x, site.z));
    assert(cm.solidAt(site.x, site.level + 10, site.z), 'hanging scoreboard');
  }
  assert.equal(arenaSurface(YOST.x - 12, YOST.z - 30), 'floor');
  assert.equal(arenaSurface(YOST.x, YOST.z), 'ice');
  assert.equal(arenaSurface(CRISLER.x, CRISLER.z), 'floor');
  assert(arenaApproach(604, 1415) && arenaApproach(139, 1540) && arenaApproach(142, 1699));
  assert(!arenaApproach(690, 1415));
  setRoadWeather({ kind: 'snow' });
  const condition = (s, dy = 0) => roadCondition({ x: s.x, y: s.level + dy, z: s.z });
  assert.equal(condition(CRISLER).grip, 1);
  assert(condition(YOST).grip < 0.5 && condition(YOST).brake < 0.5);
  assert(condition(YOST, 24).grip > 0.5);
  setRoadWeather(null);
  assert(condition(YOST).grip < 0.5);
  assert.equal(roadCondition(yost).grip, 1);
  const hits = [];
  cm._collisionListener = (event) => hits.push([event.kind, event.x, event.z]);
  cm._collisionEvent = {};
  // Accelerate on the real terrain with the same controller and landmark
  // solids as the game. The side entrance ends on the rink.

  for (const [gate, from, to] of routes)
    for (const hz of [25, 60, 120]) {
      const car = (cm.entities.car = cm.createCarEntity(cm.carLook));
      hits.length = 0;
      const { x, z, heading } = from,
        side = heading < 0;
      car.heading = heading;
      car.position.set(x, cm.getGroundHeight(x, z, 'car'), z);
      const past = (p) => (side ? p.x <= to : heading ? p.z <= to : p.z >= to);
      let peak = 0;
      for (let frame = 0; frame < hz * 10 && !past(car.position); frame++) {
        cm.updateCar(1 / hz);
        const p = car.position;
        peak = Math.max(peak, p.y - groundHeight(p.x, p.z));
      }
      const where = gate + ' ' + name + ' at ' + hz + 'Hz';
      assert(past(car.position) && car.speed > 20, where);
      assert(peak < 0.4, where + ' launched ' + peak);
      assert(!hits.length, where + ' collided ' + JSON.stringify(hits[0]));
    }
  // Reproduce a turn from the north entrance with over 9 m/s of
  // sideways momentum. The surveyed block used to trip the car here.
  const drift = (cm.entities.car = cm.createCarEntity(cm.carLook));
  drift.heading = yost.heading;
  drift.position.set(yost.x, cm.getGroundHeight(yost.x, yost.z, 'car'), yost.z);
  hits.length = 0;
  let slide = 0;
  for (let i = -51; i <= 300; i++) {
    cm.keys = { forward: i < 55, backward: i >= 200 && i < 275, left: i >= 153 && i < 279 };
    cm.updateCar(1 / 60);
    slide = Math.max(slide, Math.hypot(drift.vx, drift.vz));
    assert(!drift.tumble);
  }
  assert(slide > 9 && drift.speed > 0 && !hits.length);
  cm.keys = { forward: true };
  // Deliberately miss the drive at low speed. Contact belongs at the
  // actual net, boards, basket base, scorer's table and entrance jamb.
  for (const [tag, x, z, heading, hitX, hitZ] of [
    ['goal', 607.75, 1327, Math.PI, 607.75, 1314.4],
    ['glass', 605, 1340, -Math.PI / 2, 594.87, 1340],
    ['basket', 146, 1623, Math.PI / 2, 158.28, 1623],
    ['table', 151, 1623, Math.PI, 151, 1612.95],
    ['jamb', 595, 1275, 0, 595, 1284],
    ['bench', 151, 1624, 0, 151, 1633.42]
  ]) {
    const car = (cm.entities.car = cm.createCarEntity(cm.carLook));
    car.heading = heading;
    car.position.set(x, cm.getGroundHeight(x, z, 'car'), z);
    hits.length = 0;
    for (let i = 0; i < 150 && !hits.length; i++) cm.updateCar(1 / 60);
    assert(hits.length && Math.hypot(hits[0][1] - hitX, hits[0][2] - hitZ) < 0.15, tag + ' at ' + JSON.stringify(hits[0]));
  }
}
console.log('Arena floors, ice grip, five drive-ins, through routes and equipment contact passed on full and phone');
