// node Assets/Tools/check-solar-track.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { Scene } = await import('three/webgpu');
const { setCalendarTime } = await import('../../Web/js/game-clock.js');
const { LightingSystem, sunPosition, sunTimes } = await import('../../Web/js/lighting.js');
globalThis.__menorahWatch?.unref();

const lighting = new LightingSystem(new Scene());
const deg = 180 / Math.PI;
let high = 0,
  moves = 0,
  days = 0;
function at(t) {
  setCalendarTime(t);
  lighting.applyPreset('now', true, 0, t);
  const { alt, az } = sunPosition(t);
  const dir = lighting.solarDir.value;
  const elevation = Math.asin(dir.y) * deg;
  assert.ok(Math.abs(dir.length() - 1) < 1e-7);
  assert.ok(Math.abs(elevation - alt) < 0.57);
  assert.ok(Math.abs(((Math.atan2(dir.x, -dir.z) * deg - az + 540) % 360) - 180) < 1e-6);
  assert.equal(lighting.sky.showSunDisc.value, 0);
  assert.equal(lighting.uDisc.value, 1);
  assert.ok(Number.isFinite(lighting.lowSunGain.value));
  return elevation;
}

try {
  for (const year of [2026, 2028])
    for (let m = 0; m < 12; m++) {
      const { rise, set } = sunTimes(Date.UTC(year, m, 15, 16));
      for (const [atEdge, sign] of [
        [rise, 1],
        [set, -1]
      ]) {
        // The angular radius is about a quarter degree. "Sunrise" means
        // the top edge is visible in clear air over an open horizon.
        const edge = at(atEdge) + 0.266;
        high = Math.max(high, Math.abs(edge));
        assert.ok(Math.abs(edge) < 0.01);
        let prev = -Infinity;
        for (let minute = -4; minute <= 51; minute++) {
          const height = sign * at(atEdge + minute * 60000);
          assert.ok(height > prev && (prev === -Infinity || height - prev < 0.25));
          prev = height;
          moves++;
        }
      }
      days++;
    }
  const t = Date.UTC(2026, 8, 22, 11, 52);
  at(t);
  const start = lighting.solarDir.value.clone();
  for (let k = 1; k <= 60; k++) {
    const prev = lighting.solarDir.value.clone();
    setCalendarTime(t + k * 1000);
    lighting.update();
    assert.ok(prev.angleTo(lighting.solarDir.value) * deg < 0.005);
  }
  const end = lighting.solarDir.value.clone();
  assert.ok(start.angleTo(end) * deg > 0.15);
  at(t + 60000);
  assert.ok(end.angleTo(lighting.solarDir.value) < 1e-6);
  lighting.applyPreset('midnight', true);
  assert.equal(lighting.uDisc.value, 0);
  lighting.applyPreset('midday', true);
  assert.equal(lighting.uDisc.value, 1);
  console.log({ days, moves, edgeMissDegrees: high });
} finally {
  setCalendarTime(null);
  lighting.release();
}
