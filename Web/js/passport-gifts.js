import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createContactShadowMaterial } from './tsl-materials.js';
import { grade } from './park-model.js';

const wraps = [
  [0xcfaa7d,0x873c35], [0xc9a173,0x285947], [0xd7b586,0x334b68],
  [0xc7956d,0x713e30], [0xd4ad7e,0x365d54], [0xcda678,0x763748]
];

// One shared sheet of kraft paper, with the folded ends and a little
// cancellation stamp in the lower half. No text or markers above a parcel.
function paperTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const c=canvas.getContext('2d');
  c.fillStyle='#f6f5f2';
  c.fillRect(0,0,512,512);
  c.save();
  c.translate(0,280);
  c.fillStyle='#e5e3df';
  c.fillRect(0,0,256,208);
  c.strokeStyle='#a09b92';
  c.lineWidth=2;
  for (const y of [0,208]) {
    c.beginPath();
    c.moveTo(0,y);
    c.lineTo(82,109);
    c.lineTo(174,109);
    c.lineTo(256,y);
    c.fillStyle=y ? '#f6f4f1' : '#eeece8';
    c.fill();
    c.stroke();
  }
  c.restore();
  c.fillStyle='#fff9e8';
  c.fillRect(264,308,248,144);
  c.strokeStyle=c.fillStyle='#344d47';
  c.lineWidth=3;
  c.beginPath();
  c.arc(334,380,57,0,Math.PI*2);
  c.stroke();
  c.textAlign='center';
  c.font='bold 15px sans-serif';
  c.fillText('ANN ARBOR',334,376);
  c.fillText('MICHIGAN',334,397);
  for (let i=0;i<4;i++) {
    const y=353+i*17;
    c.beginPath();
    c.moveTo(384,y);
    c.bezierCurveTo(418,y-19,455,y+19,492,y);
    c.stroke();
  }
  // Fine paper grain, repeatable without drawing from the game's RNG.
  const image=c.getImageData(0,0,512,512), pixels=image.data;
  let seed=79;
  for (let i=0;i<pixels.length;i+=4) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const grain=(seed>>>27)-16;
    for (let j=i;j<i+3;j++) pixels[j]+=grain;
  }
  c.putImageData(image,0,0);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

function wrapped(paper,ribbon) {
  const w=.52, d=.37, h=.29, parts=[];
  function part(g,color,surface='ribbon') {
    if (g.index) g=g.toNonIndexed();
    const tint=new THREE.Color(color), {position,normal,uv}=g.attributes;
    const colors=new THREE.BufferAttribute(new Float32Array(position.count*3),3);
    for (let i=0;i<position.count;i++) {
      const u=uv.getX(i), v=uv.getY(i);
      if (surface==='label') uv.setXY(i,(267+242*u)/512,(63+138*v)/512);
      else if (surface==='paper' && Math.abs(normal.getX(i))>.99) uv.setXY(i,(2+252*u)/512,(26+204*v)/512);
      else uv.setXY(i,(4+504*u)/512,(264+240*v)/512);
      const shade=surface==='paper' ? .78+.22*(position.getY(i)/h+.5) : 1;
      colors.setXYZ(i,tint.r*shade,tint.g*shade,tint.b*shade);
    }
    g.setAttribute('color',colors);
    parts.push(g);
    return g;
  }
  part(new RoundedBoxGeometry(w,h,d,1,.006),paper,'paper').translate(0,h/2,0);
  // Two narrow cloth bands, tied slightly off centre.
  part(new RoundedBoxGeometry(.021,h+.006,d+.006,1,.004),ribbon).translate(-.054,h/2,0);
  part(new RoundedBoxGeometry(w+.01,h+.012,.019,1,.005),ribbon).translate(0,h/2,.015);
  part(new THREE.PlaneGeometry(.15,.087),0xffffff,'label')
    .rotateX(-Math.PI/2).rotateY(.11).translate(.133,h+.0018,-.09);
  const knot=new THREE.Vector3(-.054,h+.012,.015);
  for (const side of [-1,1]) {
    const points=[[0,0,0],[.036,.025,0],[.069,.012,.008],[.048,.002,.011],[0,.001,0],
      [-.029,-.002,.022],[-.067,-.006,.042]].map(([x,y,z])=>new THREE.Vector3(side*x,y,side*z));
    const tie=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),23,.004,6,false);
    part(tie,ribbon).rotateY(.36).translate(knot.x,knot.y,knot.z);
  }
  part(new RoundedBoxGeometry(.023,.018,.017,1,.005),ribbon)
    .rotateY(-.21).translate(knot.x,knot.y,knot.z);
  const merged=mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return merged.translate(0,-.021,0);
}

export class Delivery {
  constructor(scene,book,entries) {
    this.scene=scene;
    this.book=book;
    this.entries=entries;
    this.parcels=[];
    for (const e of entries) e.ground=grade(e.x,e.z);
  }
  update(december) {
    const count=this.book.marks.size;
    if (december===this.active && count===this.count && this.marks===this.book.marks) return;
    this.marks=this.book.marks;
    this.active=december;
    this.count=count;
    if (!december) { this.dispose(); return; }
    this.entries.forEach((e,i)=>{
      const previous=this.parcels[i];
      if (this.book.marks.has(e.id)) {
        if (previous) {
          previous.removeFromParent();
          previous.geometry.dispose();
          this.parcels[i]=null;
        }
        return;
      }
      if (previous) return;
      if (!this.material) {
        this.material=new THREE.MeshStandardNodeMaterial({vertexColors:true,map:paperTexture(),roughness:.94});
        this.shade=new THREE.PlaneGeometry(.98,.77).rotateX(-Math.PI/2);
        this.shadow=createContactShadowMaterial({round:true});
      }
      const gift=new THREE.Mesh(wrapped(...wraps[i]),this.material);
      gift.name='December delivery · '+e.name;
      gift.position.set(e.x,e.ground,e.z);
      gift.rotation.y=.34+i*1.8;
      // Rest on the local grade, including the bank at Gallup.
      const {x,z}=e;
      const up=new THREE.Vector3(grade(x-.25,z)-grade(x+.25,z),.5,grade(x,z-.25)-grade(x,z+.25)).normalize();
      gift.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),up));
      const shadow=new THREE.Mesh(this.shade,this.shadow);
      shadow.renderOrder=998;
      gift.add(shadow);
      gift.castShadow=gift.receiveShadow=true;
      this.scene.add(gift);
      // The city freezes scene transforms before these seasonal props
      // are added. Set the world matrix once, including on a return trip.
      gift.updateMatrixWorld(true);
      this.parcels[i]=gift;
    });
  }
  dispose() {
    for (const gift of this.parcels) if (gift) {
      gift.removeFromParent();
      gift.geometry.dispose();
    }
    this.parcels.length=0;
    this.shade?.dispose();
    this.shadow?.dispose();
    this.material?.map.dispose();
    this.material?.dispose();
    this.shade=this.shadow=this.material=null;
  }
}
