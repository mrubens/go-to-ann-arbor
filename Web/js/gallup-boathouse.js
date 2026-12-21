// Gallup Canoe Livery. The long solar roof faces the boardwalk. Two
// raised roofs over the wings flank the low connector in the city survey.
// https://www.a2gov.org/parks-and-recreation/parks-and-places/gallup-park-livery/
import { REAL_BUILDINGS } from './building-geodata.js';
import { parkModel, brick, stone, ink, paint, timber, windowPane } from './park-model.js';
import { liveryYard } from './gallup-site.js';

const frame=0x514434, tan=0xd3ac76, cedar=0x896043, blue=0x254556, green=0x315648;
const flashing={rough:.76,metal:.27}, pale=0xc7c4b3, sides=[-1,1];

function shedRoof(r,u,w,v,d,rise) {
  const {box,face,rod}=r;
  const end=w/2+.48, depth=d/2+.56, eave=3.16;
  const hip=Math.min(2.6,w*.26), ridge=end-hip, top=eave+rise;
  box(end*2,.19,2*depth,u,eave-.1,v,frame,timber);
  for(const s of sides) {
    const C=[u+ridge*s,top,v], D=[u-ridge*s,top,v];
    const A=[u-end*s,eave,v+depth*s], B=[u+end*s,eave,v+depth*s];
    face(A,B,C,D,0x827565,flashing);
    r.triangle(B,[B[0],eave,v-depth*s],C,0x756b5d,flashing);
    for(const j of sides) rod([u+end*s,eave,v+depth*j],C,.057,frame,flashing,6);
    // Cedar shake courses and the darker return flashing.
    for(let j=1;j<15;j++) {
      const t=j/15, a=end-hip*t;
      rod([u-a,eave+rise*t,v+depth*(1-t)*s],[u+a,eave+rise*t,v+depth*(1-t)*s],.019,0x625646,timber,4);
      rod([u+a*s,eave+rise*t,v-depth*(1-t)],[u+a*s,eave+rise*t,v+depth*(1-t)],.018,frame,timber,4);
    }
    box(.13,.56,1.09,u+ridge*s,top+.17,v,frame,timber);
    box(ridge*2+.09,.53,.095,u,top+.20,v+.5*s,frame,timber);
    for(let j=0;j<5;j++) box(ridge*.36,.31,.034,u+ridge*(j-2)*.39,top+.22,v+.563*s,blue,windowPane);
  }
  box(2*ridge+.56,.185,1.54,u,top+.574,v,0x594f43,flashing);
  r.solid(u,v,w,d,3.02,top+.41);
}

function sash(r,u,v,s,w,door=false) {
  const bottom=door ? .022 : .68, h=2.61-bottom;
  const board=(b,t,x,y,o,hex,f=paint)=>r.box(b,t,.059,x,y,v+o*s,hex,f);
  board(w+.146,h+.115,u,bottom+h/2,.036,frame,timber);
  board(w,h,u,bottom+h/2,.064,blue,windowPane);
  const n=Math.max(2,Math.round(w/.88));
  for(let j=1;j<n;j++) board(.059,h,u-w/2+w*j/n,bottom+h/2,.102,frame);
  board(w,.074,u,2.09,.105,frame);
  if (door) {
    for (const j of sides) board(.034,.4,u+.109*j,1.13,.151,pale);
    board(w,.22,u,.155,.11,0x463f35);
  } else r.box(w+.31,.096,.22,u,bottom-.092,v+.074*s,pale,stone);
}

function sign(r,u,y,v,s,w,h,tile) {
  r.box(w+.081,h+.083,.083,u,y,v,frame,timber);
  const p=(x,b)=>[u+s*w*.5*x,y+h*.5*b,v+s*.048];
  r.face(p(-1,-1),p(1,-1),p(1,1),p(-1,1),green,ink,tile);
}

function solar(r,u,v,w,n) {
  const {face,box}=r;
  box(w,.11,2.37,u,3.26,v,frame,flashing);
  const P=(x,t,h=0)=>[u+x,3.69-.34*t+h,v+2.05*t-1.025];
  for(let i=0;i<n;i++) {
    const left=(i/n-.5)*w, right=left+w/n;
    face(P(left,1),P(right,1),P(right,0),P(left,0),0xb5b3a6,flashing);
    for (let j=0;j<2;j++) {
      const t=j*.5+.016;
      face(P(left+.022,t+.465,.015),P(right-.022,t+.465,.015),P(right-.022,t,.015),P(left+.022,t,.015),0x213549,flashing);
    }
  }
}

// Counter, return bay, blaze-orange PFDs and pairs of canoe paddles.
function rentalYard(r,site) {
  const {box,rod,solid}=r;
  box(7.25,3.5,6.75,-18.15,1.15,-1.8,0xc39867,brick);
  box(8.05,.28,7.71,-18.3,3,-1.63,frame,timber);
  solid(-18.15,-1.8,7.26,6.77,-1,3.13,{thin:false});
  for(const v of [-3.27,-.18]) {
    box(.097,2.55,2.81,-21.79,1.28,v,0x463932);
    for(let i=0;i<11;i++) box(.054,.191,2.72,-21.854,1.389+i*.106,v,0x72543c,timber);
    box(.58,.11,2.81,-21.957,1.004,v,cedar,timber);
    box(.11,.89,2.76,-21.86,.51,v,cedar,timber);
  }
  const rentals=site.plaque('BOAT RENTALS',384,94);
  sign(r,-18.36,2.44,1.631,1,3.88,.62,rentals);
  for(const i of [-1,1]) rod([-18.4+i*1.91,.1,2.24],[-18.4+i*1.91,1.93,2.24],.046,frame);
  rod([-20.39,1.89,2.24],[-16.4,1.89,2.24],.047,frame);
  for(let i=0;i<7;i++){
    const x=-20.05+i*.55,h=1.48+(i%3)*.035,hex=i%3?0xd9632f:0xf09f29;
    rod([x,h+.22,2.24],[x,1.895,2.24],.019,frame);
    for(const k of sides) {
      box(.169,.504,.179,x+k*.106,h,2.24,hex);
      box(.131,.167,.167,x+k*.124,h+.286,2.24,hex);
    }
    for(const y of [h-.174,h-.026]) box(.396,.045,.196,x,y,2.24,0x35363b);
  }
  solid(-18.4,2.25,3.91,.27,-.1,1.91);
  for(let i=0;i<6;i++){
    const x=-15.87+i*.21;
    rod([x,.086,2.041],[x+.127,1.792,1.652],.025,0xb38143,timber);
    rod([x,.073,2.04],[x+.031,.479,1.948],.091,i%2?0x9b572b:green,timber,8,.055);
    rod([x+.055,1.792,1.652],[x+.201,1.792,1.652],.034,cedar,timber);
  }
}

export function gallupLivery(group,colliders) {
  const site=parkModel(group,colliders,'Gallup Park',512);
  const [x,z,,,a]=liveryYard, r=site.frame(x,z,a);
  const {box,solid,pad,rod}=r;
  const original=REAL_BUILDINGS.find(b=>b.kind===6 && b.minX<x && b.maxX>x && b.minZ<z && b.maxZ>z);
  const livery=site.plaque('GALLUP CANOE LIVERY',640,106,'#245048');
  const room=site.plaque('RIVERVIEW ROOM',384,92);
  const court=site.plaque('GALLUP PARK',384,102);
  pad(42.4,13.29,0xb9b09c,-1.27,-.28);
  pad(6.4,4.72,0xbcb3a3,-22.04,-1.98,.023);
  pad(9.46,7.64,0xc1b8a5,1.55,-4.39,.025);
  for(const [u,w] of [[-9,11.2],[12.99,12.19]]) {
    box(w,3.941,9.9,u,1.12,-.16,tan,brick);
    box(w+.053,.801,9.95,u,-.13,-.16,0x927f68,stone);
    solid(u,-.16,w,9.91,-1,3.08,{thin:false,underCanopy:false,replaces:u<0?original:undefined});
    shedRoof(r,u,w,-.16,9.9,u<0?2.38:2.02);
    for (const k of sides) {
      const v=k>0?4.79:-5.11;
      for (const j of sides) {
        box(.29,3.04,.475,u+j*(w/2-.34),1.51,v,frame,timber);
        sash(r,u+j*3.15,v,k,2.68);
      }
      sash(r,u,v,k,1.91,true);
      sign(r,u,2.795,v+k*.18,k,2.21,.27,u<0?court:room);
    }
  }
  box(10.31,3.69,2.51,1.75,1.16,-.387,0xb69a7c,brick);
  box(10.37,.224,5.09,1.74,3.045,-.352,frame,timber);
  solid(1.75,-.387,10.31,2.52,-.75,3.16,{thin:false});
  for(const s of sides) {
    const v=-.387+s*1.256;
    sash(r,1.75,v,s,7.95);
    for(const u of [-2.31,5.79]) box(.173,3.36,.184,u,1.288,s*2.28-.352,green,timber);
    sign(r,1.75,2.64,s*2.37-.352,s,6.62,.69,livery);
  }
  // The low gallery roof and the dark bands of photovoltaic panels.
  box(33.65,.16,2.64,2.25,3.06,5.74,frame,timber);
  for(let i=0;i<8;i++) {
    const u=-14.12+i*4.70;
    box(.156,3.65,.159,u,1.218,6.59,frame,timber);
    for(const j of sides) rod([u,2.17,6.59],[u+j*.68,2.975,6.59],.087,frame,timber,4);
    solid(u,6.59,.155,.16,-.35,3.04);
  }
  solar(r,2.25,5.72,33.52,26);
  solar(r,1.75,-.15,9.54,8);
  rentalYard(r,site);
  site.flush('canoe livery',610);
}
