// Run with node Assets/Tools/check-drafted-facades.mjs. The houses of data/drafted-houses.json that come as a .facade
// text: each compiles, on flat ground and on a slope, to sound geometry; its panes carry what the lit windows want; its
// solid parts are boxes under roofs that follow the drawn ones; and all of them together cost one draw a block of the
// city for everything solid.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { facadeHouse, facadeSkin, under } = await import('../../Web/js/drafted-facades.js');
const { compile } = await import('../../Web/js/drafted/facade/compile.js');
const { draftEntries } = await import('../../Web/js/drafted-steps.js');
const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
const { buildDraftedHouses, standsAt } = await import('../../Web/js/drafted-houses.js');

const all = JSON.parse(readFileSync(new URL('../../Web/data/drafted-houses.json', import.meta.url))).buildings;
const houses = all.filter((h) => h.facade);
assert(houses.length, 'there are houses in the .facade format');
const finite = (g, name) => assert(Object.values(g.attributes).every((a) => a.array.every(Number.isFinite)), name);

const skin = facadeSkin(true);
let panes = 0, doors = 0, triangles = 0, roofs = 0, off = 0;
for (const h of houses) {
  const name = h.address || h.id;
  for (const ground of [() => 0, (x, z) => -.08 * z - .03 * x]) {
    const outline = [], { model, plan, parts, solid } = facadeHouse(h, ground, skin, { outline });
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
  // The roofs a bird or a helicopter lands on, against the drawn ones
  const built = compile(h.facade, { yard: false }), { parts } = facadeHouse(h, () => 0, skin, {});
  doors += built.openings.filter((o) => o.kind === 'door').length;
  for (const p of parts) {
    const R = p.roof(0, (x, z) => [x, z], 1, 0), own = built.parts.find((q) => !q.open && Math.abs(q.top - p.top) < 1e-9 && under([q.plan], p.x + p.w / 2, p.z + p.d / 2));
    if (!own) continue;
    for (const [fx, fz] of [[.5, .5], [.2, .5], [.8, .5], [.5, .2], [.5, .8]]) {
      const x = p.x + p.w * fx, z = p.z + p.d * fz, a = Math.abs((x - R.cx) * R.ax + (z - R.cz) * R.az), b = (x - R.cx) * R.bx + (z - R.cz) * R.bz, k = Math.max(0, 1 - Math.abs(b) / R.hb);
      const y = R.type === 'flat' ? R.top : R.type === 'hip' ? R.top + R.rh * Math.max(0, Math.min(k, (R.ha - a) / R.hb)) : R.type === 'shed' ? R.top + R.rh * Math.max(0, Math.min(1, (R.high * b / R.hb + 1) / 2)) : R.type === 'gambrel' ? R.top + R.rh * (k < .5 ? 1.4 * k : .4 + .6 * k) : R.top + R.rh * k;
      roofs++;
      if (Math.abs(y - own.height(x, z)) > 1.2) off++;
    }
  }
}
assert(off / roofs < .1, `${off} of ${roofs} places on the roofs are over 1.2 m off`);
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
const shown = new Set(colliders.map((c) => c.draftedHome));
assert(colliders.every((c) => c.maxY > c.minY && [c.minX, c.maxX, c.minZ, c.maxZ].every(Number.isFinite)));
const good = houses.filter((h) => h.grade >= 60), used = good.filter((h) => [...shown].some((s) => h.x > s.minX - 4 && h.x < s.maxX + 4 && h.z > s.minZ - 4 && h.z < s.maxZ + 4));
console.log(`${houses.length} .facade houses: ${good.length} good enough to show, ${used.length} standing; ${Math.round(triangles / houses.length)} triangles a house, ${Math.round(panes)} panes, ${doors} doors, ${layers} pictures, ${walls.length} draws for all their walls; ${off} of ${roofs} places on the roofs over 1.2 m off`);
