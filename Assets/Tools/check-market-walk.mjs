import './offline-scene.mjs';
import assert from 'node:assert/strict';
const THREE = await import('three/webgpu');
const { loadTerrain } = await import('../../Web/js/terrain.js');
const { marketLayout } = await import('../../Web/js/market-site.js');
const { walk, trip } = await import('../../Web/js/market-walk.js');
const { buildFarmersMarket } = await import('../../Web/js/farmers-market.js');
const { grade } = await import('../../Web/js/park-model.js');
const { setCalendarTime, detroitInstant } = await import('../../Web/js/game-clock.js');
const { setStreetLife } = await import('../../Web/js/street-life.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();

const { aisles, stalls } = marketLayout();
for (const fps of [20, 30, 60, 120])
  for (const aisle of aisles.filter((a) => a.end >= 7)) {
    const route = trip(
      aisle,
      stalls.filter((s) => s.id % 7 !== 4)
    );
    let previous = walk(route, 0, {}),
      maxSpeed = 0,
      stopped = 0;
    for (let i = 1; i <= Math.ceil(route.duration * fps); i++) {
      const p = walk(route, i / fps, {});
      assert([p.x, p.z, p.yaw, p.look, p.watch].every(Number.isFinite));
      const speed = Math.hypot(p.x - previous.x, p.z - previous.z) * fps;
      maxSpeed = Math.max(maxSpeed, speed);
      if (speed < 0.01 && p.watch > 0.95) stopped++;
      const turn = p.yaw - previous.yaw;
      assert(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * fps < 2.1);
      previous = p;
    }
    assert(maxSpeed < 1.22);
    assert(stopped >= fps * route.visits.length);
    if (aisle.end > 25) assert(route.visits.length > 2);
  }

const group = new THREE.Group(),
  walls = [];
const market = buildFarmersMarket(group, walls);
const view = new THREE.Vector3();
const body = {
  active: true,
  mode: 'person',
  halfW: 0.32,
  halfL: 0.32,
  fx: 1,
  fz: 0,
  entity: { position: view },
  vx: 0,
  vz: 0
};
const traffic = { playerBody: body };
setCalendarTime(detroitInstant('2026-07-18', '10:00'));
setStreetLife('now', { kind: 'fair' });
const mat = new THREE.Matrix4(),
  hand = new THREE.Vector3(),
  origin = hand.clone();
function visit(u, v, dt) {
  const [x, z] = aisles[0].at(u, v);
  body.vx = (x - view.x) / dt;
  body.vz = (z - view.z) / dt;
  body.x = x;
  body.z = z;
  view.set(x, grade(x, z), z);
  market.update(dt, view, traffic);
}
let checked = 0,
  min = Infinity,
  tilt = 0,
  overlap = 0,
  through = 0,
  invalid = 0;
for (let i = 0; i < 450; i++) {
  const u = 13 + Math.min(12, Math.max(0, (i - 35) / 30)) * 1.83;
  const v = -0.58 + Math.max(0, Math.min(1, (i - 180) / 103)) * 2.11;
  visit(u, v, 1 / 30);
  const bags = group.getObjectByName('Market totes');
  assert(bags?.count > 0);
  for (const r of market.contacts) {
    const d = Math.hypot(r.x - view.x, r.z - view.z);
    if (d < 6) {
      min = Math.min(min, d);
      if (d < 0.45) overlap++;
      for (const w of walls) {
        if (w.maxY < w.minY) continue;
        const { cx, cz, hx, hz, cs, sn } = w.obb,
          dx = r.x - cx,
          dz = r.z - cz;
        if (Math.abs(dx * cs - dz * sn) < hx + 0.12 && Math.abs(dx * sn + dz * cs) < hz + 0.12) through++;
      }
    }
    for (let j = 0; j < bags.count; j++) {
      bags.getMatrixAt(j, mat);
      origin.setFromMatrixPosition(mat);
      if (Math.hypot(origin.x - r.x, origin.z - r.z) > 0.66) continue;
      r.handAt(0, hand);
      if (hand.distanceTo(origin) > 0.001) continue;
      checked++;
      const cosine = mat.elements[5];
      tilt = Math.max(tilt, Math.acos(Math.min(1, cosine)));
      assert(hand.y - grade(hand.x, hand.z) > 0.456);
      break;
    }
    if (!r.pose.every(Number.isFinite)) invalid++;
  }
}
console.log('Market walk', { checked, min, tilt, overlap, through, invalid });
assert(checked > 1800 && tilt > 0.05 && tilt < 0.45);
assert(!invalid);
assert(!overlap);
assert(!through);
