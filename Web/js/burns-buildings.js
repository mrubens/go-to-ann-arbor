// The warming hut faces Wells. The Senior Center and the solar
// carport stand by the hard courts, off Baldwin. Keep the city
// footprints out of the general building and open shelter passes.
import { REAL_BUILDINGS } from './building-geodata.js';
import { brick, timber, stone, windowPane, paint, ink } from './park-model.js';
import { wellsDrive } from './burns-site.js';

const dark=0x453b37, frameGreen=0x3b5749, glass=0x405661;
const roofPaint={metal:.24,rough:.68};
function replacement(x,z) {
  return REAL_BUILDINGS.find(b=>b.kind===6 && b.minX<x && b.maxX>x && b.minZ<z && b.maxZ>z);
}

function hip(r,w,d,y,h,hex) {
  const {face,box,rod}=r;
  const a=w/2,b=d/2,c=a-b*.78;
  box(w,.19,d,0,y-.1,0,dark);
  for (const k of [-1,1]) {
    face([-a*k,y,b*k],[a*k,y,b*k],[c*k,y+h,0],[-c*k,y+h,0],hex,roofPaint);
    const A=[a*k,y,b*k],B=[a*k,y,-b*k],C=[c*k,y+h,0];
    r.triangle(A,B,C,hex,roofPaint);
    for (const p of [A,B]) rod(p,C,.046,dark);
    for(let i=1;i<w/.51;i++) {
      const u=-a+i*.51, t=Math.min(1,(a-Math.abs(u))/(a-c));
      rod([u,y,b*k],[u,y+h*t,b*k*(1-t)],.014,hex,roofPaint,4);
    }
  }
  rod([-c,y+h,0],[c,y+h,0],.064,dark);
}

function panes(r,u,v,y,w,h,n,trim=frameGreen) {
  const k=Math.sign(v);
  r.box(w+.14,h+.12,.146,u,y,v,trim);
  r.box(w,h,.065,u,y,v+k*.085,glass,windowPane);
  for(let j=1;j<n;j++) r.box(.055,h,.082,u-w/2+j*w/n,y,v+k*.134,trim);
  r.box(w,.046,.075,u,y+h*.224,v+k*.128,trim);
  r.box(w+.23,.08,.292,u,y-h/2-.06,v+k*.026,0xb4a998,stone);
}

export function warmingHut(site) {
  const r=site.frame(1733.65,1467.03,-.011);
  const {box,face,solid}=r;
  box(23.64,3.64,10.83,0,1.05,0,0x985739,brick);
  box(23.7,.85,10.89,0,-.28,0,0x918981,stone);
  solid(0,0,23.66,10.88,-1,3.1,{thin:false,underCanopy:false,replaces:replacement(1734,1467)});
  solid(0,0,25.16,12.48,2.78,4.92);
  hip(r,25.16,12.48,3,1.89,0x9e5143);
  box(.93,1.94,.82,-7.45,4.46,-.15,0x804934,brick);
  box(1.05,.16,.96,-7.45,5.46,-.15,0x5f5246);
  for (const u of [-9.4,-8.28]) {
    box(.68,.58,.7,u,4.41,1,0x817f76);
    box(.86,.11,.89,u,4.72,1,0x514946);
  }
  // Ribbon windows north, service bay to the east and restrooms west.
  panes(r,9.47,-5.425,1.99,2.71,.97,3);
  panes(r,3.25,-5.425,1.99,7.98,.97,7);
  panes(r,-3.05,5.425,1.94,9.51,1.15,8);
  panes(r,5.94,5.425,1.94,5.8,1.15,5);
  for(const k of [-1,1]) {
    const u=k*1.53, v=k*5.465;
    box(3.09,2.66,.18,u,1.3,v,dark);
    for(const s of [-1,1]) {
      box(1.45,2.52,.125,u+s*.744,1.29,v+k*.06,frameGreen);
      box(1.27,1.54,.079,u+s*.744,1.64,v+k*.13,0x344c54,windowPane);
      box(.056,.39,.105,u+s*.174,1.01,v+k*.198,0xc4b498);
    }
    r.pad(3.8,3.35,0xbfb5a5,u,k*6.71);
  }
  const title=site.plaque('BURNS PARK',448,106);
  box(3.49,.61,.104,-1.53,2.531,-5.667,frameGreen);
  face([.2,2.24,-5.728],[-3.26,2.24,-5.728],[-3.26,2.824,-5.728],[.2,2.824,-5.728],frameGreen,ink,title);
  for(const u of [-3.73,.6]) {
    box(.176,.33,.225,u,2.13,-5.505,dark);
    box(.151,.234,.166,u,2.13,-5.61,0xffe1a6,windowPane);
    box(.24,.054,.289,u,2.28,-5.58,dark);
  }
  for(const k of [-1,1]) {
    const v=k*2.75;
    box(.136,2.28,1.22,-11.85,1.07,v,dark);
    box(.14,2.17,1.06,-11.882,1.04,v,frameGreen);
    box(.087,.24,.1,-11.98,.96,v+.4,0xd8cbb5);
    const words=site.plaque(k===1 ? 'WOMEN':'MEN',224,86,'#375474','#ffffff');
    face([-11.97,1.48,v-.335],[-11.97,1.48,v+.335],[-11.97,1.74,v+.335],[-11.97,1.74,v-.335],frameGreen,ink,words);
  }
  box(.16,2.58,3.85,11.83,1.22,-1.25,frameGreen);
  for(let i=0;i<9;i++) box(.06,.24,3.52,11.92,.14+i*.269,-1.25,0x657768);
  r.pad(2.9,11.73,0xb7b0a2,-12.66,.1);
  for(const [x,z,w,d,a] of wellsDrive) site.frame(x,z,a).pad(w,d,0x96918b);
  site.flush('Warming Hut',750);
}

function centerWing(site,x,z,w,d,high,pitch) {
  const r=site.frame(x,z,-.027);
  r.box(w,high+1.5,d,0,(high-1.5)/2,0,0x9caa90,timber);
  for(const k of [-1,1]) {
    for(let i=-w/2+.14;i<w/2;i+=.34) r.box(.049,high,.096,i,high/2,k*d/2,0x8c9b82,timber);
    for(let i=-d/2+.14;i<d/2;i+=.34) r.box(.095,high,.049,k*w/2,high/2,i,0x8c9b82,timber);
  }
  r.box(w+.22,1.21,d+.2,0,-.35,0,0x786659,stone);
  hip(r,w+1,d+1,high+.18,pitch,0x63514a);
  r.solid(0,0,w+.16,d+.13,-1.4,high+pitch,{thin:false,underCanopy:false});
  return r;
}

export function seniorCenter(site) {
  const front=centerWing(site,1797.7,1612,8.47,8.64,3.6,1.55);
  const west=centerWing(site,1786.94,1618.02,14,12.77,3.34,2);
  const east=centerWing(site,1805.76,1617.28,8.17,13.49,3.14,1.76);
  const rear=centerWing(site,1797.75,1620.18,8.63,8.41,3.18,1.42);
  centerWing(site,1778,1619.56,4.1,3.76,2.69,.75);
  centerWing(site,1773.45,1623.21,5.08,3.45,2.71,.86);
  rear.solid(0,0,7,7,-.3,3.5,{replaces:[replacement(1798,1615),replacement(1772,1623)].filter(Boolean)});
  panes(west,-3.51,-6.43,1.63,4.04,1.48,3,dark);
  panes(west,2.74,-6.43,1.63,3.48,1.48,3,dark);
  panes(east,.41,-6.8,1.6,4.91,1.4,4,dark);
  panes(rear,0,4.22,1.52,5.64,1.37,4,dark);
  panes(front,0,-4.36,1.31,2.73,2.5,2,dark);
  const sign=site.plaque('ANN ARBOR SENIOR CENTER',768,102,'#335d52');
  front.box(5.25,.716,.11,0,2.766,-7.013,dark);
  front.face([2.59,2.44,-7.079],[-2.59,2.44,-7.079],[-2.59,3.093,-7.079],[2.59,3.093,-7.079],dark,ink,sign);
  for (const k of [-1,1]) {
    front.box(.048,.461,.121,k*.142,.951,-4.579,0xae9b64);
    front.box(1.325,.22,.11,k*.685,.178,-4.496,dark);
    front.box(1.29,.075,.126,k*.685,1.13,-4.492,dark);
  }
  front.pad(4.64,5.9,0xc6bfb1,0,-6.77);
  front.pad(15.8,2.23,0xc6bfb1,-7.2,-6.23);
  for(const u of [-2.1,2.1]) {
    front.box(.15,2.91,.16,u,1.27,-6.82,dark,timber);
    front.solid(u,-6.82,.16,.16,-.48,2.78);
  }
  front.box(5.15,.21,2.77,0,2.57,-5.67,dark);
  site.flush('Senior Center',750);

  // Solar parking canopy. No walls or invisible block across the bays.
  const solar=site.frame(1758.2,1598.5,-.037);
  for(let i=-1;i<=1;i++) {
    solar.box(.29,3.85,.26,0,1.52,6*i,dark);
    solar.solid(0,6*i,.32,.32,-.52,3.47);
    for(const k of [-1,1]) solar.rod([0,2,6*i],[k*3.74,3.37,6*i],.12,dark,paint,4);
    solar.box(8.98,.18,.21,0,3.32,6*i,0x8a8b88);
  }
  solar.solid(0,0,9.26,17.7,3.16,3.98,{replaces:replacement(1757,1595)});
  solar.box(9.26,.116,17.7,0,3.496,0,0x8d979d);
  for(let i=0;i<6;i++) for(let j=0;j<16;j++) solar.box(1.481,.057,1.056,(i-2.5)*1.526,3.573,(j-7.5)*1.1,0x233347,roofPaint);
  site.flush('solar canopy',500);
}
