// The closer glass shows the full grip. Check the physical frame, including
// vehicles whose taller seats and more upright windscreens change the reach.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { BODY_SPECS, carLayout } = await import('../../Web/js/cars.js');
const { drivingPosition } = await import('../../Web/js/cockpit-layout.js');
const { drivingArm } = await import('../../Web/js/cabin-driver.js');
const dist = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
let hands = 0;
for (const spec of Object.values(BODY_SPECS)) {
  const layout = drivingPosition(spec, carLayout(spec));
  const { eye, wheel, seat, dashZ, top } = layout;
  const hub = [wheel.x - eye.x, wheel.y - eye.y, wheel.z - eye.z];
  const center = [0, 0, 0];
  assert(eye.y + 0.11 < top && seat.y + 0.7 < eye.y);
  assert(wheel.z < dashZ && dashZ < spec.cabin.cowl);
  for (const side of [-1, 1]) {
    const { shoulder, elbow, hand } = drivingArm(layout, side);
    const height = hand[1] - hub[1],
      depth = hand[2] - hub[2];
    assert(Math.abs(dist(hand, hub) - wheel.r) < 1e-6);
    assert(Math.abs(depth - height * Math.tan(wheel.tilt)) < 1e-6);
    assert(hand[0] * side > 0 && hand[1] < -0.1 && hand[1] > -0.39);
    assert(dist(shoulder, elbow) > 0.2 && dist(shoulder, elbow) < 0.34);
    assert(dist(elbow, hand) > 0.26 && dist(elbow, hand) < 0.46);
    assert(dist(shoulder, hand) < 0.6 && dist(hand, center) > 0.4);
    hands++;
  }
}
assert(hands >= 36);
console.log(hands + ' traffic driver grips land on the rim.');
