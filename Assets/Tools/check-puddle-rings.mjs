import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { createPuddleSteps } = await import('../../Web/js/puddle-rings.js');
for (const hz of [15, 24, 30, 60, 120]) {
  const steps = createPuddleSteps();
  const shoe = {},
    paw = {},
    eye = { x: 1.8, z: -1.5 };
  const frame = (s, x, wet = true) => {
    steps.begin(s, wet, eye);
    steps.plant(shoe, x, 1, 1);
    steps.plant(paw, x + 0.4, 0.66, 0.55);
    return steps.end();
  };
  for (let i = 0; i < hz; i++) assert.equal(frame(i / hz, 1), 0);
  for (let i = 0; i < hz; i++) assert.equal(frame(1 + i / hz, 1.7), i / hz < 0.64 ? 2 : 0);
  assert.equal(frame(2, 1.2), 2);
  assert.equal(frame(2.15, 0.9), 4);
  assert.equal(frame(2.19, 0.5), 4);
  assert.equal(frame(2.25, 0.5, false), 0);
  assert.equal(frame(2.5, 401), 0);
  assert.equal(frame(2.51, -8), 0);
  assert.equal(frame(2.8, -7), 2);
  assert.equal(frame(0.25, -7), 0);
}
console.log('Puddle rings follow new foot plants, fade, and reset on dry ground.');
