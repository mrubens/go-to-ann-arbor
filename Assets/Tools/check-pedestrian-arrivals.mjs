// node Assets/Tools/check-pedestrian-arrivals.mjs [full|light|slow|phone]
import assert from 'node:assert/strict';
import './offline-scene.mjs';
location.search = '?tier=' + (process.argv[2] || 'light');
const THREE = await import('three/webgpu');
const { LOCAL, NEXT_BLOCK, localWalks } = await import('../../Web/js/pedestrian-arrivals.js');
const { createTrafficSystem } = await import('../../Web/js/traffic.js');
const { crowdShares } = await import('../../Web/js/town-clock.js');
const { LIFE } = await import('../../Web/js/street-life.js');
globalThis.__menorahWatch?.unref();
let seed = 361;
Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

// A long two-way street through both rings, an alley just grazing the
// outer edge, and a park path that doesn't change either street's odds.
const track = (street, z) => ({ street, ax: -120, az: z, ux: 1, uz: 0, len: 240 });
const lane = track('main', 0),
  alley = track('alley', 90),
  park = track('', 16);
park.park = true;
const edge = (t) => ({ track: t, sx: t.ax, sz: t.az, dx: t.ux, dz: t.uz, len: t.len, half: 4 });
const walks = localWalks(
  { along: (e) => [e.track] },
  (e) => (e.track === alley ? 0.4 : 1),
  () => 0.2
);
walks.rebuild(0, 0, [edge(lane), edge(lane), edge(alley)], []);
assert.equal(walks.local.weight, 2 * (LOCAL - 10));
assert(Math.abs(walks.next.weight - (2 * (NEXT_BLOCK - LOCAL) + 0.8 * Math.sqrt(NEXT_BLOCK ** 2 - 90 ** 2))) < 0.00001);
const base = walks.local.weight;
walks.rebuild(0, 0, [edge(lane)], [park, park]);
assert(Math.abs(walks.local.weight - base - 0.22 * Math.sqrt(LOCAL ** 2 - 16 ** 2)) < 0.00001);
const sample = {};
for (const [ring, min, max] of [
  [walks.local, 10, LOCAL],
  [walks.next, LOCAL, NEXT_BLOCK]
]) {
  let east = 0;
  for (let i = 0; i < 4000; i++) {
    assert(ring.sample(sample));
    const { t, route } = sample,
      x = route.ax + route.ux * t,
      z = route.az + route.uz * t;
    assert(Math.hypot(x, z) >= min && Math.hypot(x, z) <= max);
    if (x > 0) east++;
  }
  assert(east > 1880 && east < 2120);
}
walks.rebuild(0, 0, [], []);
assert(!walks.local.sample(sample) && !walks.next.sample(sample));

// Same pool and same street geometry. A midweek passing period should
// feel busier than the campus at 3am, even on low frame budgets.
const traffic = createTrafficSystem(new THREE.Group(), [], [], [], []);
globalThis.document = undefined;
const cam = new THREE.PerspectiveCamera(59, 16 / 9, 0.05, 400);
cam.updateProjectionMatrix();
const diag = new THREE.Vector3(846, 0, 284),
  main = new THREE.Vector3(-19, 0, 112);
let clock = 40,
  changes = 0;
function spend(focus, hour, steps, dt) {
  LIFE.hour = hour;
  LIFE.tempF = 70;
  LIFE.month = 9;
  LIFE.rain = LIFE.snow = false;
  traffic.setCrowdBusy(1, crowdShares({ hour, term: 'class', date: '2026-09-08', day: 2 }));
  let samples = 0,
    locals = 0;
  const seen = new Map(),
    pt = new THREE.Vector3();
  for (let i = 0; i < steps; i++) {
    cam.position.copy(focus);
    cam.position.y = 1.6;
    cam.rotation.y += 0.013;
    cam.updateMatrixWorld(true);
    traffic.update(dt, (clock += dt), focus, null, 'person', cam);
    const count = traffic.crowdStats().out;
    assert(count >= 0 && count <= traffic.peds.length);
    let near = 0;
    for (const p of traffic.peds) {
      if (!p.placed) {
        seen.delete(p);
        continue;
      }
      const d = Math.hypot(p.x - focus.x, p.z - focus.z);
      assert(Number.isFinite(d));
      if (d < LOCAL) near++;
      const last = seen.get(p);
      if (i > 0 && d < LOCAL && (!last || Math.hypot(last.x - p.x, last.z - p.z) > 3)) {
        changes++;
        pt.set(p.x, p.rig.pelvisY, p.z).project(cam);
        assert(!(pt.z > 0 && pt.z < 1 && Math.abs(pt.x) < 1 && Math.abs(pt.y) < 1), 'walker appeared in view');
      }
      seen.set(p, { x: p.x, z: p.z });
    }
    if (i >= steps / 2) {
      samples++;
      locals += near;
    }
  }
  return [traffic.crowdStats().out, Math.round((10 * locals) / samples) / 10];
}
spend(main, 12.5, 140, 1 / 30);
const noon = spend(diag, 12.9, 300, 1 / 30);
spend(main, 3.2, 20, 1 / 30);
const night = spend(diag, 3.2, 260, 1 / 30);
assert(noon[0] > night[0] * 2);
assert(noon[1] > night[1] && noon[1] > 0);
console.log({ pool: traffic.peds.length, noon, night, changes });
