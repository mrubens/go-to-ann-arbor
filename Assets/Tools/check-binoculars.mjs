// node Assets/Tools/check-binoculars.mjs
import assert from 'node:assert/strict';
import { noop } from './offline-scene.mjs';
const THREE=await import('three/webgpu');
const { CameraSystem }=await import('../../Web/js/cameras.js');
const { ThirdPersonControllerManager }=await import('../../Web/js/controllers.js');
const { Binoculars }=await import('../../Web/js/binoculars.js');
const { PersonRig }=await import('../../Web/js/pedestrians.js');
const { dogRig, dogCenter }=await import('../../Web/js/dog-stride.js');
globalThis.__menorahWatch?.unref();

const v=(...args)=>new THREE.Vector3(...args);
const near=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,`${a} vs ${b}`);
const cls={add:noop,remove:noop,toggle:noop};
const node=()=>({style:{},classList:cls,querySelector:()=>node(),setAttribute:noop,addEventListener:noop,remove:noop});
Object.assign(document,{createElement:node,getElementById:node,body:{append:noop,classList:cls},
  addEventListener:noop,querySelector:()=>null});
window.addEventListener=noop;

// One real camera stack. Only the habitat and the GPU visibility answer
// are supplied here. An open view of a small bird across a field.
const person={type:'person',speed:0,heading:0,position:v(0,120,0),
  chaseDistance:4.5,chaseHeight:3,cameraTargetOffset:v(0,1,0)};
const cm=Object.assign(Object.create(ThirdPersonControllerManager.prototype),{
  activeMode:'person',entities:{person},keys:{},solidAt:()=>false,nearColliders:()=>[]
});
cm.bindKeyboard();
const camera=new THREE.PerspectiveCamera(56,16/9);
const cs=new CameraSystem(node(),cm,camera);
const birds=[], drawn=[], scene=new THREE.Scene();
const moon={disc:null,minOpening:.65};
const glass=new Binoculars(cs,{book:{index:new Map()}},{cityBirds:{birds}},{dogs:{drawn}},()=>true,scene,moon);
let elapsed=0;
glass.focus.now=()=>elapsed;
const tick=dt=>{
  cs.update(dt,elapsed+=dt);
  camera.updateMatrixWorld();
  glass.observe(dt);
};
const finch={kind:'goldfinch',x:0,y:121.58,z:53,spec:{cy:.1,len:.12},scale:1};
for (const fps of [20,30,60,120]) for (const preset of ['chase','pov']) {
  const dt=1/fps;
  cs.resetForTeleport();
  cs.setCameraPreset(preset,true);
  const portrait=fps===30;
  cs.onResize(portrait?393:1280,portrait?852:720,true);
  person.speed=0;
  birds.length=0;
  tick(dt);
  const fov=camera.fov, nearPlane=camera.near;
  assert(glass.start('key'));
  if (preset==='chase') near(glass.pitch,0); // No subject ahead. Start at eye level.
  glass.noDepth=false;
  for(let i=0;i<fps;i++) tick(dt);
  assert(!glass.name.textContent && !glass.note.textContent);

  birds.push(finch);
  glass.pan(glass.yaw-.13,glass.pitch);
  glass.keys.add('ArrowRight');
  for(let i=0;i<fps && !glass.focus.subject;i++) tick(dt);
  assert.equal(glass.focus.subject,finch,'acquire a distant bird while sweeping past');
  assert.equal(glass.focus.progress,0,'no credit before depth confirmation');
  glass.confirmed=finch;
  tick(dt);
  assert.equal(glass.tracked,finch,'lock without first releasing the key');
  glass.keys.clear();
  for(let i=0;i<fps;i++) tick(dt);
  assert.equal(glass.focus.subject,finch);
  assert(glass.field<2.5);
  const pitch=glass.pitch;
  finch.perchTurn={}; finch.hop=.031; finch.y+=finch.hop;
  tick(dt);
  near(glass.pitch,pitch,.00001);
  finch.y-=finch.hop; finch.hop=0; finch.perchTurn=null;
  tick(dt);
  near(glass.pitch,pitch,.00001);
  assert.equal(glass.tracked,finch);
  const yaw=glass.yaw, lens=glass.field;
  glass.moveGlass(.03,0);
  for(let i=0;i<fps*.3;i++) tick(dt);
  const radians=lens*Math.PI/180;
  near((yaw-glass.yaw)/radians,.03,.008);
  near(glass.field,lens,.17);
  assert.equal(glass.tracked,finch);
  const last=[glass.yaw,glass.pitch,glass.field], partial=glass.focus.seconds;
  glass.lower();
  for(let i=0;i<fps*.5;i++) tick(dt);
  near(camera.fov,fov);
  near(camera.near,nearPlane);
  assert.equal(cm.viewInside,preset==='pov');
  assert.equal(cs.activePresetId,preset);
  const p=glass.framing.point.clone().project(camera);
  near(Math.hypot(p.x,p.y),0);
  assert(glass.start('key'));
  tick(dt);
  near(glass.yaw,last[0]);
  near(glass.pitch,last[1]);
  near(glass.field,last[2]);
  assert.equal(glass.focus.progress,0,'a new look needs fresh visibility confirmation');
  glass.confirmed=finch;
  for(let i=0;i<fps*.25;i++) tick(dt);
  assert(glass.focus.seconds>partial && glass.focus.seconds<partial+.2,'continue the same ID after lowering');
  const resumed=glass.focus.seconds;
  glass.probe={check:(_renderer,_subject,done)=>done(false),dispose:noop};
  glass.checkDepth();
  near(glass.focus.pausedProgress,resumed/2);
  for(let i=0;i<fps*.7;i++) tick(dt);
  assert.equal(glass.focus.subject,finch);
  assert.equal(glass.focus.seconds,0,'no credit through an obstruction');
  glass.confirmed=finch;
  tick(dt);
  near(glass.focus.seconds,resumed+dt);
  glass.pan(glass.yaw-2.8,glass.pitch-.64);
  tick(dt);
  glass.lower();
  tick(dt);
  const sky=glass.framing.point.clone().project(camera);
  near(Math.hypot(sky.x,sky.y),0);
  person.speed=1.8;
  for(let i=0;i<fps*1.8;i++) {
    person.position.z+=person.speed*dt;
    tick(dt);
    assert(camera.position.toArray().every(Number.isFinite));
  }
  near(cs.orbitYawOffset,0,.008);
  near(cs.orbitPitchOffset,.09,.004);
  assert(!glass.framing);
  glass.stop();
  person.position.z=0;
}

glass.start('pad');
glass.padX=.72;
tick(1/60);
glass.lower();
cs.applyGamepadInput(.72,0,0,1/60);
const held=cs.orbitYawOffset;
cs.applyGamepadInput(.72,0,0,1/60);
assert.equal(cs.orbitYawOffset,held);
cs.applyGamepadInput(0,0,0,1/60);
cs.applyGamepadInput(.72,0,0,1/60);
assert(cs.orbitYawOffset<held);
cs.resetForTeleport();
assert(!glass.framing);
assert.equal(cs.activePresetId,'chase');

// Start looking up in either regular camera, with a tempting pigeon
// on the ground below. The switch to eye level must not lower the aim.
person.speed=0;
birds.length=0;
birds.push({kind:'pigeon',x:0,y:120,z:12,spec:{cy:.15,len:.34},scale:1});
for (const preset of ['chase','pov']) {
  cs.setCameraPreset(preset,true);
  cs.resetOrbit();
  for(let i=0;i<120;i++) {
    if (i<40) cs.applyGamepadInput(0,-1,0,1/60);
    tick(1/60);
  }
  const sky=camera.getWorldDirection(v());
  assert(sky.y>.55);
  assert(glass.start('key'));
  for(let i=0;i<16;i++) tick(1/60);
  near(camera.getWorldDirection(v()).angleTo(sky),0);
  assert(!glass.focus.subject);
  glass.lower();
  tick(1/60);
  const point=glass.framing.point.clone().project(camera);
  near(Math.hypot(point.x,point.y),0);
}
cs.resetForTeleport();

// Keep the same crow in a moving flock, even if a tree briefly hides
// it during the crossing. Don't follow it through a whole building.
birds.length=0;
tick(1/60);
glass.start('key');
const crow={kind:'crow',mode:'air',x:0,y:147,z:105};
birds.push(crow);
glass.pan(glass.yaw,glass.pitch-Math.atan2(crow.y-glass.eye.y,crow.z));
tick(1/60);
glass.confirmed=crow;
for(let i=0;i<54;i++) tick(1/60);
const watched=glass.focus.seconds;
assert(watched>.65);
glass.checkDepth();
const neighbour={...crow};
birds.push(neighbour);
crow.visible=false;
for(let i=0;i<27;i++) {
  crow.x+=.22;
  tick(1/60);
  assert(!glass.focus.subject && glass.tracked===crow);
}
crow.visible=true;
tick(1/60);
assert.equal(glass.focus.subject,crow);
glass.confirmed=crow;
tick(1/60);
near(glass.focus.seconds,watched+1/60);
crow.visible=false;
for(let i=0;i<60;i++) { crow.x+=.22; tick(1/60); }
assert.notEqual(glass.tracked,crow);
glass.lower();
birds.length=0;
cs.resetForTeleport();
cs.setCameraPreset('chase',true);
person.speed=person.heading=0;
const rig=person.rig=new PersonRig(), ground=()=>120;
rig.reset(0,0,0,ground);
function face(frames) {
  for (let i=0;i<frames;i++) {
    tick(1/60);
    rig.update(1/60,0,0,person.heading,ground);
  }
  const q=new THREE.Quaternion();
  rig.headTransform(v(),q);
  const head=v(0,0,1).applyQuaternion(q);
  rig.chestTransform(v(),q);
  const chest=v(0,0,1).applyQuaternion(q);
  near(person.heading,0);
  return {head,chest};
}
cs.orbitYawOffset=.35;
const small=face(48);
assert(small.head.x>.31 && Math.abs(small.chest.x)<.01);
cs.orbitYawOffset=1.5;
cs.orbitPitchOffset=-.65;
const wide=face(60);
assert(wide.head.x>.77 && wide.head.y>.48 && wide.head.z>0);
assert(wide.chest.x>.24 && wide.chest.x<.34);
assert(glass.start('key'));
glass.pan(glass.yaw+.85,glass.pitch+.38);
const focused=face(60);
assert(focused.head.x<-.62 && focused.head.y<-.3 && focused.chest.x<-.1);
glass.lower();
assert(face(20).head.angleTo(focused.head)<.01);
cs.orbitYawOffset=Math.PI;
const back=face(60);
assert(back.head.z>.96 && Math.abs(back.chest.x)<.02);
person.speed=2;
face(140);
assert.equal(rig.gaze,null);

// A dog walking at heel sits inside the chase camera's broad search,
// even though it's far below the sightline once the lenses are up.
person.speed=0;
const pet=dogRig(20);
pet.breed={name:'Black Lab Mix',dogName:'Dolly',scale:1,long:1};
pet.torso.makeTranslation(-.95,120,.73);
drawn.push(pet);
cm.dog={rig:pet,following:true,owner:{clip:1,side:-1},family:{free:true,throwView:0,cancelThrow:noop}};
function raiseOnWalk() {
  cs.resetForTeleport();
  tick(1/60);
  assert(glass.start('key'));
  for(let i=0;i<20;i++) tick(1/60);
  return glass.focus.subject;
}
assert.equal(raiseOnWalk(),null,'raising binoculars should look past the leashed dog');
near(glass.pitch,0);
const toDog=dogCenter(pet,v()).sub(glass.eye);
glass.pan(glass.yaw-Math.atan2(toDog.x,toDog.z),glass.pitch-Math.asin(toDog.y/toDog.length()));
tick(1/60);
assert.equal(glass.focus.subject,pet,'aiming down at your own dog still works');
glass.confirmed=pet;
for(let i=0;i<130;i++) tick(1/60);
assert.equal(glass.name.textContent,'Dolly');
glass.lower();
tick(1/60);
assert(glass.start('key'));
tick(1/60);
assert.equal(glass.focus.subject,pet,'reopen on a deliberately framed dog');
const pigeon={kind:'pigeon',x:2.15,y:120,z:10,spec:{cy:.15,len:.34},scale:1};
birds.push(pigeon);
cm.dog.owner.clip=0;
assert.equal(raiseOnWalk(),pet,'off-leash companions are still candidates');
cm.dog.owner.clip=1;
assert.equal(raiseOnWalk(),pigeon,'look past the dog to a bird farther along the path');
birds.length=0;
const neighbourDog=dogRig(21);
neighbourDog.breed=pet.breed;
neighbourDog.torso.makeTranslation(0,120,6);
drawn.push(neighbourDog);
assert.equal(raiseOnWalk(),neighbourDog,'a different dog of the same breed can still be found');
drawn.length=0;
cm.dog=null;
glass.stop();

// Keep a deliberate downward sightline and its chase-to-eye parallax.
cs.resetForTeleport();
cs.orbitPitchOffset=.49;
for(let i=0;i<16;i++) tick(1/60);
const down=camera.getWorldDirection(v()).multiplyScalar(19).add(camera.position);
assert(glass.start('key'));
tick(1/60);
assert(glass.pitch<-.2);
near(glass.direction.angleTo(down.sub(glass.eye)),0);
glass.stop();

// Looking at a wall is passive. The same reticle must still pick up
// a bird in front of it and discard a delayed read from the wall.
birds.length=0;
person.speed=person.heading=0;
cs.resetForTeleport();
cs.setCameraPreset('pov',true);
tick(1/60);
const house={minX:-5,maxX:5,minY:120,maxY:129,minZ:24,maxZ:36,houseNumber:12,
  polygon:{holes:[],outer:[{x:-5,z:24},{x:5,z:24},{x:5,z:36},{x:-5,z:36}]},
  roofs:[{cx:0,cz:30,ax:0,az:1,bx:1,bz:0,ha:6,hb:5,top:126,rh:3,type:'gable'}]};
cm.nearColliders=()=>[house];
assert(glass.start('key'));
glass.pan(glass.yaw,glass.pitch);
glass.noDepth=false;
for(let i=0;i<20;i++) tick(1/60);
assert.equal(glass.houses.target,house);
await glass.houses.book;
glass.houses.addresses={streets:['Test St'],a:[0,30,12,0]};
let answer;
glass.probe={checkPoint:(_,h,p,size,done)=>{ assert.equal(h,house); answer=done; },dispose:noop};
glass.checkDepth();
answer(true);
for(let i=0;i<10;i++) tick(1/60);
assert(!glass.name.textContent,'no label while sweeping');
for(let i=0;i<40;i++) tick(1/60);
assert.equal(glass.name.textContent,'12 Test St');
const stroke=glass.houses.lines;
assert(stroke.visible && stroke.material.depthTest && !stroke.material.depthWrite);
near(glass.yaw,0); near(glass.pitch,0); near(glass.field,18,.01);
assert(!glass.tracked && !glass.sighting && !glass.focus.subject);
glass.checkDepth();
birds.push({...finch,z:14});
tick(1/60);
assert.equal(glass.focus.subject,birds[0]);
answer(true);
assert(!glass.name.textContent && !stroke.visible && !glass.houses.target);
birds.length=0;
glass.lower();
assert(!stroke.visible);
// Hold a real sightline through the city. A roof, an old readback,
// or an animal in front of the Moon must prevent a lunar identification.
const { lunarOrbit } = await import('../../Web/js/lunar-orbit.js');
cm.nearColliders=()=>[];
const views = [
  ['2026-12-24T05:00Z','Full Moon'],
  ['2026-10-04T09:00Z','Waning crescent'],
  ['2026-11-20T00:00Z','Waxing gibbous'],
  ['2026-06-21T21:00Z','First quarter'],
];
for (const [time,name] of views) {
  const {dir} = moon.disc=lunarOrbit(Date.parse(time));
  cs.resetForTeleport();
  cs.setCameraPreset('chase',true);
  tick(1/60);
  assert(glass.start('key'));
  glass.pan(glass.yaw-Math.atan2(dir.x,dir.z),glass.pitch-Math.asin(dir.y)+.009);
  glass.probe.checkPoint=(_,h,p,size,done,sky)=>{
    assert.equal(sky,dir);
    assert(p.distanceTo(glass.eye)>.5*camera.far && size>1);
    answer=done;
  };
  for(let i=0;i<60;i++) tick(1/60);
  glass.checkDepth();
  answer(false);
  for(let i=0;i<30;i++) tick(1/60);
  assert(!glass.name.textContent && glass.field>17);
  glass.checkDepth();
  answer(true,.24);
  assert(!glass.lunar.visible,'a cloud should hide the disc even without a roof');
  glass.checkDepth();
  answer(true);
  for(let i=0;i<120;i++) tick(1/60);
  assert.equal(glass.name.textContent,name);
  assert(!glass.sighting && !glass.focus.subject && !glass.tracked);
  near(glass.field,2.4,.01);
  assert(glass.direction.angleTo(dir)<1e-5);
  glass.checkDepth();
  glass.lower();
  tick(1/60);
  assert(camera.getWorldDirection(v()).angleTo(dir)<.0003);
  assert(glass.start('key'));
  for(let i=0;i<20;i++) tick(1/60);
  answer(true);
  assert(!glass.lunar.visible);
  glass.checkDepth();
  answer(true);
  for(let i=0;i<90;i++) tick(1/60);
  assert.equal(glass.name.textContent,name);
  const {x,y,z}=glass.eye.clone().addScaledVector(dir,20);
  birds.push({...finch,x,y:y-.1,z});
  tick(1/60);
  assert.equal(glass.focus.subject,birds[0]);
  assert(!glass.lunar.target && !glass.name.textContent);
  birds.length=0;
  glass.stop();
}
// A fixed instrument looks through the same camera without adopting a
// passerby as a subject or handing a 1-degree FOV back to the player.
{
  const {telescope}=await import('../../Web/js/angell-telescope.js');
  const {TELESCOPES,DECK}=await import('../../Web/js/angell-site.js');
  const {setCalendarTime}=await import('../../Web/js/game-clock.js');
  const when=Date.parse('2026-11-21T01:30Z'), dial=v(799,74,22);
  setCalendarTime(when);
  moon.disc=lunarOrbit(when);
  for(const tube of TELESCOPES) {
    person.position.set(tube.x,DECK,tube.z-.99);
    cs.resetForTeleport();
    cs.setCameraPreset('chase',true);
    tick(1/60);
    const initial=camera.fov;
    const sight=telescope(tube,moon,dial,{night:1,cover:0});
    assert(sight.count>=3);
    const seen=glass.focus.subject;
    assert(glass.start('telescope',sight));
    for(let i=0;i<60;i++)tick(1/60);
    near(camera.position.distanceTo(sight.eye),0);
    assert(glass.direction.angleTo(moon.disc.dir)<1e-5 && camera.fov<1.5);
    const sky=glass.direction.clone();
    glass.pad(false,true,false,{x:0,y:0},1/60);
    tick(1/60);
    assert(glass.direction.angleTo(sky)>.04);
    assert(!glass.tracked && !glass.focus.subject && !seen);
    glass.pad(false,false,true,{x:0,y:0},1/60);
    tick(1/60);
    assert(!glass.active && !glass.scope && !cm.observing);
    near(camera.fov,initial,.05);
    const cloudy=telescope(tube,moon,dial,{night:1,cover:.9});
    assert.equal(cloudy.count,1);
    assert(glass.start('telescope',cloudy));
    tick(1/60);
    assert(glass.direction.angleTo(dial.clone().sub(cloudy.eye))<1e-5);
    glass.lower();
  }
  setCalendarTime(null);
}
glass.dispose();
assert(!stroke.parent);
cs.release();
console.log('Passed binocular acquisition, fine adjustment, returning to a sightline and walking at 20–120 Hz');
