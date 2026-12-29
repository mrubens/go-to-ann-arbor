// Run with node Assets/Tools/check-drafted-facades.mjs [full|light|slow|phone]. The houses that come as a .facade
// text: each compiles, on flat ground and on a slope, to sound geometry; its panes carry what the lit windows want; its
// solid parts are boxes under roofs that follow the drawn ones; and all of them together cost one draw a block of the
// city for everything solid.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkTier } from './offline-scene.mjs';
const tier = checkTier();
location.search = '?season=12-15&tier=' + tier;
const full = tier === 'full' || tier === 'light';
const THREE = await import('three/webgpu');
const { facadeHouse, facadeSkin, under } = await import('../../Web/js/drafted-facades.js');
const { compile } = await import('../../Web/js/drafted/facade/compile.js');
const { draftEntries } = await import('../../Web/js/drafted-steps.js');
const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
const { buildDraftedHouses, standsAt } = await import('../../Web/js/drafted-houses.js');

const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
globalThis.__menorahWatch?.unref();

const all = JSON.parse(readFileSync(new URL('../../Web/data/drafted-houses.json', import.meta.url))).buildings;
const houses = all.filter((h) => h.facade);
assert(houses.length, 'there are houses in the .facade format');
assert.equal(new Set(all.map(h => h.id)).size, all.length, 'one draft per building');
const finite = (g, name) => assert(Object.values(g.attributes).every((a) => a.array.every(Number.isFinite)), name);

const skin = facadeSkin(full);
let panes = 0, doors = 0, triangles = 0, roofs = 0, landings = 0;
for (const h of houses) {
  const name = h.address || h.id;
  for (const ground of [() => 0, (x, z) => -.08 * z - .03 * x]) {
    const outline = [], { model, plan, parts, solid } = facadeHouse(h, ground, skin, { outline, full });
    const meshes = model.children.filter((o) => o.isMesh);
    for (const o of meshes) finite(o.geometry, name);
    const [walls] = meshes.filter((o) => o.userData.facade), [glass] = meshes.filter((o) => o.userData.sash);
    assert(walls && walls.geometry.index.count / 3 > 20, `${name} has walls`);
    assert.equal(walls.geometry.attributes.look.count, walls.geometry.attributes.position.count);
    triangles += walls.geometry.index.count / 6;
    if (glass) {
      const { sash, uv } = glass.geometry.attributes;
      for (let i = 0; i < sash.count; i++) {
        assert(sash.getX(i) > .1 && sash.getX(i) < 12 && sash.getY(i) > .1 && sash.getY(i) < 9, `${name}: a pane ${sash.getX(i)} by ${sash.getY(i)} m`);
        assert(sash.getZ(i) >= 0 && sash.getZ(i) < 1);
        assert(uv.getX(i) > -1.01 && uv.getX(i) < 2.01, `${name}: a pane's picture`);
      }
      panes += sash.count / 8;
    }
    assert(outline.length > 8 && outline.length % 2 === 0 && outline.every((v) => Number.isFinite(v.x + v.y + v.z)), `${name} has edges`);
    assert(parts.length && solid.length, `${name} has solid parts`);
    for (const p of parts) assert(p.w > .05 && p.d > .05 && p.top > p.base, `${name}: a part ${p.w} by ${p.d} m`);
    const entries = draftEntries(plan, 0, h.rot, (x, z) => [x, z]);
    assert(entries.every((e) => Object.values(e).every((v) => typeof v !== 'number' || Number.isFinite(v))), `${name}'s steps and porches`);
  }
  const built = compile(h.facade);
  assert.deepEqual(built.problems, [], name);
  assert.deepEqual(built.center, h.center, name + ' uses the same origin for rendering and collisions');
  assert.equal(built.plants.length, h.yard.length, name + ' has all its yard pieces');
  doors += built.openings.filter((o) => o.kind === 'door').length;
}
const layers = skin.seal();
assert(layers < 200, `${layers} pictures`);

// Each stands as high as the survey found it, and its doors open above the yard
await loadTerrain();
for (const h of houses) {
  const { y, grade, toGame } = standsAt(h), built = compile(h.facade, { yard: false, ground: grade });
  if (h.level != null) assert(Math.abs(y - (h.level - 227.71)) < .15, `${h.address || h.id} stands ${(y - h.level + 227.71).toFixed(2)} m off its surveyed height`);
  for (const o of built.openings) {
    if (o.kind !== 'door') continue;
    const under = groundHeight(...toGame(o.x + o.n[0] * .4, o.z + o.n[1] * .4)) - y - o.y;
    assert(under < .1, `${h.address || h.id}: the door at ${o.x.toFixed(1)}, ${o.z.toFixed(1)} is ${under.toFixed(2)} m under the ground`);
  }
}

// The whole part as the game builds it
const group = new THREE.Group(), { colliders } = await buildDraftedHouses(group);
const walls = group.children.filter((o) => o.name === 'DraftedHouses' && o.geometry.attributes.look);
const cells = new Set(houses.map((h) => `${Math.floor(h.x / 320)},${Math.floor(h.z / 320)}`));
assert(walls.length <= cells.size, `${walls.length} draws for the walls of ${cells.size} blocks`);
assert.equal(new Set(walls.map((o) => o.material)).size, 1);
const shown = new Set(colliders.filter(c => c.replaces).map(c => c.draftedHome.draftId));
assert(colliders.every((c) => c.maxY > c.minY && [c.minX, c.maxX, c.minZ, c.maxZ].every(Number.isFinite)));
const good = houses.filter((h) => h.grade >= 60), used = good.filter(h => shown.has(h.id));
assert.deepEqual(good.filter(h => !shown.has(h.id)).map(h => h.id), [], 'missing .facade houses on ' + tier);
// Compare each roof in the live collision data with its own source line. Two cross gables can overlap
// and have the very same peak. Check each part separately so a higher roof cannot hide an error below.
const cm = Object.create(ThirdPersonControllerManager.prototype);
for (const h of used) {
  const { y, grade, toGame } = standsAt(h);
  const built = compile(h.facade, { yard: false, ground: grade });
  const { parts } = facadeHouse(h, grade, skin, { full });
  const boxes = colliders.filter(c => c.draftedHome?.draftId === h.id);
  assert.equal(boxes.length, parts.length, h.id);
  for (const [i, p] of parts.entries()) {
    const own = built.parts.find(q => q.line === p.line && !q.open);
    const box = boxes[i], name = (h.address || h.id) + ' line ' + p.line;
    assert(own, name);
    cm.nearColliders = () => [box];
    for (const [fx, fz] of [[.5, .5], [.2, .5], [.8, .5], [.5, .2], [.5, .8]]) {
      const x = p.x + p.w * fx, z = p.z + p.d * fz;
      if (!under([own.plan], x, z)) continue;
      const [wx, wz] = toGame(x, z), expected = y + own.height(x, z);
      assert(Math.abs(box.roofs[0].heightAt(wx, wz) - expected) < .01, name + ' roof shape');
      roofs++;
      if (box.maxY - box.minY < 2.2) continue; // below the game's threshold for a solid building
      const actual = cm.personRoof(wx, wz, box.maxY + 1);
      assert(Math.abs(actual - expected) < .01, name + ` landing at ${x}, ${z} was ${actual}, expected ${expected}`);
      landings++;
    }
  }
}
assert(landings > 0);
console.log(`${houses.length} .facade houses: ${good.length} good enough to show, ${used.length} standing; ${Math.round(triangles / houses.length)} triangles a house, ${Math.round(panes)} panes, ${doors} doors, ${layers} pictures, ${walls.length} draws for all their walls; ${roofs} roof heights and ${landings} landings within 1 cm`);
