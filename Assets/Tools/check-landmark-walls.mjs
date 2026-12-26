// node Assets/Tools/check-landmark-walls.mjs [full|phone]
import assert from 'node:assert/strict';
import './offline-scene.mjs';
location.search = '?tier=' + (process.argv[2] || 'full');
globalThis.Path2D = class extends Path2D {
  roundRect() {}
  arc() {}
};
const { Vector3, Group } = await import('three/webgpu');
const { entryStair, entryTop, setDraftedEntries } = await import('../../Web/js/houses.js');
const { LIFT } = await import('../../Web/js/ground-lifts.js');
const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
const { buildMoreLandmarks } = await import('../../Web/js/more-landmarks.js');
const { landmarkFootprint } = await import('../../Web/js/campus-landmarks.js');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();

const all = [];
buildMoreLandmarks(new Group(), all);
const v = (...p) => new Vector3(...p);
const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), {
  colliders: all,
  entities: { person: { position: v(-100, 0, -50) } },
  dog: { passenger: {} }
});
// The north section of the lawn, where a jump put the camera in a
// misplaced arch. Only the surveyed wall is behind those trees now.
assert.equal(cm.solidAt(872.78242, 43.39542, 3.57947), false);
assert.equal(cm.solidAt(873.61, 43.39542, 3.57947), true);
// The doors and risers at the end of the actual crosswalk face west.
const g = groundHeight(867.25, 40.5) + LIFT.slab;
const stair = all.filter((c) => c.walk && Math.abs(c.minX - 865) < 2 && Math.abs(c.minZ - 38) < 2);
assert.equal(stair.length, 2);
setDraftedEntries(stair);
const d = Math.hypot(14, 0.5);
const front = (run, y, along = 0) =>
  v(867.25 - (14 * run + 0.5 * along) / d, g + y, 40.5 + (0.5 * run - 14 * along) / d);
for (const a of [-2.2, 0, 2.2]) {
  for (const [run, height] of [
    [0.91, 0.45],
    [1.62, 0.45],
    [1.63, 0.3],
    [2.02, 0.3],
    [2.03, 0.15],
    [2.41, 0.15]
  ]) {
    const { x, z } = front(run, 0, a);
    assert.ok(Math.abs(entryTop(x, z, g) - (g + height)) < 1e-5, [a, run]);
    assert.ok(entryStair(x, z, g));
  }
  const { x, z } = front(2.51, 0, a);
  assert.equal(entryTop(x, z, g), -Infinity);
}
const p = front(1.24, 1.04),
  eye = front(0.31, 1.66);
assert.ok(cm.solidAt(eye.x, eye.y, eye.z), 'Michigan League entrance');
assert.ok(!cm.solidAt(p.x, p.y, p.z), 'walkway must remain open');
const pull = cm.dogSight(p, eye);
assert.ok(pull > 0 && pull < 1);
const safe = p.clone().lerp(eye, pull);
assert.ok(!cm.solidAt(safe.x, safe.y, safe.z));
let faces = 0;
// At every height along the old strip seams a diagonal and the
// inside corners of a setback should be continuous and walkable.
const wall = landmarkFootprint([0, 0, 17, 0, 17, 20, 12, 20, 12, 5, 6, 5, 6, 20, 1, 20], 10);
for (let i = 0; i < 400; i++) {
  const z = 0.025 + i * 0.05;
  assert.equal(cm.solidAt(z / 20 + 0.01, 2, z, [wall]), true);
  assert.equal(cm.solidAt(z / 20 - 0.01, 2, z, [wall]), false);
  assert.equal(cm.solidAt(9, 2, z, [wall]), z < 5);
  assert.equal(cm.solidAt(14, 11, z, [wall]), false);
}
for (const c of all.filter((c) => c.replaces && c.polygon && c.minY == null)) {
  const ring = c.polygon.outer;
  for (let j = 0; j < ring.length; j++) {
    const a = ring[j],
      b = ring[(j + 1) % ring.length];
    const ux = b.x - a.x,
      uz = b.z - a.z,
      d = Math.hypot(ux, uz);
    if (d < 0.2) continue;
    const x = a.x + 0.5 * ux,
      z = a.z + 0.5 * uz;
    const limit = cm.cameraWallLimit(
      x - (uz * 0.1) / d,
      c.maxY - 0.5,
      z + (ux * 0.1) / d,
      (uz * 0.2) / d,
      0,
      (-ux * 0.2) / d,
      0.03,
      [c]
    );
    assert.ok(limit <= 0.5 + 1e-7, 'missed a wall at ' + [x, z, limit]);
    faces++;
  }
}
assert.ok(faces > 100, faces);
console.log(faces, 'landmark edges and League doorway passed');
