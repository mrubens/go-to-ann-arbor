// Run with node Assets/Tools/check-running-dismounts.mjs
import assert from 'node:assert/strict';
import { setup, v as point } from './dog-fixture.mjs';
const { motoRiderPose } = await import('../../Web/js/motorcycles.js');
const { stepPose } = await import('../../Web/js/cycle-transfer.js');
const { PERSON_BONES } = await import('../../Web/js/pedestrians.js');
const { Quaternion } = await import('three/webgpu');
const { normalizeDog } = await import('../../Web/js/dog-looks.js');
globalThis.__menorahWatch?.unref();

function ride(kind, speed, companion = false) {
  const g = setup(), { cm, p, car, dog } = g;
  const mode = kind === 'cyclist' ? 'cyclist' : 'car';
  if (companion) dog.setFamily(normalizeDog({base:'Dolly'}));
  const v = mode === 'car' ? car : (cm.entities.cyclist = {type:mode, position:car.position.clone()});
  car.wheels = [];
  if (mode === 'cyclist') car.position.x += 20;
  if (v === car && kind !== 'sedan') {
    cm.carLook = {kind};
    car.bike = true;
    car.quiet = kind !== 'scooter';
    car.boxW = .33;
    car.boxL = .85;
  }
  v.heading = .87;
  v.speed = speed;
  p.position.copy(v.position);
  p.cameraTargetOffset = point(0,1,0);
  cm.setMode(mode);
  if (car.bike) {
    car.mesh.position.copy(car.position);
    car.mesh.rotation.y = car.heading;
    p.rig.perch(car.chassisPivot,motoRiderPose(kind));
  }
  return {...g, v};
}

function dismount({ cm, p, v }) {
  const pace = v.speed;
  assert.equal(cm.exitJump(),null);
  assert.equal(cm.enterOrExit(null,null,true),null);
  assert.equal(v.speed,pace,'polling the prompt leaves the rider alone');
  const choice = cm.enterOrExit();
  assert.equal(choice.mode,'person');
  assert.ok(!choice.jump);
  cm.setMode(choice.mode,choice.exit);
  assert.ok(p.grounded && !p.fallen && !p.riding && !p.swimming);
  assert.ok(v.leftEmpty && !v.speed);
}

for (const [kind,speed] of [['escooter',4.47],['escooter',6.7],['hoverboard',4.5],['scooter',5],['ebike',6],['cyclist',4.47]]) {
  const game = ride(kind,speed), { cm, p, v } = game;
  const joint = bone => p.rig.boneTransform(bone,point(),new Quaternion());
  let lastHip = joint(PERSON_BONES.PELVIS);
  dismount(game);
  assert.equal(p.speed,speed,kind);
  const start = p.position.clone();
  let peak = 0;
  for (let i=0; i<60; i++) {
    const last = p.speed;
    cm.updatePerson(1/30);
    p.rig.update(1/30,p.position.x,p.position.z,p.heading,()=>0,cm);
    if (p.stepOff) stepPose(p);
    if (v.bike && i<9) {
      const hip = joint(PERSON_BONES.PELVIS);
      assert.ok(hip.distanceTo(lastHip)<.6,'no instantaneous jump sideways');
      lastHip = hip;
      assert.ok(p.rig.pose.every(Number.isFinite));
    }
    peak = Math.max(peak,p.rig.run);
    assert.ok(!p.fallen && p.speed >= 0 && p.speed <= last);
  }
  const delta = p.position.clone().sub(start);
  assert.ok(peak > .5 && delta.length() > 1 && delta.length() < 4,kind+' runs a few steps');
  assert.ok(Math.abs(delta.x*Math.cos(v.heading)-delta.z*Math.sin(v.heading))<1e-5);
  assert.equal(p.speed,0);
  assert.equal(p.stamina.left,1);
  assert.ok(!p.stepOff);
}
for (const companion of [false,true]) {
  const game = ride('escooter',4.47,companion), { cm, p, dog } = game;
  dismount(game);
  if (companion) assert.ok(dog.following && !dog.riding && !dog.companion.inCrash);
  assert.equal(p.speed,4.47);
  cm.keys.forward = 1;
  for (let i=0;i<40;i++) cm.updatePerson(.025);
  assert.equal(p.speed,1.8,'settles into a walk with forward held');
}
for (const braking of [true,false]) {
  const game = ride('escooter',4.47), { cm, p } = game;
  dismount(game);
  Object.assign(cm.keys,{left:1,backward:+braking,forward:+!braking,boost:+!braking});
  cm.updatePerson(.05);
  assert.ok(p.heading>.87);
  assert.ok(braking ? p.speed<4 : p.speed>4.47);
  assert.ok(!p.stepOff?.slowing);
}
// A blocked pavement must leave both the bike and its rider alone.
{
  const {cm,v,p} = ride('escooter',4.47);
  cm.carExit = () => null;
  assert.equal(cm.enterOrExit(),null);
  assert.ok(p.riding && v.speed===4.47 && !p.stepOff);
}
for (const speed of [-1,0,.5]) {
  const game = ride('escooter',speed);
  dismount(game);
  assert.equal(game.p.speed,0);
}
// An e-scooter flat out (35 mph) is far past a run: jumping off throws its rider.
{
  const { cm } = ride('escooter',15.6);
  assert.equal(cm.exitJump(),'thrown');
}
for (const patch of [{airborne:true},{tumble:true},{speed:16},{vx:12}]) {
  const { cm,v } = ride('scooter',3);
  Object.assign(v,patch);
  assert.equal(cm.exitJump(),'thrown');
  assert.equal(cm.enterOrExit().jump,'thrown');
}
assert.equal(ride('sedan',5).cm.exitJump(),'thrown');
console.log('Running dismounts, easing to a walk or stop, dogs and bailouts passed.');
