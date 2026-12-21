// Run with node Assets/Tools/check-park-landmarks.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './offline-scene.mjs';
const { LANDMARKS, TELEPORT_LOCATIONS, getLocationLabel, setSledHills } = await import('../../Web/js/city-config.js');
const { rankSearch, searchPlaces } = await import('../../Web/js/map-search.js');
globalThis.__menorahWatch?.unref();

const menu = [...readFileSync(new URL('../../Web/index.html', import.meta.url), 'utf8')
  .matchAll(/data-teleport="([^"]+)".*?class="pop-name">([^<]+)/g)].map(([, key, name]) => ({ key, name }));
const parks = { doyle: 'Mary Beth Doyle Park', bandemer: 'Bandemer Park', burnspark: 'Burns Park', gallup: 'Gallup Park', buhr: 'Buhr Park', allmendinger: 'Allmendinger Park' };
for (const snow of [false, true, false]) {
  setSledHills(snow);
  const places = searchPlaces(LANDMARKS, menu, TELEPORT_LOCATIONS);
  for (const [id, name] of Object.entries(parks)) {
    const pins = LANDMARKS.filter(l => !l.art && l.name === name);
    assert.equal(pins.length, 1, name);
    const [l] = pins, loc = TELEPORT_LOCATIONS[id];
    assert.equal(l.id, id);
    assert.equal(menu.filter(m => m.key === id && m.name === name).length, 1);
    assert.equal(places.filter(p => p.names.includes(name)).length, 1, name + ' has a single search result');
    assert.equal(rankSearch(name, places, []).place?.key, id);
    assert.ok(Math.hypot(loc.x - l.x, loc.z - l.z) < 45, name + ' pin near arrival');
    assert.equal(getLocationLabel(loc.x, loc.z, id).split(' · ')[0], name);
    assert.equal(!!loc.foot, id !== 'gallup');
    const [x, z, h, w] = l.overview;
    assert.ok(Math.hypot(x - l.x, z - l.z) < w && h > 30 && w >= 110, name + ' has a park-scale view');
  }
  for (const query of ['Mary Beth Doyle', 'Brown Park', 'Doyle disc golf', 'Disc golf 18', 'Frisbee golf 18 holes']) {
    assert.equal(rankSearch(query, places, []).place?.key, 'doyle',query);
  }
  for (const query of ['Bandemer','Disc golf', 'Frisbee golf', 'Bandemer disc golf']) {
    assert.equal(rankSearch(query, places, []).place?.key, 'bandemer');
  }
  assert.equal(rankSearch('Dirt jumps', places, []).place?.z,-1974.8);
  assert.equal(rankSearch('Boathouse', places, []).place?.z,-1867);
  assert.equal(rankSearch('Buhr Ice Arena', places, []).place?.key, 'buhr');
  assert.equal(rankSearch('Buhr Park Pool', places, []).place?.key, 'buhr');
  assert.equal(rankSearch('Ticknor-Campbell House', places, []).place?.key, 'cobblestone');
  assert.equal(rankSearch('Cobblestone Farm', places, []).place?.key, 'cobblestone');
  if (snow) assert.equal(rankSearch('Buhr Park sledding', places, []).place?.key, 'sled-buhr');
}
// Across the mixed-use blocks, the same landmark is available away from its pin.
for (const [x, z, name] of [[3150, 4690, parks.doyle], [375, -1971, parks.bandemer], [1770, 1450, parks.burnspark], [3100, 3360, parks.buhr],
  [-572, 1412, parks.allmendinger], [4637, 404, parks.gallup]]) {
  assert.equal(getLocationLabel(x, z).split(' · ')[0], name);
}
for (const [x, z, name] of [[1528, 1698, parks.burnspark], [3145, 3140, parks.buhr]]) {
  assert.notEqual(getLocationLabel(x, z).split(' · ')[0], name);
}
console.log('Six park landmarks, entrances, flyovers and seasonal search OK');
