import './offline-scene.mjs';
import assert from 'node:assert/strict';
const THREE = await import('three/webgpu');
const { groundHeight, loadTerrain } = await import('../../Web/js/terrain.js');
const { LIFE, setStreetLife } = await import('../../Web/js/street-life.js');
const { setCalendarTime, detroitInstant } = await import('../../Web/js/game-clock.js');
const { sunTimes } = await import('../../Web/js/lighting.js');
const { seasonTips } = await import('../../Web/js/ann-arbor-events.js');
const { createOutdoors } = await import('../../Web/js/outdoors.js');
const { clearings } = await import('../../Web/js/backyard-sites.js');
const { fireChance, gather } = await import('../../Web/js/backyard-fires.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();

const day='2026-10-03', sunset=sunTimes(detroitInstant(day,'12:00')).set;
const tip=seasonTips(day,sunset).find(e=>e.title==='Backyard fires');
assert.ok(tip && detroitInstant(day,tip.time)>sunset);
assert.ok(clearings.length>500);
for (const [i,[x,z]] of clearings.entries()) {
  assert.ok(Number.isFinite(groundHeight(x,z)));
  for (let j=i+1;j<clearings.length && clearings[j][0]-x<108;j++) {
    assert.ok((x-clearings[j][0])**2+(z-clearings[j][1])**2>=108**2);
  }
}
const scene=new THREE.Scene(), walls=new Set(), position=new THREE.Vector3();
const context={state:'running',currentTime:0,createBuffer(_,n,rate) {
  const d=new Float32Array(n);
  return {length:n,sampleRate:rate,getChannelData:()=>d};
}};
const audioSystem={context,listener:position,mix:{},ready:true,enabled:true,haveListener:true,emit:()=>true};
const cm={activeMode:'person',nearColliders:()=>[]};
const lightingSystem={activePresetId:'now'};
let blocked=false;
const {update,sound}=createOutdoors({scene,lightingSystem,audioSystem,controllerManager:cm,
  addColliders:list=>{for (const c of list) {assert(!walls.has(c)); walls.add(c);}},
  removeColliders:list=>{for (const c of list) assert.ok(walls.delete(c));},
  nearGround:(x,z)=>blocked?[{minX:x-1,maxX:x+1,minZ:z-1,maxZ:z+1,minY:-5,maxY:5}]:[...walls]});
const root=scene.getObjectByName('Backyard fires');
let volume=0;
sound.setBed=(name,v)=>{ if (name==='fire') volume=v; };
const tick=()=>update(.12,context.currentTime+=.12,{position});
function at(time,weather={},date=day) {
  setCalendarTime(detroitInstant(date,time));
  lightingSystem.weather={kind:'fair',amount:0,wind:[2,0],source:'Test',tempF:54,...weather};
  setStreetLife('now',lightingSystem.weather);
  return tick();
}
const quiet=light=>{
  assert.equal(light,null);
  assert.equal(volume,0);
  assert.equal(walls.size,0);
  assert(!root.visible);
};
quiet(at('14:00'));
assert.equal(root.children.length,0);
const chance=fireChance(LIFE,20,19,{},0);
assert.ok(chance>fireChance({...LIFE,weekday:2},20,19,{},0));
const locations=gather(LIFE,chance,20,19);
assert.ok(locations.length>100 && locations.length<clearings.length/2);
assert.deepEqual(gather(LIFE,chance,20,19),locations);
assert.notDeepEqual(gather({...LIFE,dayOfYear:279},chance,20,19),locations);
const [x,z]=locations[0];
const walk=d=>position.set(x+d,groundHeight(x,z)+1.6,z);
walk(2);
const fire=at(tip.time);
assert.ok(fire && volume>0 && root.visible);
assert.equal(fire.x,x);
const strength=fire.intensity, count=walls.size;
assert.notEqual(tick().intensity,strength);
assert.equal(walls.size,count);
const pits=root.getObjectByName('Fire rings');
const seats=root.getObjectByName('Cedar chairs').count+root.getObjectByName('Painted chairs').count;
assert.ok(seats>=2*pits.count && seats<=4*pits.count);
assert.equal(pits.count+seats,count);
assert.equal(root.getObjectByName('Embers and flame').geometry.instanceCount,pits.count);
for (const box of walls) assert.ok(box.maxY>box.minY);
walk(19);
assert.ok(tick());
assert.equal(volume,0);
walk(2);
for (const weather of [{kind:'snow'},{kind:'rain'},{thunder:'near'},{kind:'fog'},
  {wind:[6,4]},{tempF:38},{tempF:88},{depth:.08}]) {
  quiet(at('20:30',weather));
  assert.ok(at('20:30'));
}
quiet(at('20:30',{},'2026-01-23'));
quiet(at('23:01'));
quiet(at('06:30'));
assert.ok(at('20:30'));
position.set(0,0,0);
quiet(tick());
walk(2);
blocked=true;
quiet(tick());
blocked=false;
quiet(at('10:30'));
assert.ok(at('20:30'));
assert.equal(walls.size,count);
// Thunder and the crackle are synthesized in turn between frames.
for (let i=0;i<40 && !sound.buffer('fire');i++) await new Promise(r=>setTimeout(r,20));
const audio=sound.buffer('fire').getChannelData(0);
assert.ok(audio.every(v=>Number.isFinite(v) && Math.abs(v)<1));
assert.ok(audio.some(v=>v>.2));
console.log('Backyard fires passed: '+clearings.length+' sites, '+locations.length+' on a dry Saturday. Seats, lights, audio, weather, obstructions and streaming checked.');
