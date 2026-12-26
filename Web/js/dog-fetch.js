// One toy from the thrower's palm to the dog's jaw and back.
// Keep the seam physical and the shadow local. No label floating above it.
import * as THREE from 'three/webgpu';
import { DiscFlight, DiscThrow, orientDisc, DISC_RADIUS, DISC_REST } from './flying-disc.js';
import { dogParkAt } from './dog-park-sites.js';
import { waterLevel, riverDepth } from './terrain.js';
import { createContactShadowMaterial } from './tsl-materials.js';

const GRAVITY = 9.81;
export const BALL_RADIUS = .042;
const muzzleTip = b => b.curly ? .564 : b.pointed ? .59 : .574;

// Player and park dogs grip the same tennis ball. Match the shortening
// of the lips in dog-walking and keep the ball's world radius fixed.
export function ballAtMouth(d,out) {
  const {short,scale} = d.breed, tip = muzzleTip(d.breed);
  const extra = BALL_RADIUS*(1/scale-1);
  return out.set(0,.604+.016*short-.2*extra,tip-.003-(tip-.453)*short+.34*extra).applyMatrix4(d.head);
}

// Keep the same size in a hand, a jaw or on the turf. At distance give
// the silhouette a modest boost without changing reach or trajectories.
export function ballScale(distance) {
  return 1 + .55*THREE.MathUtils.smoothstep(distance,5,18);
}
const REST = 0, WINDUP = 1, FLYING = 2, LOOSE = 3, TAKE = 4, CARRY = 5, GIVE = 6;
const clamp = v => Math.max(0, Math.min(1, v));
const TAU = Math.PI*2;

// A throw on a walk uses the same flight, catch and handoff as a court
// ball. Its bounds travel with the thrower only until release. Keep a
// throw inside its fence and off bridges with a river far below.
class WalkField {
  constructor() {
    this.origin = new THREE.Vector3();
  }

  contains(x,z,margin = 0) {
    return (x-this.origin.x)**2+(z-this.origin.z)**2 < (22+margin)**2;
  }

  canThrow(from,x,z) {
    return this.contains(x,z) && dogParkAt(x,z) === this.park;
  }

  floor(x,z) {
    const level = waterLevel(x,z);
    return level != null && riverDepth(x,z) > .05 ? level : -Infinity;
  }
}

export function tennisBall() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_RADIUS, 22, 14),
    new THREE.MeshStandardNodeMaterial({ color: 0xff4307, roughness: .96, emissive: 0x971700 }));
  mesh.name = 'Tennis ball';
  mesh.castShadow = mesh.receiveShadow = true;
  const ring = [];
  for (let i = 0; i < 48; i++) {
    const a = i * TAU / 48, b = Math.cos(2*a)*.82;
    ring.push(new THREE.Vector3(Math.cos(b)*Math.sin(a), Math.sin(b), Math.cos(b)*Math.cos(a)).multiplyScalar(BALL_RADIUS));
  }
  const seam = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring,true), 58, BALL_RADIUS/16, 5, true),
    new THREE.MeshStandardNodeMaterial({ color: 0xffef74, roughness: .87 }));
  mesh.add(seam);
  mesh.visible = false;
  return mesh;
}

export class Fetch {
  constructor(game, scene) {
    this.game = game;
    this.strays = this.field = null;
    this.walk = new WalkField();
    this.floating = this.byWater = false;
    this.probeIn = 0;
    this.ball = tennisBall();
    this.disc = null;
    this.felt = this.ball.material;
    this.seam = this.ball.children[0].material;
    this.snow = this.snatch = false;
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(BALL_RADIUS*4.5, BALL_RADIUS*4.5).rotateX(-Math.PI/2),
      createContactShadowMaterial({ round: true }));
    this.shadow.visible = false;
    scene.add(this.ball, this.shadow);
    this.pos = new THREE.Vector3();
    this.v = new THREE.Vector3();
    this.start = new THREE.Vector3();
    this.aim = new THREE.Vector3();
    this.throwFrom = new THREE.Vector3();
    this.test = new THREE.Vector3();
    this.mouth = new THREE.Vector3();
    this.state = REST;
    this.idle = this.t = this.bounces = this.returns = this.catches = 0;
  }

  // Preserve the normal felt and seam outside the first-person dog view.
  dogColors(on) {
    if (this.bright === on) return;
    this.bright = on;
    this.felt.color.setHex(on ? 0xfffa20 : 0xff4307);
    this.felt.emissive.setHex(on ? 0xb3a300 : 0x971700);
    this.seam.color.setHex(on ? 0x17366c : 0xffef74);
  }

  get toy() { return this.disc || this.ball; }
  get busy() { return this.state !== REST; }
  get throwing() { return this.state === WINDUP || (this.state === FLYING && this.t < .5); }
  get windingUp() { return this.state === WINDUP && this.t < .36; }
  get carrying() { return this.state === CARRY; }
  get returning() { return this.state === CARRY || this.state === GIVE; }
  get chasing() { return this.state >= WINDUP && this.state <= TAKE; }
  get inPlay() { return this.state === FLYING || this.state === LOOSE; }
  get airborne() { return this.state === FLYING && !this.bounces; }
  get nearField() {
    const p = this.game.position;
    return this.field && this.field.contains(p.x,p.z,this.busy ? 7 : 2);
  }
  get here() {
    const g = this.game;
    return g.park || this.byWater || (this.nearField && (g.owner.led || g.owner.playing));
  }
  get scent() {
    if (this.inPlay && this.toy.visible) return this.toy.position;
    const stray = this.canPickUp ? this.strays?.nearest : null;
    const live = this.canCatch ? this.game.games?.scent : null;
    if (!stray || !live) return live || stray;
    const p = this.game.position;
    return p.distanceToSquared(live) < p.distanceToSquared(stray) ? live : stray;
  }
  get canCatch() {
    const g = this.game;
    return g.nose.onPaws && !this.busy && !g.park && !g.swim && !g.shake &&
      !g.nose.mark && (g.owner.led || g.owner.loose || g.owner.playing);
  }
  get canPickUp() {
    return this.canCatch && !this.field && !this.game.airborne;
  }
  get cue() {
    if (this.state === REST) {
      if (this.byWater && !this.field && !this.game.park) return 'Water fetch';
      return this.disc || (this.game.park && this.game.family?.profile.toy === 'disc') ? 'Throw Frisbee' : 'Fetch';
    }
    if (this.game.swim) return '';
    if (this.state === LOOSE || this.state === FLYING) return 'Throw again';
    return '';
  }
  clear(returned = false) {
    this.thrown = false;
    this.floating = this.byWater = false;
    this.toy.visible = this.shadow.visible = false;
    this.toy.scale.setScalar(1);
    this.game.owner.pose.disc = this.game.owner.pose.target = null;
    if (!returned || this.field === this.walk || !this.nearField) {
      this.field = this.disc = null;
      this.snow = false;
      this.ball.material = this.felt;
      this.ball.children[0].material = this.seam;
      this.ball.children[0].visible = true;
    }
    this.state = REST;
    this.snatch = false;
    this.t = this.idle = 0;
    this.game.owner.pose.toss = this.game.owner.pose.hold = this.game.rig.play.grab = 0;
    if (this.game.following) this.game.owner.pose.kneel = this.game.owner.pose.pat = 0;
  }

  useField(field) {
    if (this.disc) this.disc.visible = false;
    this.field = field;
    this.disc = field.disc ? this.game.games.kit.fetchDisc() : null;
    if (this.disc) {
      this.ball.visible = false;
      this.glide ??= new DiscFlight();
      this.throwPose ??= new DiscThrow();
    }
  }

  // The same pick-up, carry and handoff as an ordinary loose ball.
  collect(at,field) {
    this.thrown = false;
    this.useField(field);
    this.pos.set(at.x,at.y,at.z);
    this.state = TAKE;
    this.t = this.bounces = 0;
    this.toy.visible = true;
    this.toy.scale.setScalar(1);
  }

  jaw() {
    const d = this.game.rig;
    if (this.disc) {
      const tip = muzzleTip(d.breed), short = d.breed.short;
      // Take the near edge between the teeth. The free edge hangs down
      // with the muzzle, even as the dog turns or looks up.
      const axis = this.test.set(0,-.32,1).transformDirection(d.head);
      this.yaw = Math.atan2(axis.x,axis.z);
      this.pitch = Math.asin(axis.y);
      return this.mouth.set(0,.621+.009*short,tip-.016-(tip-.453)*short)
        .applyMatrix4(d.head).addScaledVector(axis,DISC_RADIUS-.023);
    }
    return ballAtMouth(d,this.mouth);
  }

  // Sweep the live ball across the dog's reach, so even a pitch at a low
  // frame rate can be snatched. A low bounce also works by running over it.
  intercept(from,to,field,ball,snow) {
    const g = this.game;
    if (!this.canCatch || g.position.distanceToSquared(to)>16) return false;
    const mouth = this.jaw();
    const d = this.v.subVectors(to,from);
    const a = clamp(this.test.subVectors(mouth,from).dot(d)/(d.lengthSq()||1));
    const hit = this.test.copy(from).addScaledVector(d,a);
    const reach = (g.airborne ? .75 : .49) + (field.disc ? .08 : 0);
    const low = !g.airborne && Math.abs(hit.y-g.position.y)<(field.disc ? .68 : .54) && hit.distanceToSquared(g.position)<.94**2;
    if ((!low && hit.distanceToSquared(mouth)>reach**2) ||
        g.cm.dogSight(g.position,hit,false)<1) return false;
    this.collect(hit,field);
    this.snow = snow;
    if (this.disc) this.disc.quaternion.copy(ball.quaternion);
    else {
      this.ball.material = ball.material;
      this.ball.children[0].material = ball.children[0].material;
      this.ball.children[0].visible = !snow;
    }
    this.shadow.visible = false;
    if (!low || mouth.distanceToSquared(hit)<.41**2) {
      this.catches++;
      this.grab();
      // Keep the last few centimetres of flight visible as the dog
      // closes its jaw. A ground pickup already has its own reach.
      this.snatch = true;
      this.pos.copy(hit);
      this.start.copy(hit);
    }
    this.toy.position.copy(this.pos);
    this.toy.updateMatrixWorld();
    return true;
  }

  grab() {
    const g = this.game;
    this.state = CARRY;
    this.t = 0;
    g.rig.play.grab = this.disc ? .4 : 1;
    g.rig.play.sniff = 0;
    this.pos.copy(this.mouth);
    this.shadow.visible = false;
    g.sound('catch',this.pos,1);
  }

  floor(x,z) {
    const y = this.game.ground(x,z);
    return this.field ? Math.max(y,this.field.floor(x,z)) : y;
  }

  // Aim where the person is looking, cutting the throw short for a
  // fence, wall or drop. A dog asking to play at the bank must actually
  // be pointing into open water, with the thrower on dry land.
  aimWalk(waterOnly, disc, length = disc ? 15 : 13, bearing) {
    const g = this.game, h = g.owner.human, origin = h.position;
    const angle = bearing ?? (g.following ? h.heading : g.heading);
    const sx = Math.sin(angle), sz = Math.cos(angle);
    const field = this.walk;
    field.origin.copy(origin);
    field.park = dogParkAt(origin.x,origin.z);
    field.disc = disc;
    let last = origin.y, range = 0;
    for (let i=1; i<=length*2; i++) {
      const n = i*.5, x = origin.x+sx*n, z = origin.z+sz*n;
      if (!field.canThrow(origin,x,z)) break;
      const ground = g.ground(x,z), water = field.floor(x,z), y = Math.max(ground,water);
      if (Math.abs(y-last)>.66 || Math.abs(y-origin.y)>3.5 ||
          g.cm.dogContact(this.test.set(x,y+.08,z),g.radius+.1,.86,true)) break;
      last = y;
      if (n>=4 && (!waterOnly || ground<water-.34)) {
        this.aim.set(x,y+(disc ? DISC_REST : BALL_RADIUS),z);
        range = n;
      }
    }
    field.range = range;
    return range > 0;
  }

  throwOnWalk(disc, length, bearing, drawn = false) {
    const g = this.game, owner = g.owner;
    if (!this.aimWalk(this.byWater && !g.following,disc,length,bearing)) {
      if (g.following) g.notice('Face an open space to throw',1.4);
      return;
    }
    this.clear();
    this.useField(this.walk);
    this.throwFrom.copy(owner.position);
    owner.change(g.park ? 'park' : 'fetch');
    this.windUp();
    if (drawn) this.t = .34; // already drawn across the chest while aiming
  }

  // After a handoff the handler can be standing directly between the
  // dog and the landing spot. Step clear of that sight line on the windup.
  stepAside() {
    const g = this.game, p = g.position, owner = g.owner.position;
    this.throwFrom.copy(owner);
    const dx = this.aim.x-p.x, dz = this.aim.z-p.z, dist = Math.hypot(dx,dz);
    if (dist < 1 || dx*(owner.x-p.x)+dz*(owner.z-p.z) < 0) return;
    const across = (dz*(owner.x-p.x)-dx*(owner.z-p.z))/dist;
    if (Math.abs(across) > .94) return;
    for (let i=0; i<2; i++) {
      const offset = (i ? -1 : 1)*(across < 0 ? -1 : 1)*.94-across;
      const x = owner.x+dz*offset/dist, z = owner.z-dx*offset/dist;
      if (Math.abs(offset)>1.18 || !this.field.canThrow(owner,x,z)) continue;
      this.test.set(x,this.floor(x,z),z);
      if (g.trail.clear(owner,this.test,.25) && !g.cm.dogContact(this.test,.25,1.7,true)) {
        this.throwFrom.copy(this.test);
        break;
      }
    }
  }

  // Try along the player's heading first. Keep a little space beyond
  // the landing spot for the bounces, even at the narrow Broadway gate.
  startThrow() {
    const g = this.game, p = g.position, site = g.park, owner = g.owner.position;
    if (!this.here || !this.cue || g.swim || owner.distanceToSquared(p) > 32**2) return;
    if (!site && (this.byWater || this.field === this.walk)) return this.throwOnWalk(!!this.disc);
    if (site && g.family?.profile.toy === 'disc') return this.throwOnWalk(true);
    const origin = site ? p : owner;
    let score = -Infinity;
    for (let i = 0; i < 18; i++) {
      const a = g.heading + (i&1 ? -1 : 1) * Math.ceil(i*.5) * Math.PI/9;
      const sx = Math.sin(a), sz = Math.cos(a);
      let n = 1;
      for (; n <= 16; n++) {
        const x = origin.x+n*sx, z = origin.z+n*sz;
        if (site ? dogParkAt(x,z) !== site : !this.field.canThrow(owner,x,z)) break;
        this.test.set(x,this.floor(x,z)+.81,z);
        if (g.cm.dogContact(this.test,.55,.93,true)) break;
      }
      if (!site && n < 4) continue;
      const reach = Math.max(1, site ? n-4 : (n-1)*.8), quality = reach - .6*i;
      if (quality <= score) continue;
      score = quality;
      this.aim.set(origin.x + reach*sx, 0, origin.z + reach*sz);
      if (reach >= 12) break;
    }
    if (score === -Infinity) return;
    if (!site) {
      this.stepAside();
      g.owner.change('fetch');
    }
    this.aim.y = this.floor(this.aim.x,this.aim.z)+(this.disc ? DISC_REST : BALL_RADIUS);
    this.windUp();
  }

  windUp() {
    this.t = this.idle = this.bounces = 0;
    this.state = WINDUP;
    this.thrown = true;
    this.toy.visible = true;
    this.toy.scale.setScalar(1);
    this.shadow.visible = false;
  }

  prepare(dt) {
    const g = this.game, pose = g.owner.pose;
    pose.disc = null;
    if (!g.following && !g.park && !this.field && !this.busy && g.owner.led &&
        !g.swim && !g.airborne && !g.owner.human.swimming && !g.nose.mark) {
      // Cheap, infrequent depth probes inland. Only trace the path if a
      // body of water lies ahead, and recheck at the actual key press.
      if ((this.probeIn-=dt)<=0) {
        this.probeIn = .23;
        const p = g.owner.position, sx = Math.sin(g.heading), sz = Math.cos(g.heading);
        this.byWater = false;
        for (let n=4; n<=13; n+=3) {
          if (riverDepth(p.x+sx*n,p.z+sz*n)>.34) {
            this.byWater = this.aimWalk(true,false);
            break;
          }
        }
      }
    } else this.byWater = false;
    if (g.following && !this.busy) {
      if (g.family.aiming && g.family.disc) {
        if (this.field !== this.walk || !this.disc) this.useField(this.walk);
        pose.disc = this.throwPose;
        this.throwPose.aim(g.owner.human, -.54 + .34 * Math.min(1, 4 * (g.family.heldFor + g.family.lineTime - .24)));
      }
      return;
    }
    if (this.field === this.walk) {
      if ((!this.nearField || (g.following && !g.family.free)) && this.state < TAKE) return this.clear();
    } else if (g.park && this.field) this.clear();
    else if (!g.park) {
      const b = this.strays?.nearest, p = g.position;
      if (b && this.canPickUp && (b.x-p.x)**2+(b.z-p.z)**2 < 1.08**2 &&
          Math.abs(b.y-p.y) < .56 && g.cm.dogSight(p,b,false) === 1) {
        this.strays.take(b);
        this.collect(b,b.court);
      }
      // A dog can run off with its prize. A loose ball stays in bounds.
      if (!this.field || g.swim || (!this.nearField && this.state < TAKE)) {
        if (this.busy || this.field) this.clear();
        return;
      }
      if (!this.busy) return;
    }
    this.t += dt;
    if (!this.busy) {
      this.idle = Math.abs(g.speed) < .12 && !g.airborne ? this.idle + dt : 0;
      if (this.idle > 17 && g.owner.distance < 9) this.startThrow();
      return;
    }
    if (this.disc && this.throwing) {
      pose.disc = this.throwPose;
      this.throwPose.aim(g.owner.human,this.state===WINDUP ? Math.min(0,this.t-.54) : this.t);
    } else if (this.state === WINDUP) {
      const s = this.t;
      pose.toss = s < .34 ? -.84*Math.sin(s/.34*1.571) : -.84 + 2.31*clamp((s-.34)/.24);
      pose.hold = .17;
    } else if (this.state === FLYING) {
      pose.toss = 1.47 * (1 - clamp(this.t/.5));
      pose.hold = 0;
    } else if (this.state === TAKE && !g.swim) {
      g.rig.play.sniff = Math.max(g.rig.play.sniff, .93*clamp(this.t/.22));
    } else if (this.state === GIVE) {
      // Reach the same way a passerby reaches to pet a dog. Keep the
      // toy at the muzzle until the hand arrives, then lift it away.
      const bend = Math.sin(Math.PI*clamp(this.t/.84));
      const small = clamp((.9-g.rig.breed.scale)*2.5);
      pose.kneel = bend*(1+.1*small);
      pose.pat = clamp(bend*1.13);
      pose.target = g.owner.distance < 1.9 ? this.mouth : this.start;
      g.rig.play.up = bend*(.15+.31*small);
      g.rig.play.interest = bend;
    }
  }

  palm(out) {
    const human = this.game.owner.human;
    human.rig.handAt(1,out);
    if (this.disc) {
      out.x += .085*Math.sin(human.heading);
      out.z += .085*Math.cos(human.heading);
    }
  }

  holdAt(mouth) {
    if (this.snatch && this.t<.09) this.pos.lerpVectors(this.start,mouth,this.t/.09);
    else this.pos.copy(mouth);
  }

  // Traffic can move the dog again after the fetch simulation. Sample the
  // final head pose without stepping a flight or starting another handoff.
  syncCarry() {
    if (!this.carrying) return;
    this.holdAt(this.jaw());
    this.placeToy();
  }

  update(dt) {
    if (this.busy) this.advance(dt);
    this.placeToy();
  }

  placeToy() {
    if (this.busy) {
      const g = this.game, toy = this.toy;
      const viewer = g.following ? g.owner.position : g.position;
      let scale = (this.shadow.visible || this.floating) && !this.disc ? ballScale(this.pos.distanceTo(viewer)) : 1;
      // The first-person camera is a muzzle length away. Scale the
      // close-up with the head so a small dog still sees over the ball.
      if (g.nose.pov && this.state >= TAKE) {
        const atMouth = clamp(1-this.pos.distanceTo(this.mouth)/.21);
        scale += (.62*g.rig.breed.scale-scale)*atMouth;
      }
      toy.scale.setScalar(scale);
      toy.position.copy(this.pos);
      if (this.disc) {
        if (this.shadow.visible) this.shadow.scale.multiplyScalar(1.8);
        if (this.state===WINDUP || this.state===GIVE) orientDisc(toy,g.owner.human.heading,.06,0);
        else if (this.airborne) this.glide.orient(toy,this.t/this.glide.duration);
        else if (this.state===FLYING || this.state===LOOSE) orientDisc(toy,this.glide.yaw,0,0);
        else orientDisc(toy,this.yaw,this.pitch,.06);
        if (toy.visible) toy.updateMatrixWorld();
      } else if (this.shadow.visible && scale>1) {
        toy.position.y = Math.max(this.pos.y, this.shadow.position.y-.019+BALL_RADIUS*scale);
        this.shadow.scale.multiplyScalar(scale);
      }
    }
    if (this.disc && !this.busy) {
      // Keep the disc in the handler's hand between throws.
      this.palm(this.disc.position);
      orientDisc(this.disc,this.game.owner.human.heading,-.28,0);
      this.disc.visible = true;
      this.disc.updateMatrixWorld();
    }
    // The city freezes the scene's world matrices.
    if (this.ball.visible) this.ball.updateMatrixWorld();
    if (this.shadow.visible) this.shadow.updateMatrixWorld();
  }

  advance(dt) {
    const g = this.game, r = g.rig.play, p = this.pos, v = this.v;
    const owner = g.owner;
    const mouth = this.jaw();
    if (this.state === WINDUP) {
      this.palm(p);
      if (this.t < .54) return;
      if (this.disc) {
        this.glide.begin(p,this.aim,.86,false,true);
        v.set(0,0,0);
      } else {
        const time = this.field ? .82+.047*Math.min(14,p.distanceTo(this.aim)) : 1.56;
        v.subVectors(this.aim, p).multiplyScalar(1/time);
        v.y += GRAVITY * time * .5;
      }
      this.state = FLYING;
      this.t = 0;
      if (g.park) g.friends.joinFetch(this.aim,p);
      g.sound('toss', p, 1);
      return;
    }
    if (this.state === GIVE) {
      this.palm(this.test);
      const take = clamp((this.t-.28)/.16);
      p.lerpVectors(owner.pose.target || this.start, this.test, take);
      r.grab = (this.disc ? .4 : 1)*(1-take);
      if (this.t > .84) {
        this.returns++;
        if (this.thrown) this.onReturned?.(this.disc);
        this.clear(true);
      }
      return;
    }
    if (this.state === CARRY) {
      this.holdAt(mouth);
      if (this.snow) {
        if (this.t > 3.2) {
          g.games?.kit.burst(p,g.ground(p.x,p.z));
          this.clear();
        }
        return;
      }
      if (owner.distance < 1.56 && this.t > .42 && !g.airborne &&
          (!this.field || (Math.abs(g.speed) < 3 && mouth.distanceToSquared(owner.position) < 1.42**2 && owner.canReach()))) {
        this.start.copy(p);
        this.t = 0; this.state = GIVE;
        g.sound('praise', owner.position, 1);
      }
      return;
    }
    let caught = false;
    if (this.state === FLYING) {
      const steps = Math.max(1,Math.ceil(dt*75)), step = dt/steps;
      const height = this.disc ? DISC_REST : BALL_RADIUS;
      const radius = this.disc ? DISC_RADIUS : BALL_RADIUS;
      for (let i = 0; i < steps; i++) {
        this.test.copy(p);
        if (this.disc && !this.bounces) {
          const t = clamp((this.t-dt+(i+1)*step)/this.glide.duration);
          this.glide.at(p,t);
          v.subVectors(p,this.test).multiplyScalar(1/(step||1));
        } else {
          p.addScaledVector(v,step);
          v.y -= GRAVITY*step;
        }
        const outside = this.field ? this.t>.35 && !this.field.canThrow(this.aim,p.x,p.z) : dogParkAt(p.x,p.z) !== g.park;
        if (outside || g.cm.dogContact(p,radius,.11,true)) {
          p.copy(this.test);
          if (this.disc) {
            this.bounces = 1;
            v.set(0,Math.min(0,v.y),0);
          } else {
            v.x *= -.42; v.z *= -.42;
          }
        }
        const y = this.floor(p.x,p.z) + height;
        if (p.y <= y) {
          p.y = y;
          if (this.field === this.walk && g.ground(p.x,p.z)<y-height-.045) {
            this.floating = true;
            this.t = 0;
            this.state = LOOSE;
            v.set(0,0,0);
            g.sound('splash',p,.48);
            break;
          }
          if (this.disc) {
            // A glancing landing skids a short way on the rim.
            v.multiplyScalar(this.bounces ? Math.exp(-step*6) : .46);
            v.y = 0;
            this.bounces = 1;
            if (v.lengthSq()<.09) { this.t = 0; this.state = LOOSE; break; }
          } else {
            v.y = Math.abs(v.y)*.48; v.x *= .29; v.z *= .29;
            if (++this.bounces <= 2) g.sound('bounce', p, v.y*.21);
            if (v.y < .45 || this.bounces > 4) { this.t = 0; this.state = LOOSE; break; }
          }
        }
        if (this.t > .26 && mouth.distanceToSquared(p) < (g.airborne ? .87 : .52)**2 &&
            (!this.field || g.cm.dogSight(g.position,p,false) === 1)) {
          caught = true;
          this.catches++;
          break;
        }
      }
      if (!this.disc) {
        this.ball.rotation.x += dt*11; this.ball.rotation.z += dt*4;
      }
      if (this.t > 5) { p.y = this.floor(p.x,p.z)+height; this.state = LOOSE; }
    }
    if (this.floating) {
      const level = this.walk.floor(p.x,p.z);
      if (Number.isFinite(level)) p.y = level + (this.disc ? DISC_REST : .018) + .012*Math.sin(5*this.t);
      else {
        this.floating = false;
        p.y = this.floor(p.x,p.z) + (this.disc ? DISC_REST : BALL_RADIUS);
      }
    }
    if (this.state === LOOSE && !g.airborne && (g.position.x-p.x)**2+(g.position.z-p.z)**2 < 1.08**2 &&
        (!this.field || g.cm.dogSight(g.position,p,false) === 1)) {
      this.floating = false;
      this.state = TAKE;
      this.t = 0;
    }
    if (this.state === TAKE) {
      p.lerp(mouth, clamp(this.t/.25));
      caught = this.t >= .22;
    }
    if (caught) return this.grab();
    this.shadow.visible = !this.floating && !g.swim;
    this.shadow.position.set(p.x,this.floor(p.x,p.z)+.019,p.z);
    this.shadow.scale.setScalar(1 + (p.y-this.shadow.position.y)*.21);
  }
}
