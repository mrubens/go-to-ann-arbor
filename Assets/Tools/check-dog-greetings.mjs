// Real walking, family and park dogs, the handler rigs and the city's
// spatial voice scheduler on a small flat test scene.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const {setup,v} = await import('./dog-fixture.mjs');
const {PersonRig} = await import('../../Web/js/pedestrians.js');
const {dogRig,stepDog} = await import('../../Web/js/dog-stride.js');
const {breeds,dressAs} = await import('../../Web/js/dog-walking.js');
const {normalizeDog} = await import('../../Web/js/dog-looks.js');
const {available,goodbye,HELLO} = await import('../../Web/js/dog-greetings.js');
const {CityAudioSources} = await import('../../Web/js/audio-sources.js');
const {CityAudioSystem} = await import('../../Web/js/audio-system.js');
globalThis.__menorahWatch?.unref();

const large = breeds.findIndex(b=>b.name==='German Shepherd');
const small = breeds.findIndex(b=>b.name==='Westie');
const dt = 1/30;

function walker(g, x, z, dir, index, id=8) {
  const dog=dressAs(dogRig(id),index);
  const w={x,z,placed:true,rig:new PersonRig(),dog,t:5,len:14,pause:0,dir};
  w.rig.leash=1;
  g.traffic.peds.push(w);
  stride(g,w);
  return w;
}

function stride(g,w,draw=true) {
  stepDog(w.dog,dt,w.x,w.z,0,w.dir,g.ground,draw,1,true,g.contacts);
  w.rig.update(dt,w.x,w.z,w.dir<0?Math.PI:0,g.ground,null,0,true);
}

function meeting(base='Dolly', index=large) {
  const {dog:g,p,cm}=setup();
  g.setFamily(normalizeDog({base}));
  const step=()=>{
    g.update(dt);
    p.rig.update(dt,p.position.x,p.position.z,p.heading,g.ground,null,0,true);
    g.afterPose(dt);
  };
  for(let i=0;i<42;i++) step();
  const w=walker(g,g.position.x+.83,g.position.z+1.93,-1,index);
  g.friends.meet(.26,g.position,g.rig);
  const a=w.dog,b=g.rig;
  assert(a.greeting && a.greeting===b.greeting,'a walker should join the family dog');
  assert(w.conversation && w.conversation===p.conversation);
  assert(w.rig.dogChat && w.rig.dogChat===p.rig.dogChat);
  return {g,p,cm,w,a,b,tick:()=>{stride(g,w);step()}};
}

function apart(a,b,h,k) {
  for(const d of [a,b]) assert(!d.greeting && !d.visitor && !d.nosing && !d.hello);
  for(const w of [h,k]) assert(!w.conversation && !w.rig.dogChat);
}

function nose(dog) {
  const b=dog.breed, tip=(b.curly ? .564 : b.pointed ? .59 : .574)+.024;
  return v(0,.705,tip-(tip-.453)*b.short).applyMatrix4(dog.head);
}
const hip = dog=>v(0,.525,-.292).applyMatrix4(dog.torso);
for (const [base,idx] of [['Dolly',large],[breeds[small].dogName,large],[breeds[large].dogName,small]]) {
  const {g,p,w,a,b,tick}=meeting(base,idx);
  let near=Infinity, other=Infinity;
  let close=0;
  for(let i=0;i<Math.ceil((HELLO+.2)/dt);i++) {
    tick();
    if(a.nosing>.84) near=Math.min(near,nose(a).distanceTo(hip(b)));
    if(b.nosing>.84) other=Math.min(other,nose(b).distanceTo(hip(a)));
    if (a.nosing>.86 && b.nosing>.86) {
      close++;
      assert(Math.cos(a.yaw-b.yaw)<-.8);
      assert(Math.hypot(w.x-a.x,w.z-a.z)<=2.05);
    }
  }
  assert(near<.29 && other<.29,'both muzzles should reach the other dog’s flank');
  assert(close>15,base+' should sniff the other dog');
  apart(a,b,w,p);
  assert(!g.friends.sayHi(a,b,w,p),'let the walkers move on');
}

// When the player is the human, keep steering and the leash hand,
// and use the same positional voice system as two other walkers.
{
  const {w,p,a,b,cm,tick}=meeting();
  const sounds=new CityAudioSources({controllerManager:cm,trafficSystem:{peds:[w]},
    highwayTraffic:{},streetDetails:{}});
  sounds.listener=p.position;
  sounds.person(w,w.x,0,w.z,0,true,w.rig);
  sounds.person(p,p.position.x,0,p.position.z,0,true,p.rig,true);
  const {items}=sounds.people;
  assert.equal(items.find(v=>v.id===p).conversation,w.conversation);
  const calls=[], state={conversations:new WeakMap(),events:[],emit(kind,who,options) {
    assert(options.greeting && options.intensity>.6);
    assert.equal(kind,'talk');
    calls.push(who.id);
    this.events.push({voice:{endTime:this.now+.54}});
    return true;
  }};
  const play=now=>{
    state.now=now;
    CityAudioSystem.prototype.updateConversations.call(state,items,now);
  };
  const heading=p.heading;
  let lead=0,free=0;
  const origin=v(), grip=v(), hand=v();
  for(let i=0;i<Math.ceil(HELLO/dt);i++) {
    tick();
    play(i*dt);
    assert.equal(p.heading,heading);
    if(i===0) {
      w.rig.handAt(1,origin);
      w.rig.handAt(0,grip);
    }
    if(i===22) {
      free=w.rig.handAt(1,hand).distanceTo(origin);
      lead=w.rig.handAt(0,hand).distanceTo(grip);
    }
  }
  assert.equal(calls.length,2);
  assert(calls[0]===w && calls[1]===p);
  assert(free>.14 && lead<.08,'only the free hand should gesture');
  apart(a,b,w,p);
  play(10);
  assert.equal(calls.length,2);
}

// Traffic, a new activity and moving away take priority immediately.
for (const interrupt of [
  ({w})=>{w.dodgeTarget=.55},
  ({w})=>{w.waiting=true},
  ({w})=>{w.node={}},
  ({w})=>{w.rig.diving=true},
  ({g})=>{g.traffic.peds.length=0},
  ({p})=>{p.speed=1.4},
  ({g})=>{g.actionKey()},
  ({g})=>{g.teleported()},
  ({a})=>{dressAs(a,2)},
]) {
  const pair=meeting(), {g,w,a,b,p}=pair;
  for (let i=0;i<16;i++) pair.tick();
  assert(a.greeting);
  interrupt(pair);
  stepDog(a,dt,w.x,w.z,0,-1,g.ground,true,1,true);
  apart(a,b,w,p);
}

// Two NPCs can greet without borrowing the player or a passing pedestrian.
{
  const {dog:g,p}=setup();
  const h=walker(g,.8,1.38,-1,large,4), k=walker(g,-.58,-1.31,1,small,7);
  const a=h.dog,b=k.dog;
  g.friends.meet(.3,h,null);
  assert(a.visitor===b && h.conversation?.b===h && k.conversation?.a===k);
  assert(!p.conversation);
  for(let i=0;i<63;i++) { stride(g,h); stride(g,k); }
  assert(a.nosing>.75 && b.nosing>.75);
  stride(g,k,false);
  apart(a,b,h,k);
  for (const field of ['node','waiting','dodge','dodgeTarget','seat','returning','ragdoll']) {
    assert(!available({...h,[field]:true}));
  }
}

// The bow and the sniff must leave an off-leash player free to walk.
// A third dog must not interrupt the pair or acquire a fictitious handler.
{
  const {dog:g,cm,p}=setup();
  g.setFamily(normalizeDog({base:'Dolly'}));
  cm.setMode('dog');
  const friends=g.friends;
  g.position.set(3909,0,5708);
  g.heading=0;
  g.teleported();
  const one=()=>{g.update(dt);g.afterPose(dt)};
  for (let i=0;i<8;i++) one();
  const d=friends.pack.find(x=>x!==friends.away && x.breed.scale>.9);
  const third=friends.pack.find(x=>x!==friends.away && x!==d);
  for (const x of [d,g.rig,third]) { goodbye(x); x.again=x.speed=0; }
  d.rest=2;d.yaw=Math.PI;
  d.x=g.position.x+.31; d.z=g.position.z+1.47;
  assert(friends.sayHi(d,g.rig));
  assert(!friends.sayHi(d,third));
  assert(!p.conversation);
  let bowed=false,sniffed=false,parted=false;
  for(let i=0;i<126;i++) {
    const x=d.x,z=d.z;
    one();
    bowed ||= d.bow>.68;
    sniffed ||= d.nosing>.86 && g.rig.nosing>.86;
    if (sniffed && !d.visitor) {
      parted=true;
      assert(Math.hypot(d.x-x,d.z-z)<.15,'step out of the greeting without a sudden jump');
    }
  }
  assert(bowed && sniffed && parted);
  assert(!g.rig.visitor && !d.greeting);
}

// Jogging past must not spend the cooldown. A separate dog can't interrupt
// a conversation, and breaking off contact before the reply cancels it.
{
  const {p,g,w,a,b,cm}=meeting();
  goodbye(a);
  a.again=b.again=0;
  p.speed=1.58;
  g.friends.meet(.26,g.position,b);
  apart(a,b,w,p);
  assert(!a.again && !b.again);
  p.speed=0;
  g.friends.meet(.26,g.position,b);
  const chat=w.conversation;
  assert(chat);
  const sources=[{id:w,conversation:chat,speed:0,seed:1},{id:p,conversation:chat,speed:0,seed:2,player:true}];
  const state={conversations:new WeakMap(), events:[], emit(){
    this.events.push({voice:{endTime:.51}});
    return true;
  }};
  for(const time of [0,.2]) CityAudioSystem.prototype.updateConversations.call(state,sources,time);
  assert.equal(state.events.length,1);
  cm.setMode('car');
  stride(g,w);
  apart(a,b,w,p);
  CityAudioSystem.prototype.updateConversations.call(state,sources,1.03);
  assert.equal(state.events.length,1);
}

// Check both approaches and a blocked side. The player never steers
// automatically and a blocked greeting never walks through the obstacle.
for(const blocked of ['left','right','both']) {
  const {g,a,b,tick,cm}=meeting();
  const contact=cm.dogContact;
  cm.dogContact=function(pt,radius,top,test,...rest) {
    if(test && pt===a.greeting?.goal && Math.abs(pt.z-b.z)<.65 &&
      (blocked==='both' || (pt.x>b.x)===(blocked==='right'))) return true;
    return contact.call(this,pt,radius,top,test,...rest);
  };
  for(let i=0;i<52;i++) tick();
  if(blocked==='both') assert(!a.nosing && a.z-b.z>.9);
  else assert.equal(Math.sign(a.x-b.x),blocked==='left'?1:-1);
}
console.log('Dog greetings passed for mixed breeds, walker gestures, voice turns and interruptions.');
