// A single depth-tested mesh for fine white threads of scent. Each
// cross-section has a bright centre and two transparent edges.
import * as THREE from 'three/webgpu';
import { attribute } from 'three/tsl';

const CURL = 27, ECHO = 19;
const TAU = 2*Math.PI;

export class ScentRibbons {
  constructor(scene,sources,paths,samples) {
    // One main curl and one broken-off tendril. The main strand of a
    // trail has an extra row between each pair of recorded footfalls.
    const rows = sources*(CURL+ECHO) + paths*samples*3;
    const geometry = new THREE.BufferGeometry();
    this.position = new THREE.BufferAttribute(new Float32Array(rows*9),3).setUsage(THREE.DynamicDrawUsage);
    this.fade = new THREE.BufferAttribute(new Float32Array(rows*3),1).setUsage(THREE.DynamicDrawUsage);
    this.index = new THREE.BufferAttribute(new Uint16Array(rows*12),1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position',this.position);
    geometry.setAttribute('scent',this.fade);
    geometry.setIndex(this.index);
    const material = new THREE.MeshBasicNodeMaterial({transparent:true,
      side:THREE.DoubleSide, depthWrite:false, fog:false});
    material.color.setScalar(1.62);
    const alpha = attribute('scent','float');
    material.opacityNode = alpha.mul(alpha);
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

  // Face the lens along the local tangent, even seen end-on at nose
  // height. Keep the same edge on the left as a curl turns back on itself.
  row(x,y,z,tx,ty,tz,width,alpha,join) {
    const c = this.camera.position;
    const dx = c.x-x, dy = c.y-y, dz = c.z-z;
    let nx = ty*dz-tz*dy, ny = tz*dx-tx*dz, nz = tx*dy-ty*dx;
    let norm = Math.hypot(nx,ny,nz);
    if (norm < .0001) {
      const m = this.camera.matrixWorld.elements;
      nx = m[0]; ny = m[1]; nz = m[2]; norm = 1;
    }
    if (join && nx*this.nx+ny*this.ny+nz*this.nz < 0) norm *= -1;
    const k = (1+Math.min(2.5,.102*Math.hypot(dx,dy,dz)))*width/norm;
    nx *= k; ny *= k; nz *= k;
    this.nx = nx; this.ny = ny; this.nz = nz;
    const v = this.vertices;
    this.position.setXYZ(v, x-nx,y-ny,z-nz);
    this.position.setXYZ(v+1, x,y,z);
    this.position.setXYZ(v+2, x+nx,y+ny,z+nz);
    // The side vertices stay at zero. Square the interpolated opacity
    // in the shader to soften the edges without widening the centre.
    this.fade.setX(v+1,Math.sqrt(alpha));
    this.vertices += 3;
    if (!join) return;
    const indices = this.index.array;
    for (let i=v; i<v+2; i++) {
      indices[this.indices++] = i-3; indices[this.indices++] = i; indices[this.indices++] = i-2;
      indices[this.indices++] = i-2; indices[this.indices++] = i; indices[this.indices++] = i+1;
    }
  }

  // An open spiral in world space. The source itself hides the far
  // side of the curl. Let the loose end lift and thin into the breeze.
  wisp(s,amount,focus) {
    const a = s.at, human = s.kind === 'human', ball = s.kind === 'ball';
    const dx = this.camera.position.x-a.x, dz = this.camera.position.z-a.z;
    const dist = Math.hypot(dx,dz);
    if (dist < .42) return;
    const radius = s.radius ? s.radius+.18 : human ? .43 : ball ? .19 :
      s.kind === 'dog' ? .58*a.breed.scale : .29;
    const rise = human ? .89 : ball ? .24 : s.radius ? .64 : s.kind === 'dog' ? s.height : .28;
    const y = (a.y ?? s.ground) + (ball ? .025 : .085);
    const opacity = amount*(.41-.13*s.near)*(focus || s.kind === 'mark' ? 1.2 : 1);
    const phase = s.kind === 'dog' ? a.breed.index*2.4 : s.kind.length;
    for (let n=0; n<2; n++) {
      const count = n ? ECHO : CURL;
      const span = n ? .68*TAU : 1.11*TAU;
      const start = phase + this.time*(n ? 1.52 : 1.14) + n*2.3;
      for (let j=0; j<count; j++) {
        const u = j/(count-1), t = start+span*u, sn = Math.sin(t), cs = Math.cos(t);
        const bend = u*8.4+phase-this.time*1.32+n;
        const r = radius*(.93+.31*u+.12*Math.sin(bend)+.07*n);
        const h = rise*(.10+u*(n ? .58 : .94)+n*.17+.115*Math.sin(bend+.5));
        const taper = Math.sin(Math.PI*u);
        const width = (n ? .012 : .019)*(.13+.87*taper)*(.91+.22*Math.cos(bend))*(ball ? .76 : 1);
        this.row(a.x+r*cs,y+h,a.z+r*sn,-sn,rise/(span*r),cs,width,
          opacity*taper*(n ? .43 : 1),j>0);
      }
    }
  }

  // The waves drift along the path's measured length, so the trail
  // stays put as older samples expire and the actor changes speed.
  trail(track,now,life,amount) {
    const pts = track.samples, len = pts.length;
    for (let n=0; n<2; n++) {
      let prev = null;
      for (let i=track.count; i>0; i--) {
        const k = (track.end+len-i)%len, p = pts[k];
        if (now-p.t >= life) continue;
        const next = i>1 ? pts[(k+1)%len] : p;
        const a = prev || p;
        const dx = next.x-a.x, dz = next.z-a.z;
        const side = 1/Math.max(.08,Math.hypot(dx,dz));
        const mid = !n && i>1;
        for (let j=0; j<=(mid ? 1 : 0); j++) {
          const u = j*.5;
          const age = now-p.t-u*(next.t-p.t);
          const along = p.d+u*(next.d-p.d);
          const phase = along*2.2-this.time*2.1+n*2.7;
          const wave = Math.sin(phase);
          const across = (.045+.012*age)*wave + n*.041;
          const x = p.x+u*(next.x-p.x)-dz*side*across;
          const z = p.z+u*(next.z-p.z)+dx*side*across;
          const y = p.y+u*(next.y-p.y)+.108+.041*age+.045*Math.cos(phase*.83)+n*.048;
          const fade = Math.min(1,(life-age)*.63,(track.count-i+u)*.55,(i-1-u)*.88);
          this.row(x,y,z,dx,next.y-a.y,dz,(n ? .014 : .024)*(.36+.64*fade),
            amount*fade*(n ? .19 : .38)*(.76+.24*wave),!!prev || !!j);
        }
        prev = p;
      }
    }
  }

  finish() {
    const m = this.mesh;
    m.visible = this.indices > 0;
    if (!m.visible) return;
    m.geometry.setDrawRange(0,this.indices);
    this.index.needsUpdate = this.position.needsUpdate = this.fade.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
