// Pressure shares the roots texture. Exercise both its world anchoring
// and the contract with the other two channels without a renderer.
import assert from 'node:assert/strict';
import { lawnPressure } from '../../Web/js/lawn-pressure.js';

const size = 192,
  density = 6;
const data = new Uint8Array(size * size * 4);
data.fill(57);
const turf = lawnPressure(data, size, density);
function strength(i, j) {
  const k = 4 * (i + size * j);
  return Math.hypot(data[k + 2] - 128, data[k + 3] - 128) / 127;
}
const axis = (i, j) => 4 * (i + size * j) + 2;
const origin = 4;
const center = size / 2;
const x = origin + 0.5 / density,
  z = origin + 0.5 / density;
assert.equal(turf.paint(0, origin, origin), false);
const sole = {};
turf.step(sole, x, z, Math.PI / 2, 1, false, 1);
assert(turf.paint(1, origin, origin));
const a = strength(center, center);
assert(a > 0.86 && a < 0.9);
assert(data[axis(center, center)] > 128);
assert.equal(data[axis(center, center) + 1], 128);
assert.equal(strength(center + 3, center), 0);
assert.equal(turf.paint(1.005, origin, origin), false);
const before = data.slice();
assert(turf.paint(1.02, origin + 8, origin - 8));
for (let j = 0; j < size - 48; j++)
  for (let i = 48; i < size; i++) {
    const k = axis(i - 48, j + 48),
      p = axis(i, j);
    assert.equal(data[k], before[p]);
    assert.equal(data[k + 1], before[p + 1]);
  }
turf.paint(2, origin, origin);
const falling = strength(center, center);
assert(falling > 0 && falling < a);
assert(turf.paint(3, origin, origin));
assert.equal(strength(center, center), 0);
assert.equal(turf.paint(4, origin, origin), false);
for (const fps of [15, 24, 60, 120]) {
  const t0 = fps * 10,
    hub = {};
  for (let frame = 0; frame <= Math.ceil(fps * 0.4); frame++) {
    const time = t0 + frame / fps;
    turf.wheel(hub, x, z + 6 - (30 * frame) / fps, Math.PI, false, time);
    turf.paint(time, origin, origin);
  }
  turf.paint(t0 + 0.6, origin, origin);
  for (let i = -5 * density; i <= 5 * density; i++) {
    assert(strength(center, center + i) > 0.94, 'Skips in the wheel track at ' + fps + ' fps');
    assert(data[axis(center, center + i) + 1] < 128);
    assert.equal(strength(center + 3, center + i), 0);
  }
  turf.paint(t0 + 5, origin, origin);
  assert.equal(strength(center, center), 0);
}
// Teleports, inactive vehicles, paw scale, stronger over weaker,
// stamps straddling an edge and long-running crowds.
const hub = {};
turf.wheel(hub, x - 5, z, 0, false, 1300);
turf.wheel(hub, x + 5, z, 0, false, 1300.1);
turf.wheel(hub, x + 1, z, 0, false, 1301);
turf.paint(1301, origin, origin);
assert.equal(strength(center, center), 0);
turf.step({}, x, z, 0, 0.64, true, 1301.1);
turf.paint(1301.1, origin, origin);
assert(strength(center, center) > 0.65 && strength(center, center) < 0.72);
assert.equal(strength(center + 1, center), 0);
turf.step(sole, x, z, 0, 1, false, 1301.2);
turf.paint(1301.2, origin, origin);
assert.equal(strength(center, center), a);
for (let n = 0; n < 1024; n++) {
  const side = n % 2 === 0 ? -1 : 1;
  turf.step({}, x + 16 * side, z - (n % 32), 1.3, 1.1, false, 1302);
}
turf.paint(1302, origin, origin);
turf.paint(1310, origin, origin);
for (let i = 0; i < data.length; i++) assert.equal(data[i], i % 4 >= 2 ? 128 : 57);
console.log(
  'Blade recovery, shoe and paw pressure, aligned texture moves and continuous wheel tracks at 15–120 fps OK.'
);
