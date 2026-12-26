// node Assets/Tools/check-lunar-orbit.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';

const THREE = await import('three/webgpu');
const { setCalendarTime } = await import('../../Web/js/game-clock.js');
const { lunarOrbit } = await import('../../Web/js/lunar-orbit.js');
const { createMoon } = await import('../../Web/js/moon.js');
const { LightingSystem } = await import('../../Web/js/lighting.js');
globalThis.__menorahWatch?.unref();

// NASA/JPL Horizons, target 301, observer coord@399 at
// -83.7430 E, 42.2808 N, 0.26 km. Airless azimuth and elevation,
// percent illuminated, diameter in arcsec, sub-observer lon and lat.
// https://ssd.jpl.nasa.gov/horizons/
const reference = [
  ['2026-01-01T00:00Z', 97.1253, 48.0108, 91.659, 2011.687, 359.2003, -6.0811],
  ['2026-02-04T06:00Z', 141.5557, 46.1744, 93.2942, 1899.093, 6.1868, 1.1336],
  ['2026-03-04T00:00Z', 86.2228, -0.391, 99.596, 1863.269, 5.6315, 1.6385],
  ['2026-04-21T15:00Z', 63.8629, 12.3655, 23.6591, 1968.587, 3.9318, -5.4961],
  ['2026-05-01T06:00Z', 194.9262, 28.162, 99.5993, 1801.489, 3.1532, 6.4704],
  ['2026-06-02T12:00Z', 237.5518, -6.6931, 96.0021, 1763.514, 357.2971, 6.2206],
  ['2026-07-15T09:00Z', 34.7287, -20.1187, 1.5387, 1963.751, 4.7907, -2.0082],
  ['2026-08-20T21:00Z', 141.7088, 9.7529, 57.8799, 1782.002, 3.6073, 7.4816],
  ['2026-09-28T12:00Z', 273.9618, 17.3824, 96.2025, 1929.079, 355.309, -5.4461],
  ['2026-10-04T09:00Z', 96.9095, 44.939, 40.3026, 1955.724, 2.9848, -3.684],
  ['2026-11-22T03:00Z', 180.2944, 61.2795, 91.2759, 1961.147, 353.5683, -5.2663],
  ['2026-12-24T00:00Z', 73.3186, 22.2139, 99.9132, 2022.793, 0.1662, -4.5689]
];

const group = new THREE.Group(),
  moon = createMoon(group),
  disc = group.children[0];
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 9000);
camera.position.set(1291, 14, -2467);
const lighting = new LightingSystem(new THREE.Scene());
const R = Math.PI / 180;
let worst = 0;
try {
  for (const [date, az, alt, pct, diam, lon, lat] of reference) {
    const ms = Date.parse(date);
    const o = lunarOrbit(ms);
    const aim = new THREE.Vector3(
      Math.sin(az * R) * Math.cos(alt * R),
      Math.sin(alt * R),
      -Math.cos(az * R) * Math.cos(alt * R)
    );
    const error = aim.angleTo(o.dir) / R;
    worst = Math.max(worst, error);
    assert.ok(error < 0.12);
    assert.ok(Math.abs(o.lit * 100 - pct) < 0.08);
    assert.ok(Math.abs((o.radius * 7200) / R - diam) < 6);
    const turns = Math.atan2(-o.east.dot(o.dir), -o.zero.dot(o.dir)) / R;
    assert.ok(Math.abs(((turns - lon + 540) % 360) - 180) < 0.13);
    assert.ok(Math.abs(Math.asin(-o.pole.dot(o.dir)) / R - lat) < 0.1);
    setCalendarTime(ms);
    lighting.applyPreset('now', true, 0, ms);
    moon.update(camera, { night: lighting.uNightFactor.value });
    assert.equal(disc.visible, alt > 0);
    assert.equal(moon.lit, o.lit);
    if (disc.visible) {
      const offset = disc.position.clone().sub(camera.position);
      assert.ok(offset.angleTo(aim) < 0.12 * R && offset.length() < camera.far);
      assert.ok(Math.abs(Math.atan(disc.scale.x / offset.length()) - o.radius) < 1e-7);
      if (lighting.uNightFactor.value > 0.859 && alt > 14)
        assert.ok(lighting.sunLight.position.angleTo(aim) < 0.12 * R);
      moon.update(camera, { night: 1, cover: 0.96 });
      assert.equal(disc.visible, false);
    }
  }
  console.log({ dates: reference.length, maximumErrorDegrees: worst });
} finally {
  lighting.release();
  setCalendarTime(null);
}
