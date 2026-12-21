// A moving floor for the player on foot or on paws. Keep the contact in
// vehicle space so a stopped rider follows even a tight turn without
// having to run. Only query the street on takeoff or during a jump.
import { Vector3 } from 'three/webgpu';
import { BODY_SPECS, carLayout } from './cars.js';
import { Vault } from './vault.js';
import { ROLLBACK, rollbackHeight } from './trailers.js';

const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const hoods = new Map();
const ramp = {rear:ROLLBACK.profile[0][0], front:ROLLBACK.profile.at(-1)[0], width:ROLLBACK.bedW/2};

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
  if (deck === ramp) return rollbackHeight(clamp(z,ramp.rear,ramp.front));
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
    const kind = traffic ? v.bodyType : look?.kind;
    const truck = (own ? v.special : kind) === 'rollback';
    const spec = BODY_SPECS[kind];
    if ((!truck && !spec?.cabin) || (own && ((!truck && !v.cockpit) || !v.mesh.visible)) ||
        (traffic && (!v.edge || !Number.isFinite(v._gy))) ||
        v.collider?.maxY === -Infinity) return false;
    const p = own ? v.position : v;
    this.x = p.x;
    this.z = p.z;
    this.y = traffic ? v._gy : own || truck ? p.y : v.g+(v.y || 0);
    this.yaw = own ? v.heading : v.yaw+(v.yawOffset || 0);
    this.sn = Math.sin(this.yaw);
    this.cs = Math.cos(this.yaw);
    this.tilt = own ? -v.mesh.rotation.x : traffic ? (v._tp || 0)-(v.pitch || 0) : v.pitch || 0;
    this.bank = own ? -v.mesh.rotation.z : traffic ? (v._tr || 0)-(v.roll || 0) : v.roll || 0;
    if (truck) this.tilt = Math.sin(this.tilt);
    this.hood = truck ? ramp : hood(spec);
    this.bed = truck || (look.cargo && look.cargoOn !== false) ? null : spec.bed;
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

// Keep the same leash, hand and paws during a climb. The second rider
// has independent ground probes and a staggered takeoff, but shares the
// driver's moving frame of reference. A fence is never a shared floor.
export function followOntoCar(game,dt) {
  const o = game.owner, h = o.human, cm = game.cm;
  const lead = game.following ? h.footing : game.footing;
  const mate = game.following ? game : h;
  if (mate.footing?.drop) return mate.footing.jumpDown(dt,lead);
  if (!o.led || game.park || game.fetch.busy || (!lead?.over && !mate.footing?.riding)) return false;
  const step = footing(cm,mate);
  if (!lead?.riding || !lead.over || (step.riding && step.over !== lead.over)) {
    if (!step.riding) return false;
    return step.jumpDown(dt,lead);
  }
  if (lead.deck===ramp && lead.support && !step.vault.active) {
    if (step.walkRamp(lead,dt)) {
      h.rig.leash = o.side;
      game.rig.play.scramble = o.effort = o.pose.brace = 0;
      if (mate===h) {
        // The dog can outsprint its handler. Keep the usual lead length
        // and refresh the planted paws if the hand checked the stride.
        o.constrain(Math.sin(game.heading),Math.cos(game.heading),dt);
        lead.confine();
        cm.groundShadow(h,mate.position.y);
      } else game.rig.play.tension = 0;
      return true;
    }
    if (o.distance<=2.8) return false;
    step.reset();
    o.change('loose',true);
    o.clip = 0;
    return false;
  }
  if (!step.riding && !step.join(lead,dt)) {
    // A low ceiling or a wall can leave room for just the dog. Don't
    // pull the other rider through it, or stretch a lead down the block.
    if (o.distance>2.8) {
      o.change('loose',true);
      o.clip = 0;
      return false;
    }
    mate.speed = 0;
  }
  if (step.riding) {
    step.begin(dt);
    if (step.support && !step.vault.active) {
      const f = step.frame;
      const yaw = lead.actor.heading + (step.dog ? 0 : .26*Math.sign(lead.u-step.u));
      mate.heading += wrap(yaw-mate.heading)*(1-Math.exp(-dt*6));
      // Make room as the player walks around on the hood.
      const edge = step.deck.width-.31;
      const side = step.u<lead.u ? -1 : 1;
      const goal = clamp(lead.u+side*.73,-edge,edge);
      step.u += clamp(goal-step.u,-dt,dt);
      step.floor = f.top(step.deck,step.u,step.w);
      f.at(mate.position,step.u,step.floor-f.y,step.w);
    }
  }
  h.rig.leash = o.side;
  game.rig.play.tension = game.rig.play.scramble = o.effort = o.pose.brace = 0;
  if (mate===h) cm.groundShadow(h,step.support ? step.floor : cm.getGroundHeight(h.position.x,h.position.z,'person',h.position.y,true));
  return true;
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
    this.support = this.over = this.deck = this.block = this.car = this.drop = null;
    this.vault.active = false;
    this.dx = this.dz = this.vx = this.vz = this.coastX = this.coastZ = 0;
    this.floor = -Infinity;
    this.hold = this.rampAhead = false;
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
      else if (c.picnic && !c.knock?.down && !c.knock?.loose) {
        // A park table can stand on a raised pad above the walking
        // surface. Give a facing jump enough time to get past its lip,
        // including a start right against the bench. Keep full stride.
        const {cx,cz,cs,sn,hx,hz} = c.obb;
        const dx = p.x + Math.sin(e.heading)*1.25-cx;
        const dz = p.z + Math.cos(e.heading)*1.25-cz;
        const rise = c.maxY-p.y;
        if (rise>0 && rise<1.22 && Math.abs(dx*cs-dz*sn)<hx && Math.abs(dx*sn+dz*cs)<hz) {
          this.lift = Math.max(this.lift,rise+.26);
        }
      } else if (c.dogFence || (c.yardFence && !c.hedge) || c.knock?.kind === 'fence' ||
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
    if (!f.read(this.cm,v) || f.hood===ramp || Math.abs(p.y-f.y)>3) return;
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
      // Leave the near side to the partner climbing just behind us.
      const game = this.cm.dog;
      const mate = game?.active && game.owner.led ? (this.dog ? game.owner.human : game) : null;
      const u = mate ? (f.across(mate.position)>0 ? -1 : 1)*Math.min(.42,d.width-.31)
        : clamp(x,-d.width+.39,d.width-.39);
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

  // The other end of the leash can follow on the same incline, without
  // doing a pickup-bed vault or standing still as the player runs ahead.
  walkRamp(lead,dt) {
    const f = lead.frame, e = this.actor, p = e.position;
    this.begin(dt);
    const x = f.across(p), z = f.along(p);
    const side = x<lead.u ? -1 : 1, edge = ramp.width-.25;
    const u = clamp(lead.u+.76*side,-edge,edge);
    const w = lead.w-.63;
    const distance = Math.hypot(u-x,w-z);
    const stride = Math.min(distance,dt*(this.dog ? 11.8 : 8.2));
    const t = distance ? stride/distance : 0;
    const q = this.pathProbe;
    f.at(q,x+(u-x)*t,0,z+(w-z)*t);
    const over = f.along(q)>=ramp.rear && Math.abs(f.across(q))<=ramp.width;
    q.y = over ? f.top(ramp,f.across(q),f.along(q)) : this.cm.getGroundHeight(q.x,q.z,'person',p.y,true);
    if (Math.abs(q.y-p.y)>.42 || this.cm.dogContact(q,this.dog ? e.radius : .26,this.dog ? .8 : 1.74,true,lead.over)) return false;
    const heading = distance>.1 ? Math.atan2(q.x-p.x,q.z-p.z) : lead.actor.heading;
    e.heading += wrap(heading-e.heading)*(1-Math.exp(-dt*11));
    e.speed = dt ? stride/dt : 0;
    p.copy(q);
    if (this.support) this.confine();
    else if (over) this.onRamp(lead.over,false);
    return true;
  }

  // Aim beside the player, on the same side of the windshield. Walk
  // the extra distance to the lip before planting hands or front paws.
  join(lead,dt) {
    const e = this.actor, p = e.position, d = lead.support ? lead.deck : lead.target;
    const f = this.frame;
    if (!f.read(this.cm,lead.over) || !d) return false;
    const bed = d === f.bed, x = f.across(p), z = f.along(p);
    const side = Math.abs(lead.u)>.15 ? -Math.sign(lead.u) : x<lead.u ? -1 : 1;
    const u = side*(d.width-.31), w = clamp(lead.w,d.rear+.32,d.front-.32);
    const y = f.top(d,u,w), lip = y+(bed ? d.rail-d.floor : 0);
    if (lip-p.y>1.92 || lip-p.y<.1 || (bed ? z>d.front+.56 : z<d.rear-.56)) return false;
    const distance = Math.hypot(x-u,z-w);
    if (distance>4.64) return false;
    this.car = lead.over;
    this.block = this.car.collider || this.car;
    this.lip = lip;
    f.at(this.point,u,y-f.y,w);
    if (!this.clear()) return false;
    if (distance>2.22) {
      const delta = Math.min(6.1*dt,distance-1.65);
      e.heading += wrap(Math.atan2(this.point.x-p.x,this.point.z-p.z)-e.heading)*(1-Math.exp(-dt*15));
      const q = this.pathProbe.lerpVectors(p,this.point,delta/distance);
      q.y = this.cm.getGroundHeight(q.x,q.z,'person',p.y,true);
      if (Math.abs(q.y-p.y)>.46 || this.cm.dogContact(q,this.dog ? e.radius : .26,this.dog ? .8 : 1.74,true)) return false;
      p.copy(q);
      e.speed = dt>0 ? delta/dt : 0;
      return true;
    }
    this.target = d;
    this.u = u; this.w = w;
    const lipX = d.width+(bed ? .15 : -.04), lipZ = bed ? d.rear-.075 : d.front-.09;
    const t = Math.max((Math.abs(x)-lipX)/Math.max(.1,Math.abs(x)-side*u),
      (bed ? lipZ-z : z-lipZ)/Math.max(.1,Math.abs(z-w)));
    this.vault.start(e,this.point,lip,distance*clamp(t,.13,.82),this.dog);
    this.vault.carYaw = f.yaw;
    this.over = this.car;
    e.speed = 0;
    return true;
  }

  // Leave by the open edge, carrying momentum into the hop. A separate
  // arc keeps the follower off the street until clear of the bumper.
  jumpDown(dt,lead) {
    const e = this.actor, p = e.position, f = this.frame;
    if (!this.drop) {
      const d = this.deck || this.target, bed = d===f.bed;
      const side = this.u<0 ? -1 : 1;
      const speedX = clamp(this.vx,-19,19), speedZ = clamp(this.vz,-19,19);
      this.car = this.over;
      this.block = this.skip;
      this.lip = p.y+.75;
      const from = p.clone(), to = this.point;
      const tail = bed || (d===ramp && this.w<d.rear+1.7);
      for (const path of d===ramp && !tail ? [1,-1] : [0,1,-1]) {
        const u = path ? side*path*(d.width+.65) : this.u;
        const w = path ? this.w : tail ? d.rear-.9 : d.front+.84;
        f.at(to,u,0,w);
        to.x += .51*speedX; to.z += .51*speedZ;
        to.y = this.cm.getGroundHeight(to.x,to.z,'person',f.y,true);
        if (this.clear()) break;
        // Confined on all three sides, stay on this side of the wall
        // and let normal contacts push clear as we touch the ground.
        if (path===-1) {
          to.copy(from);
          to.y = this.cm.getGroundHeight(to.x,to.z,'person',f.y,true);
        }
      }
      this.reset();
      this.drop = {from,t:0};
    }
    const a = this.drop, to = this.point;
    a.t += dt/.51;
    const t = Math.min(1,a.t);
    p.lerpVectors(a.from,to,t);
    p.y += 4*t*(1-t)*.75;
    e.heading += wrap(Math.atan2(to.x-a.from.x,to.z-a.from.z)-e.heading)*(1-Math.exp(-dt*10));
    e.speed = 0;
    if (this.dog) {
      e.rig.play.air = Math.sin(Math.PI*t);
      e.airborne = t<1; e.vy = 0;
    } else {
      e.jumping = t<1; e.grounded = !e.jumping; e.verticalVel = 0;
      this.cm.groundShadow(e,to.y);
    }
    // Don't let the leash's ordinary vertical-distance check fire on
    // the few frames when the dog has landed and the human is still up.
    if (t===1 && !(this.dog && lead?.actor.jumping && a.t<1.55)) {
      this.drop = null;
      this.cm.dogContact(p,this.dog ? e.radius : .25,this.dog ? .8 : 1.72);
    }
    return true;
  }

  releaseLead() {
    if (this.dog && this.actor.nose.trace) this.actor.nose.clear();
    const o = this.cm.dog?.owner;
    if (this.over && o?.led) return;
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
    if (this.deck===ramp) return;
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
    if (d === ramp) {
      if (Math.abs(x)>d.width || z<d.rear || z>d.front || p.y>f.top(d,x,z)+.34) {
        this.release();
        return;
      }
      this.u = x;
      this.w = z;
    } else if (d === f.bed) {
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

  // Walk straight onto the low end, including the last fraction of a
  // stride when the body radius touches the bumper before the feet do.
  onRamp(v,airborne) {
    const f = this.probe, p = this.actor.position, at = v.position || v;
    const range = this.dog ? 13 : 7;
    if (Math.abs(at.x-p.x)>range || Math.abs(at.z-p.z)>range || !f.read(this.cm,v) || f.hood!==ramp) return false;
    const x = f.across(p), z = f.along(p);
    // A dog can catch a scent on either verge. Don't pull it off course
    // when its current heading would take it onto the narrow tail.
    if (this.dog && z>=ramp.rear-6 && z<=ramp.rear && Math.abs(p.y-f.y)<1.45) {
      const angle = this.actor.heading-f.yaw;
      if (Math.cos(angle)>.86 && Math.abs(x+(ramp.rear-z)*Math.tan(angle))<ramp.width) this.rampAhead = true;
    }
    if (Math.abs(x)>ramp.width || z<ramp.rear-.65 || z>ramp.front) return false;
    const y = f.top(ramp,x,z);
    if (p.y<y-(airborne ? .09 : .42)) return false;
    this.over = v;
    if (z>=ramp.rear) {
      this.frame.read(this.cm,v);
      this.deck = ramp;
      this.floor = y;
      if (!airborne && p.y<=y+.32) this.land();
    }
    return true;
  }

  step(airborne) {
    this.rampAhead = false;
    if (this.support) {
      this.confine();
      return;
    }
    this.over = null;
    this.floor = -Infinity;
    const c = this.cm.entities.car;
    if (c?.special==='rollback' && this.onRamp(c,airborne)) return;
    const parked = this.cm.truckRigs?.rollbacks;
    if (parked) for (const v of parked) if (this.onRamp(v,airborne)) return;
    const moving = this.cm.traffic?.rollbacks?.();
    if (moving) for (const v of moving) if (v.car && this.onRamp(v.car,airborne)) return;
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
    const dog = this.cm.dog, human = this.cm.entities.person;
    const other = this.dog ? human.footing : dog?.footing;
    const together = other?.riding && other.over === this.over;
    if (together) {
      other.late = true;
      other.carry(dt);
    }
    if (this.dog || together) dog.poseOnCar();
    if (!this.dog || together) {
      human.mesh.position.copy(human.position);
      this.cm.poseCharacters(dt,focus);
    }
  }
}
