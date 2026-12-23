import assert from 'node:assert/strict';
import './offline-scene.mjs';

const THREE = await import('three/webgpu');
const { onThisDay } = await import('../../Web/js/ann-arbor-events.js');
const { setCalendarTime, detroitInstant } = await import('../../Web/js/game-clock.js');
const { setStreetLife, LIFE } = await import('../../Web/js/street-life.js');
const { santaConSession } = await import('../../Web/js/santacon-site.js');
const { createSantaCon } = await import('../../Web/js/santacon.js');
const { TELEPORT_LOCATIONS } = await import('../../Web/js/city-config.js');
const { setTints } = await import('../../Web/js/avatar-accessories.js');
const { loadTerrain } = await import('../../Web/js/terrain.js');
const { grade } = await import('../../Web/js/park-model.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();

const date = '2026-12-12', list = onThisDay(date);
const event = list.find(e => e.type === 'santacon');
assert.ok(event && list.some(e => e.type === 'market'), 'the Saturday market still gets its own row');
const start = TELEPORT_LOCATIONS[event.to];
assert.ok(start.foot && Math.hypot(start.x + 228, start.z + 53) < 12);
for (const [year,day] of [[2025,13], [2026,12], [2027,11], [2028,9], [2029,8]]) {
  const dates = [];
  for (let d = 1; d <= 31; ++d) {
    if (onThisDay(year+'-12-'+String(d).padStart(2,'0')).some(e => e.type === 'santacon')) dates.push(d);
  }
  assert.deepEqual(dates, [day]);
}

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
const colliders = [];
const crawl = createSantaCon(scene, colliders, { playerBody: { active:false } });
const root = scene.getObjectByName('SantaCon');
const main = { x:-29, z:44 };
function visit(time, {x,z}=start, on=date) {
  setCalendarTime(detroitInstant(on, time));
  setStreetLife('now', { kind:'fair', tempF:31 });
  camera.position.set(x,grade(x,z)+1.7,z);
  crawl.update(1/60,camera);
  return santaConSession(LIFE);
}
assert.equal(visit('15:59'), null);
assert.equal(colliders[0].maxY, -Infinity);
visit('16:00', { x:900, z:500 });
assert.equal(root.children.length,0,'no meshes until visiting the event');
assert.ok(visit('16:00').checkIn);
assert.ok(root.visible);
const board = root.getObjectByName('The Circ Bar check-in');
const hat = root.getObjectByName('santaHat'), elf = root.getObjectByName('elfHat');
const beard = root.getObjectByName('santaBeard');
assert.equal(colliders[0].obb.cx, board.position.x);
assert.equal(colliders[0].obb.cz, board.position.z);
assert.ok(colliders[0].maxY > board.position.y+1);
assert.ok(board.visible && hat.count > 5 && beard.count > 0);
assert.equal(board.matrixWorld.elements[12],board.position.x,'board placed on South First');
assert.ok(visit(event.time).checkIn);
assert.match(crawl.labelAt(start),/SantaCon at The Circ Bar/);
assert.equal(crawl.labelAt(main),null);
const dye = hat.geometry.attributes.color.array.slice();
setTints(0x0000ff,0x00ffff);
assert.deepEqual(hat.geometry.attributes.color.array, dye, 'avatar edits do not change the crowd');
const positions = hat.instanceMatrix.array.slice();
for (let i=0; i<60; i++) crawl.update(1/60,camera);
assert.notDeepEqual(hat.instanceMatrix.array,positions,'people move even with the calendar pinned');
assert.ok(visit('19:59').checkIn);
assert.equal(visit('20:00').checkIn,false);
assert.ok(!board.visible);
assert.equal(colliders[0].maxY, -Infinity, 'the sidewalk clears at 8');
assert.equal(crawl.labelAt(start),null);
visit('21:00');
assert.equal(santaConSession(LIFE).first,0,'the meet-up has moved on');
visit('21:00',main);
assert.ok(root.visible && !board.visible);
assert.ok(elf.count && hat.count > elf.count && beard.count < hat.count);
for (const piece of [hat,elf,beard]) {
  const m = new THREE.Matrix4();
  for (let i=0; i<piece.count; ++i) {
    piece.getMatrixAt(i,m);
    assert.ok(m.elements.every(Number.isFinite));
    const [x,y,z] = m.elements.slice(12);
    const height = y - grade(x,z);
    assert.ok(height > 1.15 && height < 1.95, 'an accessory follows its wearer');
  }
}
assert.ok(visit('21:59',main));
assert.equal(visit('22:00',main),null);
assert.ok(!root.visible);
visit('17:30',start,'2026-12-13');
assert.ok(!root.visible);
visit(event.time);
assert.ok(root.visible && board.visible, 'a repeat visit restores check-in');
console.log('SantaCon calendar, pedestrian arrival, hours, check-in, costumes and downtown crowd passed.');
