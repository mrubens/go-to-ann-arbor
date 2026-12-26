// Every B2B join, turn and reversal with the actual NPC controller.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { createTrailRides } = await import('../../Web/js/b2b-riders.js');
const { B2B_ROUTE, b2bNearest } = await import('../../Web/js/b2b-route.js');
globalThis.__menorahWatch?.unref();

const rides = createTrailRides(),
  paths = B2B_ROUTE.filter((w) => w.own && w.len > 8);
const ends = new Map(),
  bends = new Set(),
  reversals = new Set();
let frames = 0,
  joins = 0;
const noop = () => {};
for (const w of paths)
  for (const dir of [-1, 1]) {
    const v = {},
      node = w.nodes.at(dir === 1 ? -1 : 0);
    rides.start(v, w, dir === 1 ? w.len : 0, 6.8, 0, dir);
    if (ends.has(node)) {
      const prior = ends.get(node);
      const next = {};
      rides.start(next, w, dir === 1 ? w.len : 0, 6.8, 0, -dir);
      assert.ok(Math.hypot(prior.x - next.x, prior.z - next.z) < 0.001, 'lane gap at ' + node);
      assert.ok(Math.hypot(prior.tx - next.tx, prior.tz - next.tz) < 0.001, 'steering discontinuity at ' + node);
      joins++;
    } else ends.set(node, v);
    for (const hz of [10, 30, 60]) {
      const bike = {},
        dt = 1 / hz;
      rides.start(bike, w, dir === 1 ? 0 : w.len, 6.8, 0, dir);
      // Ride through the end and at least the next few metres.
      for (let f = 0; f < hz * (12 + w.len / 4); f++) {
        const { x, z, yaw } = bike;
        assert.ok(rides.step(bike, dt, bike, [], noop));
        const speed = Math.hypot(bike.x - x, bike.z - z) * hz;
        assert.ok(Math.abs(speed - bike.speed) < 0.004, 'cut a corner or lost ground');
        assert.ok(speed > 1 && speed <= 6.81, 'pace');
        assert.ok(Math.abs(bike.yaw - yaw) * hz * speed < 3.1, 'unsafe lean');
        const { leg } = bike.ride.curve;
        if (leg.turn) {
          bends.add(leg);
          if (!leg.radius) reversals.add(leg);
          assert.ok(b2bNearest(bike.x, bike.z, 1.23, true), 'off the path on ' + leg.way.i);
        }
        frames++;
      }
    }
  }
assert.ok(joins >= 45 && reversals.size >= 12 && bends.size >= 1300);

// On the long straight, move out behind a walker, pass and tuck in.
// Heading follows the actual motion even as the lane changes.
for (const hz of [10, 24, 60])
  for (const dir of [1, -1]) {
    const w = B2B_ROUTE[7],
      v = {};
    rides.start(v, w, dir === 1 ? 5 : 55, 6, 0, dir);
    const walker = { key: {}, foot: true, x: v.x + v.tx * 14, z: v.z + v.tz * 14, vx: v.tx * 1.4, vz: v.tz * 1.4 };
    let bells = 0,
      gap = 100;
    for (let i = 0; i < 9 * hz; i++) {
      const { x, z } = v;
      rides.step(v, 1 / hz, v, [walker], () => bells++);
      walker.x += walker.vx / hz;
      walker.z += walker.vz / hz;
      gap = Math.min(gap, Math.hypot(v.x - walker.x, v.z - walker.z));
      const dx = v.x - x,
        dz = v.z - z;
      assert.ok(
        dx * Math.sin(v.yaw) + dz * Math.cos(v.yaw) > 0.999 * Math.hypot(dx, dz),
        'tyres should steer while passing'
      );
    }
    assert.equal(bells, 1);
    assert.ok(gap > 1.1 && v.ride.lane > 0.73 && dir * (v.x - walker.x) > 5, 'safe pass');
  }
console.log({ frames, joins, turns: bends.size, reversals: reversals.size });
