// Run the south-lawn group through the normal match selection and batches.
import './offline-scene.mjs';
import assert from 'node:assert/strict';
globalThis.location.search='?tier=full';
const {setup,v}=await import('./dog-fixture.mjs');
const {ParkGames,GAME_PLAYERS}=await import('../../Web/js/park-games.js');
const {ballAtMouth}=await import('../../Web/js/dog-fetch.js');
const {cityUniforms}=await import('../../Web/js/tsl-materials.js');
const {LIFE}=await import('../../Web/js/street-life.js');
globalThis.__menorahWatch?.unref();
const {dog,cm,p}=setup();
const games=dog.games=new ParkGames(cm.scene,dog,[],[]);
const m=games.matches.find(m=>m.sport==='fetch');
const mouth=v();
let seen=0;
const people={add(r,d){assert(Number.isFinite(d) && r.pose.every(Number.isFinite));}};
const dogs={submit(d,lead,range){
  assert(!lead && Number.isFinite(range) && d.pose.every(Number.isFinite));
  assert(m.field.contains(d.x,d.z) && d.z>1380 && d.z<1430);
  seen++;
}};
function step(dt=1/30,x=-621,z=1411) {
  seen=0;
  games.update(dt,x,z,people,dogs);
  assert(games.peopleCount<=GAME_PLAYERS);
}
function empty() {
  assert(!m.field && !seen && !m.ball?.visible && !m.shadow?.visible && !m.pos.active);
}
Object.assign(LIFE,{hour:12,month:7,rain:false,snow:false});
cityUniforms.uInteriorGlow.value=cityUniforms.uSnow.value=0;
step(1/30,-622,1250);
empty();
assert(!m.pack);
for (const [weekday,hz,count] of [[0,30,4],[3,60,3],[6,20,4]]) {
  LIFE.weekday=weekday;
  const returns=new Set(), throwers=new Set();
  let laps=0, previous;
  for(let i=0;i<40*hz;i++) {
    step(1/hz);
    const {state,time,lead,dogs}=m.pack;
    assert.equal(seen,count);
    assert(m.ball.visible && m.shadow.visible===m.flying);
    assert.equal(m.pos.active,m.flying);
    if (state==='chase' && previous==='windup') {
      assert(m.pos.distanceTo(m.players[m.sender].right)<.001);
      throwers.add(m.sender);
    }
    if (state==='return' && time>.11) {
      assert(m.ball.position.distanceTo(ballAtMouth(dogs[lead],mouth))<.001);
      returns.add(lead);
    }
    if (state==='windup' && previous==='give') {
      assert(m.pos.distanceTo(m.players[m.sender].left)<.001);
      laps++;
    }
    previous=state;
  }
  assert(laps>=4 && returns.size===count && throwers.size===2);
  LIFE.hour=22;
  step(); empty();
  LIFE.hour=12;
}
LIFE.snow=true;
step(); assert(seen);
LIFE.rain=true;
step(); empty();
LIFE.snow=LIFE.rain=false;
cityUniforms.uInteriorGlow.value=1;
step(); empty();
cityUniforms.uInteriorGlow.value=0;

// Cut in front of the group at the bounce. A single visible ball
// changes hands and the group resumes once the visitor moves on.
dog.active=true;
cm.setMode('dog');
cm.getGroundHeight=()=>.18;
step();
dog.position.set(m.to.x,.18,m.to.z);
dog.teleported();
for (let i=0;i<115 && !dog.fetch.carrying;i++) {
  dog.update(1/30);
  p.rig.update(1/30,p.position.x,p.position.z,p.heading,dog.ground,null,0,true);
  dog.afterPose(1/30);
  step();
}
assert(dog.fetch.carrying && dog.fetch.field===m.field && dog.fetch.ball.visible);
assert(m.reaction && !m.ball.visible && !m.shadow.visible && !m.pos.active && seen);
const n=m.serve;
dog.fetch.clear();
dog.active=false;
for (let i=0;i<180 && n===m.serve;i++) step();
assert(m.serve>n && !m.reaction && m.ball.visible);
step(1/30,1801,1421); empty();
games.dispose();
assert(games.kit.props.every(o=>!o.parent));
console.log('Allmendinger fetch passed at 20/30/60 Hz, including steals, weather and exits.');
