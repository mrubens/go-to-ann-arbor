import { blockAt, librarySites, nearestRoads } from './city-config.js';
import { CHAMPION_TREES } from './champion-trees.js';
import { travelMode } from './passport-book.js';

// The first printing is fixed. Keys refer to a site, not the position of
// a coordinate pair in a regenerated OSM extract. Match the 20 placed
// boxes by location and leave additional sites for a new edition.
const boxSites = [
  ['liberty',-885.9,189.3,'Waterworks','Walk along West Liberty at the edge of Waterworks Park near Eighth.'],
  ['princeton',-683,739.5,'Princeton','A few blocks north of Allmendinger, follow Princeton toward Hutchins.'],
  ['maple',-2680.6,-1393.1,'North Maple','On the west side of town, look near Western Drive and North Maple.'],
  ['ann',523.4,-297.4,'East Ann','Leave downtown heading east on Ann. Look between the courthouse and campus.'],
  ['washtenaw',1377.4,500.4,'South U','At the bend of Washtenaw, look along South University.'],
  ['linden',1703.8,516.3,'Linden','Check the stretch of South University east of Washtenaw, near Linden.'],
  ['geddes',2448.4,546.1,'Geddes','Look beside Geddes Avenue close to Lenawee Drive.'],
  ['orchard',2781.3,535.7,'Orchard Hills','Look on the southeast edge of the Arb, along Orchard Hills Drive.'],
  ['heights',1928.1,-204.1,'Arb west','Take the path into the Arb from Washington Heights.'],
  ['arb',2282.7,-340.5,'Arb river','Follow the low paths through the Arb toward the Huron.'],
  ['lakehaven',3971,-486.9,'Geddes Lake','Try the paths by the condos near Lakehaven Drive, north of the river.'],
  ['mcintyre',3259.5,-2354.6,'McIntyre','Head to North Campus and explore near McIntyre Drive.'],
  ['chandler',829.9,-1945.6,'Chandler','Go uphill from the river toward Chandler and Amherst.'],
  ['long-shore',772.6,-2243.5,'Long Shore','Look by Long Shore Drive near Chandler, up from Argo Pond.'],
  ['northside',1012.4,-2470.2,'Northside','Search Northside Avenue by Delafield Drive.'],
  ['leslie',1114.9,-2869.3,'Leslie','Follow Pontiac Trail by Leslie Park near Manor Drive.'],
  ['arrowwood',1173.2,-3145.6,'Arrowwood','Walk the paths off Arrowwood Trail west of Pontiac Trail.'],
  ['beaconsfield',2148.9,4207.9,'Beaconsfield','Look west of the Doyle course by Beaconsfield Drive and North Baylis.'],
  ['yost',5018.8,3482.2,'Yost','Look beside Yost Boulevard near Brandywine Drive.'],
  ['eli',5103.6,3283.1,'Eli','Explore Eli Drive where it meets Lillian Road.']
];

export function makeBoxes(libraries) {
  const placed = librarySites(libraries);
  const icons=['library','novel','library','pages','novel','pages'];
  return {
    id:'boxes',name:'Book boxes',many:'libraries',guide:'Walk, trot or cycle up to the little library.',
    source:'Little Free Libraries · OpenStreetMap contributors',
    entries:boxSites.map(([key,x,z,label,hint],i)=>{
      const point=placed.find(p=>Math.hypot(p.x-x,p.z-z)<3);
      return {id:'box.'+key,name:label+' · Little Free Library',label,icon:icons[i%6],
        x:point?.x??x,z:point?.z??z,hint,radius:5.5};
    })
  };
}

const feet = metres=>Math.round(metres/.3048);
const treeArt = ['sycamore','locust','elm','maple','oak','cherry','pine-tree'];
const treeKey = name=>'tree.'+name.toLowerCase().replace(/[^a-z]+/g,'-');

// A street tree and one set far back in a yard should both be discoverable
// from the sidewalk. Project onto the same side of the nearest public road.
// For open parkland use a point next to the trunk, clear of its collision.
function treeView(tree) {
  const {x,z}=tree;
  const park = blockAt(x,z)?.parkName;
  if (park) return {x:x+2.6,z,area:park};
  const road=nearestRoads(x,z,100)[0]?.road;
  if (!road) return {x:x+2.6,z,area:'Ann Arbor'};
  const {pts,w,name}=road;
  let min=Infinity, view;
  for (let i=1;i<pts.length;i++) {
    const a=pts[i-1],dx=pts[i].x-a.x,dz=pts[i].z-a.z;
    const t=Math.min(1,Math.max(0,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
    const px=a.x+t*dx,pz=a.z+t*dz,d=Math.hypot(x-px,z-pz);
    if (d<min) {
      const step=(w/2+1.35)/(d||1);
      view={x:px+(x-px)*step,z:pz+(z-pz)*step,area:name};
      min=d;
    }
  }
  return view;
}

// Species keys for this edition, starting with a sampler in public parks.
// New survey records can inform a future page without extending a finished one.
const species = [
  'Northern Red Oak','Bur Oak','Chinkapin Oak','American Linden','Butternut',
  'Pignut Hickory','American Elm','American Sweetgum','American Sycamore','Amur Corktree',
  'Bitternut Hickory','Black Cherry','Black Locust','Black Oak','Black Walnut',
  'Blue Spruce','Chinese Lacebark Elm','Common Persimmon','Copper Beech','Cottonwood',
  'Crabapple','Cucumber Magnolia','Dawn Redwood','Douglas Fir','Eastern Redbud',
  'Eastern White Pine','English Elm','English Oak','European Linden','Ginkgo',
  'Honeylocust','Hophornbeam','Katsura','Kentucky Coffeetree','Norway Maple',
  'Norway Spruce','Osage Orange','Paperbark Maple','Pin Oak','Purple Beech',
  'Red Maple','Red Mulberry','River Birch','Sassafras','Shagbark Hickory',
  'Shingle Oak','Silver Maple','Slippery Elm','Sugar Maple','Swamp White Oak',
  'Tamarack','Tulip Poplar','Weeping Cherry','White Birch','White Fir',
  'White Mulberry','White Oak','White Pine','Zelkova'
];
const bySpecies = new Map(CHAMPION_TREES.map(t=>[t.name,t]));
const champions = species.map(key=>bySpecies.get(key)).filter(Boolean);

export const treeTown = {
  id:'trees', name:'Tree Town',many:'champions',
  guide:'On foot, paws or a bike, approach the tree or its public viewpoint.',
  source:'City of Ann Arbor · Champion Trees inventory',
  entries:champions.map(t=>{
    const {x,z,area}=treeView(t), height=feet(t.height), spread=feet(t.spread);
    const west=t.name==='Northern Red Oak';
    const fact = west
      ? 'Its crown is wider than the tree is tall. '+spread+' feet across, '+height+' feet high.'
      : t.latin+' · '+height+' ft tall · '+spread+' ft crown';
    return {id:treeKey(t.name),name:t.name,icon:treeArt[t.shape],x,z,radius:7.5,
      near:{x:t.x,z:t.z},place:area+' · Champion tree',fact,
      hint:west?'At West Park’s Miller entrance, look for a crown wider than the tree is tall.':
        'Near '+area+', look for a tree '+height+' feet tall with a '+spread+'-foot crown.'};
  })
};

// The pin is the trunk. Look back from the same public walk as the
// stamp, stepping along it when it runs right beside the tree.
export function treeArrival(x, z) {
  const view = treeTown.entries.find(e => e.near.x === x && e.near.z === z);
  if (!view) return null;
  const dx = view.x - x, dz = view.z - z, d = Math.hypot(dx, dz);
  const offset = Math.sqrt(Math.max(0, 3.6 ** 2 - d ** 2));
  const px = view.x + (d ? dz / d : 1) * offset;
  const pz = view.z - (d ? dx / d : 0) * offset;
  return { x: px, z: pz, heading: Math.atan2(x - px, z - pz) };
}

// Only test the handful of nearby points. Distances are in game metres.
// A stationary load or teleport needs fresh travel, even at the exact pin.
const cell = (i,j)=>i*10000+j;
const grid = x=>Math.floor(x/48);

export class FieldVisits {
  constructor(book,pages) {
    this.book=book;
    this.cells=new Map();
    for (const page of pages) for (const e of page.entries) {
      // Keep the index independent of which avatar was active at boot.
      // update() checks each nearby entry against the current book.
      for (const p of e.near?[e,e.near]:[e]) {
        for (let i=grid(p.x-e.radius);i<=grid(p.x+e.radius);i++)
          for (let j=grid(p.z-e.radius);j<=grid(p.z+e.radius);j++) {
            const key=cell(i,j);
            if (!this.cells.has(key)) this.cells.set(key,[]);
            this.cells.get(key).push({p,e});
          }
      }
    }
    this.reset();
  }
  reset() {
    this.wait=this.distance=0;
    this.x=this.z=null;
    this.sniff=null;
  }
  update(dt,cm) {
    if ((this.wait+=dt)<.1) return;
    dt=this.wait;
    this.wait=0;
    const p=cm.getActiveEntity(), mode=travelMode(cm);
    if ((mode!=='person' && mode!=='dog' && mode!=='cyclist') || p.airborne || p.jumping || p.fallen ||
        p.onBus || p.chute || p.riding || p.swim) { this.reset(); return; }
    const {x,z}=p.position;
    const moved=Math.hypot(x-this.x,z-this.z);
    const restart=this.x==null || this.mode!==mode || dt>.5 || moved>1+dt*26;
    this.x=x; this.z=z; this.mode=mode;
    if (restart) { this.distance=0; return; }
    // Reaching a protected trunk and stopping to sniff also counts. While
    // approaching (or blocked by a fence) DogNose.t is still negative.
    const nose=mode==='dog' && cm.dog?.nose;
    const trunk=nose?.mark;
    if (trunk?.fixed && trunk.kind==='tree' && nose.t>=.2 && trunk!==this.sniff) {
      this.sniff=trunk;
      let closest, gap=8;
      for (const e of treeTown.entries) {
        const d=Math.hypot(trunk.x-e.near.x,trunk.z-e.near.z);
        if (d<gap) { closest=e; gap=d; }
      }
      if (closest) this.book.stamp(closest.id,mode,'Sniffed the trunk');
    }
    if (moved>.025) this.distance+=moved;
    if (this.distance<1.5 || moved<=.025) return;
    const sites=this.cells.get(cell(grid(x),grid(z)));
    if (!sites) return;
    for (const {p:place,e} of sites) {
      if (!this.book.marks.has(e.id) && (place.x-x)**2+(place.z-z)**2<e.radius**2 &&
          (!e.available || e.available(mode,p.position))) this.book.stamp(e.id,mode,e.memory);
    }
  }
}
