// A moving floor for the player on foot or on paws. Keep the contact in
// vehicle space so a stopped rider follows even a tight turn without
// having to run. Only query the street on takeoff or during a jump.
import { Vector3 } from 'three/webgpu';
import { BODY_SPECS, carLayout } from './cars.js';
import { Vault } from './vault.js';

const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const hoods = new Map();

// carLayout evaluates curved sections. Sample once per body style so
// all of the foot and paw probes can share the same height curve.
function hood(spec) {
  let h = hoods.get(spec);
  if (!h) {
    const body = carLayout(spec).body;
    const rear = spec.cabin.cowl, front = spec.zFront;
    const mid = body((front+rear)*.5);
    h = { rear, front, width: mid.W, dy:mid.yT-mid.yE, heights:[] };
    for (let i=0;i<=12;i++) h.heights.push(body(rear+(front-rear)*i/12).yT);
    hoods.set(spec,h);
  }
  return h;
}

function height(deck,x,z) {
  if (!deck.heights) return deck.floor+.007;
  const f = clamp((z-deck.rear)*12/(deck.front-deck.rear),0,12);
  const i = Math.min(11, Math.floor(f)), h = deck.heights;
  return h[i]+(h[i+1]-h[i])*(f-i)-deck.dy*Math.min(1,(x/deck.width)**4);
}

// cm.entities.car is the last car left by the player, kept out of both
// the parked-car index and the traffic simulation.
class CarFrame {
  read(cm,v) {
    if (!v || v.gone || v.tumble || v.air || v.airborne) return false;
    const own = v === cm.entities.car, traffic = !!v.bodyType;
    const look = own ? cm.carLook : v;
    const spec = BODY_SPECS[traffic ? v.bodyType : look?.kind];
    if (!spec?.cabin || (own && (!v.cockpit || !v.mesh.visible)) ||
        (traffic && (!v.edge || !Number.isFinite(v._gy))) ||
        v.collider?.maxY === -Infinity) return false;
    const p = own ? v.position : v;
    this.x = p.x;
    this.z = p.z;
    this.y = own ? p.y : traffic ? v._gy : v.g+(v.y || 0);
    this.yaw = own ? v.heading : v.yaw+(v.yawOffset || 0);
    this.sn = Math.sin(this.yaw);
    this.cs = Math.cos(this.yaw);
    this.tilt = own ? -v.mesh.rotation.x : traffic ? (v._tp || 0)-(v.pitch || 0) : v.pitch || 0;
    this.bank = own ? -v.mesh.rotation.z : traffic ? (v._tr || 0)-(v.roll || 0) : v.roll || 0;
    this.hood = hood(spec);
    this.bed = look.cargo && look.cargoOn !== false ? null : spec.bed;
    this.car = v;
    return Number.isFinite(this.y) && Math.abs(this.tilt)+Math.abs(this.bank) < .66;
  }
  across(p) { return (p.x-this.x)*this.cs-(p.z-this.z)*this.sn; }
  along(p) { return (p.x-this.x)*this.sn+(p.z-this.z)*this.cs; }
  at(p,x,y,z) {
    p.set(this.x+this.cs*x+this.sn*z,this.y+y,this.z-this.sn*x+this.cs*z);
  }
  top(deck,x,z) { return this.y+height(deck,x,z)+z*this.tilt-x*this.bank; }
}

export function footing(cm,e) {
  return e.footing ??= new Footing(cm,e);
}

class Footing {
  constructor(cm,e) {
    this.cm = cm;
    this.actor = e;
    this.dog = e.type === 'dog';
    this.frame = new CarFrame();
    this.probe = new CarFrame();
    this.point = new Vector3();
    this.pathProbe = new Vector3();
    this.vault = new Vault();
    this.reset();
  }

  reset() {
    this.support = this.over = this.deck = this.block = this.car = null;
    this.vault.active = false;
    this.dx = this.dz = this.vx = this.vz = this.coastX = this.coastZ = 0;
    this.floor = -Infinity;
    this.hold = false;
    this.limit = Infinity;
    if (this.dog) this.actor.rig.play.vault = null;
    else this.actor.takeoff = 0;
  }

  get riding() { return this.support || this.vault.active; }
  get traffic() { return this.cm.traffic?.vehicles ?? this.cm.dog?.traffic?.vehicles; }
  get skip() { return this.over?.collider || this.over; }

  surface(x,z) {
    if (!this.support) return -Infinity;
    const f = this.frame, dx = x-f.x, dz = z-f.z;
    const u = f.cs*dx-f.sn*dz, v = f.sn*dx+f.cs*dz;
    if (Math.abs(u)>this.deck.width+.2 || v<this.deck.rear-.22 || v>this.deck.front+.22) return -Infinity;
    return f.top(this.deck,u,v);
  }

  // Try a short climb when facing an edge within reach. For a running
  // jump from farther out only add the lift needed to clear that lip.
  leap(normal,gravity) {
    const e = this.actor, p = e.position, cm = this.cm;
    if (this.support) {
      if (this.dog) this.release();
      return normal;
    }
    this.reach = Infinity;
    this.lift = 0;
    this.range = Math.min(5.25,Math.max(2.75,.69*Math.abs(e.speed)));
    this.runUp = Infinity;
    const list = cm.nearColliders(p.x,p.z,this.range+.8,false);
    for (let i=0;i<list.length;i++) {
      const c = list[i];
      if (c.parked) this.vehicle(c.parked,true);
      else if (c.dogFence || (c.yardFence && !c.hedge) || c.knock?.kind === 'fence' ||
               c.knock?.kind === 'poolfence') this.fence(c);
    }
    this.cars(true);
    if (this.reach < Infinity && this.clear()) {
      this.vault.start(e,this.point,this.lip,this.edge,this.dog);
      if (this.car) this.vault.carYaw = this.frame.yaw;
      this.over = this.car;
      this.hold = true;
      e.speed = 0;
      this.releaseLead();
      return 0;
    }
    const velocity = Math.max(normal,Math.sqrt(2*gravity*this.lift));
    // Shorten a running stride for the actual flight time, so the
    // runner clears the lip before reaching the truck, then lands
    // inside it without running all the way through to the cab.
    if (this.lift && this.runUp<Infinity) {
      const crossing = (this.dog ? 0 : .09)+velocity/gravity+Math.sqrt(.63/gravity);
      this.limit = (this.runUp+.76)/crossing;
    }
    return velocity;
  }

  cars(takeoff) {
    this.vehicle(this.cm.entities.car,takeoff);
    const all = this.traffic;
    if (!all) return;
    const p = this.actor.position, radius = takeoff ? this.range+3.2 : 5;
    for (let i=0;i<all.length;i++) {
      const v = all[i];
      if (v?.edge && Math.abs(v.x-p.x)<radius && Math.abs(v.z-p.z)<radius) this.vehicle(v,takeoff);
    }
  }

  fence(c) {
    const o = c.obb, e = this.actor, p = e.position, h = c.maxY-p.y;
    if (!o || c.knock?.down || h < .65 || h > (this.dog ? 1.59 : 1.92) || Math.min(o.hx,o.hz)>.17) return;
    const dx = p.x-o.cx, dz = p.z-o.cz;
    let nx = o.hx<o.hz ? o.cs : o.sn, nz = o.hx<o.hz ? -o.sn : o.cs;
    const dot = dx*nx+dz*nz, gap = Math.abs(dot);
    if (dot>0) { nx = -nx; nz = -nz; }
    if (gap>1.25 || gap>=this.reach || nx*Math.sin(e.heading)+nz*Math.cos(e.heading)<.63 ||
        Math.abs(dx*nz-dz*nx)>Math.max(o.hx,o.hz)-.04) return;
    this.reach = gap;
    this.block = c;
    this.car = null;
    this.lip = c.maxY;
    this.edge = gap;
    const span = gap+(this.dog ? .99 : .87);
    const x = p.x+nx*span, z = p.z+nz*span;
    this.point.set(x,this.cm.getGroundHeight(x,z,'person',p.y,true),z);
    this.target = null;
  }
  vehicle(v,takeoff) {
    const f = this.probe, e = this.actor, p = e.position;
    if (!f.read(this.cm,v) || Math.abs(p.y-f.y)>3) return;
    const x = f.across(p), z = f.along(p);
    const d = z<0 ? f.bed : f.hood;
    if (!d) return;
    const bed = d === f.bed;
    if (takeoff) {
      // Side rail, front bumper or tailgate. Never vault through glass.
      const lipX = bed ? d.width+.15 : d.width-.04;
      const edge = bed ? d.rear-.075 : d.front-.09;
      const past = bed ? edge-z : z-edge, side = Math.abs(x)-lipX;
      const gap = Math.max(past,side);
      const a = e.heading-f.yaw, sx = Math.sin(a), sz = Math.cos(a);
      if (gap<-.08 || gap>this.range || (bed ? z>d.front+.08 : z<d.rear-.08) ||
          (side > past ? -Math.sign(x)*sx : bed ? sz : -sz)<.45) return;
      const u = clamp(x,-d.width+.39,d.width-.39);
      const k = Math.min(.54,(d.front-d.rear)*.46);
      const w = clamp(z,d.rear+k,d.front-k);
      const y = f.top(d,u,w), lip = y+(bed ? d.rail-d.floor : 0);
      if (lip<p.y+.27 || lip>p.y+1.86) return;
      if (gap<this.runUp) {
        this.runUp = gap;
        this.lift = lip-p.y+.35;
      }
      if (gap>1.23 || gap>=this.reach || Math.abs(v.speed || 0)>5.7 ||
          (!bed && Math.abs(e.speed)>3.9 && gap>.65)) return;
      this.reach = gap;
      this.car = v;
      this.block = v.collider || v;
      this.target = d;
      this.lip = lip;
      f.at(this.point,u,y-f.y,w);
      this.edge = Math.max(.16,Math.hypot(x-u,z-w)*clamp(gap/(gap+(side>past ? lipX-Math.abs(u) : Math.abs(w-edge))),.15,.82));
      this.frame.read(this.cm,v);
      this.u = u;
      this.w = w;
      return;
    }

    const margin = this.dog ? e.radius+.055 : .52;
    if (Math.abs(x)>d.width+margin+.15 || z<d.rear-(bed ? margin+.13 : 0) ||
        z>d.front+(bed ? 0 : margin)) return;
    const y = f.top(d,x,z);
    if (p.y < y-.075 || (bed && p.y < y+d.rail-d.floor-.07 &&
         (Math.abs(x)>d.width || z<d.rear || z>d.front))) return;
    if (Math.abs(x)>d.width-.025 || z<d.rear+.03 || z>d.front-.03) {
      if (!this.over) this.over = v;
      return;
    }
    if (y<=this.floor) return;
    this.floor = y;
    this.over = v;
    this.deck = d;
    this.frame.read(this.cm,v);
  }

  clear() {
    const e = this.actor, p = this.point;
    if (!this.car && (Math.abs(p.y-e.position.y)>.65 || this.cm.openWater?.(p.x,p.z,.22))) return false;
    const r = this.dog ? e.radius : .45, h = this.dog ? .88 : 1.86;
    if (this.cm.dogContact(p,r,h,true,this.block)) return false;
    // The animation moves us past the normal walking contacts. Sweep
    // the approach and descent too, ignoring only the rail we grabbed.
    const a = e.position, q = this.pathProbe;
    const span = Math.hypot(p.x-a.x,p.z-a.z);
    const n = Math.ceil(span / Math.min(.38,1.6*r));
    const lift = Math.max(0,this.lip-(a.y+p.y)*.5-(this.dog ? 0 : .37));
    for (let i=1;i<n;i++) {
      const t = i/n;
      q.lerpVectors(a,p,t);
      q.y += 4*t*(1-t)*lift;
      if (this.cm.dogContact(q,r,h,true,this.block)) return false;
    }
    const list = this.traffic;
    if (list) for (let i=0;i<list.length;i++) {
      const v = list[i];
      if (!v?.edge || v===this.car || Math.abs(v._gy-p.y)>2.4) continue;
      const dx = p.x-v.x, dz = p.z-v.z;
      if (Math.abs(dx)>12 || Math.abs(dz)>12) continue;
      const sn = Math.sin(v.yaw), cs = Math.cos(v.yaw);
      if (Math.abs(dx*sn+dz*cs)<v.half+r && Math.abs(dx*cs-dz*sn)<v.halfWidth+r) return false;
    }
    return true;
  }

  releaseLead() {
    if (this.dog && this.actor.nose.trace) this.actor.nose.clear();
    const o = this.cm.dog?.owner;
    if (o && !o.playing && this.cm.dog.active) {
      if (!o.loose) o.change('loose',true);
      o.clip = 0;
    }
  }

  land() {
    this.coastX = this.coastZ = 0;
    this.limit = Infinity;
    if (!this.over || !Number.isFinite(this.floor) || this.actor.position.y > this.floor+.08) return;
    const e = this.actor;
    this.support = this.over;
    this.u = this.frame.across(e.position);
    this.w = this.frame.along(e.position);
    this.hold = !!this.cm.keys.forward;
    e.speed = 0;
    this.releaseLead();
    this.confine();
  }

  release() {
    this.limit = Infinity;
    this.coastX = clamp(this.vx,-19,19);
    this.coastZ = clamp(this.vz,-19,19);
    this.support = this.over = null;
    this.floor = -Infinity;
    this.hold = false;
  }

  // The cabin and bed walls keep a standing rider in. A step past the
  // bumper or fender starts a fall. Space can clear a rail in either direction.
  confine() {
    const f = this.frame, p = this.actor.position, d = this.deck;
    const x = f.across(p), z = f.along(p);
    if (d === f.bed) {
      this.u = clamp(x,.31-d.width,d.width-.31);
      this.w = clamp(z,d.rear+.31,d.front-.31);
    } else {
      if (Math.abs(x)>d.width-.015 || z>d.front-.05) {
        this.release();
        return;
      }
      this.u = x;
      this.w = Math.max(z,d.rear+.24);
    }
    this.floor = f.top(d,this.u,this.w);
    f.at(p,this.u,this.floor-f.y,this.w);
  }

  step(airborne) {
    if (this.support) {
      this.confine();
      return;
    }
    this.over = null;
    this.floor = -Infinity;
    if (!airborne) return;
    const p = this.actor.position;
    const list = this.cm.nearColliders(p.x,p.z,1,false);
    for (let i=0;i<list.length;i++) if (list[i].parked) this.vehicle(list[i].parked,false);
    this.cars(false);
  }
  // Called before movement and again when the street traffic has advanced.
  // Move planted feet with the vehicle so the gait sees only local steps.
  carry(dt) {
    const e = this.actor, p = e.position, f = this.frame, v = this.support || this.over;
    if (!v || !this.riding) return;
    const x = p.x, y = p.y, z = p.z, yaw = f.yaw, ax = f.x, az = f.z;
    const old = this.support ? this.deck : this.target;
    if (!f.read(this.cm,v) || (old!==f.hood && old!==f.bed) ||
        Math.hypot(f.x-ax,f.z-az)>Math.max(3.5,dt*49) || Math.abs(wrap(f.yaw-yaw))>.85) {
      this.reset();
      if (this.dog) e.airborne = true;
      else e.jumping = true;
      return;
    }
    const turn = wrap(f.yaw-yaw);
    if (this.vault.active) {
      this.vault.follow(f,this.u,this.w,f.top(old,this.u,this.w));
      this.vault.pose(e);
    } else {
      const h = this.floor = f.top(old,this.u,this.w);
      f.at(p,this.u,h-f.y,this.w);
      e.heading += turn;
    }
    const dx = p.x-x, dz = p.z-z, dy = p.y-y;
    this.dx += dx; this.dz += dz;
    if (dt>0 && (!!v.bodyType === this.late)) {
      this.vx = dx/dt; this.vz = dz/dt;
    }
    const rig = e.rig;
    if (!rig || (!dx && !dy && !dz && !turn) || this.vault.active) return;
    const sn = Math.sin(turn), cs = Math.cos(turn);
    rig.x += dx; rig.z += dz; rig.yaw += turn;
    if (this.dog) {
      rig.play.base = p.y;
      rig.baseline += dy;
      for (let i=0;i<4;i++) {
        const a = rig.paws[i].p, u = a.x-x, w = a.z-z;
        a.set(p.x+cs*u+sn*w,a.y+dy,p.z-sn*u+cs*w);
      }
    } else if (rig.placed) {
      rig.pelvisY += dy; rig.standY += dy; rig.basePelvisY += dy;
      for (let i=0;i<2;i++) {
        const a = rig.feet[i], u = a.px-x, w = a.pz-z;
        a.px = p.x+cs*u+sn*w; a.pz = p.z-sn*u+cs*w;
        a.py += dy; a.lground += dy; a.yaw += turn;
        a.ax += dx; a.ay += dy; a.az += dz;
      }
    }
  }

  begin(dt) {
    this.dx = this.dz = 0;
    this.late = false;
    if (!this.cm.keys.forward || this.cm.keys.backward) this.hold = false;
    if (this.riding) this.carry(dt);
    if (!this.vault.active) return false;
    const e = this.actor, a = this.vault;
    if (a.t>=1) {
      a.active = false;
      if (this.dog) e.rig.play.vault = null;
      if (!this.support) this.hold = false;
      return false;
    }
    a.t = Math.min(1,a.t+dt/a.duration);
    a.pose(e);
    e.speed = 0;
    if (this.dog) {
      e.vy = 0; e.airborne = a.t<1;
      e.rig.play.vault = a;
    } else {
      e.jumping = a.t<1; e.grounded = !e.jumping;
      e.jumpPrep = e.verticalVel = 0;
    }
    if (a.t>=1 && this.car) {
      this.deck = this.target;
      this.floor = e.position.y;
      this.land();
    }
    return true;
  }

  afterTraffic(dt,focus) {
    this.late = true;
    this.carry(dt);
    const e = this.actor;
    if (this.dog) e.poseOnCar();
    else {
      e.mesh.position.copy(e.position);
      this.cm.poseCharacters(dt,focus);
    }
  }
}
