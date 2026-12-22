import { AGILITY as ring } from './dog-park-sites.js';
import { northLine as dirt, southBandemer } from './bandemer-site.js';
import { STADIUM, CONCOURSE, radiiAt, wallTopAt } from './stadium-shape.js';
import { stadiumGround, groundHeight } from './terrain.js';
import { LIFT } from './ground-lifts.js';

export const jumps = {
  id:'air',name:'Air time',many:'jumps',guide:'Clear the obstacle and stick the landing.',
  entries:[
    {id:'jump.hoop',name:'Through the tire',label:'Swift Run',icon:'hoop',
      x:ring.back,z:ring.tire.z-4,place:'Swift Run · Agility course',
      hint:'As a dog, line up with the striped tire at Swift Run. Jump through the opening from either side.'},
    {id:'jump.bmx',name:'The dirt line',label:'Dirt line',icon:'dirt',
      x:southBandemer[0].x,z:southBandemer[0].z,place:'Bandemer Dirt Jumps',
      hint:'Ride the orange BMX east from the Bandemer sign. Clear any crest on the long north line.'},
    {id:'jump.rim',name:'Out of the Big House',label:'Big House',icon:'rim',
      x:STADIUM.cx,z:STADIUM.cz,place:'Michigan Stadium · Midfield',
      hint:'Drive up the stands from midfield. Aim for the gap between the north scoreboard and the suites, then clear the rim.'}
  ]
};

function rim(x,z) {
  const dx = x-STADIUM.cx, dz = z-STADIUM.cz;
  return Math.hypot(dx,dz)-radiiAt(Math.atan2(dz,dx))[1];
}
const onLine = (x,z)=>Math.abs(z-dirt.z-(x-dirt.x)*dirt.slope)<dirt.width;

// The controller has already resolved contacts for this frame. Keep the
// previous position, not an alias to its mutable vector. A clean jump has
// a departure on the approach, an airborne crossing, then a short runout.
export class PassportJumps {
  constructor(book,parks) { this.book=book; this.parks=parks; this.reset(); }
  reset() {
    this.player=this.flight=null;
    this.airborne=false;
  }
  update(dt,cm) {
    const p=cm.getActiveEntity(), {x,y,z}=p.position;
    const dog=cm.activeMode==='dog', car=cm.activeMode==='car';
    const kind=dog?'hoop':car && p.bmx?'bmx':car && !p.bike && !p.train?'rim':null;
    if (!kind || this.book.marks.has('jump.'+kind) || p.tumble || p.fall || p.fallen ||
        p.riding || p.swim || p.immersion>.08) {
      if (this.player) this.reset();
      return;
    }
    const continuous = this.player===p && this.kind===kind && this.ride===p.chassisPivot &&
      dt>0 && dt<.4 && Math.hypot(x-this.x,z-this.z)<1+dt*(dog?18:kind==='bmx'?40:154);
    if (!continuous) this.flight=null;
    else if (p.airborne && !this.airborne) {
      this.flight = p.vy>0 && this.takeoff(kind,x,z);
    }
    const f=this.flight;
    if (f) {
      if (p.airborne && !f.landed) {
        if (kind==='hoop' && (z-ring.tire.z)*f.dir>=0 && (this.z-ring.tire.z)*f.dir<0) {
          // Sample the middle of the body as it passes through the ring.
          const t=(ring.tire.z-this.z)/(z-this.z);
          const dx=this.x+(x-this.x)*t-ring.back;
          const mid=groundHeight(ring.back,ring.tire.z)+LIFT.lawn+ring.tire.base+ring.tire.radius;
          const dy=this.y+(y-this.y)*t+.32-mid;
          f.crossed=Math.hypot(dx,dy)<ring.tire.radius;
        } else if (kind==='bmx' && x>f.crest+1.15 && onLine(x,z)) {
          f.crossed=true;
        } else if (kind==='rim' && !f.crossed && rim(x,z)>=0) {
          const angle=Math.atan2(z-STADIUM.cz,x-STADIUM.cx);
          f.crossed=y>stadiumGround()+wallTopAt(angle)-.1;
        }
      } else if (!p.airborne && f.crossed && this.beyond(kind,f,x,z)) {
        if (!f.landed) { f.landed=true; f.stable=0; }
        else if ((f.stable+=dt)>=.16) {
          const mode=dog?'dog':kind==='bmx'?'cyclist':'car';
          const entry=jumps.entries.find(e=>e.id==='jump.'+kind);
          this.book.stamp(entry.id,mode,entry.place);
          if (kind==='bmx') this.parks.activity(x,z,mode);
          this.flight=null;
        }
      } else this.flight=null;
    }
    this.x=x; this.y=y; this.z=z;
    this.kind=kind; this.ride=p.chassisPivot; this.player=p; this.airborne=!!p.airborne;
  }

  takeoff(kind,x,z) {
    if (kind==='hoop') {
      const gap=ring.tire.z-this.z;
      if (Math.abs(gap)<7 && Math.abs(this.x-ring.back)<1.6 && gap*(z-this.z)>=0)
        return {dir:Math.sign(gap)};
    } else if (kind==='bmx') {
      if (x>this.x && onLine(x,z)) {
        for (const [crest] of dirt.crests) if (Math.abs(x-crest)<1.6 && this.x<crest+.7) return {crest};
      }
    } else if (Math.abs(x-STADIUM.cx)<155 && Math.abs(z-STADIUM.cz)<155) {
      const start=rim(this.x,this.z);
      if (start>=-CONCOURSE-8 && start<.15 && rim(x,z)>start) return {};
    }
    return null;
  }

  beyond(kind,f,x,z) {
    if (kind==='hoop') return (z-ring.tire.z)*f.dir>.24;
    if (kind==='bmx') return x>f.crest+1.6 && onLine(x,z);
    return rim(x,z)>2;
  }
}
