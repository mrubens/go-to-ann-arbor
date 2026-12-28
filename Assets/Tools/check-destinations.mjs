// node Assets/Tools/check-destinations.mjs [full|light|slow|phone]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkTier } from './offline-scene.mjs';

const tier = checkTier();
location.search = '?tier=' + tier;
const { LANDMARKS, TELEPORT_LOCATIONS, setSledHills } = await import('../../Web/js/city-config.js');
const { searchPlaces, rankSearch } = await import('../../Web/js/map-search.js');
const { SPOTS } = await import('../../Web/js/fishing-data.js');
const { activities, readDestinations, findDestinations } = await import('../../Web/js/destinations.js');
const { HookGame } = await import('../../Web/js/hook-game.js');

// The menu, including the season switches and each walk-in's door key.
const html = readFileSync(new URL('../../Web/index.html', import.meta.url), 'utf8');
const menu = html.slice(html.indexOf('id="tp-browse"'), html.indexOf('</button>', html.indexOf('id="tp-in-liberty"')) + 9);
const nodes = [],
  entrances = [];
let snow = false;
for (const line of menu.split('\n')) {
  if (line.includes('class="pop-title')) {
    nodes.push({ classList: { contains: () => true }, textContent: line.replace(/<[^>]*>/g, '') });
  }
  const trip = line.match(/data-(teleport|hangout)="(.+?)".*?pop-name">(.+?)<\/span><span class="pop-sub">(.+?)<\/span>/);
  if (!trip) continue;
  const [, field, key, name, detail] = trip;
  if (field === 'hangout') entrances.push({ key, cx: entrances.length + 100, cz: -45, door: {} });
  nodes.push({
    classList: { contains: () => false },
    dataset: { [field]: key },
    querySelector: (s) => ({ textContent: (s === '.pop-name' ? name : detail).replaceAll('&amp;', '&') }),
    closest: () => (snow ? key.startsWith('golf-') : key.startsWith('sled-'))
  });
}
const trips = readDestinations({ querySelectorAll: () => nodes }, entrances);
assert.ok(trips.length > 65);
assert.equal(trips.length, new Set(trips.map((d) => d.key)).size);
assert.equal(trips.length, menu.match(/class="pop-item tp-btn"/g).length);
const fishing = SPOTS.filter((s) => Number.isFinite(s.bearing)).map(({ name }, i) => ({
  id: 'fishing-' + i,
  art: 'fish',
  x: i,
  z: -5,
  name,
  short: name
}));
const hook = { id: 'hook-game', name: 'Hook Game', short: 'Hook Game', x: -251.67, z: -1.54, art: 'hook' };
const extra = [hook, ...fishing];
const all = trips.concat(activities(extra));
const hits = (s) => findDestinations(s, all);
const map = () => searchPlaces([...LANDMARKS, ...extra], trips, TELEPORT_LOCATIONS);
const roads = ['hill st', 's state st', 'w liberty st', 'burton rd', 'observatory st', 's main st', 'washtenaw ave'].map((lower) => ({
  lower,
  raw: lower
}));
const lookup = (text, places) => rankSearch(text, places, roads).place;
const dry = map();
for (const [text, key] of Object.entries({
  'The Rock': 'rock',
  PAINT: 'rock',
  'Big House': 'stadium',
  'Hill Auditorium': 'hill',
  piano: 'hill',
  'Grand piano': 'hill',
  UGLi: 'shapiro',
  carillon: 'burton',
  'Art Museum': 'umma',
  Maizies: 'league',
  'Maizie’s': 'league',
  UMMA: 'umma',
  Argus: 'liberty',
  'ice cream': 'dairy',
  'The Dairy': 'dairy',
  'Slide Projector': 'rackham',
  'Law Quad': 'law',
  fossils: 'museum',
  '  basketball  ': 'crisler',
  'The Arb': 'arb',
  Pétanque: 'burnspark',
  Petanque: 'burnspark',
  'u-m golf': 'golf-university-of-michigan-golf-course'
})) {
  assert.equal(hits(text)[0]?.key, key, 'Teleport ' + text);
  assert.equal(lookup(text, dry)?.key, key, 'Map ' + text);
}
for (const text of ['hill', 'main st', 'w liberty st', 's state st', 'washtenaw ave']) assert.equal(lookup(text, dry), null, text);
for (const d of trips.filter((d) => d.entrance)) {
  const found = lookup(d.name, dry);
  assert.equal(found?.key, d.key, d.name);
  if (!LANDMARKS.some((l) => l.id === d.key)) assert.deepEqual([found.x, found.z], [d.entrance.cx, d.entrance.cz]);
}
assert.equal(hits('Hill')[0].key, 'hill');
assert.deepEqual(new Set(hits('coffee').map((d) => d.key)), new Set(['liberty', 'league', 'umma']));
assert(hits('inside').length >= entrances.length);
assert.ok(hits('inside').every((d) => d.entrance || ['stadium', 'crisler', 'yost', 'nickels'].includes(d.key)));
assert.equal(hits('dogs').length, 3);
assert.equal(hits('fishing').length, fishing.length);
assert(hits('gallup fishing').length > 1);
assert(hits('gallup fishing').every((d) => d.name.includes('Gallup')));
assert.equal(hits('Argo Cascades')[0].key, 'cascades');
assert.equal(lookup('Fishing', dry).art, 'fish');
assert.equal(hits('Blank Slate')[0].point, hook);
assert.equal(lookup('Blank Slate', dry).art, 'hook');
assert(!hits('1020 Hill St').length);
assert(!hits('sledding').length);
assert.equal(hits('golf').length, 6);

snow = true;
setSledHills(true);
const winter = searchPlaces(
  LANDMARKS.filter((l) => l.art !== 'golf'),
  trips,
  Object.fromEntries(Object.entries(TELEPORT_LOCATIONS).filter(([k]) => !k.startsWith('golf-')))
);
assert.equal(hits('golf').length, 2, 'disc golf stays');
assert.equal(hits('sledding').length, 7);
assert(!lookup('UM Golf', winter));
assert(!hits('UM Golf').length);
assert.ok(lookup('Hunt Park sledding', winter).key.startsWith('sled-'));
setSledHills(false);

// A lawn/parking lot sample cannot stand in for the top of a solid porch.
const game = Object.create(HookGame.prototype);
game.layOut();
for (const p of [game.stand, game.arrive, game.world(0.03, 1.92, 0), game.world(2.33, -1.97, 0)]) {
  assert.equal(game.porchTop(p.x, p.z), game.frame.y + 0.02);
}
for (const p of [game.world(-0.01, 0, 0), game.world(2.4, 0, 0), game.world(1, -2.01, 0), game.world(1, 2.01, 0)]) {
  assert.equal(game.porchTop(p.x, p.z), -Infinity);
}
console.log(
  tier,
  trips.length,
  'menu entries,',
  entrances.length,
  'walk-in arrivals,',
  fishing.length,
  'fishing spots, Blank Slate, activities and seasonal changes passed.'
);
