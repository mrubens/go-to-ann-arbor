// Same centre, long axis and dimensions as the painted OSM pitches in
// street-details. A bank of neighbouring courts shares a stray ball.
import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { ballScale } from './dog-fetch.js';
import { LIFT } from './ground-lifts.js';
import { staticGrid } from './static-grid.js';

// The blue surface in street-details sits 3 cm above FURN_LAWN, with
// drawOver pulling it another 2 cm forward at ground level.
const COURT_TOP = .22 + .03 + LIFT.over;

export function tennisCourts(rows) {
  const courts = [];
  for (let i=0; i<rows.length; i+=6) {
    if (rows[i] !== 0) continue;
    courts.push(new Court(rows[i+1],rows[i+2],rows[i+3],rows[i+4],rows[i+5]));
  }
  return courts;
}

class Court {
  constructor(x,z,yaw,length,width) {
    this.x = x; this.z = z;
    this.fx = Math.cos(yaw); this.fz = Math.sin(yaw);
    this.half = length/2; this.side = width/2;
  }

  along(x,z) { return (x-this.x)*this.fx+(z-this.z)*this.fz; }
  across(x,z) { return (z-this.z)*this.fx-(x-this.x)*this.fz; }

  contains(x,z,pad = 0) {
    return Math.abs(this.along(x,z)) <= this.half+pad && Math.abs(this.across(x,z)) <= this.side+pad;
  }

  floor(x,z) {
    return groundHeight(x,z)+COURT_TOP;
  }

  // Keep a retrieve on the same side of the net as the thrower.
  canThrow(from,x,z) {
    return this.contains(x,z,.36) && this.along(x,z)*Math.sign(this.along(from.x,from.z)) > .4;
  }
}

// The dog and handler need the same footing as the athletes and ball.
// Fade just beyond the painted apron to avoid a step at the boundary.
export function tennisSurface(courts) {
  const {cell,start,ids} = staticGrid(192, visit => {
    courts.forEach((c,i)=>{
      const r = Math.hypot(c.half,c.side)+1;
      visit(c.x-r,c.z-r,c.x+r,c.z+r,i);
    });
  });
  return (x,z,deck) => {
    const k = cell(x,z);
    if (k<0) return -Infinity;
    let top = -Infinity;
    for (let i=start[k]; i<start[k+1]; i++) {
      const c = courts[ids[i]];
      const gap = Math.max(Math.abs(c.along(x,z))-c.half,Math.abs(c.across(x,z))-c.side);
      if (gap<=0) return deck+COURT_TOP;
      if (gap<1) top = Math.max(top,deck+COURT_TOP*(1-gap));
    }
    return top;
  };
}

const distance2 = (a,b) => (a.x-b.x)**2+(a.z-b.z)**2;

export class CourtBalls {
  constructor(scene,courts,fetch) {
    this.balls = [];
    this.nearest = null;
    this.time = this.next = 0;
    this.matrix = new THREE.Matrix4();
    this.radius = fetch.ball.geometry.parameters.radius;
    for (const court of courts) {
      if (this.balls.some(b=>distance2(court,b.court)<24**2)) continue;
      // Just inside a sideline, away from serves, net posts and the paths
      // outside the fence. Vary both the end and distance from the net.
      const seed = Math.abs(Math.sin(court.x*31+court.z*17));
      const a = Math.sign(court.x || 1)*court.half*(.32+.49*seed);
      const b = (seed > .6 ? 1 : -1)*(court.side-.59);
      const x = court.x+court.fx*a-court.fz*b, z = court.z+court.fz*a+court.fx*b;
      this.balls.push({court,x,y:0,z,active:true,ready:0});
    }
    // Mirror the existing felt, seam and contact shadow in three batches.
    // The only moving ball is the one Fetch takes over on contact.
    this.batch = [fetch.ball,fetch.ball.children[0],fetch.shadow].map(source => {
      const mesh = new THREE.InstancedMesh(source.geometry,source.material,this.balls.length);
      mesh.name = 'Stray tennis balls';
      mesh.frustumCulled = mesh.visible = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
      return mesh;
    });
  }

  take(b) {
    b.active = false;
    b.ready = this.time+90;
    this.nearest = null;
    this.next = 0;
  }

  update(dt,p,cm) {
    this.time += dt;
    if ((this.next -= dt) > 0 && (p.x-this.x)**2+(p.z-this.z)**2 < 3**2) return;
    this.x = p.x; this.z = p.z;
    this.next = .14;
    const m = this.matrix;
    let count = 0, best = 35**2;
    this.nearest = null;
    for (let i=0; i<this.balls.length; i++) {
      const b = this.balls[i], d = distance2(b,p);
      if (d > 48**2) {
        if (this.time > b.ready) b.active = true;
        continue;
      }
      if (!b.active) continue;
      const y = b.court.floor(b.x,b.z);
      b.y = y+this.radius;
      if (cm.dogContact(b,.23,.45,true)) continue;
      if (d < best && Math.abs(p.y-y)<5) { best = d; this.nearest = b; }
      const size = ballScale(Math.sqrt(d));
      m.makeScale(size,size,size).setPosition(b.x,y+this.radius*size,b.z);
      this.batch[0].setMatrixAt(count,m);
      this.batch[1].setMatrixAt(count,m);
      this.batch[2].setMatrixAt(count,m.setPosition(b.x,y+.012,b.z));
      count++;
    }
    for (let i=0; i<this.batch.length; i++) {
      const mesh = this.batch[i];
      mesh.count = count;
      mesh.visible = count>0;
      if (count) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    for (const mesh of this.batch) {
      mesh.removeFromParent();
      mesh.dispose();
    }
  }
}
