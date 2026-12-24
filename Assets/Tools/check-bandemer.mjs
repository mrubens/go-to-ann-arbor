// Exercise the real poses, terrain, power gauge and scorekeeping without a renderer.
import assert from 'node:assert/strict';
import { noop } from './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { setup } = await import('./dog-fixture.mjs');
const { loadTerrain, riverDepth } = await import('../../Web/js/terrain.js');
const { bandemerPark } = await import('../../Web/js/bandemer-park.js');
const { jumpBike, southBandemer } = await import('../../Web/js/bandemer-site.js');
const { PassportJumps } = await import('../../Web/js/passport-jumps.js');
const { bandemer, doyle, discTeeAt, feet, distance, onFairway } = await import('../../Web/js/disc-golf-courses.js');
const { holes:BANDEMER, tees:TEES } = bandemer;
const { GolfDisc, DISCS, SWING, powerAt, swingAt, chooseDisc } = await import('../../Web/js/disc-golf-flight.js');
const { DiscGolf } = await import('../../Web/js/disc-golf.js');
const { grade } = await import('../../Web/js/park-model.js');
const { TELEPORT_LOCATIONS } = await import('../../Web/js/city-config.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();

const site = new THREE.Group(), walls = [];
const course=bandemerPark(site,walls);
const boathouses=walls.filter(c=>c.replaces);
assert.deepEqual(boathouses.map(c=>c.replaces.cz).sort((a,b)=>a-b),[-1900.5,-1827.25]);
for (const c of boathouses) {
  const b=c.replaces;
  assert(Math.hypot(b.cx-c.obb.cx,b.cz-c.obb.cz)<.1);
  assert.equal(c.underCanopy,false);
  assert(Math.abs(c.maxY-grade(b.cx,b.cz)-b.height)<.01);
}
const start = TELEPORT_LOCATIONS.bandemer;
assert.deepEqual(discTeeAt(start.x,start.z),{course:'bandemer',hole:0,tee:0});
assert.equal(discTeeAt(0,0),null);
assert.equal(BANDEMER.length,9);
assert.deepEqual(TEES.map((_,i) => feet(BANDEMER.reduce((sum,h) => sum+distance(h.tees[i],h.pin),0))),[1760,2220,2530]);
for (const [hole,h] of BANDEMER.entries()) {
  assert.equal(h.tees.length,3);
  for (const [tee,t] of h.tees.entries()) {
    assert.deepEqual(discTeeAt(...t),{course:'bandemer',hole,tee});
    assert(!walls.some(c=>c.minX<t[0] && c.maxX>t[0] && c.minZ<t[1] && c.maxZ>t[1]));
    if (tee) assert(distance(t,h.pin) > distance(h.tees[tee-1],h.pin));
    for (let s=0;s<=20;s++) {
      const at = t.map((v,j)=>v+(h.pin[j]-v)*s/20);
      assert(onFairway(...at));
      assert(riverDepth(...at)<.08);
    }
  }
  assert(site.getObjectByName('Bandemer Park disc golf '+h.number));
}
for (const m of site.children) {
  assert(Array.from(m.geometry.attributes.position.array).every(Number.isFinite));
  assert(m.userData.cullDistance);
}

const { buildDiscCourse } = await import('../../Web/js/disc-golf-model.js');
const doyleWalls = [];
buildDiscCourse(site,doyleWalls,doyle);
const atDoyle = TELEPORT_LOCATIONS.doyle;
assert.deepEqual(discTeeAt(atDoyle.x,atDoyle.z),{course:'doyle',hole:0,tee:0});
assert.equal(doyle.holes.length,18);
assert.equal(doyle.holes.flatMap(h=>h.pads).length,29);
assert(site.getObjectByName('Mary Beth Doyle Park practice basket'));
for (const [hole,h] of doyle.holes.entries()) {
  assert(site.getObjectByName('Mary Beth Doyle Park disc golf '+h.number));
  assert.equal(h.pads.length,h.shared ? 1 : 2);
  if (!h.shared) assert(distance(h.tees[1],h.pin)>distance(h.tees[0],h.pin));
  for (const [tee,t] of h.tees.entries()) {
    assert.deepEqual(discTeeAt(...t),{course:'doyle',hole,tee:h.shared ? 0 : tee});
    assert(!doyleWalls.some(c=>c.minX<t[0] && c.maxX>t[0] && c.minZ<t[1] && c.maxZ>t[1]));
    for (let i=0;i<=20;i++) {
      const at = t.map((v,j)=>v+(h.pin[j]-v)*i/20);
      assert(doyle.contains(...at));
      assert(riverDepth(...at)<.08);
    }
  }
}

// Take the orange BMX straight down the long line from rest. The
// landing between each pair of jumps matters as much as the launches.
for(const p of southBandemer) {
  assert(!walls.some(c=>c.minX<p.x && c.maxX>p.x && c.minZ<p.z && c.maxZ>p.z));
  assert(riverDepth(p.x,p.z)<.08);
}
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
assert.equal(course.top(317,-1931,0),-Infinity);
for (const hz of [24,30,60,120]) {
  const ride=Object.assign(Object.create(ThirdPersonControllerManager.prototype),{
    entities:{},scene:new THREE.Group(),activeMode:'car',keys:{},carLook:{...jumpBike},
    nearColliders:()=>[],resolveHorizontalCollision:noop,carRoof:()=>-Infinity,onTrailerRamp:()=>false,
    feelShove:noop,feelRoad:noop,isPointOnSidewalk:()=>false,playTop:course.top
  });
  const b=ride.entities.car=ride.createBikeEntity(ride.carLook,new THREE.Group());
  const {x,z,yaw}=jumpBike;
  ride.stopCar(b);
  b.position.set(x,grade(x,z),z);
  b.heading=yaw;
  b.speed=b.skid=0;
  b.airborne=false;
  ride.keys.forward=1;
  const flights=[];
  const marks=new Set();
  const jumps=new PassportJumps({marks,stamp:id=>marks.add(id)},{activity:noop});
  for(let i=0;i<hz*13 && b.position.x<412;i++){
    const air=b.airborne;
    ride.updateCar(1/hz);
    jumps.update(1/hz,ride);
    if(b.airborne&&!air) flights.push({start:b.position.x,height:0});
    if(b.airborne) {
      const f=flights.at(-1), p=b.position;
      f.height=Math.max(f.height,p.y-ride.getGroundHeight(p.x,p.z,'car'));
    }
  }
  assert(!b.airborne && b.position.x>=412);
  assert.equal(flights.length,3);
  assert.ok(marks.has('jump.bmx'),'BMX landing at '+hz+' Hz');
  for(const [j,f] of flights.entries()) {
    assert(Math.abs(f.start-[361,378,396][j])<1);
    assert(f.height>.3 && f.height<2.5);
  }
}

function throwAt(d,range,trees=[],dt=.05,disc=0,wind=null) {
  const b = new GolfDisc({x:0,y:1.05,z:.55},{x:0,z:0},0,DISCS[disc],range,{x:0,y:0,z:d},wind,()=>0);
  for (let i=0;i<12/dt && !b.done;i++) b.advance(dt,trees);
  assert(b.done);
  return b;
}
assert.equal(powerAt(0),0);
assert.equal(powerAt(1.28),1);
assert.equal(powerAt(2.56),0);
for (const [i,{period}] of SWING.entries()) {
  assert.equal(swingAt(0,i),-1);
  assert(Math.abs(swingAt(period/4,i))<1e-9 && Math.abs(swingAt(period/2,i)-1)<1e-9);
}
const trunk = {x:0,z:6,trunk:.15,height:9};
for (const dt of [1/120,1/60,1/30,.05]) {
  for (const m of [1.55,2.6,4,8,13,17]) assert.equal(throwAt(m,m,[],dt).state,'caught');
  assert.notEqual(throwAt(14,6,[],dt).state,'caught');
  const hit = throwAt(14,14,[trunk],dt);
  assert(hit.hitTree && hit.z < trunk.z && hit.state !== 'caught');
  assert.equal(throwAt(14,14,[{...trunk,down:true}],dt).state,'caught');
  assert(throwAt(25,15,[],dt,1).skips);
}
assert(throwAt(28,22,[],.05,1,{x:6,z:0}).x > throwAt(28,22,[],.05,1,{x:-6,z:0}).x);
assert(Array.from({length:12},(_,i)=>throwAt(12,9+i*.25)).some(d=>d.hitCage && d.state!=='caught'));

const element = () => ({ classList:{add:noop,remove:noop,toggle:noop},style:{},querySelector:element,setAttribute:noop });
document.getElementById = element;
const { cm,p } = setup(), cameraSystem = {};
const { makeAccessories } = await import('../../Web/js/avatar-accessories.js');
p.avatar = makeAccessories(cm.scene,'person','test');
p.earbuds = new THREE.Group();
cm.getGroundHeight = cm.personFloor = grade;
cm.teleportActiveTo = (x,z) => p.position.set(x,grade(x,z),z);
cm.golfWind = {x:1.72,z:1.02};
const { sound } = await import('../../Web/lamp-game.js');
const cues = [], baskets = [];
sound.samples = (_, rate, name) => name;
sound.play = name => cues.push(name);
let audible = false;
const game = new DiscGolf({scene:cm.scene,cm,cameraSystem,soundOn:()=>audible,onChange:noop,
  catchSound: disc => { baskets.push([disc.state, disc.x, disc.z]); return true; }});
const k = cm.keys;
function step(dt=1/30) {
  game.update(dt);
  if (!game.active) return;
  cm.poseCharacters(dt);
  game.syncHand();
  if (game.on) {
    const a = new THREE.Vector3(), b = a.clone();
    cameraSystem.override(dt,a,b);
    assert([...a.toArray(),...b.toArray(),...game.view.mesh.position.toArray()].every(Number.isFinite));
    if (game.on.phase==='aim') assert(p.rig.handAt(1,a).distanceTo(game.view.mesh.position)<.1);
  }
}
// The needle starts at an edge and crosses the middle a quarter swing
// later. Press on the input frame nearest that crossing.
function center() {
  const o = game.on;
  assert.equal(o.phase,'line');
  const n = Math.max(1,Math.round(SWING[o.disc].period/4*30));
  for (let j=1;j<n;j++) step();
  k.up=1; step(); k.up=0;
  assert(o.phase!=='line' && Math.abs(o.off)<.12,'needle stopped at '+o.off);
}
game.start({hole:0,tee:0});
k.forward=1; step(); step();
assert.equal(game.on.tee,1);
k.forward=0; step();
k.up=1; step(); cm.keysSuspended=true; step(); k.up=0; cm.keysSuspended=false; step();
assert.equal(game.on.strokes,0);
const saved = game.snapshot();
game.quit();
game.resume(saved);
assert.deepEqual(game.snapshot(),saved);
assert.equal(game.hints,'discTee');
// The disc suits the distance until the player changes it. Aiming at a
// slant on a stick leaves it alone, and a new lie picks again.
{
  const o=game.on, auto=o.disc, tee=o.tee;
  assert.equal(auto,chooseDisc(o.distance));
  k.left=.7; k.backward=.7; step(); step();
  assert.equal(o.disc,auto);
  k.left=0; k.backward=0; step();
  k.backward=1; step(); step(); k.backward=0; step();
  assert.equal(o.disc,(auto+DISCS.length-1)%DISCS.length);
  assert.equal(o.tee,tee);
  game.address([o.lie.x,o.lie.z]);
  assert.equal(o.disc,auto);
}
// A closure during flight can't add a stroke. Going out of bounds
// counts both the throw and the penalty, then returns to the old lie.
k.up=1; step(); k.up=0; step();
assert.equal(game.hints,'discLine');
assert.deepEqual(game.snapshot(),saved);
// Opening the map mid-swing gives the throw back without a stroke.
cm.keysSuspended=true; step(); cm.keysSuspended=false; step();
assert(game.on.phase==='aim' && game.on.strokes===saved.strokes);
k.up=1; step(); k.up=0; step();
center();
assert.equal(game.hints,'discFlight');
assert.deepEqual(game.snapshot(),saved);
for (let i=0;i<9;i++) step();
assert.equal(game.on.phase,'fly');
assert.deepEqual(game.snapshot(),saved);
game.on.flight.done=true;
game.on.flight.x=650;
step();
assert.equal(game.on.next,null);
const penalty = {...saved,strokes:2};
assert.deepEqual(game.snapshot(),penalty);
for (let i=0;i<60;i++) step();
assert.deepEqual(game.snapshot(),penalty);
cm.activeMode='car'; step();
assert(!game.active && !cameraSystem.override && !p.golf);
cm.activeMode='person';
game.resume({...saved,lie:[NaN,-2300]});
assert(!game.active);
game.resume({...saved,lie:[500,-2160]});
assert(!game.active);
const scored = [];
game.onHole = (course,hole,strokes)=>scored.push([course.id,hole,strokes]);
const [px,pz]=BANDEMER[0].pin;
assert.deepEqual(cues, []);
audible = true;
game.resume({...saved,strokes:2,lie:[px,pz+2.1]});
assert.equal(game.hints,'discPutt');
// Both events between frames, as on a fast phone tap.
cm._touchKeys={}; cm._keyboardKeys={}; cm._gamepadKeys={};
cm.setTouchInput('up',true);
cm.setTouchInput('up',false);
step();
assert.equal(game.on.strokes,3);
for(let i=0;i<40;i++) step();
assert.equal(game.on.phase,'score');
assert.deepEqual(game.snapshot(),{...saved,hole:1,lie:BANDEMER[1].tees[saved.tee],card:[3]});
assert.deepEqual(scored,[['bandemer',0,3]]);
assert.equal(baskets.length, 1);
assert.equal(baskets[0][0], 'caught');
assert.ok(Math.hypot(baskets[0][1]-px, baskets[0][2]-pz) < .3);
assert.deepEqual(cues, ['disc-golf-throw']);
game.quit();
// A legacy save is a Bandemer round. Reject cross-park coordinates.
const {course:oldCourse,...legacy} = saved;
game.resume(legacy);
assert.equal(game.on.course,bandemer);
game.quit();
game.resume({...saved,course:'doyle'});
assert(!game.active);
game.resume({...saved,course:'missing'});
assert(!game.active);
assert.notEqual(doyle.record,bandemer.record);
game.start(discTeeAt(...doyle.practice.pin));
assert.equal(game.snapshot(),null);
for (const tee of [1,2,0]) {
  k.forward=1;step();k.forward=0;step();
  assert.equal(game.on.tee,tee);
  assert.equal(game.on.distance,Math.abs(doyle.practice.pin[0]-doyle.practice.tees[tee][0]));
}
const putts = game.on.practice;
for (const n of [12,1]) {
  k.up=1;
  for (let i=0;i<n;i++) step();
  k.up=0;step();
  center();
  for (let i=0;i<130 && game.on.phase!=='aim';i++) step();
  assert.equal(game.on.phase,'aim');
  assert.equal(game.on.card.length,0);
  assert.equal(game.snapshot(),null);
  assert.equal(game.on.strokes,0);
}
assert.equal(putts.made,1);
assert.equal(putts.attempts,2);
assert.equal(baskets.length, 2, 'only the made practice putt rattles the chains');
assert.ok(!cues.includes('disc-golf-chains'), 'avoid playing two chain effects');
audible = false;
assert.equal(scored.length,1,'Practice putts cannot earn a Passport stamp');
game.quit();
game.start(discTeeAt(...doyle.board));
k.forward=1;step();k.forward=0;step();
assert.equal(game.on.tee,1);
const white = game.snapshot();
assert.equal(white.course,'doyle');
game.quit();
game.resume({...white,tee:2});
assert(!game.active);
game.resume(white);
assert.deepEqual(game.snapshot(),white);
game.quit();
// A combined pad is only one concrete slab, but the tee selection
// on hole one must still carry over to the split on four.
for (const course of [bandemer,doyle]) for (const [tee,color] of course.tees.entries()) {
  const count = course.holes.length;
  const first = course === doyle ? (tee ? 13 : 0) : 2*tee;
  game.start({course:course.id,hole:first,tee});
  const seen=[];
  while (game.active) {
    const o = game.on;
    assert(o.phase==='aim' && o.strokes<7,'stuck at hole '+(o.hole+1)+' on '+course.name+' '+color.name);
    assert.deepEqual([p.prevX,p.prevZ],[o.lie.x,o.lie.z]);
    if (!o.strokes) {
      seen.push(o.hole);
      assert.deepEqual([o.lie.x,o.lie.z],course.holes[o.hole].tees[tee]);
      assert(game.view.words.textContent.startsWith('Hole '+(o.hole+1)+'/'+count));
    }
    step();
    // Aiming at the chains alone leaves a little work to do after
    // longer drives. Let the meter round to the nearest input frame.
    const n = Math.max(1,Math.round(1.28*30*o.distance/DISCS[o.disc].range));
    k.up=1;
    for (let j=0;j<n;j++) step();
    k.up=0;
    step();
    if (o.distance > 2.6) center();
    for (let j=0;j<540 && game.active && o.phase!=='aim';j++) step();
    if (o.card.length===count) {
      assert.equal(o.score,o.card.reduce((s,k)=>s+k-3,0));
      const scoreOrder = [...game.view.card.innerHTML.matchAll(/<small>(\d+)<\/small>(\d+)/g)];
      assert.deepEqual(scoreOrder.map(m=>+m[2]),course.holes.map((_,i)=>o.card[(i+count-first)%count]));
    }
  }
  assert.deepEqual(seen,course.holes.map((_,i)=>(i+first)%count));
  assert.equal(game.snapshot(),null);
  assert(!game.view.mesh.visible && !p.golf && !cameraSystem.override);
}
// The needle never throws by itself. Stopped at the edge, it pulls the
// disc off the line.
game.start({course:doyle.id,hole:0,tee:0});
k.up=1; for (let j=0;j<10;j++) step(); k.up=0; step();
for (let j=0;j<900;j++) step();
assert(game.on.phase==='line' && !game.on.strokes);
for (let j=0;j<60 && Math.abs(game.on.off)<.97;j++) step();
k.up=1; step(); k.up=0;
assert(game.on.phase==='throw' && game.on.strokes===1 && Math.abs(game.on.off)>.7);
for (let j=0;j<10 && !game.on.flight;j++) step();
assert(Math.abs(game.on.flight.yaw-game.on.aim)>.05);
game.quit();
// Ring the player with one trunk or spruce at a time. The camera must
// see past it to the player, both aiming and with the disc in the air.
{
  const { covers } = await import('../../Web/js/disc-golf-camera.js');
  const query = cm.nearColliders, a = new THREE.Vector3(), b = new THREE.Vector3();
  let moved = 0;
  for (const evergreen of [false,true]) for (const r of evergreen ? [4.5] : [1.6,2.4,3.2]) for (let i=0;i<24;i++) {
    game.start({hole:3,tee:0});
    const o=game.on, an=i*Math.PI/12;
    const tree={kind:'tree',x:o.lie.x+r*Math.sin(an),z:o.lie.z+r*Math.cos(an),g:o.lie.y,trunk:.32,height:14,evergreen};
    cm.nearColliders=()=>[{knock:tree}];
    const chest={x:o.lie.x,y:o.lie.y+1.1,z:o.lie.z};
    cameraSystem.override(1/30,a,b);
    if (game.view.clear.index) moved++;
    assert.equal(covers(tree,a,chest,.25),0,'aiming, '+(evergreen?'spruce':'trunk')+' '+r+' m off at '+i*15);
    o.flight={x:o.lie.x,y:o.lie.y+1.4,z:o.lie.z,vx:0,vz:0,time:1};
    cameraSystem.override(1/30,a,b);
    assert.equal(covers(tree,a,o.flight,.25),0,'flying, '+(evergreen?'spruce':'trunk')+' '+r+' m off at '+i*15);
    o.flight=null;
    game.quit();
  }
  assert(moved>5);
  cm.nearColliders=query;
}
assert.equal(baskets.length, 2, 'a muted round stays silent');
game.dispose();
console.log('Bandemer & Mary Beth Doyle: 5 layouts, 27 holes, tee changes, scoring, flight, legacy saves, BMX and rowing OK');
