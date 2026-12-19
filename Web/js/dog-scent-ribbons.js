// All scent wisps and footprints share one depth-tested draw. Each strip
// has a coloured spine and two feathered edges. No texture or extra pass.
import * as THREE from 'three/webgpu';

const gold = [1.68,.8,.035], blue = [.06,.91,2.5], lemon = [1.72,1.54,.015];
const ROWS = 768; // 12 sources x (2 curls of 15 rows + 6 motes of 3), 4 trails of 48
const TAU = 2*Math.PI;

export class ScentRibbons {
  constructor(scene) {
    const geometry = new THREE.BufferGeometry();
    this.position = new THREE.BufferAttribute(new Float32Array(ROWS*9),3).setUsage(THREE.DynamicDrawUsage);
    this.color = new THREE.BufferAttribute(new Float32Array(ROWS*12),4).setUsage(THREE.DynamicDrawUsage);
    this.index = new THREE.BufferAttribute(new Uint16Array(ROWS*12),1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position',this.position);
    geometry.setAttribute('color',this.color);
    geometry.setIndex(this.index);
    const material = new THREE.MeshBasicNodeMaterial({vertexColors:true, transparent:true,
      side:THREE.DoubleSide, depthWrite:false, fog:false});
    material.forceSinglePass = true;
    const mesh = this.mesh = new THREE.Mesh(geometry,material);
    mesh.name = 'Dog scents';
    mesh.frustumCulled = mesh.matrixAutoUpdate = mesh.visible = false;
    scene.add(mesh);
  }

  begin(camera,time) {
    this.camera = camera;
    this.time = time;
    this.vertices = this.indices = 0;
  }

  row(x,y,z,dx,dy,dz,rgb,alpha,join) {
    const v = this.vertices;
    this.position.setXYZ(v, x-dx,y-dy,z-dz);
    this.position.setXYZ(v+1, x,y,z);
    this.position.setXYZ(v+2, x+dx,y+dy,z+dz);
    for (let j=0; j<3; j++) this.color.setXYZW(v+j,rgb[0],rgb[1],rgb[2],j === 1 ? alpha : 0);
    this.vertices += 3;
    if (!join) return;
    const indices = this.index.array;
    for (let i=v; i<v+2; i++) {
      indices[this.indices++] = i-3; indices[this.indices++] = i; indices[this.indices++] = i-2;
      indices[this.indices++] = i-2; indices[this.indices++] = i; indices[this.indices++] = i+1;
    }
  }

  wisp(s,amount,focus) {
    const a = s.at, human = s.kind === 'human', ball = s.kind === 'ball';
    const rgb = human ? blue : ball ? lemon : gold;
    const c = this.camera.position, e = this.camera.matrixWorld.elements;
    const dx = c.x-a.x, dz = c.z-a.z, dist = Math.hypot(dx,dz);
    if (dist < .42) return;
    // Place the base just on this side of a post or moving body.
    const radius = s.radius ? s.radius+.11 : human ? .31 : ball ? .05 : .17;
    const x = a.x+radius*dx/dist, z = a.z+radius*dz/dist;
    const y = (a.y ?? s.ground) + (human ? .13 : .04);
    const scale = Math.min(1.75,.67+.058*dist)*(human ? 1.22 : ball ? .65 : 1);
    const opacity = amount*(.49+.28*s.near)*(focus || s.kind === 'mark' ? 1.18 : 1);
    const phase = s.kind === 'dog' ? a.breed.index : s.kind.length;
    for (let n=0; n<2; n++) {
      const t = (this.time*.48 + phase*.37 + .5*n)%1;
      const fade = Math.sin(t*Math.PI);
      for (let j=0; j<=14; j++) {
        const u = j/14, bend = u*4.2 + this.time*2.1 + phase + n*Math.PI;
        const across = ((.08+.06*u)*Math.sin(bend)+.34*(n-.5)+.36*u*t)*scale;
        const h = (.02+.26*t+.39*u+.05*Math.sin(bend))*scale;
        const width = (.017+.044*u)*scale;
        this.row(x+e[0]*across,y+h,z+e[2]*across, e[0]*width,0,e[2]*width, rgb,
          .44*opacity*fade*Math.sin(Math.PI*u),j>0);
      }
    }
    // Tiny grains peel off in the breeze. Leave the actual source clear.
    for (let n=0; n<6; n++) {
      const t = (this.time*(.45+.04*n)+phase*.22+n*.618)%1;
      const across = scale*(.29*Math.sin(phase+n*2.4+t*1.3)+.31*t*t);
      const h = y + (.08+.66*t)*scale;
      const size = (.01+.012*(n%3)/2)*scale;
      for (let j=-1; j<=1; j++) {
        this.row(x+e[0]*across,h+j*size*1.36,z+e[2]*across, e[0]*size,0,e[2]*size,rgb,
          j ? 0 : opacity*Math.sin(Math.PI*t), j!==-1);
      }
    }
  }

  trail(track,now,life,amount,human) {
    const pts = track.samples, c = this.camera.position;
    let prev = null;
    for (let i=track.count; i>0; i--) {
      const p = pts[(track.end+pts.length-i)%pts.length];
      const age = now-p.t;
      if (age > life) continue;
      const next = i>1 ? pts[(track.end+pts.length-i+1)%pts.length] : p;
      const a = prev || p, dx = next.x-a.x, dz = next.z-a.z;
      // Perpendicular to the track in the camera plane, including when
      // looking straight along it from a dog's low viewpoint.
      const x = -dz*(c.y-p.y), y = dz*(c.x-p.x)-dx*(c.z-p.z), z = dx*(c.y-p.y);
      const wave = Math.sin(2.4*this.time - p.t*TAU*.6);
      const fade = Math.min(1,(life-age)*.6, (track.count-i)*.5, i*.62);
      const k = (.05+.021*wave)*fade/Math.max(.001,Math.hypot(x,y,z));
      this.row(p.x,p.y+.105+.034*wave+.022*age,p.z, k*x,k*y,k*z,human ? blue : gold,
        amount*fade*(.31+.18*wave),!!prev);
      prev = p;
    }
  }

  finish() {
    const m = this.mesh;
    m.visible = this.indices > 0;
    if (!m.visible) return;
    m.geometry.setDrawRange(0,this.indices);
    this.index.needsUpdate = this.position.needsUpdate = this.color.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
