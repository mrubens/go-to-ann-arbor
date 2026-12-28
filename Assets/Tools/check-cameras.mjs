// node Assets/Tools/check-cameras.mjs
import assert from 'node:assert/strict';
import { noop } from './offline-scene.mjs';
import { hullAt } from '../../Web/js/hull-contact.js';
const THREE = await import('three/webgpu');
const { CameraSystem, FOLLOW_CAMERAS, nextFollowCamera } = await import('../../Web/js/cameras.js');

assert.deepEqual(FOLLOW_CAMERAS, ['chase', 'pov']);
for (const step of [-1, 1]) {
  assert.equal(nextFollowCamera('chase', step), 'pov');
  assert.equal(nextFollowCamera('pov', step), 'chase');
  assert.equal(nextFollowCamera('drone', step), 'chase');
  assert.equal(nextFollowCamera('diag', step), 'chase');
}

window.addEventListener = document.addEventListener = noop;
const eye = new THREE.Vector3(.4, 1.2, .22);
const car = {
  type: 'car', speed: 24, heading: 0, position: new THREE.Vector3(), chaseDistance: 6,
  chaseHeight: 2, cameraTargetOffset: new THREE.Vector3(0, 1, 0),
  cockpit: { layout: { eye } }, chassisPivot: new THREE.Object3D()
};
const cm = { getActiveEntity: () => car, nearColliders: () => [], getGroundHeight: () => 0 };
const cs = new CameraSystem({ style: {}, addEventListener: noop }, cm, new THREE.PerspectiveCamera(56, 16/9));
const stats = [];
cs.onJumpStats = s => stats.push(s);
let elapsed = 0;
function tick(t = 0, lift = 0) {
  car.airborne = t > 0;
  car.flightTime = t;
  car.vy = lift - 9.8 * t;
  car.position.y = lift * t - 4.9 * t * t;
  car.position.z += car.speed / 60;
  car.chassisPivot.position.copy(car.position);
  cs.update(1/60, elapsed += 1/60);
  assert(cs.camera.position.toArray().every(Number.isFinite));
}
function inSeat() {
  assert.equal(cm.viewInside, true);
  assert.equal(cs.camera.near, .142);
  assert.equal(cs.camera.fov, 68);
  assert(cs.camera.position.distanceTo(eye.clone().add(car.position)) < 1e-6);
}

// The dog has its own low chase camera. A landmark's upward tilt
// should reveal the clock and fade back to the dog's normal view.
{
  const dog = {
    type:'dog', position:new THREE.Vector3(), speed:0, heading:0, rig:{breed:{scale:1}},
    view(out, aim) { out.set(0, 1.25, -4); aim.set(0, .5, 2); }
  };
  const manager = { ...cm, dog, getActiveEntity:()=>dog, dogSight:()=>1 };
  const cam = new CameraSystem({style:{}, addEventListener:noop}, manager, new THREE.PerspectiveCamera(56,16/9));
  cam.resetForTeleport();
  cam.lookUp = 4;
  cam.update(1/60, 0);
  assert.ok(cam.currentLookAt.y > 4);
  dog.speed = 2;
  for (let i=1; i<=180; i++) cam.update(1/60, i/60);
  assert.ok(Math.abs(cam.currentLookAt.y - .5) < .01);
}

// Compare every frame with and without a passenger, from the approach
// through the jump cut and the return to the original driving view.
for (const view of ['chase','pov']) {
  function drive(passenger) {
    const subject = { ...car, position:car.position.clone(), chassisPivot:new THREE.Object3D(), dogPassenger: passenger };
    const manager = { ...cm, getActiveEntity: () => subject };
    const camera = new THREE.PerspectiveCamera(56, 16/9);
    const system = new CameraSystem({ style: {}, addEventListener: noop }, manager, camera);
    system.setCameraPreset(view, true);
    const frames = [];
    let cut = false;
    for (let i = -15; i < 195; i++) {
      const t = i > 0 && i < 120 ? i/60 : 0;
      subject.airborne = t > 0;
      subject.flightTime = t;
      subject.vy = t ? 9.8*(1-t) : 0;
      subject.position.y = 9.8*t - 4.9*t*t;
      subject.position.z += subject.speed/60;
      subject.chassisPivot.position.copy(subject.position);
      system.update(1/60, (i+15)/60);
      cut ||= !!system.jumpCam;
      frames.push([camera.position.toArray(), camera.quaternion.toArray(), camera.near, camera.fov]);
    }
    assert(cut && !system.jumpCam && system.activePresetId === view);
    return frames;
  }
  assert.deepEqual(drive({ phase: 1, out: 1 }), drive(null), view);
}

// Both sides of the car, including reversing the move just as the
// driver is clearing the sill. A reset at F used to move the camera
// several metres from one frame to the next.
for (const hz of [30,60,120]) for (const side of [-1,1]) for (const exit of [.43,1]) {
  const truck = { ...car, speed:0, chaseDistance:8, chaseHeight:2.8 };
  const feet = new THREE.Vector3(side*1.68,0,-.3);
  const person = { type:'person', heading:0, speed:0, position:feet, cameraTargetOffset:new THREE.Vector3(0,1.3,0) };
  const cross = side<0 ? .365 : 0;
  const door = { t:0, span:1+cross, cross, walk:0, feet, heading:0, out:true, door:{ side } };
  let player = truck, t = 0;
  const lens = new THREE.PerspectiveCamera(56,16/9);
  const scene = { ...cm, entities:{ car:truck, person }, getActiveEntity:()=>player };
  const cam = new CameraSystem({ style:{}, addEventListener:noop }, scene, lens);
  cam.resetForTeleport();
  cam.update(1/hz,t);
  const chase = lens.position.clone();
  const step = () => {
    const last = lens.position.clone();
    cam.update(1/hz,t+=1/hz);
    assert(last.distanceTo(lens.position)*hz < 12, [hz,side,exit,t].join(' '));
  };
  player = person;
  scene.doorMove = door;
  const count = Math.round(hz * door.span * exit / .87);
  for (let i=1;i<=count;i++) {
    door.t = exit*i/count;
    step();
  }
  if (exit === 1) {
    scene.doorMove = null;
    for (let i=0;i<hz;i++) step();
    assert(lens.position.distanceTo(chase)>3);
  }
  player = truck;
  door.out = false;
  scene.doorMove = door;
  cam.resetForTeleport(door);
  for (let i=count-1;i>=0;i--) {
    door.t = exit*i/count;
    step();
  }
  scene.doorMove = null;
  for (let i=0;i<hz;i++) step();
  assert(lens.position.distanceTo(chase)<.001);
}

// Dog flight keeps the side window in view at close zoom. On exit
// look under the tail, then fit both falling bodies and open canopies.
for (const hz of [30,60,120]) {
  const v = (x,y,z) => new THREE.Vector3(x,y,z);
  const pilot = { type:'person', position:v(0,100,0), heading:0, speed:0, chute:{t:0,open:0} };
  const craft = { type:'helicopter', position:v(0,100,0), speed:0, heading:0, dogRider:true,
    chaseDistance:15, chaseHeight:5.2, cameraTargetOffset:v(0,2.6,0) };
  const dog = { position:v(-3,100.46,0), companion:{air:{diving:false}} };
  let subject = craft;
  const camera = new THREE.PerspectiveCamera(56,16/9);
  const system = new CameraSystem({style:{}, addEventListener:noop},
    { ...cm, dog, getActiveEntity:()=>subject }, camera);
  const check = point => {
    const q = point.clone().project(camera);
    assert(Math.abs(q.x)<.9 && Math.abs(q.y)<.92 && q.z>0 && q.z<1, [hz, pilot.chute.t, q.x, q.y, q.z].join(' '));
  };
  if (hz === 60) system.onResize(393,852,true);
  system.setCameraPreset('chase',true);
  Object.assign(system,{orbitYawOffset:2.3,orbitPitchOffset:-.1,zoomMultiplier:.45,userOrbitTimer:2});
  system.update(1/hz,0);
  camera.updateMatrixWorld();
  check(v(-1.27,101.4,-.2));
  assert(Math.abs(craft.position.clone().project(camera).x)<.05, 'orbit around cabin');
  subject = pilot;
  dog.companion.air.diving = true;
  system.resetForTeleport();
  for (let i = 0; i < 3*hz; i++) {
    const t = pilot.chute.t = i/hz;
    const open = pilot.chute.open = Math.min(1,Math.max(0,(t-.72)*4));
    pilot.position.y -= 7/hz;
    dog.position.set(-3-2.56*open,pilot.position.y+.46,0);
    system.update(1/hz,t);
    camera.updateMatrixWorld();
    check(pilot.position);
    check(dog.position);
    if (t < .51) assert(camera.position.y-pilot.position.y<.65,'clear the tail');
    if (t>1.3) {
      check(v(0,pilot.position.y+6.71,0));
      check(v(-5.56,dog.position.y+3.2,0));
    }
  }
  system.release();
}

cs.setCameraPreset('pov', true);
tick();
inSeat();
tick(.32, 2); // a small hop
inSeat();
tick();
for (const view of ['pov', 'chase']) {
  cs.setCameraPreset(view, true);
  tick();
  for (let i = 1; i < 120; i++) {
    tick(i/60, 9.8);
    assert.equal(cs.activePresetId, view);
    if (i < 18) { assert(!cs.jumpCam); continue; }
    assert(cs.jumpCam);
    assert.equal(cm.viewInside, false);
    assert.equal(cs.camera.near, .35);
    assert.equal(cs.camera.fov, 40);
    assert(cs.camera.position.distanceTo(car.position) > 5);
  }
  tick();
  assert(cs.jumpCam); // hold the landing
  for (let i = 0; i < 65 && cs.jumpCam; i++) tick();
  assert(!cs.jumpCam);
  assert.equal(cs.activePresetId, view);
  if (view === 'pov') inSeat();
  else assert.equal(cm.viewInside, false);
}
assert.equal(stats.length, 2);
assert.deepEqual(stats[0].air, stats[1].air);
assert(stats.every(s => s.distanceFt > 150 && s.heightFt > 15));
// If a wall crash leaves the cockpit upside down, keep the shot until
// the car is driveable again. Resume the same view on that frame.
{
  cs.setCameraPreset('pov', true);
  tick();
  car.tumble = { wallImpact: true };
  tick(.35, 9.8);
  assert(cs.jumpCam);
  car.speed = 0;
  for (let i = 0; i < 105; i++) tick();
  assert(cs.jumpCam && !cm.viewInside);
  car.tumble = null;
  tick();
  assert(!cs.jumpCam);
  inSeat();
  assert.equal(stats.length, 3);
}
// A trunk in front of the first camera passes across the car between
// the apex and landing checks. The opposite side has an open view.
{
  cs.setCameraPreset('chase', true);
  cs.resetForTeleport();
  car.speed = 32;
  const tree = { kind: 'tree', x: 12, z: car.position.z + 37.5, height: 13, g: 0, trunk: .5 };
  cm.nearColliders = () => [{ knock: tree }];
  tick(.3, 10);
  assert(cs.jumpCam && cs.camera.position.x < 0, 'trunk in the pan');
  cs.resetForTeleport();
  cm.nearColliders = () => [];
  tick(.3, 10);
  assert(cs.jumpCam && cs.camera.position.x > 0, 'unobstructed low shot');
  const carSide = cs.camera.position.x;
  cs.resetForTeleport();
  car.bike = true;
  tick(.3, 10);
  assert(cs.jumpCam && cs.camera.position.x > 0 && cs.camera.position.x < carSide && cs.camera.fov === 35, 'frame the rider more closely');
  delete car.bike;
  cs.resetForTeleport();
  // On a flight out of the stadium, wait for the rim, then frame the
  // car side-on at the top of its arc in either driving view.
  car.speed = 53;
  for (const view of ['pov', 'chase']) {
    cs.setCameraPreset(view, true);
    tick();
    tick(.35, 22);
    assert(!cs.jumpCam);
    tick(.75, 22);
    assert(cs.jumpCam && cs.camera.position.y > 20 && cs.camera.fov < 35);
    cs.resetForTeleport();
  }
  car.speed = 24;
  tick();
}
cs.setCameraPreset('drone', true);
tick(.5, 9.8);
assert(!cs.jumpCam);
cs.setCameraPreset('action', true); // previous save
assert.equal(cs.activePresetId, 'chase');
// Helmet view cuts out for a spin, even from rest. A hop keeps the
// rider's eye and neither trick should produce the big-jump scoreboard.
delete car.cockpit;
car.bike = car.quiet = true;
car.riderMesh = { visible: true, position: eye.clone() };
car.bmx = { spinning: false };
for (const speed of [0, 6]) {
  car.speed = speed;
  cs.setCameraPreset('pov', true);
  tick();
  tick(.21, 4.2);
  assert(!cs.jumpCam && cm.viewInside);
  tick();
  car.bmx.spinning = true;
  tick(.04, 4.2);
  assert(cs.jumpCam?.trick && !cm.viewInside);
  assert(cs.camera.position.toArray().every(Number.isFinite));
  car.bmx.spinning = false;
  for (let i = 0; i < 16; i++) tick();
  assert(!cs.jumpCam && cm.viewInside);
  assert.equal(cs.activePresetId, 'pov');
  assert.equal(stats.length, 3);
}

// One V press, one frame. The LCD should never lag a change of
// view, a cinematic cut or a glance over the rider's shoulder.
{
  const { makeBikeDial } = await import('../../Web/js/motorcycles.js');
  const dial = car.bikeDial = makeBikeDial();
  cm.entities = { car };
  cm.keys = {};
  delete car.bmx;
  car.quiet = false;
  car.nos = { left: 1, on: 0 };
  car.gears = true;
  car.speed = 14;
  cs.setCameraPreset('pov', true);
  tick();
  assert(dial.panel.visible && dial.reading);
  const version = dial.panel.material.map.version;
  cm.keys.lookBack = 1;
  tick();
  assert(!dial.panel.visible);
  cm.keys.lookBack = 0;
  tick();
  assert(dial.panel.visible && dial.panel.material.map.version > version);
  tick(.48, 10);
  assert(cs.jumpCam && !dial.panel.visible);
  for (let i = 0; i < 70 && cs.jumpCam; i++) tick();
  assert(dial.panel.visible);
  cs.setCameraPreset('chase', true);
  tick();
  assert(!dial.panel.visible);
  delete car.bikeDial;
}

// The paddler's high hand is within a forearm's length of the eye.
{
  const kayak = { type: 'kayak', boat: 'kayak', position: new THREE.Vector3(), heading: 0,
    speed: 0, chaseHeight: 2.3, chaseDistance: 7.6, cameraTargetOffset: new THREE.Vector3(0, .85, 0) };
  cm.getActiveEntity = () => kayak;
  for (const [view, near] of [['pov', .075], ['chase', .35]]) {
    cs.setCameraPreset(view, true);
    cs.update(1/60, elapsed += 1/60);
    assert.equal(cs.camera.near, near);
  }

  // The cockpit belongs at the occupied seat, including on a turn
  // as the hull rises. A centreline camera cuts through the rider.
  kayak.tiltPivot = new THREE.Group();
  kayak.paddlerRig = {s:.85};
  kayak.heading = Math.PI / 2;
  cs.setCameraPreset('pov',true);
  for (const [boat,x,y,z] of [['paddleboat',.32,.35,-.205],['motorboat',-.52,.4,-.36]]) {
    kayak.boat = boat;
    kayak.seat = new THREE.Vector3(x,y,z);
    if (boat === 'motorboat') {
      kayak.tiltPivot.position.y = .14;
      kayak.tiltPivot.rotation.set(-.105,0,.155);
    }
    cs.update(1/60, elapsed += 1/60);
    const local=cs.currentPos.clone().applyAxisAngle(new THREE.Vector3(0,1,0),-kayak.heading);
    kayak.tiltPivot.worldToLocal(local);
    assert.equal(cs.camera.near,.075);
    assert(Math.abs(local.x-x)<.002, boat+' cockpit on wrong side');
    assert(Math.abs(local.y-y-.79*.85)<.002, boat+' cockpit height');
    assert(local.z>z && local.z<z+.24);
  }
  kayak.heading = 0;
  delete kayak.paddlerRig;
  delete kayak.seat;
  delete kayak.tiltPivot;
  cs.setCameraPreset('chase',true);
  // At close zoom the old aim point was five metres ahead of the
  // solo paddler, sending the boat off screen in a side view. Project
  // each waterline, the helm and the rider through a complete orbit.
  const orbit = new CameraSystem({ style: {}, addEventListener: noop }, cm, new THREE.PerspectiveCamera(56, 16/9));
  const projected = new THREE.Vector3();
  for (const [boat, chaseDistance] of Object.entries({
    kayak:7.6, canoe:8.4, rowboat:8.4, paddleboat:7.6, tube:6.4, motorboat:11
  })) {
    Object.assign(kayak,{boat,chaseDistance});
    const outline = hullAt(0, 0, 0, boat).points;
    for (const pair of [false,true]) for (const zoom of [.45,.6,1,1.5,2.4])
      for (let k=0; k<48; k++) for (const tilt of [0,.09,.31,.48,.68]) {
        kayak.dogRider = pair;
        orbit.orbitYawOffset = k * Math.PI / 24;
        orbit.orbitPitchOffset = tilt;
        orbit.zoomMultiplier = zoom;
        orbit._snap = true;
        orbit.update(1/60, elapsed += 1/60);
        orbit.camera.updateMatrixWorld(true);
        for (let i=0; i<outline.length; i+=2) {
          const p = projected.set(outline[i],.18,outline[i+1]).project(orbit.camera);
          assert(Math.abs(p.x)<.95 && p.y>-.78 && p.y<.93 && p.z<1,boat+' hull lost');
        }
        for (const y of [.55,boat==='motorboat'?1.49:1.12]) {
          const p = projected.set(0,y,0).project(orbit.camera);
          assert(Math.abs(p.x)<.72 && p.y>-.68 && p.y<.89 && p.z<1,boat+' rider lost');
        }
      }
  }

  // Both directions including X. Until both ends pass the deck, the
  // sightline must clear its .69 m beams and the camera's near plane.
  const span = (x, z) => Math.abs(z) <= 1.5 ? 2.75 : -Infinity;
  for (const sign of [-1, 1]) for (const hz of [25, 60, 120]) {
    let prev = 2.91;
    for (let z = -20; z <= 20; z += 6 / hz) {
      kayak.position.z = z;
      cs.currentPos.set(0, 2.91, z + 8 * sign);
      cs.currentLookAt.set(0, 2.4, z - 5 * sign);
      cs.clearFootbridge(kayak.position, 1 / hz, span);
      const eye = cs.currentPos;
      if (Math.min(z, eye.z) <= 1.5 && Math.max(z, eye.z) >= -1.5) {
        assert(eye.y <= 1.65 && eye.y > 1.25);
        assert(cs.currentLookAt.y < eye.y);
      }
      assert(Math.abs(prev - eye.y) < .18);
      prev = eye.y;
    }
    assert(prev > 2.9);
  }
}

// The dog rides in front between the boots. Check the sightline at
// the rider's shoulders, the direction downhill and a full orbit.
{
  const rider = { type:'person', speed:0, heading:0, position:new THREE.Vector3(),
    chaseDistance:4.8, chaseHeight:2.4, cameraTargetOffset:new THREE.Vector3(), sled:{} };
  cm.getActiveEntity = () => rider;
  cm.keys = {};
  for (const pair of [false,true]) {
    rider.dogRider = pair;
    for (const heading of [0,1.07,2.36,4.92]) {
      rider.heading = heading;
      const s = Math.sin(heading), c = Math.cos(heading);
      const side = a => a.x*c-a.z*s, ahead = a => a.z*c+a.x*s;
      cs.setCameraPreset('chase',true);
      cs.orbitYawOffset = cs.orbitPitchOffset = 0;
      cs.zoomMultiplier = 1;
      for (let j=0; j<75; j++) cs.update(1/60,elapsed+=1/60);
      const eye = cs.currentPos, aim = cs.currentLookAt;
      assert.ok(ahead(eye)<-2 && ahead(aim)>1 && Math.abs(side(aim))<.02);
      const atShoulder = side(eye) * (.49+.25) / (.49-ahead(eye));
      if (pair) assert.ok(Math.abs(atShoulder)>.255);
      else assert.ok(Math.abs(atShoulder)<.01);
    }
  }
  rider.dogRider = true;
  cs.isDragging = true;
  for (let i=0; i<=48; i++) {
    cs.orbitYawOffset = i*Math.PI/24;
    cs.zoomMultiplier = .51;
    cs.update(1/60,elapsed+=1/60);
    assert(cs.currentPos.toArray().every(Number.isFinite));
  }
  cs.isDragging = false;
  cs.resetForTeleport();
}

// No one-frame peek through a facade when walking up to it, looking
// back or switching straight to a zoomed-out chase. Test the actual
// near rectangle, independent of the renderer's depth convention.
const person = { type: 'person', speed: 0, heading: 0, position: new THREE.Vector3(), chaseDistance: 4.8,
  chaseHeight: 2.4, cameraTargetOffset: new THREE.Vector3(0, -.35, 0), rig: {} };
cm.getActiveEntity = () => person;
// In first person both the serving hand and the player's sleeve
// are in the near field. Bound their parallax on transfer, when
// finishing the cone and when cutting the reach short.
for (const fps of [24, 30, 60, 120]) for (const interrupted of [false, true]) {
  const counter = { lean:0, carrying:false };
  const camera = new THREE.PerspectiveCamera(56, 16/9);
  const system = new CameraSystem({ style: {}, addEventListener: noop }, { ...cm, walkIns:{ counter } }, camera);
  system.setCameraPreset('pov', true);
  const eye = new THREE.Vector3();
  for(let k=0;k<=4*fps;k++) {
    const t=k/fps;
    const { smoothstep } = THREE.MathUtils;
    counter.lean = interrupted && t>1.65 ? 0 : .316*smoothstep(t,1.02,1.63)*(1-smoothstep(t,1.75,2.19));
    counter.carrying = !interrupted && t>1.75 && t<3;
    system.update(1/fps,t);
    if(k) assert(eye.distanceTo(camera.position)*fps<1.3, 'one-frame step at the counter');
    eye.copy(camera.position);
    if(t===2.5) assert(Math.abs(eye.z-(interrupted?.24:.169))<.001);
  }
  assert(Math.abs(eye.z-.24)<.001);
  system.release();
}
// Leave room for the street, a passer-by ahead, and the bottom control
// strip. Check screen coordinates after the moving camera has settled.
for (const speed of [0, 1.6, 5.5]) {
  for (const heading of [0, 1, -2.8]) {
    const camera = new THREE.PerspectiveCamera(56, 16/9);
    const system = new CameraSystem({ style: {}, addEventListener: noop }, cm, camera);
    system.setCameraPreset('chase', true);
    Object.assign(person, { speed, heading });
    for (let j = 0; j < 100; j++) system.update(1/60, elapsed += 1/60);
    camera.updateMatrixWorld();
    const toe = person.position.clone().project(camera);
    const head = person.position.clone().setY(1.78).project(camera);
    assert(toe.y > -.69 && toe.y < -.46, 'boots above the keyboard hints');
    assert(head.y - toe.y > .70 && head.y - toe.y < .95, 'walk fills 35–48% of the view');
    assert(head.x < -.08 && head.x > -.18, 'open sightline along the sidewalk');
    system.release();
  }
}
person.speed = 0;
cm.solidAt = (x, y, z) => z > .48;
cm.keys = {};
const lens = cs.camera;
for (const aspect of [16/9, 9/16, 32/9]) {
  cs.onResize(900 * aspect, 900, true);
  for (const view of ['pov', 'chase']) for (const zoom of [1, 2.4]) {
    for (let i = 0; i < 360; i++) {
      cs.setCameraPreset(view, true);
      cm.keys.lookBack = i >= 180;
      person.heading = (i % 180) * Math.PI / 180;
      cs.zoomMultiplier = zoom;
      cs.update(1/60, elapsed += 1/60);
      const y = lens.near * Math.tan(lens.fov * Math.PI / 360);
      assert(lens.position.z < .48);
      for (const x of [-1, 1]) for (const h of [-1, 1]) {
        const q = new THREE.Vector3(x * y * lens.aspect, h * y, -lens.near).applyQuaternion(lens.quaternion).add(lens.position);
        assert(q.z < .48, `${view}, aspect ${aspect}, yaw ${i}°, lens corner through wall`);
      }
      if (view === 'pov') {
        const toward = new THREE.Vector3(Math.sin(i*Math.PI/180), 0, Math.cos(i*Math.PI/180));
        assert(lens.position.dot(toward) > .19, 'Looking back through own head');
      }
    }
  }
}

// Rotate beside a window and zoom through the transition. A rider
// carrying a dog in the basket looks several metres down the road.
for (const hz of [30, 60, 120]) {
  const e = { type:'cyclist', dogRider:{}, heading:0, speed:0, chaseDistance:4.8, chaseHeight:2.05,
    position:new THREE.Vector3(), cameraTargetOffset:new THREE.Vector3(0,.94,0) };
  const camera = new THREE.PerspectiveCamera(56, 16/9);
  const m = { getActiveEntity:() => e, keys:{}, solidAt:(x,y,z) => z > .65 };
  const sys = new CameraSystem({ style:{}, addEventListener:noop }, m, camera);
  sys.setCameraPreset('chase', true);
  sys.isDragging = true;
  const previous = new THREE.Quaternion();
  let peak = 0;
  for (let i = 0; i <= hz*6; ++i) {
    const a = i * Math.PI / (3*hz);
    sys.orbitYawOffset = a;
    sys.orbitPitchOffset = .09+.33*Math.sin(2*a);
    sys.zoomMultiplier = 1+.46*Math.sin(3*a);
    sys.update(1/hz, elapsed += 1/hz);
    assert(camera.position.z < .65);
    if (i) peak = Math.max(peak, previous.angleTo(camera.quaternion)*hz);
    previous.copy(camera.quaternion);
  }
  assert(peak < 7, `rapid turn at the window, ${peak} radians/sec at ${hz} Hz`);
  sys.release();
}

// At speed the tyres should still be in the lower part of the shot.
for (const hz of [30, 60, 120]) {
  for (const e of [
    { type: 'car', bodySpec: {}, chaseDistance: 6.9, chaseHeight: 2.12, boxL: 2.18 },
    { type: 'cyclist', chaseDistance: 4.8, chaseHeight: 2.05, boxL: 1 },
    { type: 'car', bike: true, chaseDistance: 3.91, chaseHeight: 1.53, boxL: 1 }
  ]) {
    const camera = new THREE.PerspectiveCamera(56, 16/9);
    let wall = Infinity;
    const m = { getActiveEntity: () => e, keys:{}, solidAt: (x,y,z) => z < -wall };
    const sys = new CameraSystem({ style:{}, addEventListener:noop }, m, camera);
    sys.setCameraPreset('chase', true);
    Object.assign(e, { position:new THREE.Vector3(), heading:0, cameraTargetOffset:new THREE.Vector3(0,.96,0) });
    for (const speed of [0, 9, 28, 60]) {
      e.speed = speed;
      for (let i = 0; i < hz*2; i++) sys.update(1/hz, elapsed += 1/hz);
      camera.updateMatrixWorld();
      const rear = new THREE.Vector3(0,0,-e.boxL).project(camera);
      assert(rear.y < -.42 && rear.y > -.88, [e.type, speed, rear.y].join(' '));
    }
    e.speed = 12;
    // Even at full steering lock or on a contact impulse the lens
    // should stay still until the subject actually changes direction.
    for (let i = 0; i < hz; i++) {
      e.angularVel = i % 2 ? .8 : -.8;
      sys.update(1/hz, elapsed += 1/hz);
      assert(Math.abs(sys.currentLookAt.x) < .001, 'steering tap without a turn');
    }
    // Simulate a real bend, including a heading wrap. Measure relative
    // to the eased arm as the camera itself is following the car.
    for (let i = 0; i < hz*2; i++) {
      e.heading = (i+1)*.8/hz - (i >= hz ? 2*Math.PI : 0);
      sys.update(1/hz, elapsed += 1/hz);
    }
    const a = sys.followOffset, b = sys.followLookOffset;
    const lead = (a.x*b.z-a.z*b.x)/Math.hypot(a.x,a.z);
    assert(lead > .4 && lead < .65, 'subtle look into a sustained turn '+lead);
    e.heading = 0;
    m.keys.lookBack = true;
    sys.update(1/hz, elapsed += 1/hz);
    assert(Math.abs(sys.currentLookAt.x) < .001, 'manual look overrides steering');
    m.keys.lookBack = false;
    wall = e.boxL + .22;
    sys.update(1/hz, elapsed += 1/hz);
    assert(camera.position.z > -wall && camera.position.y > 2.45, 'clear garage and roof');
    sys.release();
  }
}

// The brick piers along Depot St are thinner than the spacing between
// the camera's height samples. A diagonal orbit must stop in front of one
// even when only the side of a wide lens is crossing it.
{
  const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
  const { polygonStripEntry } = await import('../../Web/js/building-collision.js');
  const points = coords => coords.map(([x,z]) => ({x,z}));
  const pier = { minX: .124, maxX: 1.8, minY: -.4, maxY: 4.6, minZ: -2.82, maxZ: -2.14,
    polygon: { outer: points([[.124,-2.26],[.165,-2.14],[1.8,-2.7],[1.76,-2.82]]), holes: [] } };
  const arm = Object.create(ThirdPersonControllerManager.prototype);
  arm.nearColliders = () => [pier];
  assert.equal(arm.cameraWallLimit(0,1,0,0,1,-7,.09,[pier]), Infinity);
  assert.equal(arm.cameraWallLimit(0,1,0,0,1,-7,.23,[pier]), 2.14/7);
  assert.equal(arm.cameraWallLimit(0,6,0,0,1,-7,.23,[pier]), Infinity);
  assert.equal(arm.cameraWallLimit(0,1,0,0,1,-7,.23,[{...pier,stepOn:true}]), Infinity);
  const court = {
    outer: points([[-5,-6],[5,-6],[5,6],[-5,6]]),
    holes: [points([[-2,-2],[2,-2],[2,2],[-2,2]])]
  };
  assert.equal(polygonStripEntry(court,0,0,-10,0,.16,0,1), .2);
  const sys = new CameraSystem({style:{},addEventListener:noop},arm,new THREE.PerspectiveCamera(58,32/9,.12,500));
  sys.currentPos.set(0,2,-7);
  sys.currentLookAt.set(0,1,1);
  sys.pullClear({type:'car',bodySpec:{},speed:16,boxL:1.92,chaseHeight:2,position:new THREE.Vector3()},1/30);
  assert(sys.currentPos.z > -2.14 && sys.currentPos.z < -1.6, 'lens at Depot St pier');
  sys.release();
}

// Orbiting a resting player near the curb. All samples use the same
// grid query, including thin corners of the lens and the car roof.
{
  const v = (...xyz) => new THREE.Vector3(...xyz);
  const trunk = {knock:{kind:'tree'}, minX:-.32, maxX:.32, minY:0, maxY:7, minZ:-4.2, maxZ:-3.56};
  const car = {parked:{pitch:.1,roll:-.03}, obb:{cx:0,cz:-4,hx:.95,hz:2,cs:1,sn:0}, minY:0,maxY:1.6,cameraRoof:2.3};
  let calls=0, wall=Infinity, nearby=[trunk];
  const manager = {
    nearColliders(x,z,reach,ordered) {
      assert.equal(ordered,false);
      calls++;
      return nearby;
    },
    solidAt(x,y,z,list) {
      assert.equal(list,nearby);
      return z < -wall;
    }
  };
  const lens = new THREE.PerspectiveCamera(56,16/9,.1);
  const sys = new CameraSystem({style:{},addEventListener:noop}, manager, lens);
  function aim(e) {
    sys.currentPos.set(0,1.48,-5);
    sys.currentLookAt.set(0,1.15,2);
    const n = calls;
    sys.pullClear(e,1/60);
    assert.equal(calls,n+1);
  }
  for (let f=0; f<36; f++) aim(person);
  assert(sys.currentPos.z > -3.55 && sys.currentPos.z < -2.6);
  nearby=[car];
  for (let f=0; f<180; f++) aim(person);
  // The roof slopes up toward the player. Just clearing the lens
  // at the rear of the van still puts their head behind the front.
  for (const z of [-2, -4, -5]) {
    const roof = car.cameraRoof + car.parked.pitch*(z-car.obb.cz);
    const ray = 1.27 + (sys.currentPos.y-1.27)*z/sys.currentPos.z;
    assert(ray > roof + .08, 'line to the player clears the high end of the roof');
  }
  assert(sys.currentPos.y <= 1.48 + 3.6, 'bounded arm lift');
  nearby=[];
  for (let f=0; f<180; f++) aim(person);
  assert(sys.currentPos.y < 1.49 && sys.currentPos.z < -4.98);
  wall=.65;
  const bike = {type:'cyclist', speed:0, position:v(), dogRider:{}, chaseHeight:2.05};
  aim(bike);
  lens.position.copy(sys.currentPos);
  lens.lookAt(sys.currentLookAt);
  lens.updateMatrixWorld();
  assert(lens.position.z > -wall && lens.position.y > 2.5);
  const head = v(0,1.58,0).project(lens);
  assert(Math.abs(head.y) < .53 && head.z < 1);
  sys.release();
}

// A superbike hitting a wall cannot launch its rider through the
// building. Put the camera on the rider's side even when the rest of
// the predicted flight clears the opposite side.
cs.onResize(1600, 900);
cm.keys.lookBack = false;
cs.setCameraPreset('chase', true);
person.heading = 0;
person.rig = { ragdolling: true, rag: { p: [0, .94, 0], time: 0, still: 0 } };
person.fallen = { launch: { vx: 0, vy: 4.1, vz: 18 } };
cm.solidAt = (x, y, z) => z > 1 && z < 8;
cm.nearColliders = () => [{ minX: -40, maxX: 40, minZ: 1, maxZ: 8, minY: 0, maxY: 12 }];
cs.update(1/60, elapsed += 1/60);
assert(cs.jumpCam && lens.position.z < 1);
assert(lens.position.distanceTo(person.position) < 9);

// A light fall can leave the rider facing out with their back to a wall.
// Stay on the open side as they get up, then ease back behind them.
{
  const wall = (x, y, z) => z < -.55;
  cm.solidAt = wall;
  cm.nearColliders = () => [];
  cs.resetForTeleport();
  cm.keys.lookBack = false;
  person.heading = Math.PI;
  person.rig = {};
  person.fallen = { getUp: -1 };
  cs.update(.04, elapsed += .04);
  person.heading = .18;
  person.fallen.getUp = 0;
  for (let j = 0; j < 40; j++) {
    cs.update(.04, elapsed += .04);
    person.fallen.getUp += .04;
    assert(lens.position.z > 2, 'The wall hid the recovering rider');
  }
  person.fallen = null;
  person.speed = 4;
  for (let j = 0; j < 70; j++) {
    person.position.z += .16;
    cs.update(.04, elapsed += .04);
    assert(lens.position.z > -.55);
  }
  assert(lens.position.z < person.position.z - 3);
  cs.setCameraPreset('pov', true);
  cs.update(.04, elapsed += .04);
  assert(lens.getWorldDirection(new THREE.Vector3()).z > .95);
}

// Fast, small pitch changes on a low car are tiring through the
// windscreen. Keep the eye in the seat and the lateral response exact.
{
  const { BODY_SPECS, carLayout } = await import('../../Web/js/cars.js');
  const { driverView, drivingPosition } = await import('../../Web/js/cockpit-layout.js');
  const spec = BODY_SPECS.supercar, layout = drivingPosition(spec, carLayout(spec));
  const pivot = new THREE.Object3D();
  const c = { type: 'car', speed: 5, heading: 0, position: pivot.position, chassisPivot: pivot, cockpit: { layout } };
  const m = { ...cm, getActiveEntity: () => c, keys: {} };
  const sys = new CameraSystem({ style: {}, addEventListener: noop }, m, new THREE.PerspectiveCamera(56, 16/9));
  const pos = new THREE.Vector3(), at = pos.clone(), ray = pos.clone();
  sys.setCameraPreset('pov', true);
  for (const hz of [30, 60, 120]) {
    let raw = 0, steady = 0, prev, prevRaw;
    for (let i = 0; i < 2 * hz; i++) {
      const wave = Math.sin(i * Math.PI * 10 / hz);
      c.position.set(0, .015 * wave, c.speed * i / hz);
      pivot.rotation.x = .014 * wave;
      sys.update(1/hz, elapsed += 1/hz);
      driverView(layout, pivot.matrixWorld, pos, at, sys.orbitYawOffset, sys.orbitPitchOffset, 0);
      const y = sys.camera.getWorldDirection(ray).y, base = at.sub(pos).normalize().y;
      if (i) { raw += Math.abs(base - prevRaw); steady += Math.abs(y - prev); }
      prev = y; prevRaw = base;
      assert(Math.abs(pos.z - sys.camera.position.z) < 1e-6 && Math.abs(pos.y - sys.camera.position.y) < .017);
    }
    assert(steady < raw * .4 && steady > 0, 'smooth out paving without eliminating feedback');
  }
  for (const test of [{ speed: 27 }, { speed: 4, airborne: true }, { airborne: false, treeJolt: .9 }]) {
    Object.assign(c, test);
    pivot.rotation.x += .08;
    sys.update(1/60, elapsed += 1/60);
    driverView(layout, pivot.matrixWorld, pos, at, sys.orbitYawOffset, sys.orbitPitchOffset, 0);
    assert(pos.distanceTo(sys.currentPos) < 1e-6 && at.distanceTo(sys.currentLookAt) < 1e-6);
  }
  sys.release();
}

// A shoulder check keeps the eye close enough for the helmet mask
// on a bicycle, an e-scooter and a motorbike. At a shop wall all
// four corners of the lens stay on the pavement.
for (const ride of ['cyclist','escooter','superbike']) {
  const bike = {type:'cyclist',heading:0,speed:8,position:new THREE.Vector3(),chaseDistance:4.8,
    chaseHeight:2.05,cameraTargetOffset:new THREE.Vector3(0,1.35,0),riderRig:{headPosition:new THREE.Vector3()}};
  const head = bike.riderRig.headPosition;
  if (ride !== 'cyclist') {
    delete bike.riderRig;
    Object.assign(bike,{type:'car', bike:true, quiet:ride === 'escooter', riderMesh:{visible:true, position:head}});
  }
  const controller = {getActiveEntity:()=>bike,keys:{},getGroundHeight:()=>0};
  for (const aspect of [9/16,16/9,32/9]) {
    const lens = new THREE.PerspectiveCamera(56,aspect);
    const sys = new CameraSystem({style:{}, addEventListener:noop},controller,lens);
    sys.setCameraPreset('pov',true);
    sys.isDragging = true;
    for (let i=0; i<360; i++) {
      const a = i*Math.PI/180;
      const h = head.set(.42*Math.sin(a*3),1.54,.11);
      sys.orbitYawOffset = a;
      controller.keys.lookBack = +(i>=180);
      sys.update(1/60,elapsed+=1/60);
      assert(lens.position.distanceTo(h)<.32, 'looking through own helmet');
      assert.equal(lens.near,.1);
      const w = lens.near * Math.tan(lens.fov * Math.PI/360);
      for (const x of [-1,1]) for (const y of [-1,1]) {
        const q = new THREE.Vector3(x*w*aspect,y*w,-lens.near).applyQuaternion(lens.quaternion).add(lens.position);
        assert(Math.hypot(q.x,q.z)<.65, 'looking through a wall on the bicycle');
      }
    }
    sys.release();
  }
}

// A glance changes the rider's head and helmet without moving their
// grip, including when switching between independently posed riders.
{
  const { PersonRig } = await import('../../Web/js/pedestrians.js');
  const { motoRiderPose } = await import('../../Web/js/motorcycles.js');
  globalThis.__menorahWatch?.unref();
  const root = new THREE.Group(), v = (...args)=>new THREE.Vector3(...args);
  const rider = new PersonRig(), paddler = new PersonRig(), driver = new PersonRig();
  cm.entities = {person:{rig:driver}};
  const bike = {type:'cyclist',riderRig:rider}, boat = {type:'kayak',paddlerRig:paddler};
  let previous;
  for (const [entity,rig,pose] of [
    [car,driver,()=>driver.perch(root,motoRiderPose('scooter'))],
    [bike,rider,()=>rider.ride(root,0,{seat:v(0,.91,-.2),bars:v(0,1.04,.48),bracket:v(0,.32,0)})],
    [boat,paddler,()=>paddler.paddle(root,v(0,.14,0),[v(.34,.72,.39),v(-.34,.72,.39)],.12)]
  ]) {
    pose();
    const hands=[rig.handAt(0,v()),rig.handAt(1,v())], facing=rig.headQuaternion.clone();
    for (let i=0;i<60;i++) cs.directGaze(1/60,entity,1.6,-.58);
    pose();
    if (previous) assert.equal(previous.gaze,null);
    previous=rig;
    const angle = facing.angleTo(rig.headQuaternion);
    assert(angle>.9 && angle<1.2);
    for (const i of [0,1]) assert(hands[i].distanceTo(rig.handAt(i,v()))<1e-6);
  }
  cs.resetForTeleport();
  assert.equal(paddler.gaze,null);
}
cs.release();
console.log('Passed camera controls, jumps, landings, dog skydiving, BMX tricks, walking lens clearance and crash framing');
