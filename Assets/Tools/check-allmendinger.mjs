// Run the real playground and shelter builders on flat ground. These
// checks tie walking surfaces and clear routes to the surveyed features.
import './offline-scene.mjs';
import assert from 'node:assert/strict';

const THREE = await import('three/webgpu');
const { GEO } = await import('../../Web/js/city-geodata.js');
const { PARKING_LOTS } = await import('../../Web/js/city-config.js');
const { buildPlaygrounds } = await import('../../Web/js/playgrounds.js');
const { buildRestrooms } = await import('../../Web/js/restrooms.js');
const { hollowLog, besideLog, paulineLoop, paulineBays, groveTree, parkSeat } = await import('../../Web/js/allmendinger-site.js');
const { gardenSeason } = await import('../../Web/js/allmendinger-gardens.js');
const sites = new THREE.Group(), yards = new THREE.Group();
const r = await buildRestrooms(sites);
const p = buildPlaygrounds(yards,GEO.playgrounds,()=>new THREE.PlaneGeometry(1,1),i=>i,.19);
globalThis.__menorahWatch?.unref();

function coverage(x,z,y) {
  return p.colliders.some(({minY,maxY,obb:b}) => {
    if (!b || y<minY || y>maxY) return false;
    const u=x-b.cx, v=z-b.cz;
    return Math.abs(u*b.cs-v*b.sn)<b.hx && Math.abs(u*b.sn+v*b.cs)<b.hz;
  });
}

for (const root of [sites,yards]) root.traverse(m => {
  if (!m.isMesh || !m.name.startsWith('Allmendinger ')) return;
  const {attributes,index}=m.geometry;
  for (const a of Object.values(attributes)) assert.ok(a.array.every(Number.isFinite),m.name);
  if (index) assert.ok(index.array.every(i=>i<attributes.position.count),m.name);
});
assert.ok(sites.getObjectByName('Allmendinger mosaic columns'));
const porch=r.colliders.filter(c=>c.thin && Math.abs(c.obb.cx+596)<10 && Math.abs(c.obb.cz-1311)<9);
assert.equal(porch.length,12);
assert.equal(new Set(porch.map(({obb:b})=>[b.cx,b.cz].join())).size,12);
assert.ok(porch.every(c=>c.underCanopy && c.maxY>2.5));
assert.equal(PARKING_LOTS.filter(rings=>paulineLoop(rings[0])).length,1);
for (const b of paulineBays) assert.ok(!coverage(b.x,b.z,1));
assert.ok(parkSeat(-689.7,1310.6));
assert.equal(parkSeat(0,0),null);
assert.equal(groveTree({x:-581.5,z:1290.5}),false);
assert.equal(groveTree({x:0,z:0}),true);
assert.equal(gardenSeason(144).lilacs,true);
assert.equal(gardenSeason(182).lilacs,false);
assert.equal(gardenSeason(182).flowers,true);
assert.ok(!Object.values(gardenSeason(350)).some(Boolean));

// A real opening from the basketball apron through the tennis fence.
for (let x=-555;x<-551;x+=.04) assert.ok(!coverage(x,1295.56,.86));
assert.ok(coverage(-553.2,1300.44,.86));
assert.ok(p.swings.nearest(-697,1293,2));
assert.ok(!p.swings.nearest(-686,1298,2));
assert.equal(p.top(-686,1298),-Infinity);
assert.equal(p.top(0,0),-Infinity);
assert.ok(p.top(-680.36,1309.12)>1.7);
assert.ok(p.top(-684.55,1306.21)>1);
assert.ok(p.top(-689,1310.24)>.26);
assert.ok(p.top(-690.14,1302.26)>.83);
for (const lane of [-676.384,-675.396]) {
  let h=p.top(lane,1299.54);
  assert.ok(h>=0 && h<.1);
  for(let i=1;i<=75;i++) {
    const next=p.top(lane,1299.54+i*.1);
    assert.ok(Math.abs(next-h)<.105,'continuous approach, deck and runout');
    if (i===30) assert.ok(next>1.4);
    h=next;
  }
  assert.ok(h>.14 && h<.19);
}
const {x,z}=hollowLog;
assert.equal(p.top(x,z,.21),-Infinity);
assert.ok(p.top(x,z,2)>1.3);
assert.ok(!coverage(x,z,.8) && coverage(x,z,1.5) && coverage(x+1,z,.4));
for (const dir of [-1,1]) {
  const target={};
  assert.ok(besideLog({x,z:z-2*dir},{x,z},target));
  assert.ok(Math.abs(target.x-x)>1.4 && (target.z-z)*dir<-1.32);
  assert.ok(besideLog({x:target.x,z:target.z},{x,z:z+2*dir},target));
  assert.ok((target.z-z)*dir>1.32);
  const eye={x:x+.78,y:1.96,z:z-2*dir};
  p.view({x,y:.19,z:z+.75*dir},eye,{x,y:.63,z:z+2*dir});
  assert.ok(eye.y<1.25 && Math.abs(eye.x-x)<.44);
}
assert.equal(besideLog({x,z:z+3},{x,z:z+2},{}),false);
const wheel=yards.getObjectByName('Allmendinger roundabout');
const a=wheel.position.clone();
for(let i=0;i<25;i++) {
  a.x=wheel.position.x+Math.sin(i*.05);
  a.z=wheel.position.z+Math.cos(i*.05);
  p.swings.update(1/60,a);
}
const turned=wheel.rotation.y;
assert.ok(turned>.1);
assert.ok(Math.abs(wheel.matrixWorld.elements[8]-Math.sin(turned))<1e-6,'the frozen city sees the rotation');
p.swings.update(1/60,a.set(0,0,0));
assert.ok(wheel.rotation.y>turned,'roundabout coasts after a push');
for(let i=0;i<120;i++) p.swings.update(.1,a);
const stopped=wheel.rotation.y;
p.swings.update(.1,a);
assert.equal(wheel.rotation.y,stopped);
console.log('Allmendinger paths, gates, plantings, mosaics and play equipment passed.');
