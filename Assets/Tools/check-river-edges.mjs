// node Assets/Tools/check-river-edges.mjs
// Probe the actual park and curb meshes before the terrain drape. At
// these bends a very thin triangle of concrete used to cross the bank.
import './offline-scene.mjs';
import assert from 'node:assert/strict';

globalThis.Path2D = class extends Path2D {
  roundRect() {}
  quadraticCurveTo() {}
  bezierCurveTo() {}
  ellipse() {}
  arcTo() {}
  addPath() {}
  arc() {}
  closePath() {}
};
const THREE = await import('three/webgpu');
const { buildCityGrid } = await import('../../Web/js/city-grid.js');
const { loadTerrain, waterLevel } = await import('../../Web/js/terrain.js');
const { loadYardData } = await import('../../Web/js/yards.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();
await loadYardData();
const scene = new THREE.Scene();
await buildCityGrid(scene, { lawns: [], driveways: [], cuts: [] });
scene.updateMatrixWorld(true);
const ground = [];
scene.getObjectByName('CityGrid').traverse((o) => {
  if (!o.isMesh || o.isInstancedMesh) return;
  const { rootShade, curbRise } = o.geometry.attributes;
  if (rootShade || curbRise || o.material?.userData?.snowSurface === 'walk') ground.push(o);
});
const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 1);
const bank = [
  [4651.149, 508.653],
  [4655.134, 511.963],
  [4648.04, 508.7],
  [4649.18, 511.46],
  [4671.88, 502.78],
  [4676.8, 508.69],
  [4678.2, 505.38],
  [4667.69, 517.9]
];
for (const [x, z] of bank) {
  ray.ray.origin.set(x, 1, z);
  const hits = ray.intersectObjects(ground, false);
  const shore = hits[0];
  assert.ok(shore?.object.geometry.attributes.rootShade, 'Missing riverbank at ' + [x, z]);
  assert.ok(Math.abs(shore.uv.x - waterLevel(x, z)) < 0.03, 'Wrong pool beside Gallup footbridge');
  assert.ok(shore.uv.y > 0 && shore.uv.y < 1, 'Lawn must feather into soil');
  assert.ok(!hits.some((h) => h.object.geometry.attributes.curbRise), 'Curb under riverbank at ' + [x, z]);
}
console.log(bank.length, 'Gallup shore seams covered on both sides of the east footbridge');
