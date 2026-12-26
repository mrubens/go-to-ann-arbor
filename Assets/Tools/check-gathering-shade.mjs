// Rendered visitors and their contact shadows should share lifetimes,
// including stalls that disappear at 3 and shops on a level floor.
import './offline-scene.mjs';
import assert from 'node:assert/strict';
const THREE = await import('three/webgpu');
const { loadTerrain } = await import('../../Web/js/terrain.js');
const { grade } = await import('../../Web/js/park-model.js');
const { createShoeContacts } = await import('../../Web/js/shoe-contact.js');
const { buildFarmersMarket } = await import('../../Web/js/farmers-market.js');
const { setCalendarTime, detroitInstant } = await import('../../Web/js/game-clock.js');
const { setStreetLife } = await import('../../Web/js/street-life.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();

const scene = new THREE.Scene(), market = buildFarmersMarket(scene, []);
const contacts = createShoeContacts(scene), mesh = scene.getObjectByName('ShoeContacts');
const position = new THREE.Vector3(152, grade(152, -500) + 1.7, -500);
const cm = { activeMode: 'person', entities: { person: { position, _charHidden: true } }, nearColliders: () => [] };
let elapsed = 0;
function step(dt=.04, groups=[market]) {
  elapsed += dt;
  market.update(dt, position);
  contacts.update(cm, [], position, elapsed, groups);
  const m = mesh.instanceMatrix.array;
  assert.ok(mesh.count < mesh.instanceMatrix.count);
  assert.ok(m.subarray(0, mesh.count * 16).every(Number.isFinite));
  assert.equal(mesh.visible, mesh.count > 0);
  for (const k of mesh.geometry.attributes.shoeLoad.array.subarray(0,mesh.count)) assert(k>=0 && k<=1);
  return mesh.count;
}
function visit(date,time) {
  setCalendarTime(detroitInstant(date,time));
  setStreetLife('now', {kind:'fair'});
  return step();
}

const summer = visit('2026-07-18','10:00');
assert(summer>60);
const poses = market.contacts.filter(r=>r.perched);
assert(poses.length>6 && market.contacts.some(r=>!r.perched));
for (const p of poses) {
  assert(p.seatedFeet?.length===2);
  for (const foot of p.seatedFeet) {
    const gap = foot.py - (grade(p.x,p.z)+.01);
    assert(Math.abs(gap)<.026,'shoe above market floor: '+gap);
  }
}
const pads = [];
market.contactPads(position,(...a)=>pads.push(a));
assert(pads.length>24);
for(const [x,y,z,,,,depth] of pads) if(depth < 1) assert(Math.abs(y-(grade(x,z)+.039)) < 1e-6);
for (let i=0; i<200; i++) step(i%2 ? .033 : .02);
const rig = market.contacts.find(p=>p.perched && Math.hypot(p.x-position.x,p.z-position.z) < 9);
assert.equal(step(.03,[{contacts:[rig],level:true}]),3);
for(let i=0; i<3; i++) {
  const m = mesh.instanceMatrix.array, off = 16*i;
  assert.equal(m[off+1],0);
  assert.equal(m[off+9],0);
}
position.x+=220;
assert.equal(step(),0);
position.x-=220;
assert(step()>0);
assert.equal(visit('2026-07-18','15:00'),0);
const winter = visit('2026-01-03','10:00');
assert(winter>20 && winter<summer);
assert.equal(visit('2026-01-04','10:00'),0);
contacts.dispose();
console.log('Gathering shadows OK',{summer, winter, nearby:poses.length});
