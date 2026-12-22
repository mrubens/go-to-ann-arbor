import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { grade } from './park-model.js';

const wraps = [
  [0xb52d33,0xf4bd55], [0x207460,0xffeba3], [0x214477,0xffc72c],
  [0xc85429,0xffe9b0], [0x217587,0xffc254], [0x913349,0xf4cc9c]
];

// One mesh per parcel, with a slip lid, tied ribbon, looped bow and a
// cream tag on each face. No particle system, glow or floating marker.
function wrapped(paper,ribbon) {
  const parts=[];
  function part(g,color) {
    const tint=new THREE.Color(color), n=g.attributes.position.count;
    const colors=new THREE.BufferAttribute(new Float32Array(n*3),3);
    for (let i=0;i<n;i++) colors.setXYZ(i,tint.r,tint.g,tint.b);
    g.setAttribute('color',colors);
    parts.push(g);
    return g;
  }
  function box(w,h,d,y,c,x=0,z=0) {
    return part(new THREE.BoxGeometry(w,h,d),c).translate(x,y,z);
  }
  const edge=new THREE.Color(paper).multiplyScalar(.5);
  box(.61,.49,.61,.21,paper);
  box(.62,.026,.62,.455,edge);
  box(.64,.11,.64,.518,paper);
  for (let i=0;i<2;i++) {
    const a=Math.PI*i/2;
    box(.091,.47,.617,.211,ribbon).rotateY(a);
    box(.094,.116,.647,.521+i*.002,ribbon).rotateY(a);
    for (const sign of [-1,1]) {
      const angle=a+(sign<0?Math.PI:0);
      box(.118,.163,.008,.338,0xfff3d8,.119,.312).rotateY(angle);
      box(.011,.063,.004,.307,paper,.119,.318).rotateY(angle);
      for (let j=0;j<3;j++) box(.016+.018*j,.023,.004,.37-.022*j,paper,.119,.318).rotateY(angle);
      const loop=new THREE.TorusGeometry(.094,.019,6,20);
      part(loop,ribbon).scale(1.1,.52,1.53).rotateZ(.36*sign)
        .translate(.101*sign,.645,0).rotateY(a+.19);
    }
  }
  part(new THREE.SphereGeometry(.058,10,8),ribbon).translate(0,.625,0);
  const merged=mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return merged;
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
      this.material ??= new THREE.MeshStandardNodeMaterial({vertexColors:true,roughness:.8});
      const gift=new THREE.Mesh(wrapped(...wraps[i]),this.material);
      gift.name='December delivery · '+e.name;
      gift.position.set(e.x,e.ground,e.z);
      gift.rotation.y=.34+i*1.8;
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
    this.material?.dispose();
    this.material=null;
  }
}
