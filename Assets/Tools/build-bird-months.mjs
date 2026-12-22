// Optional, run with node Assets/Tools/build-bird-months.mjs from a networked machine.
// Only monthly totals. No coordinates of sightings, people, media, API keys
// or requests from players' browsers. Keep the checked-in snapshot for play.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

const species = {
  pigeon:'Columba livia', sparrow:'Passer domesticus', robin:'Turdus migratorius',
  cardinal:'Cardinalis cardinalis', crow:'Corvus brachyrhynchos', jay:'Cyanocitta cristata',
  goose:'Branta canadensis', mallard:'Anas platyrhynchos', heron:'Ardea herodias',
  woodduck:'Aix sponsa', kingfisher:'Megaceryle alcyon', redwing:'Agelaius phoeniceus',
  hawk:'Buteo jamaicensis', downy:'Dryobates pubescens', goldfinch:'Spinus tristis',
  oriole:'Icterus galbula', warbler:'Setophaga aestiva', chickadee:'Poecile atricapillus'
};
const params = new URLSearchParams({
  datasetKey:'50c9509d-22c7-4a22-a47d-8c48425ef4a7',
  decimalLatitude:'42.21,42.34', decimalLongitude:'-83.83,-83.66', year:'2006,2025',
  hasGeospatialIssue:'false', license:'CC0_1_0', limit:'0', facet:'month', facetLimit:'12'
});
params.append('license','CC_BY_4_0');

const lines = [];
for (const [id, name] of Object.entries(species)) {
  params.set('scientificName',name);
  const url = 'https://api.gbif.org/v1/occurrence/search?'+params;
  const response = JSON.parse(execFileSync('curl', ['-fsSL','--max-time','45','--retry','3',url], {encoding:'utf8'}));
  const counts = Array(12).fill(0);
  for (const {name,count} of response.facets.find(f=>f.field==='MONTH').counts) {
    if (!(Number(name)>=1 && Number(name)<=12 && Number.isSafeInteger(count))) throw Error('Invalid month total');
    counts[Number(name)-1] = count;
  }
  console.log(name, response.count, counts.join(' '));
  if (!response.count || counts.reduce((a,b)=>a+b,0)!==response.count) throw Error('Check data and taxonomy for '+name);
  lines.push('  '+id+':['+counts.join(', ')+'],');
  await delay(300);
}
writeFileSync(new URL('../../Web/js/bird-months.js',import.meta.url),`// Monthly counts (Jan–Dec) around Ann Arbor, 2006–2025. See Assets/Tools/build-bird-months.mjs.
// iNaturalist contributors, iNaturalist Research-grade Observations, https://doi.org/10.15468/ab3s5x
// via GBIF, ${new Date().toISOString().slice(0,10)}. CC0 and CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).
// The counts reflect reporting effort, not a census.
export const birdMonths = {
${lines.join('\n')}
};
`);
