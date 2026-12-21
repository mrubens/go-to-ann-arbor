// A small-scale interpretation of the twelve columns of Mary Thiefels'
// Nourishing Healthy Seeds at Allmendinger. Paint original glazed tiles on
// the cylinders, including wandering seed pods, little leaves and mementos.
// https://www.a2gov.org/parks-and-recreation/parks-and-places/allmendinger-park/
import * as THREE from 'three/webgpu';
import { color, positionGeometry, texture } from 'three/tsl';
import { gravel } from './surface-tile.js';
import { groundHeight } from './terrain.js';
import { LIFT } from './ground-lifts.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const tau = 2*Math.PI;
const glaze = ['#a02c25','#dfbd36','#1c7081','#152e60','#ad1e19','#dac48d','#c5deda',
  '#497a60','#eaab32','#9aafc5','#e2e4dd','#6e99a4','#527e93','#e0d279','#28549f'];

function ceramic() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  let seed = 224;
  const rand = () => (seed = seed*16807%2147483647)/2147483647;
  function pod(x,y,tilt,motif) {
    g.save();
    g.translate(x,y);
    g.rotate(tilt);
    g.beginPath();
    g.moveTo(-90,14);
    g.bezierCurveTo(-56,-82,99,-74,87,5);
    g.bezierCurveTo(72,84,-47,29,-90,14);
    g.fillStyle = '#383432'; g.fill(); g.clip();
    for (let j=-63;j<68;j+=20) {
      for (let u=-100+rand()*13;u<87;) {
        const w = 10+rand()*17;
        g.fillStyle = glaze[Math.floor(rand()*glaze.length)];
        g.fillRect(u+1,j+1,w-2,17.5);
        g.fillStyle = 'rgba(255,255,250,.4)';
        g.fillRect(u+2,j+1,w-4,1.5);
        u += w;
      }
    }
    // Original tiny keepsakes. Make their silhouettes readable from the path.
    function dot(u,v,r,color) {
      g.fillStyle=color;
      g.beginPath(); g.arc(u,v,r,0,tau); g.fill();
    }
    g.fillStyle = '#423833'; g.fillRect(-20,-34,38,45);
    g.fillStyle = '#e5d9b5'; g.fillRect(-17,-31,32,39);
    if (motif===0) {
      g.fillStyle = '#497160';
      g.beginPath(); g.ellipse(-6,-13,4,9,-.75,0,tau); g.ellipse(5,-18,4,11,.6,0,tau); g.fill();
      g.fillRect(-2,-10,2,11);
    } else if (motif===1) {
      dot(-1,-12,15,'#f8f8ef');
      dot(-1,-12,13,'#c6c7b8');
      for(const dx of [-5,5]) for(const dy of [-5,5]) dot(dx-1,dy-12,2.3,'#312e42');
    } else if (motif===2) {
      g.fillStyle='#609bac'; g.fillRect(-16,-30,30,26);
      dot(4,-22,5,'#ffc346');
      g.fillStyle='#2c6072'; g.fillRect(-16,-9,30,15);
      for (let i=0;i<4;i++) {
        g.fillStyle=i%2 ? '#f2d574' : '#9ac7c1';
        g.fillRect(-5+i,-7+i*3,15-i*4,1);
      }
    } else {
      for(let i=0;i<8;i++) dot(-1+9*Math.cos(i*tau/8),-12+9*Math.sin(i*tau/8),4,'#ad3d30');
      dot(-1,-12,6,'#dcab21');
    }
    g.restore();
  }
  for (let i=0;i<4;i++) {
    g.save();
    g.translate(i*256,0);
    g.beginPath(); g.rect(0,0,256,512); g.clip();
    g.fillStyle = ['#766975','#877480','#79697c','#716679'][i];
    g.fillRect(0,0,256,512);
    // Every band wraps exactly at the back of its post.
    const sign = i%2 ? -1 : 1;
    for(let n=-2;n<5;n++) {
      const h = n*220+i*57;
      for(const [dy,w,ink] of [[0,69,'#b5abb8'],[32,4,'#e8cc84'],[-30,2,'#c6c3cf']]) {
        g.strokeStyle = ink; g.lineWidth = w; g.beginPath();
        g.moveTo(-50,h+dy-sign*50*220/256);
        g.lineTo(306,h+dy+sign*306*220/256);
        g.stroke();
      }
      pod(124,h+sign*110,sign*.49,(n+i+4)%4);
    }
    for(let n=0;n<5900;n++) {
      g.fillStyle = n%2 ? 'rgba(33,25,40,.069)' : 'rgba(255,255,242,.076)';
      g.fillRect(rand()*256,rand()*512,1,1);
    }
    g.restore();
  }
  const map = new THREE.CanvasTexture(c);
  map.name = 'Allmendinger mosaic tiles';
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// The city plan shows a wider room across the north end. These are
// measured relative to the existing eaves on sheet 7 of the path project.
// Local u runs south. Use the same two rectangles for walls and contact.
export const shelterCore = [
  { u: 1.8, length: 6, width: 5.1 },
  { u: -2.95, length: 3.5, width: 7.74 },
];

// The survey's rectangle encloses the eaves. The smaller restroom core
// leaves the whole perimeter open for walking between the round columns.
export function mosaicColumns(group,{ x,z,ux,uz,length,width,ceiling },column) {
  // The north end of the slab is 35 cm lower. Follow that grade to
  // meet the path rather than levelling it to the high side.
  // Beyond the south columns, the apron extends another metre. Its
  // rounded projection carries the fountain inside the curved path.
  const pad = new THREE.PlaneGeometry(length+1.06,width,28,48).rotateX(-Math.PI/2);
  const p = pad.attributes.position;
  const at = (x,z) => groundHeight(x,z)+LIFT.lawn+.035;
  for (let i=0;i<p.count;i++) {
    const row = p.getX(i)+.53, v = p.getZ(i);
    const lip = 1.95-1.36*(v*2/width)**2;
    const u = row+lip*Math.max(0,1-(length/2+1.06-row)/2);
    const px = x+ux*u-uz*v, pz = z+uz*u+ux*v;
    p.setXYZ(i,px,at(px,pz),pz);
  }
  pad.computeVertexNormals();
  const concrete = new THREE.MeshStandardNodeMaterial({roughness:.97});
  const grain = texture(gravel(),positionGeometry.xz.mul(.9));
  concrete.colorNode = color(0x958f85).mul(grain.b.add(grain.g).mul(.47).add(.52));
  const slab = new THREE.Mesh(pad,concrete);
  slab.name = 'Allmendinger concrete apron';
  slab.receiveShadow = true;
  group.add(slab);
  const a = length/2-.69, b = width/2-.69, r = .305;
  const parts = [];
  for (let i=0;i<4;i++) for (let j=0;j<4;j++) {
    if (i!==0 && i!==3 && j!==0 && j!==3) continue;
    const u = a*(2*i/3-1), v = b*(2*j/3-1);
    const cx = x+ux*u-uz*v, cz = z+uz*u+ux*v;
    const floor = at(cx,cz)-.035;
    const cylinder = new THREE.CylinderGeometry(r,r,ceiling-floor,24,1,true);
    const uv = cylinder.attributes.uv, tile = (i+2*j)%4;
    for(let k=0;k<uv.count;k++) uv.setX(k,(tile+.005+uv.getX(k)*.99)/4);
    const angle = Math.atan2(cx-x,cz-z);
    cylinder.rotateY(angle+Math.PI+.41*Math.sin(i*11+j)).translate(cx,(floor+ceiling)/2,cz);
    parts.push(cylinder);
    column(cx,cz,r);
  }
  const material = new THREE.MeshStandardNodeMaterial({map:ceramic(),roughness:.74});
  const mesh = new THREE.Mesh(mergeGeometries(parts),material);
  mesh.name = 'Allmendinger mosaic columns';
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
}
