// Use the real terrain, park fixtures, basins and grade, including the
// uphill door and buildings that would occupy the rink if drawn twice.
import './offline-scene.mjs';
import assert from 'node:assert/strict';
const THREE=await import('three/webgpu');
const {loadTerrain,groundHeight}=await import('../../Web/js/terrain.js');
const {buildPlaygrounds}=await import('../../Web/js/playgrounds.js');
const {GEO}=await import('../../Web/js/city-geodata.js');
const {TELEPORT_LOCATIONS}=await import('../../Web/js/city-config.js');
const {buhrPark}=await import('../../Web/js/buhr-park.js');
const {arenaPoint:at,arenaLocal,buhrPlay,gaga}=await import('../../Web/js/buhr-site.js');
const {buildPools}=await import('../../Web/js/pools.js');
const {grade}=await import('../../Web/js/park-model.js');
const {setup}=await import('./dog-fixture.mjs');
globalThis.__menorahWatch?.unref();
await loadTerrain();

const group=new THREE.Group(),walls=[],seats=[];
const park=buhrPark(group,walls,seats);
for(const side of [-1,1]){
  const x=3030.56+side*46.9/2,z=3751.88-.004*side*46.9/2;
  assert(!hitGate(x,z));
  assert(hitGate(x,z+2.2));
}
function hitGate(x,z){
  return walls.some(c=>x>c.minX&&x<c.maxX&&z>c.minZ&&z<c.maxZ);
}
const play=buildPlaygrounds(group,GEO.playgrounds.filter(([,x,z])=>buhrPlay(x,z)),
  ()=>new THREE.PlaneGeometry(1,1),x=>x,.19);
assert.equal(play.count,1);
assert.equal(play.swings.seats.length,2);
assert.equal(seats.filter(s=>s.kind==='bench').length,48);
const replaced=walls.filter(w=>w.replaces).map(w=>w.replaces);
assert.equal(new Set(replaced).size,5);
assert(replaced.every(b=>b.kind===6));
assert.equal(park.top(0,0,1),-Infinity);

group.traverse(m=>{
  if(!m.isMesh) return;
  const g=m.geometry;
  for (const a of Object.values(g.attributes)) assert(a.array.every(Number.isFinite),m.name);
  assert(!g.index || g.index.array.every(i=>i<g.attributes.position.count),m.name);
});
const hit=(x,z,h,boxes=walls)=>boxes.some(({minY,maxY,obb:b})=>{
  const u=x-b.cx,v=z-b.cz,y=grade(x,z)+h;
  return y>minY && y<maxY && Math.abs(u*b.cs-v*b.sn)<b.hx && Math.abs(v*b.cs+u*b.sn)<b.hz;
});
for(const id of ['buhr','cobblestone']) {
  const {x,z,foot}=TELEPORT_LOCATIONS[id];
  assert(foot && !hit(x,z,.71));
}
for (const [day,ice] of [['12-28',true],['02-28',true],['07-31',false],['10-12',false],['11-29',true]]) {
  park.rink.setSeason('2026-'+day);
  assert.equal(park.rink.ice,ice);
}
const flat=grade(...at(0,0))+.042;
for (let u=-25;u<=25;u+=.5) {
  const [x,z]=at(u,-2.65);
  assert(!hit(x,z,1),'no building blocking the ice');
  assert(hit(x,z,9.2),'canopy above ice');
  assert(Math.abs(grade(x,z)+park.top(x,z,flat)-flat)<1e-5);
}
for(const u of [-17.75,0,17.75]) for(let v=7;v<15;v+=.11) assert(!hit(...at(u,v),1.17),'gate');
assert(hit(...at(8,10.3),1.61),'rink glass');
assert(!hit(...at(33.29,15),1.19),'arena entrance');
assert(hit(...at(33.29,2),1.19),'windscreen');

function follow(path,steps) {
  const first=path(0);
  let y=grade(...first);
  for(let i=0;i<=steps;i++){
    const [x,z]=path(i/steps), top=park.top(x,z,y);
    const next=grade(x,z)+top;
    assert(Number.isFinite(top)&&Math.abs(next-y)<.32,'walking surface at '+[x,z,y,top]);
    assert(!hit(x,z,top+.42),'clear above '+[x,z,top]);
    y=next;
  }
  return y;
}
const deck=follow(t=>[3017.125+3.95*t,3709.6],86);
assert(deck-grade(3021.17,3710.29)>1.5);
for (const path of [
  t=>[3022+3.075*t,3709.6-1.16*t*t],
  t=>[3022+2.79*Math.sin(1.72*t),3710.98+2.16*(1-Math.cos(1.72*t))]
]) {
  let feet=deck;
  for(let i=0;i<=75;i++) {
    const [x,z]=path(i/75), next=grade(x,z)+park.top(x,z,feet);
    assert(Number.isFinite(next) && Math.abs(next-feet)<.18);
    feet=next;
  }
  assert(feet<deck-.9);
}
const hall=follow(t=>[3153.25,3783.005-4.89*t],77);
assert(hall-groundHeight(3153.25,3767)>2.66);

// A nearby scent or squirrel can attract a glance, without turning
// a dog away from the ramp, deck, pit entrance or the open lawn.
const {cm,dog}=setup();
cm.keys.forward=1;
cm.playTop=park.top;
cm.nearColliders=()=>walls;
dog.owner.change('loose');
for(const radius of [.19,.32,.38]){
  const p=new THREE.Vector3(3153.25,grade(3153.25,3784),3784);
  for(let i=0;i<46;i++) {
    const next=p.z-.12;
    p.z=next;
    cm.dogContact(p,radius,.79);
    assert(Math.abs(p.z-next)<1e-6,'dog stopped at '+p.z);
    p.y=grade(p.x,p.z)+Math.max(0,park.top(p.x,p.z,p.y));
  }
  assert(p.y>hall-.16);
}
for (const [x,z,yaw] of [[3153.25,3784.85,Math.PI],[3001.13,3705.78,-Math.PI/2],
    [3017.35,3709.6,Math.PI/2],[3029,3688,0]]) {
  dog.position.set(x,grade(x,z),z);
  dog.heading=yaw;
  dog.nose.next=1;
  dog.nose.prey={x:x+3*Math.sin(yaw+.77),z:z+3*Math.cos(yaw+.77),y:dog.position.y};
  dog.nose.update(1/30);
  assert.equal(dog.nose.tug,0,'automatic steering at '+[x,z]);
  assert.equal(dog.nose.step,0,'automatic pursuit at '+[x,z]);
  assert(dog.nose.look>0);
}
const [cx,cz,radius]=gaga;
const ball=group.getObjectByName('Buhr Park Gaga ball');
for(const [mode,hz] of [['person',15],['dog',30],['person',60],['dog',120]]) {
  const {x,z}=ball.position;
  const pos=(a,b)=>({x:a,y:grade(a,b),z:b});
  const k=x>cx ? 1 : -1;
  park.update(1/hz,pos(x+.55*k,z),mode);
  park.update(1/hz,pos(x+.25*k,z),mode);
  let far=0,rebounds=0,direction=-k;
  for(let i=0;i<6*hz;i++) {
    const last=ball.position.x;
    park.update(1/hz,pos(cx+8,cz),mode);
    const v=ball.position.x-last;
    if(v*direction<-.0001){direction*=-1;rebounds++;}
    assert(Math.hypot(ball.position.x-cx,ball.position.z-cz)<radius);
    far=Math.max(far,Math.abs(ball.position.x-x));
  }
  assert(far>.85 && rebounds>0,mode+' hits the ball off the boards at '+hz+' Hz');
}

const pools=await buildPools(new THREE.Group());
const depth=(u,v)=>{
  const [x,z]=at(u,v),p=pools.at(x,z);
  return p.level-p.floor(x,z);
};
assert(depth(-7,70)>2.32);
assert(depth(22,72)<.15 && depth(26,72)>.36 && depth(30,82)<.62);
assert(!pools.at(...at(17,60)));
for(let v=35;v<74;v+=.17) assert(!hit(...at(19.68,v),.5,[...walls,...pools.colliders]),'open pool gate and centre aisle');
assert(hit(...at(24,49),1,pools.colliders));
pools.setSeason('2026-07-19');
assert(pools.wet(...at(26,73)));
pools.setSeason('2026-12-16');
assert(!pools.wet(...at(26,73)));
const panel=pools.colliders.find(c=>{
  const [u,v]=arenaLocal(c.obb.cx,c.obb.cz);
  return Math.abs(u-24)<.1 && v>41 && v<53;
});
const n=panel.knock.aim(0,1);
assert(Math.hypot(...n)>.9);
panel.knock.out();
assert(panel.maxY<0,'a struck screen drops its own collision panel');
console.log('Buhr Park arena, seasonal pools, play deck, Gaga, court gates and farm passed');
