// One vertex-coloured draw per racket, bat or mitt. The origin is the
// grip, +Y points to the barrel or head, and +Z is the string bed normal.
import * as THREE from 'three/webgpu';
import { discGeometry } from './flying-disc.js';
import { BALL_RADIUS } from './dog-fetch.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const STRINGS = .49, BARREL = .54;

function equipment(kind) {
  const pieces = [];
  const color = new THREE.Color();
  function add(part,hex) {
    const g = part.index ? part.toNonIndexed() : part;
    g.deleteAttribute('uv');
    const rgb = new Float32Array(3*g.attributes.position.count);
    color.setHex(hex);
    for (let i=0; i<rgb.length; i+=3) color.toArray(rgb,i);
    g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    pieces.push(g);
  }
  function shaft(y,h,r0,r1,col) {
    add(new THREE.CylinderGeometry(r1,r0,h,10).translate(0,y,0),col);
  }
  if (kind === 'racket') {
    shaft(.015,.245,.019,.016,0x202639);
    shaft(-.104,.018,.023,.023,0xf7eee4);
    for (const s of [-1,1]) {
      add(new THREE.CylinderGeometry(.011,.014,.222,7).rotateZ(s*.34).translate(-s*.04,.223,0),0x1864b5);
    }
    add(new THREE.TorusGeometry(.155,.012,6,32).scale(.91,1.2,1).translate(0,STRINGS,0),0x13529f);
    for (let k=-5; k<=5; k++) {
      const r = Math.sqrt(1-(k/6)**2);
      add(new THREE.BoxGeometry(.0027,.369*r,.003).translate(k*.0234,STRINGS,0),0xf2fcdd);
      add(new THREE.BoxGeometry(.282*r,.0027,.003).translate(0,STRINGS+k*.031,0),0xf2fcdd);
    }
  } else if (kind === 'bat') {
    shaft(-.164,.026,.028,.026,0x976137);
    shaft(-.02,.273,.016,.016,0x3f3434);
    shaft(.246,.27,.016,.037,0xddaa6b);
    shaft(.519,.28,.037,.038,0xefca8d);
    shaft(.424,.018,.038,.038,0x9a4c24);
    shaft(.398,.01,.038,.038,0x9a4c24);
    shaft(.664,.018,.038,.028,0xd69a55);
  } else {
    add(new THREE.SphereGeometry(1,10,7).scale(.102,.107,.047).translate(0,.011,-.018),0x864323);
    add(new THREE.SphereGeometry(1,10,7).scale(.079,.082,.024).translate(0,.037,.017),0x542519);
    for (let i=-2; i<=2; i++) {
      const a = i===-2 ? -1.06 : i*.28;
      add(new THREE.SphereGeometry(1,7,6).scale(.032,.086,.039).translate(0,.091,0)
        .rotateZ(-a).translate(i*.017,0,.018),0xb06632);
    }
  }
  return mergeGeometries(pieces);
}

// Reuse Fetch's ball and ground shadow geometry. A stolen ball keeps
// its own cover and stitching on the way back to the handler.
export class ParkKit {
  constructor(scene,fetch) {
    this.scene = scene;
    this.fetch = fetch;
    this.geometries = {};
    this.material = new THREE.MeshStandardNodeMaterial({vertexColors:true,roughness:.76});
    this.materials = [this.material];
    this.props = [];
    this.matrix = new THREE.Matrix4();
    this.age = 1;
  }

  keep(mesh) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.visible = false;
    this.scene.add(mesh);
    this.props.push(mesh);
    return mesh;
  }

  gear(kind) {
    const geo = this.geometries[kind] ??= kind==='disc' ? discGeometry() : equipment(kind);
    const mesh = this.keep(new THREE.Mesh(geo,this.material));
    mesh.name = kind;
    return mesh;
  }

  // The pair can go off screen while the dog is carrying the disc.
  // Give fetch its own transform, sharing the players' geometry and paint.
  fetchDisc() { return this.loan ??= this.gear('disc'); }

  ball(sport) {
    if (sport==='disc') return this.gear('disc');
    const ball = this.keep(this.fetch.ball.clone());
    const snow = sport === 'snow';
    ball.name = sport+' ball';
    ball.material = new THREE.MeshStandardNodeMaterial({
      color:snow ? 0xf1f8ff : sport==='baseball' ? 0xfff3dc : sport==='tennis' ? 0xe8fc36 : 0xff6324,
      emissive:snow ? 0x273044 : sport==='tennis' ? 0x7d8700 : 0x3c1910, roughness:.95
    });
    this.materials.push(ball.material);
    const seam = ball.children[0];
    seam.visible = !snow;
    if (!snow) {
      seam.material = new THREE.MeshStandardNodeMaterial({color:sport==='baseball' ? 0xc42224 : 0xfff9d6});
      this.materials.push(seam.material);
    }
    return ball;
  }

  shadow() {
    const shadow = this.keep(this.fetch.shadow.clone());
    shadow.castShadow = shadow.receiveShadow = false;
    return shadow;
  }

  // Snow comes apart in a short spray at the point of impact, including
  // a snowball carried until it falls apart in the dog's mouth.
  burst(pos,floor) {
    if (!this.flakes) {
      this.geometries.flake = new THREE.IcosahedronGeometry(BALL_RADIUS*.44,0);
      const white = new THREE.MeshStandardNodeMaterial({color:0xf5faff,emissive:0x424754});
      this.materials.push(white);
      this.flakes = this.keep(new THREE.InstancedMesh(this.geometries.flake,white,15));
      this.flakes.frustumCulled = this.flakes.castShadow = false;
      this.origin = new THREE.Vector3();
    }
    this.age = 0;
    this.floor = floor;
    this.origin.copy(pos);
  }

  update(dt) {
    if (!this.flakes || this.age >= .62) return;
    const mesh = this.flakes, o = this.origin, m = this.matrix;
    const t = this.age += dt;
    mesh.visible = t < .62;
    for (let i=0; i<mesh.count; i++) {
      const r = t*(.6+(i%4)*.5), a = i*2.4;
      const y = o.y+t*(.65+(i%5)*.4-4.9*t);
      const s = y < this.floor ? 0 : Math.max(0,1-t/.62);
      mesh.setMatrixAt(i,m.makeScale(s,s,s).setPosition(o.x+r*Math.sin(a),y,o.z+r*Math.cos(a)));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    for (const prop of this.props) {
      prop.removeFromParent();
      if (prop.isInstancedMesh) prop.dispose();
    }
    for (const g of Object.values(this.geometries)) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
