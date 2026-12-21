// Exercise the surveyed playground sites and the moving equipment with
// the actual controller, including a build with no generic playgrounds.
import './offline-scene.mjs';
import assert from 'node:assert/strict';
globalThis.location.search='?tier=full';
const {setup}=await import('./dog-fixture.mjs');
const {buildPlaygrounds}=await import('../../Web/js/playgrounds.js');
const {gallupLivery}=await import('../../Web/js/gallup-boathouse.js');
const {gallupPlayAt,gallupFixture,liveryYard}=await import('../../Web/js/gallup-site.js');
const {batchStaticGroupMeshes}=await import('../../Web/js/city-grid.js');
const {GEO}=await import('../../Web/js/city-geodata.js');
const {searchPlaces,rankSearch}=await import('../../Web/js/map-search.js');
const {TELEPORT_LOCATIONS,LANDMARKS}=await import('../../Web/js/city-config.js');
const THREE=await import('three/webgpu');
globalThis.__menorahWatch?.unref();

const group=new THREE.Group(),walls=[];
const areas=GEO.playgrounds.filter(([,x,z])=>gallupPlayAt(x,z));
assert.equal(areas.length,3);
const play=buildPlaygrounds(group,areas,()=>{throw Error('duplicate chips');},i=>i,.19);
assert.equal(play.count,3);
assert.equal(play.swings.seats.length,4);
const meshes=group.children.slice();
batchStaticGroupMeshes(group);
for(const m of meshes.filter(m=>m.name.startsWith('Gallup'))) {
  assert(m.parent===group && m.userData.terrain==='set',m.name+' must keep its terrain transform');
  assert(m.geometry.attributes.color && m.geometry.attributes.finish,m.name+' must retain its finish');
}
gallupLivery(group,walls);
let triangles=0;
for(const m of group.children) {
  assert(m.isMesh,m.name);
  const g=m.geometry;
  for(const a of Object.values(g.attributes)) assert(a.array.every(Number.isFinite),m.name);
  assert(!g.index || g.index.array.every(i=>i<g.attributes.position.count),m.name);
  triangles+=(g.index?.count??g.attributes.position.count)/3;
}
const original=walls.filter(c=>c.replaces);
assert.equal(original.length,1);
assert.equal(original[0].replaces.kind,6);
const solid=(x,z,h)=>walls.some(({minY,maxY,obb:b})=>{
  const u=x-b.cx,v=z-b.cz;
  return h>minY && h<maxY && Math.abs(u*b.cs-v*b.sn)<b.hx && Math.abs(v*b.cs+u*b.sn)<b.hz;
});
const [cx,cz,,,yaw]=liveryYard;
const at=(x,z,a,u,v)=>[x+u*Math.cos(a)-v*Math.sin(a),z+v*Math.cos(a)+u*Math.sin(a)];
for(const u of [-9,1.75,12.99]) assert(solid(...at(cx,cz,yaw,u,0),1));
const spawn=TELEPORT_LOCATIONS.gallup;
assert(!solid(spawn.x,spawn.z,.98));
const [,,rx,rz]=gallupFixture(4001,312.5);
assert(!solid(rx,rz,1));
for(let j=-18;j<=18;j+=.2) assert(!solid(...at(cx,cz,yaw,j,5.87),.95),'walk along the rental gallery');
assert.equal(play.top(4515.9,664.8,2),-Infinity);
assert.equal(play.top(4535.02,655.02,.21),-Infinity,'under the nest');
assert(play.top(4535.02,655.02,3)>2.31);
assert(play.top(4519.48,658.39,2)>.77);
assert.equal(play.top(4496.34,674.61,.2),-Infinity,'mushroom doorway');
assert(play.top(3833.2,484.74,1.8)>1.33);
assert(play.top(4013.2,269.52,1.2)>.79);
assert.equal(play.top(0,0,2),-Infinity);

const results=searchPlaces(LANDMARKS,[{key:'rotary',name:'Rotary Playground'}],TELEPORT_LOCATIONS);
assert.equal(rankSearch('Gallup Park',results,[]).place.key,'gallup');
for(const q of ['Rotary','Gallup Playground','Rotary Centennial Playground']) assert.equal(rankSearch(q,results,[]).place.key,'rotary');
assert(TELEPORT_LOCATIONS.rotary.foot);
// Reach the nest from the lawn one tread at a time. Come back down the
// centre of the chute, staying in contact through the curve.
let feet=.023;
for(let i=0;i<=60;i++) {
  const pt=at(4535.02,655.02,-.05,5.395-i*.093,.048);
  const h=play.top(...pt,feet+.19);
  assert(Number.isFinite(h) && h>=feet-.01 && h-feet<.29);
  feet=h;
}
assert(feet>2.31);
for(let i=0;i<=110;i++) {
  const a=3.5*i/110;
  const pt=at(4535.02,655.02,-.05,-1.52-2.36*Math.sin(a),1.99*(1-Math.cos(a)));
  const h=play.top(...pt,feet+.19);
  assert(Number.isFinite(h) && h<=feet+.01 && feet-h<.22);
  feet=h;
}
assert(feet<.235);
const {cm,p}=setup();
cm.swings=play.swings;
cm.keys.forward=1;
for(const [x,z] of [[4547.28,648.92],[4006.13,263.716]]) {
  const {seat}=play.swings.nearest(x,z,.05);
  assert(seat.custom);
  p.position.set(x,.2,z+.89);
  cm.boardSwing(seat);
  assert(seat.rider);
  for(let i=0;i<21;i++) {
    play.swings.update(1/30,p.position);
    cm.updateSwing(1/30);
    const pt=new THREE.Vector3(0,-1.9,0).applyMatrix4(seat.custom.matrixWorld);
    assert(pt.distanceTo(p.swing.root.position)<.02,'the seat moves with the rider');
  }
  assert(Math.abs(seat.theta)>.01);
  cm.leaveSwing();
  assert(!seat.rider && p.jumping);
}
for(const hz of [15,30,60,120]) {
  const tick=(x,z,h=.72)=>play.swings.update(1/hz,p.position.set(x,h,z));
  const beam=group.getObjectByName('Gallup We-saw');
  const bug=group.getObjectByName('Gallup Sway Fun');
  const disk=group.getObjectByName('Gallup OmniSpin');
  for(const side of [-1,1]) {
    const pt=at(4541.4,648.8,-.25,side*1.54,0);
    for(let i=0;i<hz;i++) tick(...pt);
    assert(side*beam.rotation.z<-.08);
    assert(play.top(...pt,1)<.45 && play.top(...pt,1)>.28);
    for(let i=0;i<hz;i++) tick(...at(4511.9,655.16,.36,side*.95,0));
    assert((bug.position.x-4511.9)*side>.088);
  }
  const start=disk.rotation.y;
  for(let i=0;i<hz;i++) tick(4502.5+.64*Math.cos(2*i/hz),678.15+.64*Math.sin(2*i/hz),.44);
  assert(Math.abs(start-disk.rotation.y)>.88);
  for(let i=0;i<10*hz;i++) tick(0,0);
  assert(Math.abs(beam.rotation.z)<.0001 && Math.abs(bug.position.x-4511.9)<.0001);
}
console.log('Gallup livery, three play lots, swings, spinner, seesaw and glider passed. Triangles:',triangles);
