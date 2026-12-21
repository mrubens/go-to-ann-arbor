// The 2025 path project. Keep the route network in GEO.trails. This is
// the detail between the mapped centrelines and the facilities they serve.
// https://engage.a2gov.org/allmendinger-park-improvements
import * as THREE from 'three/webgpu';
import { vec3 } from 'three/tsl';
import { chainLinkMaterial } from './ball-diamonds.js';
import { print } from './metalwork.js';
import { bleacherPads } from './allmendinger-fields.js';

const grit = {kind:3,rough:.96,metal:0}, stamp = {kind:4,rough:.82,metal:0};
const enamel = {rough:.6,metal:.18}, green = 0x24483e;
// The spurs are the park walk's own tar (tsl-materials.js), so they read as one pour with it.
const concrete = 0xb6afa5, asphalt = 0x464647, paint = 0x4688bb;

// Short course lengths to follow the slopes. Width runs across the
// segment, length between the end points. A thin joint between panels.
function slab({b,base},x,z,ex,ez,w,hue=concrete,lift=.024,split=true) {
  const dx = ex-x, dz = ez-z, len = Math.hypot(dx,dz);
  const n = Math.ceil(len/1.58), m = Math.ceil(w/1.55);
  const P = (i,j) => {
    const side = w*(j/m-.5)/len;
    const a = x+dx*i/n-dz*side, c = z+dz*i/n+dx*side;
    return [a,base(a,c)+lift,c];
  };
  const cut = split ? .006 : 0;
  for (let i=0;i<n;i++) for (let j=0;j<m;j++) {
    b.face(P(i+cut,j+cut),P(i+cut,j+1),P(i+1,j+1),P(i+1,j+cut),hue,grit);
  }
}

export function approaches(kit,ground,group,art) {
  const path = { ...kit, b:ground };
  // Turnouts at both sets of bleachers. The west route joins at the
  // east end of the stand. The east one comes up its west side.
  for (const pad of bleacherPads) slab(path,...pad);
  // Accessible grill and table above the path, and short aprons from
  // the edge of the 2 m asphalt walk into the playground. No curb across
  // a route. Each starts where the walk ends, not on top of it.
  slab(path,-671.92,1293.46,-669.13,1288.45,1.68,asphalt,.032,false);
  slab(path,-669.79,1289.6,-668.53,1286.93,3.55);
  slab(path,-669.29,1287.28,-669.37,1281.58,3.94);
  slab(path,-686.56,1285.31,-686.15,1288,1.57,asphalt,.032,false);
  slab(path,-687.8,1288,-684.5,1287.78,2.84);
  slab(path,-667.6,1298.18,-669.17,1301.07,1.78,asphalt,.032,false);
  slab(path,-667.96,1300.78,-663.88,1303.45,3.24,concrete,.035);
  slab(path,-695.68,1278.02,-698.41,1281.06,1.88,asphalt,.028,false);
  // Paved infill at the junction of the porch, asphalt walk and concrete walk.
  slab(path,-604.88,1317.75,-601.5,1317.27,1.92,0x948e85,.02,false);
  accessibleBays(kit,ground,art);
  courtFence(group,kit);
}

// The paired spaces have a common aisle at the concrete path to the
// courts. Align them with the skewed edges of the city's new asphalt.
function accessibleBays({b,base,solid,stone},ground,art) {
  const u = .7498, v = .6617;
  const p = (right,along,h=0) => {
    const x = -586.86+right*u+along*v, z = 1293.16-right*v+along*u;
    return [x,base(x,z)+h,z];
  };
  function stripe(a,c,e,f,width) {
    const du = e-a, dv = f-c, half = width/(2*Math.hypot(du,dv));
    const count = Math.ceil(Math.hypot(du,dv)/.56);
    const pt = (k,s) => p(a+du*k/count-dv*half*s,c+dv*k/count+du*half*s,.013);
    for(let j=0;j<count;j++) ground.face(pt(j,1),pt(j+1,1),pt(j+1,-1),pt(j,-1),paint,grit);
  }
  for (const t of [.22,2.61,4.94,7.27]) stripe(t,2.19,t,7.72,.109);
  stripe(.22,7.72,7.27,7.72,.109);
  for (let j=0;j<9;j++) stripe(2.61,2.16+j*.576,4.94,3.08+j*.576,.119);
  const symbol = (ctx,x,z,size) => {
    ctx.save(); ctx.translate(x,z); ctx.scale(size,size);
    ctx.lineWidth = 10; ctx.strokeStyle='#f7f8ed'; ctx.fillStyle='#f7f8ed';
    ctx.beginPath(); ctx.arc(-10,17,29,.26*Math.PI,1.39*Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(-13,-39,8,0,2*Math.PI); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-12,-29); ctx.lineTo(-8,6); ctx.lineTo(16,6);
    ctx.lineTo(30,33); ctx.lineTo(42,29); ctx.moveTo(-10,-10); ctx.lineTo(12,-10); ctx.stroke();
    ctx.restore();
  };
  const stencil = art.tile(216,216,(ctx,w,h)=>{
    ctx.fillStyle='#3277ab'; ctx.fillRect(0,0,w,h);
    symbol(ctx,w/2,h/2,1.72);
  });
  const permit = art.tile(156,216,(ctx,w,h)=>{
    ctx.fillStyle='#eaece5'; ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#245d9c'; ctx.fillRect(14,68,w-28,w-28);
    for (const [txt,cy] of [['RESERVED',23],['PARKING',48]]) print(ctx,txt,w/2,cy,124,20,'#17573f');
    symbol(ctx,w/2,127,1.02);
  });
  for(const a of [1.37,6.18]) {
    ground.face(p(a+.54,3.45,.015),p(a-.54,3.45,.015),p(a-.54,4.53,.015),p(a+.54,4.53,.015),0x456a85,stamp,stencil);
    const [x,y,z] = p(a,8.46);
    b.rod([x,y-.24,z],[x,y+2,z],.033,0x858981,undefined,8);
    b.face(p(a+.165,8.415,1.6),p(a-.165,8.415,1.6),p(a-.165,8.415,2.07),p(a+.165,8.415,2.07),0x847f77,stamp,permit);
    solid(x,z,.052,.052,0,y,y+2.07);
  }
  // Short stones around the outside of the pull-in, opening at the
  // path and around the two spaces. Leave the wheel paths clear.
  const stones = [[-610.7,1292.92],[-608.15,1294.42],[-605.9,1295.83],[-603.84,1296.04],
    [-601.36,1296.1],[-599.16,1296.25],[-596.61,1296.31],[-594.15,1296.06],
    [-591.99,1295.73],[-589.89,1295.55]];
  stones.forEach(([x,z],i) => {
    const y=base(x,z);
    stone(x,y+.054,z,.37,.264,.289,i,false);
    solid(x,z,.28,.2,0,y-.07,y+.25);
  });
}

// The court painting, live net and players come from the regular court
// pass. Add the stepped enclosure, high behind each baseline with a
// lower run beside basketball. Leave an opening onto the paved path.
function courtFence(group,{b,base,solid}) {
  const x=-545.4, z=1296.5, c=Math.cos(1.544), s=Math.sin(1.544);
  const pos=[], uv=[], idx=[];
  function point(a,d) {
    const u=x+c*a-s*d, v=z+s*a+c*d;
    return [u,base(u,v),v];
  }
  function section(a,d,aa,dd,height) {
    const n = Math.ceil(Math.hypot(aa-a,dd-d)/3.15);
    const start = point(a,d), end = point(aa,dd);
    const dx=end[0]-start[0], dz=end[2]-start[2], L=Math.hypot(dx,dz);
    const angle = -Math.atan2(dz,dx);
    let last;
    const high=([x,y,z],h)=>[x,y+h,z];
    for(let k=0;k<=n;k++){
      const p=point(a+(aa-a)*k/n,d+(dd-d)*k/n);
      b.rod(high(p,-.12),high(p,height+.075),.04,green,enamel,8);
      if(k) {
        for(const h of [height,.12]) b.rod(high(last,h),high(p,h),.025,green,enamel);
        const j=pos.length/3;
        pos.push(...high(last,.08),...high(p,.08),...high(p,height),...high(last,height));
        uv.push(0,0,L/n,0,L/n,height,0,height);
        idx.push(j,j+1,j+2,j,j+2,j+3);
        solid((last[0]+p[0])/2,(last[2]+p[2])/2,L/(2*n),.039,angle,
          Math.min(last[1],p[1])-.08,Math.max(last[1],p[1])+height+.06);
      }
      last=p;
    }
  }
  for (const e of [-1,1]) {
    const end=17.9*e;
    section(end,-7.93,end,7.93,3.05);
    for(const side of [-7.93,7.93]) {
      section(end,side,8.2*e,side,3.05);
      section(8.2*e,side,side<0 ? 0 : e<0 ? -1.66 : .27,side,1.13);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mat = chainLinkMaterial();
  mat.colorNode = vec3(.051,.094,.073);
  const mesh = new THREE.Mesh(geo,mat);
  mesh.userData.terrain = 'set';
  mesh.name = 'Allmendinger tennis fence';
  mesh.receiveShadow=true;
  group.add(mesh);
}
