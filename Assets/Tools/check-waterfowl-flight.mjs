// Reproduce the fast pass on the Border to Border Trail and a
// crossing below a bridge. Run with node Assets/Tools/check-waterfowl-flight.mjs.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { Group, Vector3 } = await import('three/webgpu');
const { createRiverBirds } = await import('../../Web/js/river-birds.js');
const { planFlight, flyTo } = await import('../../Web/js/waterfowl-flight.js');
const { waterLevel, loadTerrain, riverbedHeight, deckTop, footbridgeTop, waterColumn } =
  await import('../../Web/js/terrain.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();

const landings = [];
let samples = 0,
  peak = 0;
for (const hz of [10, 15, 30, 60, 120]) {
  const ctx = { camera: { position: new Vector3(170, 11, -1468) }, month: 7, look: 'midday' };
  const flock = createRiverBirds(new Group(), { parkAt: () => null });
  const dt = 1 / hz;
  flock.update(dt, 0, ctx, []);
  const b = flock.birds.find((b) => b.kind === 'goose' && b.mode === 'land' && Math.hypot(b.x - 170, b.z + 1469) < 0.7);
  assert(b, 'lawn goose near Argo Pond');
  const { x, y, z } = b;
  const r = { x, y, z: z + 7, vx: 0, vz: -11, r: 1.1, bike: true, speed: 11 };
  for (let i = 0; i < 18 * hz; i++) {
    r.z = z + 7 + r.vz * i * dt;
    const py = b.y,
      prev = b.flight;
    flock.update(dt, (i + 1) * dt, ctx, i < 2 * hz ? [r] : []);
    if (b.flight || prev) {
      peak = Math.max(peak, Math.abs(b.y - py) * hz);
      samples++;
    }
    assert(Math.abs(b.z - r.z) > 1.15 || b.y > y + 1.55 || Math.abs(b.x - r.x) > 0.71, 'keep clear of handlebars');
    if (!b.flight && prev) {
      assert.equal(b.mode, 'land');
      assert(Math.hypot(b.x - prev.x1, b.z - prev.z1) < 0.001);
      assert((i + 1) * dt > 2, 'depart and land in a single flight');
      landings.push((i + 1) * dt);
      break;
    }
  }
  flock.dispose();
}
assert.equal(landings.length, 5);
assert(Math.max(...landings) - Math.min(...landings) < 0.13, 'arrive at the same time across simulation rates');
assert(peak > 1 && peak < 3.36, 'no vertical jump on the first or last frame');

const times = [];
for (const hz of [10, 15, 30, 60, 120]) {
  const x0 = 2474.19,
    z0 = -496.832,
    x1 = 2435.11,
    z1 = -482.353,
    draft = 0.138;
  const h = (x, z) => waterLevel(x, z) - draft;
  assert(waterColumn(x0, z0) > draft && waterColumn(x1, z1) > draft);
  const f = { x0, z0, y0: h(x0, z0), x1, z1, dur: Math.hypot(x1 - x0, z1 - z0) / 11, top: 3.4, onto: 'water', t: 0 };
  const b = { x: x0, z: z0, y: f.y0 };
  assert(planFlight(f, 1.85, h(x1, z1), draft, null));
  let beneath = 0;
  const path = [];
  for (let i = 1; i < 10 * hz; i++) {
    const { x, y, z } = b;
    const done = flyTo(b, f, 1 / hz) === 1;
    assert(Math.abs(b.y - y) * hz < 3.36);
    assert(Math.hypot(b.x - x, b.z - z) * hz < 11.01);
    assert(b.y > riverbedHeight(b.x, b.z));
    const roof = Math.max(deckTop(b.x, b.z), footbridgeTop(b.x, b.z));
    if (roof > riverbedHeight(b.x, b.z) + 1.5) {
      assert(roof - b.y > 1.45, 'clear the underside');
      beneath++;
    }
    samples++;
    if (i % (hz / 5) === 0) path.push(b.x, b.y, b.z);
    if (done) break;
  }
  assert(beneath > 0);
  assert(Math.abs(b.y - h(x1, z1)) < 0.001 && Math.hypot(b.x - x1, b.z - z1) < 0.001, 'settle on the water');
  times.push(path);
}
for (const path of times)
  for (let i = 0; i < Math.min(path.length, times[0].length); i++) assert(Math.abs(path[i] - times[0][i]) < 0.001);
console.log('Waterfowl flight passed.', samples, 'samples at 10–120 Hz, peak vertical speed', peak.toFixed(2), 'm/s.');
