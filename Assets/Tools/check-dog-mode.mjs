// Run with node Assets/Tools/check-dog-mode.mjs from the project root.
// Use the real player, owner and dog rigs on a flat surface with no traffic.
import { noop } from './offline-scene.mjs';
import assert from 'node:assert/strict';
const THREE = await import('three/webgpu');
const { setup, v } = await import('./dog-fixture.mjs');
const { CameraSystem } = await import('../../Web/js/cameras.js');
const { trunkRadius } = await import('../../Web/js/tree-contact.js');
const { BODY_SPECS, carLayout } = await import('../../Web/js/cars.js');
const { drivingPosition } = await import('../../Web/js/cockpit-layout.js');
const { PEDALLED } = await import('../../Web/js/cycle-transfer.js');
const { createPedestrianSystem } = await import('../../Web/js/pedestrian-system.js');
const { PersonRig } = await import('../../Web/js/pedestrians.js');
const { dogRig, stepDog, BODY, HEAD, TAIL, LEG, EAR, PALETTE } = await import('../../Web/js/dog-stride.js');
const { dressAs, breeds, createDogs } = await import('../../Web/js/dog-walking.js');
const { footArrivalMode, TELEPORT_LOCATIONS } = await import('../../Web/js/city-config.js');
const { buildDogParks } = await import('../../Web/js/dog-parks.js');
const { dogParkAt, dogParkFixture, DOG_PARKS } = await import('../../Web/js/dog-park-sites.js');
const { createWanted } = await import('../../Web/js/wanted.js');
const { dogModel } = await import('../../Web/js/dog-model.js');
const { setStreetLife } = await import('../../Web/js/street-life.js');
globalThis.__menorahWatch?.unref();

// A mature oak spans a grid boundary. Paws and the handler should
// slide around the same bark as the car, including on a diagonal.
{
  const { cm } = setup();
  delete cm.nearColliders;
  for (const fixed of [false, true]) {
    const oak = { kind:'tree', x:48.42, z:12, trunk:.649 };
    const r = trunkRadius(oak);
    const box = { thin:true, minX:oak.x-r, maxX:oak.x+r, minZ:oak.z-r, maxZ:oak.z+r, maxY:6,
      fixedTree:fixed ? oak : null, knock:fixed ? null : oak };
    cm.colliders = [box];
    cm._colliderCells = null;
    for (const radius of [.239, .2984, .32]) {
      const at = v(oak.x-.54, 0, oak.z);
      assert.equal(cm.dogContact(at,radius,.8,true),box);
      assert.equal(cm.dogContact(at,radius,.8),box);
      assert.ok(Math.abs(oak.x-at.x-r-radius) < 1e-6);
      at.set(oak.x+.6*(radius+r+.01),0,oak.z+.8*(radius+r+.01));
      assert.equal(cm.dogContact(at,radius,.8),null,'no square corners');
      at.set(oak.x,0,oak.z);
      assert.equal(cm.dogContact(at,radius,.8),box);
      assert.ok(Math.abs(at.distanceTo(v(oak.x,0,oak.z))-r-radius) < 1e-6);
    }
    if (!fixed) {
      oak.down = true;
      assert.equal(cm.dogContact(v(oak.x,0,oak.z),.3,.8),null);
    }
  }
}
function cockpit(car,spec) {
  const shape = carLayout(spec);
  car.cockpit = { panels:{shape,spec}, layout:drivingPosition(spec,shape), lowerWindow(o){this.open=o;} };
}

const { dog, cm, p, notices } = setup();
const world = v();
function step(count) {
  for (let i = 0; i < count; i++) {
    dog.update(.04);
    p.rig.update(.04, p.position.x, p.position.z, p.heading, dog.ground, null, 0, true);
    dog.afterPose(.04);
    // Rendering uses the frozen scene's matrixWorld. Reading a position
    // via getWorldPosition() here would refresh it and hide a regression.
    for (const obj of [dog.fetch.ball, dog.fetch.shadow, dog.mesh]) {
      if (obj.visible) assert.ok(world.setFromMatrixPosition(obj.matrixWorld).distanceTo(obj.position) < 1e-6);
    }
    assert.ok(dog.rig.pose.every(Number.isFinite) && p.rig.pose.every(Number.isFinite));
  }
}

function visit(site) {
  p.position.set(site.x, 0, site.z);
  p.heading = site.aim;
  dog.afterPose(.04);
  assert.equal(dog.friends.near?.breed.name, 'Black Lab Mix', site.name);
  assert.equal(dog.playCue, 'Play as Dolly');
  assert.ok(dog.enter());
  assert.equal(dog.label, 'Dolly');
  assert.equal(notices.at(-1)[0], 'Dolly');
  assert.equal(dog.rig.breed.sex, 'female');
  assert.equal(cm.activeMode, 'dog');
  assert.equal(dog.park, site);
  assert.equal(dog.owner.state, 'park');
  assert.ok(!dog.owner.grip());
}

// Swift Run is open play. Exercise the real obstacles with every
// stride length and both approaches, including a jump in the tunnel.
{
  const site = DOG_PARKS[1], a = site.agility;
  const {cm,dog,p} = setup(), obstacles = [];
  const {top,runs} = buildDogParks(cm.scene,obstacles);
  assert.deepEqual(runs.filter(r => r.top).map(r => r.site.id),['swift-dogs']);
  assert([a.bar,a.tunnel,a.ramp].every(z => dogParkFixture(a.x,z)));
  cm.nearColliders = () => obstacles;
  cm.getGroundHeight = (x,z) => Math.max(.18,top(x,z));
  p.position.set(site.x,.18,site.z);
  dog.afterPose(.04);
  assert(dog.enter());
  const step = (n=1) => {
    for (let i=0; i<n; i++) dog.update(.04);
  };
  const eye = v(), look = v();
  for (let j = 0; j < breeds.length; j++) {
    dressAs(dog.rig,j);
    dog.breedChanged();
    for (const dir of [-1,1]) {
      cm.keys.forward = 1;
      cm.keys.boost = dir > 0;
      dog.position.set(a.x,.18,dir < 0 ? a.bar+3 : a.ramp-5);
      dog.heading = dir < 0 ? Math.PI : 0;
      dog.teleported();
      let peak = 0, stalled = false, jumped = false;
      for (let i = 0; i < 300; i++) {
        step();
        const z = dog.position.z;
        cm.keys.up = 0;
        if (dir < 0 ? z < a.ramp-3 : z > a.bar+1) break;
        if (Math.abs(z-a.ramp) < a.length) peak = Math.max(peak,dog.position.y-.18);
        if (Math.abs(z-a.tunnel) < 1.8) {
          assert(dog.position.y+.79*dog.rig.breed.scale < 2.02);
          if (!jumped && dir < 0) { cm.keys.up = 1; jumped = true; }
          dog.view(eye,look,dog.heading,.09,1,false);
          assert(cm.dogSight(dog.position,eye) > .68);
        }
        const dz = (a.bar-z)*dir;
        if (!stalled && dz < .4 && dz > 0) {
          step(7);
          assert((a.bar-dog.position.z)*dir > .18, 'solid bar');
          stalled = true;
          cm.keys.up = 1;
        }
      }
      assert(stalled && peak > 1.13, dog.rig.breed.name);
      assert(dir < 0 ? dog.position.z < a.ramp-3 : dog.position.z > a.bar+1, dog.rig.breed.name);
    }
  }
  const side = v(a.x-1,.18,a.ramp);
  assert(cm.dogContact(side,.23,.8,true), 'cannot walk through the tall side');
  dog.position.set(a.x,top(a.x,a.ramp),a.ramp);
  dog.heading = Math.PI/2;
  dog.teleported();
  cm.keys.boost = 0;
  let dropped = false;
  for (let i=0; i<28; i++) { step(); if (dog.airborne) dropped = true; }
  assert(dropped && !dog.airborne && dog.position.y === .18);
}

const playable = new Set();
for (const park of DOG_PARKS) {
  visit(park);
  const dogs = dog.friends.pack;
  assert.ok(dogs.length >= 4 && dogs.length <= 6);
  for (const d of dogs) {
    assert.equal(dogParkAt(d.x,d.z), park);
    playable.add(d.breed.index);
  }
  if (park.visiting != null) playable.add(park.visiting);
  step(7);
  dog.bark();
  step(11);
  const other = dogs[1], next = other.breed, old = dog.rig.breed;
  dog.position.set(other.x,other.y,other.z);
  dog.afterPose(.01);
  assert.equal(dog.friends.near, null);
  assert.equal(dog.friends.cue, '');
  assert.ok(!dog.enter());
  dog.interact();
  assert.equal(dog.rig.breed, old);
  assert.equal(other.breed, next);
  step(8);
  assert.ok(Math.hypot(other.x-dog.position.x, other.z-dog.position.z) > .5, 'Space between playing dogs');
  cm.setMode('person');
  p.position.set(other.x,other.y,other.z);
  dog.afterPose(.01);
  if (park.id==='broadway-dogs') {
    assert.equal(dog.playCue,'Play as Abby');
    assert.equal(next.name,'Miniature Poodle');
    assert.equal(next.sex,'female');
    assert(next.scale<.65);
  }
  assert.ok(dog.enter());
  assert.equal(dog.rig.breed, next, 'Change dogs only as a human');
  cm.setMode('person');
  p.position.set(0,0,0);
  dog.afterPose(0);
}
assert.equal(playable.size, 18);
assert.equal(playable.size, breeds.length);
assert.equal(new Set(breeds.map(b => b.dogName)).size, breeds.length);
assert.ok(breeds.every(b => b.dogName && b.dogName !== b.name));
assert.ok(breeds.some(b => b.sex === 'male'));

// A round trip between Broadway and Swift Run still rotates both
// visiting spots. Dolly and Abby always greet the player at Broadway.
{
  const {dog,p} = setup();
  for (let round=0; round<3; round++) for (const site of [DOG_PARKS[2],DOG_PARKS[1]]) {
    p.position.set(site.x,0,site.z);
    dog.afterPose(.04);
    const pack = dog.friends.pack;
    if (site.id==='broadway-dogs') {
      assert.equal(pack[0].breed.dogName,'Dolly');
      assert.equal(pack[1].breed.dogName,'Abby');
    }
    assert.equal(pack.at(-1).breed.index,round%2 ? site.visiting : site.breeds.at(-1));
  }
  // Reusing a dog rig must switch the outfit back off for everyone else.
  const abby = breeds.find(b=>b.dogName==='Abby');
  const rig = dressAs(dogRig(0),abby.index);
  assert.equal(rig.pose[PALETTE*12+18],1);
  for (const b of breeds) if (b!==abby) {
    dressAs(rig,b.index);
    assert.equal(rig.pose[PALETTE*12+18],0);
  }
}

// G at Olson, sprint after the throw and jump before it lands.
// Turn back and make sure the handoff completes exactly once.
visit(DOG_PARKS[0]);
step(59);
dog.actionKey();
step(16);
assert.ok(dog.fetch.ball.visible && dog.fetch.shadow.visible);
const chasing = dog.friends.pack.filter(d => d.chase);
assert.equal(chasing.length,2);
assert(!chasing.includes(dog.friends.away) && chasing[0].chase === -chasing[1].chase);
const beforeChase = chasing.map(d => Math.hypot(d.x-dog.fetch.aim.x,d.z-dog.fetch.aim.z));
cm.keys.forward = 1;
step(7);
cm.keys.boost = 1;
step(18);
assert(chasing.every((d,i) => Math.hypot(d.x-dog.fetch.aim.x,d.z-dog.fetch.aim.z) < beforeChase[i]-1.5));
cm.keys.up = 1;
step(3);
cm.keys.up = 0;
step(12);
assert.ok(dog.airborne && dog.fetch.carrying);
assert(chasing.every(d => !d.chase));
assert.equal(dog.fetch.catches, 1);
assert.ok(dog.fetch.ball.visible && !dog.fetch.shadow.visible);
cm.keys.boost = 0;
step(19);
cm.keys.forward = 0;
step(18);
cm.keys.left = 1;
step(21);
cm.keys.left = 0;
step(16);
cm.keys.forward = 1;
step(15);
cm.keys.boost = 1;
step(37);
cm.keys.forward = cm.keys.boost = 0;
// Allow for the last few steps to a smaller dog's muzzle and the full handoff.
step(60);
assert.equal(dog.fetch.returns, 1);
assert.ok(!dog.fetch.carrying);
assert.ok(!dog.fetch.ball.visible && !dog.fetch.shadow.visible);

// A new neighbourhood has no stale wildlife before the first update.
{
  const { buildAnimals } = await import('../../Web/js/animals.js');
  const animals = buildAnimals(new THREE.Group());
  const { createSquirrelKit } = await import('../../Web/js/animal-models.js');
  const kit = createSquirrelKit({ farCount:1 });
  for (const m of [kit.make('gray').mesh, kit.far.gray]) {
    assert(m.geometry.attributes.uv.array.every(Number.isFinite), 'squirrel fur UVs');
  }
  kit.dispose();
  assert.equal(animals.squirrels.length,0);
  animals.dispose();
}

// A sniff can follow a real climber anywhere, without forcing a chase.
{
  const squirrel = {x:468, y:.05, z:2304, mode:'ground'};
  const eye = v(), look = v(), origin = v(465,0,2312);
  let found = squirrel;
  const saved = dog.animals;
  dog.animals = { nearestSquirrel:(x,z,fx,fz,r,seek)=>seek ? found : null };
  dog.position.copy(origin);
  dog.heading = -.01;
  dog.teleported();
  step(12);
  assert(dog.nose.canSniff);
  dog.nose.sniffAir();
  step(6);
  assert(dog.rig.play.sniff > .6);
  step(44);
  assert.equal(dog.nose.target,squirrel);
  assert(dog.position.equals(origin) && Math.abs(dog.heading-Math.atan2(3,-8)) < .04);
  squirrel.mode = 'trunk'; squirrel.y = 5;
  step(6);
  assert(dog.rig.play.up > .4);
  for (const pov of [false,true]) {
    dog.view(eye,look,dog.heading,.09,1,pov);
    if (pov) assert.ok(Math.hypot(eye.x-dog.position.x,eye.z-dog.position.z)+.16 < dog.radius);
    assert(look.sub(eye).angleTo(v(468,5,2304).sub(eye)) < .15);
  }
  // The handler can cross the lens as the dog turns around.
  dog.view(eye,look,dog.heading,.09,1,false);
  const shot = { controllerManager:{dogSight:()=>.24}, currentPos:eye, currentLookAt:look };
  CameraSystem.prototype.pullClear.call(shot,dog,1/60);
  assert(look.sub(eye).angleTo(v(468,5,2304).sub(eye)) < .15);
  dog.camera.isDragging = true;
  step(1);
  assert(!dog.nose.search);
  dog.camera.isDragging = false;
  found = null;
  step(24);
  dog.nose.sniffAir();
  step(24);
  assert(dog.rig.play.tilt > .2 && !dog.nose.target);
  cm.keys.forward = 1;
  step(1);
  assert(!dog.nose.search && !dog.rig.play.tilt);
  cm.keys.forward = 0;
  dog.animals = saved;
}

// Walk in town, drag the owner to the end of the lead, slip out and outrun them.
dog.position.set(-10.75,0,85.4);
dog.heading = -1.51;
dog.teleported();
step(10);
assert.ok(dog.owner.led);
// First person hides the body. A clipped lead still enters the view
// and follows the actual animated hand, including while looking back.
const checkLead = attached => {
  const batch = createDogs(0,true,2);
  const cam = new THREE.PerspectiveCamera(68,16/9,.055,100);
  const prev = dog.camera.camera;
  dog.camera.camera = cam;
  batch.play = dog;
  cm.viewInside = true;
  for (const yaw of [dog.heading,dog.heading+Math.PI]) {
    const target = v();
    dog.view(cam.position,target,yaw,0,1,true);
    cam.lookAt(target);
    cam.updateMatrixWorld();
    batch.begin(); batch.end();
    const line = batch.meshes.at(-1);
    assert.equal(line.visible,attached);
    assert(batch.meshes.slice(0,-1).every(m=>!m.count));
    if (!attached) continue;
    const pos = line.geometry.attributes.position;
    const grip = dog.owner.grip();
    let visible = 0;
    for (let i=0; i<17*6; i++) {
      const point = v().fromBufferAttribute(pos,i);
      if (i<6) assert(point.distanceTo(grip)<.02);
      point.project(cam);
      if (point.z>0 && point.z<1 && Math.abs(point.x)<1 && Math.abs(point.y)<.97) visible++;
    }
    assert(visible>=6,'leash visible in dog cockpit');
  }
  cm.viewInside = false;
  dog.camera.camera = prev;
};
checkLead(true);
const slack = dog.owner.grip().distanceTo(dog.rig.snap);
cm.keys.forward = cm.keys.boost = 1;
step(25);
const taut = dog.owner.grip().distanceTo(dog.rig.snap);
assert.ok(taut > slack && taut >= 2.55 && taut < 2.95);
assert.ok(dog.owner.effort > .85);
dog.actionKey();
step(14);
dog.bark();
assert.ok(dog.owner.loose && !dog.owner.grip());
checkLead(false);
const start = p.position.clone();
step(65);
assert.ok(dog.owner.loose && dog.owner.distance > 8 && p.position.distanceTo(start) > 7);
assert.equal(dog.park, null);
cm.keys.forward = cm.keys.boost = 0;
step(20);
const waitedAt = dog.position.clone();
for (let i = 0; i < 200 && !dog.owner.led; i++) {
  const before = p.position.clone();
  step(1);
  assert.ok(before.distanceTo(p.position) < .3, 'the human must run the entire way');
}
assert.ok(dog.owner.led && dog.owner.canReach() && dog.position.distanceTo(waitedAt) < .2);
assert.ok(!notices.some(([, , kind]) => kind === 'animal'));

// An existing driver's chase must not award more stars for zoomies. The
// same record comes back when the human takes control again.
{
  const prior = globalThis.document;
  const hud = { isConnected:true, setAttribute(){}, children:[],
    classList:{ toggle(key,on){ this[key]=on; } } };
  globalThis.document = { createElement:()=>hud, querySelector:()=>({prepend(){}}) };
  try {
    const record = createWanted();
    record.offence('pedestrian',0);
    record.update(.1,.1,false);
    assert.ok(hud.classList.show && record.stars === 3);
    record.update(55,55,true,false);
    assert.ok(!hud.classList.show && record.stars === 3 && record.has('pedestrian'));
    record.update(.1,55.1,false);
    assert.ok(hud.classList.show && record.stars === 3);
    record.update(25,80,true);
    assert.ok(record.stars > 3);
    record.clear(81);
    assert.ok(!hud.classList.show && !record.stars);
  } finally {
    globalThis.document = prior;
  }
}

// Exercise the same mode choice and body clearance as a teleport button.
// Keep the real gate solids, including the two pieces of street furniture.
{
  const { cm, dog, p } = setup(), colliders = [];
  const { runs } = buildDogParks(cm.scene, colliders);
  cm.nearColliders = (x,z,r) => colliders.filter(c => c.minX < x+r && c.maxX > x-r && c.minZ < z+r && c.maxZ > z-r);
  const posts = colliders.filter(c => c.dogFixture);
  assert.equal(posts.length, DOG_PARKS.length*2);
  for (const { obb } of posts) {
    assert.ok(dogParkFixture(obb.cx,obb.cz));
    const s = DOG_PARKS.find(s => Math.hypot(obb.cx-s.gateX,obb.cz-s.gateZ)<4);
    assert.ok(Math.abs((obb.cx-s.gateX)*s.fz-(obb.cz-s.gateZ)*s.fx) - obb.hx > 1.7);
  }
  for (const {group} of runs) {
    const hardware = group.getObjectByName('Dog run hardware');
    assert.ok(hardware.material.vertexColors && !hardware.material.map);
    assert.ok(hardware.geometry.attributes.position.array.every(Number.isFinite));
  }
  function go(key) {
    const loc = TELEPORT_LOCATIONS[key];
    assert.ok(loc.foot);
    const mode = footArrivalMode(cm.activeMode,key);
    if (mode !== cm.activeMode) cm.setMode(mode);
    const at = cm.teleportActiveTo(loc.x,loc.z,loc.heading);
    assert.ok(Math.hypot(at.x-loc.x,at.z-loc.z)<.1, key);
    dog.afterPose(.04);
  }
  p.position.set(DOG_PARKS[0].x,0,DOG_PARKS[0].z);
  dog.afterPose(.04);
  assert.ok(dog.enter());
  const lab = dog.rig.breed;
  for (const [key,loc] of Object.entries(TELEPORT_LOCATIONS)) {
    if (!loc.foot || loc.hill || key.startsWith('golf-')) continue;
    go(key);
    const run = DOG_PARKS.find(s => s.id === key) || null;
    assert.ok(dog.active && cm.activeMode === 'dog' && dog.rig.breed === lab, key);
    assert.equal(dog.park,run);
    assert.equal(dogParkAt(p.position.x,p.position.z),run);
    assert.equal(dog.owner.led,!run);
    assert.ok(dog.owner.distance > .75 && dog.owner.distance < 2 && dog.trail.clear(dog.position,p.position,.22));
    if (run) {
      assert.equal(dog.friends.away.breed,lab);
      assert.ok(dog.friends.pack.every(d => d.breed !== lab || d === dog.friends.away));
    }
  }
  go('arb');
  assert.ok(dog.active && dog.owner.led);
  go('golf-huron-hills-golf-course');
  assert.ok(!dog.active && cm.activeMode === 'person');
  for (const mode of ['car','cyclist','helicopter','kayak','person']) assert.equal(footArrivalMode(mode,'arb'),'person');

  // Olson, handler behind the side panel. Do not clip through the fence.
  const s = DOG_PARKS[0];
  function at(q,u,inward) {
    q.set(s.gateX+u*s.fz+inward*s.fx,0,s.gateZ-u*s.fx+inward*s.fz);
  }
  dressAs(dog.rig,14);
  dog.breedChanged();
  dog.active = true;
  cm.setMode('dog');
  at(dog.position,0,7);
  dog.heading = Math.atan2(-s.fx,-s.fz);
  dog.teleported();
  at(p.position,2,.53);
  cm.keys.forward = cm.keys.boost = 1;
  let sprint = false;
  for (let k = 0; k < 225; k++) {
    cm.keys.up = +(k === 9);
    if (k === 39) cm.keys.forward = cm.keys.boost = 0;
    dog.update(.04);
    if (!dog.park && !dog.airborne && dog.owner.loose && dog.stamina.running && dog.speed>7) sprint = true;
    if (dog.owner.clip > 0) assert.ok(dog.trail.clear(p.position,dog.position,.12));
  }
  assert.ok(sprint && dog.owner.led && !dogParkAt(p.position.x,p.position.z));
}

// The loose dog and the person following it still have to go around traffic.
{
  const { dog, p } = setup();
  dog.traffic.vehicles.push({ edge:true, x:0, z:0, _gy:0, halfWidth:.94, half:2.4, yaw:0 });
  for (const actor of [dog, p]) {
    actor.position.set(.6,0,0);
    dog.clearTraffic(actor.position,.25);
    assert.ok(Math.abs(actor.position.x-1.19) < 1e-6);
    actor.position.set(.6,6,0);
    dog.clearTraffic(actor.position,.25);
    assert.equal(actor.position.x,.6);
  }
}

// Use the same movement and water states for every size, from the
// Dachshund's short legs to the poodles' long ones. No leash or obstacles
// on the sprint course. Use a flat pool for the stroke and exit tests.
const { setPools } = await import('../../Web/js/terrain.js');
const pool = { level: 2 };
const place = v(), rotation = new THREE.Quaternion();
for (const breed of breeds) {
  const { dog: pet, cm: manager, p: human } = setup();
  dressAs(pet.rig, breed.index);
  pet.breedChanged();
  pet.position.set(0, 0, -120);
  pet.active = true;
  manager.setMode('dog');
  pet.teleported();
  pet.owner.change('loose');
  const s = pet.stamina, keys = manager.keys;
  function advance(frames) {
    for (let i = 0; i < frames; i++) pet.update(.04);
  }
  keys.forward = 1;
  advance(10);
  const trot = pet.speed;
  keys.boost = 1;
  advance(16);
  assert.ok(pet.speed > trot * 2 && s.running && s.left < 1, 'Zoomies ' + breed.name);
  s.left = .001;
  advance(10);
  assert.ok(s.empty && !s.running && s.left > 0 && pet.speed < trot * 1.1);
  keys.boost = 0;
  advance(1);
  assert.ok(!s.empty);
  keys.boost = 1;
  advance(3);
  assert.ok(s.running);
  keys.boost = keys.forward = 0;
  advance(14);
  const charge = s.left;
  setPools({ wet: () => pool });
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < 80; i++) {
    keys.forward = i >= 40 ? 1 : 0;
    pet.update(.04);
    assert.ok(pet.swim && human.swimming && !s.running && !s.available);
    assert.ok(pet.rig.pose.every(Number.isFinite));
    assert.ok(place.set(0,.71,.54).applyMatrix4(pet.rig.head).y > pool.level, 'Muzzle ' + breed.name);
    for (const foot of pet.rig.paws) assert.ok(foot.p.y < pool.level, 'Paddle ' + breed.name);
    if (i > 12) {
      const lead = (pet.rig.paws[0].p.y - pet.rig.paws[1].p.y) / breed.scale;
      low = Math.min(low, lead);
      high = Math.max(high, lead);
    }
    human.rig.swim(.04, human.position.x, pool.level, human.position.z, human.heading, Math.min(1,Math.abs(human.speed)/1.8));
    human.rig.headTransform(place, rotation);
    assert.ok(place.y > pool.level, 'Treading and swimming with ' + breed.name);
  }
  assert.ok(low < -.05 && high > .05, 'Alternating paddle ' + breed.name);
  assert.ok(s.left > charge);
  setPools(null);
  advance(1);
  assert.ok(!pet.swim && !human.swimming && s.available && pet.shake > 0);
  advance(26);
  assert.equal(pet.shake, 0);
}

// Approach from both sides. A squat leaves one mark under planted hind
// paws, a leg lift leaves it against the post. Both finish with a scratch.
for (const b of breeds) {
  const { dog, cm } = setup();
  const d = dressAs(dog.rig,b.index), r = d.play, q = dog.stain;
  dog.breedChanged();
  dog.active = true;
  cm.setMode('dog');
  for (const side of [-1,1]) {
    dog.position.set(0,0,112);
    dog.heading = 0;
    dog.teleported();
    const post = { kind:'hydrant', x:side*.1, z:112+.18+.5*b.scale };
    dog.nose.scent = post;
    dog.interact();
    let marks = 0, kicked = false, braced;
    for (let i = 0; i < 110; i++) {
      dog.update(.025);
      if (Math.abs(r.kick) > .8) kicked = true;
      if (braced && r.squat === 1) assert.ok(d.paws.every((f,j) => f.p.equals(braced[j])), b.dogName);
      if (!q.pending) continue;
      q.pending = false;
      marks++;
      if (b.sex === 'female') {
        braced = d.paws.map(f => f.p.clone());
        assert.ok(d.paws.every(f => !f.swing && f.p.y === 0), b.dogName);
        const hip = v(0,.49,-.205).applyMatrix4(d.torso);
        const chest = v(0,.502,.213).applyMatrix4(d.torso);
        assert.ok(chest.y-hip.y > .1*b.scale*b.leg, b.dogName);
        const mid = d.paws[2].p.clone().lerp(d.paws[3].p,.5);
        assert.ok(mid.distanceTo(v(q.px,q.py,q.pz)) < 1e-6, b.dogName);
      } else {
        assert.equal(b.sex,'male');
        assert.ok(d.paws[side > 0 ? 2 : 3].p.y > .3*b.scale, b.dogName);
        assert.ok(Math.abs(Math.hypot(q.px-post.x,q.pz-post.z)-.255) < .001);
      }
    }
    assert.equal(marks,1,b.dogName);
    assert.ok(kicked && !dog.nose.mark && !r.squat && !r.raise && !r.kick, b.dogName);
  }
}

// A scent mark lives in the alpha channel and survives more steps than
// the rolling footprint buffer can retain. It must fade and be reusable.
const { soleField, STRIDE_MAP, SPAN, PAW_SPAN } = await import('../../Web/js/sole-field.js');
const field = soleField();
const pixels = new Uint8Array(STRIDE_MAP*STRIDE_MAP*4);
function center(now) {
  field.advance(now);
  pixels.fill(0);
  field.paint(pixels, 0, 0, 0);
  return pixels[(STRIDE_MAP+1)*STRIDE_MAP*2+3];
}
const mark = { px: 0, pz: 0, yaw: 0, contact: 1, yellow: true };
assert.ok(field.add(mark,1));
const paw = { px: 0, pz: 0, yaw: 0, contact: 1, paw: true, side: 1 };
for (let i = 0; i < 620; i++) {
  paw.px = (i%4)*.1;
  assert.ok(field.add(paw,1));
}
// The origin falls halfway between texels.
const fresh = center(1);
assert.ok(fresh >= 250);
const fading = center(62);
assert.ok(fading > 0 && fading < fresh);
assert.equal(center(80),0);
assert.ok(field.add(mark,1));
assert.equal(center(81), fresh);

// A dog 12 metres ahead of the walker leaves a trail before we arrive.
// The distant channel must agree with real paw positions, stay put when
// the field moves and never contaminate a shoe, a landing or a scent.
{
  const field = soleField(), x = 3907.125, z = 5700.125;
  const a = { px: x, pz: z, yaw: 0, contact: 1, paw: true, side: 1 };
  const pixel = (cx, cz, span, channel) => {
    const u = Math.floor((x - cx) * STRIDE_MAP / span + STRIDE_MAP / 2);
    const v = Math.floor((z - cz + .01) * STRIDE_MAP / span + STRIDE_MAP / 2);
    return pixels[(v * STRIDE_MAP + u) * 4 + channel];
  };
  field.advance(3);
  assert.ok(field.add(a, .88));
  assert.ok(!field.add(a, .88), 'planted paws stay put');
  assert.ok(field.near({x: 3907, z: 5712}) && field.hasPaws);
  assert.ok(!field.near({x: 3907, z: 5750}));
  let pressure;
  for (const cz of [5712, 5709, 5700]) {
    pixels.fill(0);
    field.paint(pixels, 0, 3907, cz);
    const p = pixel(3907, cz, PAW_SPAN, 2);
    assert.ok(p > 120);
    assert.equal(p, pressure ?? p);
    pressure = p;
    if (cz === 5700) assert.ok(pixel(3907, cz, SPAN, 0) > 100);
    else for (let k = 0; k < pixels.length; k += 4) assert.equal(pixels[k] | pixels[k+1] | pixels[k+3], 0);
  }
  field.advance(85);
  assert.ok(!field.near({x, z}) && !field.hasPaws);
}

// The phone tier uses the same planted paws even before choosing a dog.
{
  const { simplePawPrints } = await import('../../Web/js/snow-prints.js');
  const scene = new THREE.Scene(), cover = { value: 1 };
  const prints = simplePawPrints(scene, cover, () => 0);
  const rig = { yaw: 0, breed: { scale: .88 }, show: true, range: 12,
    paws: Array.from({length: 4}, () => ({ plant: true, p: { x: 12, y: 0, z: 0 } })) };
  const cm = { activeMode: 'person', dog: { friends: { pack: [rig] }, stain: { pending: false } } };
  const mesh = scene.getObjectByName('Paw prints');
  prints.update(cm, [], {x: 0,z: 0}, 0);
  assert.ok(mesh.visible && mesh.count === 4);
  for (const f of rig.paws) f.plant = false;
  prints.update(cm, [], {x: 11,z: 0}, 1);
  assert.equal(mesh.count, 20, 'toe detail only when close');
  cover.value = 0;
  prints.update(cm, [], {x: 11,z: 0}, 1.1);
  assert.ok(!mesh.visible);
  prints.dispose();
}

// A passerby can stop, reach the crown of a small or large dog, then
// continue. Use the actual pedestrian and dog poses, including head turns.
for (const b of breeds) {
  const { dog, cm } = setup();
  dog.active = true;
  dressAs(dog.rig,b.index);
  dog.breedChanged();
  cm.setMode('dog');
  dog.position.set(1,0,112);
  dog.teleported();
  const q = {x:1,z:112.8,placed:true,speed:1.4,rig:new PersonRig({ seed:.13 })};
  q.rig.reset(q.x,q.z,Math.PI,dog.ground);
  dog.traffic.peds.push(q);
  const hand = v();
  let strokes = 0;
  for (let i = 0; i < 85; i++) {
    dog.update(.04);
    const pose = q.rig.pet;
    q.rig.update(.04,q.x,q.z,pose?.yaw ?? Math.PI,dog.ground,q,0,true);
    if (pose?.pat > .99) {
      assert.ok(q.rig.handAt(1,hand).distanceTo(pose.target) < .04,b.name);
      strokes++;
    }
  }
  assert.ok(strokes > 20 && !q.rig.pet, 'Finished greeting ' + b.name);
  dog.teleported();
  dog.update(.04);
  assert.ok(q.rig.pet);
  dog.stop();
  assert.ok(!q.rig.pet);
}

// On a sidewalk, either end of the lead offers the same dog. Take
// over the actual rigs, including the walker’s handedness and the
// dog's particular collar, then return to the same spot and heading.
for (const b of breeds) {
  const { dog, cm, p } = setup();
  const me = p.rig, original = dog.rig;
  const side = b.index % 2 ? -1 : 1;
  const q = { x:10,z:118,placed:true,rig:new PersonRig({seed:3.72,scale:.96,female:true}),
    dog:dressAs(dogRig(6),b.index,4) };
  const pet = q.dog, lead = pet.lead;
  q.rig.reset(q.x,q.z,0,dog.ground);
  q.rig.leash = side;
  stepDog(pet,.04,q.x,q.z,0,1,dog.ground,true,side,true);
  dog.traffic.peds.push(q);
  const start = v(q.x,0,q.z-2);
  p.position.copy(start);
  p.heading = .16;
  const label = 'Play as '+b.dogName;
  assert.equal(dog.playCue,label);
  p.position.set(pet.x,0,pet.z+2);
  assert.equal(dog.playCue,label);
  p.position.set(pet.x,3,pet.z);
  assert.equal(dog.playCue,'');
  p.position.copy(start);
  const blocked = cm.nearColliders;
  cm.nearColliders = () => [{minX:5,maxX:15,minZ:116.9,maxZ:117,maxY:2}];
  assert.equal(dog.playCue,'');
  assert.ok(!dog.enter());
  cm.nearColliders = blocked;
  q.ragdoll = true;
  assert.equal(dog.playCue,'');
  q.ragdoll = false;
  assert.ok(dog.enter());
  assert.equal(dog.rig,pet);
  assert.equal(dog.label,b.dogName);
  assert.equal(dog.rig.lead,lead);
  assert.equal(p.rig,q.rig);
  assert.equal(cm.activeMode,'dog');
  assert.ok(!q.placed && dog.owner.led && !dog.enter() && !dog.playCue);
  assert.ok(Math.hypot(dog.position.x-pet.x,dog.position.z-pet.z) < .001);
  cm.keys.forward = 1;
  for (let i = 0; i < 52; i++) {
    dog.update(.04);
    p.rig.update(.04,p.position.x,p.position.z,p.heading,dog.ground,null,0,true);
    dog.afterPose(.04);
    dog.walk.wait(.04,p.crowd,dog.position.x,dog.position.z);
    assert.equal(p.rig.leash,side);
    assert.ok(dog.owner.grip().distanceTo(q.rig.handAt(side === 1 ? 0 : 1,v())) < 1e-5);
    assert.ok(pet.pose.every(Number.isFinite) && q.rig.pose.every(Number.isFinite));
  }
  assert.ok(p.position.distanceTo(start)>4);
  assert.ok(me.pose.every(Number.isFinite));
  if (b.name === 'Black Lab Mix') {
    const rider = new PersonRig(), paddler = new PersonRig();
    const bike = cm.entities.cyclist = { position:v(20,0,120),heading:0,riderRig:rider };
    const boat = cm.entities.kayak = { position:v(60,0,120),heading:0,boat:'kayak',paddlerRig:paddler,ripples:[] };
    cm.updateRipples = () => {};
    dog.board('cyclist');
    cm.setMode('cyclist');
    assert.equal(bike.riderRig,q.rig);
    dog.board('kayak');
    cm.setMode('kayak');
    assert.equal(bike.riderRig,rider);
    assert.equal(boat.paddlerRig,q.rig);
    dog.stop();
    assert.equal(boat.paddlerRig,paddler);
    assert.ok(boat.leftEmpty && !p.riding);
  }
  cm.setMode('person');
  assert.equal(p.rig,me);
  assert.equal(p.heading,.16);
  assert.ok(p.position.equals(start));
  assert.ok(q.placed && !q.rig.pet && q.dog===pet && !pet.play && !dog.walk && dog.rig===original);
}

// Force a full crowd refresh both near and far from the meeting point.
// The selected dog must not be released into the pool or submitted twice.
{
  const { dog, cm, p } = setup();
  let inView = true;
  const crowd = createPedestrianSystem({nodes:[],walkable:()=>true,onSidewalk:()=>true}, {
    player:{active:false}, nearEdges:[],nearSignals:[],visible:()=>inView,nearView:()=>inView
  });
  const { dogs, peds } = crowd;
  dogs.play = dog;
  dog.traffic.dogs = dogs;
  dog.traffic.peds = peds;
  const q = peds[0], d = dogs.take(.58);
  const start = v(1984,0,330);
  p.position.copy(start);
  q.dog = d;
  q.placed = true;
  q.x = start.x+1.5; q.z = start.z;
  q.rig.reset(q.x,q.z,0,dog.ground);
  q.rig.leash = 1;
  stepDog(d,.04,q.x,q.z,0,1,dog.ground,true,1,true);
  assert.ok(dog.enter());
  const free = dogs.available;
  for (let i=0; i<3; i++) {
    // Outside all paths, so no unrelated spawns affect the dog count.
    dog.position.set(20000+i*1000,0,20000);
    dog.teleported();
    dog.update(.04);
    p.rig.update(.04,p.position.x,p.position.z,p.heading,dog.ground,null,0,true);
    dog.afterPose(.04);
    crowd.update(.04,i+1,dog.position.x,dog.position.z,true,true,'dog');
    assert.equal(dogs.available,free);
    assert.ok(!q.placed && q.dog===d && p.rig===q.rig);
    assert.equal(dogs.meshes.reduce((n,m)=>n+(m.name.startsWith('Dogs-')?m.count:0),0),1);
  }
  dog.position.copy(start);
  dog.position.z += 4;
  dog.teleported();
  // The Arb's paths empty out overnight. Count the walkers at midday,
  // so this passes whatever the hour it runs.
  setStreetLife('midday', null);
  crowd.setBusy(1);
  for (let i=0; i<4; i++) crowd.update(.04,4+i*.04,start.x,start.z,true,true,'dog');
  assert.ok(crowd.stats().out>30);
  const end = p.position.clone();
  cm.setMode('person');
  assert.ok(p.position.equals(start));
  assert.ok(q.placed && q.dog===d && !d.play);
  assert.ok(Math.hypot(q.x-end.x,q.z-end.z)<.01);
  crowd.update(.04,5,start.x,start.z,false,true,'person');
  assert.ok(q.placed && q.dog===d && q.rig.leash && d.active);
  assert.ok(Math.hypot(q.x-d.x,q.z-d.z)<2.4);
  // Facing away from the pair must not immediately recycle them when
  // the local crowd thins. Look back, then leave the neighbourhood.
  inView = false;
  crowd.setBusy(.05);
  for (let i=0; i<20; i++) crowd.update(.04,6+i*.04,start.x,start.z,true,true,'person');
  assert.ok(q.placed && q.dog===d);
  inView = true;
  crowd.update(.04,7,start.x,start.z,false,true,'person');
  assert.ok(q.placed && q.dog===d && q.rig.leash && d.active);
  crowd.update(.04,8,20000,20000,true,true,'person');
  assert.ok(!q.placed && !q.dog);
}

// Running at a stranger can't carry the dog through their legs. Leave
// people above the dog (e.g. a footbridge) out of ground-level contact.
{
  const {dog,cm} = setup();
  dog.active = true;
  cm.setMode('dog');
  dog.position.set(1,0,112);
  dog.teleported();
  dog.owner.change('loose');
  const q = {x:1,z:113.7,placed:true,speed:1.4,rig:new PersonRig({ seed:.81 })};
  q.rig.reset(q.x,q.z,Math.PI,dog.ground);
  dog.traffic.peds.push(q);
  cm.keys.boost = cm.keys.forward = 1;
  for (let j = 0; j < 20; j++) dog.update(.08);
  assert.ok(!q.rig.pet && q.z - dog.position.z > .4 && q.z < 114 && !dog.stamina.running);
  q.rig.reset(q.x,q.z,Math.PI,()=>4);
  for (let j = 0; j < 6; j++) dog.update(.08);
  assert.ok(dog.position.z > q.z);
}

// A moving car within reach of the dog may still be >5 m from the
// handler. Use the traffic selection for both the hint and the action.
{
  const {dog,cm} = setup();
  dog.active = true;
  cm.setMode('dog');
  dog.position.set(-19.2,0,112);
  dog.heading = 0;
  dog.teleported();
  const sedan = Object.keys(BODY_SPECS).find(k => BODY_SPECS[k].cabin);
  const car = { x:-19.2,z:116.65,bodyType:sedan,speed:6,edge:true,ay:0 };
  dog.traffic.nearestCar = (x,z,reach,weigh) => Math.hypot(car.x-x,car.z-z) < reach &&
    Number.isFinite(weigh(car,car.ay)) ? car : null;
  assert.equal(dog.interaction,'Ride shotgun');
  assert.equal(cm.enterOrExit().moving,car);
  car.ay = 3;
  assert.equal(cm.enterOrExit(),null);
  car.ay = 0;
  cm.dogContact = () => true;
  assert.equal(cm.enterOrExit(),null);
  cm.dogContact = () => null;
  const parked = { x:-19.2,z:114,kind:sedan,g:0,y:0 };
  cm.nearColliders = () => [{parked}];
  assert.equal(cm.enterOrExit().parked,parked);
  assert.equal(cm.enterOrExit().moving,null);
  parked.gone = true;
  car.speed = 0;
  assert.equal(cm.enterOrExit().moving,car);
  assert.equal(cm.enterOrExit().parked,null);
}

// The same dog stays in a rider's pack and on the bow. Exercise the
// real pedal pose, lean, pitch, head transforms and all four paw targets.
{
  const { dog, cm, car, p } = setup(), ride = dog.companion;
  const bike = cm.entities.cyclist = { type:'cyclist', position:v(-10,0,112), heading:0,
    speed:0, pedalPhase:0, mesh:new THREE.Group(), riderRig:new PersonRig(), leanPivot:new THREE.Group(), bikeFrame:PEDALLED.bicycle,
    chaseDistance:4.8, chaseHeight:2.05, cameraTargetOffset:v(0,1.35,0) };
  const k = cm.entities.kayak = { type:'kayak', position:v(-10,0,125), heading:0, speed:0,
    boat:'kayak', tiltPivot:new THREE.Group(), ripples:[] };
  cm.updateRipples = () => {};
  bike.mesh.add(bike.leanPivot);
  bike.leanPivot.position.copy(bike.position);
  k.tiltPivot.position.copy(k.position);
  ride.material = buildDogParks(cm.scene,[]).hardwareMaterial;
  cm.setMode('dog');
  dog.active = true;
  dog.position.copy(bike.position);
  dog.teleported();
  assert.equal(dog.interaction,'Ride bike');
  assert.equal(cm.enterOrExit().mode,'cyclist');
  const slot = {slot:{kind:'ebike'},x:-10,z:112,d:.1};
  bike.position.z += 5;
  cm.bikeRacks = {nearest:()=>slot};
  assert.equal(cm.enterOrExit().rack,slot);
  cm.bikeRacks = null;
  bike.position.z -= 5;
  const h = v(), inv = new THREE.Matrix4();
  for (const b of breeds) {
    dressAs(dog.rig,b.index);
    dog.breedChanged();
    for (const mode of ['cyclist','kayak']) {
      dog.board(mode,true);
      cm.setMode(mode);
      const d = dog.rig;
      for (let i=0; i<32; i++) {
        const t = i*Math.PI/16;
        bike.leanPivot.rotation.set(.17*Math.sin(t),t,.41*Math.cos(t));
        k.tiltPivot.rotation.set(.14*Math.sin(t),t,.09*Math.cos(t));
        bike.riderRig.ride(bike.leanPivot,t,bike.bikeFrame);
        ride.update(.04);
        assert.equal(dog.rideMode,mode);
        assert.ok(d.pose.every(Number.isFinite));
        h.set(0,.83,.37).applyMatrix4(d.head).applyMatrix4(inv.copy(ride.matrix).invert());
        if (mode === 'cyclist') {
          assert.ok(ride.gear.wear.matrixWorld.equals(d.head), 'Goggles follow the head');
          const nose = v(0,.716,.564).applyMatrix4(d.head);
          const gaze = v(0,0,1).transformDirection(d.head);
          const forward = v(0,0,1).transformDirection(bike.leanPivot.matrixWorld);
          assert.ok(gaze.dot(forward) > .42, 'Looking along the road ' + b.name);
          assert.ok(h.y > .4 && h.x < -.12 && nose.distanceTo(bike.riderRig.headPosition) > .18,
            'Clear the helmet over the right shoulder ' + b.name);
          // Keep the body behind the rider. The toes can curl past the
          // front lip, but both wrists must stay within the padded rim.
          assert.ok(h.z < -.125, 'Behind the rider ' + b.name);
          for (const {p} of d.paws.slice(0,2)) {
            assert.ok(Math.abs(p.y-.257)<.035 && Math.abs(p.x)<.19 && Math.abs(p.z+.11)<.03,
              'Rest on the carrier rim ' + b.name);
          }
          const clasp = v(0,.689,.194);
          const at = clasp.clone().applyMatrix4(d.torso).applyMatrix4(ride.matrix).lerp(clasp.applyMatrix4(d.head),.76);
          assert.ok(d.snap.distanceTo(at)<.002, 'Leash clip travels with the collar');
        } else {
          assert.ok(h.z > .95 && h.y > .56 && d.paws.every(f => f.p.y === .35), 'Bow ' + b.name);
        }
      }
      if (mode === 'cyclist') {
        cm.viewInside = true;
        dog.drawDogs({submit: r => assert.notEqual(r, dog.rig)});
        assert(!ride.gear.base.visible && !ride.gear.wear.visible);
        cm.viewInside = false;
        ride.update(1/60);
        let seen = false;
        dog.drawDogs({submit: r => { if (r === dog.rig) seen = true; }});
        assert(seen);
      }
      assert.ok(ride.gear.base.matrixWorld.equals(ride.matrix));
      for (const mesh of [ride.gear.base,ride.gear.wear]) {
        assert.equal(mesh.material,ride.material);
        assert.ok(mesh.visible && mesh.geometry.attributes.position.array.every(Number.isFinite));
      }
    }
  }
  cm.riverPeople = {nearest:()=>({kind:'tube',x:k.position.x,z:k.position.z,d:.1})};
  const out = cm.enterOrExit();
  assert.equal(out.mode,'person');
  cm.riverPeople = null; // F leaves the boat even when another tube is in reach
  cm.setMode('dog',out.exit);
  assert.ok(dog.active && !dog.riding && !ride.kit.wear.visible && !ride.pack.base.visible);
  assert.ok(dog.owner.led && dog.position.distanceTo(p.position) > .6);
  assert.equal(dog.interaction,'Ride in kayak');
  assert.equal(cm.enterOrExit().rack,null);
  const beach = {x:dog.position.x,z:dog.position.z,d:0,i:0};
  cm.kayakLaunches = {nearest:()=>beach};
  assert.equal(cm.enterOrExit().beach,beach);
  cm.kayakLaunches = null;
  k.position.z += 20;
  cm.carLook = {kind:'bicycle'};
  car.position.copy(dog.position);
  car.bike = true;
  car.speed = 0;
  assert.equal(dog.interaction,'Ride bike');
  dog.board('car');
  cm.setMode('car');
  p.rig.ride(car.chassisPivot,1,PEDALLED.bicycle);
  ride.update(.04);
  assert.ok(car.dogRider && ride.pack.wear.visible && !car.dogPassenger);

  // A crash still needs the rider's controller until they stand. Keep
  // the dog in shot through launch, landing and the handoff back to paws.
  window.addEventListener = document.addEventListener = noop;
  const camera = new THREE.PerspectiveCamera(56,16/9);
  const cs = new CameraSystem({ style:{}, addEventListener:noop },cm,camera);
  const center = v();
  function watchDog(i) {
    cs.update(.025,i*.025);
    camera.updateMatrixWorld(true);
    center.copy(dog.position);
    center.y += .45*dog.rig.breed.scale;
    center.project(camera);
    assert.ok(Math.abs(center.x) < .65 && Math.abs(center.y) < .75 && Math.abs(center.z) < 1,
      'dog in frame at step ' + i + ': ' + center.toArray());
    assert.equal(cs.followEntity?.type,'dog');
  }
  function crash(speed, hx = 0, hz = 0, tight = false) {
    dog.board('cyclist');
    cm.setMode('cyclist');
    cm.solidAt = () => false;
    p.cameraTargetOffset = v();
    p.chaseDistance = p.chaseHeight = 1;
    bike.leanPivot.rotation.set(0,0,0);
    cs.resetForTeleport();
    if (tight) {
      cs.zoomMultiplier = .45;
      cs.orbitPitchOffset = .68;
    }
    cs.update(.025,0);
    assert.equal(cs.followEntity?.type,'cyclist');
    p.prevX = 661; p.prevZ = -912; // last on foot at Broadway
    cm.throwRider(speed,hx,hz);
    assert.ok(p.prevX === p.position.x && p.prevZ === p.position.z);
    assert.ok(dog.active && dog.riding && !car.dogRider && !bike.dogRider && p.fallen);
    assert.equal(cm.activeMode,'person');
    let high = 0, down = false;
    for (let i=0; i<210 && p.fallen; i++) {
      const {x,z} = p.position;
      cm.updatePerson(.025,i*.025);
      assert.ok(p.prevX === x && p.prevZ === z);
      if (p.fallen) ride.update(.025);
      watchDog(i);
      if (p.rig.ragdolling) assert.equal(cs.wallPull,1,'no standing handler in the way');
      if (!p.fallen) break;
      high = Math.max(high,dog.position.y);
      down ||= !dog.airborne;
      assert.ok(dog.rig.pose.every(Number.isFinite) && !ride.pack.wear.visible);
    }
    const direction = hz < 0 ? -1 : 1;
    assert.ok(high > 1.1 && down && direction*(dog.position.z-bike.position.z) > 2, 'Flying, then safely on paws');
    assert.ok(dog.active && !dog.riding && !p.fallen && !ride.pack.base.visible && !ride.pack.wear.visible);
    assert.equal(cm.activeMode,'dog');
  }
  crash(9);
  assert.ok(dog.owner.led && dog.owner.canReach(), 'close enough to leash at the end of a small fall');
  crash(8, 32, 4); // the rider crosses the sight line
  crash(16, 1.5, -22, true); // head-on at full zoom, thrown back past the camera
  crash(23, 5, 14);

  // Rider and dog came down apart. The person still follows, but until
  // they catch up there is no lead to cap a burst of speed.
  assert.ok(dog.owner.distance > 2.65, 'separated after the crash, distance ' + dog.owner.distance);
  dog.heading = Math.atan2(dog.position.x-p.position.x,dog.position.z-p.position.z);
  cm.keys.boost = cm.keys.forward = 1;
  const before = dog.stamina.left;
  for (let i=0; i<24; ++i) dog.update(.025);
  assert.ok(dog.speed > 7 && dog.stamina.running && dog.stamina.left < before,
    'Zoomies after a crash (' + dog.owner.state + ', ' + dog.speed + ' m/s)');
  assert.ok(dog.owner.loose && !dog.owner.grip());
  cm.keys.boost = cm.keys.forward = 0;
  for (let i=0; i<400 && !dog.owner.led; ++i) dog.update(.025);
  assert.ok(dog.owner.led && dog.owner.canReach(), 'the handler catches up after the dog stops');

  // A parachute can interrupt the rider's tumble. Without a get-up
  // animation, a soft touchdown still has to return control to the dog.
  bike.position.y = 20;
  bike.leanPivot.position.copy(bike.position);
  dog.board('cyclist');
  cm.setMode('cyclist');
  cm.resolveHorizontalCollision = () => {};
  cm.throwRider(18);
  cm.updatePerson(.03);
  ride.update(.03);
  cs.setCameraPreset('pov',true);
  cs.update(.03,0);
  assert.ok(cm.viewInside && camera.position.distanceTo(dog.position) < 1);
  dog.drawDogs({ submit: d => assert.ok(d !== dog.rig,'hide the dog in its own POV') });
  assert.ok(!ride.pack.wear.visible && ride.pack.base.visible);
  cs.release();
  cm.keys.up = 1;
  cm.updatePerson(.03);
  assert.ok(p.chute?.pulled && !p.fallen);
  cm.keys.up = 0;
  for (let i=0; i<300 && p.chute; ++i) {
    cm.updatePerson(.025);
    if (dog.riding) ride.update(.025);
  }
  assert.ok(!p.fallen && !p.chute && !dog.riding && cm.activeMode === 'dog');
  assert.ok(dog.owner.loose && !dog.owner.grip());

  // A second impact with a wall deflects the airborne dog. Its snout
  // should clear the wall and its new velocity point away from it.
  const resolve = cm.dogContact;
  cm.dogContact = (at,radius) => { at.z = Math.min(118-radius,at.z); };
  dog.position.set(0,1,117.3);
  dog.heading = 0;
  dog.riding = dog.airborne = true;
  dog.vy = 2; dog.speed = 20;
  dog.advance(.08,9.81);
  assert.ok(dog.position.z < 118-.62*dog.rig.breed.scale && Math.cos(dog.heading) < 0 && dog.speed < 3);
  cm.dogContact = resolve;
  dog.riding = dog.airborne = false;
  for (const level of [.91,2]) {
    setPools({ wet: () => ({level}) });
    k.position.y = level;
    dog.board('kayak');
    cm.setMode('kayak');
    cm.setMode('dog');
    assert.ok(dog.swim && dog.position.y === level);
    assert.equal(p.swimming,level > 1.3);
    assert.ok(Math.hypot(p.position.x-dog.position.x,p.position.z-dog.position.z) > 1,
      'The dog clears a wading or swimming handler on dismount');
    assert.equal(dog.interaction,'Ride in kayak');
    setPools(null);
  }
  dog.board('kayak');
  cm.setMode('kayak');
  cm.setMode('person');
  assert.ok(!dog.active && !dog.riding && !ride.kit.base.visible);
}

// Exercise the real dog bones and cockpit cross sections at rest, at speed
// and after braking. Keep the crown inside the roof and the muzzle outside
// the passenger window. Use the actual seat and sill of each body style.
const { dog: rider, car } = setup();
const d = rider.rig, ride = rider.passenger;
car.position.set(0,0,0);
let cabins = 0;
for (const spec of Object.values(BODY_SPECS)) {
  if (!spec.cabin) continue;
  cabins++;
  cockpit(car,spec);
  const cp = car.cockpit, shape = cp.panels.shape;
  for (let j = 0; j < breeds.length; j++) {
    dressAs(d,j);
    rider.breedChanged();
    car.speed = 0;
    ride.board(car);
    ride.phase = 1;
    const label = spec.name + ' / ' + d.breed.name;
    for (let tick = 0; tick < 110; tick++) {
      car.speed = tick >= 20 && tick < 76 ? 11 : 0;
      ride.update(.04);
      const crown = v(0, d.breed.pointed ? .927 : d.breed.curly ? .868 : .84, .375).applyMatrix4(d.head);
      const section = shape.cabin(crown.z);
      if (Math.abs(crown.x) < section.railX + .06) {
        assert.ok(shape.cabinTop(section,crown.x) > crown.y, 'Roof clearance, ' + label);
      }
      if (tick === 19 || tick === 109) assert.ok(ride.out < .01, 'Sitting, ' + label);
      if (tick === 70) {
        const ear = v(0,.765,.36).applyMatrix4(d.head);
        const nose = v(0,.716,.564).applyMatrix4(d.head);
        assert.ok(cp.open > .99 && ride.out > .98, 'Open window, ' + label);
        assert.ok(-nose.x > ride.width && -ear.x > ride.width, 'Out the window, ' + label);
        assert.ok(ear.z > spec.doors[1] && ear.z < spec.doors[0], 'Front seat, ' + label);
      }
    }
    ride.stop();
    assert.equal(car.dogPassenger, null);
    assert.equal(cp.open, 0);
  }
}
assert.ok(cabins > 0);

// At touchdown the dog should see the handler reach down first. The
// line grows from the leash hand to the collar as the clip goes on.
function checkReclip(cm, dog) {
  cm.resetInput();
  const o = dog.owner, h = o.human;
  assert.ok(!o.led && !o.grip() && !h.rig.leash, 'free on touchdown');
  let reached = false, fastening = false;
  for (let i = 0; i < 160 && !o.led; i++) {
    dog.update(.025);
    h.rig.update(.025, h.position.x, h.position.z, h.heading, dog.ground);
    const hand = o.grip();
    if (o.pose.kneel > .9 && hand && hand.distanceTo(dog.rig.snap) < .08) reached = true;
    if (o.clip > 0 && o.clip < 1) {
      assert.ok(hand && o.canReach() && h.rig.leash === o.side);
      fastening = true;
    }
  }
  assert.ok(reached && fastening && o.led && o.grip(), 'kneel, fasten and stand up with the leash');
  assert.ok(!o.pose.kneel && !o.pose.target && o.clip === 1);
}

const { normalizeDog } = await import('../../Web/js/dog-looks.js');
// F starts on the driver's floor. No overhead deck should capture the
// handler, the dog or a returning passenger, including on the first tick.
{
  const {buildParkingStructures} = await import('../../Web/js/parking-structures.js');
  const {groundHeight} = await import('../../Web/js/terrain.js');
  const garage = await buildParkingStructures(new THREE.Group());
  const floors = new Set();
  for (const stall of garage.stalls) {
    // Thompson Street, within the rows on either side of the ramp.
    const {x,z,yaw} = stall;
    if (Math.hypot(x-390.46,z-455.22)>35) continue;
    const y = groundHeight(x,z) + stall.y;
    const floor = !stall.deck ? 'ground' : garage.ceiling(x,z,y) < Infinity ? 'inside' : 'roof';
    if (floors.has(floor)) continue;
    for (const mode of ['dog','person']) {
      const {cm, dog, car, p} = setup();
      delete cm.getGroundHeight;
      delete cm.personFloor;
      delete cm.nearColliders;
      cm.parking = garage;
      cm.colliders = garage.colliders;
      cm.doorClearance = () => 0;
      cockpit(car,BODY_SPECS.sedan);
      car.cockpit.seat = {position:v(.36,.42,.28)};
      car.position.set(x,y,z);
      car.heading = yaw;
      car.wheels = [];
      p.position.copy(car.position);
      dog.setFamily(normalizeDog({base:'Dolly'}));
      cm.setMode(mode);
      dog.board('car',true);
      cm.setMode('car');
      const choice = cm.enterOrExit();
      assert(choice?.exit);
      cm.setMode(dog.exitMode,choice.exit);
      assert.equal(cm.activeMode,mode);
      const sameLevel = () => {
        assert(Math.abs(dog.position.y-y)<1.2 && Math.abs(p.position.y-y)<1.2, mode+' on '+floor);
        assert(dog.position.distanceTo(p.position)<2.5 && dog.owner.led);
      };
      sameLevel();
      for (let i=0; i<60; i++) dog.update(.025);
      sameLevel();
    }
    floors.add(floor);
  }
  assert.deepEqual(floors,new Set(['ground','inside','roof']));
}

// F on a jump uses the ordinary car exit. Both occupants leave, and a
// soft landing or a tumble returns control to whoever boarded the car.
for (const who of ['park','dog','human']) for (const pull of [false,true]) {
  const { cm, dog, car, p } = setup(), ride = dog.companion;
  cm.resolveHorizontalCollision = noop;
  cm.doorClearance = () => 0; // compact cabin fixture has no swinging door mesh
  p.cameraTargetOffset = v();
  p.chaseDistance = p.chaseHeight = 1;
  cockpit(car,BODY_SPECS.supercar);
  if (who === 'park') {
    dog.active = true;
    dog.position.copy(car.position);
    dog.teleported();
  } else dog.setFamily(normalizeDog({base:'Dolly'}));
  if (who !== 'human') cm.setMode('dog');
  dog.board('car',true);
  cm.setMode('car');
  assert.equal(cm.exitJump(),null);
  car.airborne = true;
  car.position.y = 19;
  car.speed = who === 'park' ? 0 : 21;
  car.vy = -1;
  car.train = {v:12};
  assert.equal(cm.exitJump(),null);
  car.train = null;
  assert.equal(cm.exitJump(),'thrown');
  assert.equal(cm.enterOrExit(null,null,true),null);
  assert.ok(car.dogPassenger && !ride.inCrash && dog.riding);
  const choice = cm.enterOrExit();
  assert.equal(choice.jump,'thrown');
  cm.setMode(choice.mode);
  cm.bailOut(choice.jump);
  assert.ok(!car.dogPassenger && car.coasting && ride.inCrash && p.fallen);
  let canopy = false;
  for (let i=0; i<500 && dog.riding; i++) {
    cm.keys.up = +(pull && i===6);
    cm.updatePerson(.025);
    if (dog.riding) ride.update(.025);
    if (!i) {
      assert.ok(dog.airborne && dog.position.y > 18 && cm.canParachute());
      assert.ok(dog.position.x < car.position.x && p.position.x > car.position.x);
    }
    if (ride.air?.canopy?.visible) {
      assert.ok(!dog.owner.grip() && !p.rig.leash);
      canopy = true;
    }
  }
  assert.equal(canopy,pull);
  if (pull) checkReclip(cm, dog);
  assert.equal(cm.activeMode,who === 'human' ? 'person' : 'dog');
  assert.ok(dog.active && !dog.riding && !p.chute && !p.fallen && !ride.flightKit?.canopy?.visible);
}

// A human-controlled walk must wait for dry, clear ground too. A
// change of control mid-reach must not instantly finish the animation.
{
  const { cm, dog, p } = setup();
  dog.setFamily(normalizeDog({base:'Abby'}));
  const owner = dog.owner;
  p.position.set(35,0,121);
  dog.position.set(34.25,0,121);
  dog.teleported(true);
  p.swimming = true;
  owner.afterLanding(true);
  dog.handOver(true);
  for (let i = 0; i < 50; i++) dog.update(.025);
  assert.ok(!owner.grip() && !owner.led && !owner.pose.kneel);
  p.swimming = false;
  const fence = {solid:true,minX:34.53,maxX:34.6,minZ:120,maxZ:122,maxY:2};
  cm.nearColliders = () => [fence];
  for (let i = 0; i < 50; i++) dog.update(.025);
  assert.ok(!owner.grip() && !owner.led && !owner.canReach());
  cm.nearColliders = () => [];
  p.speed = 6;
  for (let i = 0; i < 50; i++) {
    p.position.z += p.speed*.025;
    dog.update(.025);
    assert.ok(!owner.grip() && !owner.pose.kneel, 'no crouching during a sprint');
  }
  p.speed = 0;
  for (let i = 0; i < 80 && !owner.clip; i++) dog.update(.025);
  const clip = owner.clip;
  assert.ok(clip > 0 && clip < 1);
  cm.setMode('dog');
  assert.equal(owner.clip,clip);
  for (let i = 0; i < 60; i++) dog.update(.025);
  assert.ok(owner.led && owner.grip());
  for (const site of DOG_PARKS) {
    dog.position.set(site.x,0,site.z);
    dog.teleported();
    owner.afterLanding(true);
    for (let i = 0; i < 50; i++) dog.update(.025);
    assert.ok(owner.playing && !owner.grip() && !owner.pose.kneel);
  }
}

// Aircraft seats, release and canopy controls use the real character
// rigs, shared parachute meshes and the same F interaction as a car.
{
  const { cm, p, dog } = setup(), ride = dog.companion;
  const h = cm.entities.helicopter = { type:'helicopter', craft:'helicopter',
    position:v(-40,0,105), heading:0, mesh:new THREE.Group(), tiltPivot:new THREE.Group(),
    speed:0, verticalSpeed:0, leftEmpty:true };
  h.mesh.add(h.tiltPivot);
  ride.material = buildDogParks(cm.scene,[]).hardwareMaterial;
  cm.helicopterFloor = () => 0;
  cm.resolveHorizontalCollision = () => {};
  p.cameraTargetOffset = v(0,1,0);
  p.chaseDistance = 3;
  p.chaseHeight = 1;
  const canopy = cm.parachute();
  cm.setMode('dog');
  dog.active = true;
  dog.position.copy(h.position);
  dog.teleported();
  assert.equal(dog.interaction,'Ride in helicopter');
  const pad = { kind:'plane', x:-40,z:105,d:.5,i:6 };
  h.position.z += 20;
  cm.airport = { nearest: () => pad };
  assert.equal(cm.enterOrExit(null,null,true).pad,pad);
  assert.equal(dog.interaction,'Ride in plane');
  cm.airport = null;
  h.position.z -= 20;
  assert(!cm.enterOrExit().pad);
  const head = v(), inv = new THREE.Matrix4();
  for (const b of breeds) {
    dressAs(dog.rig,b.index);
    dog.breedChanged();
    for (const craft of ['helicopter','plane']) {
      h.craft = craft;
      h.position.set(-40,0,105);
      dog.board('helicopter');
      cm.setMode('helicopter');
      h.mesh.position.copy(h.position);
      h.tiltPivot.rotation.set(.21,.55,-.29);
      dog.afterPose(.03);
      const flight = ride.air;
      assert(dog.riding && h.dogRider && !flight.gear.wear);
      head.set(0,.75,.48).applyMatrix4(dog.rig.head).applyMatrix4(inv.copy(h.tiltPivot.matrixWorld).invert());
      assert(head.x < (craft === 'plane' ? -.55 : -1.08), b.name+' head outside '+craft);
      assert(head.y > (craft === 'plane' ? 2.09 : 1.08) && head.y < (craft === 'plane' ? 2.52 : 1.75));
      assert(!cm.enterOrExit(null,null,true));
      assert.equal(cm.enterOrExit().mode,'person');
      cm.setMode('dog');
      assert(!dog.riding && !h.dogRider && !flight.gear.base.visible);
    }
  }
  // The Big House has one enclosing footprint. It is a wall to a
  // dog on the street, but cannot squeeze the two parachutists
  // together or eject either of them once inside the bowl.
  const { STADIUM:{cx,cz} } = await import('../../Web/js/stadium-shape.js');
  const stadium = {stadium:true,minX:cx-110,maxX:cx+110,minZ:cz-140,maxZ:cz+140,maxY:45};
  cm.nearColliders = () => [stadium];
  for (const craft of ['helicopter','plane']) {
    h.craft = craft;
    if (craft === 'helicopter') h.position.set(cx,52,cz);
    else h.position.set(-40,52,105);
    h.speed = 13;
    dog.board('helicopter');
    cm.setMode('helicopter');
    const flight = ride.air;
    cm.keys.up = 1;
    const exit = cm.enterOrExit();
    assert.equal(exit.jump,'chute');
    cm.setMode(exit.mode);
    cm.bailOut(exit.jump);
    assert(dog.active && !h.dogRider && p.chute && flight.diving);
    // A screen tap can start and finish between two animation frames.
    // Keep the helicopter's held ascend test and use taps on the plane.
    const touch = craft === 'plane';
    cm.resetInput();
    let opened = false, folded = false;
    for (let i=0; i<740 && p.chute; i++) {
      const press = i === 30 || i === 92 || i === 122;
      if (!touch) cm.keys.up = +(i < 24 || press);
      else if (press) {
        cm.setTouchInput('up', 1);
        cm.setTouchInput('up', 0);
      }
      cm.keys.left = +(i >= 30 && i < 88);
      cm.updateChute(1/60);
      dog.afterPose(1/60);
      if (!p.chute) break;
      if (press) assert.equal(p.chute.pulled, i !== 92, craft + ' missed canopy press at ' + i);
      assert.equal(!!flight.canopy?.visible,canopy.visible);
      assert.ok(!dog.owner.grip() && !p.rig.leash);
      if (i < 30) assert(!canopy.visible, 'climbing is not a pull');
      if (i === 121) folded = !canopy.visible;
      if (p.chute.open === 1) {
        assert.equal(flight.canopy.children[0].geometry,canopy.children[0].geometry);
        assert(flight.canopy.scale.x < .5 && flight.canopy !== canopy);
        if (p.position.y > 8) assert(dog.position.distanceTo(p.position)>4.25);
        if (i > 122) opened = true;
      }
    }
    assert(opened && folded);
    assert(!flight.canopy.visible && !flight.gear.base.visible);
    assert(dog.active && !dog.riding && !p.chute && cm.activeMode === 'dog');
    checkReclip(cm, dog);
    assert(dog.owner.distance > .65 && dog.owner.distance < 2.7);
    assert.equal(dog.rig.breed.index,breeds.at(-1).index);
    if (craft === 'helicopter') {
      const pos = dog.position.clone();
      dog.advance(1/60,17);
      assert(dog.position.distanceTo(pos) < .01);
      assert.equal(cm.dogSight(pos,v(pos.x,pos.y+1,pos.z+4)),1);
      // A solid post inside the footprint still stops both dog and lens.
      const post = {solid:true,minX:pos.x-.2,maxX:pos.x+.2,minZ:pos.z+1.5,maxZ:pos.z+1.9,maxY:3};
      cm.nearColliders = () => [stadium,post];
      assert.equal(cm.dogContact(v(pos.x,pos.y,pos.z+1.6),.3,.75,true),post);
      assert(cm.dogSight(pos,v(pos.x,pos.y+1,pos.z+4)) < .5);
      // In Graffiti Alley, orbit very close to a shop window. An
      // extended arm can't use its old 10.6% minimum behind the glass.
      post.minZ=pos.z+.19;
      post.maxZ=pos.z+.95;
      for (const span of [1.5, 4, 11]) {
        const k=cm.dogSight(pos,v(pos.x,pos.y+1.5,pos.z+span));
        assert(k>0 && k*span<.1, 'lens on the sidewalk side of the window');
      }
    }
  }
  h.position.set(-40,2,105);
  dog.board('helicopter');
  cm.setMode('helicopter');
  const exit = cm.enterOrExit();
  assert.equal(exit.jump,'drop');
  cm.setMode(exit.mode);
  cm.bailOut(exit.jump);
  dog.afterPose(.03);
  assert(!p.chute && !ride.air.canopy.visible && dog.riding);
  p.position.y = 0; p.grounded = true;
  dog.afterPose(.03);
  assert.equal(cm.activeMode,'dog');
  assert(dog.owner.led && !dog.riding);
}

let bytes = 0;
for (const family of new Set(breeds.map(b => b.family))) {
  for (const fine of [true,false]) {
    const mesh = dogModel(family,fine);
    const count = mesh.attributes.position.count;
    const {groom,skin,position} = mesh.attributes;
    assert.equal(groom.count,count);
    const dyes = new Set();
    let trimmed = 0, roots = 0, collarLow = 1, collarHigh = 0;
    for (let i=0; i<count; i++) {
      const at = i*4;
      const length = Math.hypot(groom.array[at],groom.array[at+1],groom.array[at+2])/4000;
      const joint = skin.array[at], dye = groom.array[at+3];
      if (dye) {
        dyes.add(dye);
        if (dye <= 2) assert.equal(dye,position.getX(i)>0 ? 1 : 2,'separate left and right irises');
        else assert.equal(dye,position.getY(i)<.3 ? 3 : 4,'boot or barrette dye');
        assert.equal(skin.array[at+3],0);
      }
      if (length>0) ++trimmed;
      if (skin.array[at+3]===0) assert.equal(length,0,'a haircut cannot move gear or eyes');
      if (family==='hound' && (joint===HEAD || joint===EAR || joint===EAR+1) && position.getY(i)>.775)
        assert(length<.003,'keep the ear roots attached to the head');
      if (joint===BODY && mesh.attributes.coat.getW(i)>.8) {
        assert.equal(skin.array[at+1],HEAD);
        const weight = skin.getZ(i);
        collarLow = Math.min(collarLow,weight);
        collarHigh = Math.max(collarHigh,weight);
        if (position.getY(i)>.685) assert.ok(weight>.7,'the back of the collar stays on the nape');
        if (position.getY(i)<.59) assert.ok(weight<.1,'the front rests on the chest');
      }
      if (joint===BODY && skin.array[at+1]===TAIL && skin.array[at+2]>0) ++roots;
      if (joint>=TAIL && joint<LEG && family==='hound') {
        const r = Math.hypot(position.getX(i),position.getY(i)-.547);
        assert(length<=r*.33,'trimming the tail must preserve its core');
      }
    }
    assert.deepEqual(dyes,new Set([1,2,3,4]));
    assert.ok(collarLow<.1 && collarHigh>.85,'both collar edges are present');
    assert(trimmed>0 && roots>=5,'a blended tail root travels with the hips');
    {
      const {skin,cut} = mesh.attributes;
      const parts = new Set();
      for (let i=0; i<count; i++) if (cut.getW(i)===-1) {
        const [a,b] = skin.array.subarray(i*4,i*4+2);
        if (a===HEAD && b!==HEAD) parts.add(b);
        if (a>=LEG) parts.add(a);
      }
      for (const ear of [EAR,EAR+1]) assert(parts.has(ear),'barrette follows its ear');
      for (let i=0; i<4; i++) {
        assert(parts.has(LEG+i*4+2),'boot cuff follows the ankle');
        assert(parts.has(LEG+i*4+3),'sole follows the paw');
      }
    }
    assert.ok(count && mesh.index.array.every(i => i < count));
    bytes += mesh.index.array.byteLength;
    for (const attr of Object.values(mesh.attributes)) {
      assert.equal(attr.count,count);
      assert.ok(attr.array.every(Number.isFinite));
      bytes += attr.array.byteLength;
    }
  }
}
console.log('Dog Mode passed for', DOG_PARKS.length, 'parks,', playable.size, 'dogs and', cabins, 'cabins,', bytes, 'bytes of shared geometry.');
