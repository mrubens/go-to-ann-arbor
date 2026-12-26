// Exercise the same two walking rigs, solved hands and cone the camera sees.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { PersonRig, PERSON_BONES } = await import('../../Web/js/pedestrians.js');
const { DairyService, selectedTub } = await import('../../Web/js/dairy-service.js');
const { cases, flavors, ORIGIN_X, ORIGIN_Z, FRONT, ledge } = await import('../../Web/js/dairy-layout.js');

const floor = 22.609, edge = ORIGIN_X + FRONT;
const ground = () => floor, v = () => new THREE.Vector3();
const cup = new THREE.Group();
let open = true;
const counter = new DairyService(cup, {near:true,sp:{open:()=>open,rooms:[{floor}]}});
const actor = (s, female=false) => new PersonRig({ seed: 7.13, scale: s, female });
const guest = { rig: actor(1), position:v(), heading:-Math.PI/2, speed:0 };
const cm = {activeMode:'person', entities:{person:guest}, keys:{}};
const cam = {};
const order = () => counter.action(guest,cam,cm);
for (const row of cases) for (const tub of row.tubs) {
  guest.position.set(edge+.48,floor,ORIGIN_Z+tub.z);
  cam.orbitPitchOffset = tub.x > 4 ? .39 : .09;
  assert.equal(selectedTub(guest,cam),tub);
  assert(counter.action(guest,cam).includes(flavors[tub.flavor][0]));
  assert(!counter.waiting, 'reading the prompt placed an order');
}
open = false;
assert(!order());
open = true;
cam.orbitYawOffset = Math.PI;
assert(!order());
cam.orbitYawOffset = 0;
guest.sitting = {};
assert(!order());
guest.sitting = null;
assert(order());
assert.equal(order(),'Cancel order');
assert(!counter.waiting);

let maxGap = 0, maxJump = 0;
for (const fps of [20,30,60,120]) for (const s of [.76, .92, 1, 1.08]) {
  const dt = 1/fps;
  const staff = {rig:actor(1.045,true),spot:{x:edge-1.25,y:floor,z:ORIGIN_Z+5.3,h:.98,rx:0,rz:1,yaw:Math.PI/2,roam:4.5},phase:.12};
  const p = guest;
  p.rig = actor(s,s<1);
  p.rig.leash = s<1 ? -1 : 1;
  p.position.set(edge+.48,floor,ORIGIN_Z+(s<=.92?8.78:2.09));
  let t=0, scoops=0;
  function frame() {
    t+=dt;
    counter.update(cm,dt);
    if (counter.waiting) counter.approach(cm,p,dt,0,.48);
    p.rig.counterLean = counter.t ? counter.lean : 0;
    p.rig.update(dt,p.position.x,p.position.z,p.heading,ground,p);
    p.rig.counterLean = 0;
    counter.poseGuest(cm,p);
    counter.serve(staff,dt,t);
    if (counter.waiting) {
      // Front of the employee’s shirt at the height of the upper shelf.
      const rotation = new THREE.Quaternion();
      const chest = staff.rig.chestTransform(v(), rotation);
      const shirt = v().set(0,.155,.18).applyQuaternion(rotation).add(chest);
      assert(shirt.x < ORIGIN_X + ledge.back, 'Server leaning through case');
      const { visible, position } = counter.item.cone;
      if (visible && position.x >= ORIGIN_X + ledge.back - .01 && position.x <= ORIGIN_X + ledge.front + .01) {
        assert(position.y - .104 > floor + ledge.height, 'Cone tip through ledge');
      }
    }
    if (counter.eat > .48 && counter.eat < .54) assert(p.rig.tasting > .7);
    if (counter.scoop) { scoops++; counter.scoop=null; }
    if (counter.carrying && counter.t < 2.05) {
      const hand = staff.rig.handAt(1-counter.hand,v());
      const scoop = counter.item.cone.position.clone();
      scoop.y += .096;
      assert(hand.distanceTo(scoop)>.118,'Server withdrew through the scoop');
    }
    if (counter.t>1.34 && counter.t<1.9) {
      const i=counter.hand===1 ? PERSON_BONES.FOREARM_L : PERSON_BONES.FOREARM_R;
      assert(staff.rig.boneTransform(i,v(),new THREE.Quaternion()).y > floor+1.38, 'Elbow through rail');
    }
    for(const r of [staff.rig,p.rig]) assert(r.pose.every(Number.isFinite));
  }
  for(let i=0;i<fps;i++) frame();
  assert(order());
  const cone = counter.item.cone;
  let prev;
  for(let i=0;i<fps*9 && !counter.carrying;i++) {
    frame();
    if (cone.visible) {
      if(prev) maxJump = Math.max(maxJump,prev.distanceTo(cone.position)*fps);
      prev=cone.position.clone();
    }
  }
  assert(counter.carrying, 'server never arrived');
  assert.equal(scoops,1);
  assert.equal(counter.hand,p.rig.leash===-1 ? 0 : 1);
  const gap = staff.rig.handAt(1-counter.hand,v()).distanceTo(p.rig.handAt(counter.hand,v()));
  maxGap = Math.max(gap,maxGap);
  for(let i=0;i<fps;i++) {
    p.position.x+=dt;
    frame();
    assert(p.rig.handAt(counter.hand,v()).distanceTo(cone.position)<.001);
  }
  cm.observing=true;
  frame();
  assert(!cone.visible,'cone in binocular view');
  cm.observing=false;
  for(let bite=1;bite<=4;bite++) {
    counter.bite();
    for(let i=0;i<fps*1.12;i++) frame();
    assert.equal(counter.bites,bite);
    assert.equal(cone.visible,bite!==4);
  }
  assert(!counter.carrying);
  assert.equal(p.rig.tasting,0);
}
assert(maxGap < .1,'Hands did not meet at the sleeve');
assert(maxJump < 2.35,'Cone jumped between frames during handoff');
assert.equal(cup.children.length,1);
for(const reason of ['close','jump','teleport','vehicle','turn']) {
  guest.position.set(edge+.68,floor,ORIGIN_Z+5.4);
  assert(order());
  if(reason==='close') open=false;
  if(reason==='jump') guest.jumping=true;
  if(reason==='vehicle') cm.activeMode='car';
  if(reason==='teleport') cm.visitSerial=2;
  if(reason==='turn') {
    cm.keys.left=1;
    counter.approach(cm,guest,.03,1,.48);
    cm.keys.left=0;
  }
  counter.update(cm,.02);
  assert(!counter.waiting && !counter.item.cone.visible);
  open=true;
  guest.jumping=false;
  cm.activeMode='person';
}
console.log('All 30 tubs, both hands, four heights, four frame rates, interruptions and cleanup OK.');
