// The covered sheet and public side of the rink. +u looks toward the
// parking lot, +v toward the bathhouse. A single season-dependent sheet
// keeps the ice markings out of the shadow and snow batches.
// https://www.a2gov.org/parks-and-recreation/parks-and-places/buhr-ice-arena-and-pool/
import * as THREE from 'three/webgpu';
import { color, mix, smoothstep, texture } from 'three/tsl';
import { arena, arenaPoint } from './buhr-site.js';
import { ink, stone, timber } from './park-model.js';
import { cityUniforms } from './tsl-materials.js';
import { seasonDate } from './seasons.js';
import { MOBILE } from './device-tier.js';
import { metalwork } from './metalwork.js';

const red=0xb5342a, white=0xe6e5db, blue=0x1a549d, steel=0xacaea6, shadow=0x464749;
const metal={rough:.53,metal:.33}, rim={rough:.55,metal:.07};
const cx=30.48, cz=12.95, radius=8.5, mid=-2.65;
const dark=smoothstep(.42,1.42,cityUniforms.uInteriorGlow);
const iceSeason = date => {
  const month = Number(date.slice(5,7));
  return month>=11 || month<=2;
};

function drawSheet(canvas,winter) {
  const ctx=canvas.getContext('2d');
  ctx.save();
  ctx.scale(canvas.width/(cx*2),canvas.height/(cz*2));
  ctx.translate(cx,cz);
  ctx.fillStyle='#989995';
  ctx.fillRect(-cx,-cz,2*cx,2*cz);
  ctx.beginPath();
  ctx.roundRect(-cx,-cz,2*cx,2*cz,radius);
  ctx.clip();
  ctx.fillStyle=winter?'#e1eaed':'#b8bab6';
  ctx.fillRect(-cx,-cz,2*cx,2*cz);
  const line=(x,z,w,d,col)=>{
    ctx.fillStyle=col;
    ctx.fillRect(x-w/2,z-d/2,w,d);
  };
  const ring=(x,z,r,w,col)=>{
    ctx.beginPath();
    ctx.arc(x,z,r,0,Math.PI*2);
    ctx.strokeStyle=col;
    ctx.lineWidth=w;
    ctx.stroke();
  };
  if (winter) {
    const coral='#c55958', navy='#32699f';
    line(0,0,.29,26,coral);
    for(let i=-12;i<=12;i++) line(0,i,.16,.39,'#f2ebeb');
    ring(0,0,4.57,.1,navy);
    ring(0,0,.2,.2,navy);
    for(const s of [-1,1]) {
      line(7.62*s,0,.3,26,navy);
      ctx.beginPath();
      ctx.arc(s*27.14,0,1.83,Math.PI*s*.5,Math.PI*s*.5+Math.PI);
      ctx.fillStyle='#a5cedf';
      ctx.fill();
      ctx.strokeStyle=coral;
      ctx.lineWidth=.1;
      ctx.stroke();
      line(27.14*s,0,.11,26,coral);
      for(const side of [-1,1]) {
        const x=s*20.42,z=side*6.7;
        ring(x,z,4.57,.105,coral);
        for(const p of [x,s*6.09]) ring(p,z,.23,.2,coral);
        for(const k of [-1,1]) {
          line(x+.49*k,z,.095,2,coral);
          for(const l of [-1,1]) {
            line(x+.82*k,z+.35*l,.74,.087,coral);
            line(x+.85*k,z+4.66*l,.085,.41,coral);
          }
        }
      }
    }
  } else {
    for(let i=-5;i<=5;i++) line(i*5,0,.035,26,'#898c88');
    for(const v of [-6,0,6]) line(0,v,61,.035,'#898c88');
  }
  // Short, crisscrossing blade cuts, in metres. Keep their positions
  // stable across reloads and camera movement.
  let seed=125;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<(winter?3400:800);i++) {
    const x=random()*61-30.5,z=random()*26-13,t=random()*Math.PI*2;
    ctx.lineWidth=.025+.055*random();
    ctx.strokeStyle=i%3?'rgba(255,255,255,.26)':'rgba(54,68,81,.10)';
    ctx.beginPath();
    ctx.arc(x,z,1.6+random()*4,t,t+.2+random()*.57);
    ctx.stroke();
  }
  ctx.restore();
}

function sheet(group,r) {
  const canvas=document.createElement('canvas');
  canvas.width=MOBILE?1024:2048;
  canvas.height=canvas.width/2;
  const map=new THREE.CanvasTexture(canvas);
  map.name='Buhr skating surface';
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  const m=new THREE.MeshStandardNodeMaterial({map});
  m.userData.snow=0;
  m.emissiveNode=texture(map).rgb.mul(mix(color(0x59585a),color(0xb7b5ad),dark));
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2*cx,2*cz).rotateX(-Math.PI/2),m);
  mesh.position.set(...r.point(0,.042,mid));
  mesh.rotation.y=-r.a;
  mesh.name='Buhr Park rink floor';
  r.walk(36,(x,z)=>Math.abs(x)<cx && Math.abs(z-mid)<cz ? .042 : -Infinity);
  mesh.userData.terrain='set';
  mesh.userData.cullDistance=300;
  mesh.receiveShadow=true;
  group.add(mesh);
  let ice;
  function setSeason(date=seasonDate()) {
    const winter=iceSeason(date);
    if (winter===ice) return;
    ice=winter;
    drawSheet(canvas,ice);
    map.needsUpdate=true;
    m.roughness=ice ? .61 : .96;
  }
  setSeason();
  return {setSeason,get ice(){return ice;}};
}

function detail(group,geometry,material,name) {
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='Buhr Park '+name;
  mesh.userData.terrain='set';
  mesh.userData.cullDistance=265;
  mesh.material.userData.snow=0;
  group.add(mesh);
}

// Four banks of photovoltaic modules. Reuse this panel on the changing rooms.
export function solarTile(site) {
  return site.art.tile(256,384,(g,w,h)=>{
    g.fillStyle='#c3c7c8';g.fillRect(0,0,w,h);
    for(let i=0;i<6;i++) for(let j=0;j<10;j++) {
      g.fillStyle=(i+j*3)%5?'#243445':'#26384a';
      g.fillRect(4+i*(w-6)/6,4+j*(h-6)/10,(w-6)/6-2,(h-6)/10-2);
    }
  });
}

function canopy(group,site,r,original,pv) {
  const {solid,box,rod,face,triangle}=r;
  const height=v=>9.52-.146*Math.abs(v);
  const lamps=metalwork();
  r.pad(67.3,37.3,0xa19e95);
  // The roof keeps helicopters and rooftop landings above the
  // interior. Only the uprights and walls reach the pavement.
  for(let k=-2;k<=2;k++) {
    const z=k*7.5;
    solid(0,z,67.4,7.5,height(Math.abs(z)+3.75)-.48,height(Math.max(0,Math.abs(z)-3.75)),
      k===0?{replaces:original}:undefined);
  }
  for(const s of [-1,1]) {
    const e=18.84*s, h=height(e);
    const p=(x,v,b=0)=>[x,height(v)+b,v];
    face(p(-33.86,e),p(33.86,e),p(33.86,0),p(-33.86,0),0xf1f0e8,metal);
    face(p(-33.86,0,-.17),p(33.86,0,-.17),p(33.86,e,-.17),p(-33.86,e,-.17),0xd3d2c6);
    box(67.77,.9,.21,0,h-.41,e,0xbab9ab,metal);
    for(let i=1;i<=12;i++) {
      const v=i*1.47*s;
      box(67.2,.155,.088,0,height(v)-.23,v,0xbebdad);
    }
    for(let i=0;i<=10;i++) {
      const u=6.665*(i-5), v=18.18*s;
      const col=s<0?0xc6c4af:[red,0xd39838,0x518f9e,blue][i%4];
      box(.31,6.6,.42,u,3.13,v,col);
      box(.47,.31,.57,u,.15,v,shadow);
      solid(u,v,.4,.5,-.35,6.7);
      // Tapered steel portals and the vertical flange visible at each foot.
      box(.43,6.4,.072,u,3.24,v-.21*s,col);
      const beam=site.frame(...arenaPoint(u,0),r.a,r.y);
      beam.face([0,9.25,0],[0,h-.17,v],[0,h-1.07,v],[0,8.86,0],0xbebcae,metal);
      rod([u,8.86,0],[u,h-1.07,v],.138,0xd6d4c9,metal,4);
      if (i<10) {
        const x=u+3.33,z=s*7.85;
        rod([x,height(z)-.26,z],[x,7.24,z],.019,shadow);
        box(1.08,.13,.5,x,7.21,z,steel);
        const at=(a,b)=>r.point(x+a,7.136,z+b);
        lamps.face(at(-.49,-.21),at(.49,-.21),at(.49,.21),at(-.49,.21),white);
      }
    }
    const u=s*33.59;
    triangle([u,9.5,0],[u,h,-18.8],[u,h,18.8],0xe1dfcb);
    box(.24,1.62,37.6,u,h-.77,0,0xe1dfcb);
    for(let j=-15;j<=15;j++) box(.09,height(j*1.2)-5.25,.04,u+.14*s,(height(j*1.2)+5.25)/2,j*1.2,0xb8b7aa);
    for(let i=0;i<27;i++) for(const [start,rows] of [[.92,4],[10,3]]) {
      const a=s*(1.05+i*1.144),b=a+1.144*s;
      for(let j=0;j<rows;j++) {
        const v=start+j*2.03;
        face(p(a,v+2.015,.12),p(b,v+2.015,.12),p(b,v,.12),p(a,v,.12),blue,ink,pv);
      }
    }
  }
  const lamp=new THREE.MeshBasicMaterial({color:0xfff6d4});
  detail(group,lamps.geometry(),lamp,'arena lights');
}

function walls(site,r) {
  const {box,face,solid,rod}=r;
  const banner=site.art.tile(768,140,(g,w,h)=>{
    g.fillStyle='#124787';g.fillRect(0,0,w,h);
    g.textAlign='center';g.textBaseline='middle';g.font='bold 102px Georgia';
    g.lineWidth=3;g.strokeStyle='#e3e6de';
    g.strokeText('BUHR PARK',w/2,h*.54,w*.95);
  });
  // Lot side. The windscreen stops before the public entrance.
  box(.19,2.88,30.35,33.29,1.38,-3.13,0x164685);
  solid(33.29,-3.13,.21,30.35,-.37,2.84);
  face([33.4,.41,3.61],[33.4,.41,-9.87],[33.4,2.63,-9.87],[33.4,2.63,3.61],blue,ink,banner);
  for(const s of [-1,1]) for(let k=-2;k<=2;k++) {
    box(.32,5.8,.33,33.27*s,2.81,k*6.06,0xc5c5b4);
    solid(33.27*s,k*6.06,.33,.35,-.22,5.68);
  }
  // Service end, scoreboard and a hanging flag.
  box(.23,5.62,36.2,-33.41,2.58,0,0xcac4ae,metal);
  solid(-33.41,0,.25,36.2,-.46,5.4);
  const score=site.art.tile(384,164,(g,w,h)=>{
    g.fillStyle='#191d22';g.fillRect(0,0,w,h);
    g.fillStyle='#eee7d5';g.textAlign='center';g.font='bold 24px Arial';
    g.fillText('HOME',52,44); g.fillText('GUEST',w-52,44);
    g.fillStyle='#fac354';g.font='bold 51px monospace';g.fillText('0',52,110);g.fillText('0',w-52,110);
    g.fillStyle='#ff5743';g.fillText('0:00',w/2,74);
    g.fillStyle='#eee7d5';g.font='bold 21px Arial';g.fillText('PERIOD    1',w/2,127);
  });
  box(.24,2.19,5.1,-33.13,5.04,-2.65,shadow);
  face([-33,4.01,-.19],[-33,4.01,-5.11],[-33,6.07,-5.11],[-33,6.07,-.19],shadow,ink,score);
  const flag=site.art.tile(120,195,(g,w,h)=>{
    g.fillStyle='#f5eee3';g.fillRect(0,0,w,h);
    for(let i=0;i<13;i+=2) { g.fillStyle='#a0363d';g.fillRect(i*w/13,0,w/13,h); }
    g.fillStyle='#253c6b';g.fillRect(0,0,w*7/13,h*.4);
    g.fillStyle='#f5eee3';
    for(let j=0;j<9;j++) for(let i=0;i<6-j%2;i++) g.fillRect(3+j*6.45,4+i*11+(j%2)*5,2.6,2.6);
  });
  face([-33,1.84,4.91],[-33,1.84,2.12],[-33,6.49,2.12],[-33,6.49,4.91],white,ink,flag);
  rod([-33,6.5,5.07],[-33,6.5,1.96],.051,steel);
}

// Each straight or curved segment has the same extent as its collider.
// Keep the south gates open across the entire height of the boards.
function boards(group,site,r) {
  const glass=metalwork();
  function run(u,v,a,b) {
    const w=Math.hypot(a-u,b-v);
    const f=site.frame(...arenaPoint((a+u)/2,mid+(b+v)/2),r.a+Math.atan2(b-v,a-u),r.y);
    f.box(w+.025,.99,.12,0,.622,0,white,rim);
    f.box(w+.025,.19,.136,0,.114,0,0xffbb20,rim);
    f.box(w+.025,.065,.151,0,1.133,0,0x90413b,rim);
    f.solid(0,0,w,.135,-.1,2.54);
    const corners=(x,h)=>f.point(x,h,0);
    glass.face(corners(-w/2,1.151),corners(w/2,1.151),corners(w/2,2.54),corners(-w/2,2.54),white);
    f.box(w,.033,.038,0,2.54,0,0xbfc8c6);
    const n=Math.max(1,Math.round(w/2.25));
    for(let i=0;i<=n;i++) f.box(.048,1.46,.062,(i/n-.5)*w,1.83,0,steel);
  }
  const l=cx-radius, d=cz-radius;
  run(-l,-cz,l,-cz);
  for(const k of [-1,1]) {
    run(k*cx,-d,k*cx,d);
    run(k*1.25,cz,k*16.5,cz);
    run(k*19.05,cz,k*l,cz);
    for (const j of [-1,1]) {
      const at=i=>[k*(l+radius*Math.cos(i*Math.PI/16)),j*(d+radius*Math.sin(i*Math.PI/16))];
      for(let i=0;i<8;i++) run(...at(i),...at(i+1));
    }
  }
  detail(group,glass.geometry(),new THREE.MeshBasicMaterial({color:0xa5c7cd,transparent:true,
    opacity:.13,side:THREE.DoubleSide,depthWrite:false,forceSinglePass:true}),'rink glass');
}

function nets(r) {
  const {rod,solid}=r;
  for(const s of [-1,1]) {
    const q=(d,y,t)=>[s*(27.14+d),y,mid+t];
    for(const k of [-1,1]) {
      rod(q(0,.046,.913*k),q(0,1.25,.913*k),.034,red);
      rod(q(0,1.25,.913*k),q(.42,1.25,.74*k),.028,red);
      rod(q(0,.07,.913*k),q(1.03,.07,.79*k),.033,red);
      rod(q(.42,1.25,.74*k),q(1.03,.07,.79*k),.026,red);
    }
    rod(q(0,1.25,-.913),q(0,1.25,.913),.036,red);
    rod(q(.42,1.25,-.74),q(.42,1.25,.74),.022,red);
    rod(q(1.03,.07,-.79),q(1.03,.07,.79),.03,red);
    for(let i=0;i<=12;i++) {
      const t=i/12,b=.79-t*.05,y=.07+1.18*t,d=1.03-.61*t;
      rod(q(d,y,-b),q(d,y,b),.007,white,rim,4);
      for(const k of [-1,1]) rod(q(d,y,b*k),q(0,y,.913*k),.007,white,rim,4);
    }
    for(let i=-8;i<=8;i++) {
      const t=i/8;
      rod(q(1.03,.07,.79*t),q(.42,1.25,.74*t),.007,white,rim,4);
      rod(q(.42,1.25,.74*t),q(0,1.25,.913*t),.007,white,rim,4);
    }
    solid(s*27.61,mid,1.02,1.88,.035,1.25);
  }
}

function warmUp(r,seats) {
  // Red wooden chairs by the low fire tables in the covered gallery.
  for (const u of [-23,-9,9,23]) {
    const v=14.17;
    r.box(1.25,.5,.76,u,.29,v,0x594a40,timber);
    r.box(1.44,.1,.89,u,.59,v,0x877461,stone);
    r.box(.94,.033,.42,u,.649,v,0x372e2b,stone);
    r.solid(u,v,1.42,.86,.02,.69);
    for(const side of [-1,1]) {
      const x=u+side*1.46;
      for(const t of [-1,1]) {
        for(const k of [-1,1]) r.box(.064,.47,.064,x+t*.237,.28,v+k*.265,red,timber);
        r.box(.62,.074,.11,x,.68,v+.313*t,red,timber);
      }
      for(let i=-2;i<=2;i++) {
        r.box(.53,.06,.111,x,.457,v+i*.121,red,timber);
        r.rod([x+.231*side,.43,v+i*.126],[x+.36*side,1.11-i*i*.017,v+i*.129],.074,red,timber,4);
      }
      const chair=r.solid(x,v,.57,.69,.15,1.02);
      const [px,y,z]=r.point(x,.487,v);
      seats.push({x:px,y,z,yaw:-r.a-side*Math.PI/2,kind:'bench',box:chair});
    }
  }
}

export function buhrArena(group,site,seats,original,pv) {
  const r=site.frame(...arena);
  canopy(group,site,r,original,pv);
  walls(site,r);
  site.flush('arena',650);
  boards(group,site,r);
  nets(r);
  warmUp(r,seats);
  site.flush('boards and gallery',320);
  return sheet(group,r);
}
