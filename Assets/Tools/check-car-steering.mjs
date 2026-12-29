// node Assets/Tools/check-car-steering.mjs
// Run the player's controller on clear, level ground. Measure the direction
// of travel from consecutive positions so a slide can't pass as a turn.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { BODY_SPECS } = await import('../../Web/js/cars.js');
const { setRoadWeather } = await import('../../Web/js/road-feel.js');
globalThis.__menorahWatch?.unref();

function track(kind) {
  const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), {
    activeMode: 'car', carLook: { kind, hex: 0xe32625 }, scene: new THREE.Group(), entities: {},
    nearColliders: () => [], resolveHorizontalCollision() {}, getGroundHeight: () => 0,
    carRoof: () => -Infinity, onTrailerRamp: () => false, rampTop: () => -Infinity,
    isPointOnSidewalk: () => false, hasCurb: () => false, feelShove() {}, feelRoad() {}
  });
  const car = cm.entities.car = cm.createCarEntity(cm.carLook);
  return ({ mph = 45, hz = 60, steering = 1, hold = 1, pedal = 'forward', weather } = {}) => {
    setRoadWeather(weather ? { kind: weather } : null);
    cm.stopCar();
    car.position.set(1000, 0, 2200);
    car.heading = car.vy = car.skid = 0;
    car.speed = mph * .44704;
    cm.keys = pedal ? { [pedal]: true } : {};
    const key = steering < 0 ? 'right' : 'left';
    let course, slip = 0;
    for (let i = 0; i < hz; i++) {
      const { x, z } = car.position;
      cm.keys[key] = i < hold * hz && Math.abs(steering);
      cm.updateCar(1 / hz);
      course = THREE.MathUtils.radToDeg(Math.atan2(car.position.x - x, car.position.z - z));
      slip = Math.max(slip, Math.hypot(car.vx, car.vz));
    }
    return { course, side: car.position.x - 1000, slip, speed: car.speed, yaw: car.heading };
  };
}

const turns = {};
for (const kind of Object.keys(BODY_SPECS)) {
  const drive = track(kind);
  const left = turns[kind] = drive();
  const right = drive({ steering: -1 });
  assert(left.course > 16 && left.side > 3, kind + ' can steer under power');
  assert(Math.abs(left.course + right.course) < .01, kind + ' turns both ways');
  const brake = drive({ pedal: 'backward' });
  assert(brake.course > 15 && brake.side > 1.5 && brake.speed < 15, kind + ' turns while slowing');
  assert(drive({ pedal: 'up' }).slip > brake.slip * 2, kind + ' can still slide on the handbrake');
}
assert(turns.pickup.course < turns.sedan.course && turns.sedan.course < turns.evsedan.course);
assert(turns.evsedan.course < turns.supercar.course);

const ev = track('evsedan');
for (const hz of [20, 24, 30, 60, 90, 120, 144]) {
  const full = ev({ hz });
  assert(full.course > 30 && full.side > 6, 'EV at 45 mph, ' + hz + ' Hz');
  assert(Math.abs(full.course - turns.evsedan.course) < 1, 'consistent across frame rates');
  assert(ev({ hz, mph: 70 }).course > 22, 'highway bend');
  assert(ev({ hz, pedal: 'backward' }).course > 40, 'braking into a turn');
}
const straight = ev({ steering: 0 });
assert(straight.side === 0 && straight.yaw === 0);
const tap = ev({ hold: .1 }).course;
assert(tap > 2 && tap < 7, 'short steering corrections stay small');
const analog = [0, .2, .5, .7, 1].map(steering => ev({ steering }).course);
assert(analog.every((v, i) => !i || v > analog[i - 1]), 'progressive analog control');
assert(ev({ mph: -5, pedal: 'backward' }).yaw < 0, 'reverse steers in the opposite direction');
const snow = ev({ weather: 'snow' });
assert(snow.course < turns.evsedan.course * .6 && snow.slip > turns.evsedan.slip * 2);
setRoadWeather(null);
console.log('Steering passed for', Object.keys(turns).length, 'cars, including braking, slides, analog input and 20–144 Hz.');
