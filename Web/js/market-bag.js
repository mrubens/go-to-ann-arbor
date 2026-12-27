// A fold in each end keeps the sack from reading as a solid box.
// Local origin is the centre of the two paper handles, at the palm.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const handle = .405;

function shape() {
  const pieces = [], color = new THREE.Color();
  function add(geometry, hex, x = 0, y = 0, z = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute('uv');
    if (!g.attributes.normal) g.computeVertexNormals();
    const rgb = new Float32Array(3*g.attributes.position.count);
    color.setHex(hex);
    for (let i=0; i<rgb.length; i+=3) color.toArray(rgb,i);
    g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    pieces.push(g.translate(x,y,z));
  }
  function panel(a,b,c,d,hex) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c,...c,...d,...a],3));
    add(g,hex);
  }
  return { add, panel, finish:() => mergeGeometries(pieces) };
}

function apple() {
  const {add,finish} = shape();
  add(new THREE.SphereGeometry(.048,12,8).scale(1,.91,1),0xc7331e);
  add(new THREE.CylinderGeometry(.002,.003,.022,5).rotateZ(-.26),0x5a3c22,.002,.048,0);
  add(new THREE.SphereGeometry(.012,6,4).scale(1.7,.24,.72).rotateZ(.46),0x558732,.018,.048,.003);
  return finish();
}

function sack() {
  const {add,panel,finish} = shape();
  const base = -handle, top = -.103;
  add(new THREE.BoxGeometry(.156,.008,.247),0x91603a,0,base+.004,0);
  for (const s of [-1,1]) {
    const a = s*.078, b = s*.087, z = s*.123;
    panel([a,base,-.123],[a,base,.123],[b,top,.134],[b,top,-.134],0xc69257);
    panel([-a,base,z],[0,base,z],[0,top,z*.83],[-b,top,s*.134],0xb47a44);
    panel([0,base,z],[a,base,z],[b,top,s*.134],[0,top,z*.83],0xbd874c);
    add(new THREE.BoxGeometry(.004,.017,.269),0xdcab71,b,top,0);
    const loop = new THREE.CatmullRomCurve3([
      new THREE.Vector3(b,top-.022,-.069),new THREE.Vector3(a*.64,-.04,-.059),
      new THREE.Vector3(0,.004,-.033),new THREE.Vector3(0,.004,.033),
      new THREE.Vector3(a*.64,-.04,.059),new THREE.Vector3(b,top-.022,.069)
    ]);
    add(new THREE.TubeGeometry(loop,15,.006,5,false),0xab7545);
    // Leaf mark printed on each broad side.
    for (const j of [-1,1]) {
      add(new THREE.SphereGeometry(1,9,5).scale(.002,.032,.014).rotateX(-.6*j),0x446138,
        s*.083,-.258,j*.021);
    }
  }
  add(new THREE.BoxGeometry(.142,.06,.221),0x735034,0,top-.093,0);
  // A lightly scored loaf clear of the fingers and a bunch of greens.
  add(new THREE.CapsuleGeometry(.043,.257,3,10).rotateX(-.35),0xe6aa5c,0,top-.029,-.107);
  for (let i=0; i<3; i++) {
    add(new THREE.SphereGeometry(1,7,4).scale(.034,.005,.006).rotateZ(.36),
      0xffdc98,0,top+.031*i+.012,-.166-.011*i);
  }
  for (let i=0; i<7; i++) {
    add(new THREE.SphereGeometry(1,6,4).scale(.023,.088,.016)
      .rotateZ((i-3)*.33).rotateX(.4+.38*Math.sin(i*3)),
    [0x507933,0x82a340,0x3e712e][i%3],.009*(3-i),top-.013,.104);
  }
  return finish();
}

const up = new THREE.Vector3(0,1,0);
const at = new THREE.Vector3(), chest = new THREE.Vector3(), rotation = new THREE.Quaternion();

// Only one new bag is needed at the till. Reuse it once the previous
// shopper is out of town. All the bags share one geometry and material.
export function marketGoods(group) {
  const material = new THREE.MeshStandardNodeMaterial({
    vertexColors:true, roughness:.86, side:THREE.DoubleSide
  });
  const fruit = apple(), paper = sack(), available = [];
  function mesh(geometry,name) {
    const m = new THREE.Mesh(geometry,material);
    m.name = name;
    m.receiveShadow = m.castShadow = true;
    m.visible = false;
    group.add(m);
    return m;
  }
  function newBag() {
    const bag = mesh(paper,'Argus grocery bag');
    return {
      bag, carrying:false,
      end() {
        if (!this.carrying) return;
        this.carrying = bag.visible = false;
        available.push(this);
      },
      stroll() { bag.visible = false; },
      drawOnWalk({rig}, draw = 1) {
        // Take a little fore/aft motion from the free arm swing before
        // solving the wrist. Keep the loaded bag clear of the thigh.
        rig.handAt(0,at);
        rig.chestTransform(chest,rotation);
        const fx = Math.sin(rig.yaw), fz = Math.cos(rig.yaw);
        const swing = (at.x-chest.x)*fx + (at.z-chest.z)*fz;
        at.set(.353*rig.s, -.38*rig.s, .054 + swing*.35).applyQuaternion(rotation).add(chest);
        if (draw < 1) {
          at.lerp(bag.position,1-draw);
          at.y += .08*Math.sin(draw*Math.PI);
        }
        up.set(fx,0,fz);
        rig.reachHand(0,at,1,up);
        rig.handAt(0,bag.position);
        bag.rotation.set(.19*swing*draw,rig.yaw,0,'YXZ');
        bag.visible = true;
        bag.updateMatrixWorld(true);
      }
    };
  }
  return {
    apple:() => mesh(fruit,'Argus apple'),
    take() {
      const order = available.pop() || newBag();
      order.carrying = true;
      return order;
    }
  };
}
