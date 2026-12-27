// node Assets/Tools/check-lamp-impacts.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { lampBodies } = await import('../../Web/js/lamp-contact.js');
const { createKnockdowns } = await import('../../Web/js/knockdowns.js');
const { fallingLog, poseLog, rideLogs, trunkContact } = await import('../../Web/js/tree-contact.js');
const { groundHeight } = await import('../../Web/js/terrain.js');
globalThis.__menorahWatch?.unref();

const x = -108.6, z = -4.8, g = groundHeight(x, z);
const near = (a, b, label) => assert(Math.abs(a - b) < .001, label + ' ' + a + ' vs ' + b);
function run(style, speed, { offset = 0, lateral = 0, mass = 1500, hz = 60, yaw = .63, corner } = {}) {
  const post = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 1);
  const base = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, g, z);
  post.setMatrixAt(0, base);
  const counts = { fall: 0, lamp: 0, ground: 0, lie: 0, reports: 0 };
  const lamp = { x, z, g, kind: 'lamp', ...lampBodies[style], parts: [post, 0], down: false,
    arm: style === 'cobra' ? { x:x + 2.24*Math.cos(yaw), z:z - 2.24*Math.sin(yaw) } : null,
    out() { counts.lamp++; } };
  const box = { minX: x-.17, maxX: x+.17, minZ: z-.17, maxZ: z+.17,
    minY: g-1, maxY: g+lamp.height, thin: true, knock: lamp };
  const car = { type: 'car', position: new THREE.Vector3(), heading: 0, boxW: .94, boxL: 2.3,
    speed, vx: lateral, vz: 0, angularVel: 0, drive: { mass }, mesh: new THREE.Group(), chassisPivot: new THREE.Group() };
  const sim = createKnockdowns({
    onFall() { counts.fall++; }, onLand() { counts.ground++; }, onLie() { counts.lie++; }
  });
  const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), {
    entities: { car }, colliders: [box], activeMode: 'car', knockdowns: sim, feelHit() {},
    reportCollision(_car, _box, type, hx, hy, hz) {
      counts.reports++;
      if (lamp.down) near(Math.hypot(hx-x, hz-z), lamp.trunk, 'contact on lamp');
    }
  });
  const dir = Math.sign(speed);
  if (corner) {
    // Start before first contact and advance a fraction of a 120 Hz
    // step beyond it. Construct the exact touch in bumper coordinates.
    const { side, part, heading, centre = .24 } = corner;
    const sin = Math.sin(heading), cos = Math.cos(heading), r = lamp.trunk + .16;
    const u = side, v = -dir * Math.sqrt(1 - side ** 2);
    const a = Math.sign(u) * (car.boxW - .16) + u * r;
    const b = -dir * (car.boxL - .16) + v * r - centre;
    const cx = x + a * cos + b * sin, cz = z - a * sin + b * cos;
    const dx = (sin * speed + cos * lateral) / hz, dz = (cos * speed - sin * lateral) / hz;
    car.axles = { centerZ: centre };
    car.heading = heading;
    car.vx = cos * lateral; car.vz = -sin * lateral;
    car.position.set(cx + part * dx, g, cz + part * dz);
    cm.resolveHorizontalCollision(car.position, 1.35, car, car, {
      gx:x, gz:z, r:20, list:[box], stepX:cx - (1-part)*dx, stepZ:cz - (1-part)*dz
    });
    const closing = -(u * lateral + v * speed);
    assert.equal(lamp.down, closing >= 9, 'wrong break at ' + [style, speed, side, part]);
    if (lamp.down) {
      near(lamp.dx, -(u * cos + v * sin), 'fall across bumper');
      near(lamp.dz, u * sin - v * cos, 'fall along travel');
      const slip = car.vx * cos - car.vz * sin;
      near(slip * v - car.speed * u, lateral * v - speed * u, 'preserve tangential speed');
      assert.equal(counts.reports, 1);
    }
    return car;
  }
  car.position.set(x + offset, g, z - dir*(car.boxL + lamp.trunk - .02));
  cm.resolveHorizontalCollision(car.position, 1.35, car);
  near(Math.abs(car.position.z - z), car.boxL + lamp.trunk, 'front/rear skin');
  if (!lamp.down) {
    assert.equal(counts.lamp,0);
    assert(dir * car.speed < 1);
    return { lamp, car };
  }
  assert(lamp.log && !lamp.log.clear && box.maxY > g);
  assert.equal(sim.hit(box, 45, mass, 0, dir),null,'no repeated breaks');
  assert.equal(counts.reports,1);
  assert(dir * car.speed >= 0 && dir * car.speed < Math.abs(speed));
  assert(dir * car.pitchVel > 0);
  near(car.vx,lateral,'preserve tangential motion');
  near(lamp.dz,dir,'push along contact normal');
  const exit = car.speed;
  const mat = new THREE.Matrix4(), inv = base.clone().invert();
  for (let n=0; sim.falling && n<2*hz; n++) {
    sim.update(1/hz);
    if (lamp.bounced) assert.equal(counts.lie, 1, 'wheel contact bounds move at first touch');
    post.getMatrixAt(0,mat);
    const turn = mat.multiply(inv);
    for (const span of [lamp.log, lamp.log.arm]) if (span) {
      for (let i=0; i<span.stem.length; i++) {
        const visible = span.stem[i].clone().applyMatrix4(turn);
        assert(visible.distanceTo(span.points[i]) < .001,'contact follows the visible metal');
      }
    }
    if (!lamp.log.clear && !offset) {
      car.position.z += car.speed/hz;
      cm.resolveHorizontalCollision(car.position, 1.35, car);
      const nose = dir*(car.position.z-z) + car.boxL;
      assert(nose <= lamp.log.slide - lamp.trunk + .001, 'bumper cannot overtake the post');
    }
  }
  assert(lamp.landed && lamp.log.clear);
  assert.deepEqual(counts,{ fall:1, lamp:1, ground:1, lie:1, reports:1 });
  near(lamp.log.points[0].z-z,dir*(lamp.travel+lamp.profile[0][0]*Math.sin(lamp.rest)),'foot');
  return { lamp, car, exit };
}

for (const style of Object.keys(lampBodies)) {
  assert(!run(style,5.5).lamp.down);
  assert(!run(style,10,{mass:900}).lamp.down);
  assert(run(style,10,{mass:2400}).lamp.down);
  const light = run(style,13);
  const hard = run(style,22);
  assert(hard.exit > light.exit && hard.lamp.travel > light.lamp.travel);
  assert(run(style,13,{mass:2300}).exit > light.exit);
  const left = run(style,16,{offset:.65,lateral:7});
  const right = run(style,16,{offset:-.65,lateral:-7});
  assert(left.car.angularVel * right.car.angularVel < 0);
  assert(left.car.rollVel * right.car.rollVel < 0);
  for (const hz of [15,30,60,120]) for (const speed of [16,-16,40]) {
    const {lamp} = run(style,speed,{hz});
    near(lamp.log.reach,lamp.height*Math.sin(lamp.rest),'lying extent');
  }
}

// Clipping the same corner used to spin the car in opposite directions
// or leave a lamp upright depending on the phase of the physics tick.
for (const style of Object.keys(lampBodies)) for (const speed of [22, -22, 40]) {
  for (const side of [-.98, -.71, .26, .71, .98]) {
    const strike = (part, heading) => run(style, speed,
      { hz:120, lateral:side === .26 ? 2 : 0, corner:{ side, part, heading } });
    const early = strike(.01, 0);
    for (const part of [.17, .45, .76, .99]) {
      const other = strike(part, Math.PI * part);
      near(other.speed, early.speed, 'consistent exit speed');
      near(other.angularVel, early.angularVel, 'consistent yaw');
    }
  }
}

// A clipped corner can enter and leave within one step. An almost
// identical pass just outside the radius must never catch the shaft.
{
  const body = { hx:.94, hz:2.3, cos:1, sin:0 };
  const lamp = { kind:'lamp', x:0, z:0, ...lampBodies.single };
  function skim(gap) {
    const d = (.16 + lamp.trunk + gap) * Math.SQRT1_2;
    const a = body.hx - .16 + d, b = body.hz - .16 + d;
    const start = { stepX:a-.15, stepZ:b+.15 };
    assert(!trunkContact(lamp, start.stepX, start.stepZ, body));
    assert(!trunkContact(lamp, a+.15, b-.15, body));
    return trunkContact(lamp, a+.15, b-.15, body, {}, start);
  }
  assert(skim(-.01));
  assert(!skim(.01));
}

// On a sloping verge and a curb, the post and its lamps must stay
// above the surface. Across flat pavement only the tread in contact
// should kick, once, without a hidden extension beyond a short post.
for (const style of Object.keys(lampBodies)) for (const yaw of [0,1.4,-1.8,Math.PI]) {
  const { lamp, car } = run(style,17,{yaw});
  const flat = () => g;
  for (const floor of [(a,b) => g + .043*(a-x) + .03*(b-z) + (b - z < 2 ? .16 : 0), flat]) {
    const log = lamp.log = fallingLog(lamp,floor);
    lamp.angle = lamp.rest = log.rest;
    const turn = new THREE.Matrix4().makeRotationX(log.rest).multiply(new THREE.Matrix4().makeRotationY(log.twist))
      .multiply(new THREE.Matrix4().makeTranslation(-x,-g,-z))
      .premultiply(new THREE.Matrix4().makeTranslation(x,g+log.rise*Math.sin(log.rest)**2,z+log.travel));
    poseLog(lamp,turn,log.travel);
    for (const p of [...log.points, ...(log.arm?.points || [])]) {
      assert(p.y-p.r >= floor(p.x,p.z)-.025,style+' sank into pavement by '+(floor(p.x,p.z)-p.y+p.r));
    }
  }
  const log = lamp.log, start = z + log.travel;
  const set = { x:.8, z:1.4, centerZ:0, radius:.325, ground:new Float64Array(4) };
  const cross = (u,v) => {
    set.ground.fill(g);
    car.position.set(x+u,g,start+v);
    return rideLogs(car,set,log.arm ? [log,log.arm] : [log]);
  };
  assert.equal(cross(0,1.5),0,'straddle narrow stem');
  assert.equal(cross(.8,.6),1,'front left');
  assert.equal(cross(.8,.6),0,'stationary tyre');
  assert(cross(.8,3.4) & 4,'rear left');
  assert.equal(cross(.8,lamp.height + 2.2),0,'no invisible tail');
  if (style === 'cobra') {
    const end = log.arm.points.at(-1);
    car.position.set(end.x - .8,g,end.z - set.z);
    set.ground.fill(g);
    assert(rideLogs(car,set,[log,log.arm]) & 2,'outboard end of overhanging lamp');
  }
}
console.log('Lamp impacts passed for single, twin, overhead, park and walk signal posts at 15–120 Hz.');
