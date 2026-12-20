// Run with node Assets/Tools/check-dog-scents.mjs
import './offline-scene.mjs';
import assert from 'node:assert/strict';
const THREE = await import('three/webgpu');
const { setup } = await import('./dog-fixture.mjs');
const { nearestDogScent } = await import('../../Web/js/street-details.js');
const { createEventResources } = await import('../../Web/js/audio-events.js');
globalThis.__menorahWatch?.unref();

const {dog,cm} = setup();
const {nose,scents,fetch,owner} = dog;
const camera = new THREE.PerspectiveCamera();
camera.position.set(0,1,80);
camera.updateMatrixWorld();
const heard = [];
dog.sound = kind => heard.push(kind);
dog.findScent = nearestDogScent;
const post = {kind:'hydrant',x:0,z:87,r:.2};
const collider = {knock:post,minX:-.2,maxX:.2,minZ:86.8,maxZ:87.2,minY:0,maxY:.8};
const near = [collider];
cm.nearColliders = () => near;
function step(n) {
  for (let i=0; i<n; i++) {
    dog.update(.025);
    scents.update(.025,camera);
  }
}

cm.viewInside = true;
nose.sniffAir();
assert(!nose.pov && !nose.trace && !scents.ink);
dog.active = true;
cm.setMode('dog');
dog.position.set(0,0,85);
dog.heading = 0;
dog.teleported();
cm.viewInside = false;
step(2);
assert(nose.canSniff && !scents.ink);
const eye = new THREE.Vector3(), aim = new THREE.Vector3();
dog.view(eye,aim,0,0,1,true);
const level = eye.y - dog.position.y, pitch = aim.y - eye.y;
nose.sniffAir();
nose.sniffAir();
step(10);
assert(dog.rig.play.sniff > 0);
dog.view(eye,aim,0,0,1,true);
assert.equal(eye.y - dog.position.y,level,'air sniff keeps eye level');
assert.equal(aim.y - eye.y,pitch,'no downward lurch on Q');
step(30);
assert.deepEqual(heard,['sniff']);
assert.equal(nose.target,post);
assert.equal(nose.strength,1);
assert(!nose.mark && !dog.stain.pending && nose.watch > 0);
const ink = scents.ink;
assert(ink.mesh.visible && ink.mesh.geometry.drawRange.count > 0 && ink.mesh.material.depthTest);
const buffer = ink.position.array;
// The strand surrounds the post in world space and fades on both edges.
const white = ink.mesh.material.color;
assert(white.r === white.g && white.g === white.b);
let left = false, right = false, front = false, back = false, bright = false;
for (let i=1; i<ink.vertices; i+=3) {
  const x = ink.position.getX(i) - post.x, z = ink.position.getZ(i) - post.z;
  left ||= x < -post.r; right ||= x > post.r;
  front ||= z > post.r; back ||= z < -post.r;
  bright ||= ink.fade.getX(i) > 0;
  assert.equal(ink.fade.getX(i-1),0);
  assert.equal(ink.fade.getX(i+1),0);
}
assert(left && right && front && back && bright);
cm.keys.left = 1;
step(1);
assert(!nose.search && !nose.tug && nose.strength > 0 && ink.mesh.visible);
cm.keys.left = 0;
step(167);
assert(!nose.trace && !nose.strength && !ink.mesh.visible && !nose.mark);
assert.equal(ink.position.array,buffer);

cm.viewInside = true;
step(2);
assert(nose.pov && ink.mesh.visible);
assert.equal(fetch.ball.material.color.getHex(),0xfffa20);
cm.viewInside = false;
step(1);
assert(!ink.mesh.visible);
assert.equal(fetch.ball.material.color.getHex(),0xff4307);
assert.equal(fetch.ball.children[0].material.color.getHex(),0xffef74);

// Fresh marks carry over when switching dogs, but cannot stick to fallen props.
scents.remember(post,dog.rig.breed.index+1);
dog.teleported();
assert.equal(scents.strongest().kind,'mark');
near.push({minX:-4,maxX:4,minZ:85.8,maxZ:86.1,minY:-1,maxY:4});
assert.equal(scents.strongest(),null,'no forced look through a fence');
near.pop();
post.down = true;
assert.equal(scents.strongest(),null);
post.down = false;
scents.time += 181;
assert.equal(scents.strongest().kind,'post');
near.length = 0;

const pup = {active:true, x:1,y:0,z:90, breed:dog.rig.breed};
dog.traffic.peds.push({placed:true,dog:pup});
assert.equal(scents.strongest().at,pup);
pup.active = false;
assert.equal(scents.strongest(),null);
owner.change('loose');
owner.position.set(1,0,93);
assert.equal(scents.strongest().at,owner.position);
const squirrel = {x:0,y:0,z:94,mode:'ground'};
const other = {...squirrel,x:4};
dog.animals = {squirrels:[squirrel,other]};
cm.viewInside = true;
for (let i=0;i<10;i++) {
  squirrel.x += .4; other.x -= .4;
  dog.animals.squirrels.reverse();
  owner.position.x += .35;
  scents.update(.12,camera);
}
assert(ink.mesh.visible && ink.position.array.every(Number.isFinite));
assert(ink.index.array.subarray(0,ink.indices).every(i=>i < ink.vertices));
assert.deepEqual(scents.tracks.map(t=>t.count),[10,10,10,0]);
squirrel.x += 12;
scents.update(.12,camera);
assert.equal(scents.tracks.find(t=>t.actor === squirrel).count,1,'no trail across a teleport');
dog.animals.squirrels.length = 0;
owner.change('led');

// An NPC dog turning a corner leaves a bent path. A jump between levels
// or a long pause must not reconnect the ends of two different paths.
pup.active = true;
dog.animals.squirrels.push(squirrel,other,{...other,x:-3});
for (let i=0; i<12; i++) {
  if (i<6) pup.x += .4; else pup.z += .4;
  scents.update(.12,camera);
}
const trail = scents.tracks.find(t=>t.actor === pup);
assert.equal(trail.count,12);
assert.equal(trail.samples[5].x,pup.x);
assert.equal(trail.samples[5].z,90);
assert(ink.fade.array.every(Number.isFinite));
assert.equal(ink.position.array,buffer);
pup.y += 2;
scents.update(.12,camera);
assert.equal(trail.count,1);
pup.x += .5;
scents.update(.12,camera);
const moved = trail.moved;
for (let i=0;i<45;i++) scents.update(.12,camera);
assert.equal(trail.moved,moved,'standing still cannot renew a trail');
dog.animals.squirrels.length = 0;
pup.active = false;
scents.update(6,camera);
assert(!ink.mesh.visible);
dog.teleported();
assert(scents.tracks.every(t=>!t.count && !t.actor));
for (const flag of ['airborne','swim','shake','riding']) {
  dog[flag] = true;
  nose.sniffAir();
  assert.equal(nose.trace,0,flag);
  dog[flag] = false;
}
nose.sniffAir();
assert(nose.trace > 0);
dog.stop();
assert(!nose.pov && !nose.trace && !ink.mesh.visible);
scents.dispose();
assert(!ink.mesh.parent);

const {animals} = createEventResources({
  sampleRate:24000, createBuffer(channels,n,sampleRate) {
    const samples = new Float32Array(n);
    return {length:n,sampleRate,duration:n/sampleRate,getChannelData:()=>samples};
  }
},{});
assert(Object.getOwnPropertyDescriptor(animals,'sniff').get);
const samples = animals.sniff.getChannelData(0);
const peak = (a,b) => samples.slice(24000*a,24000*b).reduce((p,x)=>Math.max(p,Math.abs(x)),0);
assert(peak(.02,.15)>.3 && peak(.175,.21)<.01 && peak(.23,.43)>.3);
assert(samples[0] === 0 && samples.at(-1) === 0);
console.log('Dog senses passed for street, POV, moving sources, handoff, trails and audio.');
