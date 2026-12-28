// Drive both rigs at the bar, including the low frame rates seen on phones.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { PersonRig, PERSON_BONES:B } = await import('../../Web/js/pedestrians.js');
const { CoffeeOrder, east, west } = await import('../../Web/js/coffee-order.js');
const { coffeeService } = await import('../../Web/js/coffee-service.js');

const floor = 21.25;
const ground = () => floor, vec = () => new THREE.Vector3();
const hand = vec(), head = vec(), drink = vec(), lip = vec(), turn = new THREE.Quaternion();
const actor = (scale, female) => new PersonRig({ seed:7.13, scale, female });
const stats = { orders:0, drinks:0, gap:0, pickup:0, speed:0, bend:0, drop:Infinity };
const shoulder = vec(), elbow = vec(), forearm = vec(), palm = vec();
function checkArm(rig, right, atCounter = false) {
  // Reconstruct the actual end of the forearm in its bind pose. The
  // cup can meet the lips even when the wrist doubles back on itself.
  rig.boneTransform(right ? B.UPPER_ARM_R : B.UPPER_ARM_L,shoulder,turn);
  rig.boneTransform(right ? B.FOREARM_R : B.FOREARM_L,elbow,turn);
  forearm.set((right ? -1 : 1)*Math.sin(.14),-Math.cos(.14),0)
    .multiplyScalar(.255*rig.s).applyQuaternion(turn);
  palm.subVectors(drink,elbow).sub(forearm);
  stats.bend = Math.max(stats.bend,THREE.MathUtils.radToDeg(forearm.angleTo(palm)));
  // The counter can be shoulder high for the shortest character.
  if (!atCounter) stats.drop = Math.min(stats.drop,(shoulder.y-elbow.y)/rig.s);
}
function scene(hz, scale, lane, leash, female = false) {
  const dt = 1/hz, group = new THREE.Group();
  const shop = { near:true, openNow:true, sp:{rooms:[{floor}]} };
  const order = new CoffeeOrder(group,shop), bar = shop.visits = coffeeService(group,order);
  const staff = {rig:actor(1.045,true),phase:.12,
    spot:{x:-312.2,y:floor,z:74.35,h:1,rx:1,rz:0,yaw:Math.PI,roam:1.5}};
  const p = {type:'person',rig:actor(scale,female),position:vec().set(lane,floor,72.26),heading:.42,speed:0};
  p.rig.applyLook({seed:7.13,scale,female});
  p.rig.leash = leash;
  const cm = {activeMode:'person',visitSerial:3,keys:{},entities:{person:p}};
  let clock = 0;
  function frame() {
    clock += dt;
    order.update(cm,dt);
    if (order.waiting) {
      p.speed = order.approach(cm,p,dt,0,.48);
      const direction = order.waiting ? order.direction : p.heading;
      p.position.x += Math.sin(direction)*p.speed*dt;
      p.position.z += Math.cos(direction)*p.speed*dt;
    }
    p.rig.counterLean = order.lean || 0;
    p.rig.update(dt,p.position.x,p.position.z,p.heading,ground,p);
    p.rig.counterLean = 0;
    order.poseGuest(cm,p);
    bar.begin();
    if (shop.openNow) bar.serve(staff,null,dt,clock);
    else bar.clear();
  }
  return {dt,p,cm,shop,bar,group,staff,order,frame,action:()=>order.action(p,null,cm)};
}

for (const hz of [15,30,60,120]) for (const scale of [.76,.92,1,1.08])
for (const female of [true,false]) for (const leash of [1,-1]) {
  const lane = (leash === 1) === female ? west : east;
  const {p,cm,shop,bar,group,staff,order,frame,action,dt} = scene(hz,scale,lane,leash,female);
  assert.equal(order.action(p),'Order coffee');
  assert(!order.waiting);
  assert.equal(action(),'Order coffee');
  assert.equal(order.hand,leash === 1 ? 1 : 0);
  const prev = vec();
  let steam = 0, first, contact = Infinity, flow = 0, raised = false, pressed = false;
  for (let i=0; i<12*hz && order.t < 2.6; i++) {
    frame();
    const at = bar.takeSteam();
    if (at) {
      steam++;
      assert.deepEqual(at.toArray(),[lane===west ? -312.5 : -311.95,floor+1.19,74.02]);
      assert.equal(bar.takeSteam(),null);
      assert(order.waiting && order.cup.visible);
      assert(staff.rig.handAt(1,hand).distanceTo(at)<.22);
    }
    if (order.cup.visible) {
      drink.setFromMatrixPosition(order.cup.matrixWorld);
      const lid = group.getObjectByName('Coffee lid');
      const stream = group.getObjectByName('Espresso');
      if (stream.visible) {
        const center = vec().setFromMatrixPosition(stream.matrixWorld);
        assert(lid.visible && order.cup.geometry.drawRange.count < order.cup.geometry.index.count);
        assert(Math.hypot(drink.x-center.x,drink.z-center.z)<.002);
        assert(Math.abs(drink.y-floor-1.0691)<.001);
        assert(staff.rig.handAt(1,hand).distanceTo(drink)<.005);
        flow += dt;
      }
      if (lid.visible && flow>1 && lid.position.y>floor+1.03) {
        const center = vec().setFromMatrixPosition(lid.matrixWorld);
        center.y += .08;
        assert(staff.rig.handAt(0,hand).distanceTo(center)<.023);
        raised = true;
      }
      if (!lid.visible && raised) {
        assert.equal(order.cup.geometry.drawRange.count, Infinity);
        pressed = true;
      }
      if (first != null) stats.speed = Math.max(stats.speed,prev.distanceTo(drink)/dt);
      first ??= i;
      prev.copy(drink);
      if (order.t>1.48 && order.t<2 && order.waiting)
        contact = Math.min(contact,drink.distanceTo(p.rig.handAt(order.hand,hand)));
      if (order.carrying) checkArm(p.rig,order.hand,true);
    } else assert.equal(first,undefined,'Cup vanished midway through a handoff');
  }
  assert.equal(steam,1);
  assert(flow>1.95 && flow<2.11 && pressed, 'Pull the shot, lift the lid and press it on');
  assert(order.carrying && !order.waiting);
  assert.equal(order.consumeLabel,'Sip coffee');
  stats.pickup = Math.max(stats.pickup,contact);
  stats.orders++;

  // Leave the shop and let its actors unload. A sip must stay attached
  // to the other hand while walking with a leash.
  shop.near = shop.openNow = false;
  shop.visits = null;
  p.speed = 1.64;
  for (let n=1;n<=5;n++) {
    // The orbit can be looking up over either shoulder when the
    // drink comes up. The same wrist limits apply in first person.
    const yaw = [0, 1.35, -1.35, .75, -.75][n-1];
    const pitch = [0, -.58, -.58, -.58, .5][n-1];
    cm.viewInside = n >= 4;
    order.consume();
    let contact = false;
    for (let i=0;i<4*hz && order.taste;i++) {
      p.position.z += p.speed*dt;
      p.rig.lookAround(dt,yaw,pitch);
      frame();
      assert.equal(bar.takeSteam(),null);
      if (!order.carrying) break;
      assert(order.cup.visible);
      drink.setFromMatrixPosition(order.cup.matrixWorld);
      assert(drink.distanceTo(p.rig.handAt(order.hand,hand)) < .001);
      checkArm(p.rig,order.hand);
      if (order.taste>1.45 && order.taste<1.55) {
        p.rig.headTransform(head,turn);
        lip.set(0,.032,.1).multiplyScalar(scale).applyQuaternion(turn).add(head);
        drink.set(0,.077,-.035).applyMatrix4(order.cup.matrixWorld);
        stats.gap = Math.max(stats.gap,drink.distanceTo(lip));
        contact = true;
      }
    }
    assert(contact);
    assert.equal(order.sips,n);
    stats.drinks++;
  }
  assert(!order.carrying && !order.cup.visible && !order.taste);
}
console.log(stats);
assert(stats.gap<.01);
assert(stats.pickup<.04);
assert(stats.speed<4);
assert(stats.bend<45);
assert(stats.drop>.08);

{
  const {cm,p,order,bar,group,shop,frame,action} = scene(60,1,west,0);
  shop.openNow = false;
  assert(!action());
  shop.openNow = true;
  assert(action());
  assert.equal(action(),'Cancel order');
  assert(!order.waiting);
  assert(action());
  cm.keys.left = true;
  frame();
  assert(!order.waiting);
  cm.keys.left = false;
  assert(action());
  for (let i=0;i<180;i++) frame();
  assert(order.cup.visible && order.waiting);
  assert.equal(bar.takeSteam(),null,'Entering late replayed the extraction');
  assert.equal(action(),'Cancel order');
  assert(!order.cup.visible);
  assert(action());
  frame();
  assert(!order.t && !group.getObjectByName('Espresso').visible, 'New order inherited the previous pour');
  assert(group.getObjectByName('Coffee lid').visible);
  drink.setFromMatrixPosition(order.cup.matrixWorld);
  assert(drink.distanceTo(vec().set(-312.5,floor+1.0691,74.02))<.001,'Cup should start on the tray');
  cm.visitSerial++;
  frame();
  assert(!order.waiting && !order.carrying && !order.focus);
  assert(!order.cup.visible && !group.getObjectByName('Coffee lid').visible);
  assert(action());
  for (let i=0;i<600 && order.waiting;i++) frame();
  assert(order.carrying);
  p.sitting = {};
  for (let i=0;i<650;i++) frame();
  assert.equal(order.sips,1);
  cm.activeMode = 'car';
  frame();
  assert(!order.carrying && !order.cup.visible);
}
