// The two diamonds share an outfield. Check the built scenery, playing
// positions, seating, paths and support queries on the same coordinates.
import './offline-scene.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const THREE = await import('three/webgpu');
const { buildBallDiamonds } = await import('../../Web/js/ball-diamonds.js');
const { buildBleachers } = await import('../../Web/js/bleachers.js');
const { TRAILS } = await import('../../Web/js/hiking-trails.js');
const { parkSurfaces } = await import('../../Web/js/allmendinger-site.js');
const { bleacherPads } = await import('../../Web/js/allmendinger-fields.js');
const { lawnExclusions, plantPatch, yardBounds } = await import('../../Web/js/lawn-patches.js');
const { setup } = await import('./dog-fixture.mjs');
const { ParkGames } = await import('../../Web/js/park-games.js');
const { FamilyDog } = await import('../../Web/js/dog-family.js');
const { createSeats } = await import('../../Web/js/seats.js');
const { dog,cm,p } = setup();
const group = new THREE.Group();
const park = await buildBallDiamonds(group);
const stands = await buildBleachers(group);
globalThis.__menorahWatch?.unref();
const data = name => JSON.parse(readFileSync(new URL('../../Web/data/'+name+'.json',import.meta.url)));
const original = data('ball-diamonds').diamonds;
assert.equal(park.count,original.length/6);
assert.equal(stands.count,data('bleachers').bleachers.length/5);
const changed = new Set();
for (let i=0;i<original.length;i+=6) {
  if (park.diamonds[i]!==original[i]) changed.add(original.slice(i,i+2).join(','));
  else assert.deepEqual(park.diamonds.slice(i,i+6),original.slice(i,i+6));
}
assert.deepEqual(changed,new Set(['-618.74,1325.92','-546.46,1340.34','1680.58,1492.27','1778.1,1552.2']));
const baseball = new ParkGames(cm.scene,dog,[],park.diamonds).matches[1];
const clay = group.getObjectByName('AllmendingerInfields');
assert(clay && clay.material.roughness>.9 && clay.material.normalNode);
assert(clay.geometry.attributes.normal.array.every((n,i)=>i%3!==1 || n>.99));
const inside = (x,z) => x>-651 && x<-534 && z>1314 && z<1375;
const grass = group.getObjectByName('DiamondFields').geometry.attributes.position;
for (let i=0;i<grass.count;i++) assert(!inside(grass.getX(i),grass.getZ(i)), 'striped outfield still on lawn');
const here = park.colliders.filter(c=>inside(c.obb.cx,c.obb.cz));
assert.equal(here.length,8);
assert.equal(here.filter(c=>c.knock?.kind==='backstop').length,6);
for (const c of here.filter(c=>c.knock)) {
  const {cx,cz,hx}=c.obb;
  assert(hx>2.3 && hx<2.6);
  const [mesh,k,frame,j] = c.knock.parts, m = new THREE.Matrix4();
  for (const [part,index] of [[mesh,k],[frame,j]]) {
    part.getMatrixAt(index,m);
    assert(Math.abs(m.elements[12]-cx)<.001 && Math.abs(m.elements[14]-cz)<.001);
    assert(Math.abs(new THREE.Vector3().setFromMatrixScale(m).x*2.4-hx)<.001);
  }
}
assert.equal(park.seats.filter(s=>inside(s.x,s.z)).length,6);
const noGrass = lawnExclusions({trails:TRAILS,parking:[],parkSurfaces});
const lawn = {lawns:[yardBounds([[-660,1300,-525,1300,-525,1410,-660,1410]])],paved:[]};
function shoots(x,z) {
  return plantPatch(new Float32Array(4096),32,x,z,lawn,noGrass(x,z),()=>0);
}
assert.equal(shoots(-601,1306),0); // under the roof
assert.equal(shoots(-636,1335),0);
assert.equal(shoots(-561,1350),0);
assert(shoots(-605,1350)>700);
const spots = [];
for (const m of group.children) if (m.isInstancedMesh) {
  const p = new THREE.Matrix4(), center = new THREE.Vector3(), world = new THREE.Vector3();
  m.geometry.computeBoundingBox();
  m.geometry.boundingBox.getCenter(center);
  for (let i=0;i<m.count;i++) {
    m.getMatrixAt(i,p);
    world.copy(center).applyMatrix4(p);
    if (inside(world.x,world.z)) spots.push([world.x,world.z]);
  }
}
const at = (x,z) => spots.some(([a,b])=>Math.hypot(x-a,z-b)<.002);
const places = createSeats({bleachers:stands.seats});
const pet = new FamilyDog(dog,{});
const sites = [
  [-620.85,1330.16,-631.1,1341,-626.94,1317.3,-.031],
  [-547.65,1343.1,-556.35,1353.95,-554.41,1332.13,.117]
];
for (const [i,[x,z,mx,mz,cx,cz,h]] of sites.entries()) {
  const f = baseball.sites.find(site=>site.x===x && site.z===z);
  assert(f && at(x,z));
  baseball.begin(f,'baseball');
  const pitcher = baseball.players[0];
  assert(Math.hypot(pitcher.x-mx,pitcher.z-mz)<.22 && at(pitcher.x,pitcher.z));
  const sn=Math.sin(h), cs=Math.cos(h);
  const point=(u,d)=>[cx+cs*u+sn*(1.42494-d),cz-sn*u+cs*(1.42494-d)];
  const seats=stands.seats.filter(s=>Math.hypot(s.x-cx,s.z-cz)<3.5);
  assert.equal(seats.length,45);
  assert.equal(new Set(seats.map(s=>s.y)).size,5);
  for (const seat of seats) {
    assert(Math.abs(stands.top(seat.x,seat.z)-seat.y)<.002);
    const place = places.nearest(seat.x,seat.z,.05).seat;
    const pos = point(.51,-.45);
    p.position.set(pos[0],.18,pos[1]);
    cm.sitDown(place);
    assert.equal(p.sitting.seat,place);
    assert(Math.abs(p.sitting.hipY-.4064)<.002);
    assert(Math.abs(p.position.y-seat.baseY)<.002);
    if (place.beside) {
      const goal = pet.heelSpot();
      assert(goal && Math.abs(goal.x-place.beside[0])<.001 && Math.abs(goal.z-place.beside[1])<.001);
      assert.equal(stands.top(goal.x,goal.z),-Infinity);
    }
    cm.standUp();
    assert(!place.taken && !p.sitting);
    assert(Math.hypot(p.position.x-pos[0],p.position.z-pos[1])<.002);
  }
  for (const side of [-1,1]) {
    for (const d of [.05,.4,.72]) {
      const p=point(side*2.51,d);
      assert.equal(stands.top(...p),-Infinity);
      assert.equal(stands.ramp(...p),-Infinity);
    }
    let feet=.18;
    for (let k=0;k<44;k++) {
      const p=point(side*.51,.015+k*.05);
      const y=stands.top(...p,feet);
      assert(y>=feet-.00001 && y-feet<.24, `stand ${i}, side ${side}, step ${k} moved from ${feet} to ${y}`);
      feet=y;
    }
    assert(feet>1);
  }
  const [a,b,c,d,w]=bleacherPads[i];
  const onPad=(x,z)=>{
    const len=Math.hypot(c-a,d-b), u=((c-a)*(x-a)+(d-b)*(z-b))/len;
    return u>=0 && u<=len && Math.abs((c-a)*(z-b)-(d-b)*(x-a))<w*len/2;
  };
  for (const end of [-2.97,2.97]) for (const depth of [0,2.85]) assert(onPad(...point(end,depth)));
  assert(TRAILS.some(t=>t[0]===0 && onPad(t.at(-2),t.at(-1))));
}
assert.equal(stands.top(-556,1336.08),-Infinity);
console.log('Both Allmendinger diamonds, backstops, paths, 90 seats and four open bays passed.');
