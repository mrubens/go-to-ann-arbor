// Southwest lilacs and the two rain gardens in the Pauline project.
// The planting schedule on sheet 7 calls for sedge and switchgrass,
// coreopsis, purple coneflower, blue lobelia, salvia and bee balm.
import * as THREE from 'three/webgpu';
import { attribute, mix, uniform, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { LIFT } from './ground-lifts.js';
import { onSeason } from './seasons.js';
import { createShrubs } from './trees.js';
import { perennial } from './perennials.js';
import { metalwork } from './metalwork.js';
import { TIER } from './device-tier.js';

const tau = 2*Math.PI;
const height = (x,z) => groundHeight(x,z)+LIFT.lawn;
const basins = [
  [[-612,1273.5],[-609.8,1268],[-606.2,1266.5],[-602,1263],[-599,1263.8],[-597.4,1267.6],
    [-590.4,1270.2],[-588.5,1272.7],[-590.6,1282.9],[-596,1283.9],[-597.7,1276.6],
    [-600.4,1273],[-607,1272.8],[-610.6,1274.8]],
  [[-560,1271.2],[-557.7,1263.1],[-548.6,1261.9],[-542,1259.8],[-535,1260.4],
    [-533.8,1264.6],[-535.7,1266.8],[-543.5,1266.2],[-546.2,1272.8],[-552.9,1273.25]],
];

export function gardenSeason(day) {
  return {
    leaves:day>=103 && day<301, lilacs:day>=116 && day<157,
    meadow:day>=111 && day<294, flowers:day>=142 && day<278,
  };
}

function planted(group,name,geo,mat,sites,reach) {
  const mesh = new THREE.InstancedMesh(geo,mat,sites.length);
  const m = new THREE.Matrix4();
  sites.forEach(({x,y,z,angle,size,lean,tint},i) => {
    m.makeRotationY(angle);
    if(lean) m.multiply(new THREE.Matrix4().makeRotationX(lean));
    m.scale(new THREE.Vector3(size,size,size));
    mesh.setMatrixAt(i,m.setPosition(x,y,z));
    if (tint) mesh.setColorAt(i,tint);
  });
  mesh.name = name;
  mesh.userData.terrain='set';
  mesh.userData.cullDistance=reach;
  mesh.receiveShadow = true;
  mesh.castShadow = !!TIER.shadows;
  mesh.computeBoundingSphere();
  group.add(mesh);
}

// A tapering spray of small flowers around a woody axis. The two
// crossed facets of each floret pick up the sky and sun separately.
function lilacSpray() {
  const pos=[], colors=[];
  for (let i=0;i<48;i++) {
    const a=i*2.39996, t=i/48;
    const reach=.065*(1-t*.84), sz=.017+.011*(1-t);
    const x=reach*Math.cos(a), z=reach*Math.sin(a), y=.197*t;
    const light=.74+.26*Math.cos(i*9.14)+.27*t;
    for (const d of [a,a+1.571]) {
      const dx=sz*Math.cos(d), dz=sz*Math.sin(d);
      pos.push(x-dx,y,z-dz, x,y+sz,z, x+dx,y,z+dz, x-dx,y,z-dz, x+dx,y,z+dz, x,y-sz,z);
      for (let j=0;j<6;j++) colors.push(light,light,light);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  return g;
}

function planting(group,treeField,rand) {
  const bushes=[], blossoms=[], b=metalwork();
  // Keep the gaps by the bench on Hutchins and at the corner ramp.
  for(let i=0;i<23;i++) {
    const west=i<12;
    const z=west ? 1401.3+i*2.21+(i>=5 ? 5.6 : 0) : 1436.4+.46*Math.cos(i*2.1);
    const x=west ? -700.24+(z-1443.6)*.029+.39*Math.sin(i*2) : -699.9+2.03*(i-12);
    const y=height(x,z), h=2.08+rand()*.81, w=2.3+rand()*.61;
    const hue=[0xaf86dc,0xd4b0ea,0xded5f4,0x9672c4,0xb88dda][i%5];
    bushes.push({x,y,z,h,w,len:w,yaw:i*1.52,color:new THREE.Color(0x677746).multiplyScalar(.84+rand()*.3)});
    for(let k=0;k<9;k++) {
      const angle=k*2.4+i*1.52, dx=Math.sin(angle)*w, dz=Math.cos(angle)*w;
      const upper=k%3===1, reach=upper ? .11 : .302, top=upper ? .767 : .5+rand()*.124;
      const a=[x+dx*.057,y-.12,z+dz*.057], fork=[x+dx*reach*.65,y+h*top*.68,z+dz*reach*.65];
      // Bent, forked canes. The leafless midwinter silhouette is visible
      // for several months; keep wood and the buds on the same branches.
      const bend=[a[0]+(fork[0]-a[0])*.33+dz*.032,a[1]+(fork[1]-a[1])*.41,a[2]+(fork[2]-a[2])*.33-dx*.032];
      b.rod(a,bend,.022,0x695245,undefined,5,.017,false);
      b.rod(bend,fork,.017,0x634e42,undefined,4,.012,false);
      const spur=[fork[0]+dx*.081-dz*.08, fork[1]-.093, fork[2]+dz*.081+dx*.08];
      b.rod(bend,spur,.011,0x695245,undefined,4,.006,false);
      b.rod(spur,[spur[0]+dx*.052,spur[1]+.219,spur[2]+dz*.052],.007,0x735844,undefined,3,.002,false);
      for(const s of [-1,1]) {
        const u=x+dx*reach+dz*.058*s,v=z+dz*reach-dx*.058*s,h1=y+h*top+.119*s;
        const bud=[(fork[0]+u)*.5+dx*.027,(fork[1]+h1)*.5,(fork[2]+v)*.5+dz*.027];
        b.rod(fork,bud,.012,0x644b39,undefined,4,.009,false);
        b.rod(bud,[u,h1,v],.009,0x654c3b,undefined,4,.004,false);
        b.rod(bud,[u+dx*.071,h1-.108,v+dz*.071],.006,0x644f3f,undefined,3,.002,false);
        b.rod(bud,[u-dz*.06*s,h1+.048,v+dx*.06*s],.005,0x5e4236,undefined,3,.002,false);
        blossoms.push({x:u,y:h1,z:v,angle,lean:.21+.95*rand(),size:.76+.62*rand(),
          tint:new THREE.Color(hue).multiplyScalar(.84+.3*rand())});
      }
    }
  }
  const bare=new THREE.Mesh(b.geometry(),new THREE.MeshStandardNodeMaterial({vertexColors:true,roughness:1}));
  bare.name='Allmendinger lilac stems';
  bare.userData.cullDistance=100;
  bare.receiveShadow=true;
  group.add(bare);
  const leaves=createShrubs(treeField,{bushes});
  const flowers=new THREE.Group();
  leaves.name='Allmendinger lilacs';
  flowers.name='Allmendinger in spring';
  planted(flowers,'Lilac sprays',lilacSpray(),new THREE.MeshStandardNodeMaterial({
    vertexColors:true,side:THREE.DoubleSide,roughness:.93}),blossoms,110);
  group.add(leaves,flowers);
  return {leaves,flowers};
}

// Scatter drifts of flowers and grasses with the same meshes used
// on residential streets. The winter stalks share the summer roots.
function rainGarden(group,coords,rand,bloom,meadow) {
  const ring = new THREE.CatmullRomCurve3(coords.map(([x,z])=>new THREE.Vector3(x,0,z)),true)
    .getPoints(coords.length*4).slice(0,-1);
  const bounds = new THREE.Box3().setFromPoints(ring);
  function inside(x,z) {
    let yes=false;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
      const a=ring[j], c=ring[i];
      if((a.z>z)!==(c.z>z) && x<a.x+(c.x-a.x)*(z-a.z)/(c.z-a.z)) yes=!yes;
    }
    return yes;
  }
  const stems={Grasses:[],Salvia:[],Daisies:[],SeedHeads:[]};
  const step = (TIER.name==='phone' ? 1.49 : .97)*(meadow ? 1.26 : 1);
  for(let a=bounds.min.x;a<bounds.max.x;a+=step) for(let d=bounds.min.z;d<bounds.max.z;d+=step) {
    const x=a+rand()*step, z=d+rand()*step;
    if(!inside(x,z)) continue;
    const v = Math.cos(x*.76)+Math.sin(z*1.17)+rand()*1.2;
    const type = v<.61 ? 'Grasses' : v<1.41 ? 'Salvia' : 'Daisies';
    const accent = type==='Salvia' ? (x+d>704 ? 0x7794de : 0x8850be) :
      Math.sin(a*.51+d)>0 ? 0xf2cf4a : 0xcb75bc;
    const site={x,y:height(x,z),z,angle:rand()*tau,size:(1.14+rand()*.7)*(TIER.name==='phone'?1.32:1)*(meadow?1.13:1),accent};
    stems[type].push(site);
    if(rand()<.31) stems.SeedHeads.push(site);
  }
  const green = new THREE.Group(), winter = new THREE.Group();
  group.add(green,winter);
  for(const [kind,sites] of Object.entries(stems)) {
    if(!sites.length) continue;
    const g=perennial(kind,false,meadow), mat=new THREE.MeshStandardNodeMaterial({side:THREE.DoubleSide,roughness:.98});
    const tones=sites.flatMap(s=>new THREE.Color(s.accent).toArray());
    g.setAttribute('blossom',new THREE.InstancedBufferAttribute(new Float32Array(tones),3));
    const ink=attribute('plantInk','vec4'), petals=ink.w.equal(1);
    const accent=mix(vec3(.18,.29,.062),attribute('blossom','vec3'),bloom);
    mat.colorNode=petals.select(ink.rgb.mul(accent),ink.rgb);
    planted(kind==='SeedHeads'?winter:green,'Rain garden '+kind,g,mat,sites,85);
  }
  return {green,winter};
}

export function rainBeds(parent,name,outlines,treeField=null,meadow=false) {
  const group=new THREE.Group();
  group.name=treeField ? 'Allmendinger plantings' : name+' rain gardens';
  group.userData.terrain='set';
  let state=treeField ? 42 : 713;
  const rand=()=> (state=state*48271%2147483647)/2147483647;
  const bloom=uniform(1);
  const beds=outlines.map(b=>rainGarden(group,b,rand,bloom,meadow));
  const lilacs=treeField && planting(group,treeField,rand);
  onSeason(day=>{
    const s=gardenSeason(day);
    if (lilacs) {
      lilacs.leaves.visible=s.leaves;
      lilacs.flowers.visible=s.lilacs;
    }
    bloom.value=s.flowers ? 1 : 0;
    for (const {green,winter} of beds) {
      green.visible=s.meadow;
      winter.visible=!s.meadow;
    }
  });
  parent.add(group);
}

export function allmendingerGardens(parent,treeField) {
  rainBeds(parent,'Allmendinger',basins,treeField);
}
