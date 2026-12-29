// One address at the centre of the glass. Use the map's address points,
// never the street the player is on or the nearest neighbouring parcel.
import * as THREE from 'three/webgpu';
import { abs, color, mix, smoothstep, uv, vec4 } from 'three/tsl';
import { polygonContains, polygonContact } from './building-collision.js';
import { loadAddressBook } from './street-addresses.js';
import { groundHeight } from './terrain.js';
import { clearView } from './wildlife-focus.js';

// Also used when lowering the lenses, so the chase camera keeps the
// point the player saw. A non-residential building still blocks the ray.
export function firstSurface(cm,eye,direction,point,floor=groundHeight) {
  // Reuse the collision grid's scratch list along 12 m stretches of
  // the ray instead of querying and sorting it on each half-metre step.
  for (let base=0;base<120;base+=12) {
    point.copy(eye).addScaledVector(direction,base+6);
    const nearby=cm.nearColliders(point.x,point.z,6.5);
    for (let d=base+.5;d<=base+12;d+=.5) {
      point.copy(eye).addScaledVector(direction,d);
      if (point.y<=floor(point.x,point.z)) return null;
      const c=cm.buildingAt(point.x,point.y,point.z,nearby);
      if (c) return c;
    }
  }
  return null;
}

// Address points are rounded to metres, and some sit in the back yard.
// Prefer an exact footprint match. A point just outside needs both a
// matching house number and a clear gap to every other building.
const margin={radius:4};
export function addressOf(home,book,cm) {
  if (!book || !home.polygon) return '';
  const {a,streets}=book;
  const pad=margin.radius;
  let inside=-1, nearby=-1, ambiguous=false;
  for (let i=0;i<a.length;i+=4) {
    const x=a[i], z=a[i+1];
    if (x<home.minX-pad || x>home.maxX+pad || z<home.minZ-pad || z>home.maxZ+pad) continue;
    if (polygonContains(home.polygon,x,z)) {
      if (inside>=0) return ''; // More than one street address, e.g. a duplex.
      inside=i;
    } else if (polygonContact(home.polygon,x,z,margin)) {
      if (nearby>=0) ambiguous=true;
      nearby=i;
    }
  }
  const i=inside>=0 ? inside : nearby;
  if (i<0 || home.houseNumber && a[i+2]!==home.houseNumber) return '';
  if (inside<0) {
    if (ambiguous || !home.houseNumber || !cm || home.polygon.holes.length) return '';
    const x=a[i], z=a[i+1];
    for (const c of cm.nearColliders(x,z,pad,false)) {
      const other=c.draftedHome || c;
      if (other!==home && other.polygon && polygonContact(other.polygon,x,z,margin)) return '';
    }
  }
  return a[i+2]+' '+streets[a[i+3]];
}

// Coordinates along and across each roof ridge, in metres. Only draw
// structural edges. The scene depth hides the far walls and clips the
// lines at porches, trees, passing cars and the other wings of the house.
export function houseEdges(home) {
  if (home.edges) return home.edges;
  const lines=[];
  const line=(a,b)=>lines.push(...a,...b);
  for (const r of home.roofs) {
    const {cx,cz,ax,az,bx,bz,ha,hb,top,rh,type}=r;
    if (ha<.05 || hb<.05) continue;
    const point=(a,b,y)=>[cx+ax*a+bx*b,y,cz+az*a+bz*b];
    const flat=type==='flat', hip=type==='hip', shed=type==='shed';
    const ov=flat ? .3 : .45;
    const A=ha+(hip ? ov : .3), B=hb+ov;
    const slope=rh/hb*(shed ? .5 : type==='gambrel' ? 1.4 : 1);
    const eave=flat ? top+.35 : top-ov*slope;
    const ridge=top+rh;
    const end=hip ? Math.max(0,ha-hb) : A;
    if (!flat && !shed && end>0) line(point(-end,0,ridge),point(end,0,ridge));
    for (const b of [-1,1]) {
      const high=shed && b===r.high;
      const across=b*(high ? hb : B), y=high ? ridge : eave;
      line(point(-A,across,y),point(A,across,y));
      if (type==='gambrel') line(point(-A,b*hb/2,top+.7*rh),point(A,b*hb/2,top+.7*rh));
      for (const a of [-1,1]) {
        line(point(a*ha,b*hb,home.minY),point(a*ha,b*hb,flat ? top : y-.2));
        const corner=point(a*A,across,y);
        if (hip && b===1) line(corner,point(a*A,-B,eave));
        if (flat || shed) {
          if (flat ? b===1 : high) line(corner,point(a*A,-b*B,eave));
        } else if (type==='gambrel') {
          const knee=point(a*A,b*hb/2,top+.7*rh);
          line(corner,knee);
          line(knee,point(a*end,0,ridge));
        } else line(corner,point(a*end,0,ridge));
      }
    }
  }
  if (home.porchRoof) {
    const corners=home.porchRoof;
    for (let i=0;i<4;i++) line(corners[i],corners[(i+1)%4]);
  }
  return lines;
}

// Trace the two jambs and lintel at the real height of each opening.
// Include the full row of arches, leaving far-side and recessed doors
// to the same depth test as the rest of the street.
export function doorEdges(site, eye) {
  const edges=[];
  for (const {x,y,z,nx,nz,height,halfWidth} of site.doors) {
    if ((eye.x-x)*nx+(eye.z-z)*nz<=0) continue;
    const jamb=(side,h)=>[x+nx*.08+side*nz*halfWidth,y+h,z+nz*.08-side*nx*halfWidth];
    const l=jamb(-1,height),r=jamb(1,height);
    edges.push(...jamb(-1,.05),...l,...l,...r,...r,...jamb(1,.05));
  }
  return edges;
}

// Browsers draw line primitives one device pixel wide, which disappears
// on a high-density screen. The eye stays put while panning. Build one
// narrow, depth-tested ribbon per edge at a constant visual angle.
function outlineGeometry(home,eye) {
  const points=home.doors ? doorEdges(home,eye) : houseEdges(home);
  const positions=[], uvs=[], indices=[];
  const a=new THREE.Vector3(), b=a.clone(), side=a.clone(), fromEye=a.clone();
  for (let i=0;i<points.length;i+=6) {
    a.fromArray(points,i);
    b.fromArray(points,i+3);
    side.subVectors(b,a).cross(fromEye.subVectors(a,eye)).normalize();
    const start=positions.length/3;
    for (const p of [a,b]) {
      // Move toward the eye along each ray to clear the trim without
      // shifting the outline across the wall when the camera turns.
      const d=p.distanceTo(eye);
      p.lerp(eye,Math.min(.05,.16/d));
      const w=(home.doors ? .0011 : .00073)*d;
      uvs.push(-1,0,1,0);
      for (const s of [-w,w]) positions.push(p.x+s*side.x,p.y+s*side.y,p.z+s*side.z);
    }
    indices.push(start,start+1,start+2,start+1,start+3,start+2);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  return geometry;
}

export class HouseSight {
  constructor(scene,root,caption,openDoors,note) {
    this.openDoors=openDoors;
    this.note=note;
    this.scene=scene;
    this.root=root;
    this.caption=caption;
    this.point=new THREE.Vector3();
    this.labels=new WeakMap();
    this.clear();
  }

  hide() {
    if (this.shown) {
      this.root.classList.remove('reading-house');
      this.caption.textContent='';
      if (this.target?.doors) this.note.textContent='';
      this.lines.visible=false;
    }
    this.shown=false;
    this.visible=false;
    this.dwell=0;
  }

  clear() {
    this.hide();
    this.target=null;
    this.next=0;
  }

  observe(glass,dt) {
    const {age,cm,eye,direction,manual}=glass;
    // Skip sweeps, and do not start a street lookup while the player is
    // following birds. Keep a lock while moving across the same facade.
    if (!this.target && manual) return;
    if (age>=this.next) {
      const c=firstSurface(cm,eye,direction,this.point);
      // A nearby overhang can graze the ray while the reticle is on
      // the far side of the street. Don't identify it at arm's length.
      const home=eye.distanceToSquared(this.point)<9 ? null :
        this.openDoors?.sight(eye,direction,this.point,c) || c?.draftedHome || (c?.houseNumber ? c : null);
      if (home!==this.target) this.clear();
      this.next=age+.08;
      if (!home || !this.target && manual) return;
      if (!this.target) {
        this.target=home;
        if (home.doors) this.labels.set(home,home.name);
        else this.book ??= loadAddressBook().then(book=>{ this.addresses=book; });
      }
      if (glass.noDepth) {
        const surface=this.point.clone().addScaledVector(direction,-.51);
        if (clearView(cm,eye,surface,glass.traffic)) this.visible=true;
        else this.hide();
      }
    }
    const home=this.target;
    if (!home || !this.visible) return;
    this.dwell+=Math.min(dt,.1);
    if (this.dwell<.36 || !home.doors && !this.addresses) return;
    if (!this.labels.has(home)) this.labels.set(home,addressOf(home,this.addresses,cm));
    const address=this.labels.get(home);
    if (!address) return;
    if (!this.shown) this.show(home,address,eye);
    this.lines.material.opacity=.93*THREE.MathUtils.smoothstep(this.dwell,.36,.57);
  }

  checkDepth(renderer,probe,glass) {
    const home=this.target;
    if (this.labels.get(home)==='') return;
    const visit=glass.obscured;
    probe.checkPoint(renderer,home,this.point,home.doors ? 1 : 1.8,visible=>{
      if (visit!==glass.obscured || home!==this.target) return;
      if (visible==null) glass.noDepth=true;
      else if (!visible) this.hide();
      else this.visible=true;
    },null,!!home.doors);
  }

  show(home,address,eye) {
    if (!this.lines) {
      const material=new THREE.MeshBasicNodeMaterial({transparent:true,
        depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,fog:false});
      // A narrow shadow keeps the gold legible against white trim.
      const edge=smoothstep(.5,.85,abs(uv().x));
      material.colorNode=vec4(mix(color(0xffd04d),color(0x352409),edge),edge.mul(-.52).add(1));
      this.lines=new THREE.Mesh(outlineGeometry(home,eye),material);
      this.lines.name='Binocular house outline';
      this.scene.add(this.lines);
    } else if (home!==this.last || !this.lastEye.equals(eye)) {
      this.lines.geometry.dispose();
      this.lines.geometry=outlineGeometry(home,eye);
    }
    this.last=home;
    this.lastEye=eye.clone();
    this.lines.visible=true;
    this.shown=true;
    this.caption.textContent=address;
    if (home.doors) this.note.textContent=home.detail;
    this.root.classList.add('reading-house');
  }

  dispose() {
    this.clear();
    if (this.lines) {
      this.lines.removeFromParent();
      this.lines.geometry.dispose();
      this.lines.material.dispose();
    }
  }
}
