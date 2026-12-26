// Use real dog, walker, park and toy rigs without building the entire city.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const {Color} = await import('three/webgpu');
const {setup} = await import('./dog-fixture.mjs');
const {PersonRig} = await import('../../Web/js/pedestrians.js');
const {buildDogParks} = await import('../../Web/js/dog-parks.js');
const {AvatarProfiles} = await import('../../Web/js/avatar-looks.js');
const {breeds,normalizeDog,familyLook,DOG_EYE_SHAPES} = await import('../../Web/js/dog-looks.js');
const {ParkKit} = await import('../../Web/js/park-equipment.js');
const {DOG_PARKS} = await import('../../Web/js/dog-park-sites.js');
const {dogRig,stepDog,PALETTE} = await import('../../Web/js/dog-stride.js');
const {dressAs,dressDog} = await import('../../Web/js/dog-walking.js');
const {setPools} = await import('../../Web/js/terrain.js');
globalThis.__menorahWatch?.unref();

const memory = {getItem(){return this.data},setItem(k,v){this.data=v},removeItem(){delete this.data}};
const saves = new AvatarProfiles(memory);
assert.equal(saves.dog,null);
const human = saves.playLook;
saves.save(-1,'One',human);
assert(!Object.hasOwn(saves.profiles[0],'dog'));
saves.save(-1,'Two',human,{base:'Abby',name:' Buttons  ',coat:'Chestnut',toy:'disc',leashColor:'#E45ec2',
  eyeShape:'almond',eyeColor:'Honey',splitEyes:true,rightEyeColor:'#5DBAd4',bootColor:'#ff008c',clipColor:'Violet'});
assert.equal(saves.dog.name,'Buttons');
assert.equal(saves.dog.eyeShape,'almond');
assert(saves.dog.clips && saves.dog.boots);
const original = saves.dog;
saves.save(1,'Tess',human);
assert.deepEqual(saves.dog,original);
saves.save(1,'',human,{...original,home:true});
const reloaded = new AvatarProfiles(memory);
assert.deepEqual(reloaded.dog,{...original,home:true});
{
  const family = reloaded.dog, rig = dogRig(5);
  const collar = () => new Color().fromArray(rig.pose,PALETTE*12+12).getHex();
  assert.equal(family.leashColor,'#e45ec2');
  for (const [leashColor,expected] of [['Blue',0x3e77d5],[family.leashColor,0xe45ec2],['#000000',0]]) {
    for (const color of ['#ff0099','#183125']) {
      dressDog(rig,familyLook(normalizeDog({...family,collar:color,leashColor})));
      assert.equal(collar(),parseInt(color.slice(1),16));
      assert.equal(rig.lead,expected);
    }
  }
  for (const leashColor of [undefined,'Match collar','constructor','#oops']) {
    const dog = normalizeDog({...family,collar:'Teal',leashColor});
    assert.equal(dog.leashColor,'Match collar');
    dressDog(rig,familyLook(dog));
    assert.equal(rig.lead,0x128e85);
    assert.equal(collar(),rig.lead);
  }
  const dyes = () => [20,24,28,32].map(offset => new Color().fromArray(rig.pose,PALETTE*12+offset).getHex());
  dressDog(rig,familyLook(family));
  assert.deepEqual(dyes(), [0xb67230,0x5dbad4,0xff008c,0x9157bd]);
  dressDog(rig,familyLook({...family,splitEyes:false}));
  assert.deepEqual(dyes(), [0xb67230,0xb67230,0xff008c,0x9157bd]);
  const contour = () => [23,27,31].map(offset => rig.pose[PALETTE*12+offset]);
  assert.equal(family.eyeShape,'almond');
  for (const [key,,height,tilt,width] of DOG_EYE_SHAPES) {
    const dog = normalizeDog({...family,eyeShape:key});
    assert.equal(dog.eyeShape,key);
    dressDog(rig,familyLook(dog));
    assert.deepEqual(contour(),[height,tilt,width].map(Math.fround));
    assert.deepEqual(dyes(),[0xb67230,0x5dbad4,0xff008c,0x9157bd]);
  }
  for (const eyeShape of [undefined,'constructor','missing',2])
    assert.equal(normalizeDog({base:'Dolly',eyeShape}).eyeShape,'natural');
  // A pooled park dog must not retain the previous dog's expression or dyes.
  dressAs(rig,0);
  assert.equal(rig.lead,collar());
  assert.deepEqual(contour(),[0,0,0]);
  assert.deepEqual(dyes(), [0x79462a,0x79462a,0xabbe43,0x128e85]);
  assert.equal(normalizeDog({...family,eyeColor:'constructor'}).eyeColor,'Brown');
}
reloaded.select(0);
assert.equal(reloaded.dog,null);
assert.equal(normalizeDog({base:'missing'}),null);
assert.equal(normalizeDog({base:'Abby',size:Infinity}).size,56);
assert.equal(normalizeDog({base:'Abby',size:500}).size,100);
assert.equal(normalizeDog({base:'Abby',name:'    '}).name,'Abby');
reloaded.select(1);
reloaded.save(1,'',human,null);
assert.equal(new AvatarProfiles(memory).dog,null);

assert.equal(normalizeDog({base:'Dolly',legs:Infinity,build:null}).legs,0);
const starter = normalizeDog({base:'Dolly'});
assert.deepEqual([starter.size,starter.build,starter.legs,starter.fluff,starter.ears], [76,-100,41,-52,0]);
assert.deepEqual([starter.collar,starter.coat,starter.markings], ['Graphite','Original','Original']);
const dolly = familyLook(starter);
assert.equal(Math.round(starter.size*(.62+.389*(dolly.leg-1))),54);
assert.deepEqual(breeds.find(b=>b.dogName==='Dolly'),dolly);
const saved = {...starter,size:88,build:0,legs:0,fluff:0,collar:'Original',home:true};
assert.deepEqual(normalizeDog(saved),saved);
assert(dolly.leg>1.2 && dolly.chest<.7 && dolly.thick<.75);
for (const {dogName:base} of breeds) {
  const normal = familyLook(normalizeDog({base}));
  for (const boots of [true,false]) for (const clips of [true,false]) {
    const dressed = familyLook(normalizeDog({base,boots,clips}));
    assert.equal(dressed.boots,boots);
    assert.equal(dressed.clips,clips);
  }
  const tall = familyLook(normalizeDog({base,build:-100,legs:100,fluff:-100}));
  const sturdy = familyLook(normalizeDog({base,build:100,legs:-100,fluff:100}));
  assert(tall.leg>normal.leg && normal.leg>sturdy.leg && sturdy.leg>=.45 && tall.leg<=1.32);
  assert(tall.chest<=normal.chest && normal.chest<sturdy.chest);
  assert.equal(tall.chest===normal.chest,base==='Dolly');
  assert.equal(tall.scale,sturdy.scale);
  assert.equal(tall.skull,sturdy.skull);
}

function pair(base = 'Abby') {
  const {dog:g,p,cm,notices} = setup();
  const f = g.fetch;
  g.games = {kit:new ParkKit(cm.scene,f)};
  assert(!g.active && !g.following);
  assert(!g.setFamily({...original,home:true}));
  g.setFamily(normalizeDog({base}));
  assert(g.following && g.active);
  assert.equal(g.label,base);
  assert(!g.setFamily(normalizeDog({base})));
  const step = (n=1,dt=.04) => {
    for(let i=0; i<n; i++) {
      g.update(dt);
      p.rig.update(dt,p.position.x,p.position.z,p.heading,g.ground,null,0,true);
      g.afterPose(dt);
      assert(Number.isFinite(g.position.x+g.position.y+g.position.z+g.heading+f.pos.y));
    }
  };
  step(32);
  return {g,f,p,cm,step,notices};
}

// Both ends of the leash hear the whistle. Only the dog sees a
// message about their human, even if a landing triggered the recall.
{
  const {g,cm,notices} = pair();
  let whistles = 0;
  g.sound = name => { if (name === 'whistle') whistles++; };
  g.owner.change('loose');
  assert(!notices.some(([message]) => message.includes('Your human')));
  cm.setMode('dog');
  g.owner.change('loose');
  assert.equal(whistles,2);
  assert.equal(notices.filter(([message]) => message.includes('Your human')).length,1);
}

// Custom colours and accessories belong to one dog. Keep one mesh per
// shape and check the fit transform for each breed in motion.
{
  const {g,step} = pair();
  const gear = g.accessories;
  assert.equal(normalizeDog({base:'Dolly',eyewear:'goggles'}).eyewear,'ride');
  assert.equal(normalizeDog({base:'Abby',coat:'#xyz',helmet:'constructor'}).coat,'Original');
  for (const b of breeds) {
    const custom = normalizeDog({base:b.dogName,coat:'#A2cEb3',collar:'#000000',eyewear:'round',
      frameColor:'#09fa12',helmet:'always',helmetColor:'#5092f4'});
    saves.save(1,'Test',human,custom);
    assert.deepEqual(new AvatarProfiles(memory).dog,custom);
    const look = familyLook(custom);
    assert.deepEqual([look.coat,look.collar,look.frameColor,look.helmetColor],[0xa2ceb3,0,0x09fa12,0x5092f4]);
    g.setFamily(custom);
    step(2);
    gear.place(g.rig,false);
    assert.equal(g.rig.lead,0);
    for (const m of [gear.shell,gear.eyes]) {
      assert(m.visible && m.matrix.equals(g.rig.head));
      assert(m.matrix.elements.every(Number.isFinite));
      const attr = m.geometry.attributes.color;
      assert(m.userData.paint.length && m.userData.paint.length < attr.count);
      assert.equal(new Color().fromBufferAttribute(attr,m.userData.paint[0]).getHex(),m===gear.shell ? look.helmetColor : look.frameColor);
    }
    g.setFamily({...custom,eyewear:'ride',helmet:'ride'});
    gear.place(g.rig,false);
    assert(!gear.eyes.visible && !gear.shell.visible);
    gear.place(g.rig,true);
    assert(gear.eyes.visible && gear.shell.visible);
    gear.place(g.rig,true,false);
    assert(!gear.eyes.visible && gear.shell.visible);
    g.setFamily({...custom,eyewear:'shades',helmet:'none'});
    gear.place(g.rig,true);
    assert(!gear.shell && gear.eyes.visible);
    g.setFamily({...custom,eyewear:'none',helmet:'none'});
    assert([...gear.pieces.values()].every(m=>!m.visible));
  }
  assert.equal(gear.pieces.size,5);
  for (const base of ['Dolly','Abby','Rex']) for (const jacket of ['fleece','puffer','rain']) {
    const layer = normalizeDog({base,jacket,jacketColor:'#6789AB',boots:true,clips:true,fluff:-100,build:-75,legs:75});
    g.setFamily(layer);
    step(3);
    gear.place(g.rig,false);
    const coat = gear.coat;
    assert(coat.visible && coat.matrix.equals(g.rig.torso));
    assert.equal(coat.userData.hex,0x6789ab);
    assert(coat.geometry.attributes.position.array.every(Number.isFinite));
    saves.save(1,'Coat',human,layer);
    assert.deepEqual(new AvatarProfiles(memory).dog,layer);
    g.setFamily({...layer,jacketColor:'#112233'});
    assert.equal(gear.coat,coat);
    assert.equal(coat.userData.hex,0x112233);
  }
  assert.equal(gear.pieces.size,11);
  gear.dress(breeds[0]);
  assert([...gear.pieces.values()].every(m=>!m.visible));
}

for(const breed of breeds) {
  const {g,p,cm,f,step} = pair(breed.dogName);
  const look = familyLook(normalizeDog({base:breed.dogName}));
  assert.equal(look.index,breed.index);
  assert.equal(look.sex,breed.sex);
  assert(g.owner.led && g.owner.distance<1.6 && g.owner.clip);
  for(let i=0; i<124; i++) {
    p.speed = i<50 ? 1.75 : 4.5;
    p.heading = i<50 ? 0 : Math.PI*.5;
    p.position.x += .04*p.speed*Math.sin(p.heading);
    p.position.z += .04*p.speed*Math.cos(p.heading);
    step();
    assert(g.owner.distance<3.15,breed.dogName+' fell behind');
  }
  p.speed = 0;
  step(30);
  assert(Math.cos(g.heading-p.heading)>.99,'Face along the path once settled at heel');
  const dogAt = g.position.clone(), personAt = p.position.clone();
  g.stamina.left = .48;
  cm.setMode('dog');
  assert(!g.following && g.active);
  assert.equal(g.exitMode,'dog');
  g.rig.play.squat = g.rig.play.raise = g.rig.play.kick = 1;
  cm.setMode('person');
  assert.equal(g.rig.play.squat+g.rig.play.raise+g.rig.play.kick,0);
  assert(g.following && g.active);
  assert.equal(g.exitMode,'person');
  assert.equal(g.stamina.left,.48);
  assert(g.position.equals(dogAt) && p.position.equals(personAt));
  const deliveries = [];
  f.onReturned = disc=>deliveries.push(!!disc);
  for(const other of [false,true]) {
    const returns = f.returns;
    assert.equal(g.action,'Throw ball');
    const waiting = g.position.clone(), hand = g.position.clone();
    g.family.play(other);
    assert.equal(!!f.disc,other);
    assert(f.throwing && f.toy.visible);
    step(2);
    assert(g.position.distanceToSquared(waiting)<.01,'Wait for the toss');
    assert(!g.owner.clip && !p.rig.leash);
    let carried = false, headedOut = false, given = false;
    for(let i=0; i<270 && f.busy; i++) {
      step();
      carried ||= f.carrying;
      headedOut ||= g.owner.distance>8;
      if (g.owner.pose.target && g.owner.pose.pat>.98) {
        given ||= p.rig.handAt(1,hand).distanceTo(f.mouth)<.26;
      }
    }
    assert(headedOut && carried && !f.busy,
      JSON.stringify({name:g.label,other,state:f.state,distance:g.owner.distance,aim:f.aim,p:g.position,ball:f.pos}));
    assert.equal(f.returns,returns+1);
    assert.deepEqual(deliveries,other ? [false,true] : [false]);
    assert(given && !g.owner.pose.target,breed.dogName+' handoff');
    step(30);
    assert(g.owner.led && g.owner.clip && !f.ball.visible && !f.shadow.visible && !f.disc);
  }
  g.actionKey();
  step(21);
  assert(f.busy);
  g.actionKey();
  assert(!f.busy);
  step(40);
  assert(g.owner.led);
  g.setFamily(null);
  assert(!g.active && !g.following && !g.riding && !p.rig.pet && !p.rig.leash);
}

// A temporary walk belongs to the NPC, even when editing your own save.
{
  const {dog:g,p,cm} = setup();
  const original = p.rig, walker = new PersonRig();
  const q = {x:10,z:118,placed:true,rig:walker,dog:dressAs(dogRig(6),4)};
  walker.reset(q.x,q.z,0,g.ground);
  walker.leash = -1;
  stepDog(q.dog,.04,q.x,q.z,0,1,g.ground,true,-1,true);
  g.traffic.peds.push(q);
  p.position.set(q.x,0,q.z-2);
  const start = p.position.clone();
  assert(g.enter());
  assert(!g.setFamily(null) && g.walk && p.rig === walker);
  const height = walker.s;
  cm.applyAvatar({...human,height:.78});
  assert.notEqual(original.s,walker.s);
  assert.equal(walker.s,height);
  assert(g.setFamily(normalizeDog({base:'Abby'})));
  assert(!g.walk && g.label==='Abby' && p.rig===original && q.rig===walker);
  assert(p.position.equals(start) && !q.dog.play);
  assert(g.setFamily({...g.family.profile,home:true}));
  assert(!g.active && !g.family && cm.activeMode==='person' && !p.rig.pet);
}

// On the human end of the leash, watch a real target off to one side,
// creep, follow a dash, look up the trunk, then return to heel.
for (const name of ['Dolly','Abby']) {
  const {g,p,step,cm} = pair(name);
  const at = g.position.clone(), pet = g.family;
  const a = {mode:'ground',state:'forage',x:at.x+4,y:.04,z:at.z+.5};
  let visible = false;
  cm.dogSight = () => visible ? 1 : .3;
  g.animals = {nearestSquirrel:(x,z,fx,fz,range,seen)=>seen(a) ? a : null};
  step(10);
  assert(!pet.prey && !g.rig.play.stalk);
  visible = true;
  step(6);
  assert(pet.prey === a && g.rig.play.stalk > .65 && g.rig.play.interest === 1);
  assert(g.position.distanceTo(at)<.1,'freeze before creeping');
  step(18);
  assert(g.speed>.4 && g.speed<1.3 && g.position.x>at.x+.28);
  a.state = 'bolt';
  step(6);
  assert(g.speed>2 && g.rig.play.stalk<.15);
  for (let i=0;i<12;i++) {
    step();
    assert(g.owner.led && g.owner.distance<2.75 && !p.position.length());
  }
  a.mode = 'trunk'; a.y = 4;
  step(7);
  assert(g.rig.play.up>.46);
  step(76);
  assert(!pet.prey && !g.rig.play.stalk && g.position.distanceTo(at)<.3);
  assert(g.owner.led && g.owner.grip());
}

// Taps, short and long holds, switching toys, a blocked throw and
// control changes. Preview and release must agree on the landing spot.
for (const [key,other] of [['KeyG',false],['KeyQ',true]]) {
  const {g,p,cm,f,step} = pair();
  const pet = g.family;
  pet.pressThrow(key,other); step(2);
  assert(!pet.aiming && !f.busy);
  pet.releaseThrow(key);
  assert(f.throwing && !!f.disc===other && f.aim.z===(other ? 15 : 13));
  f.clear(); pet.place();
  for(const frames of [11,35]) {
    pet.pressThrow(key,other);
    pet.pressThrow('ignored',!other);
    p.heading = Math.PI/4;
    step(frames);
    assert(pet.aiming && !f.busy);
    assert(frames===11 ? pet.range<8 : pet.range>=17);
    const aim = f.aim.clone();
    assert(Math.abs(aim.x-aim.z)<.01);
    pet.releaseThrow('ignored');
    assert(!f.busy);
    pet.releaseThrow(key);
    if (other) {
      assert(pet.lining && pet.aiming && !f.busy);
      const power = pet.power;
      pet.releaseThrow(key);
      pet.pressThrow('ignored');
      step(10); // first pass through the centre at 400 ms
      assert(pet.lining && f.disc.visible && g.owner.pose.disc);
      assert(Math.abs(pet.off) < 1e-7 && Math.abs(power-pet.power) < 1e-7);
      assert(f.aim.distanceTo(aim) < 1e-6);
      pet.pressThrow(key, other);
      pet.releaseThrow(key);
    }
    assert(!pet.aiming && f.throwing && f.aim.distanceTo(aim)<1e-6 && !!f.disc===other);
    step(280);
    assert(!f.busy);
  }
  cm.dogContact = q => q.z>1.8;
  p.heading = 0;
  pet.pressThrow(key,other); step(22);
  assert(pet.aiming && !pet.range);
  pet.releaseThrow(key);
  assert(!f.busy);
  pet.pressThrow(key,other); step(8);
  pet.reset();
  pet.releaseThrow(key);
  assert(!f.busy && !pet.throwKey);
}

// One release locks the line even when a controller reports the button
// up every frame. An early second press sends it to the marked side.
for (const key of ['touchG', 'padG', 'KeyG']) {
  const {g, p, f, step} = pair();
  const pet = g.family;
  pet.profile.toy = 'disc';
  pet.pressThrow(key);
  step(29);
  pet.releaseThrow(key);
  const reach = pet.range;
  for (let i=0; i<5; i++) {
    step();
    pet.releaseThrow(key);
    assert(pet.lining && pet.aiming && pet.range===reach && !f.busy);
  }
  assert(f.aim.x < p.position.x && pet.off < 0);
  const aim = f.aim.clone();
  pet.pressThrow(key);
  pet.releaseThrow(key);
  assert(!pet.aiming && f.throwing && f.aim.equals(aim));
  f.clear(); pet.place();
  pet.pressThrow(key);
  step(24);
  pet.releaseThrow(key);
  step();
  pet.cancelThrow(key);
  assert(!pet.throwKey && !pet.lining && !f.busy && !f.disc && !g.owner.pose.disc);
}

// Model a gradually sloping bank and a submerged bed. The ball must
// stop on the water. Even small dogs should keep their heads up.
{
  const {g,p,cm,f,step} = pair();
  const water = {level:0};
  setPools({wet:(x,z)=>z>4 ? water : null});
  cm.getGroundHeight = (x,z)=>-Math.max(0,Math.min(1.4,(z-4)*.32));
  g.actionKey();
  let floating=false,swam=false,carried=false;
  for(let i=0;i<280 && f.busy;i++) {
    step();
    if(f.floating) {
      floating=true;
      assert(f.pos.y >= 0 && f.pos.y < .05 && !f.shadow.visible);
    }
    if(g.swim) {
      swam=true;
      assert.equal(g.position.y,water.level);
      carried ||= f.carrying;
    }
  }
  assert(floating && swam && carried && !g.swim && !f.busy);
  assert.equal(f.returns,1);
  assert(!p.swimming && p.position.z<4);
  step(45);
  cm.setMode('dog');
  g.heading=0;
  step(8);
  assert.equal(g.action,'Water fetch');
  g.actionKey();
  step(65);
  assert(f.floating && g.owner.playing && !p.swimming);
  cm.keys.forward=1;
  for(let i=0;i<130&&!f.carrying;i++) step();
  assert(g.swim && f.carrying);
  cm.setMode('person');
  cm.keys.forward=0;
  step(190);
  assert.equal(f.returns,2);
  assert(!g.swim && g.owner.led && !f.busy);
  setPools(null);
}

// Only safe stretches of sidewalk. Never stop for a dog behind a fence,
// on a different deck, at a crossing or in the middle of a retrieve.
{
  const {g,cm,step} = pair();
  const d = dressAs(dogRig(8),5);
  const passer = {placed:true,rig:{},dog:d,t:5,len:12,pause:0,node:null};
  const meet = () => g.friends.meet(.25,g.position,g.rig);
  g.traffic.peds.push(passer);
  const x = g.position.x, z = g.position.z;
  stepDog(d,.04,x-.6,z+1.96,0,-1,g.ground,true,1,true);
  assert(d.active);
  const contact = cm.dogContact;
  cm.dogContact = () => true;
  meet();
  assert(!d.visitor);
  cm.dogContact = contact;
  d.y = 1.3;
  meet();
  assert(!d.visitor);
  d.y = 0;
  passer.node = {};
  meet();
  assert(!d.visitor && !passer.pause);
  passer.node = null;
  g.actionKey();
  meet();
  assert(!d.visitor && !passer.pause);
  g.actionKey();
  meet();
  assert.equal(d.visitor,g.rig);
  assert.equal(g.rig.visitor,d);
  assert(passer.pause>0);
  g.traffic.peds.length=0;
  for(let i=0; i<60; i++) {
    stepDog(d,.04,x-.6,z+1.96,0,-1,g.ground,true,1,true);
    step();
  }
  assert(!d.visitor && !g.rig.visitor);
  g.traffic.peds.push(passer);
  meet();
  assert(!d.visitor && !g.rig.visitor,'Brief greetings, with time to move on');
}

// Leave and re-enter through both gates, then turn along the fence.
// Bringing a companion must never pull the player back through a post.
{
  const {g,p,cm,step} = pair('Dolly'), solids = [];
  buildDogParks(cm.scene,solids);
  cm.nearColliders = (x,z,r) => solids.filter(c => c.minX<x+r && c.maxX>x-r && c.minZ<z+r && c.maxZ>z-r);
  for (const s of DOG_PARKS) {
    const yaw = Math.atan2(s.fx,s.fz);
    for (const sign of [-1,1]) {
      p.heading = yaw + (sign<0 ? Math.PI : 0);
      const start = sign<0 ? 6.4 : -3.6;
      p.position.set(s.gateX+s.fx*start,0,s.gateZ+s.fz*start);
      g.family.place();
      p.speed = 2.5;
      for(let i=0;i<127;i++) {
        if(i===100) p.heading+=Math.PI/2;
        p.position.x+=Math.sin(p.heading)*.1;
        p.position.z+=Math.cos(p.heading)*.1;
        const at = p.position.clone();
        step();
        assert(p.position.equals(at));
        if(g.owner.clip) assert(g.trail.clear(p.position,g.position,.15));
      }
      p.speed=0;
      step(45);
      assert(g.owner.distance<1.65,s.name+' gate');
      assert.equal(g.park,sign<0 ? null : s);
      assert.equal(g.owner.led,sign<0);
    }
  }
}

// A custom dog replaces its starting look in each local pack. A bow
// lowers the shoulders and reaches forward without moving either player.
for(const site of DOG_PARKS) {
  const {g,p,step} = pair();
  p.position.set(site.x,0,site.z);
  p.heading=site.aim;
  g.setFamily(normalizeDog({base:'Dolly',name:'Rosie',size:72,coat:'Honey'}));
  const pack=g.friends;
  step(16);
  assert.equal(g.label,'Rosie');
  assert.equal(g.park,site);
  assert.equal(pack.away?.breed.index,g.rig.breed.index);
  assert.equal(g.owner.clip,0);
  const d=pack.pack[1];
  d.x=g.position.x+1.3;
  d.z=g.position.z;
  d.rest=2;
  d.speed=d.again=g.rig.again=0;
  d.hello=g.rig.hello=0;
  d.visitor=g.rig.visitor=null;
  pack.meetIn=0;
  let bowed=false, turned=false;
  for(let i=0;i<53;i++) {
    step();
    bowed ||= d.visitor===g.rig && d.bow>.75;
    turned ||= g.rig.visitor===d && Math.cos(g.heading-Math.atan2(d.x-g.position.x,d.z-g.position.z))>.95;
    assert(d.pose.every(Number.isFinite));
  }
  assert(bowed,site.name);
  assert(turned,site.name+' turn to greet');
  assert.equal(p.position.x,site.x);
}

console.log('Family dogs passed for '+breeds.length+' starting looks');
