// node Assets/Tools/check-parachute.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { PersonRig } = await import('../../Web/js/pedestrians.js');
const { setPools } = await import('../../Web/js/terrain.js');
globalThis.__menorahWatch?.unref();

const v = (...xyz) => new THREE.Vector3(...xyz);
const tenFeet = 3.048;
function setup(height, roofs = []) {
  const p = { type:'person', position:v(0,height,0), mesh:new THREE.Group(), rig:new PersonRig(),
    heading:0, speed:0, verticalVel:0, jumping:true, grounded:false,
    cameraTargetOffset:v(), chaseHeight:2, chaseDistance:5 };
  const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), {
    activeMode:'person', scene:new THREE.Group(), entities:{person:p}, _pressedCodes:new Set(),
    nearColliders:()=>roofs, getGroundHeight:()=>0, groundShadow(){}, resolveHorizontalCollision(){},
    keys:{forward:0, backward:0, left:0, right:0, up:0, boost:0}
  });
  cm.resetInput();
  cm.personRoof(0,0,height);
  return {cm, p};
}
function tap(cm) {
  cm.setTouchInput('up',1);
  cm.setTouchInput('up',0);
}

const roof = { solid:true, minX:-20, maxX:20, minZ:-12, maxZ:13, maxY:16 };
for (const surface of ['street','roof','water']) {
  const y = surface === 'roof' ? roof.maxY : surface === 'water' ? 2 : 0;
  if (surface === 'water') setPools({ wet:()=>({level:y}) });
  for (const delta of [-.001,0,.001]) {
    const {cm,p} = setup(y + tenFeet + delta, surface === 'roof' ? [roof] : []);
    const allowed = delta > 0;
    assert.equal(cm.canParachute(),allowed,surface + ' clearance ' + delta);
    tap(cm);
    cm.updatePerson(1/60);
    assert.equal(!!p.chute?.pulled,allowed,'a quick tap ' + surface);
    if (allowed) assert.ok(cm.parachute().visible && p.chute.open > 0);
  }
  setPools(null);
}

// Run and jump off a roof. Holding the original jump never pulls, and
// pressing again still works if the tap finishes before the next frame.
for (const hz of [30,60,120]) {
  const {cm,p} = setup(roof.maxY,[roof]);
  p.position.z = 13.2;
  p.jumping = false;
  p.grounded = true;
  cm.keys.forward = cm.keys.up = 1;
  for (let i=0;i<hz*.73;i++) cm.updatePerson(1/hz);
  assert.ok(!p.chute && cm.canParachute() && p.verticalVel < 0);
  cm.keys.up = 0;
  cm.updatePerson(1/hz);
  tap(cm);
  cm.updatePerson(1/hz);
  assert.ok(p.chute.pulled && p.chute.vz > 0 && !p.jumping);
  for (let i=0;i<hz*6 && p.chute;i++) cm.updatePerson(1/hz);
  assert.ok(!p.chute && !p.fallen && p.grounded && !cm.parachute().visible);
}

// F out of a moving car starts a real tumble. The person's ground
// marker stays at zero even when the actual pelvis is far above it.
for (const height of [0,25]) {
  const {cm,p} = setup(0);
  p.jumping = false;
  cm.entities.car = {type:'car', position:v(0,height,0), heading:0, speed:29, airborne:height>0, vy:-3};
  cm.activeMode = 'car';
  const exit = cm.exitJump();
  assert.equal(exit,'thrown');
  cm.setGamepadInput('up',1); // handbrake held through the exit
  cm.setMode('person');
  cm.bailOut(exit);
  for (let i=0;i<15;i++) cm.updatePerson(1/60);
  assert.ok(p.fallen && p.rig.ragdolling && !p.chute && p.position.y === 0);
  const h = p.rig.rag.p[1] - .5, velocity = p.rig.ragdollVelocity(v());
  cm.setGamepadInput('up',0);
  cm.setGamepadInput('up',1);
  cm.updatePerson(1/60);
  if (!height) { assert.ok(p.fallen && !p.chute); continue; }
  assert.ok(p.chute.pulled && !p.fallen && !p.rig.ragdolling);
  assert.ok(Math.abs(p.position.y - h) < .4);
  assert.ok(Math.abs(p.verticalVel - velocity.y) < .5 && Math.abs(p.chute.vz - velocity.z) < 2);
  for (let i=0;i<24;i++) cm.updatePerson(1/60);
  assert.ok(p.chute.pulled, 'held button must not fold the chute');
  cm.setGamepadInput('up',0);
  for (let i=0;i<420 && p.chute;i++) cm.updatePerson(1/60);
  assert.ok(p.grounded && !p.fallen && !cm.parachute().visible);
}

console.log('Parachute clearance, roof jumps, car bailouts, quick taps, held inputs and landings passed');
