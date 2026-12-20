// node Assets/Tools/check-roof-landing.mjs
// Approach a 12 m wall from the street side, then drive off the far edge.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { createTumble } = await import('../../Web/js/car-tumble.js');
globalThis.__menorahWatch?.unref();
const X = 874, Z = 655, floor = 12;
const street = () => 0;
function rig(y, z, speed, vy, collider) {
  const car = { type:'car', kind:'sedan', boxL:2.2, boxW:.92, heading:0, speed, vy, airborne:true,
    position:new THREE.Vector3(X,y,Z+z), drive:{ mass:1500 }, vx:0, vz:0, angularVel:0, airPitch:0, airRoll:0 };
  const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), {
    activeMode:'car', keys:{}, entities:{ car }, colliders:[collider],
    getGroundHeight:street, isPointOnSidewalk:()=>false, reportCollision(){}, rampTop:()=>-Infinity
  });
  return {cm,car};
}
const roof = { minX:X-18, maxX:X+18, minZ:Z, maxZ:Z+26, minY:0, maxY:floor, solid:true };
const house = { ...roof, maxY:floor+4, roofs:[{ cx:X,cz:Z+13, ax:1,az:0,bx:0,bz:1,ha:18,hb:13,top:floor,rh:4,type:'gable' }] };
function drive(cm, c, hz) {
  const before = c.position.z;
  if(!c.tumble){
    c.position.z += c.speed / hz;
    cm.resolveHorizontalCollision(c.position, 1.35, c, c);
  }
  cm.carVertical(c, 1/hz, X, before);
}

for (const hz of [20, 24, 30, 60, 120]) {
  // First contact on the front wheels only used to project the full
  // height of the building into launch speed on the following frame.
  for (const height of [12.45, 14]) {
    const { cm, car } = rig(height, -3.5, 24, -4, roof);
    let touch = false;
    for (let i = 0; i < 3 * hz; i++) {
      drive(cm, car, hz);
      if (!car.airborne) touch = true;
      if (car.position.z > Z + 28) break;
      if (touch && car.position.z < Z + 26) {
        assert(!car.airborne && car.position.y === floor && car.vy === 0, 'flat roof relaunched car at ' + hz);
        assert.equal(car.roofSupport, roof);
      }
    }
    assert(touch && car.airborne && car.position.z > Z + 28, 'must drive off the far side');
    for (let i = 0; i < 2 * hz; ++i) drive(cm, car, hz);
    assert(!car.airborne && !car.position.y && !cm._carStanding.size);
  }

  // Above the eaves but below the ridge, then the same jump too low.
  const { cm, car } = rig(13, -3.5, 24, -1.5, house);
  let landed = false;
  for (let i = 0; i < hz && car.position.z < Z + 11; ++i) {
    drive(cm, car, hz);
    if (!car.airborne) landed = true;
    if (landed) {
      assert(!car.airborne && car.roofSupport === house);
      assert(Math.abs(car.position.y - floor - (car.position.z - Z) * 4 / 13) < 1e-5);
    }
  }
  assert(landed && car.position.z >= Z + 11, 'blocked above the eave');
  const low = rig(9, -3.5, 24, -1, house);
  for (let i = 0; i < hz / 3; ++i) {
    drive(low.cm, low.car, hz);
    assert(low.car.position.z < Z - 2 && !low.car.roofSupport, 'entered through a wall');
  }

  // A hard hit follows a different integrator. Both the individual
  // corners and the transition back to the wheels must use this roof.
  for (const launch of [0, 21]) {
    const { cm, car } = rig(14, 5, 0, -6, roof);
    const t = car.tumble = createTumble('sedan', { x: X, y: 14, z: Z + 5, yaw: 0 });
    t.v.y = -6;
    t.w.z = .67;
    t.launchSpeed = launch;
    for (let i = 0; i < 4 * hz; ++i) {
      drive(cm, car, hz);
      assert(car.position.y >= floor - .04 && car.position.z > Z, 'fell through the roof during a crash');
    }
    assert(!car.tumble && !car.airborne && car.position.y === floor && car.roofSupport === roof);
  }
}
console.log('Roof landings passed from 20 to 120 Hz including lips, slopes, wall strikes, tumbling and driving off.');
