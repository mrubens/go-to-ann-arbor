// node Assets/Tools/check-footbridges.mjs [phone]
// Cross the actual bridge profiles and their joints with the street.
// This also checks that a span overhead doesn't pull a rider up onto it.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
Object.assign(Path2D.prototype, {
  closePath() {},
  bezierCurveTo() {},
  quadraticCurveTo() {},
  arc() {},
  rect() {},
  addPath() {}
});
document.createElement('canvas').getContext('2d').createImageData = (w, h) => ({
  data: new Uint8ClampedArray(w * h * 4)
});
if (process.argv.includes('phone')) location.search = '?tier=phone';
const THREE = await import('three/webgpu');
const { loadTerrain, groundHeight, bridgeDecks, footbridgeTop, landingRise } = await import('../../Web/js/terrain.js');
const { buildB2BTrail } = await import('../../Web/js/b2b-trail.js');
const { buildRiver } = await import('../../Web/js/river.js');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { fitCrossing } = await import('../../Web/js/wheel-support.js');
const { createTrailRides } = await import('../../Web/js/b2b-riders.js');
const { B2B_ROUTE } = await import('../../Web/js/b2b-route.js');
globalThis.__menorahWatch?.unref();
assert.ok(await loadTerrain());
const river = new THREE.Group();
const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), {
  colliders: buildRiver(river, [], {}),
  isPointOnSidewalk: () => false
});
if (process.argv.includes('phone')) {
  const buffers = new Set(), shapes = new Set();
  let triangles = 0, fittings = 0, bytes = 0;
  const m = new THREE.Matrix4();
  river.traverse(o => {
    if (o.name !== 'FootbridgeRailings') return;
    const g = o.geometry;
    triangles += g.index.count / 3 * (o.isInstancedMesh ? o.count : 1);
    for (const a of [g.index, ...Object.values(g.attributes), o.instanceMatrix]) {
      if (a && !buffers.has(a.array.buffer)) {
        buffers.add(a.array.buffer);
        bytes += a.array.byteLength;
      }
    }
    if (!o.isInstancedMesh) return;
    shapes.add(g);
    fittings += o.count;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m);
      assert.ok(Math.abs(m.determinant()-1)<1e-5, 'rigid railing transform');
    }
  });
  assert.ok(shapes.size === 4 && fittings > 16000 && triangles > 340000);
  assert.ok(bytes < 5 * 1024 * 1024, 'phone railing buffers');
}
const { uniform } = await import('three/tsl');
buildB2BTrail(
  new THREE.Group(),
  { uRoadWetness: uniform(0), uLawnDormant: uniform(0) },
  { dir: uniform(new THREE.Vector2()), strength: uniform(0) }
);
const decks = bridgeDecks();
const walks = decks.filter((d) => d.kind === 2);
assert.ok(walks.length >= 44);
for (const name of ['Maiden Ln', 'Fuller Rd', 'Broadway St', 'Huron Pkwy']) {
  const lanes = walks.filter((d) => d.sidewalk === name);
  assert.equal(lanes.length, 2, name);
  const street = decks.find((d) => d.name === name && d.walkWidth);
  for (const d of lanes) {
    assert.ok(d.w > 2.4 && d.w === street.walkWidth, name);
    assert.equal(d.points.length, street.points.length, name);
    assert.ok(Math.abs(d.length - street.length) < 0.04 * street.length, name);
  }
}

let samples = 0,
  fits = 0,
  pads = 0;
for (const [index, d] of walks.entries()) {
  const line = d.walk.line;
  for (const side of [-1, 0, 1]) {
    const offset = side * Math.min(0.84, d.half * 0.53);
    let previous;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i],
        dx = b.x - a.x,
        dz = b.z - a.z,
        L = Math.hypot(dx, dz),
        n = Math.ceil(L / 0.15);
      for (let j = 0; j < n; j++) {
        const f = j / n,
          x = a.x + dx * f + (offset * dz) / L,
          z = a.z + dz * f - (offset * dx) / L,
          y = a.y + (b.y - a.y) * f;
        const where = (d.sidewalk || 'walk ' + index) + ' at ' + x.toFixed(1) + ',' + z.toFixed(1);
        const top = footbridgeTop(x, z);
        assert.ok(Math.abs(top - y) < 0.025, 'missing or stepped deck ' + where + ' ' + (top - y));
        const floor = cm.getGroundHeight(x, z, 'cyclist', previous ?? y);
        assert.ok(Math.abs(floor - y) < 0.1, 'wrong travel surface ' + where + ' ' + (floor - y));
        if (previous !== undefined)
          assert.ok(Math.abs(floor - previous) < 0.08, 'step ' + where + ' ' + (floor - previous));
        assert.ok(cm.clearSpot(x, z, 0.27, y), 'rail in path ' + where);
        if (!side && i > 1 && i + 1 < line.length && j === 0) {
          const t = {};
          if (fitCrossing(t, { x, y: floor, z }, Math.atan2(dx, dz), 0.53, 0.33, groundHeight)) {
            assert.ok(
              Math.abs(t.rise) < 0.2 && Math.abs(t.pitch) < 0.36,
              'wheel lift ' + where + ' ' + t.rise + ' ' + t.pitch
            );
            fits++;
          }
        }
        previous = floor;
        samples++;
      }
    }
  }
  for (const pad of d.walk.aprons || []) {
    if (!pad) continue;
    const points = pad.rows || [pad];
    for (const p of points) {
      assert.ok(
        Math.abs(footbridgeTop(p.x, p.z) - p.y) < 0.03,
        'unsupported landing ' + index + ' at ' + p.x + ',' + p.z
      );
      pads++;
    }
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      assert.ok(Math.abs(b.y - a.y) < 0.15 * (b.s - a.s), 'steep transition at ' + d.sidewalk);
    }
    const { x, y, z } = points.at(-1);
    assert.ok(landingRise(x, z, y) > 0.18);
    assert.equal(landingRise(x, z, y - 4), 0);
  }
}
assert.ok(fits > 1000 && pads > 100);

// A lower trail passes the columns beneath the parkway while the
// trail over Maiden and Fuller stays within its shared parapets.
const rides = createTrailRides();
let bikes = 0,
  under = 0;
for (const id of [0, 3, 11, 19, 46, 47]) {
  const way = B2B_ROUTE[id],
    rider = {};
  for (const dir of [-1, 1]) {
    let last;
    for (let s = 0; s < way.len; s += 0.2) {
      rides.start(rider, way, s, 4, 0, dir);
      const { x, z } = rider,
        y = rides.top(x, z);
      const where = 'route ' + id + ' at ' + x.toFixed(1) + ',' + z.toFixed(1);
      assert.ok(cm.clearSpot(x, z, 0.3, y), 'support in path ' + where);
      if (last != null) assert.ok(Math.abs(y - last) < 0.16, 'wrong level ' + where);
      if (Math.hypot(x - 4115, z - 586) < 1.5 && Number.isFinite(footbridgeTop(x, z))) {
        assert.ok(y < footbridgeTop(x, z) - 4, 'overhead sidewalk ' + where);
        under++;
      }
      last = y;
      bikes++;
    }
  }
}
assert.ok(under >= 10);
console.log({ walks: walks.length, samples, fits, pads, bikes, under });
