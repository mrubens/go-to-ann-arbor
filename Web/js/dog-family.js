// The same dog can lead or follow. As a human we own our heading, footing
// and stamina. The dog follows the walker's path using its own collision,
// swim, paw placement and leash, including turns around a gate post.
import { Vector3 } from 'three/webgpu';
import { dogParkAt } from './dog-park-sites.js';
import { SWING, powerAt, swingAt } from './shot-meter.js';

const wrap = a => a - 2*Math.PI*Math.round(a/(2*Math.PI));
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));

export class FamilyDog {
  constructor(game, profile) {
    this.game = game;
    this.profile = profile;
    this.human = true;
    this.lookout = a => a.mode === 'ground' && Math.abs(a.y-game.position.y)<1.5 && game.scents.visible(a);
    this.watchedAt = new Vector3(Infinity,0,Infinity);
    this.goose = a => a.kind === 'goose' && Math.abs(a.y-game.position.y)<2 && game.scents.visible(a);
    this.prey = null;
    this.scanIn = this.watch = 0;
    this.goal = new Vector3();
    this.cancelThrow();
    this.throwView = 0;
    this.settled = false;
    this.position = game.position;
    this.from = this.sampleIn = this.stuck = this.pause = 0;
    this.direct = true;
  }

  // A new walk, a teleport or an unreachable drop. Look for a legal
  // spot on the same side of a fence before falling back to the feet.
  place() {
    const g = this.game, o = g.owner, h = o.human;
    // Spawn in the walking formation when we can. The farther landing
    // spots would make the dog turn all the way around to get in position.
    const p = h.position, at = this.heelSpot();
    if (at && dogParkAt(at.x,at.z) === dogParkAt(p.x,p.z) && !g.cm.openWater(at.x,at.z,.19,at.y))
      g.position.copy(at);
    else g.position.copy(o.landing(p,h.heading+Math.PI) ? o.goal : p);
    g.heading = h.heading;
    this.throwView = 0;
    g.teleported(true);
    this.reset();
  }

  reset() {
    const g = this.game, o = g.owner;
    this.settled = false;
    this.from = this.sampleIn = this.stuck = this.pause = 0;
    this.direct = true;
    this.prey = null;
    this.cancelThrow();
    this.scanIn = this.watch = g.rig.play.stalk = 0;
    this.watchedAt.set(Infinity,0,Infinity);
    g.trail.end = 0;
    g.trail.record(this.human ? o.position : g.position);
    g.owner.sampleIn = g.owner.from = 0;
    g.held = !!g.cm.keys.up;
    g.nose.clear();
    g.people.reset();
    if (!g.fetch.busy && !o.fastening) {
      o.pose.toss = o.pose.kneel = o.pose.hold = o.pose.pat = 0;
      o.pose.disc = null;
    }
    o.pose.brace = o.pose.wave = o.effort = 0;
    const r = g.rig.play;
    r.slip = r.scramble = r.tension = r.squat = r.raise = r.kick = 0;
    if (g.fetch.busy && !g.park) o.change('fetch');
    else if (g.park) o.change('park');
    else if (o.fastening) return; // Handing over control must not skip the clip.
    else if (o.led && g.footing.support && g.footing.support === o.human.footing?.support) return;
    else if (o.distance <= 2.7 && o.canReach()) o.change('led');
    else {
      // A deliberate switch to the dog needs no whistle.
      o.change('loose',true);
      o.clip = 0;
    }
  }

  get free() {
    const h = this.game.owner.human;
    return !(h.footing?.riding || h.fallen || h.onBus || h.chute || h.sitting || h.swing || h.golf || h.fishing ||
      h.hookGame || h.sled || this.game.cm.doorMove || this.game.passenger.exiting);
  }

  get canThrow() {
    const g = this.game, h = g.owner.human;
    return g.following && this.free && !h.jumping && !h.swimming && !g.airborne &&
      !g.fetch.busy && !g.owner.fastening && g.owner.distance < 4 && g.owner.canReach();
  }

  get action() {
    if (this.game.fetch.chasing && this.free) return 'Call back';
    if (!this.canThrow) return '';
    return this.profile.toy === 'disc' ? 'Throw Frisbee' : 'Throw ball';
  }

  // The favorite toy gets the same button as an ordinary game of
  // Fetch. The other is always available without opening the editor.
  play(other = false) {
    const g = this.game;
    if (g.fetch.chasing && !other && this.free) {
      g.fetch.clear();
      g.sound('whistle',g.owner.position,.75);
    } else if (this.canThrow) g.fetch.throwOnWalk((this.profile.toy === 'disc') !== other);
  }

  // A tap still throws right away. Holding a Frisbee uses the same
  // power release and second press as a short disc golf shot.
  pressThrow(key, other = false) {
    if (this.throwKey) {
      if (this.lining && this.throwKey === key) {
        const { range, angle } = this;
        this.cancelThrow();
        if (this.canThrow) this.game.fetch.throwOnWalk(true, range, angle, true);
      }
      return;
    }
    if (!this.canThrow) return this.play(other);
    this.throwKey = key;
    this.disc = (this.profile.toy === 'disc') !== other;
  }

  cancelThrow(key) {
    if (key && this.throwKey !== key) return;
    const f = this.game.fetch;
    if (this.aiming && this.disc && !f.busy && f.field === f.walk) f.clear();
    this.throwKey = null;
    this.lining = false;
    this.off = this.lineTime = this.heldFor = this.power = this.range = 0;
  }

  get aiming() { return this.heldFor >= .24; }

  releaseThrow(key) {
    // Unheld controller buttons can call this on every frame.
    if (key !== this.throwKey || this.lining) return;
    if (this.disc && this.aiming && this.range && this.canThrow) {
      this.lining = true;
      this.bearing = this.game.owner.human.heading;
      this.aimThrow(0);
      return;
    }
    const range = this.aiming ? this.range : undefined;
    this.cancelThrow();
    if (this.canThrow) this.game.fetch.throwOnWalk(this.disc, range);
  }

  aimThrow(dt) {
    if (!this.canThrow) return this.cancelThrow();
    const f = this.game.fetch;
    if (this.lining) {
      this.lineTime += dt;
      this.off = swingAt(this.lineTime, 0);
      this.angle = this.bearing + this.off * SWING[0].spread;
    } else {
      this.heldFor += dt;
      if (!this.aiming) return;
      const cycle = ((this.heldFor-.24)/1.16)%2;
      this.power = this.disc ? powerAt(this.heldFor-.24) : Math.min(cycle,2-cycle);
      this.reach = 4+Math.round((this.disc ? 32 : 28)*this.power)*.5;
      this.angle = this.game.owner.human.heading;
    }
    // Check the new line against the same fences, banks and walls as
    // the actual throw. A blocked line has no landing mark.
    this.range = f.aimWalk(false, this.disc, this.reach, this.angle) ? f.walk.range : 0;
  }

  // The dog trots just forward of the leash hand. Offset the goal
  // rather than the dog so a tight corner naturally brings them in line.
  heelSpot() {
    const g = this.game, o = g.owner, h = o.human, p = h.position, b = g.rig.breed;
    const sx = Math.sin(h.heading), sz = Math.cos(h.heading);
    const spread = .61+.34*b.scale;
    const side = o.side*(o.fastening ? .48*h.rig.s : spread+(.435-spread)*g.onSteps);
    // Wait behind the golfer, clear of the club on both sides of a swing.
    const ahead = o.fastening ? .25*h.rig.s : this.free ? .73 + .12*Math.abs(h.speed) :
      h.golf && !h.golf.disc ? -1.1 : -.26;
    const beside = h.sitting?.seat?.beside;
    const aim = beside ? this.goal.set(beside[0],p.y,beside[1]) :
      this.goal.set(p.x+sx*ahead+sz*side,p.y,p.z+sz*ahead-sx*side);
    aim.y = g.cm.getGroundHeight(aim.x,aim.z,'person',p.y,true);
    const base = g.onSteps > .1 ? g.ground(p.x,p.z) : p.y;
    if ((!h.swimming && Math.abs(aim.y-base) > .66) ||
        g.cm.dogContact(aim,g.radius,.8*b.scale,true) || !g.trail.clear(p,aim,g.radius)) return null;
    return aim;
  }

  heel(dt) {
    const g = this.game, o = g.owner, h = o.human, p = h.position;
    let aim = this.heelSpot();
    if (!aim) {
      aim = this.goal.set(p.x-Math.sin(h.heading)*.8,p.y,p.z-Math.cos(h.heading)*.8);
      if (g.cm.dogContact(aim,g.radius,.8*g.rig.breed.scale,true) || !g.trail.clear(p,aim,.2)) aim.copy(p);
    }
    if (o.distance < 3.4 && g.trail.clear(g.position,aim,g.radius)) return aim;
    return g.trail.follow(this,p,dt);
  }

  // Follow one animal through its escape, even when it leaves the grass.
  // The same leash, shoreline and recall limits apply to a goose or a squirrel.
  spot(dt) {
    const g = this.game, o = g.owner, h = o.human, p = g.position;
    this.scanIn -= dt;
    if (this.throwKey || g.fetch.busy || !o.led || !this.free || g.swim || g.airborne || g.shake ||
        h.swimming || h.jumping || Math.abs(h.speed)>2.65 || o.distance>2.65) {
      this.prey = null;
      return;
    }
    if (this.scanIn <= 0) {
      this.scanIn = .14;
      if (this.prey) {
        if (!g.scents.visible(this.prey)) this.prey = null;
      } else {
        const fx = Math.sin(g.heading), fz = Math.cos(g.heading);
        // Once recalled to heel, don't keep pulling toward the same flock
        // while the player stands still. A few more strides restart the hunt.
        if (h.position.distanceToSquared(this.watchedAt) > 16) {
          this.prey = g.animals?.riverBirds?.nearestWaterfowl?.(p.x,p.z,fx,fz,9,this.goose);
          if (this.prey) this.watchedAt.copy(h.position);
        }
        this.prey ||= g.animals?.nearestSquirrel?.(p.x,p.z,fx,fz,9,this.lookout);
        this.watch = 0;
      }
    }
    const a = this.prey;
    if (!a) return;
    this.watch += dt;
    const dx = a.x-p.x, dz = a.z-p.z, gap = Math.hypot(dx,dz);
    const x = h.position.x, z = h.position.z;
    // Break off early when the handler walks away. Never pull them back.
    const lag = (x-p.x)*Math.sin(h.heading)+(z-p.z)*Math.cos(h.heading);
    if (this.watch>2.9 || a.mode === 'gone' || gap>12 || lag*h.speed>1.95) {
      this.prey = null;
      this.scanIn = 3.5;
      return;
    }
    const dart = a.state === 'bolt' || a.state === 'away' || a.state === 'rush' || a.mode === 'air';
    const freeze = this.watch<.25;
    const onLand = a.mode === 'ground' || a.mode === 'land';
    g.rig.play.low = onLand && (freeze || !dart);
    if (freeze || !onLand || gap<.88) return;
    // Only commit to the portion of the approach that fits on the
    // lead. Check both the paw path and the line back to the handler.
    const goal = this.goal.set(a.x-.75*dx/gap,p.y,a.z-.75*dz/gap);
    const range = Math.hypot(goal.x-x,goal.z-z);
    if (range > 2.4) goal.lerpVectors(h.position,goal,2.4/range);
    goal.y = g.ground(goal.x,goal.z);
    if (range<.6 || Math.abs(goal.y-p.y)>.5 || g.cm.openWater(goal.x,goal.z,.16) ||
        g.cm.dogContact(goal,g.radius,.78,true) || !g.trail.clear(p,goal,g.radius) ||
        !g.trail.clear(h.position,goal,.2)) return;
    return dart ? g.trot*1.3 : .66+.36*g.rig.breed.scale;
  }

  runTo(dt, aim, pace, stop) {
    const g = this.game, p = g.position, d = g.rig, r = d.play;
    const dx = aim.x-p.x, dz = aim.z-p.z, gap = Math.hypot(dx,dz);
    // At heel, don't keep circling to correct the last few centimeters.
    // Turn to nose a visitor, then face the way the walker is facing.
    const h = g.owner.human;
    this.settled = !this.prey && !g.fetch.busy && Math.abs(h.speed)<.25 && gap < (this.settled ? .34 : .18);
    const friend = this.settled && d.visitor;
    const watching = this.prey && (gap < .3 || !pace);
    const target = watching ? Math.atan2(this.prey.x-p.x,this.prey.z-p.z) :
      friend ? (d.greeting?.side ? d.greeting.yaw : Math.atan2(friend.x-p.x,friend.z-p.z)) :
      this.settled ? h.heading : gap > .055 ? Math.atan2(dx,dz) : g.heading;
    const a = wrap(target-g.heading), rate = this.settled ? 4 : 6;
    g.turn = clamp(a*10,-rate,rate);
    g.heading += g.turn*dt;
    const speed = g.shake || this.settled || gap <= stop+.055 ? 0 :
      Math.min(pace,(gap-stop)*5.3)*Math.max(0,Math.cos(a));
    g.desired = speed;
    g.speed += (speed-g.speed)*(1-Math.exp(-dt*12));
    if (g.speed < .036) g.speed = 0;
    const x = p.x, z = p.z;
    g.advance(dt,17);
    this.stuck = gap > 1.8 && speed > 1 && Math.hypot(x-p.x,z-p.z)<dt*.35 ? this.stuck+dt : 0;
    if (this.stuck > .28) this.sampleIn = 0;
    r.lean = clamp(r.lean,-.25,.25);
  }

  update(dt) {
    const g = this.game, o = g.owner, h = o.human, p = h.position, d = g.rig, r = d.play;
    if (o.distance > 32 || (this.stuck>3 && o.distance>5)) {
      this.place();
      return;
    }
    g.trail.record(p);
    if (this.throwKey) this.aimThrow(dt);
    const fetching = g.fetch.busy;
    this.throwView += ((fetching || this.aiming ? 1 : 0)-this.throwView)*(1-Math.exp(-dt*5));
    const chasing = fetching && g.fetch.chasing;
    const creep = this.spot(dt);
    const target = this.prey ? (creep ? this.goal : g.position) : chasing ? (g.fetch.airborne || g.fetch.throwing ? g.fetch.aim : g.fetch.pos)
      : fetching ? p : this.heel(dt);
    // Watch the hand draw back. Set off as the arm comes forward.
    const pace = this.prey ? creep || 0 : g.fetch.windingUp ? 0 : g.swim ? 3.4+1.65*d.breed.scale : fetching ? 6.7+3.1*d.breed.scale :
      Math.min(8,Math.max(g.trot,Math.abs(h.speed)+1.34,o.distance*2));
    // Keep the muzzle within arm's reach even for a miniature dog.
    const give = .51+.52*d.breed.scale+(g.fetch.disc ? .09 : 0);
    this.runTo(dt,target,pace,g.fetch.returning ? give : .105);
    if (this.stuck>1.4 && fetching) g.fetch.clear();
    // A leash can't go through a wall. Let a lagging dog retrace our
    // steps, and reconnect only once the whole line is in the clear.
    const distance = o.distance;
    const free = this.free && !dogParkAt(p.x,p.z);
    if (o.fastening && !g.park && !fetching) {
      // Wait for walking speed if the player sprints out of the landing.
      o.t += dt;
      o.fasten(distance, free && !h.jumping && Math.abs(h.speed) < 2);
    } else {
      const apart = g.park || fetching || (this.aiming && this.disc) || !free || h.swimming || g.swim ||
        distance>2.84 || Math.abs(p.y-g.position.y)>1.02 || !o.canReach();
      const next = g.park ? 'park' : fetching ? 'fetch' : apart ? 'loose' : 'led';
      if (o.state !== next) o.change(next,true);
      o.clip = apart ? 0 : 1;
    }
    h.rig.leash = o.clip > 0 ? o.side : 0;
    h.rig.pet = o.pose;
    if (o.led) o.constrain(Math.sin(g.heading),Math.cos(g.heading),dt);
    else r.tension = 0;
    this.pause = g.speed < .15 && !fetching && !g.swim ? this.pause+dt : 0;
    if (this.prey) {
      const a = this.prey, dx = a.x-g.position.x, dz = a.z-g.position.z;
      r.interest = 1;
      r.look = clamp(wrap(Math.atan2(dx,dz)-g.heading),-.88,.88);
      const y = a.kind === 'goose' ? a.y + .59 - .21*a.p.hiss : a.y;
      r.up = clamp(Math.atan2(y-g.position.y-.47*d.breed.scale,Math.hypot(dx,dz)),-.41,.8);
    } else if (!fetching) {
      const rest = clamp((this.pause-.34)*2,0,1);
      r.look = rest*.58*Math.sin(d.age*1.52);
      r.up = rest*(.08+.11*Math.cos(d.age*1.52));
      r.sniff = rest*.54*Math.max(0,Math.sin(d.age*1.27));
      r.interest = rest*.6;
    }
  }
}
