// Fictional social scenes. Choose plausible clearings once, so visiting a
// neighborhood doesn't require waiting on the surrounding parcels to load.
// Run from the repository with node Assets/Tools/build-backyard-sites.mjs.
import './offline-scene.mjs';
import { gunzipSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
const { GEO } = await import('../../Web/js/city-geodata.js');
const { nearestRoads } = await import('../../Web/js/city-config.js');
const { REAL_BUILDINGS } = await import('../../Web/js/building-geodata.js');
const { REAL_TREES } = await import('../../Web/js/tree-geodata.js');
const { detachedGarage } = await import('../../Web/js/detached-garages.js');
const { loadYardData, allYards, woodsTrees } = await import('../../Web/js/yards.js');
const { readFences, fencesOf } = await import('../../Web/js/yard-fences.js');
const { withinYard, gardenSite } = await import('../../Web/js/garden-plan.js');
const { yardBounds, lawnExclusions } = await import('../../Web/js/lawn-patches.js');
const { groundHeight, loadTerrain } = await import('../../Web/js/terrain.js');
globalThis.__menorahWatch?.unref();
await Promise.all([loadTerrain(), loadYardData()]);
const { lawns, driveways } = await allYards();
const obstacles = lawnExclusions(GEO, GEO.golf);
const lawn = new Map(), paving = new Map(), occupied = new Map();
const cell = x => Math.floor(x / 40);
const near = (grid,x,z) => grid.get(cell(x)*100000+cell(z)) || [];
function index(grid, b, pad = 0) {
  for (let i = cell(Math.min(b.x0,b.x1)-pad); i <= cell(Math.max(b.x0,b.x1)+pad); i++) {
    for (let j = cell(Math.min(b.z0,b.z1)-pad); j <= cell(Math.max(b.z0,b.z1)+pad); j++) {
      const k = i*100000+j;
      if (!grid.has(k)) grid.set(k,[]);
      grid.get(k).push(b);
    }
  }
}
for (const rings of lawns) index(lawn,yardBounds(rings),3);
for (const rings of driveways) index(paving,yardBounds(rings));
for (const {rings} of GEO.parks) index(paving,yardBounds(rings));
for (const rings of GEO.water) index(paving,yardBounds(rings));
for (const {minX:x0,maxX:x1,minZ:z0,maxZ:z1} of REAL_BUILDINGS) {
  index(occupied,{x0,x1,z0,z1,clear:8},8);
}
const data = path => readFileSync(new URL('../../Web/data/'+path,import.meta.url));
for (const pool of JSON.parse(data('pools.json')).pools) {
  index(occupied,{...yardBounds([pool.slice(2)]),clear:5},5);
}
for (const [pts,stride] of [[REAL_TREES,2],[woodsTrees(),3]]) {
  for (let i=0; i<pts.length; i+=stride) {
    const x0=pts[i], z0=pts[i+1];
    index(occupied,{x0,z0,x1:x0,z1:z0,clear:4.5},4.5);
  }
}
const buffer = gunzipSync(data('yard-fences.bin.gz'));
for (const block of readFences(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.length)).values()) {
  for (const f of fencesOf(block)) index(occupied,f,3.75);
}

function segment(x,z,ax,az,bx,bz) {
  const u=bx-ax, v=bz-az;
  const t=Math.max(0,Math.min(1,((x-ax)*u+(z-az)*v)/(u*u+v*v || 1)));
  const dx=x-ax-t*u, dz=z-az-t*v;
  return {dx,dz,d:Math.hypot(dx,dz)};
}
const hard = (x,z) => near(paving,x,z).some(row=>withinYard(row,x,z)) ||
  obstacles(x,z).some(row=>row.rings ? withinYard(row,x,z)
    : segment(x,z,row.ax,row.az,row.ax+row.dx,row.az+row.dz).d**2 <= row.r2);
function fits(x,z) {
  for (const {x0,x1,z0,z1,clear} of near(occupied,x,z)) {
    if (clear ? Math.hypot(Math.max(0,x0-x,x-x1),Math.max(0,z0-z,z-z1)) < clear
      : segment(x,z,x0,z0,x1,z1).d < 3.75) return false;
  }
  if (!gardenSite({x,z,r:2.9},near(lawn,x,z),hard)) return false;
  const y=groundHeight(x,z);
  for (let j=0; j<8; j++) {
    const a=Math.PI*j/4;
    if (Math.abs(groundHeight(x+2.3*Math.sin(a),z+2.3*Math.cos(a))-y)>.14) return false;
  }
  return true;
}

// Behind a house, between its rear wall and the next parcel. Favor a
// glimpse from the corner of the block over a hidden interior clearing.
const options=[];
for (const b of REAL_BUILDINGS) {
  const w=b.maxX-b.minX, h=b.maxZ-b.minZ;
  if (b.kind!==1 || detachedGarage(b) || b.height<4 || b.height>11 ||
      Math.min(w,h)<7.5 || Math.max(w,h)>26 || w*h>455) continue;
  const front=nearestRoads(b.cx,b.cz,40)[0];
  if (!front || front.dist<10 || front.road.highway) continue;
  const pts=front.road.pts;
  let away;
  for (let i=1; i<pts.length; i++) {
    const a=pts[i-1], e=pts[i], p=segment(b.cx,b.cz,a.x,a.z,e.x,e.z);
    if (!away || p.d<away.d) away=p;
  }
  const u=away.dx/away.d, v=away.dz/away.d;
  let rear=0;
  for (const ring of b.polygons) for (const p of ring.outer) {
    rear=Math.max(rear,(p.x-b.cx)*u+(p.z-b.cz)*v);
  }
  search: for (const distance of [rear+8.8,rear+11]) for (const shift of [0,3,-3]) {
    const x=Math.round((b.cx+u*distance-v*shift)*4)/4;
    const z=Math.round((b.cz+v*distance+u*shift)*4)/4;
    if (!fits(x,z)) continue;
    const road=nearestRoads(x,z,62)[0];
    if (!road || road.dist<road.road.w/2+7) continue;
    options.push({x,z,rank:road.dist+(Math.abs(x*37+z*117)%19)});
    break search;
  }
}
options.sort((a,b)=>a.rank-b.rank);
const sites=[];
for (const {x,z} of options) {
  if (!sites.some(p=>(x-p[0])**2+(z-p[1])**2 < 108**2)) sites.push([x,z]);
}
sites.sort((a,b)=>a[0]-b[0] || a[1]-b[1]);
const rows=[];
for (let i=0; i<sites.length; i+=6) rows.push('  '+sites.slice(i,i+6).map(p=>JSON.stringify(p)).join(', '));
const source='// Generated by Assets/Tools/build-backyard-sites.mjs. Clearings for fictional gatherings.\n'
  +'export const clearings = [\n'+rows.join(',\n')+'\n];\n';
if (!sites.length) throw new Error('No suitable lawns found');
writeFileSync(new URL('../../Web/js/backyard-sites.js',import.meta.url),source);
console.log(sites.length+' sites from '+options.length+' clearings');
