// node Assets/Tools/check-game-days.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { setCalendarTime, detroitInstant } = await import('../../Web/js/game-clock.js');
const { setStreetLife, LIFE } = await import('../../Web/js/street-life.js');
const { homeGames, gameCrowds } = await import('../../Web/js/home-games.js');
const { onThisDay } = await import('../../Web/js/ann-arbor-events.js');
const { MICHIGAN_HOME } = await import('../../Web/js/michigan-schedule.js');
const { ENTRANCES, approach, followLane } = await import('../../Web/js/game-day-paths.js');
const { createGameDays } = await import('../../Web/js/game-days.js');
const { loadTerrain, stadiumGround } = await import('../../Web/js/terrain.js');
const { stadiumTread, STADIUM, N, AISLE_EVERY } = await import('../../Web/js/stadium-shape.js');
const { buildBleachers } = await import('../../Web/js/bleachers.js');
const { createSeats } = await import('../../Web/js/seats.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();
const { seats:bleachers } = await buildBleachers(new THREE.Group());
const seats = createSeats({bleachers}), scene = new THREE.Scene();
const visitors = createGameDays(scene,seats), camera = new THREE.PerspectiveCamera();
const root = scene.getObjectByName('MichiganHomeGames');
function visit(date,time,x,z) {
  setCalendarTime(detroitInstant(date,time));
  setStreetLife('now', {kind:'fair',tempF:61});
  camera.position.set(x,10,z);
  for (let j=0; j<4; j++) visitors.update(.02,camera);
  const matches = gameCrowds(LIFE);
  for (const {outside,filled} of matches) {
    assert(outside >= 0 && outside <= 1 && filled >= 0 && filled <= 1);
  }
  return matches.map(p=>p.game.sport);
}
const people = () => root.children.filter(m=>m.name.startsWith('People') && m.visible)
  .reduce((a,m)=>a+m.count,0);
assert(MICHIGAN_HOME.length>250);
const starts = new Set(), sports = new Set();
for (const [date,time,sport,opponent] of MICHIGAN_HOME) {
  const key = date+time+sport;
  assert(!starts.has(key));
  starts.add(key);
  sports.add(sport);
  const item = onThisDay(date).find(e=>e.sport===sport && e.time===time);
  assert(item && ENTRANCES[item.venue]);
  assert(opponent && item.type==='game' && Number.isFinite(detroitInstant(date,time)));
}
assert.equal(sports.size,6);
assert(!homeGames('2026-11-28').some(g=>g.sport==='football'));
assert.equal(homeGames('2026-09-12')[0].title,'U-M vs. Oklahoma');
for (const gate of Object.values(ENTRANCES)) {
  const {lanes} = approach(gate,0,false);
  for (const lane of lanes) for (const leaving of [false,true]) {
    const p = {}, q = {};
    for (const phase of [0,.15,.495,.5,.9,.999]) {
      followLane(lane,phase,0,leaving,p);
      followLane(lane,phase,.001,leaving,q);
      assert(Math.abs(Math.hypot(q.x-p.x,q.z-p.z)*1000-lane.pace)<.001);
      assert((q.x-p.x)*Math.sin(p.yaw)+(q.z-p.z)*Math.cos(p.yaw)>.001);
    }
  }
}
assert.deepEqual(visit('2026-09-12','09:30',-30,1380),[]);
assert(!root.visible && !root.children.length);
assert.deepEqual(visit('2026-09-12','11:52',-30,1380),['football']);
assert(people()>70 && root.visible);
const bowl = root.getObjectByName('Michigan Stadium crowd');
assert(bowl.visible && bowl.count>15000);
const arriving = bowl.count;
visit('2026-09-12','12:30',-30,1529);
assert(bowl.count>arriving);
const footing = stadiumGround(), aisle = 2*Math.PI/N;
const pivot = new THREE.Vector3();
for (let i=0; i<bowl.count; i+=61) {
  pivot.fromArray(bowl.instanceMatrix.array,i*16+12);
  const {x,y,z} = pivot;
  const k = (Math.floor(Math.atan2(z-STADIUM.cz,x-STADIUM.cx)/aisle)+N)%N;
  assert(k%AISLE_EVERY!==0);
  assert(Math.abs(stadiumTread(x,z)+footing-y-.02)<.002);
}
const tone = bowl.geometry.attributes.tone.array;
camera.position.copy(pivot);
visitors.update(.03,camera);
assert(tone.some(t=>t<0) && people()>0);
visit('2026-09-12','15:44',-30,1380);
assert(bowl.count<arriving && people()>40 && !tone.some(t=>t<0));
visit('2026-09-12','16:19',-30,1380);
assert(!root.visible);
assert.deepEqual(visit('2026-12-21','11:50',142,1684),['women']);
assert(people()>40 && !bowl.visible);
assert.deepEqual(visit('2026-12-21','14:45',142,1684),[]);
assert(!root.visible);
assert.deepEqual(visit('2026-12-21','15:54',142,1684),['men']);
assert.deepEqual(visit('2026-03-21','19:40',608,1264),['hockey']);
assert(people()>25);
const diamonds = [seats.within(525,1290,57,[]),seats.within(447,1460,57,[])]
  .map(row=>row.filter(s=>s.kind==='bleacher'));
const player = {};
diamonds[0][0].taken = player;
assert.deepEqual(visit('2026-03-21','14:08',523,1290),['baseball','softball']);
for (const row of diamonds) {
  assert(row.filter(s=>s.taken).length>18 && row.some(s=>!s.taken));
}
visit('2026-03-21','14:08',200,0);
assert(!root.visible);
visit('2026-03-22','02:00',523,1290);
assert(!root.visible);
assert.equal(diamonds[0][0].taken,player);
assert.equal(diamonds.flat().filter(s=>s.taken).length,1);
console.log(starts.size,'starts, six sports, gate walks, seating, quiet dates and simultaneous games checked');
