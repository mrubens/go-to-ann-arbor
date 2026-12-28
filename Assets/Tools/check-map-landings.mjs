// node Assets/Tools/check-map-landings.mjs [full|light|slow|phone]
import { checkTier } from './offline-scene.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const tier = checkTier();
location.search = '?season=12-15&tier=' + tier;
const THREE = await import('three/webgpu');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { LANDMARKS, ROADS, TELEPORT_LOCATIONS, inTown, nearestRoads } = await import('../../Web/js/city-config.js');
const { landingPin, streetTarget } = await import('../../Web/js/map-search.js');
const { loadTerrain, groundHeight, streetDeckTop } = await import('../../Web/js/terrain.js');
const { buildParkingStructures } = await import('../../Web/js/parking-structures.js');
const { buildPools } = await import('../../Web/js/pools.js');
globalThis.__menorahWatch?.unref();

const argo = LANDMARKS.find(l => l.id === 'cascades');
const tree = LANDMARKS.find(l => l.art === 'tree');
const fish = LANDMARKS.find(l => l.art === 'fish');
assert.equal(landingPin(LANDMARKS, argo, 6).key, 'cascades');
assert.deepEqual(landingPin(LANDMARKS, {x:tree.x+1, z:tree.z}, 6), {x:tree.x,z:tree.z,key:null});
for (const pin of [argo, tree]) {
  assert.equal(landingPin([pin], {x:pin.x+3, z:pin.z}, 120), null, 'free map click');
  assert.equal(landingPin([pin], {x:pin.x+1, z:pin.z}, .5), null, 'beyond screen radius');
}
if (fish) assert.equal(landingPin(LANDMARKS, fish, 6).key, null);

// Solid landmarks need the same viewpoint as a search. Don't change a
// tap into an arena, a passage or a building with a working entrance.
const html = readFileSync(new URL('../../Web/index.html', import.meta.url), 'utf8');
for (const id of ['towerplaza', 'gandy', 'kerrytown', 'library', 'atomic', 'huron']) {
  const pin = LANDMARKS.find(l => l.id === id);
  assert.ok(TELEPORT_LOCATIONS[id] && html.includes(`data-teleport="${id}"`), id + ' has a Teleport button');
  assert.equal(landingPin(LANDMARKS, pin, 6)?.key, id);
  assert.equal(landingPin([pin], {x:pin.x+5, z:pin.z}, 12)?.key, id);
  assert.equal(landingPin([pin], {x:pin.x+7, z:pin.z}, 120), null);
}
for (const id of ['law', 'union', 'hill', 'umma', 'burton', 'rackham', 'league', 'angell', 'nickels', 'amtrak', 'yost', 'crisler', 'stadium', 'diag']) {
  const pin = LANDMARKS.find(l => l.id === id);
  assert.ok(pin, id);
  assert.equal(landingPin(LANDMARKS, pin, 6), null, id);
}
const league = TELEPORT_LOCATIONS.league;
assert.ok(league.x > 855 && league.x < 861 && Math.sin(league.heading) > .98, 'face the League across the mall');
const rackham = TELEPORT_LOCATIONS.rackham;
assert.ok(rackham.z > -96 && rackham.z < -90 && Math.cos(rackham.heading) < -.98, 'face Rackham from the foot of the steps');
const tower = TELEPORT_LOCATIONS.burton;
assert.ok(tower.x > 806 && tower.z === 23.55 && Math.sin(tower.heading) < -.95, 'face Burton from Ingalls Mall');
const museum = TELEPORT_LOCATIONS.umma;
assert.ok(museum.x < 696 && museum.z === 445 && Math.sin(museum.heading) > .95, 'face UMMA on the plaza');
const hill = TELEPORT_LOCATIONS.hill;
assert.ok(hill.z > 90 && Math.cos(hill.heading) < -.9, 'face Hill from North University');

await loadTerrain();
const parking = await buildParkingStructures(new THREE.Group());
const person = { type:'person', chaseHeight:1.8, chaseDistance:4 };
const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), {
  parking, colliders:parking.colliders, activeMode:'person', entities:{person},
  isPointOnSidewalk:()=>false, rampTop:()=>-Infinity
});
const land = (x,z,y=-Infinity,options) => cm.findTeleportPosition(x,z,Math.PI,0,y,options);

// The pavement below the first ramp is sealed off. Sample across the
// full strip and keep a saved player on their own deck above it.
const { structures } = JSON.parse(readFileSync(new URL('../../Web/data/parking-structures.json', import.meta.url)));
let samples = 0;
for (const s of structures) {
  const [cx,cz,ux,uz] = s.frame, [a,b,v0,v1] = s.strip;
  for (const fraction of [.1, .3, .5, .7, .9]) {
    const u = a + (b-a)*fraction, v = (v0+v1)/2;
    const x = cx+ux*u-uz*v, z = cz+uz*u+ux*v;
    // Mapped outlines without levels or a survey building have no garage.
    if (!s.levels && !parking.inside(x,z)) continue;
    const ramp = parking.firstRamp(x,z);
    assert.ok(ramp, s.name);
    const p = land(x,z);
    assert.ok(p && p.x === x && p.z === z, s.name);
    assert.ok(p.y >= ramp.y && p.y >= groundHeight(x,z), s.name);
    assert.equal(p.heading, Math.atan2(ux,uz));
    assert.equal(land(x,z,groundHeight(x,z)-2).y, p.y, 'buried save in '+s.name);
    const above = parking.top(x,z,Infinity);
    if (above > ramp.y+2) assert.equal(land(x,z,above).y, above, 'upper deck in '+s.name);
    samples++;
  }
}
assert.equal(samples, parking.count*5);
for (const [x,z] of [[-80,-323], [697,-12], [1134.923,-364.22]]) {
  assert.ok(land(x,z).y > groundHeight(x,z)+1, 'address under a ramp');
}
assert.equal(parking.firstRamp(1029,-410.75),null, 'the road below the Glen walkway stays open');

// A street search specifies the deck. Do not put someone searching
// for the highway underneath on the upper street, or vice versa.
function street(name, x, z) {
  const matches = ROADS.filter(r => r.name === name).map(road => ({ road, anchors:[{x,z}] }));
  return streetTarget(matches[0], matches, inTown);
}
for (const hit of [street('Fuller St',1175.3,-687.25), street('Platt Rd',4009.3,5264.5),
                   street('Carpenter Rd',5646,6081)]) {
  const {x,z,heading} = hit;
  const lower = land(x,z);
  assert.ok(lower.y + 4 < streetDeckTop(x,z,hit.street), hit.street);
  assert.equal(land(x,z,-Infinity,{street:'I 94'}).y, lower.y);
  // Simulate an occupied lane. Even a wider detour should stay up.
  for (const radius of [0, 3, 11, 21]) {
    cm.traffic = { blocksArrival: p => Math.hypot(x-p.x,z-p.z) < radius };
    const p = cm.findTeleportPosition(x,z,heading,0,-Infinity,hit);
    assert.ok(p && Math.hypot(x-p.x,z-p.z) >= radius);
    assert.equal(p.y, streetDeckTop(p.x,p.z,hit.street), hit.street);
    assert.equal(p.y, cm.getGroundHeight(p.x,p.z,'person',p.y));
  }
  cm.traffic = null;
}
for (const hit of [street('Boulder Pond Dr',-1199,6293.9), street('Whitmore Lake Rd',-171,-8777)]) {
  assert.ok(inTown(hit.x,hit.z), hit.street);
  const p = land(hit.x,hit.z,-Infinity,hit);
  assert.ok(!cm.openWater(p.x,p.z,.08));
}
// A bridge over water can be the nearest safe point itself.
const overRiver = land(4100,513,-Infinity,{street:'Huron Pkwy'});
assert.equal(overRiver.z,513);
assert.equal(overRiver.y,streetDeckTop(4100,513,'Huron Pkwy'));
const oneWay = { road:{name:'I-94',raw:'I 94',dir:-1,pts:[{x:0,z:0},{x:0,z:100}]}, anchors:[{x:0,z:50}] };
const high = streetTarget(oneWay, [oneWay], () => true);
assert.equal(high.street,'I 94');
assert.equal(Math.cos(high.heading), -1);

// An address point can be in a pool, or a pond. Players can still
// deliberately choose the water when tapping on the map.
const pool = { floor:()=>-1 };
cm.pools = { at:(x,z)=>Math.hypot(x,z)<3 ? pool : null };
assert.equal(land(0,0).y, -1);
const bank = land(0,0,-Infinity,{address:true});
assert.ok(Math.hypot(bank.x, bank.z)>=3);
cm.pools = null;
const water = land(799,-3457,-Infinity,{address:true});
assert.ok(!cm.openWater(water.x,water.z,.08));

// The raised pool edge off Wembley Court is dry ground in December.
// Direct taps can stand on it, while a search leaves room for the body.
cm.pools = await buildPools(new THREE.Group());
const rim = cm.pools.at(-848,2800.35,true);
assert.ok(rim);
assert.equal(cm.pools.at(-848,2800.35),null);
assert.equal(land(-848,2800.35).y,rim.level + .07);
assert.equal(land(-846,2801).y,rim.floor(-846,2801));
assert.equal(cm.pools.at(-845,2797.2,true),null);
assert.equal(cm.pools.at(-845,2797.2,true,.58),rim);
const clearOfRim = land(-845,2797.2,-Infinity,{address:true});
assert.equal(cm.pools.at(clearOfRim.x,clearOfRim.z,true,.58),null);
// The former landing now clears a person but would still clip a car.
assert.equal(cm.pools.at(-850.22,2799.92,true,.58),null);
assert.equal(cm.pools.at(-850.22,2799.92,true,2.4),rim);
const { pools } = JSON.parse(readFileSync(new URL('../../Web/data/pools.json', import.meta.url)));
assert.equal(cm.pools.count,pools.length);
for (const outline of pools) {
  for (let i=2; i<outline.length; i+=2) {
    assert.ok(cm.pools.at(outline[i],outline[i+1],true),'pool edge missing from collision grid');
  }
}
cm.pools = null;

// A few signs are directly on the travel lane, or on the edge
// of a parking strip. Face the shop from outside the traffic lanes.
for (const [x,z,nx,nz] of [[4325,3884,1,0], [-2457.94,-580.43,-.339265,.940691],
                            [1066.83,507.08,.022721,.999742]]) {
  const p = land(x+2.8*nx,z+2.8*nz,-Infinity,{storefront:true,lookAt:{x,z,nx,nz}});
  assert.ok(p && (p.x-x)*nx+(p.z-z)*nz > 0);
  assert.ok(Math.hypot(p.x-x,p.z-z)<20.5);
  assert.ok(nearestRoads(p.x,p.z,22).every(r=>r.dist>=r.road.w/2-.2));
  assert.equal(p.heading, Math.atan2(x-p.x,z-p.z));
}

// The first clear spot can be off to one side of the public walk.
const lookAt = { x:0, z:7 };
cm.traffic = {blocksArrival: p => Math.hypot(p.x,p.z)<1};
const offset = land(0,0,-Infinity,{lookAt});
assert.ok(Math.hypot(offset.x,offset.z)>1);
assert.equal(offset.heading, Math.atan2(lookAt.x-offset.x,lookAt.z-offset.z));
console.log(tier, samples, 'ramp arrivals, street decks, edge streets, map pins,', pools.length, 'pool rims, water and obstructed landings passed.');
