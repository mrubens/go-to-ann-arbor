import { getLocationLabel, parkLandmarkAt } from './city-config.js';
import { replay } from './passport-season.js';

// Suggested viewpoints, not requirements. A species can be added to the
// life list in any location, in either plumage, perched or on the wing.
const spring=replay('2026-05-14','09:00');
const fall=replay('2026-09-08','09:00');
const winter=replay('2026-12-12','16:50');
const day=replay('2026-06-20','10:00');
const places=[
  ['The Diag',846,284],['Kerrytown',201,-584],['Allmendinger Park',-672,1295],
  ['Gallup Park',3989,321],['Argo Cascades',642,-1070],['Argo Pond',360,-1855],
  ['Mitchell Field',2110,-665],['Bird Hills',-1405,-2227],['Burns Park',1596,1437],
  ['Mary Beth Doyle Park',3137,4421],['Argo Pond',505,-2060],['Gallup Park',3991,329],
  ['Gallup Park',3962,319]
];
const birds=[
  // Town and campus
  ['pigeon','Rock Pigeon',0,'Watch the paving on the Diag. A whole flock bobs in step, then wheels over the paths.',
    'Two dark wing bars and a wash of green around the neck.',day],
  ['sparrow','House Sparrow',1,'Look for little brown birds hopping together near the shops in Kerrytown.',
    'A short, thick bill for seeds and a streaked brown back.',day],
  ['robin','American Robin',0,'In spring, watch the Diag lawns for a quick run, a sudden stop and a tilt of the head.',
    'Look for an orange breast below a slate back.',spring],
  ['cardinal','Northern Cardinal',3,'Check the lawn west of Gallup’s livery. Look for a pointed crest on both birds of a pair.',
    'A red bill and black mask. Females are a warm brown.',winter],
  ['crow','American Crow',0,'Watch the sky over the Diag just before sunset in winter. Listen for the flock arriving.',
    'A broad fan of tail feathers and a steady wingbeat.',winter],
  ['jay','Blue Jay',2,'Look west from Allmendinger’s playground toward Hutchins. Listen for a raspy call.',
    'A blue crest, barred tail and black necklace.',day],
  // The river and wetlands
  ['goose','Canada Goose',3,'Watch Gallup’s lawns and the water beyond the livery. Give the flock some space.',
    'The white chin strap stands out against a long black neck.',day],
  ['mallard','Mallard',10,'From the west bank of Argo Pond, scan the water for pairs dabbling together or tipping their tails up.',
    'Green-headed drake, mottled brown hen. Both flash a blue wing patch.',day],
  ['heron','Great Blue Heron',4,'From March to November, scan the shallows at the foot of Argo Cascades for a still, tall wader.',
    'Tucks its neck and trails long legs in flight.',spring],
  ['woodduck','Wood Duck',11,'From spring through fall, look east of Gallup’s canoe livery for a pair close to shore.',
    'Swept crest and a white eye marking. The drake has a chestnut breast.',spring],
  ['kingfisher','Belted Kingfisher',5,'Watch the bare snag east of the Argo livery. Listen for a dry rattle before a dive.',
    'A shaggy crest, long straight bill and blue breast band.',day],
  ['redwing','Red-winged Blackbird',12,'From March to October, check the reeds west of Gallup’s livery for flashes of scarlet.',
    'The male’s red shoulder patch has a yellow lower edge.',spring],
  // Woods and edges
  ['hawk','Red-tailed Hawk',6,'Look high over Mitchell Field and the Arb in daylight. Follow a wide, slow circle.',
    'Broad wings and a rusty tail, easiest to see on the turn.',day],
  ['downy','Downy Woodpecker',7,'Look low on tree trunks north of the Bird Hills trailhead. Listen for a roll of taps.',
    'White back, spotted black wings and a short bill.',day],
  ['goldfinch','American Goldfinch',8,'Check the trees just north of the Burns Park arrival point. Bright in summer, olive in winter.',
    'Black wings with pale bars. The summer male wears a black cap.',day],
  ['oriole','Baltimore Oriole',3,'From May to September, look into the branches just west of Gallup’s livery for a flash of orange.',
    'Rich fluting whistles. The male has a solid black hood.',spring],
  ['warbler','Northern Yellow Warbler',9,'From May to September, scan the low branches northwest of the Mary Beth Doyle entrance.',
    'Golden yellow from head to tail, with fine rust streaks on the male.',fall,'Yellow Warbler'],
  ['chickadee','Black-capped Chickadee',2,'Check low branches east of Allmendinger’s playground. Listen for a high note and two lower ones.',
    'A black cap and bib frame bright white cheeks.',day,'Chickadee']
];

export const birdPage = {
  id:'birds', name:'Birds of Ann Arbor', many:'species',
  guide:'On foot or afloat, hold O and keep the bird centered for two seconds.',
  source:'Seasonal activity · iNaturalist via GBIF',
  entries:birds.map(([kind,name,i,hint,fact,replay,label])=>{
    const [place,x,z]=places[i];
    return {id:'bird.'+kind, kind, icon:'bird-'+kind, name,label, place,x,z,hint,fact,replay};
  })
};
const otherWildlife={foxSquirrel:'Fox Squirrel',graySquirrel:'Eastern Gray Squirrel',deer:'White-tailed Deer',monarch:'Monarch Butterfly'};

// The birds out on open water are far from the street and the map's
// landmark pins. Record the stretch of river instead of a nearby district.
function location(x,z) {
  if (Math.hypot(x-607,z+1055)<66) return 'Argo Cascades';
  if (Math.hypot(x-560,z+2060)<95 || Math.hypot(x-378,z+1844)<60) return 'Argo Pond';
  return parkLandmarkAt(x,z)?.name || getLocationLabel(x,z).split(' · ')[0] || 'Ann Arbor';
}

export function identify(book,kind,mode,position,ownDog) {
  if (kind==='dog') {
    // Street dogs of the same breed share a preset. Only the player's
    // actual pet gets its name.
    const {name,dogName}=position.breed;
    return position===ownDog ? {name:dogName,note:name} : {name,note:''};
  }
  const entry=book.index.get('bird.'+kind)?.entry;
  if (!entry) return {name:otherWildlife[kind],note:'Wildlife sighting'};
  const place=location(position.x,position.z);
  const first=book.stamp(entry.id,mode,place);
  const total=book.count(birdPage);
  return {name:entry.name, note:first ? 'First sighting · '+total+' of '+birdPage.entries.length+' birds' : 'Already in Passport · '+place};
}
