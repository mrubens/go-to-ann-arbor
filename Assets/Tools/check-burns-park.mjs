// Exercise Burns Park in the real builders, with the offline flat terrain.
import './offline-scene.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
globalThis.location.search='?tier=full';
const {setup}=await import('./dog-fixture.mjs');
const {ParkGames,GAME_PLAYERS}=await import('../../Web/js/park-games.js');
const {burnsPark}=await import('../../Web/js/burns-park.js');
const {burnsDiamonds,burnsSwings,courtPad,boules,burnsWalk,burnsBin}=await import('../../Web/js/burns-site.js');
const {buildBallDiamonds}=await import('../../Web/js/ball-diamonds.js');
const {buildPlaygrounds}=await import('../../Web/js/playgrounds.js');
const {GEO}=await import('../../Web/js/city-geodata.js');
const {LANDMARKS,TELEPORT_LOCATIONS}=await import('../../Web/js/city-config.js');
const {rankSearch,searchPlaces}=await import('../../Web/js/map-search.js');
const {LIFE}=await import('../../Web/js/street-life.js');
const {cityUniforms}=await import('../../Web/js/tsl-materials.js');
const {tennisCourts}=await import('../../Web/js/tennis-courts.js');
const THREE=await import('three/webgpu');
globalThis.__menorahWatch?.unref();

const group=new THREE.Group(), walls=[], seats=[];
const burns=burnsPark(group,walls,seats);
const courtGroup=new THREE.Group();
const {diamonds,colliders}=await buildBallDiamonds(courtGroup);
const play=buildPlaygrounds(new THREE.Group(),GEO.playgrounds,()=>new THREE.PlaneGeometry(1,1),i=>i,.19);

for(const m of group.children) {
  assert(m.isMesh && m.userData.cullDistance>0,m.name);
  for(const a of Object.values(m.geometry.attributes)) assert(a.array.every(Number.isFinite),m.name);
  assert.ok(m.geometry.index.array.every(i=>i<m.geometry.attributes.position.count),m.name);
}
const blocks=new Set(walls.flatMap(c=>c.replaces ?? []));
assert.equal(blocks.size,4,'exactly the warming hut, senior center and annex, and carport');
assert.equal(seats.length,2);
const solid=(x,z,y)=>walls.some(({minY,maxY,obb:b})=>{
  const u=x-b.cx,v=z-b.cz;
  return y>minY && y<maxY && Math.abs(u*b.cs-v*b.sn)<b.hx && Math.abs(v*b.cs+u*b.sn)<b.hz;
});
assert(solid(1734,1466,1) && solid(1799,1610,1));
assert(!solid(1756,1595,1.52) && solid(1756,1595,3.71));
const [x,z,w,d,a]=courtPad;
for(const k of [-1,1]) {
  const u=k*w/2;
  assert(!solid(x+Math.cos(a)*u,z+Math.sin(a)*u,1),'gate');
  assert(solid(x+Math.cos(a)*u-Math.sin(a)*4,z+Math.sin(a)*u+Math.cos(a)*4,1),'fence');
}
const [[x1,z1,,d1,yaw],[x2,z2,,d2]]=boules;
const gap=(z2-z1)*Math.cos(yaw)-(x2-x1)*Math.sin(yaw)-(d1+d2)/2;
assert(gap>.14 && gap<.5, 'the staggered gravel lanes meet without intersecting');
const walk=burnsWalk(GEO.trails.find(t=>t[2]===1741.4 && t[3]===1415.3));
assert(Math.hypot(walk.at(-2)-1732.12,walk.at(-1)-1460.28)<1.2);
assert(burnsBin(1795.5,1604)[2]<1794 && !burnsBin(1792.9,1604.2));
const menu=[...readFileSync(new URL('../../Web/index.html',import.meta.url),'utf8')
  .matchAll(/data-teleport="([^"]+)".*?class="pop-name">([^<]+)/g)].map(([,key,name])=>({key,name}));
assert.equal(rankSearch('Burns Park',searchPlaces(LANDMARKS,menu,TELEPORT_LOCATIONS),[]).place?.key,'burnspark');
const spawn=TELEPORT_LOCATIONS.burnspark;
assert(spawn.foot && !solid(spawn.x,spawn.z,1));
for(const [x,z] of burnsSwings) assert(play.colliders.filter(c=>Math.hypot(c.obb.cx-x,c.obb.cz-z)<2.1).length>=3);
for(const [x,z,h,len] of [[1598.62,1451.32,1.39,3.68],[1605.7,1440.41,.82,2.28]]) {
  const S=Math.sin(.54),C=Math.cos(.54);
  let last=h+.01;
  for(let i=0;i<40;i++) {
    const v=.79+len*i/40;
    const a=x+.58*C-v*S,b=z+.58*S+v*C;
    const y=burns.top(a,b,2);
    assert(y>.13 && y<=last+.0001 && last-y<.11);
    last=y;
  }
  assert(last<.15);
  assert.equal(burns.top(x+29,z,3),-Infinity);
}
assert(courtGroup.getObjectByName('BurnsInfields'));
for(const {plate:[x,z]} of burnsDiamonds) {
  assert(colliders.filter(c=>c.knock?.kind==='backstop' && Math.hypot(c.obb.cx-x,c.obb.cz-z)<11).length===3);
}

const {cm,dog}=setup();
const rows=JSON.parse(readFileSync(new URL('../../Web/data/street-furniture.json',import.meta.url))).courts;
const courts=tennisCourts(rows);
assert.equal(courts.filter(c=>Math.hypot(x-c.x,z-c.z)<35).length,3);
const crowd={add(r,d){assert(Number.isFinite(d) && r.pose.every(Number.isFinite));}};
for(const hz of [20,30,60]) {
  Object.assign(LIFE,{hour:13,month:7,rain:false,snow:false});
  cityUniforms.uInteriorGlow.value=cityUniforms.uSnow.value=0;
  const games=new ParkGames(cm.scene,dog,courts,diamonds);
  const watch=(x,z)=>games.update(1/hz,x,z,crowd);
  watch(0,0);assert(!games.boules);
  const seen=new Set(), previous=new Map();
  for(let i=0;i<hz*52;i++) {
    watch(1773,1460);
    const m=games.boules;
    assert(m.group.visible && games.peopleCount<=GAME_PLAYERS);
    for(const b of m.balls) {
      assert(b.mesh.position.toArray().every(Number.isFinite));
      assert.deepEqual(b.mesh.matrixWorld.elements.slice(12,15),b.mesh.position.toArray(),'rendered at the physical position');
      const last=previous.get(b);
      if(last) assert(last.distanceTo(b.mesh.position)*hz<14,'no skipped handoffs');
      previous.set(b,b.mesh.position.clone());
      assert(b.mesh.position.y>=.197);
      if(!b.held && b.mesh.position.y>.72) seen.add(b);
    }
    for(const p of m.people) assert(!solid(p.x,p.z,1));
  }
  assert.equal(seen.size,3);
  assert(games.boules.end>=2);
  LIFE.hour=22;watch(1773,1460);
  assert(!games.boules.group.visible && games.peopleCount===0);
  LIFE.hour=12;watch(1773,1460);
  assert.equal(games.boules.end,0);
  LIFE.rain=true;watch(1773,1460);
  assert(!games.boules.group.visible);
  LIFE.rain=false;watch(0,0);
  assert(!games.boules.group.visible);
  games.dispose();assert(!games.boules.group.parent);
}
console.log('Burns Park buildings, slide profiles, gates, swing frames and two ends of pétanque passed at 20/30/60 Hz.');
