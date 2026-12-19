// node Assets/Tools/check-house-looks-v2.mjs
// houses.js reads data/building-looks.json both as version 1 ([x, z, code] houses) and version 2 ([x, z, code, extra],
// build-building-looks.py): the same house looks the same from either with an extra of 0, and a photo's trim, door,
// shingles, porch, dormers, chimney and front gable each change it
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './offline-scene.mjs';

location.search = '?season=11-21&tier=full';
const { REAL_BUILDINGS } = await import('../../Web/js/building-geodata.js');
const { detachedGarage } = await import('../../Web/js/detached-garages.js');
const { buildHouses, houseFarLook, setLidarRoofs, readLidarRoofs, setBuildingLooks, setRoofShapes } =
  await import('../../Web/js/houses.js');
globalThis.__menorahWatch?.unref();
const data = name => readFileSync(new URL('../../Web/data/' + name, import.meta.url));
setRoofShapes(JSON.parse(data('roof-shapes.json')));
setLidarRoofs(await readLidarRoofs(data('lidar-roofs.bin.gz')));
const file = JSON.parse(data('building-looks.json'));
// the file as version 1, whichever it is now
const v1 = file.v >= 2
  ? { v: 1, shops: file.shops, houses: file.houses.flatMap((x, i) => i % 4 === 3 ? [] : [x]) } : file;
const v2 = (extraOf, codeOr = 0) => ({
  v: 2, shops: v1.shops,
  houses: v1.houses.flatMap((x, i) => i % 3 === 2 ? [x | codeOr, extraOf(v1.houses[i - 2], v1.houses[i - 1])] : [x])
});
const SHINGLES = [0x3b3b3e, 0x4e4038, 0x5b5e63, 0x3e4a40, 0x5a3e33, 0x2e2f33];
const fresh = b => ({ ...b, ground: 0, minGround: 0, collider: { maxY: 0 }, homeWalls: undefined });

// version 1 and version 2 with nothing extra: the same far looks
const sample = REAL_BUILDINGS.filter((b, i) => i % 40 === 0).slice(0, 600);
setBuildingLooks(v1);
const before = sample.map(b => JSON.stringify(houseFarLook(fresh(b))));
setBuildingLooks(v2(() => 0));
sample.forEach((b, i) => assert.equal(JSON.stringify(houseFarLook(fresh(b))), before[i], 'v2 with no extra = v1'));

// a house the file has a look for, with a detached garage (Hutchins)
const at = (x, z) => REAL_BUILDINGS.find(b => b.cx === x && b.cz === z);
const home = at(-747.25, 965.5), garage = at(-763.5, 961.5);
assert.ok(home && garage && detachedGarage(garage));
const pack = f => (f.trim || 0) | (f.accent || 0) << 4 | (f.shingles || 0) << 8 | (f.porch || 0) << 11 |
  (f.dormer || 0) << 13 | (f.chimney || 0) << 15 | (f.front || 0) << 17;
const build = (r, extra, codeOr = 0) => {
  setBuildingLooks(v2(() => extra, codeOr));
  delete home.homeWalls;
  const rec = fresh(r);
  const group = buildHouses([rec], null, { quiet: true });
  const style = group.getObjectByName('HouseWalls').geometry.attributes.houseStyle;
  let verts = 0;
  group.traverse(o => { if (o.geometry?.attributes?.position) verts += o.geometry.attributes.position.count; });
  return { group, style, verts, far: houseFarLook(fresh(r)), rec };
};
// trim, door and shingles from the photo: the house, its far stand-in, and its garage's trim
const painted = build(home, pack({ trim: 4, accent: 7, shingles: 6 }));
assert.equal(painted.style.getY(0), 3, 'trim index 3 (black)');
assert.equal(painted.style.getZ(0), 6, 'accent index 6 (teal)');
assert.equal(painted.far.roof, SHINGLES[5], 'far roof in the photo\'s shingles');
const plain = build(home, 0);
assert.notEqual(plain.style.getY(0) === 3 && plain.style.getZ(0) === 6 && plain.far.roof === SHINGLES[5], true);
const shed = build(garage, pack({ trim: 6 }));
assert.equal(shed.style.getY(0), 5, "the garage takes its house's photographed trim (navy)");
// chimney: none, through the roof, up an outside wall
const none = build(home, pack({ chimney: 1 })), roof = build(home, pack({ chimney: 2 })), wall = build(home, pack({ chimney: 3 }));
assert.ok(none.verts < roof.verts && none.verts < wall.verts, `chimney adds geometry ${none.verts} ${roof.verts} ${wall.verts}`);
assert.notEqual(roof.verts, wall.verts, 'an outside chimney is built differently from a roof stack');
// porch (with the code's porch yes), dormers (with its dormers yes) and the front gable each change some houses
const houses = REAL_BUILDINGS.filter((b, i) => i % 97 === 0 && !detachedGarage(b)).slice(0, 160);
const differ = (a, b, codeOr = 0) => houses.filter(h => build(h, a, codeOr).verts !== build(h, b, codeOr).verts).length;
const porches = differ(pack({ porch: 1 }), pack({ porch: 2 }), 2 << 9);
const dormers = differ(pack({ dormer: 1 }), pack({ dormer: 2 }), 2 << 13);
const fronts = differ(pack({ front: 1 }), pack({ front: 2 }));
assert.ok(porches > 0 && dormers > 0 && fronts > 0, `porch ${porches}, dormers ${dormers}, front ${fronts}`);
console.log(`v1 = v2 for ${sample.length} houses; trim, door, shingles, garage trim and chimneys checked; of ` +
  `${houses.length} houses the porch style changed ${porches}, the dormer style ${dormers}, the front gable ${fronts}`);
setBuildingLooks(file);
