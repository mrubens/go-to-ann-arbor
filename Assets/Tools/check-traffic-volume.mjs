// node Assets/Tools/check-traffic-volume.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
import { GEO } from '../../Web/js/city-geodata.js';
import { fingerprint } from '../../Web/js/road-field.js';
import { volumeKey, volumeBands } from '../../Web/js/traffic-volume.js';

const graph = GEO.roadGraph;
assert.equal(volumeKey, fingerprint(graph), 'refresh the MDOT snapshot for the current road graph');
assert.equal(volumeBands.length, graph.links.length);
assert.match(volumeBands, /^[0-9ab]+$/);
let matched = 0;
for (const [i, link] of graph.links.entries()) {
  if (volumeBands[i] === '0') continue;
  matched++;
  assert(link[7] >= 1 && link[7] <= 4, 'exclude freeways, ramps and service roads');
}
assert(matched > graph.links.length * .55, 'check statewide data coverage');

const { buildRoadNetwork } = await import('../../Web/js/road-network.js');
globalThis.__menorahWatch?.unref();
const { edges } = buildRoadNetwork([], [], []);
function bands(street) {
  const road = edges.filter(e => e.street === street && e.volume);
  assert(road.length > 5, street + ' missing survey on live lanes');
  for (const e of road) {
    if (e.reverse) assert.equal(e.volume, e.reverse.volume, 'same estimate in both directions');
  }
  return road.map(e => e.volume);
}
assert(Math.max(...bands('Hutchins Ave')) < Math.min(...bands('Pauline Blvd')));
assert(Math.max(...bands('Pauline Blvd')) < Math.min(...bands('E Huron St')));
assert(Math.max(...bands('Washtenaw Ave')) >= 10);
assert(edges.every(e => !e.freeway || !e.volume));
console.log('MDOT traffic volumes OK on', matched, 'links.');
