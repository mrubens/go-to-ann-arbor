// node Assets/Tools/check-open-doors.mjs [full|light|slow|phone]
// Use the actual survey, terrain, moving door leaves and collision shapes.
import assert from 'node:assert/strict';
import { checkTier } from './offline-scene.mjs';
location.search = '?tier=' + checkTier();
globalThis.Path2D = class extends Path2D {
  roundRect() {}
  arc() {}
};
const THREE = await import('three/webgpu');
const { GEO } = await import('../../Web/js/city-geodata.js');
const { buildCampusLandmarks } = await import('../../Web/js/campus-landmarks.js');
const { buildMoreLandmarks, buildWalkIns } = await import('../../Web/js/more-landmarks.js');
const { setStreetLife } = await import('../../Web/js/street-life.js');
const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { OpenDoors, InteriorVisits } = await import('../../Web/js/open-doors.js');
const { withDoors, doorAt, sideDoors } = await import('../../Web/js/door-pins.js');
const { doorEdges } = await import('../../Web/js/house-sight.js');
const { PassportBook } = await import('../../Web/js/passport-book.js');
const { plates } = await import('../../Web/js/passport-art.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();
setStreetLife('midday');
const colliders = [], specs = [], covered = [], group = new THREE.Group();
buildCampusLandmarks(group, colliders, GEO.landmarks);
buildMoreLandmarks(group, colliders, [], specs, [], covered);
const walk = buildWalkIns(group, specs, covered);
const guide = new OpenDoors(walk, groundHeight);
const person = { type:'person', grounded:true, position: new THREE.Vector3() };
const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), {
  walkIns: walk, stairAt:walk.stairAt, nearColliders:() => colliders, rampTop:() => -Infinity,
  isPointOnSidewalk:() => true, activeMode:'person', entities:{ person }, getActiveEntity:() => person
});
walk.setShopWalks(null, cm);
const at = (d, n) => {
  const x = d.x + d.nx*n, z = d.z + d.nz*n;
  return new THREE.Vector3(x, cm.getGroundHeight(x,z,'person',d.y,true), z);
};

const pinList = withDoors([{id:'hill'}, {id:'park'}], guide);
const main = pinList.filter(p => p.site);
const pins = main.flatMap(p => [p, ...sideDoors(p, 3)]);
assert.equal(pinList.length, 19);
assert.equal(main.length, 18);
assert.equal(guide.doors.length, 49);
assert.equal(pins.length, 48); // The two adjacent arches at Law share a marker.
for (const pin of main) {
  assert(!sideDoors(pin, .4).length);
  assert.equal(pin.door, pin.site.doors[0]);
}
for (const pin of pins) assert.equal(doorAt(pins, pin, 3), pin);
assert(!doorAt(pins, {x:0,z:0}, .2));
// Hover and click in CSS pixels. At the initial zoom, three pixels
// from Hill's centre is still on the door, but over 13 metres away.
const { x, z } = main.find(p => p.id === 'hill');
const hill = { x, z };
for (const [scale, edge] of [[.08, 4.2], [.22, 5.7], [.65, 8.5], [3, 10]]) {
  const offset = px => ({ x: hill.x + px / scale, z: hill.z });
  assert.equal(doorAt([hill], offset(edge), scale), hill, 'door edge at zoom ' + scale);
  assert.equal(doorAt([hill], offset(12), scale), undefined, 'outside the icon');
  const adjacent = offset(edge + 1);
  assert.equal(doorAt([hill, adjacent], offset(edge), scale), adjacent, 'nearest entrance wins');
}

let data;
const storage = {load:() => data, save:(_, state) => { data = state; }, today:() => '2026-10-02'};
const book = new PassportBook([guide.page], storage);
const visits = new InteriorVisits(guide, book);
function visit(pos, mode, frames = 12) {
  cm.activeMode = mode;
  person.position.copy(pos);
  for (let i = 0; i < frames; i++) visits.update(.05, cm);
}
for (const { site, door } of guide.doors) {
  const key = site.key, outside = at(door, 1.5), inside = at(door, -1.5);
  assert(!guide.inside(outside), key);
  assert.equal(guide.inside(inside)?.key, key);
  assert(cm.canStandAt(outside) && cm.canStandAt(inside), key + ' blocked landing');
  assert.equal(guide.nearby(outside, Math.atan2(-door.nx,-door.nz))?.key, key);
  assert(!guide.nearby(inside, 0));
  const start = at(door, 10);
  start.y = door.y + 1.4;
  const aim = new THREE.Vector3(-door.nx,0,-door.nz).normalize();
  const ray = distance => start.clone().addScaledVector(aim, distance);
  assert.equal(guide.sight(start, aim, ray(120), null)?.key, key);
  assert(!guide.sight(start, aim, ray(6), true), key + ' seen through a wall');
  const edges = doorEdges(site, start);
  assert(edges.length >= 18 && edges.length % 18 === 0 && edges.every(Number.isFinite));
  visit(outside, 'person');
  visit(at(door, -.24), 'dog');
  visit(inside, 'person', 3);
  visit(inside, 'heli');
}
assert.equal(book.marks.size, 0, 'A doorstep, shortcut or flyover earned a stamp');
assert(!guide.inside(new THREE.Vector3(890,48.3,416)), 'Library bridge counted as a room');
const museum = guide.sites.get('UMMA').doors[0];
const from = at(museum, 25);
from.y = museum.y + 3.4;
const sign = from.clone().add(new THREE.Vector3(55,0,0));
assert.equal(guide.sight(from, new THREE.Vector3(1,0,0), sign, null)?.key, 'UMMA');
assert(Math.abs(museum.x - sign.x - 2.079) < .01);
for (const site of guide.sites.values()) {
  const d = site.doors[0], id = 'inside.' + site.id, here = at(d,-1.5);
  const item = book.index.get(id).entry;
  assert.equal(item.x, d.x);
  assert.equal(item.z, d.z);
  assert.equal(plates.split('id="pp-' + item.icon + '"').length, 2, id);
  person.grounded = false;
  visit(here, 'person');
  person.grounded = true;
  person.onBus = true;
  visit(here, 'person');
  person.onBus = false;
  assert(!book.marks.has(id));
  const canDrive = ['Yost','Crisler','Nickels'].includes(site.key);
  visit(here, 'car');
  if (!canDrive) assert(!book.marks.has(id));
  const mode = canDrive ? 'car' : book.marks.size % 2 ? 'dog' : 'person';
  visit(here, mode);
  visit(here, 'person');
  assert.equal(book.marks.get(id)?.mode, mode, id);
}
assert.equal(book.pending.length, 18);
book.flush();
assert.equal(new PassportBook([guide.page], storage).marks.size, 18);

// Follow each guest for a round trip, independently testing the walls
// (canStandAt would also test the guest against their own body).
const walls = Object.assign(Object.create(ThirdPersonControllerManager.prototype), cm, { walkIns:{} });
let visitors = 0;
for (const site of guide.sites.values()) {
  const d = site.doors[0], pos = at(d,-1.5);
  const shop = walk.roomAt(pos.x,pos.y,pos.z)?.shop;
  const guest = shop?.walkers.find(g => site.doors.includes(g.entrance));
  if (!guest) continue;
  visitors++;
  const door = guest.entrance;
  let previous, crossings = 0, sawCup = false;
  for (let i = 0; i < 1140; i++) {
    walk.update(.05, d.x+d.nx*8+d.nz*5, d.y, d.z+d.nz*8-d.nx*5, true);
    if (!guest.here) continue;
    const { x,y,z } = guest, v = (x-door.x)*door.nx + (z-door.z)*door.nz;
    const point = new THREE.Vector3(x,y,z);
    assert(walls.canStandAt(point), site.key + ' guest in a wall');
    assert(walk.peopleContact(point), site.key + ' guest missing collision');
    if (previous) {
      assert(Math.hypot(x-previous.x,z-previous.z) <= .066, site.key + ' skipped ahead');
      assert(Math.abs(y-previous.y) < .205, site.key + ' step ' + [x, z, previous.y, y]);
      if (v*previous.v < 0) crossings++;
    }
    if (Math.abs(v) < .45) assert(door.t > .98, site.key + ' guest in glass');
    if (guest.coffee && v > 1 && guest.sipTime > 2) {
      const cup = shop.folk.find(p => p.spot === guest).held;
      assert(cup.visible && cup.matrix.elements.every(Number.isFinite));
      sawCup = true;
    }
    previous = { x,y,z,v };
  }
  assert(crossings >= 2, site.key);
  assert.equal(sawCup, site.key === 'Union');
  walk.update(.05, 0, 0, 0, true);
  assert(!guest.here);
}
assert.equal(visitors, 12);
console.log('Open doors passed', { buildings:book.marks.size, doors:guide.doors.length, visitors });
