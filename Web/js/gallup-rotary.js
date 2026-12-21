// Rotary's three environments from the city plan and equipment photos.
// https://www.a2gov.org/parks-and-recreation/parks-and-places/universal-access-playground/
// https://www.playlsi.com/en/commercial-playground-equipment/playgrounds/gallup-park-rotary-playground/
import { stone, paint, timber, ink } from './park-model.js';
import { tau, both, bend, oval, approach, flume, boulder, enamel, plum, fir, lime, moss, amber, ninebark } from './park-play-tools.js';

const cream=0xd8bd90, silver=0xbac3b9;
const polar=(r,t,h)=>[r*Math.cos(t),h,r*Math.sin(t)];

function mushroom(site,r) {
  // Cut a doorway through a fluted stalk and roll the edge of the cap
  // back underneath it. The gills radiate all the way out to the lip.
  const row=(radius,h,n=32)=>Array.from({length:n},(_,i)=>r.point(...polar(radius*(1+.025*Math.cos(5*tau*i/n)),-tau*i/n,h+.038*Math.cos(3*tau*i/n))));
  const b=site.b;
  b.skin([row(1.9,1.84),row(2,1.94),row(1.96,2.07),row(1.7,2.29),row(1.05,2.58),row(.47,2.67),row(.01,2.7)],0xa24d31,stone);
  b.skin([row(.94,1.74),row(1.52,1.78),row(1.9,1.84)],cream,stone);
  for(let i=0;i<34;i++) {
    const a=tau*i/34;
    r.rod(polar(.85,a,1.71),polar(1.89,a,1.854+.029*Math.cos(a*3)),.036,0xad8356,stone,5,.014);
    if(i%2===0) {
      const radius=i%4===0 ? 1.51 : .98;
      oval(site,r,polar(radius,a,i%4===0 ? 2.391 : 2.59),.125,.073,.115,0xf1d7a4,stone,7,4);
    }
  }
  for(let i=0;i<32;i++) {
    const a=tau*i/32;
    if (Math.abs(Math.cos(a))<.51) continue;
    const window=Math.abs(Math.sin(a))<.31;
    const p=polar(1.025,a,-.12),q=polar(.978,a,window ? .718 : 1.82);
    r.rod(p,q,.151,i%3 ? 0xb98b5a : 0xcd9b66,timber,7,.115);
    if(window) r.rod(polar(.97,a,1.34),polar(.99,a,1.8),.116,0xbf9161,timber);
  }
  for(const s of both){
    r.solid(s*.875,0,.43,1.71,-.11,1.78);
    r.box(.41,.137,1.28,s*.624,.357,0,ninebark,timber);
    r.box(.32,.375,.36,s*.62,.16,0,ninebark,timber);
  }
  r.walk(2.1,(x,z,h)=>{
    const d=Math.hypot(x,z);
    if(h>1.68 && d<1.96) return 2.7-.167*d*d;
    return Math.abs(z)<.64 && Math.abs(Math.abs(x)-.624)<.21 ? .426 : -Infinity;
  });
}

function woodlands(site) {
  mushroom(site,site.frame(4496.34,674.61,.29));
  const r=site.frame(4495,665.1,-.39);
  r.circle(0,0,5.44,0xd3ba8d,.034,0,.778);
  // A low split edge with a roll-in opening and two raised sand tables.
  for(let i=0;i<36;i++) {
    if(i===7 || (i>=8 && i<12) || i===24 || i===25) continue;
    const p=j=>{
      const a=tau*j/36,u=5.49*Math.cos(a),v=4.32*Math.sin(a);
      return [u,r.level(u,v)+.085,v];
    };
    r.rod(p(i),p(i+1),.145,ninebark,timber,8);
  }
  for(const s of both){
    const u=s*3.64,z=1.63,y=r.level(u,z);
    r.rod([u,y-.1,z],[u,y+.595,z],.102,fir);
    r.rod([u,y+.54,z],[u,y+.72,z],.45,0x758b7a,enamel,18,.627);
    r.rod([u,y+.714,z],[u,y+.735,z],.573,cream,stone,20);
    r.walk(4.5,(x,v)=>(x-u)**2+(v-z)**2<.61**2 ? y+.735 : -Infinity);
    r.solid(u,z,.26,.26,y,y+.62);
  }
  for(let i=0;i<6;i++) boulder(site,r,-2.8+i*1.1,-2.87-.34*Math.sin(i*.64),.64,.37+.27*Math.sin(.4*i),i);
  const t=site.frame(4491.94,669.56,-.37);
  const sign=site.plaque('ROTARY CENTENNIAL PLAYGROUND',832,132,'#4d5c33');
  for(const s of both) t.rod([1.22*s,-.12,0],[1.22*s,1.47,0],.058,ninebark,timber);
  t.box(2.54,.47,.08,0,1.15,0,ninebark,timber);
  t.face([-1.25,.939,.044],[1.25,.939,.044],[1.25,1.361,.044],[-1.25,1.361,.044],cream,ink,sign);
  t.solid(0,0,2.46,.115,.885,1.437);
}

// A low climbing turtle. Fit the shell plates onto a domed surface so the
// footholds and the visible pattern follow the same curve.
export function turtle(site,r) {
  const clay=0xac906c;
  for(const s of both) for(const t of both) {
    const x=.58*s,z=.72*t;
    oval(site,r,[x,.14,z],.319,.18,.49,clay,stone);
    for(let j=-1;j<=1;j++) oval(site,r,[x+.119*j,.095,z+t*.391],.064,.067,.143,0x70604a,stone,6,4);
  }
  oval(site,r,[.997,.344,0],.468,.265,.315,0xbba17c,stone);
  for(const s of both) {
    oval(site,r,[1.214,.406,.247*s],.044,.049,.039,0x372f25);
    oval(site,r,[1.427,.38,.068*s],.025,.024,.02,ninebark);
  }
  bend(r,[[1.36,.277,-.19],[1.452,.259,-.068],[1.452,.259,.068],[1.36,.277,.19]],.013,0x5c483b);
  r.rod([-1,.219,0],[-1.381,.106,.113],.106,clay,stone,7,.021);
  oval(site,r,[0,.306,0],1.085,.485,.925,0x604d36,stone,24,9);
  const P=(d,t)=>[1.083*d*Math.cos(t),.342+.486*Math.sqrt(Math.max(0,1-d*d)),.924*d*Math.sin(t)];
  for(let i=0;i<12;i++) {
    const a=i*tau/12,b=(i+1)*tau/12;
    const c=i%3 ? 0xba9c73 : 0xae8b62;
    r.triangle([0,.832,0],P(.268,b),P(.268,a),0xc3a87a,stone);
    for(const [inner,outer] of [[.268,.432],[.461,.626],[.626,.779],[.806,.913],[.913,.988]]) {
      const l=a+.019,h=b-.019;
      r.face(P(inner,l),P(inner,h),P(outer,h),P(outer,l),outer<.46 ? 0xc3a87a : c,stone);
    }
  }
  r.walk(1.48,(x,z)=>{
    const d=x*x/1.16+z*z/.851;
    if (d<1) return .33+.5*Math.sqrt(1-d);
    return (x-1)**2+(z*1.45)**2<.204 ? .57 : -Infinity;
  });
}

function reeds(r,u,v,h,k) {
  const y=r.level(u,v);
  const p=[u,h,v];
  r.rod([u,y-.06,v],p,.07,k%2 ? lime : moss,enamel,9,.055);
  for(const s of both) {
    const t=[u+s*.275,h-.338,v+.118*s];
    r.rod([u,h-.952,v],t,.039,lime,paint,6,.075);
    r.rod(t,[u+s*.339,h-.12,v+.165*s],.075,lime,paint,6,.009);
  }
  if(k%3) {
    r.rod(p,[u+.071,h+.442,v],.093,0x885737,paint,9,.074);
    r.rod([u+.071,h+.442,v],[u+.091,h+.55,v],.022,ninebark);
  } else {
    const pts=Array.from({length:14},(_,j)=>{
      const a=j*.405,d=.34-j*.015;
      return [u+.34-d*Math.cos(a),h+d*Math.sin(a),v];
    });
    bend(r,pts,.052,lime);
  }
  r.solid(u,v,.11,.11,y,h-.29);
}

function river(site) {
  const r=site.frame(4518.9,654.1,-.143);
  const h=1.08;
  r.box(2.68,.163,2.486,0,h-.08,0,0x59594e);
  r.walk(1.9,(x,z,feet)=>feet>=h-.46 && Math.abs(x)<1.34 && Math.abs(z)<1.24 ? h : -Infinity);
  for(const s of both) {
    for(const t of both) reeds(r,s*1.253,t*1.173,2.98+.23*s+.21*t,s+t+4);
    const v=s*1.19;
    r.rod([-1.29,h+.81,v],[1.3,h+.81,v],.042,lime);
    for(let i=-6;i<=6;i++) r.rod([.177*i,h,v],[.177*i,h+.81,v],.021,fir);
  }
  approach(r,1.34,0,5.72,1.53,h,fir,.39);
  flume(r,t=>[-1.35-t*2.95,1.48*t*t],.805,amber,h);
  for(let i=0;i<6;i++) {
    const u=-6.29+i*1.033,v=3.07+.235*Math.sin(i*1.56),y=r.level(u,v);
    r.rod([u,y-.16,v],[u,y+.21+i*.038,v],.124,fir);
    r.rod([u,y+.198+i*.038,v],[u,y+.29+i*.038,v],.436,i%2 ? moss : lime,paint,12,.46);
    r.walk(7,(x,z)=>(x-u)**2+(z-v)**2<.46**2 ? y+.29+i*.038 : -Infinity);
  }
  for(let j=0;j<4;j++) reeds(r,1.73+1.19*j,2.25+.37*Math.sin(j*1.65),2.13+.35*Math.cos(j*7),j);
  for(let j=0;j<3;j++) r.rod([1.73+1.19*j,1.794,2.25+.37*Math.sin(j*1.65)],[2.92+1.19*j,1.794,2.25+.37*Math.sin((j+1)*1.65)],.033,amber);
  turtle(site,site.frame(4519.48,658.39,1.93));
  for(let i=0;i<5;i++) boulder(site,r,3+i*1.04,4.02-.12*i*i,.533,.306+.135*Math.sin(i*.96),i+2);
}

function nest(site) {
  const r=site.frame(4535.02,655.02,-.05), h=2.34;
  r.rod([0,h-.18,0],[0,h,0],1.657,0x544335,timber,32);
  r.walk(1.66,(x,z,y)=>x*x+z*z<1.66**2 && y>=h-.5 ? h : -Infinity);
  for(let i=0;i<8;i++) {
    const a=(i+.5)*tau/8,[u,,v]=polar(1.49,a,0);
    r.rod([u,-.29,v],[u,h+1.278,v],.094,plum,enamel,9);
    r.solid(u,v,.151,.151,-.137,h+1.22);
    r.rod([u,h+1.274,v],[u,h+1.347,v],.101,amber);
  }
  // The two openings break the courses of woven branches at the
  // stair and the spiral slide. No branch crosses either opening.
  for(const side of both) {
    const p=(i,y,offset=0)=>{
      const a=(side>0 ? 0 : Math.PI)+.331+(Math.PI-.662)*i/20;
      return polar(1.629+.2*y+offset,a,h+y);
    };
    for(let i=0;i<20;i++){
      r.face(p(i,0),p(i+1,0),p(i+1,1.06),p(i,1.06),0x674a38,timber);
      for(let j=0;j<7;j++) {
        const t=k=>p(k,.08+j*.16+.069*Math.cos(.86*k+j*7.3),.048+.016*Math.cos(2.51*k));
        r.rod(t(i),t(i+1),.045+.008*Math.sin(j+i),j%2?0x8e6548:0x70513b,timber,6);
      }
      if(i%2===0) {
        const branch=j=>p(i+.68+.61*Math.cos(2.21*j+i),.044+j*.225,.084);
        for(let j=0;j<5;j++) r.rod(branch(j),branch(j+1),.034,0xb58b62,timber);
      }
    }
  }
  approach(r,1.45,0,3.96,1.16,h,plum,.104,13);
  // Start heading west, curve to the south, then curl back east.
  flume(r,t=>[-1.52-2.36*Math.sin(3.5*t),1.99*(1-Math.cos(3.5*t))],.884,amber,h,40);
  for(const s of both){
    const u=-1.63;
    r.rod([u,h,s*.48],[u,h+1.16,s*.48],.057,amber);
    r.rod([u,h+1.16,s*.48],[u,h+1.16,0],.057,amber);
    r.rod([-3.79,-.143,1.69+s*.131],[-3.79,1.33,1.69+s*.131],.061,plum);
  }
  for(let i=0;i<4;i++) boulder(site,r,.06+1.12*i,2.852+.368*Math.sin(i),.548,.314+i*.167,i);
}

// Five scooped sails on high/low points, tensioned over the two rides.
function sails(site) {
  const r=site.frame(4544,648.81,-.14);
  const p=[[0,4.34,.22],[-7.24,3.18,-1.99],[-3.65,4.27,-5.02],[1.264,3.33,-5.21],[6.42,4.83,-3.17],[6.72,3.53,3.65],[1.7,4.516,5.248],[-4.07,3.364,3.78]];
  p.forEach(([x,h,z],i)=>{
    r.rod([x,r.level(x,z)-.13,z],[x,h+.111,z],.077,i?0x695444:plum);
    r.solid(x,z,.139,.139,-.165,h);
  });
  for(let i=1;i<=7;i++) {
    if(i===2 || i===6) continue;
    const tri=[p[0],p[i],p[i===7?1:i+1]];
    const n=8;
    const at=(u,v)=>{
      const a=u/n,b=v/n,c=1-a-b;
      return tri[0].map((x,k)=>x*(.93*c+.035)+tri[1][k]*(a*.93+.0325)+tri[2][k]*(b*.93+.0025)-(k===1 ? .62*(a*b+a*c+b*c):0));
    };
    const tint=i%2 ? 0xe5d5ad : 0xc6aa77;
    for(let j=0;j<n;j++) for(let k=0;k<n-j;k++) {
      r.triangle(at(j,k),at(j+1,k),at(j,k+1),tint);
      if(j+k<n-1) r.triangle(at(j+1,k),at(j+1,k+1),at(j,k+1),tint);
    }
    for(const [a,b,c] of [[0,0,0],[n,0,1],[0,n,2]]) r.rod(tri[c],at(a,b),.017,silver);
  }
}

function lookout(site) {
  const r=site.frame(4554.15,641.36,-.14);
  bend(r,[[0,-.18,0],[0,2.22,0],[0,2.44,-.19],[0,2.44,-.52]],.118,fir,paint,10);
  for(const h of [.92,1.36]) {
    r.rod([0,h,0],[0,h,.27],.096,plum);
    r.rod([0,h,.27],[0,h,.316],.101,0x303840);
  }
  r.rod([0,2.44,-.52],[0,2.44,-.592],.142,silver);
  r.solid(0,0,.242,.242,0,2.22);
  const t=site.frame(4555.28,650.6,.18);
  for(const s of both) t.rod([s*.93,-.13,0],[s*.93,1.62,0],.065,plum);
  t.box(1.84,.838,.125,0,.957,0,fir);
  for(let i=0;i<11;i++) {
    const x=(i-5)*.138;
    t.rod([x,.578,.127],[x,1.156+.159*Math.sin(i*.37),.127],.041,[amber,0xd17a45,0x62aebb,lime][i%4],enamel,9);
  }
  t.solid(0,0,1.84,.14,.51,1.394);
}

export function rotaryPlayground(site) {
  woodlands(site);
  river(site);
  nest(site);
  sails(site);
  lookout(site);
}
