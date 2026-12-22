import { SPECIES, BAITS } from './fishing-data.js';
import { savedCatches } from './passport-firsts.js';

// Give the angler a variety of places along the playable river. These are
// suggestions only. A catch anywhere on the Huron qualifies.
const waters = [
  ['smallmouth','Below Argo Dam','Work a tube jig along the bottom in the current below Argo Dam.'],
  ['rockbass','Broadway Park','At Broadway Park, let a nightcrawler drift low in the current.'],
  ['bluegill','Argo Pond, at the livery','At the Argo livery, fish a nightcrawler in the shallows.'],
  ['pumpkinseed','Gallup Park, east pier','Cast a nightcrawler into shallow water off the east pier at Gallup.'],
  ['largemouth','Bandemer Park, south dock','Try the shallows by Bandemer’s south dock with a tube jig at dawn.'],
  ['crappie','Gallup Park bridge','At dusk, work a tube jig halfway down under the Gallup bridge.'],
  ['perch','Gallup Park pier','Try a nightcrawler near the bottom off the pier at Gallup.'],
  ['pike','Barton Pond pier','Reel an inline spinner briskly through midwater at Barton Pond.'],
  ['walleye','Gallup Park, east bridge','After sunset, work a tube jig slowly along the bottom by Gallup’s east bridge.'],
  ['catfish','Bandemer Park','On a warm night, sink a nightcrawler to the bottom at Bandemer.'],
  ['carp','Gallup Park, at the livery','In summer, leave a nightcrawler on the bottom by Gallup’s livery.']
];

export function makeFishGuide(spots) {
  return {
    id:'fish', name:'Fish of the Huron', many:'species',
    guide:'Land this species at any fishing spot. Approach on foot to fish.',
    source:'Huron River & Argo Pond surveys · Michigan DNR',
    entries:waters.map(([id,where,hint])=>{
      const sp=SPECIES[id];
      const here=spots.find(s=>s.name===where && s.fish[id]) || spots.find(s=>s.fish[id]);
      const bait=BAITS.reduce((a,b)=>sp.baits[a.id]>sp.baits[b.id]?a:b);
      return {id:'fish.'+id, name:sp.name, icon:'fish-'+sp.shape,
        x:here?.x, z:here?.z, place:here?.name,
        hint:here?.name===where?hint:'Try a '+bait.name.toLowerCase()+' in the Huron.'};
    })
  };
}

// Fishing keeps the heaviest catch, which needn't be the longest. Keep the
// first visit and the longest known measurement independently.
export function recordFish(book,id,inches,spot,earlier=false) {
  const key='fish.'+id;
  const first=book.stamp(key,'person',earlier?'':spot,earlier);
  const mark=book.marks.get(key);
  if (first && !earlier) mark.firstIn=inches;
  if (mark && Number.isFinite(inches) && inches>(mark.bestIn || 0)) {
    mark.bestIn=inches;
    book.dirty=true;
  }
}

export function importFish(book,page,load) {
  book.importOnce(page,()=>{
    const best=load('fishingBest');
    for (const id of savedCatches(best)) {
      recordFish(book,id,best[id].in,best[id].at,true);
    }
  });
}
