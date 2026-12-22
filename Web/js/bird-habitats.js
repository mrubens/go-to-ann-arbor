import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, color, float, mix, positionWorld, smoothstep, step, texture, uv, vec2, vertexColor } from 'three/tsl';
import { barkNormal, barkTexture, flakingBark, furrowedBark } from './bark.js';
import { canyonSkyAONode, cityUniforms } from './tsl-materials.js';
import { TIER } from './device-tier.js';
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

// Every perch shares this. `bark` is 1 on a bough grown from a furrowed
// trunk, 2 from a plane tree's, and 0 on leaves, reeds and deadfall,
// which keep their own vertex colours. The simpler trees have no relief
// map, so match their average tone there without painting one.
export function perchMaterial() {
  const mat=new THREE.MeshStandardNodeMaterial({roughness:1});
  const tint=vertexColor().rgb, bark=attribute('bark','float');
  const grown=step(.5,bark), damp=cityUniforms.uRoadWetness;
  if (TIER.name==='full' || TIER.name==='light') {
    const t=texture(barkTexture(),uv().mul(vec2(1,.58)));
    const wood=mix(furrowedBark(t),flakingBark(t.a),step(1.5,bark)).mul(damp.mul(-.18).add(1));
    const near=smoothstep(27,9,cameraPosition.distance(positionWorld));
    mat.colorNode=tint.mul(mix(color(0xffffff),wood,grown));
    mat.normalNode=barkNormal(t,near.mul(grown).mul(mix(1.37,.58,step(1.5,bark))));
    mat.roughnessNode=mix(float(1),damp.mul(-.24).add(.93),grown);
  } else mat.colorNode=tint.mul(mix(color(0xffffff),color(0x574c40),grown));
  mat.aoNode=mix(float(1),canyonSkyAONode().mul(.82),grown);
  return mat;
}

export function makeBranch(group, material, site, tree, month) {
  const [kind,x,z,a,type]=site;
  const sy=Math.sin(a), cy=Math.cos(a), reeds=type==='reeds', snag=type==='snag';
  const g=groundHeight(x,z), level=riverDepth(x,z)>0 ? waterLevel(x,z) : g;
  // A bough leaves the trunk just under the tree's own lowest limbs, so
  // none of them crosses in front of the bird, but
  // no higher than binoculars can pick a bird out from the path. RISE
  // is how far it climbs from there to the bird.
  const RISE=.58, stem=kind==='downy' ? null : tree?.stem?.();
  const fork=stem?.length ? Math.max(.95,Math.min(3.1,(tree.limb ?? tree.height*.25)-.12,stem.at(-1).y-g-.1)) : 0;
  const h=reeds?1.25:snag?1.8:fork ? fork+RISE : Math.min(2.6,Math.max(1.58,(tree?.height||6)*.29));
  const base=trunk(tree,g+(fork || h-.38));
  const anchor=base || {x,z,r:kind==='downy'?.11:.048};
  const positions=[],colors=[],index=[],barks=[],uvs=[],seams=[];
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
        barks.push(0);
        uvs.push(0,0);
      }
      const l=start+2*i, next=start+(2*i+2)%12;
      index.push(l,next,l+1,l+1,next,next+1);
    }
    for (let i=1;i<5;i++) index.push(start+1,start+1+2*i,start+3+2*i);
  }
  // A bough in the bark of its tree: a smooth, bending taper through
  // `through` ([point, radius]), textured in metres like the trunk is.
  const plane=Math.floor(tree?.bark ?? 1)===0, grain=(tree?.bark ?? .5)%1;
  function bough(through, sides, shade=1) {
    const curve=new THREE.CatmullRomCurve3(through.map(p=>p[0]),false,'centripetal');
    const rings=(through.length-1)*3, start=positions.length/3, up=new THREE.Vector3(0,1,0);
    const tone=shade*(plane ? .95 : .92*(.97+.31*grain));
    let along=0, last=null;
    for (let i=0;i<=rings;i++) {
      const t=i/3, k=Math.min(through.length-2,Math.floor(t)), f=t-k;
      const p=curve.getPoint(i/rings), d=curve.getTangent(i/rings);
      const size=through[k][1]+f*(through[k+1][1]-through[k][1]);
      if (last) along+=p.distanceTo(last);
      last=p;
      // Begin each ring at the top, so the seam faces the sky.
      const n=up.clone().addScaledVector(d,-d.y).normalize(), w=d.clone().cross(n);
      for (let j=0;j<=sides;j++) {
        const a=j/sides*Math.PI*2, knob=1+.07*Math.sin(j%sides*2.4+i*1.7+x);
        const q=p.clone().addScaledVector(n,Math.cos(a)*size*knob).addScaledVector(w,Math.sin(a)*size*knob);
        positions.push(q.x,q.y,q.z);
        colors.push(tone,tone,tone);
        barks.push(plane ? 2 : 1);
        uvs.push(a*through[0][1]+7.7*grain,along+14.9*grain/.58);
        if (i && j) {
          const v=start+i*(sides+1)+j, u=v-sides-1;
          index.push(u-1,u,v, u-1,v,v-1);
        }
      }
      seams.push([start+i*(sides+1),start+i*(sides+1)+sides]);
    }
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
    const len=reeds ? .12 : snag ? .92 : base ? .86+r : 1.24+r;
    if (base) {
      // Swell out of the trunk, climb, then level off under the bird and
      // lift again at the tip, as the limbs above it do. The collar
      // begins inside the bark, so no edge of it shows on a leaning stem.
      const thick=THREE.MathUtils.clamp(r*.21,.032,.062), k=Math.sin(x+z)<0?-1:1;
      const foot=h-RISE, at=(out,y,side)=>v(r+out,foot+y,k*side);
      const seat=at(.86,RISE,.03), crook=at(.31,.31,.075), knee=at(.57,.49,.02);
      bough([[v(r*.35,foot-.09),thick*1.75],[at(.015,.035,.012),thick*1.42],[crook,thick*.92],
        [knee,thick*.68],[seat,.0145],[at(1.07,RISE+.055,-.045),.0095],[at(1.29,RISE+.19,-.03),.003]],8);
      const spray=at(.71,.83,.36);
      bough([[crook,thick*.5],[at(.45,.54,.2),.0125],[spray,.008],[at(.98,1.02,.44),.0025]],5,.9);
      bough([[knee,thick*.42],[at(.73,.6,-.17),.009],[at(.99,.68,-.35),.0025]],5,.9);
      bough([[seat,.008],[at(1.01,.565,.12),.005],[at(1.19,.63,.19),.002]],5,.9);
      if (month>=5 && month<=10) {
        for (let i=0;i<9;i++) {
          const j=i/8, start=spray.clone().lerp(at(.98,1.02,.44),j);
          const tip=start.clone().add(new THREE.Vector3(.1*Math.sin(i*2.4+x),.035-.05*(i%3),.1*Math.cos(i*2.4+x)));
          const mid=start.clone().lerp(tip,.52);
          const green=month===10?0xa8742a:i%2?0x4d662b:0x3c5426;
          twig(start,mid,.003,.028,green);
          twig(mid,tip,.028,.001,green);
        }
      }
    } else if (!reeds) {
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
    perch=v(len,h+(reeds || base ? .013 : .009),base ? .03*(Math.sin(x+z)<0?-1:1) : 0);
  }
  let mesh;
  if (index.length) {
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.setAttribute('bark',new THREE.Float32BufferAttribute(barks,1));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const n=geo.attributes.normal, a=new THREE.Vector3(), b=new THREE.Vector3();
    for (const [i,j] of seams) {
      a.fromBufferAttribute(n,i).add(b.fromBufferAttribute(n,j)).normalize();
      n.setXYZ(i,a.x,a.y,a.z);
      n.setXYZ(j,a.x,a.y,a.z);
    }
    mesh=new THREE.Mesh(geo,material);
    mesh.name='Bird habitat · '+kind;
    // In the shade of its own crown, like the trunk it grows from.
    mesh.receiveShadow=true;
    mesh.castShadow=!!base;
    group.add(mesh);
    mesh.updateMatrixWorld(true);
  }
  return {
    tree, perch, angle:a, level,
    remove() { if (mesh) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh=null; } }
  };
}
