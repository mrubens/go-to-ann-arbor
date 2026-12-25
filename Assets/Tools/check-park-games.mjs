// Play real rallies with feet and arms solved by the pedestrian rigs,
// then let every playable dog run onto the same throws.
import './offline-scene.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Exercise changes to the street-life clock without the fixture's pinned December preview.
globalThis.location.search = '?tier=full';
const {setup} = await import('./dog-fixture.mjs');
const {ParkGames,GAME_PLAYERS} = await import('../../Web/js/park-games.js');
const {BALL_RADIUS,ballScale} = await import('../../Web/js/dog-fetch.js');
const {LIFE} = await import('../../Web/js/street-life.js');
const {cityUniforms} = await import('../../Web/js/tsl-materials.js');
const {tennisCourts,tennisSurface} = await import('../../Web/js/tennis-courts.js');
const {breeds,dressAs} = await import('../../Web/js/dog-walking.js');
globalThis.__menorahWatch?.unref();
const {dog,cm,p} = setup();
const data = name => JSON.parse(readFileSync(new URL('../../Web/data/'+name+'.json',import.meta.url)));
const f = dog.fetch;
const courts = tennisCourts(data('street-furniture').courts);
const surface = tennisSurface(courts);
const {groundHeight} = await import('../../Web/js/terrain.js');
for (const c of courts) {
  const x = c.x+c.fx*c.half*.94, z = c.z+c.fz*c.half*.94;
  assert.equal(surface(x,z,groundHeight(x,z)),c.floor(x,z));
}
assert.equal(surface(0,0,0),-Infinity);
assert.equal(tennisSurface([])(0,0,0),-Infinity);
const {diamonds} = data('ball-diamonds');
const games = dog.games = new ParkGames(cm.scene,dog,courts,diamonds);
const [tennis,baseball,lawn] = games.matches;
// One readable silhouette from serve to steal to fetch, even on long throws.
assert.equal(f.ball.geometry.parameters.radius,BALL_RADIUS);
assert.equal(ballScale(5),1);
assert(BALL_RADIUS*2<=.09 && ballScale(15)>1 && ballScale(100)*BALL_RADIUS*2<.14);
const diag = lawn.sites.find(a=>a.x===838&&a.z===276);
const broadway = lawn.sites.find(a=>a.x===637&&a.z===-892);
assert(broadway.disc && !diag.disc);
const west = baseball.sites.find(a=>Math.abs(a.x+536)<25&&Math.abs(a.z+476)<25);
const westCourt = tennis.sites.find(a=>a.x===-550.3);
const crowd = {add(r,d) {assert(Number.isFinite(d)&&r.pose.every(Number.isFinite));}};
Object.assign(LIFE,{hour:13,month:7,rain:false,snow:false});
cityUniforms.uInteriorGlow.value = cityUniforms.uSnow.value = 0;

function watch(site,n=1) {
  for (let i=0;i<n;i++) games.update(1/30,site.x,site.z,crowd);
}
function empty() {
  assert.equal(games.peopleCount,0);
  assert(!games.scent && games.kit.props.every(m=>!m.visible));
}

// Daylight, season and weather switch games in a running session, even
// when observing as a human. No stale props or duplicate crowd members.
watch(westCourt,45);
assert(tennis.flying && tennis.ball.visible && tennis.shadow.visible);
assert.equal(f.scent,null);
assert(tennis.players.every(q=>q.gear.visible && q.gear.position.distanceTo(q.right)<.001));
LIFE.hour = 21;
watch(westCourt);
empty();
LIFE.hour = 13;
LIFE.month = 2;
watch(west);
empty();
watch(diag);
assert.equal(lawn.sport,'catch');
LIFE.rain = true;
watch(diag);
empty();
LIFE.rain = false;
cityUniforms.uInteriorGlow.value = 1.25;
watch(diag);
empty();
cityUniforms.uInteriorGlow.value = .74;
cityUniforms.uSnow.value = 1;
watch(diag,19);
assert.equal(lawn.sport,'snow');
assert(!lawn.ball.children[0].visible);
assert(lawn.players[0].right.y-lawn.field.floor(diag.x,diag.z)<.19,'scoop starts at the snow');
watch(diag,74);
assert(games.kit.flakes.visible && !lawn.ball.visible,'snow breaks on impact');
cityUniforms.uSnow.value = cityUniforms.uInteriorGlow.value = 0;
LIFE.month = 7;
watch(diag,30);
assert.equal(lawn.sport,'catch');
assert(!games.kit.flakes.visible);

// All lawn strips work in both seasons. Sites can be close, so leave
// one game before independently approaching the next.
for (const field of lawn.sites) {
  for (const snow of [0,1]) {
    cityUniforms.uSnow.value = snow;
    lawn.stop(); games.next = 0;
    watch(field,61);
    assert.equal(lawn.field,field);
    assert(lawn.flying && lawn.ball.visible && lawn.shadow.visible);
    assert.equal(lawn.snow,!!snow && !field.disc);
    assert.equal(lawn.sport,field.disc ? 'disc' : snow ? 'snow' : 'catch');
  }
}
cityUniforms.uSnow.value = 0;

// Low opening backhand, then higher returns. Snow does not replace a
// disc in mid-flight. Measure release and catches against the solved hands.
watch(broadway);
let passes = 0, low = 0, high = 0;
for (let i=0; i<360; i++) {
  if (i===55) cityUniforms.uSnow.value = 1;
  const flying = lawn.flying;
  watch(broadway);
  const {pos,ball,players,sender} = lawn;
  assert.equal(lawn.sport,'disc');
  assert(ball.visible && !lawn.split && ball.scale.x===1 && ball.matrixWorld.elements.every(Number.isFinite));
  if (lawn.flying!==flying) {
    assert(pos.distanceTo(players[sender].contact)<.001);
    if (flying) passes++;
  }
  if (lawn.flying && Math.abs(lawn.time/lawn.duration-.5)<.02) {
    const h = pos.y-broadway.floor(pos.x,pos.z);
    if (lawn.low) { assert(h<1.1); low++; }
    else { assert(h>1.22 && h<1.8); high++; }
  }
}
assert(passes>=4 && low && high);
LIFE.rain = true;
watch(broadway);
empty();
LIFE.rain = false;
cityUniforms.uSnow.value = 0;

// The closest pitch here has a building on the baseline. Use another
// court in the same bank instead of putting anyone inside a wall.
const endX = westCourt.x+westCourt.fx*10, endZ = westCourt.z+westCourt.fz*10;
cm.nearColliders = ()=>[{minX:endX-1,maxX:endX+1,minZ:endZ-1,maxZ:endZ+1,minY:-1,maxY:4}];
tennis.stop(); games.next = 0;
watch(westCourt);
assert(tennis.field && tennis.field!==westCourt);
cm.nearColliders = ()=>[];

// Two crossings of every net. Use the actual dimensions, including the
// smaller courts, and verify the contact at both ends at a lower frame rate.
const noDraw = { add() {} };
const contact = [];
games.onHit = (sport, point) => { contact.push({sport, point:point.clone()}); return true; };
for (const c of courts) {
  tennis.stop(); games.next = 0;
  let previous=0, crossings=0;
  for (let j=0; j<108; j++) {
    games.update(.04,c.x,c.z,noDraw);
    assert.equal(tennis.field,c);
    const b = tennis.pos, a = c.along(b.x,b.z);
    if (tennis.flying && previous*a<0) {
      assert(b.y-c.floor(b.x,b.z) > 1.07+BALL_RADIUS);
      crossings++;
    }
    if (tennis.flying && !tennis.time) {
      const hit = contact.findLast(h=>h.sport==='tennis');
      assert.equal(hit.point.distanceTo(b), 0);
      assert.equal(b.distanceTo(tennis.players[tennis.sender].contact),0);
      assert(c.contains(tennis.bounce.x,tennis.bounce.z));
    }
    assert(c.contains(b.x,b.z,.1));
    assert(games.peopleCount<=GAME_PLAYERS);
    previous=a;
  }
  assert.equal(crossings,2);
}

for (const c of baseball.sites) {
  baseball.stop(); games.next = 0;
  let pitches=0, hits=0, fielded=0;
  for (let i=0;i<150;i++) {
    games.update(.04,c.x,c.z,noDraw);
    assert.equal(baseball.field,c);
    if (baseball.flying && baseball.sender===2) {
      const [pitcher,,fielder] = baseball.players;
      assert((fielder.x-pitcher.x)*pitcher.sin+(fielder.z-pitcher.z)*pitcher.cos > 0,
        'pitcher turns to take the return from the fielder');
    }
    if (!baseball.flying || baseball.time) continue;
    const who = baseball.sender, q = baseball.players[who];
    assert.equal(baseball.pos.distanceTo(who===1 ? q.contact : q.right),0);
    if (who===0) pitches++;
    if (who===1) {
      const hit = contact.findLast(h=>h.sport==='baseball');
      assert.equal(hit.point.distanceTo(baseball.pos), 0);
      assert(baseball.split && c.contains(baseball.bounce.x,baseball.bounce.z));
      hits++;
    }
    if (who===2) fielded++;
  }
  assert(pitches && hits && fielded);
}
games.onHit = null;
dog.active = true;
cm.setMode('dog');
cm.getGroundHeight = () => .18;
function dogAt(x,z,heading=0) {
  dog.position.set(x,.18,z); dog.heading = heading; dog.teleported();
}
function tick(dt=1/60) {
  dog.update(dt);
  p.rig.update(dt,p.position.x,p.position.z,p.heading,dog.ground,null,0,true);
  dog.afterPose(dt);
  games.update(dt,dog.position.x,dog.position.z,crowd);
}
function advance(time,hz=60) {
  for(let i=0;i<Math.round(time*hz);i++) tick(1/hz);
}

// Long Shore Drive. A thief can keep running, but a player who
// actually gets a hand to a stopped dog can reclaim the same ball.
const longShore = lawn.sites.find(a=>a.x===701 && a.z===-1680);
function stealOnLawn(hz) {
  LIFE.month = 7; LIFE.hour = 14; cityUniforms.uSnow.value = 0;
  dogAt(longShore.x,longShore.z);
  lawn.stop(); games.next = 0;
  for (let i=0; i<300 && !f.carrying; i++) {
    tick(1/30);
    if (lawn.flying && lawn.split && !f.busy) dogAt(lawn.bounce.x,lawn.bounce.z);
  }
  assert(f.carrying && lawn.field===longShore);
  cm.keys.forward = 1;
  advance(1,hz);
  cm.keys.forward = 0;
  assert(f.carrying && !lawn.ball.visible);
  for (const a of lawn.players) {
    assert(Math.hypot(a.x-a.base.x,a.z-a.base.z)>(a===lawn.runner ? 2.5 : 1));
    assert(longShore.contains(a.x,a.z));
  }
}
for (const hz of [20,30,60]) {
  const canReach = dog.owner.canReach;
  dog.owner.canReach = ()=>false;
  stealOnLawn(hz);
  for (let i=0; i<2*hz && !lawn.reclaimed; i++) tick(1/hz);
  dog.owner.canReach = canReach;
  assert(lawn.reclaimed && !f.field && !f.busy && !f.ball.visible && lawn.ball.visible);
  assert(lawn.runner.left.distanceTo(lawn.from)<.32);
  advance(3,hz);
  assert(!lawn.reaction && lawn.flying && lawn.ball.visible);
}
// Give the handler the chance to rethrow, but if they do nothing the
// players come to collect it and get the rally started again.
stealOnLawn(30);
advance(4,30);
assert(f.field===longShore && !f.busy && !lawn.ball.visible);
advance(5,30);
assert(!f.field && !lawn.reaction && lawn.ball.visible);

const sports = [[westCourt,tennis,0],[west,baseball,0],[diag,lawn,0],[diag,lawn,1]];
for (let k=0; k<breeds.length; k++) {
  dressAs(dog.rig,k);
  dog.breedChanged();
  const hz = [20,30,60,24][k%4], dt = 1/hz;
  for (const [site,m,snow] of sports) {
    cityUniforms.uSnow.value = snow;
    dogAt(site.x+5,site.z+6);
    const returns = f.returns;
    for (let j=0; j<10*hz; j++) {
      tick(dt);
      if (m.flying && (m.split || m.snow)) break;
    }
    assert(m.flying && f.scent===m.pos);
    const at = m.split ? m.bounce : m.to;
    dogAt(at.x,at.z);
    for (let j=0; j<3*hz && !f.carrying; j++) tick(dt);
    assert(f.carrying && m.reaction && !m.ball.visible && !m.shadow.visible && !m.pos.active,m.sport);
    assert(f.ball.visible && f.ball.material===m.ball.material && !f.shadow.visible);
    assert(!f.scent && f.field===site);
    advance(.15,hz);
    assert.equal(m.ball.geometry,f.ball.geometry);
    assert.equal(f.ball.scale.x,1);
    assert(f.ball.position.distanceTo(f.mouth)<.001);
    cm.viewInside = true;
    tick(dt);
    assert(f.ball.scale.x>.3 && f.ball.scale.x<.65 && f.ball.position.distanceTo(f.mouth)<.001);
    cm.viewInside = false;
    tick(dt);
    assert.equal(f.ball.scale.x,1);
    advance(4.8,hz);
    if (snow) {
      assert(!f.busy && !f.field && !f.snow && f.returns===returns);
      assert.equal(f.ball.material,f.felt);
      assert.equal(dog.action,'Slip leash');
      assert(!m.reaction,'the pair packs more snow');
    } else {
      assert.equal(f.returns,returns+1);
      assert.equal(dog.action,'Fetch');
      dog.actionKey();
      assert(f.throwing && !dog.owner.grip());
      advance(1,hz);
      assert(f.inPlay && f.ball.visible && !m.ball.visible);
      assert.equal(f.ball.material,m.ball.material);
    }
  }
}

// Every dog can get the low pass. Return the very same disc, throw
// it again, check for a flat landing, then run over it and leave the park.
for (let k=0; k<breeds.length; k++) {
  dressAs(dog.rig,k);
  dog.breedChanged();
  const hz = [20,30,60,24][k%4];
  cityUniforms.uSnow.value = k%2;
  dogAt(broadway.x,broadway.z,.73);
  lawn.stop(); games.next = 0;
  const returns = f.returns;
  for (let i=0; i<3*hz && !f.carrying; i++) tick(1/hz);
  assert(f.carrying && f.disc && !f.snow && lawn.reaction,'missed the opening throw '+k);
  const disc = f.disc;
  assert(!lawn.ball.visible && disc.visible && !f.ball.visible && disc.geometry===lawn.ball.geometry);
  advance(.15,hz);
  assert(disc.position.distanceTo(f.mouth)<.001 && disc.matrixWorld.elements.every(Number.isFinite));
  advance(4,hz);
  assert.equal(f.returns,returns+1);
  assert.equal(dog.action,'Throw Frisbee');
  if (k===0) {
    LIFE.rain = true;
    tick();
    assert(!lawn.field && disc.visible);
    LIFE.rain = false;
    tick();
    assert(lawn.field===broadway && !lawn.ball.visible && !lawn.pos.active);
  }
  assert(disc.visible && !lawn.ball.visible && disc.position.distanceTo(dog.owner.position)<1.45);
  dog.actionKey();
  advance(.32,hz);
  assert(f.throwing && dog.owner.pose.disc && disc.visible);
  advance(.55,hz);
  assert(f.airborne && f.scent===disc.position && !lawn.ball.visible);
  advance(3,hz);
  assert(f.inPlay && !f.airborne && disc.visible && !dog.owner.pose.disc);
  assert(Math.abs(disc.position.y-f.floor(disc.position.x,disc.position.z)-.016)<.001);
  assert.equal(dog.action,'Throw again');
  dog.position.copy(disc.position);
  advance(.35,hz);
  assert(f.carrying);
  dogAt(diag.x,diag.z);
  assert(!f.disc && !disc.visible && !f.busy && !f.ball.visible);
}

// Cross the path of the second pass in the air, using the real jump.
dressAs(dog.rig,5);
dog.breedChanged();
dogAt(broadway.x+5,broadway.z+2);
lawn.stop(); games.next = 0;
for (let i=0; i<160 && lawn.serve<2; i++) tick(1/30);
assert(lawn.flying && !lawn.low);
dogAt(broadway.x,broadway.z,.73);
const beforeJump = f.catches;
for (let i=0; i<35 && !f.carrying; i++) {
  cm.keys.up = lawn.time>.38 && lawn.time<.63 ? 1 : 0;
  tick(1/30);
}
cm.keys.up = 0;
assert(f.carrying && dog.airborne && f.catches===beforeJump+1);
assert(f.disc && !lawn.ball.visible);
dogAt(diag.x,diag.z);

// Sports players have the same foot-level collisions as walkers. The
// dog cannot take a ball while the player is still holding it.
cityUniforms.uSnow.value = 0;
dogAt(diag.x,diag.z);
tick();
const player = lawn.players[0];
dogAt(player.x,player.z);
dog.people.collect();
dog.people.contact(0,1);
assert(dog.people.blocked && Math.hypot(player.x-dog.position.x,player.z-dog.position.z)>.2);
advance(.2);
assert(!f.busy && !lawn.flying);

// A moving ball can cross the mouth completely between rendered frames.
// Never take it from another hand, through a barrier or during a ride.
cityUniforms.uSnow.value = 0;
dogAt(diag.x,diag.z);
tick();
const from = f.jaw().clone(), to = from.clone();
from.x -= 1; to.x += 1;
cm.nearColliders = ()=>[{minX:diag.x-2,maxX:diag.x+2,minZ:diag.z+.12,maxZ:diag.z+.16,minY:-2,maxY:3}];
assert(!f.intercept(from,to,diag,lawn.ball,false));
cm.nearColliders = ()=>[];
assert(f.intercept(from,to,diag,lawn.ball,false));
assert(!f.intercept(from,to,diag,lawn.ball,false));
dog.startRide();
assert(!f.busy && !f.ball.visible && !f.intercept(from,to,diag,lawn.ball,false));
assert.equal(f.ball.material,f.felt);
games.dispose();
assert(games.kit.props.every(m=>!m.parent));
console.log('Ball games passed at',courts.length,'courts,',baseball.sites.length,'diamonds and',lawn.sites.length,'lawn sites, with',breeds.length,'dogs.');
