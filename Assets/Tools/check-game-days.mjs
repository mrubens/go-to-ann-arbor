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
const { SHADOW_PROXY_LAYER } = await import('../../Web/js/scene-culling.js');
const { createGameDays, supporter } = await import('../../Web/js/game-days.js');
const { moveSupporter } = await import('../../Web/js/game-day-contact.js');
const { grade } = await import('../../Web/js/park-model.js');
const { loadTerrain, stadiumGround } = await import('../../Web/js/terrain.js');
const { stadiumTread, STADIUM, N, AISLE_EVERY } = await import('../../Web/js/stadium-shape.js');
const { buildBleachers } = await import('../../Web/js/bleachers.js');
const { createSeats } = await import('../../Web/js/seats.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();
const { seats:bleachers } = await buildBleachers(new THREE.Group());
const seats = createSeats({bleachers}), scene = new THREE.Scene();
const playerBody = { active:false, mode:'car', x:220,z:1693, fx:-1,fz:0, halfW:.97,halfL:2.335,
  vx:-26.8,vz:0, entity:{position:{y:grade(220,1693)}} };
const hits = [];
const visitors = createGameDays(scene,seats,{playerBody,walkerHit:(...hit)=>hits.push(hit)});
const camera = new THREE.PerspectiveCamera();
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
function verifyCasters() {
  let tris = 0, original = 0;
  for (const batch of root.children.filter(c=>c.name.startsWith('People'))) {
    const caster = batch.getObjectByName('CrowdShadows');
    assert(!batch.castShadow);
    if (batch.name === 'PeopleFar') {
      assert(!caster);
      continue;
    }
    assert(caster.castShadow && caster.userData.shadowProxy);
    assert(caster.layers.isEnabled(SHADOW_PROXY_LAYER) && !caster.layers.test(camera.layers));
    assert.equal(caster.count,batch.count);
    tris += caster.geometry.index.count * caster.count / 3;
    original += batch.geometry.index.count * batch.count / 3;
  }
  assert(tris > 0 && tris < original*.46);
}
verifyCasters();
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
const court = root.getObjectByName('Crisler crowd');
assert(court.visible && court.count>200);
verifyCasters();
// Drive a police SUV west through the approach on E Stadium.
assert.equal(hits.length,0);
playerBody.active = true;
for (let i=0; i<42; i++) {
  playerBody.x += .03*playerBody.vx;
  playerBody.entity.position.y = grade(playerBody.x,playerBody.z);
  camera.position.set(playerBody.x+6,playerBody.entity.position.y+2,playerBody.z);
  visitors.update(.03,camera);
}
playerBody.active = false;
assert(hits.length > 0 && hits.every(([x,z,speed])=>Math.abs(z-1693)<1.5 && speed===26.8));
assert.deepEqual(visit('2026-12-21','14:45',142,1684),[]);
assert(!root.visible && !court.visible);
assert.deepEqual(visit('2026-12-21','15:54',142,1684),['men']);
assert(court.visible && court.count>50);
assert.deepEqual(visit('2026-03-21','19:40',608,1264),['hockey']);
assert(people()>25);
const rink = root.getObjectByName('Yost crowd');
assert(!court.visible && rink.visible && rink.count>200);
const positions = rink.instanceMatrix.array;
for (let i=0; i<positions.length; i+=16) {
  const x = positions[i+12], z = positions[i+14];
  if (z<1310 || z>1373) assert(Math.abs(x-604.25)>4.5);
  if (x>622) assert(Math.abs(z-1340)>5.5);
}
const diamonds = [seats.within(525,1290,57,[]),seats.within(447,1460,57,[])]
  .map(row=>row.filter(s=>s.kind==='bleacher'));
const player = {};
diamonds[0][0].taken = player;
assert.deepEqual(visit('2026-03-21','14:08',523,1290),['baseball','softball']);
assert(!rink.visible && !court.visible);
for (const row of diamonds) {
  assert(row.filter(s=>s.taken).length>18 && row.some(s=>!s.taken));
}
visit('2026-03-21','14:08',200,0);
assert(!root.visible);
visit('2026-03-22','02:00',523,1290);
assert(!root.visible);
assert.equal(diamonds[0][0].taken,player);
assert.equal(diamonds.flat().filter(s=>s.taken).length,1);
// A fan must clear the actual vehicle, then return to the same path.
const ground = ()=>0, dt = 1/60;
const car = {active:true,mode:'car',x:0,z:0,fx:0,fz:1,vx:0,vz:0,halfW:1,halfL:2.25,entity:{position:{y:0}}};
const p = {id:17, rig:supporter(17)}, rig = p.rig;
let blows = 0;
const hit = ()=>blows++;
for (const yaw of [0,.67,Math.PI/2]) {
  rig.reset(-7*Math.sin(yaw),-7*Math.cos(yaw),yaw,ground);
  for (let i=0; i<700; i++) {
    const x=(i/50-7)*Math.sin(yaw), z=(i/50-7)*Math.cos(yaw);
    if (!moveSupporter(p,x,z,yaw,dt,ground,car,hit)) rig.update(dt,x,z,yaw,ground);
    assert(Math.abs(rig.x)>=1.2499 || Math.abs(rig.z)>=2.4999);
  }
  assert(!p.detour);
}
assert.equal(blows,0);
for (const avoid of [
  {...car,mode:'person',vz:4}, {...car,mode:'dog',vz:8},
  {...car,vz:20,entity:{position:{y:5}}}, {...car,vz:20,entity:{position:{y:0},dogRider:true}}
]) {
  rig.reset(0,0,0,ground);
  moveSupporter(p,0,0,0,dt,ground,avoid,hit);
  assert(!rig.ragdolling && !blows);
}
// A bike crosses the whole contact area between two samples.
const bike = {...car,mode:'cyclist',halfW:.35,halfL:.85,z:1.3,vz:52};
rig.reset(0,0,0,ground);
assert(moveSupporter(p,0,0,0,.05,ground,bike,hit));
assert(rig.ragdolling && blows===1);
for (let i=0; i<3000; i++) {
  if (!moveSupporter(p,0,0,0,dt,ground,null,hit)) break;
}
assert(!rig.ragdolling && !p.rise && !p.detour && blows===1);
console.log(starts.size,'starts, six sports, gate walks, crowd contact, recovery, seating and calendar checked');
