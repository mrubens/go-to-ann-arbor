// node Assets/Tools/check-traffic-spray.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { createTrafficSpray } = await import('../../Web/js/traffic-spray.js');
const { BODY_SPECS } = await import('../../Web/js/cars.js');
globalThis.__menorahWatch?.unref();

const at = { x: 1, y: 2, z: 1 };
const base = { x: 1, z: 2, _gy: 3, edge: {}, speed: 16, yaw: Math.PI / 2, yawOffset: 0, _tp: -0.04, bodyType: 'sedan' };
function simulate({ hz = 30, wet = 1, fleet = [base], rise = 0 } = {}) {
  const drops = [];
  const emit = createTrafficSpray(
    () => {
      let p = {};
      drops.push(p);
      return p;
    },
    () => 0.5,
    (x, z, y) => y + rise + 0.04 * (base.x - x)
  );
  for (let f = 0; f < hz * 2; f++) emit(1 / hz, fleet, at, wet);
  for (const p of drops) {
    assert(p.spray && p.life > 0 && p.k > 0 && p.grow > 0 && p.r > 0 && p.age === 0);
    assert([p.x, p.y, p.z, p.vx, p.vy, p.vz, p.k, p.grow, p.r, p.life].every(Number.isFinite));
  }
  return drops;
}
for (const hz of [15, 24, 30, 60, 120]) {
  const list = simulate({ hz });
  assert.equal(list.length, 62);
  for (const p of list) {
    const dx = base.x - p.x;
    assert(dx >= BODY_SPECS.sedan.wheelZ && dx < BODY_SPECS.sedan.wheelZ + base.speed / hz + 0.18);
    assert(Math.abs(Math.abs(p.z - base.z) - BODY_SPECS.sedan.wheelX) < 0.001);
    assert(Math.abs(p.y - (3.065 + 0.04 * dx)) < 0.001);
    assert(p.vx > 0 && p.vx < base.speed && (p.z - base.z) * p.vz > 0);
  }
}
for (const settings of [{ wet: 0.08 }, { wet: 0 }, { rise: 1.45 }]) assert.equal(simulate(settings).length, 0);
for (const change of [
  { speed: 5 },
  { air: {} },
  { edge: null },
  { rider: true },
  { moto: true },
  { bodyType: 'unknown' },
  { x: 61 },
  { _gy: 27, x: 39 },
  { _gy: NaN }
])
  assert.equal(simulate({ fleet: [{ ...base, ...change }] }).length, 0);
const fleet = Array.from({ length: 19 }, (_, i) => ({ ...base, z: 2 + i * 2 })).reverse();
const busy = simulate({ fleet });
assert(busy.length === 5 * 62 && busy.every((p) => p.z < 11));
assert(simulate({ fleet: [{ ...base, speed: 10 }] }).length < 62);
console.log(
  'Rain spray follows both rear tyres on a grade at 15–120 Hz. Dry, stopped, airborne, hidden and distant vehicles were skipped.'
);
