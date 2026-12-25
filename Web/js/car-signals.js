// A deliberate low-speed turn operates the existing amber lights.
// Short steering corrections, drifting and reversing stay quiet.
export function turnLights(car, steer, dt) {
  const lamps = car.carState.value;
  const canSignal = dt > 0 && !car.bike && !car.busState && !car.airborne && !car.tumble &&
    car.speed > .8 && car.speed < 20 && Math.abs(car.steerAngle) > .135;
  const side = canSignal && Math.abs(steer) > .45 ? Math.sign(steer) : 0;
  if (car.indicatorSide !== side || !side) {
    car.indicatorSide = side;
    car.indicatorTime = 0;
  }
  car.indicatorTime += dt;
  const elapsed = car.indicatorTime - .23;
  const flash = side && elapsed >= 0 && elapsed % .8 < .4;
  lamps.y = flash && side > 0 ? 1 : 0;
  lamps.z = flash && side < 0 ? 1 : 0;
}
