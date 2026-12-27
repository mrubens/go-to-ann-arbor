// A single cone is shared by the server and customer. The bottom of
// the scoop stays in the rolled rim even as bites change its height.
import * as THREE from 'three/webgpu';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { flavors, SUPERMAN } from './dairy-layout.js';

const palette = [0xffedcc, 0x8a4f36, 0xaedeb3, 0xffe6e4, 0xf5ecd9, 0xe1b487,
  0x74bcf4, 0xf4a6ad, 0xff9741, 0xf07895, 0xfae8c9, 0xffe787];
const grain = new ImprovedNoise();
const { smoothstep } = THREE.MathUtils;

// Cut the same three folded ribbons through the tub and the scoop.
// Sample in local space so the colours turn with the cone.
const ribbons = [0xf73142, 0xffda19, 0x1786ef].map(c => new THREE.Color(c));
export function supermanTint(tint, x, y, z) {
  const t = 10 + 2.5*y + 1.07*x + .84*z + .39*Math.sin(3.2*x - 2.4*z + 3.5*y)
    + .11*Math.cos(7*y + 2.1*x + 4.6*z);
  const i = Math.floor(t);
  return tint.copy(ribbons[i%3]).lerp(ribbons[(i+1)%3], smoothstep(t-i,.83,1));
}

// Wrapped profiles share the seam and the two poles so the light
// rolls continuously across the scoop when the wrist turns.
function turn(profile, sides, shape) {
  const count = profile.length - 2;
  const vertices = [0, profile[0][1], 0, 0, profile.at(-1)[1], 0], faces = [];
  for (let i=0; i<sides; i++) {
    const theta = 2*Math.PI*i/sides;
    const a = 2+i*count, b = 2+(i+1)%sides*count;
    faces.push(0,b,a, 1,a+count-1,b+count-1);
    for (let j=0; j<count; j++) {
      const [r,y] = profile[j+1];
      const x = r*Math.sin(theta), z = r*Math.cos(theta);
      shape(vertices,x,y,z,i,j);
      if (j+1<count) faces.push(a+j,b+j,a+j+1, b+j,b+j+1,a+j+1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(vertices.length),3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

function wafer() {
  const profile = [[0,-.104],[.006,-.099],[.006,-.097],[.007,-.097],[.007,-.094],
    [.008,-.093],[.009,-.09],[.01,-.088],[.03,.007],[.032,.012],[.032,.017],[.03,.017]];
  for (let j=0; j<=30; j++) profile.push([.031+j*.00048, .017+j*.00185]);
  profile.push([.047,.074],[.048,.078],[.047,.081],[.039,.081],[.037,.074],[0,.072]);
  const tint = new THREE.Color(), toast = new THREE.Color(0xffc979);
  const colors = [.2,.05,.02, .21,.06,.02];
  const g = turn(profile, 112, (vertices,x,y,z,i,j)=>{
    const paper = j<11;
    const seam = Math.max(Math.cos((i+j)*Math.PI/4), Math.cos((i-j)*Math.PI/4));
    const ridge = paper||y>.073 ? 0 : smoothstep(seam,.15,1);
    const d = 1+ridge*.033;
    vertices.push(x*d,y,z*d);
    const stripe = j===4 || j===8;
    if (paper) tint.setHex(stripe ? 0xb72128 : j>0 ? 0xfff8e9 : 0xca8541);
    else tint.setHex(y>.073 ? 0xe69949 : 0xc57934).lerp(toast,ridge);
    tint.multiplyScalar((paper ? .92 : .89 + .19*grain.noise(x*112,y*139,z*113)) * (y>.063 ? .74 : 1));
    colors.push(tint.r,tint.g,tint.b);
  });
  g.attributes.color.array.set(colors);
  return g;
}

function ice() {
  // A rounded dome over the rough, folded skirt left by the scoop.
  const profile = [[0,-.006],[.042,-.006],[.046,-.009],[.05,-.01],[.054,-.009],
    [.057,-.006],[.058,-.002],[.058,.002],[.057,.005],[.055,.007],[.053,.009]];
  for (let j=0; j<38; j++) {
    const a = j*Math.PI/76;
    profile.push([.054*Math.cos(a),.012+.058*Math.sin(a)]);
  }
  profile.push([0,.07]);
  return turn(profile,112,(vertices,x,y,z)=>{
    const skirt = 1-smoothstep(y,0,.018);
    const cut = grain.noise(x*46,y*33,z*46);
    const frost = grain.noise(x*141,y*158,z*141);
    const d = 1+cut*(.056+.08*skirt)+frost*(.019+.049*skirt);
    const drip = Math.max(0,cut+.19)*.016*skirt;
    vertices.push(x*d, y+.002*cut+.0009*frost-drip, z*d);
  });
}

// The vein and mix-ins run through the scoop in 3D. Only the vertex
// colours need to change with an order. No new draw per chip or bite.
function flavorIce(g, id) {
  const [,tile,override] = flavors[id];
  const base = new THREE.Color(override ?? palette[tile] ?? 0xffffff);
  const tint = new THREE.Color(), mix = new THREE.Color();
  const chip = tile===3 || tile===7 ? 0xaf1834 : tile===5 ? 0x894823 : tile===2 || tile===4 ? 0x301912 : 0;
  const {color,position} = g.attributes;
  for (let i=0; i<color.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const crumb = grain.noise(x*91,id+y*126,z*106);
    const swirl = grain.noise(x*31+id,y*42+crumb*.12,z*28);
    tint.copy(base);
    if (tile===SUPERMAN) {
      supermanTint(tint,x/.054,y/.054+swirl*.06,z/.054);
    } else if (tile===9) {
      tint.setHex(0xff7f8b).lerp(mix.setHex(0x79d9cf),smoothstep(swirl,-.22,-.07))
        .lerp(mix.setHex(0xffca61),smoothstep(swirl,.12,.26));
    } else if (tile===10) {
      const ribbon = Math.sin(y*124+x*56+swirl*5);
      tint.lerp(mix.setHex(id===27 ? 0xaa4814 : 0x49251e), smoothstep(ribbon,.51,.87));
    } else if (chip) {
      tint.lerp(mix.setHex(chip),smoothstep(crumb,.26,.41));
    }
    const light = .81 + .16*swirl + .15*crumb + .18*smoothstep(y,-.01,.046);
    tint.multiplyScalar(light);
    color.setXYZ(i,tint.r,tint.g,tint.b);
  }
  color.needsUpdate = true;
}

export function coneOf(group) {
  const cone = new THREE.Group();
  cone.name = 'DairyCone';
  cone.visible = false;
  const material = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.9, emissive:0x200f08 });
  const scoop = new THREE.Mesh(ice(), material);
  scoop.position.y = .078;
  cone.add(new THREE.Mesh(wafer(), material), scoop);
  group.add(cone);
  return {
    cone,
    fill(id) {
      flavorIce(scoop.geometry,id);
      scoop.scale.setScalar(1);
    },
    raise(at, axis, bites = 0) {
      cone.visible = true;
      cone.position.copy(at);
      cone.quaternion.setFromUnitVectors(cone.up, axis);
      // The last piece disappears into the hand at the mouth.
      cone.scale.setScalar(1 - .9*smoothstep(bites, 3, 4));
      scoop.scale.set(1-bites*.084, 1-bites*.235, 1-bites*.084);
      cone.updateMatrixWorld(true);
    }
  };
}
