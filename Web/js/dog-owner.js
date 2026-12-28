// One human throughout the walk, the chase and the drive. Use the existing
// person skeleton, including its planted feet and the hand holding the lead.
import { Vector3 } from 'three/webgpu';
import { waterLevel, riverDepth } from './terrain.js';
import { stairSpeed } from './step-contact.js';
import { besideLog } from './allmendinger-site.js';
import { dogParkAt, nearDogPark, GATE_HALF, GATE_DEPTH } from './dog-park-sites.js';

const LINE = 2.8;
const SAMPLES = 1024;
const wrap = a => a - 2*Math.PI*Math.round(a/(2*Math.PI));
const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));

function humanPose() {
  return { brace: 0, wave: 0, kneel: 0, toss: 0, hold: 0, pat: 0, target: null };
}

// A circular trail of safe positions for the two runners. When you round
// a corner, they follow the path around the obstruction, not through it.
export class ScentTrail {
  constructor(cm) {
    this.cm = cm;
    this.x = new Float32Array(SAMPLES);
    this.y = new Float32Array(SAMPLES);
    this.z = new Float32Array(SAMPLES);
    this.end = 0;
    this.at = new Vector3();
    this.sample = new Vector3();
  }

  record(p) {
    const i = (this.end-1) & (SAMPLES-1);
    if (this.end && (p.x-this.x[i])**2+(p.z-this.z[i])**2 < .35**2) return;
    const j = this.end++ & (SAMPLES-1);
    this.x[j] = p.x; this.y[j] = p.y; this.z[j] = p.z;
  }

  read(index) {
    const j = index & (SAMPLES-1);
    return this.at.set(this.x[j], this.y[j], this.z[j]);
  }

  // On a winding flight, steering at the current heading would
  // swing the trailing walker off the steps at each bend. Trace a
  // leash length back through the dog's actual path instead.
  behind(p, distance, out, blend) {
    let x = p.x, z = p.z;
    const start = Math.max(0, this.end-SAMPLES);
    for (let i = this.end-1; i >= start; i--) {
      const q = this.read(i);
      const dx = q.x-x, dz = q.z-z, span = Math.hypot(dx,dz);
      if (span > 2) return; // a new spawn, not a continuous walk
      if (span >= distance) {
        out.x += (x+dx*distance/span-out.x)*blend;
        out.z += (z+dz*distance/span-out.z)*blend;
        return;
      }
      x = q.x; z = q.z;
      distance -= span;
    }
  }

  clear(pos, to, radius, ignore = null) {
    const len = Math.hypot(to.x-pos.x, to.z-pos.z);
    for (let d = .3; d < len; d += .46) {
      this.sample.lerpVectors(pos, to, d/len);
      if (this.cm.dogContact(this.sample, radius, 1.5, true, ignore)) return false;
    }
    return true;
  }

  follow(runner, target, dt) {
    const pos = runner.position;
    runner.sampleIn -= dt;
    if (runner.sampleIn <= 0) {
      runner.sampleIn = .17;
      let n = Math.max(0, this.end-SAMPLES, runner.from);
      if (pos.distanceToSquared(target) < 11*11 && this.clear(pos, target, .19)) {
        runner.direct = true;
        runner.from = this.end-1;
        return target;
      }
      runner.direct = false;
      // Find the closest part of the trail ahead; a little lookahead
      // lets a runner cut across an opening and clear the corner cleanly.
      let best = Infinity, first = n;
      for (let i = n; i < this.end; i++) {
        const d = pos.distanceToSquared(this.read(i));
        if (d < best) { best = d; first = i; }
      }
      for (let j = Math.min(this.end-1, first+7); j > first; j--) {
        if (this.clear(pos, this.read(j), .22)) { first = j; break; }
      }
      runner.from = first;
    }
    if (runner.direct || !this.end) return target;
    while (runner.from < this.end-1 && pos.distanceToSquared(this.read(runner.from)) < .54) runner.from++;
    return this.read(runner.from);
  }
}

export class DogOwner {
  constructor(game) {
    this.game = game;
    this.cm = game.cm;
    this.human = game.cm.entities.person;
    this.position = this.human.position;
    this.pose = humanPose();
    this.hand = new Vector3();
    this.end = new Vector3();
    this.goal = new Vector3();
    this.state = 'park';
    this.t = this.age = this.speed = this.effort = this.clip = 0;
  }

  // Try behind the lead shoulder first (the opposite side to the
  // camera). Reject a destination if the lead would cross a barrier.
  landing(p,heading) {
    const park = dogParkAt(p.x,p.z);
    for (let i = 0; i < 16; i++) {
      const angle = heading + (i&1 ? -this.side : this.side) * (.63 + ((i&7)>>1)*Math.PI/4);
      const d = i < 8 ? 1.54 : .99;
      const x = p.x-Math.sin(angle)*d, z = p.z-Math.cos(angle)*d;
      const y = this.cm.getGroundHeight(x,z,'person',p.y,true);
      if (dogParkAt(x,z) !== park || Math.abs(y-p.y) > .65 || this.cm.openWater(x,z,.19,y)) continue;
      this.goal.set(x,y,z);
      if (!this.cm.dogContact(this.goal,.3,1.74,true) && this.game.trail.clear(p,this.goal,.22)) return true;
    }
    return false;
  }

  start(keepMotion = false) {
    const p = this.human;
    if (!keepMotion) {
      p.speed = p.verticalVel = p.jumpPrep = 0;
      p.rig.placed = p.jumping = p.swimming = false;
    }
    p.rig.pet = this.pose;
    p.rig.leash = 0;
    this.pose.target = null;
    this.pose.brace = this.pose.wave = this.pose.pat = this.pose.hold = this.pose.toss = this.pose.kneel = 0;
    this.age = this.effort = this.speed = this.clip = 0;
    this.state = 'park';
    this.change('park');
  }

  // After a glide, walk up and fasten the lead at the collar. Keep
  // ordinary falls and bike crashes free to end in a running chase.
  afterLanding(deployed = false) {
    const wet = this.human.swimming;
    this.start();
    this.human.swimming = wet;
    if (this.game.park) return;
    if (deployed) this.change('approach');
    else this.change(this.distance < 2.65 && this.canReach() ? 'led' : 'loose');
  }

  stop() {
    this.human.rig.pet = null;
    this.human.rig.leash = 0;
    this.human.rig.placed = false;
    if (!this.game.following) {
      this.human.speed = 0;
      this.human.swimming = false;
    }
    this.game.rig.play.end = null;
    this.clip = 0;
  }

  get side() { return this.game.walk?.side ?? -1; }
  get loose() { return this.state === 'loose' || this.state === 'slip'; }
  get fastening() { return this.state === 'approach' || this.state === 'clip'; }
  get led() { return this.state === 'led'; }
  get playing() { return this.state === 'park' || this.state === 'fetch'; }
  get distance() {
    const a = this.position, b = this.game.position;
    return Math.hypot(a.x-b.x, a.z-b.z);
  }

  change(state, quiet = false) {
    if (this.state === 'clip') {
      this.pose.target = null;
      this.pose.kneel = this.pose.pat = 0;
      this.clip = 0;
    }
    this.t = 0;
    this.state = state;
    this.from = Math.max(0, this.game.trail.end-14);
    this.direct = true;
    this.sampleIn = 0;
    if (this.playing) {
      this.clip = 0;
      this.game.rig.play.slip = this.game.rig.play.tension = this.effort = 0;
    }
    if (state === 'led') this.clip = 1;
    if (state === 'loose' && !quiet) {
      this.game.sound('whistle', this.position, 1);
      if (this.game.controlling) this.game.notice('Your human is calling!', 1.45);
    }
  }

  // A greeting distance alone would let a hand reach through a panel.
  canReach() {
    return !this.game.airborne && this.game.trail.clear(this.position, this.game.position, .245);
  }

  // Both control modes use the same reach, hand target and timing.
  // Wait for dry footing and an unobstructed path to the collar.
  fasten(distance, ready) {
    const g = this.game, h = this.human;
    if (this.state !== 'clip' && distance >= (g.following ? .86 : 1.1)) return;
    if (!ready || g.swim || h.swimming || Math.abs(h.position.y-g.position.y) >= 1.15 ||
        distance > 2.65 || !this.canReach()) {
      if (this.state === 'clip') this.change('approach');
      return;
    }
    if (this.state !== 'clip') {
      this.speed = 0;
      this.change('clip');
    }
    this.pose.target = g.rig.snap;
    const bend = Math.sin(Math.PI * this.t/.96);
    this.pose.pat = Math.min(1, bend * 1.12);
    const collar = (g.rig.snap.y - h.position.y) / h.rig.s;
    this.pose.kneel = bend * (1 + clamp(.5 - collar, 0, .22));
    this.clip = clamp((this.t-.27)/.31, 0, 1);
    if (this.t >= .96) this.change('led');
  }

  slip() {
    if (this.game.footing?.riding) return;
    if (this.led) {
      this.change('slip');
      this.end.copy(this.game.rig.snap);
    } else if (this.loose && this.distance < 2.35 && this.canReach()) this.change('approach');
  }

  get action() {
    if (this.game.footing?.riding) return '';
    if (this.led) return 'Slip leash';
    if (this.loose && this.distance < 2.35 && this.canReach()) return 'Clip leash';
    return '';
  }

  // The handler can't follow a jump or cut diagonally across the two
  // wings of the gate. Round the inside post, then walk down the aisle.
  throughGate(site, leaving) {
    const { gateX, gateZ, fx, fz } = site;
    const dx = this.position.x-gateX, dz = this.position.z-gateZ;
    const side = dx*fz - dz*fx, depth = dx*fx + dz*fz;
    const outer = -.82, inner = GATE_DEPTH+.82;
    let u = 0, v = leaving ? outer : inner;
    if (Math.abs(side) > GATE_HALF) {
      if (leaving && depth < GATE_DEPTH+.37) u = Math.sign(side)*(GATE_HALF+.64);
      v = leaving ? inner : outer;
    } else if (Math.abs(side) > GATE_HALF-.42 && (leaving ? depth > GATE_DEPTH : depth < 0)) {
      v = leaving ? inner : outer;
    }
    return this.goal.set(gateX + fx*v + fz*u, this.position.y, gateZ + fz*v - fx*u);
  }

  update(dt, fromPark, wasAirborne) {
    const game = this.game, d = game.rig, pet = game.position, p = this.human, pos = p.position;
    const r = d.play, pose = this.pose;
    this.age += dt;
    this.t += dt;
    const distance = this.distance;
    if (game.park && this.state !== 'park') this.change('park');
    // Only G starts a round away from a dog park. Resume the ordinary
    // walk or pursuit if the dog leaves the play area.
    if (this.state === 'fetch' && !game.fetch.nearField) {
      this.change(distance < 2.35 && this.canReach() ? 'approach' : 'loose');
    }
    if (!game.park && this.state === 'park') {
      // Only walking through the opening is a handoff. A dog bounding
      // out keeps its momentum, stamina and normal off-leash chase.
      const dx = pet.x-fromPark.gateX, dz = pet.z-fromPark.gateZ;
      const gate = Math.abs(dx*fromPark.fz-dz*fromPark.fx) < GATE_HALF &&
        Math.abs(dx*fromPark.fx+dz*fromPark.fz) < 1.2;
      this.change(gate && !wasAirborne && !game.airborne ? 'approach' : 'loose');
    }
    if (this.state === 'slip') {
      r.slip = Math.sin(Math.PI*Math.min(1, this.t/.4));
      this.clip = Math.max(0, 1-this.t/.45);
      this.end.y = Math.max(game.ground(this.end.x,this.end.z)+.02, this.end.y - 9.81*this.t*dt);
      if (this.t >= .45) {
        r.slip = 0;
        this.change('loose');
      }
    }
    const inside = dogParkAt(pos.x,pos.z);
    if (!game.footing?.riding && (this.fastening || (this.state === 'loose' && this.t > 1.05 && Math.abs(game.speed) < 5.2))) {
      this.fasten(distance, !inside);
    }

    const sin = Math.sin(game.heading), cos = Math.cos(game.heading);
    let to = this.goal.copy(pet), pace, turnToDog = false;
    const fetching = game.fetch.busy;
    if (game.footing?.over && game.footing.riding) {
      // Keep clear of the tailgate. Wait facing the dog when parked and
      // follow from behind when the vehicle rolls away.
      const f = game.footing.frame;
      const side = (pos.x-f.x)*f.cs-(pos.z-f.z)*f.sn < 0 ? -1 : 1;
      to.x = f.x+side*1.76*f.cs-3.25*f.sn;
      to.z = f.z-side*1.76*f.sn-3.25*f.cs;
      pace = clamp(Math.hypot(to.x-pos.x,to.z-pos.z)*2,0,5.03);
      turnToDog = distance<5;
    } else if (this.led && game.fetch.returning && distance < 3 && Math.abs(game.speed) < 3 && this.canReach()) {
      // Stop circling behind a dog that has just brought a ball to us.
      pace = clamp((distance-1.08)*3,0,1.6);
      turnToDog = true;
    } else if (this.playing) {
      // Stroll near the dog; hold the throwing spot until a retrieve.
      const a = this.age*.39;
      to.x += 2.3*Math.cos(a); to.z += 2.3*Math.sin(a);
      pace = fetching ? 0 : clamp((distance-3.1)*.66, 0, 1.48);
      if (fetching || pace < .35) turnToDog = true;
      if (game.fetch.carrying && distance < 3.25 && Math.abs(game.speed) < 3.9 && !game.airborne) {
        to.copy(pet);
        pace = Math.min(1.35, Math.max(0,distance-1.24)*2.6);
      }
      if (game.fetch.throwing) {
        if (game.fetch.field) {
          to.copy(game.fetch.throwFrom);
          pace = Math.min(2.1,7*pos.distanceTo(to));
        } else {
          to.copy(game.fetch.aim);
          pace = 0;
        }
        turnToDog = false;
      }
      if (distance > 8 && !fetching) to = game.trail.follow(this, pet, dt);
    } else if (this.state === 'clip') {
      // Step alongside the collar to fasten it, leaving the camera a
      // clear view down the path even when both stop outside the gate.
      const back = clamp((this.t-.64)/.28, 0, 1);
      const side = game.shoulder * (.57*p.rig.s + .21*back), behind = .18 + .32*back;
      to.x -= side*cos + behind*sin;
      to.z += side*sin - behind*cos;
      turnToDog = true;
      pace = this.t < .4 ? 1.85 : back ? 1.4 : 0;
    } else if (this.led) {
      // Walk a little to the left of the line. At its limit the pulling
      // component depends steeply on breed size, with a skidding brace.
      const drag = d.breed.scale >= .85;
      const pull = clamp((distance-2.24)/.59, 0, 1);
      const effort = pull * Math.min(1, Math.abs(game.desired)/6.4);
      this.effort += (effort - this.effort) * (1-Math.exp(-dt*12));
      const gap = 1.56 + .45*pull;
      to.x -= .87*game.shoulder*cos + gap*sin; to.z += .87*game.shoulder*sin - gap*cos;
      if (game.onSteps > .01) game.trail.behind(pet,gap,to,game.onSteps);
      pace = Math.min(Math.max(0, (distance - 1.42)*3.64), 3.45)
        + effort * (drag ? 2.75 + 4*(d.breed.scale-.85) : .24);
      if (distance < 1.47) turnToDog = true;
      if (besideLog(pos, pet, to)) {
        turnToDog = false;
        pace = Math.min(5.64, Math.hypot(to.x-pos.x,to.z-pos.z)*5);
      } else if (distance > 2.12 && !game.trail.clear(pos, to, .2)) to = game.trail.follow(this, pet, dt);
    } else {
      pace = clamp((distance-.71)*3.5, 0, this.loose ? 5.03 : 6.18);
      if (distance < 2) turnToDog = true;
      else if (!inside && !nearDogPark(pos.x,pos.z,1)) to = game.trail.follow(this, pet, dt);
      else to = pet;
    }
    if (inside !== game.park && !this.led && this.state !== 'clip') {
      to = this.throughGate(inside || game.park, !!inside);
      pace = game.park ? 1.48 : this.loose ? 5.03 : 6.18;
      turnToDog = false;
    }
    if (!this.led) this.effort *= Math.exp(-dt*9);
    const greeting = p.conversation?.dogs;
    // Hold the lead steady while talking. Resume following the instant
    // the player pulls away, or if there's too little slack.
    if (greeting && !fetching && distance<2.14 && Math.abs(game.desired)<.4) pace=0;
    const tx = to.x-pos.x, tz = to.z-pos.z, dist = Math.max(.001, Math.hypot(tx,tz));
    if (game.onSteps > .01 || p.rig.stepLength) pace = stairSpeed(p,pace,this.cm.stairAt);
    this.speed += (pace-this.speed) * (1-Math.exp(-dt*9));
    const step = Math.min(dist, dt*this.speed);
    const face = game.fetch.throwing ? game.fetch.aim : greeting?.handler ?? (turnToDog ? pet : to);
    const want = Math.atan2(face.x-pos.x,face.z-pos.z);
    p.heading += wrap(want-p.heading)*(1-Math.exp(-dt*10));
    const ox = pos.x, oz = pos.z;
    pos.x += step * tx/dist; pos.z += step * tz/dist;
    game.walk?.passBy(pos);
    if (!game.park) game.clearTraffic(pos,.245);
    this.cm.dogContact(pos, .245, 1.68);
    // On stairs the dog can already be several treads below the handler.
    const h = game.ground(pos.x,pos.z,pos.y);
    const level = waterLevel(pos.x,pos.z);
    // riverDepth is a shore mask. Use metres below the surface to decide
    // when to swim, including a little hysteresis on the way back out.
    p.swimming = level != null && h < level-(p.swimming ? 1.03 : 1.19) && riverDepth(pos.x,pos.z) > .02;
    pos.y = p.swimming ? level-1 : h;
    p.speed = Math.hypot(pos.x-ox,pos.z-oz) / Math.max(.001,dt);
    p.prevX = ox; p.prevZ = oz;
    const k = 1 - Math.exp(-dt*9);
    pose.brace += ((d.breed.scale >= .85 ? this.effort : this.effort*.25)-pose.brace)*k;
    pose.wave += ((this.loose && !game.footing?.riding && this.t < 1.75 ? 1 : 0)-pose.wave)*k;
    if (this.state !== 'clip') pose.pat = pose.kneel = 0;
    p.rig.leash = this.clip > 0 ? this.side : 0;
    this.cm.groundShadow(p, h);
    if (p.swimming) p.shadow.visible = false;

    if (this.led) this.constrain(sin,cos,dt);
    else r.tension *= 1-k;
    r.scramble = d.breed.scale < .85 ? this.effort : 0;
  }

  constrain(sin, cos, dt) {
    const game = this.game, p = game.position, d = game.rig, scale = d.breed.scale;
    const a = this.position, yaw = this.human.heading;
    // The lead hand extends past the hip. Include the vertical separation
    // at the collar so a jump takes up slack too.
    const side = this.side;
    const dx = p.x + .18*sin*scale - (a.x + .38*Math.sin(yaw) + side*.3*Math.cos(yaw));
    const dz = p.z + .18*cos*scale - (a.z + .38*Math.cos(yaw) - side*.3*Math.sin(yaw));
    const collar = game.swim ? .17 : .694+.389*(d.breed.leg-1);
    const dy = p.y + collar*scale - a.y - (this.human.swimming ? .87 : 1.02);
    const dist = Math.hypot(dx,dz), max = Math.sqrt(Math.max(1, LINE*LINE - dy*dy));
    if (dist > max) {
      const stretch = (dist - max) / dist;
      p.x -= dx*stretch; p.z -= dz*stretch;
      this.cm.dogContact(p, game.radius, .71*scale,false,game.footing.skip);
    }
    d.play.tension += (clamp((dist-max+.39)/.4,0,1) - d.play.tension)*(1-Math.exp(-dt*23));
  }

  grip() {
    if (this.clip <= 0) return null;
    const game = this.game, d = game.rig;
    this.human.rig.handAt(this.side === 1 ? 0 : 1,this.hand);
    if (this.state === 'slip') {
      const y = game.ground(this.end.x,this.end.z) + .02;
      this.hand.y += (y-this.hand.y)*(1-this.clip)**2;
      d.play.end = this.end;
    } else if (this.clip < 1) {
      d.play.end = this.end.lerpVectors(this.hand, d.snap, this.clip);
    } else d.play.end = null;
    return this.hand;
  }
}

export { humanPose };
