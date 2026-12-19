// Run with node Assets/Tools/check-court-fetch.mjs. Use the mapped courts
// and the real feet, leash, hands and trajectory on a level test surface.
import './offline-scene.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { setup } = await import('./dog-fixture.mjs');
const { CourtBalls, tennisCourts } = await import('../../Web/js/tennis-courts.js');
const { breeds, dressAs } = await import('../../Web/js/dog-walking.js');
globalThis.__menorahWatch?.unref();

const rows = JSON.parse(readFileSync(new URL('../../Web/data/street-furniture.json',import.meta.url))).courts;
const courts = tennisCourts(rows);
assert(courts.length && courts.length === rows.filter((v,i)=>i%6===0 && v===0).length);
assert.equal(tennisCourts([1,0,0,0,28,15, 2,0,0,0,14,7]).length,0);
const {dog,cm,p} = setup();
const f = dog.fetch;
const strays = f.strays = new CourtBalls(cm.scene,courts,f);
assert(strays.balls.length > 0 && strays.balls.length < courts.length);
assert.equal(strays.batch[0].material,f.ball.material);
dog.active = true;
cm.setMode('dog');
cm.getGroundHeight = () => .25;
function tick(n=1) {
  for (let i=0; i<n; i++) {
    dog.update(.04);
    p.rig.update(.04,p.position.x,p.position.z,p.heading,dog.ground,null,0,true);
    dog.afterPose(.04);
  }
}
function arrive(b,heading,dist=4) {
  dog.position.set(b.x-Math.sin(heading)*dist,0,b.z-Math.cos(heading)*dist);
  dog.heading = heading;
  dog.teleported();
  tick(2);
}

// Approach from different headings and cycle through all the dogs, even
// the smallest breeds that can barely see over the grass.
for (let i=0; i<strays.balls.length; i++) {
  const b = strays.balls[i], c = b.court;
  assert(c.contains(b.x,b.z) && Math.abs(c.along(b.x,b.z))>2);
  dressAs(dog.rig,i%breeds.length);
  dog.breedChanged();
  arrive(b,i*.9);
  assert.equal(f.scent,b);
  assert.equal(dog.scents.strongest()?.at,b);
  assert.equal(dog.action,'Slip leash');
  assert(!f.busy && !f.ball.visible && strays.batch[0].visible);
  const returns = f.returns;
  cm.keys.forward = 1;
  for (let j=0; j<65 && !f.carrying; j++) tick();
  assert(f.carrying && !b.active && !dog.action && f.ball.visible && !f.shadow.visible);
  assert.equal(f.ball.position.distanceTo(f.mouth),0);
  cm.keys.forward = 0;
  tick(65);
  assert.equal(f.returns,returns+1,`handoff on court ${i}, ${dog.label}`);
  assert.equal(dog.action,'Fetch');
  assert(dog.owner.led && !f.ball.visible && !f.shadow.visible);

  dog.actionKey();
  assert(f.throwing && !dog.owner.led && !dog.owner.grip());
  tick(18);
  assert(f.airborne && dog.action === 'Throw again');
  tick(112);
  assert(f.inPlay && f.ball.visible && f.shadow.visible && f.bounces>0);
  assert(c.canThrow(dog.owner.position,f.pos.x,f.pos.z),'a reachable bounce on the same side of the net');
  assert(f.pos.distanceTo(dog.owner.position)>2);
  assert.equal(f.scent,f.ball.position);
  assert(!dog.control.heat);
}

// Retrieve the throw, play another round, then run out of the play area.
// The lead can only come back when the human has caught up.
dog.position.copy(f.pos);
tick(10);
assert(f.carrying);
dog.position.copy(dog.owner.position);
dog.position.z += 1.1;
tick(54);
assert.equal(dog.action,'Fetch');
dog.actionKey();
assert(f.throwing);
dog.position.x += 40;
tick(1);
assert(!f.busy && !f.field && dog.owner.loose && !dog.owner.grip());
assert(!f.ball.visible && !f.shadow.visible);

const b = strays.balls.at(-1);
arrive(b,0,1);
assert(!b.active && !f.busy,'no duplicate on an immediate return');
strays.update(91,dog.position,cm);
assert(!b.active,'no respawn in view');
strays.update(.2,{x:b.x+100,z:b.z,y:0},cm);
assert(b.active);
const fence = {minX:b.x-2,maxX:b.x+2,minZ:b.z-.52,maxZ:b.z-.46,minY:-2,maxY:2};
cm.nearColliders = ()=>[fence];
arrive(b,0,.95);
tick(14);
assert(b.active && !f.busy,'no pickup through a fence');
cm.nearColliders = ()=>[];
tick(12);
assert(f.carrying);
dog.startRide();
assert(!f.field && !f.busy && !f.ball.visible);
strays.dispose();
assert(strays.batch.every(m=>!m.parent));
console.log('Fetch passed at',strays.balls.length,'stray ball sites across',courts.length,'tennis courts.');
