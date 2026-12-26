// node Assets/Tools/check-arcade-walk.mjs [full|phone]
import assert from 'node:assert/strict';
import './offline-scene.mjs';
location.search = '?tier=' + (process.argv[2] || 'full');
globalThis.Path2D = class extends Path2D {
  roundRect() {}
  arc() {}
};
const THREE = await import('three/webgpu');
const { buildMoreLandmarks, buildWalkIns } = await import('../../Web/js/more-landmarks.js');
const { blockAt } = await import('../../Web/js/city-config.js');
const { buildRoadNetwork } = await import('../../Web/js/road-network.js');
const { createPedestrianRoutes } = await import('../../Web/js/pedestrian-routes.js');
const { arcadeWalk, passageWeight, browse, lookInWindow } = await import('../../Web/js/arcade-walk.js');
const { LIFT } = await import('../../Web/js/ground-lifts.js');
globalThis.__menorahWatch?.unref();

const covered = [],
  colliders = [];
buildMoreLandmarks(new THREE.Group(), colliders, [], [], [], covered);
const shops = buildWalkIns(new THREE.Group(), [], covered),
  F = shops.arcade;
const net = buildRoadNetwork(
  [],
  colliders.filter((c) => !c.obb && (c.minY || 0) < 3.5)
);
const routes = createPedestrianRoutes(net, blockAt);
const walk = arcadeWalk(F, net, blockAt, routes);
const { hall } = walk;
const point = (t, s, l = 0) => [t.ax + t.ux * s + t.uz * l, t.az + t.uz * s - t.ux * l];
const at = (t, dir) => point(t, dir > 0 ? t.len : 0);
const links = [];
for (const t of walk.tracks) {
  for (let u = 0; u < t.len; u += 0.25) {
    const [x, z] = point(t, u);
    assert.equal(blockAt(x, z), hall.block, 'Stay on the same side of the curb');
    assert(net.walkable(x - 0.3, x + 0.3, z - 0.3, z + 0.3), 'Walk must stay clear of the shop walls');
  }
  for (const d of [1, -1]) {
    const next = routes.next(t, d, 0, 0)?.[0];
    assert(next, 'No route from ' + JSON.stringify(at(t, d)));
    const [x, z] = at(t, d),
      [a, b] = at(next.track, -next.dir);
    assert(Math.hypot(x - a, z - b) < 0.001, 'Gap at an entrance');
    if (next.track.edge) links.push(next.track.edge.street);
  }
}
assert.deepEqual(links.sort(), ['E William St', 'E William St', 'S State St']);
assert(passageWeight(hall, 12) > 10 * passageWeight(hall, 2));
assert(hall.windows.length >= 26);
for (let u = -0.4; u < hall.len + 0.5; u += 0.23) {
  for (const v of [0, -1.5, 1.5]) {
    const [x, z] = point(hall, u, v);
    assert.equal(shops.top(x, z, 0), LIFT.lawn + 0.04);
    assert.equal(shops.top(x, z, -1), -Infinity);
  }
}
assert.equal(shops.top(...point(hall, -0.56), 0), -Infinity);
assert.equal(shops.top(...point(hall, hall.len + 0.56), 0), -Infinity);

const old = Math.random;
try {
  Math.random = () => 0.33;
  for (const dir of [-1, 1])
    for (const hz of [15, 30, 60, 120]) {
      let pose = 0;
      const p = {
        route: hall,
        dir,
        len: hall.len,
        ux: hall.ux,
        uz: hall.uz,
        t: dir === 1 ? 1 : hall.len - 1,
        keep: 0,
        speed: 1.32,
        shift: 0,
        bx: 0,
        bz: 0,
        rig: {
          yaw: Math.atan2(hall.ux * dir, hall.uz * dir),
          s: 1,
          lookAround(dt, yaw, pitch) {
            assert(Number.isFinite(yaw + pitch));
            pose++;
          }
        }
      };
      const dt = 1 / hz;
      const held = (hour = 13, occupied = false) => browse(p, dt, hour, false, () => !occupied);
      let stopped = 0,
        stepped = false;
      for (let i = 0; i < 90 * hz && p.t > 0 && p.t < hall.len; i++) {
        held();
        const b = p.browse;
        if (b.turn > 0.8) lookInWindow(p, dt);
        if (!b.speed) {
          stopped++;
          assert(Math.abs(p.keep) > 1.3 && Math.sign(p.keep) === -dir);
          assert(Math.abs(p.t - b.window.u) < 0.06);
          assert.equal(b.window.side, dir);
        } else if (stopped) stepped = true;
        p.keep += Math.max(-dt * 0.9, Math.min(dt * 0.9, b.keep - p.keep));
        p.t += b.speed * dir * dt;
      }
      assert(pose > 0 && stepped && stopped >= hz * 2 && stopped <= hz * 6.1);
      p.browse = null;
      p.t = dir === 1 ? 1 : hall.len - 1;
      held(3);
      assert(!p.browse.window);
      p.browse = null;
      held();
      p.t = p.browse.window.u - dir * 2.3;
      held(12, true);
      assert(!p.browse.window && p.browse.speed > 0);
    }
} finally {
  Math.random = old;
}
walk.remove();
assert(!routes.next(hall, 1, 0, 0));
assert(!routes.next(hall, -1, 0, 0));
console.log('Nickels Arcade sidewalk joins, tile, window shopping and through walks passed');
