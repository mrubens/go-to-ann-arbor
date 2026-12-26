import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { dogCenter } from './dog-stride.js';

export const observeSeconds = 2;
const graceSeconds = 5;
const clamp = THREE.MathUtils.clamp;
const empty = [];
const point = new THREE.Vector3(), vector = new THREE.Vector3();

export function animalKind(animal) {
  if (animal.breed) return 'dog';
  if (animal.coat) return animal.coat==='fox' ? 'foxSquirrel' : 'graySquirrel';
  return animal.kind==='buck' || animal.kind==='doe' ? 'deer' : animal.kind;
}
export function animalCenter(animal, out) {
  if (animal.kind==='monarch') return out.copy(animal);
  if (animal.breed) return dogCenter(animal,out);
  // Bird origins are at the feet. A diving duck, a climbing woodpecker
  // and a banking hawk all rotate their breast away from straight up.
  const {spec}=animal;
  if (spec) {
    // Most of a swimming duck's belly is under the water. Aim at its
    // exposed back so the water itself can't break a clear sighting.
    const y=animal.mode==='water' ? spec.cy+spec.h*.46 : spec.cy;
    out.set(0,y*animal.scale,0);
    // flightMesh translates the breast first, then banks around it.
    if (animal.q && !(animal.mode==='air' && animal.near===false)) out.applyQuaternion(animal.q);
  } else out.set(0,animal.coat ? .08 : animal.kind==='crow' ? 0 : .75,0);
  return out.add(animal);
}
export function animalSize(animal) {
  if (animal.kind==='monarch') return .104*animal.scale;
  if (animal.breed) return .86*animal.breed.scale*animal.breed.long;
  if (animal.spec) {
    // The field hawks circle well over a hundred metres from the
    // observer. Their outstretched wings are larger than the torso.
    const span=animal.mode==='soar' ? animal.spec.wing.half*1.35 :
      animal.mode==='air' && animal.kind==='crow' ? animal.spec.wing.half*1.2 : animal.spec.len;
    return Math.max(.12,span*animal.scale);
  }
  return animal.coat ? .38 : animal.kind==='crow' ? .51 : 1.55;
}

// A geometric sight test made only for candidates close to the center
// of the lens. Don't pick something through a house, a hill or the back
// of its own tree. Like the camera, treat thin foliage as see-through.
export function clearView(cm, from, to, traffic, floor = groundHeight) {
  const dx=to.x-from.x, dy=to.y-from.y, dz=to.z-from.z;
  const ground=Math.hypot(dx,dz);
  const steps=Math.ceil(ground/.52);
  for (let i=1;i<steps;i++) {
    const f=i/steps,x=from.x+dx*f,y=from.y+dy*f,z=from.z+dz*f;
    if (floor(x,z)>y+.03 || cm.solidAt(x,y,z)) return false;
    if (y>from.y+36) break;
  }
  if (ground<.02) return true;
  const block=(x,z,r,low,top)=>{
    const f=((x-from.x)*dx+(z-from.z)*dz)/(ground*ground);
    if (f<=0 || f>=1) return false;
    const y=from.y+dy*f;
    return y>low && y<top && (from.x+dx*f-x)**2+(from.z+dz*f-z)**2 < r*r;
  };
  const length=Math.min(ground, dy>24 ? ground*24/dy : ground);
  for (const c of cm.nearColliders(from.x+dx*.5*length/ground,from.z+dz*.5*length/ground,length*.5+1,false)) {
    const tree=c.knock;
    if (tree?.kind==='tree' && !tree.down) {
      const g=tree.g ?? c.minY;
      if (!block(tree.x,tree.z,1+(tree.trunk||.2),g,g+tree.height)) continue;
      const stem=tree.stem?.();
      if (stem?.length>1) {
        for (let i=1;i<stem.length;i++) {
          const a=stem[i-1], b=stem[i];
          if (b.y<=a.y) continue;
          // Intersect the sloping trunk axis and sight ray in plan view.
          const sx=(b.x-a.x)/(b.y-a.y), sz=(b.z-a.z)/(b.y-a.y);
          const rx=dx-sx*dy, rz=dz-sz*dy;
          const ox=from.x-a.x-sx*(from.y-a.y), oz=from.z-a.z-sz*(from.y-a.y);
          const t=clamp(-(ox*rx+oz*rz)/(rx*rx+rz*rz||1),0,1);
          const y=from.y+dy*t;
          if (y<a.y || y>b.y) continue;
          const r=a.r+(b.r-a.r)*(y-a.y)/(b.y-a.y);
          // Let the rendered silhouette decide whether a narrow limb
          // covers the bird. Still stop at the solid part of the trunk.
          if (r>.09 && (ox+rx*t)**2+(oz+rz*t)**2<.86*r*r) return false;
        }
      } else if ((tree.trunk||.2)>.09 && block(tree.x,tree.z,tree.trunk||.2,g,g+tree.height*.65)) return false;
    } else if (c.parked && block((c.minX+c.maxX)/2,(c.minZ+c.maxZ)/2,1.18,c.minY,c.maxY)) return false;
  }
  for (const vehicles of [traffic?.cars,traffic?.buses]) {
    for (const car of vehicles || empty) {
      const p=car.position;
      if (p && block(p.x,p.z,1.1,p.y+.12,p.y+1.52)) return false;
    }
  }
  return true;
}

// Keep identity by reference. Two mallards swapping places must never
// combine into one observation. Use elapsed time even with the lenses down.
export class WildlifeFocus {
  constructor(dogs, now=()=>performance.now()/1000) {
    this.dogs=dogs;
    this.now=now;
    this.reset();
  }
  reset() {
    this.partial=new WeakMap();
    this.last=null;
    this.subject=null;
    this.identified=false;
    this.seconds=0;
  }
  pause() {
    if (this.seconds>0) {
      this.last=null;
      if (!this.identified) {
        this.last={seconds:this.seconds,until:this.now()+graceSeconds,breed:this.subject.breed};
        this.partial.set(this.subject,this.last);
      }
    }
    this.subject=null;
    this.identified=false;
    this.seconds=0;
  }
  get pausedProgress() {
    const saved=this.subject ? this.partial.get(this.subject) : this.last;
    if (!saved || this.now()>=saved.until || this.subject && saved.breed!==this.subject.breed) return 0;
    return saved.seconds/observeSeconds;
  }
  get progress() { return this.seconds/observeSeconds; }
  progressBy(dt) {
    if (!this.subject || this.identified) return false;
    // Choosing a candidate doesn't confirm visibility. Only restore
    // its time when it's actually seen again, after the depth check.
    if (!this.seconds) {
      this.seconds=this.pausedProgress*observeSeconds;
      this.partial.delete(this.subject);
      this.last=null;
    }
    this.seconds=Math.min(observeSeconds,this.seconds+clamp(dt,0,.1));
    if (this.seconds<observeSeconds-1e-6) return false;
    this.seconds=observeSeconds;
    this.identified=true;
    return true;
  }
  choose(animals, eye, direction, cone, visible, tracking=true, magnified=false) {
    const {cityBirds,riverBirds}=animals;
    const sources=[cityBirds?.birds,riverBirds?.birds,cityBirds?.roostBirds,animals.squirrels,animals.deer?.deer,animals.monarchs,this.dogs];
    const candidates=[];
    for (const list of sources) {
      for (const b of list || empty) {
        if (b.mode==='gone' || b.mode==='tree' || b.visible===false) continue;
        animalCenter(b,point);
        vector.subVectors(point,eye);
        const d=vector.length(), size=animalSize(b);
        if (!(d>.36)) continue;
        const flying=b.mode==='air' || b.mode==='soar';
        const distant=d>=Math.min(205,Math.max(33,215*size));
        // At full magnification even a finch across a field is readable.
        // Only acquire distant subjects near the reticle, never from a
        // broad sweep of the unassisted chase camera.
        if (distant && ((!magnified && !flying) || d>Math.min(flying?620:360,1200*size))) continue;
        const cosine=vector.dot(direction)/d;
        const current=tracking && this.subject===b;
        const radius=current ? (flying ? 2 : 1.65) : this.subject===b ? 1 :
          flying && magnified ? .9 : distant ? .48 : magnified ? .64 : 1;
        if (cosine<Math.cos(cone*radius+Math.min(.08,.34*size/d))) continue;
        // Favor bigger subjects on raising the lenses. When the player
        // aims explicitly, let them single out a smaller bird in a flock.
        const sizeBias=magnified ? .000015*cone*cone : .00004*cone;
        candidates.push({b,score:current ? -1 : 1-cosine+sizeBias*d/size});
      }
    }
    candidates.sort((a,b)=>a.score-b.score);
    const found=candidates.find(({b})=>visible(b,animalCenter(b,point)))?.b || null;
    if (found!==this.subject) {
      this.pause();
      this.subject=found;
    }
    return found;
  }
}
