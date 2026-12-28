// node Assets/Tools/check-rock.mjs [full|light|slow|phone]
import assert from 'node:assert/strict';
import { checkTier } from './offline-scene.mjs';
const tier = checkTier();
location.search = '?tier=' + tier;
const THREE = await import('three/webgpu');
await import('../../Web/js/city-geodata.js');
const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
await loadTerrain();
const {
  LANDMARKS,
  TELEPORT_LOCATIONS: { rock: arrival }
} = await import('../../Web/js/city-config.js');
const { PaintedRock } = await import('../../Web/js/rock.js');
const { ROCK, rockLocal, brushShape } = await import('../../Web/js/rock-surface.js');
const { drawLine, readPaint, BRUSH, PAINT } = await import('../../Web/js/rock-paint.js');
const { polygonContact } = await import('../../Web/js/building-collision.js');

const { landingPin, rankSearch, searchPlaces } = await import('../../Web/js/map-search.js');
const scene = new THREE.Scene();
const site = new PaintedRock(scene);
const landmark = LANDMARKS.filter((s) => s.id === 'rock');
assert.equal(landmark.length, 1);
for (const k of ['x', 'z', 'name']) assert.equal(landmark[0][k], ROCK[k]);
assert(arrival.foot);
assert.equal(landingPin(LANDMARKS, ROCK, 12)?.key, 'rock');
assert.equal(landingPin(landmark, { x: ROCK.x + 1.2, z: ROCK.z }, 8)?.key, 'rock');
assert.equal(landingPin(landmark, { x: ROCK.x + 3, z: ROCK.z }, 8), null);
const places = searchPlaces(LANDMARKS, [], { rock: arrival });
assert.equal(rankSearch('The Rock', places, []).place?.key, 'rock');
const origin = { ...arrival, y: groundHeight(arrival.x, arrival.z) };
assert(site.near(origin));
assert(!site.near({ ...origin, y: origin.y + 2 }));
assert(!site.near({ ...origin, z: origin.z + 7 }));
site.show({ x: 0, z: 0 });
assert(!site.group);
const [{ polygon, minY, maxY }] = site.colliders;
assert(!polygonContact(polygon, origin.x, origin.z, { radius: 0.44 }));
for (let i = 0; i < 32; i++) {
  const a = (i * Math.PI) / 16,
    cos = Math.cos(a),
    sin = Math.sin(a);
  for (const body of [{ radius: 0.2 }, { radius: 0.35 }, { car: true, cos, sin, hx: 0.94, hz: 2.2 }]) {
    const x = ROCK.x + sin * (body.car ? 3 : 1.18),
      z = ROCK.z + cos * (body.car ? 3 : 1.18);
    const hit = {};
    assert(polygonContact(polygon, x, z, body, hit), 'obstacle at ' + i);
    assert(hit.depth > 0 && Number.isFinite(hit.nx + hit.nz));
    assert(!polygonContact(polygon, x + hit.nx * hit.depth, z + hit.nz * hit.depth, body));
  }
}

let text,
  stores = 0;
globalThis.localStorage = {
  getItem() {
    return text;
  },
  setItem(k, s) {
    assert.equal(k, 'a2-rock-v1');
    stores++;
    text = s;
  },
  removeItem() {
    text = null;
  }
};
site.show(origin);
const { rock, layers } = site;
const attr = rock.geometry.attributes;
const geo = rock.geometry;
assert(geo.boundingBox.max.y > 1.7 && geo.boundingBox.min.y < 0);
assert(maxY >= site.ground + geo.boundingBox.max.y - 0.075 && minY < site.ground);
for (const a of Object.values(attr)) assert(a.array.every(Number.isFinite));
for (let i = 0; i < attr.position.count; i++) {
  const v = new THREE.Vector3().fromBufferAttribute(attr.position, i);
  if (v.y < 0) continue;
  const { x, z } = rockLocal(v.x, v.z);
  assert(polygonContact(polygon, x, z, { radius: 0.082 }), 'contact within 8 cm of paint ' + v.toArray());
}
const eye = new THREE.Vector3(origin.x, site.ground + 1.2, origin.z);
const ray = new THREE.Raycaster(eye, new THREE.Vector3(Math.sin(origin.heading), 0, Math.cos(origin.heading)));
const first = ray.intersectObject(rock, false)[0];
assert(Math.abs(first.uv.x - 0.5) < 0.01 && first.distance > 2 && first.distance < 3);
for (let i = 0; i < 32; i++) {
  const a = (i * Math.PI) / 16;
  const { x, z } = rockLocal(4 * Math.sin(a), 4 * Math.cos(a));
  const o = new THREE.Vector3(x, site.ground + 0.9, z),
    d = site.group.position
      .clone()
      .add(new THREE.Vector3(0, 0.9, 0))
      .sub(o)
      .normalize();
  ray.set(o, d);
  const hit = ray.intersectObject(rock, false)[0];
  assert(hit && hit.face.normal.length() > 0.99);
  const { x: u, y: v } = hit.uv;
  // Texture longitude is measured on the unstretched surface.
  const angle = Math.atan2(Math.sin(a) / 1.56, Math.cos(a) / 1.024);
  assert(Math.cos((u - 0.5) * 2 * Math.PI - angle) > 0.993);
  for (const radius of BRUSH) assert(brushShape(u, 1 - v, radius).every(Number.isFinite));
}
// Across the cut at the back the paint appears on both texture edges,
// without an extra stroke all the way across the front.
const hits = [];
drawLine(
  {
    setTransform(...a) {
      hits.push(a[4]);
    },
    save() {},
    restore() {},
    beginPath() {},
    arc() {},
    fill() {}
  },
  1,
  1,
  [2, 1, 4089, 2090, 7, 2090]
);
assert(hits.some((x) => x > 0.99) && hits.some((x) => x < 0.01) && hits.every((x) => Math.abs(0.5 - x) > 0.49));

const texture = rock.material.map,
  initial = texture.version;
layers.coat(0);
layers.stroke(1, 2, 0.99, 0.48);
layers.stroke(1, 2, 0.01, 0.51);
layers.end();
assert.equal(layers.history.length, 2);
assert(texture.version > initial);
assert.equal(layers.store(), true);
assert.equal(layers.store(), true);
assert.equal(stores, 1);
const before = JSON.parse(text);
layers.undo();
layers.redo();
assert.deepEqual(layers.history, before);
layers.undo();
layers.stroke(4, 0, 0.45, 0.5);
layers.end();
assert.equal(layers.redoStack.length, 0);
layers.reload();
assert.deepEqual(layers.history, before);
site.show({ x: 0, z: 0 });
assert(!site.group.visible);
site.show(origin);
assert(site.group.visible && site.rock === rock);
layers.coat(2);
layers.undo();
assert.deepEqual(layers.history, before);
layers.undo();
layers.undo();
assert(layers.store() && !text);

for (const bad of [
  'not json',
  null,
  '[]',
  {},
  'null',
  '[false]',
  '[[]]',
  '[[1,2,3]]',
  '[[0,3,0,0]]',
  '[[-1]]',
  '[[' + PAINT.length + ']]',
  '[[3,0,0,4097]]',
  '[[1,2,"x",0]]',
  '[[1.5]]',
  '[[0,0,0.5,1]]'
])
  assert.deepEqual(readPaint(bad), []);
assert.deepEqual(readPaint(JSON.stringify([[1, 0, ...Array(300).fill([0, 0, 2048, 4096]).flat()]])), []);
// Budget exhaustion cannot eat the previous painting or block a new one.
let limit = 0;
while (limit++ < 2000 && layers.stroke(4, 1, 0.1, 0.2)) layers.end();
assert(limit > 100 && limit < 2000);
const count = layers.history.length;
layers.coat(3);
assert(layers.stroke(0, 2, 0.6, 0.45));
layers.end();
assert(layers.store());
assert.equal(readPaint(text).length, 2);
layers.undo();
layers.undo();
assert.equal(layers.history.length, count);
layers.redo();
layers.redo();
assert(layers.store());
layers.reload();
assert.deepEqual(layers.history, JSON.parse(text));
globalThis.localStorage = null;
layers.coat(1);
assert.equal(layers.store(), false);
assert(layers.dirty && layers.history.at(-1)[0] === 1);
site.dispose();
assert(!scene.children.length);
console.log('The Rock', tier, 'checked landing, walker, dog and car from 32 angles, brush seam, undo, budgets and recovery.');
