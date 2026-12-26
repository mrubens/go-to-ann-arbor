// node Assets/Tools/check-bicycle-treads.mjs
import './offline-scene.mjs';
import assert from 'node:assert/strict';
const { entryWheel, entryTop, setDraftedEntries } = await import('../../Web/js/houses.js');
const { fitBicycle } = await import('../../Web/js/wheel-support.js');
const { setup, v } = await import('./dog-fixture.mjs');
globalThis.__menorahWatch?.unref();

const half = 0.58,
  r = 0.35,
  tread = 0.4,
  riser = 0.15;
const ground = () => 0;
let tested = 0,
  maxGap = 0,
  maxJump = 0;
for (const yaw of [0, 1.38, 1.570796326794897, 2.08, -0.196, Math.PI]) {
  const ux = Math.sin(yaw),
    uz = Math.cos(yaw);
  const cx = 7903.98,
    cz = 10800.02;
  const obb = (lo, hi, top, walk) => ({
    minX: cx - 10,
    maxX: cx + 10,
    minZ: cz - 10,
    maxZ: cz + 10,
    minY: 0,
    maxY: top,
    obb: { cx: cx + (ux * (lo + hi)) / 2, cz: cz + (uz * (lo + hi)) / 2, hx: 4, hz: (hi - lo) / 2, cs: uz, sn: ux },
    walk
  });
  const landing = obb(-5, 0, 0.45, { flat: 0.45, stair: true });
  const flight = obb(0, 0.8, 0.3, { stair: true, y0: 0.45, n: 2, ox: cx, oz: cz, ux, uz, tread, riser });
  setDraftedEntries([landing, flight]);
  assert.equal(landing.stepOn(cx, cz, 0, 'cyclist'), false);
  assert.equal(landing.stepOn(cx, cz, 0.26, 'cyclist'), true);
  for (const side of [-1, 1])
    for (const alpha of [0, 0.25, 0.59]) {
      const h = yaw + alpha + (side > 0 ? 0 : Math.PI),
        sx = Math.sin(h),
        sz = Math.cos(h);
      const fit = { rise: 0, pitch: 0 };
      for (let i = 0; i <= 290; i++) {
        const s = side * (i * 0.01 - 1.25),
          x = cx + sx * side * s,
          z = cz + sz * side * s;
        const last = fit.rise;
        fitBicycle(fit, { x, y: 0, z }, h, half, r, ground, () => false, null, entryWheel);
        if (i) maxJump = Math.max(maxJump, Math.abs(last - fit.rise));
        const c = Math.cos(fit.pitch),
          sn = Math.sin(fit.pitch);
        for (const dir of [-1, 1]) {
          const at = dir * half * c - r * sn,
            by = fit.rise + dir * half * sn + r * c;
          // Sample the full lower semicircle independently against
          // the same tread queries the player's feet use.
          let gap = Infinity;
          for (let k = -180; k <= 180; k++) {
            const a = (k * Math.PI) / 360,
              d = at + r * Math.sin(a);
            const y = Math.max(0, entryTop(x + d * sx, z + d * sz));
            gap = Math.min(gap, by - r * Math.cos(a) - y);
          }
          maxGap = Math.max(maxGap, Math.abs(gap));
          if (Math.abs(gap) > 0.017) throw Error(JSON.stringify({ yaw, side, alpha, i, x, z, gap, fit, dir }));
          tested++;
        }
      }
    }
}
setDraftedEntries([]);
assert.equal(entryWheel(7904, 10800, 1, 0, 0.35, 1), -Infinity);
assert(maxJump < 0.018, maxJump);
// Roll against a wall both ways. At an angle, the handlebar
// clearance can be greater than the reach of either tyre.
const { cm } = setup();
cm.meetBoats = () => {};
cm.activeMode = 'cyclist';
cm.nearColliders = () => [{ minX: 10, maxX: 12, minZ: -10, maxZ: 10, minY: -1, maxY: 5 }];
for (const sx of [0.75, 0.95, 1])
  for (let i = 0; i <= 48; i++) {
    const heading = (i * Math.PI) / 24,
      bike = { type: 'cyclist', heading, speed: 1, leanPivot: { scale: { x: sx } } };
    const extent = Math.max(0.65, sx * (r + half * Math.abs(Math.sin(heading))));
    const pos = v(10 - extent + 0.065, 0, 0);
    cm.resolveHorizontalCollision(pos, 0.65, null, bike);
    assert(Math.abs(pos.x + extent - 10) < 1e-5, [pos.x, heading, sx, extent]);
  }
console.log({ tested, maxGap, maxJump });
