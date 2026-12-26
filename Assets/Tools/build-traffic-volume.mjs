// node Assets/Tools/build-traffic-volume.mjs TrafficVolumes2025.geojson > Web/js/traffic-volume.js
// Michigan DOT. Input and matching rules in traffic-volume.md.
import { GEO } from '../../Web/js/city-geodata.js';
import { fingerprint } from '../../Web/js/road-field.js';
import { roadSamples, survey } from './road-survey.mjs';

const near = survey(process.argv.slice(2), (p, g) => {
  if (Number(p.Year) !== 2025) throw Error('Expected MDOT Traffic Volumes 2025');
  if (!(p.Aadt > 0) || p.Program === 'RMP' || !g) return;
  // Keep just the lines in and around the road graph when using the statewide export.
  const lines = g.type === 'LineString' ? [g.coordinates] : g.coordinates;
  if (lines.some((line) => line.some(([x, y]) => x > -83.84 && x < -83.64 && y > 42.18 && y < 42.41))) {
    return { count: p.Aadt, local: p.Program === 'LR' };
  }
});

const lower = [1, 500, 1200, 2300, 4000, 6000, 9000, 13500, 18000, 24000, 30000];
const codes = roadSamples(({ len, samples, kind, width }) => {
  // Freeways, ramps and service drives have separate traffic rules.
  if (!(kind >= 1 && kind <= 4) || len < 14) return '0';
  const votes = [];
  let covered = 0;
  for (const s of samples) {
    const m = near(s.x, s.z, s.dx, s.dz, Math.min(12, width * 0.32 + 3));
    if (!m || (kind <= 2 && m.local) || (kind === 4 && m.count >= 9000)) continue;
    votes.push({ volume: m.count, length: s.weight });
    covered += s.weight;
  }
  if (covered < 0.65 * len) return '0';
  // The length-weighted median avoids borrowing another street's
  // volume from a few metres at a turn or near a divided highway.
  votes.sort((a, b) => a.volume - b.volume);
  let half = covered / 2;
  for (const v of votes) {
    half -= v.length;
    if (half <= 0) return lower.filter((lo) => v.volume >= lo).length.toString(16);
  }
  throw Error('No median');
}).join('');
const count = codes.replaceAll('0', '').length;
if (count < 3500) throw Error('Check export extent and completeness');
console.error('Ann Arbor street links with volume estimates:', count, 'of', codes.length);
console.log('// Michigan DOT, Traffic Volumes 2025. See Assets/Tools/traffic-volume.md.');
console.log('// AADT band per road graph link, hexadecimal. Zero uses the street class.');
console.log('export const volumeKey = ' + fingerprint(GEO.roadGraph) + ';');
console.log("export const volumeBands =\n  '" + codes.match(/.{1,100}/g).join("' +\n  '") + "';");
