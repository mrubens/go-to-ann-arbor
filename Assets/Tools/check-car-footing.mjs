// Run with node Assets/Tools/check-car-footing.mjs. Exercise the actual
// controls, including the second half of the frame when traffic advances.
import assert from 'node:assert/strict';
import {setup,v} from './dog-fixture.mjs';
const {normalizeDog} = await import('../../Web/js/dog-looks.js');
const {BODY_SPECS,buildCarGeometry,buildCarProxyGeometry} = await import('../../Web/js/cars.js');
const {rollbackDeck} = await import('../../Web/js/trailers.js');
const THREE = await import('three/webgpu');
globalThis.__menorahWatch?.unref();

const close = (a,b,epsilon=.001) => assert.ok(Math.abs(a-b)<epsilon, a+' vs '+b);
const styles = Object.values(BODY_SPECS).filter(s=>s.cabin);
const flat = () => 0;

// Raycast the drawn models, including the proxy. A closed tail cover
// or a wheel arch spanning the whole truck would swallow a rider's feet.
for (const s of styles) if (s.bed) {
  const b = s.bed;
  for (const geo of [buildCarGeometry(s),buildCarGeometry(s,false,true),buildCarProxyGeometry(s)]) {
    const mesh = new THREE.Mesh(geo,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
    for (const x of [-.48,0,.46]) for (const z of [b.rear+.18,-s.wheelZ,b.front-.16]) {
      const hit = new THREE.Raycaster(v(x,3,z),v(0,-1,0)).intersectObject(mesh)[0];
      close(hit.point.y,b.floor,.012);
    }
  }
}

function player(name,x,z,heading,dt=1/30) {
  const {cm,p,car,dog} = setup();
  cm.traffic = dog.traffic;
  const list = [];
  cm.nearColliders = () => list;
  delete cm.personFloor;
  p.cameraTargetOffset = v();
  p.chaseDistance = p.chaseHeight = 2;
  p.position.set(x,0,z);
  p.heading = heading;
  p.rig.reset(x,z,heading,flat);
  if (name) {
    dog.setFamily(normalizeDog({base:name}));
    cm.setMode('dog');
    p.position.x -= 2;
    dog.heading = heading;
    dog.position.set(x,0,z);
    dog.teleported(true);
  }
  const e = name ? dog : p;
  const keys = cm.keys;
  const tick = () => {
    if (name) dog.update(dt);
    else {
      cm.updatePerson(dt);
      if (e.footing.vault.active) e.footing.vault.human(e);
      else p.rig.update(dt,e.position.x,e.position.z,e.heading,(cm,x,z)=>cm.personFloor(x,z),cm,
        e.jumping ? Math.max(.006,e.position.y) : 0);
    }
  };
  function jump(walk=true) {
    keys.up = 1;
    keys.forward = +walk;
    tick();
    keys.up = 0;
    keys.forward = 0;
  }
  function wait(s) { for (let t=0;t<s;t+=dt) tick(); }
  function own(s) {
    cm.carLook = {kind:s.name};
    car.position.set(0,0,0);
    car.cockpit = {layout:{}};
    car.boxL = (s.zFront-s.zRear)/2;
    return car;
  }
  return {cm,p,e,keys,list,own,tick,wait,jump};
}

// Walk up the same rollback after getting out and when it is in traffic.
// Holding forward must work without a jump, a vault or a second key press.
for (const name of [null,'Dolly','Abby']) for (const kind of ['own','parked','traffic']) for (const sprint of [0,1]) {
  const dt = sprint ? 1/24 : 1/60, yaw = .63;
  const sn = Math.sin(yaw), cs = Math.cos(yaw);
  const a = player(name,-8*sn,-8*cs,yaw,dt), {cm,e,keys} = a;
  const dog = cm.dog;
  if (!name) {
    dog.setFamily(normalizeDog({base:'Dolly'}));
    dog.position.copy(e.position).add(v(.83*cs,0,-.83*sn));
    dog.heading = yaw;
    dog.teleported(true);
  }
  const tick = () => { a.tick(); if (!name) dog.update(dt); };
  const moving = kind==='traffic';
  const truck = kind==='own' ? cm.entities.car : {x:0,y:0,z:0,yaw,kind:'rollback'};
  if (kind==='parked') cm.truckRigs = {rollbacks:[truck]};
  else if (moving) {
    Object.assign(truck,{bodyType:'rollback',edge:{},_gy:0,half:5.75,halfWidth:1.25});
    cm.traffic.vehicles.push(truck);
    cm.traffic.rollbacks = () => [{car:truck}];
  } else {
    Object.assign(truck,{special:'rollback',machine:'rollback',boxW:1.25,boxL:5.75,heading:yaw});
    truck.position.set(0,0,0);
    cm.carLook = {kind:'rollback'};
  }
  // A tree was pulling Dolly sideways off the tail at Research Park.
  if (name && sprint) dog.nose.update = () => { dog.nose.tug = -.44; };
  const along = () => e.position.x*sn + e.position.z*cs;
  keys.forward = 1;
  keys.boost = sprint;
  let highest = 0;
  for (let i=0;i<7/dt && along()<1.8;i++) {
    tick();
    assert.ok(!e.footing.vault.active && !e.airborne && !e.jumping,'run continuously up the ramp');
    if (along() > -5.6) close(e.position.y,rollbackDeck(along()),.075);
    if (name && e.footing.support) assert.ok(dog.owner.distance<3.5,'a sprint keeps the leash in reach');
    highest = Math.max(highest,e.position.y);
  }
  assert.ok(highest>2.72, `${name || 'Human'} reached ${highest} at ${along()} on ${kind} truck`);
  const f = e.footing;
  assert.ok(f.support===truck,'stand at the top');
  assert.ok(!f.hold && e.speed>1,'carry speed past the lip');
  const mate = name ? cm.entities.person : dog;
  if (!sprint || name) {
    assert.ok(mate.footing?.support===truck && dog.owner.led,'walk up together '+kind+' '+name);
    assert.ok(!mate.footing.vault.active,'the follower walks too');
  }
  keys.forward = keys.boost = 0;
  e.speed = 0;
  if (moving) {
    cm.poseCharacters = () => {};
    const x=f.u, z=f.w;
    for(let i=0;i<.7/dt;i++) {
      tick();
      truck.yaw += dt*.47;
      truck.x += dt*Math.sin(truck.yaw)*5;
      truck.z += dt*Math.cos(truck.yaw)*5;
      f.afterTraffic(dt);
      close(f.frame.across(e.position),x);
      close(f.frame.along(e.position),z);
      close(e.position.y,rollbackDeck(z));
    }
  }
  if (kind==='parked' && sprint) {
    // No invisible rail or snap to the pavement at the high edge.
    dog.nose.tug = 0;
    e.heading = yaw+Math.PI/2;
    keys.forward = 1;
    for (let i=0;i<2/dt && f.support;i++) tick();
    assert.ok(!f.support && e.position.y>2.5 && (e.airborne || e.jumping),'fall off the side from deck height');
    for (let i=0;i<1.5/dt;i++) tick();
    assert.ok(!f.riding && !e.airborne && !e.jumping && e.position.y<.1,'land beside the truck');
    assert.ok(!mate.footing?.riding && !mate.footing?.drop && mate.position.y<.12,'both return to the ground');
    continue;
  }
  keys.backward = 1;
  for (let i=0;i<9/dt && f.support;i++) tick();
  assert.ok(!f.support && e.position.y<.22,'step back down to the road');
}

function parked(s) {
  const x=0,z=0,yaw=0,g=0;
  const car = {x,z,yaw,g,kind:s.name};
  const hx=.95, hz=(s.zFront-s.zRear)/2, cz=(s.zFront+s.zRear)/2;
  car.collider = { minX:-hx,maxX:hx,minY:0,maxY:1.6,minZ:s.zRear,maxZ:s.zFront,
    obb:{cx:0,cz,cs:1,sn:0,hx,hz},parked:car };
  return car;
}

for (const s of styles) for (const name of [null,'Dolly','Abby']) {
  for (const bed of (s.bed ? [false,true] : [false])) {
    const sign = bed ? -1 : 1;
    const z = (bed ? s.zRear : s.zFront)+sign*.67;
    const a = player(name,0,z,bed ? 0 : Math.PI);
    const {e} = a;
    const car = a.own(s);
    a.jump();
    assert.ok(e.footing.vault.active,s.name);
    let touched = false;
    for (let i=0;i<41;i++) {
      a.tick();
      assert.ok(e.rig.pose.every(Number.isFinite));
      const f = e.footing;
      if (!f.vault.active) continue;
      const target = f.vault.lip;
      if (name) touched ||= Math.abs(e.rig.paws[0].p.y-target)<.035;
      else touched ||= Math.abs(e.rig.handAt(0,v()).y-target)<.14;
    }
    assert.ok(touched,'clear the lip with hands or paws on '+s.name+' '+(name || 'human'));
    assert.equal(e.footing.support,car,s.name+' landing');
    assert.equal(e.footing.deck===s.bed,bed);
    const spot = e.position.clone();
    a.wait(.35);
    close(e.position.distanceTo(spot),0);
    if (bed) close(e.position.y,s.bed.floor,.01);
    // Turn and jump back off. A jump must clear the lip even from rest.
    e.heading = bed ? Math.PI : 0;
    a.jump(); a.keys.forward = 1;
    a.wait(1.36);
    assert.equal(e.footing.support,null,s.name+' dismount');
    assert.ok(sign*(e.position.z-z)>-.44,s.name+' exit');
    close(e.position.y,0);
  }
}

const truck = BODY_SPECS.pickup;
const gate = { minX:-2,maxX:2,minZ:-.05,maxZ:.05,minY:-.15,maxY:1.46,
  obb:{cx:0,cz:0,hx:2,hz:.05,cs:1,sn:0},thin:true,dogFence:true };
const wall = {minX:-2,maxX:2,minZ:.55,maxZ:1,minY:-.5,maxY:2,thin:true};
for (const name of [null,'Dolly','Abby']) {
  // No automatic step through parked sheet metal. A load must leave
  // the bed before a second jump can end on the floor.
  const a = player(name,0,truck.zRear-.83,0);
  const car = parked(truck);
  a.list.push(car.collider);
  a.keys.forward = 1;
  a.wait(.8);
  assert.ok(a.e.position.z<truck.zRear);
  car.cargo = 5;
  a.jump();
  assert.equal(a.e.footing.vault.active,false);
  a.wait(1.2);
  assert.equal(a.e.footing.support,null);
  car.cargoOn = false;
  a.jump();
  a.wait(1.3);
  assert.equal(a.e.footing.support,car);
  car.gone = true;
  car.collider.maxY = -Infinity;
  a.wait(.87);
  assert.equal(a.e.footing.support,null);
  close(a.e.position.y,0);

  // A complete tap can arrive between frames on a phone.
  const tap = player(name,0,truck.zRear-.77,0,1/20);
  const target = tap.own(truck);
  tap.cm.resetInput();
  tap.cm.setTouchInput('up',true);
  tap.cm.setTouchInput('up',false);
  tap.wait(1.5);
  assert.equal(tap.e.footing.support,target,'short touch jump');
  tap.cm.teleportActiveTo(3,9);
  assert.equal(tap.e.footing.support,null);
  assert.equal(tap.e.footing.over,null);

  // The far side is open, but reaching the rail through a wall would
  // bypass collision for the entire approach.
  for (const bed of [true,false]) {
    const edge = bed ? truck.zRear : 0;
    const blocked = player(name,0,edge-1.1,0);
    if (bed) blocked.own(truck);
    else blocked.list.push(gate);
    blocked.list.push({...wall,minZ:edge-.51,maxZ:edge-.39});
    blocked.jump();
    assert.equal(blocked.e.footing.vault.active,false,'blocked approach');
  }

  // Only tagged fences, from the side, with a clear landing.
  for (const c of [gate,{...gate,dogFence:false,yardFence:true}]) {
    const b = player(name,0,-.68,0);
    b.list.push(c,wall);
    b.jump();
    assert.equal(b.e.footing.vault.active,false,'blocked landing');
    b.wait(1.16);
    b.list.pop();
    b.jump();
    b.wait(1.52);
    assert.ok(b.e.position.z>.69,'crossed clear fence');
    assert.equal(b.e.footing.support,null);
    close(b.e.position.y,0);
    if (name) assert.equal(b.e.owner.clip,0,'never reattach a lead through a fence');
  }
  if (name) {
    const high = player(name,0,-.68,0);
    high.list.push({...gate,maxY:1.82,dogFence:false,yardFence:true});
    high.jump();
    assert.equal(high.e.footing.vault.active,false,'six-foot privacy fence');
  }
  // A run-up is still a free jump, with no mantle or forced heading.
  for (const s of [truck,BODY_SPECS.supercar]) {
    const z = s.bed ? s.zRear-2.2 : s.zFront+2.2;
    const run = player(name,0,z,s.bed ? 0 : Math.PI);
    const parked = run.own(s);
    run.e.speed = name ? 9.2 : 8.2;
    run.keys.forward = run.keys.up = run.keys.boost = 1;
    run.tick();
    assert.equal(run.e.footing.vault.active,false);
    run.keys.up = 0;
    run.wait(1.34);
    assert.equal(run.e.footing.support,parked,s.name+' sprinting jump');
  }
  const bare = player(name,0,-.68,0);
  bare.list.push({...gate,dogFence:false});
  bare.jump();
  assert.equal(bare.e.footing.vault.active,false);
  if (!name) {
    bare.wait(.5);
    assert.ok(bare.e.position.y<.96,'ordinary jump has original height');
  }

  for (const dt of [1/60,1/20]) for (const bed of [true,false]) {
    // The vehicle moves after the player each frame, just as it does on a street.
    const s = bed ? BODY_SPECS.evpickup : BODY_SPECS.wagon;
    const z = bed ? -1.91 : 1.57;
    const {cm,e,tick,jump,keys} = player(name,-1.72,z,Math.PI/2,dt);
    const v = {edge:{},bodyType:s.name,x:0,z:0,_gy:0,speed:1.6,half:2.8,halfWidth:.96,yaw:0};
    cm.traffic.vehicles.push(v);
    cm.poseCharacters = () => {};
    jump();
    const f = e.footing;
    let u, w;
    for (let i=0;i<5/dt;i++) {
      tick();
      v.yaw += dt*.42;
      v.speed = Math.min(v.speed+dt*2.4,11);
      v.x += dt*Math.sin(v.yaw)*v.speed;
      v.z += dt*Math.cos(v.yaw)*v.speed;
      v._gy += dt*.04;
      if (f.riding) f.afterTraffic(dt);
      if (i*dt<1.35) continue;
      assert.equal(f.support,v,'keep contact on a turn');
      const dx = e.position.x-v.x,dz = e.position.z-v.z;
      const side = dx*Math.cos(v.yaw)-dz*Math.sin(v.yaw);
      const along = dx*Math.sin(v.yaw)+dz*Math.cos(v.yaw);
      close(side,u ??= side);
      close(along,w ??= along);
      close(Math.cos(e.heading-v.yaw),0);
      if (name) {
        assert.equal(e.owner.clip,1);
        assert.equal(e.owner.human.footing?.support,v,'handler rides with the dog');
        assert.ok(e.owner.distance>.45 && e.owner.distance<1.8,'stand side by side');
        if (i*dt>2.1) assert.ok(e.rig.speed<.05,'rest while riding');
      }
    }
    keys.up = 1; keys.forward = 1;
    for (let i=0;i<.21/dt;i++) tick();
    assert.equal(f.support,null);
    assert.ok(Math.hypot(f.coastX,f.coastZ)>6,'carry launch momentum');
  }
}
// Traffic turns and advances after the dog's fetch update. The ball
// must match the jaw in the pose submitted for this frame, even at 20 Hz.
for (const [name,dt] of [['Pickles',1/20],['Abby',1/30],['Dolly',1/60]]) {
  const {cm,e:dog,tick,jump} = player(name,-1.72,1.57,Math.PI/2,dt);
  const car = {edge:{},bodyType:'wagon',x:0,z:0,_gy:0,speed:1.6,half:2.8,halfWidth:.96,yaw:0};
  cm.traffic.vehicles.push(car);
  cm.poseCharacters = () => {};
  const toy = dog.fetch;
  dog.owner.change('loose',true);
  toy.collect(dog.position,toy.walk);
  for (let i=0;i<.32/dt;i++) { tick(); dog.afterPose(dt); }
  assert.ok(toy.carrying);
  jump();
  for (let i=0;i<2.4/dt;i++) {
    tick();
    dog.afterPose(dt);
    car.yaw += dt*.42;
    car.speed = Math.min(car.speed+dt*7,12);
    car.x += dt*Math.sin(car.yaw)*car.speed;
    car.z += dt*Math.cos(car.yaw)*car.speed;
    car._gy += dt*.04;
    const t = toy.t;
    if (dog.footing.riding) dog.footing.afterTraffic(dt);
    assert.ok(toy.carrying);
    assert.equal(toy.t,t,'traffic must not advance the throw a second time');
    const mouth = toy.jaw();
    close(toy.pos.distanceTo(mouth),0);
    close(v().setFromMatrixPosition(toy.ball.matrixWorld).distanceTo(mouth),0);
  }
  assert.equal(dog.footing.support,car);
}

// The player keeps the lead hand on a hood or in an empty pickup bed,
// including the reverse case where the human is the one to jump first.
for (const s of [BODY_SPECS.suv, BODY_SPECS.pickup]) for (const human of [false,true]) {
  const sign = s.bed ? -1 : 1, z = s.bed ? s.zRear-.74 : s.zFront+.68;
  const a = player(human ? null : 'Dolly',0,z,sign>0 ? Math.PI : 0);
  const {cm,p,e} = a, dog = cm.dog, o = dog.owner;
  if (human) {
    dog.setFamily(normalizeDog({base:'Dolly'}));
    dog.position.set(.93,0,z+.31*sign);
    dog.heading = p.heading;
    dog.teleported(true);
  }
  const car = a.own(s);
  const tick = () => {
    a.tick();
    if (human) dog.update(1/30);
    assert.equal(o.clip,1,'lead stays attached during climb and landing');
    assert.ok(o.led && o.grip()?.toArray().every(Number.isFinite));
  };
  a.jump();
  let paws = false, hands = false;
  for (let i=0;i<54;i++) {
    tick();
    hands ||= p.footing?.vault.active;
    paws ||= dog.footing.vault.active;
  }
  assert.ok(hands && paws);
  assert.ok(dog.footing.support===car && p.footing.support===car);
  assert.ok(o.distance>.55 && o.distance<1.25);
  close(dog.position.y,p.position.y,.11);
  cm.setMode(human ? 'dog' : 'person');
  cm.setMode(human ? 'person' : 'dog');
  tick();
  assert.ok(dog.footing.support===car && p.footing.support===car,'keep footing on handoff');
  e.heading = sign>0 ? 0 : Math.PI;
  a.jump();
  a.keys.forward = 1;
  for (let i=0;i<40;i++) tick();
  assert.ok(!p.footing.riding && !dog.footing.riding);
  close(p.position.y,0);
  close(dog.position.y,0);
}

console.log('Car footing passed across '+styles.length+' body styles, pickups, turning traffic and fences.');
