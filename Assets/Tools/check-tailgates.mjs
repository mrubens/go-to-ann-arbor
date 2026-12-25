// Exercise the real parking cells, seats, canopies and calendar transitions.
import './offline-scene.mjs';
import assert from 'node:assert/strict';
const THREE = await import('three/webgpu');
const { loadTerrain } = await import('../../Web/js/terrain.js');
const { TIER } = await import('../../Web/js/device-tier.js');
const { buildParkedCars } = await import('../../Web/js/parked-cars.js');
const { createTailgates } = await import('../../Web/js/tailgates.js');
const { grade } = await import('../../Web/js/park-model.js');
const { tailgateLayout, tailgateParking, tailgatePlaces } = await import('../../Web/js/tailgate-site.js');
const { setCalendarTime, detroitInstant } = await import('../../Web/js/game-clock.js');
const { onThisDay } = await import('../../Web/js/ann-arbor-events.js');
const { setStreetLife, LIFE } = await import('../../Web/js/street-life.js');
const { rankSearch } = await import('../../Web/js/map-search.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();
const stalls = tailgateParking(), camps = tailgateLayout();
assert(camps.length>40 && stalls.length>120);
for (const s of stalls) for (const t of stalls) if (s!==t) assert(Math.hypot(s.x-t.x,s.z-t.z)>2.6);
for (const s of stalls) for (const t of camps) assert(Math.hypot(s.x-t.x,s.z-t.z)>4.33);
assert.equal(onThisDay('2026-09-12').find(e=>e.title==='Football tailgates').time,'10:30');
for (const d of ['2026-04-18','2026-09-13','2026-11-28']) {
  assert(!onThisDay(d).some(e=>e.title==='Football tailgates'));
}
const camera = new THREE.PerspectiveCamera();
const walls = [], scene = new THREE.Scene();
if (process.argv.includes('--all')) TIER.stream = 0;
const parked = buildParkedCars(new THREE.Group(),null,stalls,()=>true);
const playerBody = {active:false,mode:'car',x:-200,z:1835,fx:0,fz:-1,halfW:1,halfL:2.3,
  vx:0,vz:-26.8,entity:{position:{y:0}}};
let contacts = 0;
const party = createTailgates(scene,walls,parked,{playerBody,walkerHit:()=>contacts++});
const root = scene.getObjectByName('Football tailgates');
const solid = () => walls.filter(w=>w.maxY>w.minY);
const cars = () => parked.colliders.filter(w=>w.parked?.spot?.occasion && w.maxY>w.minY);
const names = () => tailgatePlaces(LIFE);
const count = () => root.children.filter(c=>c.visible && c.name.startsWith('People')).reduce((a,c)=>a+c.count,0);
function visit(date,time,x=-198,z=1818) {
  setCalendarTime(detroitInstant(date,time));
  setStreetLife('now',{kind:'fair',tempF:73});
  camera.position.set(x,10,z);
  parked.update(camera);
  for (let j=0;j<4;j++) party.update(.03,camera.position);
}
visit('2026-09-12','05:59');
assert(!root.visible && !solid().length && !cars().length);
visit('2026-09-12','06:58');
assert(root.visible && solid().length && cars().length);
assert(cars().every(w=>w.parked.spot.occasion.lot===0));
visit('2026-09-12','10:30');
const friends = count();
assert(cars().length>58 && friends>45);
assert.equal(contacts,0);
// Each animated throw should land on the actual target, once per pass.
const landings = new Set();
for (let i=0; i<76; i++) party.update(.05,camera.position, target => {
  assert(!landings.has(target));
  landings.add(target);
});
assert(landings.size > 0);
assert([...landings].every(t => party.camps.some(c => c.guests.some(p => p.target === t))));
playerBody.active=true;
for (let i=0; i<80; i++) {
  playerBody.z += .03*playerBody.vz;
  playerBody.entity.position.y = grade(playerBody.x,playerBody.z);
  party.update(.03,camera.position);
}
assert(contacts>0);
playerBody.active=false;
assert.equal(names().length,3);
assert.equal(rankSearch('tailgate',names(),[]).place.x,-198);
assert.equal(rankSearch('U-M golf course tailgates',names(),[]).place.x,383);
for (const place of names()) {
  visit('2026-09-12','10:30',place.x,place.z);
  assert(count()>12);
  assert(!parked.nearest(place.x,place.z,4));
  assert(!solid().some(w=>w.minX<place.x+2 && w.maxX>place.x-2 && w.minZ<place.z+2 && w.maxZ>place.z-2));
  root.traverse(m=>{
    if (!m.isInstancedMesh || !m.visible) return;
    assert(m.count<=m.instanceMatrix.count && m.instanceMatrix.array.every(Number.isFinite));
    for (const a of Object.values(m.geometry.attributes)) assert(a.array.every(Number.isFinite));
  });
}
visit('2026-09-12','12:40');
assert(count()<friends/2);
const s = stalls[0], nearest = () => parked.nearest(s.x,s.z,.4);
const car = nearest(), full = cars().length;
assert(car && !car.gone && car.collider.maxY>car.collider.minY);
const look = parked.take(car,null);
assert(look && !nearest());
visit('2026-09-13','10:35');
assert(!names().length && !root.visible && !solid().length && !cars().length);
visit('2026-09-12','10:30');
assert(!nearest() && cars().length===full-1);
visit('2026-09-13','11:00');
const save = [...parked.history];
parked.reset();
parked.update(camera);
assert(!nearest());
parked.replay(save);
visit('2026-09-12','10:30');
assert(!nearest());
parked.reset();
parked.update(camera);
assert(nearest());
visit('2026-11-07','10:00');
assert(!root.visible);
visit('2026-11-07','16:00');
assert(root.visible);
visit('2026-11-07','16:00',2500,1600);
assert(!root.visible);
visit('2026-09-12','18:00');
assert(!root.visible && !solid().length && !cars().length);
console.log(camps.length,'groups,',stalls.length,'event stalls, parking replay and three map arrivals');
