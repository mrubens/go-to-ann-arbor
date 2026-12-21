// Two generations of the same red and charcoal play equipment. The
// curved chute and transfer stair each provide their own walkable top.
import { ink, paint } from './park-model.js';

const coral=0xce514b, red=0xb53937, coal=0x303033, steel=0xbeb9a9;
function playSet(f,older) {
  const {box,rod,solid,walk,level,face}=f;
  const h=older ? 1.39 : .82, len=older ? 3.68 : 2.28;
  const post=(u,v,top)=>{
    rod([u,level(u,v)-.14,v],[u,top,v],.063,coal,paint,9);
    rod([u,top,v],[u,top+.062,v],.066,0x777573,paint,9,.042);
    solid(u,v,.12,.12,-.14,top);
  };
  const edge=(u,v,d)=>{
    box(.082,.108,d,u,h+.137,v,red);
    box(.082,.106,d,u,h+.905,v,coral);
    for(let i=0;i<8;i++) {
      const a=v+d*(i-3.5)/8;
      box(.066,.74,.089,u,h+.519,a,coral);
    }
    solid(u,v,.1,d,h,h+.93);
  };
  for(const k of [-1,1]) {
    for(const j of [-1,1]) post(1.17*k,.77*j,h+1.15);
    edge(1.17*k,0,1.41);
  }
  box(2.37,.133,1.63,0,h-.066,0,coal);
  box(1.19,.81,.083,.558,h+.48,-.755,coral);
  solid(.558,-.755,1.19,.1,h,h+.91);
  for(const v of [-.743,.743]) {
    const u=v<0?.57:-.58;
    for(let i=-1;i<=1;i++) {
      rod([u+i*.218,h+.51,v-.097],[u+i*.218,h+.51,v+.097],.093,[0xf2c050,0x86b6b0,0x45859f][i+1],paint,9);
    }
  }
  // Low rounded panel guarding the side opposite the slide.
  box(1.07,.79,.094,-.564,h+.469,.762,coral);
  solid(-.564,.762,1.07,.11,h,h+.87);
  for(const k of [-1,1]) {
    for(const v of [-.76,.76]) {
      const u=Math.sign(v)*.584+k*.49;
      rod([u,h+.01,v],[u,h+.712,v],.031,steel);
      rod([u,h+.712,v],[u,h+.73,v*1.23],.032,steel);
    }
  }
  // Soft runout at grade, flat at the deck. The lips are outside the
  // support strip so the player's feet stay on the molded bed.
  const end=level(.58,.79+len)+.144;
  const bed=t=>h+(end-h)*(.5-.5*Math.cos(t*Math.PI));
  const V=t=>.78+t*len;
  const rail=(k,t)=>[.58+k*.478,bed(t)+.108,V(t)];
  for(let i=0;i<18;i++) {
    const a=i/18,b=(i+1)/18;
    face([.103,bed(b),V(b)],[1.057,bed(b),V(b)],[1.057,bed(a),V(a)],[.103,bed(a),V(a)],coral);
    for(const k of [-1,1]) {
      const A=rail(k,a),B=rail(k,b);
      rod(A,B,.048,red);
      face(A,B,[B[0],B[1]-.182,B[2]],[A[0],A[1]-.182,A[2]],red);
    }
  }
  rod([.58,end-.32,V(.94)],[.58,end,V(.94)],.063,coal);
  const n=older?8:5,run=n*.283,base=level(-.57,-.78-run);
  for(let i=0;i<n;i++) {
    const v=-.78-.283*(i+.5);
    const y=h+(base-h)*i/n;
    box(.96,.112,.299,-.57,y-.056,v,coal);
  }
  for(const u of [-1.054,-.087]) {
    rod([u,h-.14,-.77],[u,base-.03,-.78-run],.083,coal);
    rod([u,h+.69,-.77],[u,base+.72,-.78-run],.037,steel);
    rod([u,base+.72,-.78-run],[u,base-.05,-.78-run],.036,steel);
  }
  walk(5,(u,v)=>{
    if(Math.abs(u)<1.19 && Math.abs(v)<=.8) return h;
    if(Math.abs(u-.58)<.48 && v>.78 && v<=.78+len) return bed((v-.78)/len);
    if(Math.abs(u+.57)<.5 && v<-.78 && v>=-.78-run) return h+(base-h)*(-.78-v)/run;
    return -Infinity;
  });
  if(!older) return;
  // A traverse with metal overhead rungs and the droop of chain steps.
  for(const v of [-.446,.446]) {
    post(-4.82,v,2.24);
    rod([-4.82,2.18,v],[-1.17,2.18,v],.041,coal);
    for(let i=0;i<10;i++) {
      const p=t=>[-4.82+t*3.65,1.12-.48*Math.sin(Math.PI*t),v];
      rod(p(i/10),p((i+1)/10),.02,steel);
      if(i%2===1) rod(p(i/10),[p(i/10)[0],2.18,v],.012,steel);
    }
  }
  for(let i=0;i<=10;i++) {
    const x=-4.82+i*.365;
    rod([x,2.18,-.446],[x,2.18,.446],.025,steel);
    if(i%2===1) box(.178,.044,.905,x,1.12-.48*Math.sin(Math.PI*i/10),0,red);
  }
}

function funnelBall(site) {
  const f=site.frame(1587.2,1437.83);
  f.circle(0,0,8.57,0xb0a797,.014);
  f.circle(0,0,7.19,0xcabb9d,.029);
  f.rod([0,-.16,0],[0,2.28,0],.086,0x808486);
  f.solid(0,0,.18,.18,-.15,2.42);
  const p=(i,h,r)=>[Math.cos(i*Math.PI/12)*r,h,Math.sin(i*Math.PI/12)*r];
  for(let i=0;i<24;i++) {
    const a=p(i,2.12,.43), b=p(i+1,2.12,.43);
    const c=p(i+1,2.81,.668), d=p(i,2.81,.668);
    f.face(a,b,c,d,0xe1ddd0);
    f.face(a,b,p(i+1,2.61,.09),p(i,2.61,.09),0xb3b5ac);
    f.rod(c,d,.041,0xd5d4c9);
    if(i%6===2 || i%6===3) f.face(a,b,p(i+1,2.06,.53),p(i,2.06,.53),0x514841);
  }
  for(let i=0;i<4;i++) {
    const label=site.plaque(String(i+1),80,82,'#edebdf','#375776');
    const a=i*6+2,b=a+2;
    f.face(p(a,2.36,.541),p(b,2.36,.541),p(b,2.64,.642),p(a,2.64,.642),0xffffff,ink,label);
  }
}

export function burnsPlayground(site) {
  funnelBall(site);
  playSet(site.frame(1598.62,1451.32,.54),true);
  playSet(site.frame(1605.7,1440.41,.54),false);
  const sand=site.frame(1616.58,1441.17,.47);
  sand.pad(8.65,6.27,0xe5c48b,0,0,.061);
  for(const k of [-1,1]) {
    for(let j=-2;j<=2;j++) {
      sand.box(1.74,.155,.169,j*1.73,sand.level(j*1.73,k*3.14)+.063,k*3.14,0x80674d);
      sand.box(.16,.155,1.27,4.32*k,sand.level(4.32*k,j*1.26)+.063,j*1.26,0x80674d);
    }
  }
  for(const [x,z,c] of [[1,1,0xf1ad28],[2.2,1.18,0x248787],[-1.28,-.26,coral]]) {
    const y=sand.level(x,z)+.063;
    sand.rod([x,y,z],[x,y+.214,z],.104,c,paint,10,.141);
    sand.rod([x,y+.215,z],[x,y+.22,z],.12,0x5d4c38,paint,10);
    for(const k of [-1,1]) sand.rod([x+k*.133,y+.15,z],[x,y+.351,z],.009,steel);
  }
  const lamp=site.frame(1606.35,1446.61);
  lamp.rod([0,-.21,0],[0,4.8,0],.069,coal,paint,9);
  lamp.box(.48,.128,.48,0,4.81,0,coal);
  lamp.box(.406,.068,.406,0,4.72,0,0xd7d8ce);
  lamp.solid(0,0,.16,.16,-.24,4.88);
}
