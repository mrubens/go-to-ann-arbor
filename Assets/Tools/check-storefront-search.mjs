// node Assets/Tools/check-storefront-search.mjs
import assert from 'node:assert/strict';
import { storefronts, findStorefronts, approachShop } from '../../Web/js/storefront-search.js';
import { rankSearch } from '../../Web/js/map-search.js';

const here = { x: 0, z: 1 };
const sign = (name, x = 0, options = {}) => ({ name, bay: {}, mount: { x, z: 0, nx: 0, nz: 1, ...options } });
const outside = sign('Example');
const fronts = storefronts([
  sign('The Corner Café', 50),
  sign('Corner Cafe', -20),
  sign("Joe's Pizza"),
  sign('Joey'),
  sign('Coffee & Tea'),
  sign('M-36 Coffee Roasters'),
  sign('7-Eleven'),
  sign('42 Degrees'),
  sign('AB'),
  sign('Loose', 1, { loose: true }),
  sign('House', 3, { home: true }),
  sign('Bad', 2, { nz: 0 }),
  sign('Incomplete', Infinity),
  { ...outside, bay: null },
  { ...outside, mount: null }
]);
assert.equal(fronts.length, 9);
assert(!fronts.some((entry) => entry.bay || entry.mount));
const hits = (q, pos = here) => findStorefronts(q, fronts, pos).map((h) => h.front.name);
assert.deepEqual(hits('The CORNER CAFÉ'), ['Corner Cafe', 'The Corner Café']);
assert.deepEqual(hits('corner cafe', { x: 40, z: 0 }), ['The Corner Café', 'Corner Cafe']);
assert.equal(hits('JOE’S PiZ')[0], "Joe's Pizza");
assert.equal(hits('coffee and tea')[0], 'Coffee & Tea');
assert.equal(hits('m36')[0], 'M-36 Coffee Roasters');
assert.equal(hits('7eleven')[0], '7-Eleven');
assert.equal(hits('42 Degrees')[0], '42 Degrees');
assert.equal(hits('7 Eleven')[0], '7-Eleven');
assert.equal(hits('pizza')[0], "Joe's Pizza");
assert.equal(hits('ab')[0], 'AB');
for (const text of ['', ' ', '!', 'a', 'be', '42 Main St', '7 E Liberty', '7 E', 'coffee and toast'])
  assert.deepEqual(hits(text), []);
const roads = [{ lower: 's state st', raw: 'S State St' }];
const places = [{ names: ['State Theatre'] }, { names: ['State Fair'] }];
const sameName = (text) => ({ rank: 0, front: { x: -17, z: 6, name: text } });
assert.equal(rankSearch('State', places, roads, { rank: 1, front: {} }).place, null);
assert.equal(rankSearch('State Theatre', places, roads, sameName('State Theatre')).place, places[0]);
assert.equal(rankSearch('State St', places, roads, sameName('State St')).place, null);
assert.equal(rankSearch('State', places, roads, sameName('State')).place.storefront.name, 'State');
const pizza = findStorefronts('joes', fronts, here)[0];
assert.equal(rankSearch('joes', places, roads, pizza).place.storefront, pizza.front);

// Rotate and move the same street corner. Don't choose the road
// just because there is a lamp or a table outside the door.
for (let i = 0; i < 32; ++i) {
  const a = (Math.PI * i) / 16,
    nx = Math.sin(a),
    nz = Math.cos(a);
  const f = { x: 552, z: -720, nx, nz };
  const from = (out, side) => ({ x: f.x + out * nx + side * nz, z: f.z + out * nz - side * nx });
  const along = (p) => (p.x - f.x) * nx + (p.z - f.z) * nz;
  const across = (p) => (p.x - f.x) * nz - (p.z - f.z) * nx;
  const ok = (x, z, walk) => ({ x, z, walk });
  const p = approachShop(f, ok);
  assert(p.walk && Math.abs(along(p) - 2.8) < 1e-6 && Math.abs(across(p)) < 1e-6);
  const { x, z } = from(3.1, 0);
  const tree = { minX: x - 0.1, maxX: x + 0.1, minZ: z - 0.1, maxZ: z + 0.1, knock: { kind: 'tree' } };
  const scratch = [tree];
  const detour = approachShop(
    f,
    (x, z, walk) => {
      scratch.length = 0;
      return ok(x, z, walk);
    },
    scratch
  );
  assert(detour.walk && Math.abs(across(detour)) > 1.5 && along(detour) > 1);
  tree.knock.down = true;
  assert.deepEqual(approachShop(f, ok, [tree]), p);
  const slim = approachShop(f, (x, z, walk) => (walk && along({ x, z }) > 0.8 ? null : ok(x, z, walk)));
  assert(slim.walk && along(slim) > 0.5);
  const plaza = approachShop(f, (x, z, walk) => (walk ? null : ok(x, z, walk)));
  assert(!plaza.walk && Math.abs(along(plaza) - 2.8) < 1e-6);
  // If one leash position would put the camera in the handler,
  // another clear one wins before we leave the near sidewalk.
  const leash = approachShop(f, ok, [], (p) => across(p) < -0.85);
  assert(leash.walk && across(leash) < -0.85);
  assert.deepEqual(
    approachShop(f, ok, [], () => false),
    p
  );
  const far = approachShop(f, (x, z, walk) => (along({ x, z }) > 10.8 ? ok(x, z, walk) : null));
  assert(Math.abs(along(far) - 11) < 1e-6);
  let tries = 0;
  assert.equal(
    approachShop(f, () => {
      tries++;
      return null;
    }),
    null
  );
  assert(tries > 0 && tries < 200);
}
console.log('Storefront search, numbered names, near branches and 32 sidewalk orientations passed.');
