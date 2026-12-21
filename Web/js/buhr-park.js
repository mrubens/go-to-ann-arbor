import { REAL_BUILDINGS } from './building-geodata.js';
import { ink, parkModel, timber } from './park-model.js';
import { cobblestoneFarm } from './buhr-farm.js';
import { buhrPlayground } from './buhr-play.js';
import { buhrBath } from './buhr-bath.js';
import { buhrArena, solarTile } from './buhr-arena.js';

function surveyed(x,z) {
  return REAL_BUILDINGS.find(b=>b.kind===6 && b.minX<x && b.maxX>x && b.minZ<z && b.maxZ>z);
}

export function buhrPark(group,colliders,seats) {
  const site=parkModel(group,colliders,'Buhr Park',1024);
  const pv=solarTile(site);
  const rink=buhrArena(group,site,seats,surveyed(3029,3538),pv);
  buhrBath(site,seats,surveyed(3034,3570),pv);
  const update=buhrPlayground(group,site);
  cobblestoneFarm(site,surveyed,pv);
  const meadow=site.plaque("CHILDREN’S WET MEADOW",412,60);
  for(const [x,z,a] of [[3212,3602.9,-.19],[3041.89,3659.74,-1.47],[2985,3330,2.78]]) {
    const r=site.frame(x,z,a);
    for(const u of [-.72,.72]) {
      r.box(.102,1.43,.104,u,.52,0,0x775b46,timber);
      r.solid(u,0,.11,.11,-.17,1.22);
    }
    r.box(1.99,.32,.08,0,1.11,.071,0x765b42,timber);
    r.face([-.97,.975,.115],[.97,.975,.115],[.97,1.245,.115],[-.97,1.245,.115],0x315843,ink,meadow);
    site.flush('meadow sign',137);
  }
  return {top:site.top,rink,update};
}
