import * as THREE from 'three/webgpu';
import { ink, timber } from './park-model.js';
import { both, tau, approach, flume, bend } from './park-play-tools.js';
import { meshFence } from './park-fence.js';
import { buhrCourts, gaga } from './buhr-site.js';

const gold=0xf4c533, green=0x345e4c, brown=0x735438;

function playTower(site) {
  // The two yellow chutes on the parking-lot side share one deck,
  // reached from the west. The longer chute curls past its neighbour.
  const r=site.frame(3021.17,3710.29), h=1.53;
  const {solid,box,rod,level}=r;
  const post=(x,z,y)=>{
    rod([x,level(x,z)-.14,z],[x,y,z],.071,green,undefined,10);
    rod([x,y,z],[x,y+.056,z],.072,0xa8b485,undefined,9,.036);
    solid(x,z,.13,.13,-.21,y);
  };
  for(const s of both) {
    for (const v of [-1.38,0,1.38]) post(.83*s,v,h+.97);
    for (const b of [.11,.9]) box(1.69,.067,.069,0,h+b,s*1.375,green);
    for(let i=-4;i<=4;i++) rod([.172*i,h+.11,s*1.38],[.172*i,h+.896,s*1.38],.019,gold);
    // Arched hand grip over the exit.
    const v=.69*s;
    bend(r,Array.from({length:11},(_,i)=>[.83,h+.76+.31*Math.sin(Math.PI*i/10),v-.68*Math.cos(Math.PI*i/10)]),.038,green);
  }
  box(1.67,.148,2.8,0,h-.074,0,0x48403a);
  solid(0,0,1.65,2.78,h-.15,h-.012);
  r.walk(1.72,(x,z,y)=>Math.abs(x)<=.86 && Math.abs(z)<1.425 && y>=h-.47?h:-Infinity);
  for(const s of both) solid(0,s*1.38,1.68,.07,h+.01,h+.91);
  approach(r,-.83,-.69,-3.22,1.29,h,green,0,9);
  flume(r,t=>[.83+3.075*t,-.69-1.16*t*t],.894,gold,h);
  flume(r,t=>[.83+2.79*Math.sin(1.72*t),.69+2.16*(1-Math.cos(1.72*t))],.875,gold,h);
  // The low climbing ladder and the overhead traverse.
  for(const s of both) {
    rod([-.81,.05,.69+s*.51],[-.81,h,.69+s*.51],.039,green);
    const x=-2.66+s*.46;
    for(const v of [1.5,5.02]) post(x,v,2.13);
    rod([x,2.11,1.5],[x,2.11,5.02],.043,green);
  }
  for(let j=1;j<=5;j++) rod([-.85,h*j/6,.18],[-.85,h*j/6,1.2],.03,gold);
  for(let j=0;j<=10;j++) rod([-3.12,2.11,1.5+j*.352],[-2.2,2.11,1.5+j*.352],.024,gold);
  for(const v of [1.5,5.02]) {
    for(let j=1;j<4;j++) rod([-3.12,.255*j,v],[-2.2,.255*j,v],.031,gold);
    solid(-2.66,v,.89,.071,.09,.79);
  }
  r.pad(1.34,5.9,0x997350,-2.66,3.45);
  site.flush('yellow slides',270);
}

function hardCourts(group,site) {
  const [x,z,w,d,a]=buhrCourts, r=site.frame(x,z,a);
  r.pad(w,d,0x905f50,0,0,.026);
  const fence=meshFence(group,site,'Buhr Park tennis fence',0x3f5349);
  const pt=(u,v)=>{ const [x,,z]=r.point(u,0,v); return [x,z]; };
  const u=w/2,v=d/2;
  for(const s of both) {
    fence.run(pt(-u,s*v),pt(u,s*v),3.06);
    fence.run(pt(s*u,-v),pt(s*u,-1.39),3.06);
    fence.run(pt(s*u,1.39),pt(s*u,v),3.06);
  }
  fence.finish();
  // Used tennis balls go in the green tube at the west gate.
  const t=-u+.235, y=r.level(t,1.65);
  r.rod([t,y+.09,1.65],[t,y+1.31,1.65],.122,0x297055,undefined,14);
  r.rod([t,y+1.31,1.65],[t,y+1.32,1.65],.093,0x142328,undefined,14);
  r.box(.093,.48,.41,t+.115,y+.88,1.65,green);
  const uv=site.plaque('RECYCLE',216,72,'#207055');
  r.face([t+.166,y+.81,1.855],[t+.166,y+.81,1.445],[t+.166,y+.98,1.445],[t+.166,y+.98,1.855],green,ink,uv);
  r.solid(t,1.65,.3,.32,y,y+1.3);
  site.flush('tennis courts');
}

// The eight wall normals also define the playing area for a loose
// playground ball. Contact with feet or paws is all it takes to play.
function gagaPit(group,site) {
  const [x,z,radius]=gaga, r=site.frame(x,z), wall=radius*Math.cos(Math.PI/8);
  const half=radius*Math.sin(Math.PI/8), sides=[];
  r.circle(0,0,radius,0xba9167);
  r.walk(radius,(u,v)=>u*u+v*v<radius*radius ? r.level(u,v)+.016 : -Infinity);
  for(let i=0;i<8;i++) {
    const a=i*tau/8,c=Math.cos(a),s=Math.sin(a);
    sides.push([c,s]);
    const f=site.frame(x+c*wall,z+s*wall,a);
    // Low step on the path side.
    const n=i===0 ? 1 : 4;
    for(let j=0;j<n;j++) f.box(.084,.173,half*2-.02,0,.098+j*.18,0,j%2?brown:0x805c40,timber);
    f.box(.119,.066,half*2,0,n*.18+.039,0,0x574732);
    f.box(.159,.87,.149,0,.355,half,green);
    f.solid(0,half,.164,.15,-.17,.79);
    if(i) f.solid(0,0,.084,2*half,-.2,n*.18+.065);
    else f.walk(1.2,(u,v)=>Math.abs(u)<.135&&Math.abs(v)<half?.25:-Infinity);
    for(const h of [.14,.61]) f.rod([.078,h,half],[.089,h,half],.026,0xb1b0a1);
  }
  site.flush('Gaga pit',205);

  const size=.111,limit=wall-size-.046;
  const ball=new THREE.Mesh(new THREE.SphereGeometry(size,18,12),
    new THREE.MeshStandardNodeMaterial({color:0xe3522d,roughness:.81}));
  ball.name='Buhr Park Gaga ball';
  ball.userData.terrain='set';
  ball.userData.cullDistance=85;
  ball.castShadow=ball.receiveShadow=true;
  const stripe=new THREE.Mesh(new THREE.TorusGeometry(size-.002,.004,5,30),
    new THREE.MeshStandardNodeMaterial({color:0xffb141,roughness:.9}));
  ball.add(stripe);
  group.add(ball);
  let u=-.36,v=.19,dx=0,dz=0;
  const project=()=>ball.position.set(...r.base(u,v,size+.017));
  project();
  let prevX,prevZ;
  function update(dt,p,mode) {
    if (Math.abs(p.x-x)>18 || Math.abs(p.z-z)>18) {
      prevX=undefined;
      return;
    }
    if (dt<=0) return;
    const px=p.x-x,pz=p.z-z;
    const speed=prevX===undefined ? 0 : Math.hypot(px-prevX,pz-prevZ)/dt;
    prevX=px; prevZ=pz;
    const foot=(mode==='dog'?.26:.305)+size;
    if ((mode==='dog'||mode==='person') && p.y<ball.position.y+.24 &&
        sides.every(([c,s])=>c*px+s*pz<wall)) {
      const l=Math.hypot(u-px,v-pz);
      if(l<foot && speed>.15) {
        const k=Math.min(8.8,2.1+speed*1.14);
        dx=l>.001 ? (u-px)*k/l : k;
        dz=l>.001 ? (v-pz)*k/l : 0;
      }
    }
    if (!dx && !dz) return;
    const step=Math.min(dt,.067);
    u+=dx*step; v+=dz*step;
    ball.rotation.x+=dz*step/size;
    ball.rotation.z-=dx*step/size;
    for(const [c,s] of sides) {
      const d=u*c+v*s-limit;
      if(d<=0) continue;
      u-=d*c; v-=d*s;
      const kick=1.79*Math.max(0,dx*c+dz*s);
      dx-=kick*c; dz-=kick*s;
    }
    const fade=Math.max(0,1-step*(.54+.82/Math.max(.001,Math.hypot(dx,dz))));
    dx*=fade; dz*=fade;
    project();
  }
  return update;
}

export function buhrPlayground(group,site) {
  playTower(site);
  hardCourts(group,site);
  return gagaPit(group,site);
}
