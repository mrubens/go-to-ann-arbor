import './offline-scene.mjs';
import assert from 'node:assert/strict';
const THREE = await import('three/webgpu');
const { buildRoadNetwork } = await import('../../Web/js/road-network.js');
const { buildTrafficControls } = await import('../../Web/js/traffic-controls.js');
const { fitStops } = await import('../../Web/js/bus-sites.js');
const { loadTheRide, createSchedule, createStopSigns } = await import('../../Web/js/theride.js');
const { createKnockdowns } = await import('../../Web/js/knockdowns.js');
const { blockLift } = await import('../../Web/js/wheel-support.js');
const { groundHeight } = await import('../../Web/js/terrain.js');
const { buildMidblockBeacons, findMidblockCrossings } = await import('../../Web/js/midblock-crossings.js');
globalThis.__menorahWatch?.unref();

const road = buildRoadNetwork([], []);
const group = new THREE.Group();
const signs = createStopSigns(group);
const feed = await loadTheRide();
const sched = createSchedule(feed, road);
signs.add(feed.stops, road, sched);
const blue = await loadTheRide('./data/umbus.json.gz', 'umbus');
const university = createSchedule(blue, road);
university.um = true;
signs.add(blue.stops, road, university);
const { placed, colliders } = fitStops(signs.sites, {}, road);
// The offline road fixture has no curb footprints. Use the mapped
// pavement test when building posts on the actual street approaches.
const controls = buildTrafficControls(group, { edges: road.edges });
const { readFileSync } = await import('node:fs');
const { beacons } = JSON.parse(readFileSync(new URL('../../Web/data/ped-beacons.json',import.meta.url)));
const mids = findMidblockCrossings(road, beacons);
const crossing = buildMidblockBeacons(group, mids);

const impacts = createKnockdowns();
const tick = frames => { for (let i = 0; i < frames; ++i) impacts.update(1 / 60); };
const upright = (mesh, i) => mesh.instanceMatrix.array[i * 16 + 5];
const matrix = (mesh, i) => Array.from(mesh.instanceMatrix.array.slice(i * 16, (i + 1) * 16));
const where = s => road.walkable(s.x, s.x, s.z, s.z);
const services = s => signs.at(s.x, s.z, .1).map(v => [v.sched.um, v.stop]);

// One physical sign for multiple platform codes. Knock it over while
// its instance index changes, then let it finish falling out of view.
const poles = colliders.filter(c => c.knock?.kind === 'sign');
assert.equal(poles.length, placed.length);
const stop = placed.find(s => s.signs.length > 1);
assert(stop);
const near = placed.find(s => s !== stop && Math.hypot(s.x - stop.x, s.z - stop.z) > 350);
const collider = poles.find(b => b.knock.x === stop.x && b.knock.z === stop.z);
const before = services(stop);
assert(before.length >= 2);
assert(!where(stop));
signs.near([stop], 80);
const mesh = stop.flagMesh, first = stop.flagSlot;
assert.equal(upright(mesh, first), 1);
assert.equal(impacts.hit(collider, .7, 1500, -stop.nx, -stop.nz), null);
assert(impacts.hit(collider, 12, 1500, -stop.nx, -stop.nz));
assert(collider.maxY < -1000 && where(stop));
tick(9);
assert(upright(mesh, first) < 1 && upright(mesh, first) > .2);
assert.deepEqual(matrix(mesh, first), Array.from(stop.m));
signs.near([near], 80);
assert.equal(stop.flagMesh, null);
const neighbor = matrix(mesh, near.flagSlot);
tick(160);
assert(collider.knock.landed);
assert.deepEqual(matrix(mesh, near.flagSlot), neighbor);
signs.near([stop], 80);
assert.deepEqual(matrix(mesh, stop.flagSlot), Array.from(stop.m));
assert(Math.abs(upright(mesh, stop.flagSlot)) < .15, 'flag tipped away from its board');
assert.deepEqual(services(stop), before);
assert.equal(impacts.hit(collider, 18, 1500, 1, 0), null);

// Drive into a second flag from the street. Its protruding tip must
// rest on the sidewalk, even when that side goes down first.
const back = poles.find(b => b.knock.x === near.x && b.knock.z === near.z);
signs.near([near], 80);
assert(impacts.hit(back, 13, 1500, near.nx, near.nz));
tick(160);
const tip = new THREE.Vector3(.654, 2.09, 0).applyMatrix4(new THREE.Matrix4().fromArray(near.m));
const gap = tip.y - groundHeight(tip.x, tip.z) - blockLift(tip.x, tip.z);
assert(gap > -.01 && gap < .05, 'sunken or floating route flag: ' + gap);

// Every piece of a sign or crossing mast must rotate as one body.
// A fresh signal phase or texture update should leave that pose alone.
const states = road.edges.map(e => e.control);
function checkPost(post) {
  const parts = post.parts;
  const get = i => {
    const m = new THREE.Matrix4();
    parts[i].getMatrixAt(parts[i+1], m);
    return m;
  };
  const frames = Array.from({ length: parts.length / 2 }, (_, i) => get(i * 2));
  const knock = { ...post, g: groundHeight(post.x, post.z) };
  assert(impacts.hit({ knock }, 22, 1500, .6, .8));
  tick(180);
  assert(knock.landed);
  controls.update(3);
  crossing.update(3);
  const turn = get(0).multiply(frames[0].clone().invert());
  assert(Math.abs(turn.elements[5]) < .35);
  frames.forEach((m,i) => {
    const after = get(2*i).elements;
    assert(m.premultiply(turn).elements.every((v,j) => Math.abs(v-after[j]) < .003), 'detached part ' + i);
  });
}
const allWay = controls.obstacles.find(o => o.kind === 'sign' && o.height === 2.3 && o.parts.length === 6);
checkPost(allWay);
for (const kind of ['sign','signal']) checkPost(crossing.obstacles.find(o => o.kind === kind));
assert.deepEqual(road.edges.map(e => e.control), states);
console.log('Checked', poles.length, 'bus stop poles, service and draw order after a hit, an all-way STOP, and both types of crossing beacon.');
