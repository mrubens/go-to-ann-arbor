import { parkModel, ink, timber, paint } from './park-model.js';
import { meshFence } from './park-fence.js';
import { boules, courtPad } from './burns-site.js';
import { seniorCenter, warmingHut } from './burns-buildings.js';
import { burnsPlayground } from './burns-play.js';

function hardCourts(site,group) {
  // The existing nets, painted courts, loose balls and players stay put.
  // A single apron runs under all five courts. Break the fence at each gate.
  const [x,z,w,d,a]=courtPad, r=site.frame(x,z,a);
  r.pad(w,d,0x4f7869,0,0,.027);
  const link=meshFence(group,site,'Burns Park tennis fence');
  function pt(u,v) {const [x,,z]=r.point(u,0,v);return [x,z];}
  const panel=(u,v,t,s,h=3.05)=>link.run(pt(u,v),pt(t,s),h);
  const half=w/2, end=d/2;
  for(const k of [-1,1]) {
    panel(-half,k*end,half,k*end);
    panel(k*half,-end,k*half,-1.34);
    panel(k*half,1.34,k*half,end);
    panel(-17.62,k*end,-17.62,k*1.02,2.46);
  }
  // Low divider between the two pickleball courts.
  panel(-30.92,0,-19.5,0,1.02);
  link.finish();
  // The short practice wall shares its back with the north fence.
  r.pad(12,12.6,0x657f70,-26,-23.64);
  r.box(9.5,3.12,.17,-26,1.52,-end-.1,0x385849);
  r.box(9.44,.058,.023,-26,.94,-end-.198,0xeee9d6);
  r.pad(7.9,2.16,0xb6b5ab,35.96,0);
  site.flush('hard courts');
}

function petanque(site) {
  for (const [x,z,w,d,a] of boules) {
    const r=site.frame(x,z,a);
    r.pad(w,d,0xbba586);
    for(const k of [-1,1]) {
      for(let i=-2;i<=2;i++) {
        const u=k*w/2,v=i*d/5;
        r.box(.125,.125,d/5-.01,u,r.level(u,v)+.042,v,0x87705a,timber);
      }
      for(let i=0;i<=2;i++) {
        const u=(i-1)*w/3,v=k*d/2;
        r.box(w/3-.01,.125,.145,u,r.level(u,v)+.052,v,0x95816a,timber);
      }
      r.circle(0,5.01*k,.279,0x9d4a32,.039,.245);
    }
  }
  site.flush('pétanque');
}

// The pale suspended bench and cedar arbor by the south walk. Register
// both seat positions with the ordinary sit / get up controls.
function arbor(site,seats) {
  const f=site.frame(1668.3,1599.5,-1.09);
  const {box,rod,solid}=f;
  f.pad(4.16,2.88,0xb9b5ab);
  for (const k of [-1,1]) {
    for(const s of [-1,1]) {
      box(.143,2.65,.143,k*1.26,1.16,s*.54,0xc29562,timber);
      solid(k*1.26,s*.54,.15,.15,-.22,2.47);
      rod([.93*k,.51,.223*s],[k*1.06,2.26,0],.013,0x9c9b93);
    }
    box(.165,.223,1.95,k*1.26,2.27,0,0xaf7943,timber);
    box(3.55,.211,.12,0,2.41,k*.42,0xb88650,timber);
    box(.101,.076,.62,.879*k,.668,0,0xd7b388,timber);
    box(.089,.32,.079,.879*k,.512,.183,0xcfaa7c,timber);
  }
  for(let i=-5;i<=5;i++) box(.054,.13,2.26,i*.328,2.561,0,0xad7845,timber);
  for(let i=-2;i<=2;i++) box(1.87,.048,.076,0,.44,i*.091,0xe2c297,timber);
  box(1.93,.092,.092,0,.97,-.264,0xb99265,timber);
  for(let i=-8;i<=8;i++) rod([i*.105,.433,-.211],[i*.105,.975,-.259],.046,0xdeb687,timber,4);
  solid(0,0,3.25,1.9,2.14,2.64);
  const boxSeat=solid(0,-.025,1.85,.46,.31,.99);
  for(const i of [-1,1]) {
    const [x,y,z]=f.point(i*.45,.463,-.023);
    seats.push({x,y,z,yaw:-f.a,kind:'bench',box:boxSeat});
  }
  site.flush('cedar swing');
}

function entrance(site) {
  const f=site.frame(1600.7,1421.34,Math.PI+.013);
  const words=site.plaque('B U R N S    P A R K',576,155,'#715c49','#f4ecd7');
  for(const k of [-1,1]) f.box(.143,1.65,.141,k*1.03,.68,0,0x705942,timber);
  f.box(2.78,.73,.104,0,1.081,.095,0x765e49,timber);
  f.face([-1.356,.735,.152],[1.356,.735,.152],[1.356,1.42,.152],[-1.356,1.42,.152],0x765e49,ink,words);
  f.solid(0,.051,2.76,.22,-.18,1.51);
  for(const k of [-1,1]) f.rod([k*1.24,.82,.15],[k*1.24,.82,.161],.021,0x42362a,paint);
}

export function burnsPark(group,colliders,seats) {
  const site=parkModel(group,colliders,'Burns Park',1024);
  warmingHut(site);
  seniorCenter(site);
  hardCourts(site,group);
  petanque(site);
  arbor(site,seats);
  entrance(site);
  burnsPlayground(site);
  site.flush('playground');
  return {top:site.top};
}
