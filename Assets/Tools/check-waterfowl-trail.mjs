// Run with node Assets/Tools/check-waterfowl-trail.mjs.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { Vector4 } = await import('three/webgpu');
const { waterfowlTrail } = await import('../../Web/js/waterfowl-trail.js');
const { WATER_RIPPLES } = await import('../../Web/js/tsl-materials.js');
const { loadTerrain, waterLevel } = await import('../../Web/js/terrain.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();

for (const hz of [10, 24, 30, 60, 120]) {
  const x = 3955.55,
    z = 326.11,
    camera = { x, z: z + 4 },
    dt = 1 / hz;
  const p = { time: 0, paddle: 1, dabble: 0, seed: 2.5 };
  const b = { mode: 'water', kind: 'mallard', x, z, heading: 0, p, scale: 1 };
  const strokes = Array.from({ length: WATER_RIPPLES }, () => ({ age: 100 }));
  const waves = strokes.map(() => ({ value: new Vector4(0, 0, 99, 0) }));
  const drops = [],
    foam = [];
  const trail = waterfowlTrail(
    waves,
    () => {
      const d = {};
      drops.push(d);
      return d;
    },
    (...args) => foam.push(args),
    () => 0.65
  );
  // A person is swimming a few metres away, using two of the same waves.
  strokes[0].age = strokes[1].age = 0.31;
  for (const i of [0, 1]) waves[i].value.set(x + i, z + 1, 0.31, 0.42);
  let live = 0,
    port = false,
    starboard = false;
  for (let i = 0; i < 3 * hz; i++) {
    b.z += 0.45 * dt;
    p.time += dt;
    trail([b], camera, dt, strokes);
    for (const i of [0, 1]) assert.deepEqual(waves[i].value.toArray(), [x + i, z + 1, 0.31, 0.42]);
    const kicks = waves.slice(2).filter((r) => r.value.w > 0);
    if (kicks.length) live++;
    for (const { value: v } of kicks) {
      assert(v.y < b.z, 'foot moves water behind the mallard');
      port ||= v.x < x;
      starboard ||= v.x > x;
    }
  }
  assert(live > 2 * hz && port && starboard);
  assert(!drops.length && !foam.length, 'quiet paddling');
  for (const r of strokes) r.age = 99;
  // Depart, fly clear and settle back down. Two distinct contacts.
  b.mode = 'air';
  for (let i = 1; i <= hz; i++) {
    b.flight = { t: i * dt };
    p.time += dt;
    trail([b], camera, dt, strokes);
  }
  assert.equal(foam.length, 1);
  b.mode = 'water';
  b.flight = null;
  trail([b], camera, dt, strokes);
  assert.equal(foam.length, 2);
  assert(drops.length > 12 && drops.every((d) => d.vy > 0 && d.floor === waterLevel(x, b.z)));
  for (let i = 0; i < 3 * hz; i++) trail([], camera, dt, strokes);
  assert(waves.every((r) => r.value.w === 0));
  // Teleporting back into range cannot replay a stale landing.
  trail([b], { x: x + 62, z }, dt, strokes);
  b.mode = 'air';
  b.flight = { t: 0.04 };
  trail([b], camera, dt, strokes);
  assert.equal(foam.length, 2);
}
console.log('Waterfowl trail passed. Alternating kicks, swimmer priority and two contacts at 10–120 Hz.');
