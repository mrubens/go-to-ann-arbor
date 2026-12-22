import * as THREE from 'three/webgpu';
import { groundHeight, waterLevel, riverDepth } from './terrain.js';
import { birdMonths } from './bird-months.js';

// A month without reports is not evidence of absence. Blend adjacent
// months and shrink small samples toward even odds. Only use this for
// incidental visitors, so a field guide walk always works in its season.
const seasons={ oriole:[5,9], warbler:[5,9], woodduck:[3,11], redwing:[3,10], heron:[3,11] };
export function inSeason(kind, month) {
  const window=seasons[kind];
  return !window || month>=window[0] && month<=window[1];
}
export function frequency(kind, month) {
  if (!inSeason(kind,month)) return 0;
  const a=birdMonths[kind], n=a.reduce((s,v)=>s+v,0), i=month-1;
  const count=(a[(i+11)%12]+2*a[i]+a[(i+1)%12])/4;
  return Math.max(.64,Math.min(1.55,(count+4)/(n/12+4)));
}

// Viewing opportunities selected in the game, not individual sighting
// coordinates. The angle points out along a branch toward open ground.
// The wetland pairs stand on the shallow rim of the water, off the paths.
export const birdWalks = [
  ['jay',-682,1296,1.83], ['chickadee',-665,1295.5,-1.35], // Allmendinger
  ['goldfinch',1599.5,1428,-.52], ['jay',1611,1428.5,-1.13], // Burns
  ['chickadee',-1394.2,-2222.2,-2.16], ['downy',-1400.5,-2240.4,-.28], // Bird Hills
  ['jay',856.8,296.9,-1.75], // Diag
  ['downy',1953.2,401.9,-.39], ['oriole',1938.5,418.4,1.56], // Arb
  ['goldfinch',306.9,-2375.9,-1.04], ['downy',304,-2366,-2.5], // Bandemer
  ['chickadee',-582.4,-3064.9,1.23], ['kingfisher',-582,-3075,.53,'snag'], // Barton
  ['kingfisher',378,-1844,.94,'snag'], ['warbler',362.9,-1841.3,-2.68], // Argo
  ['oriole',3976,316.5,2.61], ['kingfisher',4015,329,1.82,'snag'], // Gallup
  ['redwing',3951,305,.17,'reeds'], ['warbler',4011.8,323.8,-.86],
  ['oriole',4526.5,670,1.22], ['redwing',4549,679,-1.4,'reeds'],
  ['warbler',3128,4414,2.2], ['goldfinch',3137.5,4430,3.01], // Mary Beth Doyle
  ['redwing',3070,4359,-.51,'reeds'], ['kingfisher',3085,4362,-1.35,'snag'],
  ['chickadee',3085.5,3553.5,-2.91] // Buhr
];

// Follow the actual taper and lean of the tree, especially for a downy
// clinging to the bark. A tree which isn't on this device gets a little
// deadfall instead. No invisible perches or free-floating birds.
function trunk(tree, y) {
  const p=tree?.stem?.();
  if (!p?.length) return null;
  for (let i=1;i<p.length;i++) {
    const a=p[i-1], b=p[i];
    if (b.y<y || b.y<=a.y) continue;
    const t=THREE.MathUtils.clamp((y-a.y)/(b.y-a.y),0,1);
    return {x:a.x+t*(b.x-a.x), z:a.z+t*(b.z-a.z), r:a.r+t*(b.r-a.r)};
  }
  return null;
}

export function makeBranch(group, material, site, tree, month) {
  const [kind,x,z,a,type]=site;
  const sy=Math.sin(a), cy=Math.cos(a), reeds=type==='reeds', snag=type==='snag';
  const g=groundHeight(x,z), level=riverDepth(x,z)>0 ? waterLevel(x,z) : g;
  const h=reeds?1.25:snag?1.8:Math.min(2.6,Math.max(1.58,(tree?.height||6)*.29));
  const base=trunk(tree,g+h-.38);
  const anchor=base || {x,z,r:kind==='downy'?.11:.048};
  const positions=[],colors=[],index=[];
  const v=(out,y,across=0)=>new THREE.Vector3(anchor.x+sy*out+cy*across,level+y,anchor.z+cy*out-sy*across);
  const wood=0x574737, light=0x79644c;
  // Six-sided, tapering stems, all twigs and leaves in one small mesh.
  function twig(p,q,r,s,c=wood) {
    const dir=q.clone().sub(p).normalize();
    const u=dir.clone().cross(Math.abs(dir.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0)).normalize();
    const w=dir.clone().cross(u), tint=new THREE.Color(c), start=positions.length/3;
    for (let i=0;i<6;i++) {
      const t=i*Math.PI/3, bend=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w,Math.sin(t));
      const shade=1+.18*Math.sin(i*7.6+start);
      for (const point of [p.clone().addScaledVector(bend,r),q.clone().addScaledVector(bend,s)]) {
        positions.push(point.x,point.y,point.z);
        colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
      }
      const l=start+2*i, next=start+(2*i+2)%12;
      index.push(l,next,l+1,l+1,next,next+1);
    }
    for (let i=1;i<5;i++) index.push(start+1,start+1+2*i,start+3+2*i);
  }
  const r=anchor.r;
  if (reeds) {
    for (let i=0;i<21;i++) {
      const side=.84*Math.sin(i*4.1), out=.63*Math.cos(i*1.76);
      const green=month>=4 && month<=9;
      const top=.48+.54*Math.abs(Math.cos(i*8.2));
      const tip=v(out+.18,top,side+.1);
      twig(v(out,g-level-.37,side),tip,.018,.007,green?0x687239:0xa78a4e);
      twig(v(out,0,side),v(out-.08,top*.82,side-.27),.026,.001,green?0x839441:0xb59c69);
      if (i%3===0) twig(tip,v(out+.2,top+.17,side+.11),.023,.02,0x703c25);
    }
    twig(v(0,g-level-.38),v(0,h),.021,.013,0x827141);
  } else if (!base) {
    twig(v(-.13,g-level-.38),v(0,h-.41),r*1.36,r);
    twig(v(0,h-.43),v(0,h+.56,.01),r,r*.72);
    twig(v(0,h+.54,.01),v(.03,h+.69,.025),r*.75,.009,light);
  }
  let perch;
  if (kind==='downy') {
    const bark=trunk(tree,g+h) || anchor;
    perch=new THREE.Vector3(bark.x+sy*(bark.r+.018),g+h,bark.z+cy*(bark.r+.018));
  } else {
    const len=reeds ? .12 : snag ? .92 : 1.24+r;
    if (!reeds) {
      // A bent fork, level just under the feet. Carry it out past the
      // bird into a fine split tip rather than ending in a cut-off rod.
      const bend=.074*Math.sin(x+z);
      const join=v(len*.47,h-.09,bend);
      const elbow=v(len*.6,h,.01);
      const tip=v(len+.06,h-.003,-.002);
      twig(v(0,h-.38),join,.049,.034);
      twig(join,elbow,.036,.026);
      twig(join,v(len*.65,h+.22,.32),.023,.012,light);
      twig(v(len*.65,h+.22,.32),v(len*.91,h+.41,.43),.013,.002,light);
      const fork=v(len*.73,h+.025,-.27);
      twig(elbow,fork,.016,.009);
      twig(fork,v(len*.79,h+.10,-.51),.009,.002,light);
      twig(fork,v(len*.84,h+.01,-.34),.007,.002);
      const knot=v(len*.8,h-.024,.022);
      twig(elbow,knot,.027,.019);
      twig(knot,tip,.02,.012);
      twig(knot,v(len*.84,h+.012,.053),.009,.005);
      twig(tip,v(len+.22,h+.018,.051),.012,.003,light);
      twig(tip,v(len+.18,h-.028,-.068),.009,.002);
      if (!snag && month>=5 && month<=10) {
        for (let i=0;i<9;i++) {
          const j=i/9, f=.65+.26*j, d=.32+.11*j, t=.22+.19*j;
          const start=v(len*f,h+t,d), tip=v(len*f+.11,h+t+.09*Math.sin(i*4),d+(i%2?.13:-.12));
          const mid=start.clone().lerp(tip,.52);
          const color=month===10?0xcf922d:i%2?0x6e873a:0x4c6a32;
          twig(start,mid,.003,.033,color);
          twig(mid,tip,.033,.001,color);
        }
      }
    } else twig(v(-.05,h),v(len+.13,h),.024,.009,light);
    perch=v(len,h+(reeds ? .013 : .009));
  }
  let mesh;
  if (index.length) {
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    mesh=new THREE.Mesh(geo,material);
    mesh.name='Bird habitat · '+kind;
    group.add(mesh);
    mesh.updateMatrixWorld(true);
  }
  return {
    tree, perch, angle:a, level,
    remove() { if (mesh) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh=null; } }
  };
}
