// node Assets/Tools/check-dog-contact.mjs
// Step the real walking spring, controller, free stride and drawing pool.
import assert from 'node:assert/strict';
import { setup, v } from './dog-fixture.mjs';
const { createDogs, dressAs } = await import('../../Web/js/dog-walking.js');
const { normalizeDog } = await import('../../Web/js/dog-looks.js');
globalThis.__menorahWatch?.unref();

const { dog:g, cm } = setup();
const dogs = g.traffic.dogs = createDogs(4,true,5);
dogs.play = g;
g.setFamily(normalizeDog({base:'Dolly'}));
cm.setMode('dog');
const floor = () => 0;
const gap = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);

for (const hz of [15,30,60,120]) {
  const dt = 1/hz;
  const walk = (d,x,z,dir) =>
    dogs.step(d,dt,x-dir*.68*Math.max(.8,d.breed.scale),z-dir*.668,0,dir,floor,true,null,1,2);
  for (const who of ['walk','sprint','pair']) {
    const pair = who==='pair';
    const a = dressAs(dogs.take(.2),3), b = dressAs(dogs.take(.35),3);
    g.position.set(pair ? 12 : 0,0,-3);
    g.heading = 0;
    g.teleported();
    g.owner.change('loose',true);
    let min = Infinity, hop = 0, lateral = 0;
    for (let i=0; i<hz*4; i++) {
      cm.keys.forward = !pair && i>hz*.16;
      cm.keys.boost = who==='sprint';
      g.update(dt);
      g.afterPose(dt);
      dogs.begin();
      const x = b.x, z = b.z;
      walk(a,0,pair ? 2.4-i*1.25*dt : 0,-1);
      if (pair) walk(b,0,-2.4+i*1.25*dt,1);
      dogs.end();
      const other = pair ? b : g.position;
      min = Math.min(min,gap(a,other));
      lateral = Math.max(lateral,Math.abs(a.x-other.x));
      if (pair && i) hop = Math.max(hop,Math.hypot(b.x-x,b.z-z));
    }
    assert(min>.30 && lateral>.30, `${who} at ${hz} Hz overlapped: ${min}, ${lateral}`);
    assert(pair ? a.z<-1 && b.z>1 : g.position.z>1, 'pass, then keep walking');
    assert(hop<3*dt, 'no leash snap when two walkers meet');
    dogs.release(a);
    dogs.release(b);
  }
}

// Coincident spawns, a different floor, and a dog returning to the pool.
const d = dressAs(dogs.take(.5),3);
g.contacts.begin(null);
dogs.begin();
dogs.step(d,1/30,0,0,0,1,floor,true,null);
const p = v(d.x,0,d.z);
assert(g.contacts.resolve(g.rig,p,1,0) && gap(p,d)>.28);
p.set(d.x,1.2,d.z);
assert(!g.contacts.resolve(g.rig,p,0,1), 'no contact above a dog');
dogs.release(d);
p.y = 0;
assert(!g.contacts.resolve(g.rig,p,0,1), 'no invisible dog after release');

// A narrow gap may require stopping instead of side-stepping through a wall.
const walker = dressAs(dogs.take(.5),3);
g.contacts.begin(g.rig);
walker.y = g.rig.y;
const pass = () => g.contacts.passing(walker,g.rig.x,g.rig.z-1,0,1);
assert(pass()>.3);
cm.nearColliders = () => [{ minX:g.rig.x+.33, maxX:g.rig.x+3, minZ:g.rig.z-3,
  maxZ:g.rig.z+3, minY:g.rig.y-1, maxY:g.rig.y+3 }];
assert.equal(pass(),0);
console.log('Dog contact passed at 15, 30, 60 and 120 Hz.');
