// node Assets/Tools/check-wilpon.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { LANDMARKS, TELEPORT_LOCATIONS } = await import('../../Web/js/city-config.js');
const { rankSearch, searchPlaces } = await import('../../Web/js/map-search.js');
const { diamondAt } = await import('../../Web/js/allmendinger-fields.js');
const { buildBleachers } = await import('../../Web/js/bleachers.js');
const { loadTerrain } = await import('../../Web/js/terrain.js');
const { buildBallDiamonds } = await import('../../Web/js/ball-diamonds.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();
const stands = await buildBleachers(new THREE.Group());
const { diamonds, colliders } = await buildBallDiamonds(new THREE.Group());
const menu = [...readFileSync(new URL('../../Web/index.html', import.meta.url),'utf8')
  .matchAll(/data-teleport="([^"]+)".*?class="pop-name">([^<]+)/g)].map(([,key,name])=>({key,name}));
const places = searchPlaces(LANDMARKS,menu,TELEPORT_LOCATIONS);
for(const [id,base,pitch,queries] of [
  ['fisher',27.43,18.44,['Ray Fisher Stadium','Michigan baseball']],
  ['hutchins',18.29,13.11,['Alumni Field','Hutchins','Michigan softball']]
]) {
  assert.equal(menu.filter(p=>p.key===id).length,1);
  for (const q of queries) assert.equal(rankSearch(q,places,[]).place?.key,id);
  const pin = LANDMARKS.find(l=>l.id===id), arrival = TELEPORT_LOCATIONS[id];
  assert(arrival.foot);
  let count = 0;
  for(let i=0;i<diamonds.length;i+=6) {
    const d = diamondAt(diamonds,i), [x,z,h] = d.plate;
    if (Math.hypot(x-pin.x,z-pin.z)>8) continue;
    count++;
    assert.equal(d.base,base);
    assert.equal(d.pitch,pitch);
    assert(Math.hypot(arrival.x-x,arrival.z-z)<18);
    const infield = Math.atan2(x+Math.sin(h)*pitch*.5-arrival.x,z+Math.cos(h)*pitch*.5-arrival.z);
    assert(Math.cos(arrival.heading-infield)>.92, id+' should face the infield');
  }
  assert.equal(count,1);
  const seats = stands.seats.filter(s=>Math.hypot(s.x-pin.x,s.z-pin.z)<80);
  assert(seats.length>100);
  for (const s of seats) {
    assert(Math.hypot(s.x-pin.x,s.z-pin.z)>8, id+' seats cross home plate');
    assert(Math.hypot(s.x-arrival.x,s.z-arrival.z)>1.4);
  }
  for(const {obb:b} of colliders) {
    const x=arrival.x-b.cx,z=arrival.z-b.cz;
    assert(Math.abs(x*b.cs-z*b.sn)>b.hx+.32 || Math.abs(z*b.cs+x*b.sn)>b.hz+.32, id+' arrival on fence');
  }
}
console.log('Both Wilpon diamonds, mounds, pins, searches and arrivals passed.');
