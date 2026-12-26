// Follow the actual boundary between the pond and the two lower reaches.
import './offline-scene.mjs';
import assert from 'node:assert/strict';
import {
  POND,
  UX,
  UZ,
  isBartonLanding,
  SPAN,
  RELEASE,
  CREST,
  bartonXZ,
  BARTON_WALK,
  BOOMS,
  sections,
  boomPoint,
  bartonPiers,
  insideBoom
} from '../../Web/js/barton-site.js';
const THREE = await import('three/webgpu');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { bartonDam } = await import('../../Web/js/barton-dam.js');
const { pathsAcrossWater } = await import('../../Web/js/pedestrian-routes.js');
const { TRAILS } = await import('../../Web/js/hiking-trails.js');
const { loadTerrain, riverBridges, waterLevel, footbridgeTop, groundHeight, bridgeDecks, nearestWater } =
  await import('../../Web/js/terrain.js');
const { WATER_POLYGONS } = await import('../../Web/js/city-config.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();
assert(!riverBridges().some(isBartonLanding));
assert.equal(footbridgeTop(-545.3, -3276.9), -Infinity);

let upstream = 0,
  downstream = 0;
for (const rings of WATER_POLYGONS)
  for (const ring of rings) {
    const pond = ring.some(({ x, z }) => x === -506.5 && z === -3221.2);
    const tail = ring.some(({ x, z }) => x === -512.5 && z === -3217.7);
    if (!pond && !tail) continue;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        b = ring[(i + 1) % ring.length];
      const n = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) * 2);
      for (let j = 0; j < n; j++) {
        const x = a.x + ((b.x - a.x) * j) / n,
          z = a.z + ((b.z - a.z) * j) / n;
        if (x < -784 || x > -359 || z < -3440 || z > -3110) continue;
        const h = waterLevel(x, z);
        if (pond) {
          assert(Math.abs(h - POND) < 0.016, `upper pond at ${x},${z}, level ${h}`);
          upstream++;
        } else {
          assert(h > 7.2 && h < 7.65, `tailrace at ${x},${z}, level ${h}`);
          downstream++;
        }
      }
    }
  }
assert(upstream > 500 && downstream > 180);
// A single level walk, connected to both trail ends for the crowds
// as well as under the player's feet, including the station door.
const crossings = bridgeDecks().filter((d) => d.barton);
assert.equal(crossings.length, 1);
const deck = crossings[0];
assert.equal(deck.half, 1.25);
const route = pathsAcrossWater(TRAILS).find((t) => t[0] === 0 && t[2] === BARTON_WALK[2]);
assert.deepEqual(route.slice(1), BARTON_WALK.slice(1));
for (const { x, y, z } of deck.walk.line) {
  assert(Math.abs(y - CREST) < 0.001);
  assert(Math.abs(footbridgeTop(x, z) - CREST) < 0.001);
}
for (const i of [0, -1]) {
  const { x, z } = deck.walk.line.at(i);
  assert(Math.abs(groundHeight(x, z) + 0.21 - CREST) < 0.05);
}

// No sharp drops into the dam's cut on the trail at the station.
const steps = TRAILS.find((t) => t[0] === 4 && t[2] === -471 && t[3] === -3152);
let prior;
for (let i = 0; i <= 43; i++) {
  const x = steps[2] + ((steps[4] - steps[2]) * i) / 43,
    z = steps[3] + ((steps[5] - steps[3]) * i) / 43;
  const height = groundHeight(x, z);
  if (i) assert(prior >= height && prior - height < 0.18, `stair ${i} drops ${prior - height}`);
  assert(height > waterLevel(x, z) + 0.68);
  prior = height;
}

// Do not let a wet survey triangle surface through a concrete apron.
const pitch = SPAN / RELEASE.length;
for (let i = 0; i < RELEASE.length; i++) {
  for (let k = 0; k <= 22; k++) {
    const s = pitch * i + 0.66 + ((pitch - 1.32) * k) / 22;
    for (let j = 0; j <= 18; j++) {
      const t = j / 18;
      const below = groundHeight(...bartonXZ(s, 5.02 - 7.23 * t)) + 0.21;
      assert(below < 11.37 - 0.62 * t - 3.55 * t * t, `bay ${i}, section ${j}`);
    }
    const p = bartonXZ(s, -2.77);
    assert(groundHeight(...p) + 0.28 < waterLevel(...p));
  }
}

const piers = [];
bartonPiers((b) => piers.push(b));
const blocks = (x, z) =>
  piers.some((b) => {
    const dx = x - b.x,
      dz = z - b.z;
    return Math.abs(dx * b.ux + dz * b.uz) < b.along + 0.01 && Math.abs(dz * b.ux - dx * b.uz) < b.across + 0.01;
  });
for (const line of BOOMS) {
  for (let j = 0; j <= sections * 4; j++) {
    const [s, r] = boomPoint(line, j / 4);
    assert(blocks(...bartonXZ(s, -r)));
    assert(insideBoom(...bartonXZ(s, -r * 0.95)));
  }
}
for (const u of [6, 24, 41, 55])
  for (const side of [-1, 1]) {
    const p = bartonXZ(u, side * 8);
    assert(insideBoom(...p));
    const launch = nearestWater(...p, 90);
    assert(launch && !insideBoom(launch.x, launch.z) && !blocks(launch.x, launch.z));
  }

const barriers = [],
  group = new THREE.Group();
bartonDam(group, barriers);
assert.equal(barriers.filter((b) => b.replaces?.cx === -476.5).length, 1);
// Down the steps in the dog's shoulder view, the lens used to sit
// against the brick line, inside the thicker concrete base.
const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), { colliders: barriers, entities: {} });
for (const y of [10.4, 14.79, 16.8]) {
  const from = bartonXZ(77.6, -1),
    to = bartonXZ(75.85, 3.6);
  const dog = new THREE.Vector3(from[0], y - 1.06, from[1]);
  const eye = new THREE.Vector3(to[0], y, to[1]);
  const k = cm.dogSight(dog, eye, false, { posts: [] });
  const lens = dog.lerp(eye, k);
  const [x, z] = bartonXZ(76.48, 0);
  const clearance = (lens.x - x) * UX + (lens.z - z) * UZ;
  assert(clearance > 0.09 && clearance < 0.15, `camera gap ${clearance} m`);
}
const spill = group.getObjectByName('BartonSpill').geometry;
assert.deepEqual(
  [...new Set([...spill.getAttribute('ribbon').array].filter((_, i) => i % 3 === 2).map((v) => +v.toFixed(2)))],
  RELEASE.filter(Boolean)
);
let vertices = 0;
group.traverse((obj) => {
  if (!obj.geometry) return;
  for (const a of Object.values(obj.geometry.attributes)) assert(a.array.every(Number.isFinite), obj.name);
  vertices += obj.geometry.getAttribute('position').count;
});
assert(vertices > 0 && vertices < 95000);
console.log({ upstream, downstream, vertices, walkMetres: deck.walk.length });
