import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
const { buildAnimals } = await import('../../Web/js/animals.js');
const { seasonTips } = await import('../../Web/js/ann-arbor-events.js');
const { birdMonths } = await import('../../Web/js/bird-months.js');
const { frequency, birdWalks } = await import('../../Web/js/bird-habitats.js');
const { fieldCalls, fieldCall, voiceFor } = await import('../../Web/js/bird-calls.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();
assert.equal(Object.keys(birdMonths).length,18);
assert.equal(new Set(Object.keys(birdMonths).map(voiceFor)).size,18);
for (const [k,a] of Object.entries(birdMonths)) {
  assert.equal(a.length,12);
  for(let i=1;i<=12;i++) {
    assert(Number.isSafeInteger(a[i-1]) && a[i-1]>=0);
    assert(frequency(k,i)>=0 && frequency(k,i)<=1.55);
  }
}
assert(frequency('jay',2)>0);
assert(frequency('oriole',5)>frequency('oriole',9));
assert.equal(frequency('warbler',12),0);
const context = { createBuffer: (_,n) => ({getChannelData:()=>samples??=new Float32Array(n)}) };
let samples;
for (const kind of fieldCalls) {
  samples = null;
  fieldCall(context,kind);
  assert(samples.every(x=>Number.isFinite(x) && Math.abs(x)<=1));
  assert(samples.some(x=>Math.abs(x)>.08));
  assert(Math.abs(samples[0])+Math.abs(samples.at(-1))<.001);
}
assert(seasonTips('2026-05-15',0).some(t=>t.place.startsWith('Gallup') && t.type==='birds'));
assert(seasonTips('2026-09-08',0).some(t=>t.place.startsWith('Mary Beth') && t.type==='birds'));

const g=new THREE.Group(), animals=buildAnimals(g), {cityBirds:city,riverBirds:river}=animals;
const list=[],ctx={ camera:new THREE.PerspectiveCamera(), month:5, look:'midday', colliders:list, near:()=>list };
let now=10;
const step=(n=1)=>{ while(n--) animals.update(1/30,now+=1/30,ctx); };
const at=(x,z)=>ctx.camera.position.set(x,groundHeight(x,z)+2,z);
const seen=new Set();
at(-675,1299);
step();
const jay=()=>city.birds.find(b=>b.kind==='jay' && b.branch);
assert(!jay());
const tree={kind:'tree',x:-682,z:1296,height:12,stem:()=>[
  {x:-682,z:1296,y:groundHeight(-682,1296),r:.35},
  {x:-682,z:1296,y:groundHeight(-682,1296)+5,r:.2}
]};
list.push({knock:tree});
step(49);
assert.equal(jay()?.branch.tree,tree);
tree.down=true;
step(3);
assert.equal(jay().mode,'air');
assert(!g.getObjectByName('Bird habitat · jay'));
list.length=0;
for(const [kind,x,z] of birdWalks) {
  at(x,z);
  step(100);
  const b=city.birds.find(v=>v.branch && v.kind===kind && v.flock.x===x && v.flock.z===z);
  assert(b,'No '+kind+' at '+x+','+z);
  assert(Number.isFinite(b.x+b.y+b.z+b.spec.cy));
  seen.add(kind);
}
assert.equal(seen.size,8);
at(3983,318);
step(135);
assert(river.birds.some(b=>b.kind==='woodduck'));
assert(city.birds.some(b=>b.kind==='oriole'));
step(450);
for (const b of [...city.birds,...river.birds]) assert(Number.isFinite(b.x+b.y+b.z+b.q.w));
ctx.month=1;
step(4);
assert(!river.birds.some(b=>b.kind==='woodduck'));
assert(!city.birds.some(b=>b.kind==='oriole'));
ctx.look='midnight';
step(4);
assert(!g.children.some(o=>o.name.startsWith('Bird habitat')));
animals.dispose();
console.log('Bird habitats, 18 voices, streamed perches, seasonal walks and river coves passed.');
