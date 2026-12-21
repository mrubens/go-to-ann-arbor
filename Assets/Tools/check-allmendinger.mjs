// Run the real playground and shelter builders on flat ground. These
// checks tie walking surfaces and clear routes to the surveyed features.
import './offline-scene.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const THREE = await import('three/webgpu');
const { GEO } = await import('../../Web/js/city-geodata.js');
const { PARKING_LOTS, LANDMARKS, TELEPORT_LOCATIONS } = await import('../../Web/js/city-config.js');
const { rankSearch, searchPlaces } = await import('../../Web/js/map-search.js');
const { TRAILS } = await import('../../Web/js/hiking-trails.js');
const { trailGrid } = await import('../../Web/js/trail-grid.js');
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
// Both entry points should put a visitor on the walk outside the play equipment.
const menu = [...readFileSync(new URL('../../Web/index.html', import.meta.url), 'utf8')
  .matchAll(/data-teleport="([^"]+)".*?class="pop-name">([^<]+)/g)].map(([, key, name]) => ({ key, name }));
const places = searchPlaces(LANDMARKS, menu, TELEPORT_LOCATIONS);
assert.equal(rankSearch('Allmendinger Park', places, []).place?.key, 'allmendinger');
const arrival = TELEPORT_LOCATIONS.allmendinger;
const walks = trailGrid(TRAILS);
assert.ok(arrival.foot && walks.clearance(arrival.x,arrival.z)<-.8);
assert.ok(Math.hypot(arrival.x+679,arrival.z-1306)<16 && Math.cos(arrival.heading)>.8);
for (const offset of [-.65,0,.65]) assert.ok(!coverage(arrival.x+offset,arrival.z,.7));

assert.ok(sites.getObjectByName('Allmendinger mosaic columns'));
const porch=r.colliders.filter(c=>c.thin && Math.abs(c.obb.cx+596)<10 && Math.abs(c.obb.cz-1311)<9);
assert.equal(porch.length,12);
assert.equal(new Set(porch.map(({obb:b})=>[b.cx,b.cz].join())).size,12);
assert.ok(porch.every(c=>c.underCanopy && c.maxY>2.5));

// Wide north room, narrower south room, clear passage on both sides.
// u runs south from the centre of the roof, v west.
const walls = r.colliders.filter(c=>!c.thin && Math.abs(c.obb.cx+596)<6 && Math.abs(c.obb.cz-1311)<6);
assert.equal(walls.length,2);
function insideCore(u,v) {
  const px=-596.22+.0509*u-.9987*v, pz=1310.87+.9987*u+.0509*v;
  return walls.some(({obb:b})=>{
    const dx=px-b.cx,dz=pz-b.cz;
    return Math.abs(dx*b.cs-dz*b.sn)<b.hx && Math.abs(dx*b.sn+dz*b.cs)<b.hz;
  });
}
assert.ok(insideCore(-2.9,0) && insideCore(4.6,0) && !insideCore(5.1,0));
for (const side of [-1,1]) {
  assert.ok(insideCore(-2.9,side*3.6) && !insideCore(-2.9,side*4.15));
  assert.ok(insideCore(1.8,side*2.4) && !insideCore(1.8,side*2.9));
}
// New bins, fountain pad and the three nearby trunks stay off the full path.
for (const [x,z] of [[-691.7,1281.4],[-601.1,1318.6],[-595.8,1320.1],[-590.8,1318.5],[-560.9,1339.7]]) {
  const [,,px,pz]=parkSeat(x,z);
  assert.ok(walks.clearance(px,pz)>.5, 'fixture near '+x+', '+z);
}
assert.ok(walks.clearance(-655,1305.5)>1 && walks.clearance(-624.5,1310.5)>.85 && walks.clearance(-629.5,1311)>.45);
const apron=sites.getObjectByName('Allmendinger concrete apron');
const [,,fx,fz]=parkSeat(-595.8,1320.1);
const down=new THREE.Raycaster(new THREE.Vector3(fx,10,fz),new THREE.Vector3(0,-1,0));
assert.ok(down.intersectObject(apron).length, 'fountain must be on the apron');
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
// The Hutchins swings have a north–south beam. Both seats, the frame
// and the rider must agree even if you board from the west.
const {setup} = await import('./dog-fixture.mjs');
const {cm:controller,p:rider}=setup();
controller.swings=p.swings;
controller.keys.forward=1;
for (const side of [-1,1]) {
  const sx=-697.1, sz=1293.23+side*.85;
  const {seat}=p.swings.nearest(sx,sz,.05);
  assert.ok(coverage(sx+.75,1293.23+side*2,.7));
  assert.ok(!coverage(sx+side*2,1293.23,.7));
  rider.position.set(sx+side,.2,sz);
  controller.boardSwing(seat);
  assert.ok(Math.abs(rider.heading-Math.PI/2)<1e-6);
  p.swings.update(.1,rider.position);
  controller.updateSwing(.1);
  assert.ok(rider.swing.root.position.x>sx && Math.abs(rider.swing.root.position.z-sz)<.001);
  controller.leaveSwing();
  assert.ok(rider.jumping && rider.speed>0 && !seat.rider);
}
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
// Each ray through the sawn end should see one face. The old capped
// bark rods and end-grain rim put two triangles at the same depth.
{
  const arch=yards.getObjectByName('Allmendinger Park');
  const ray=new THREE.Raycaster();
  for (const s of [-1,1]) for(let j=0;j<35;j++) {
    const a=(j+.253)*Math.PI/35;
    ray.ray.origin.set(x+1.024*Math.cos(a),.454+1.024*Math.sin(a),z+s*2);
    ray.ray.direction.set(0,0,-s);
    const face=ray.intersectObject(arch,false).filter(h=>Math.abs(h.point.z-z-s*hollowLog.half)<.0002);
    assert.equal(face.length,1,'single layer on the tunnel rim');
  }
}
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
const {x:wx,z:wz}=wheel.position;
assert.ok(Math.hypot(wx+699.45,wz-1287.96)<.1,'clearing by the Hutchins fence');
assert.ok(coverage(wx,wz,.75));
assert.equal(p.top(-678.08,1296.48),-Infinity,'no leftover platform by the slides');
assert.ok(!coverage(-678.08,1296.48,.75));
for (let i=0;i<32;i++) {
  const u=Math.sin(i*Math.PI/16), v=Math.cos(i*Math.PI/16);
  assert.ok(Math.abs(p.top(wx+u*1.28,wz+v*1.28)-.247)<.001,'support the entire rim');
  assert.equal(p.top(wx+u*1.32,wz+v*1.32),-Infinity);
  assert.ok(!coverage(wx+u,wz+v,.75));
}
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
