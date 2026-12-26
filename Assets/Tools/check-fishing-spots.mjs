// node Assets/Tools/check-fishing-spots.mjs
import './offline-scene.mjs';
import assert from 'node:assert/strict';
const THREE = await import('three/webgpu');
const { loadTerrain, groundHeight, waterLevel, riverDepth, footbridgeTop } = await import('../../Web/js/terrain.js');
const { inTown } = await import('../../Web/js/city-config.js');
const { FishingPlay } = await import('../../Web/js/fishing-play.js');
const { buildBoatDocks } = await import('../../Web/js/boat-docks.js');
const { nearLiveryDeck } = await import('../../Web/js/gallup-docks.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();
const docks = await buildBoatDocks(new THREE.Group());
const fishing = Object.create(FishingPlay.prototype);
const spots = fishing.spotsHere();
assert.equal(spots.length, 16);
assert.equal(spots[8].name, 'Island Park, west bridge');
assert.equal(spots[10].name, 'Gallup Park, at the livery');
assert.equal(spots[15].name, 'Geddes Pond pier');
for (const [i, spot] of spots.entries()) {
  const { x, z, faceA, name, from } = spot;
  assert.ok(inTown(x, z), name);
  assert.equal(fishing.spotNear(x, z), i);
  const level = waterLevel(x, z);
  if (from === 'bridge') assert.ok(footbridgeTop(x, z) > level, name);
  else if (from === 'shore') assert.ok(groundHeight(x, z) > level, name);
  else assert.ok(docks.dockTop(x, z) > level || nearLiveryDeck(x, z, -0.12), name);
  // A lure leaving the tip must clear the overhead railway at Argo.
  for (let d = 0.25; d <= 4; d += 0.25) {
    assert.ok(
      groundHeight(x + d * Math.cos(faceA), z + d * Math.sin(faceA)) < Math.max(level, groundHeight(x, z)) + 1,
      name
    );
  }
  // Test the full initial fan including the random error of a cast.
  for (let k = -2; k <= 2; k++) {
    const a = faceA + k * 0.022;
    for (let d = 5; d <= 40; d += 0.25) {
      const X = x + d * Math.cos(a),
        Z = z + d * Math.sin(a);
      assert.ok(riverDepth(X, Z) > 0.15 && groundHeight(X, Z) < waterLevel(X, Z), `${name} at ${d} m`);
    }
  }
}
console.log('Checked all 16 fishing positions and their casting lanes, including the narrow channel at Island Park.');
