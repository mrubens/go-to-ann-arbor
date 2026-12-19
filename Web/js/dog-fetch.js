// One ball, from the thrower's palm to a bouncing arc to the jaw and back.
// Keep the seam physical and the shadow local. No label floating above it.
import * as THREE from 'three/webgpu';
import { dogParkAt } from './dog-park-sites.js';
import { createContactShadowMaterial } from './tsl-materials.js';

const GRAVITY = 9.81;
export const BALL_RADIUS = .042;
// Keep the same size in a hand, a jaw or on the turf. At distance give
// the silhouette a modest boost without changing reach or trajectories.
export function ballScale(distance) {
  return 1 + .55*THREE.MathUtils.smoothstep(distance,5,18);
}
const REST = 0, WINDUP = 1, FLYING = 2, LOOSE = 3, TAKE = 4, CARRY = 5, GIVE = 6;
const clamp = v => Math.max(0, Math.min(1, v));
const TAU = Math.PI*2;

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
    this.ball = tennisBall();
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

  get busy() { return this.state !== REST; }
  get throwing() { return this.state === WINDUP || (this.state === FLYING && this.t < .5); }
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
    return g.park || (this.nearField && (g.owner.led || g.owner.playing));
  }
  get scent() {
    if (this.inPlay && this.ball.visible) return this.ball.position;
    const stray = this.canPickUp ? this.strays?.nearest : null;
    const live = this.canCatch ? this.game.games?.scent : null;
    if (!stray || !live) return live || stray;
    const p = this.game.position;
    return p.distanceToSquared(live) < p.distanceToSquared(stray) ? live : stray;
  }
  get canCatch() {
    const g = this.game;
    return g.nose.onPaws && !this.busy && !g.park && !g.swim && !g.shake &&
      !g.nose.mark && !g.owner.reuniting && (g.owner.led || g.owner.loose || g.owner.playing);
  }
  get canPickUp() {
    return this.canCatch && !this.field && !this.game.airborne;
  }
  get cue() {
    if (this.state === REST) return 'Fetch';
    if (this.state === LOOSE || this.state === FLYING) return 'Throw again';
    return '';
  }
  clear(returned = false) {
    if (!returned || !this.nearField) {
      this.field = null;
      this.snow = false;
      this.ball.material = this.felt;
      this.ball.children[0].material = this.seam;
      this.ball.children[0].visible = true;
    }
    this.state = REST;
    this.snatch = false;
    this.t = this.idle = 0;
    this.ball.visible = this.shadow.visible = false;
    this.ball.scale.setScalar(1);
    this.game.owner.pose.toss = this.game.owner.pose.hold = this.game.rig.play.grab = 0;
  }

  // The same pick-up, carry and handoff as an ordinary loose ball.
  collect(at,field) {
    this.field = field;
    this.pos.set(at.x,at.y,at.z);
    this.state = TAKE;
    this.t = this.bounces = 0;
    this.ball.visible = true;
    this.ball.scale.setScalar(1);
  }

  jaw() {
    const d = this.game.rig;
    const tip = d.breed.curly ? .564 : d.breed.pointed ? .59 : .574;
    // Match the snout shortening in dog-walking. A shorter jaw also
    // swings less far down, so the ball rests slightly higher.
    const short = d.breed.short;
    return this.mouth.set(0,.604+.016*short,tip - .003 - (tip-.453)*short).applyMatrix4(d.head);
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
    const low = !g.airborne && Math.abs(hit.y-g.position.y)<.54 && hit.distanceToSquared(g.position)<.94**2;
    if ((!low && hit.distanceToSquared(mouth)>(g.airborne ? .75 : .49)**2) ||
        g.cm.dogSight(g.position,hit,false)<1) return false;
    this.collect(hit,field);
    this.snow = snow;
    this.ball.material = ball.material;
    this.ball.children[0].material = ball.children[0].material;
    this.ball.children[0].visible = !snow;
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
    this.ball.position.copy(this.pos);
    this.ball.updateMatrixWorld();
    return true;
  }

  grab() {
    const g = this.game;
    this.state = CARRY;
    this.t = 0;
    g.rig.play.grab = 1;
    g.rig.play.sniff = 0;
    this.pos.copy(this.mouth);
    this.shadow.visible = false;
    g.sound('catch',this.pos,1);
  }

  floor(x,z) {
    const y = this.game.ground(x,z);
    return this.field ? Math.max(y,this.field.floor(x,z)) : y;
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
    this.aim.y = this.floor(this.aim.x,this.aim.z)+BALL_RADIUS;
    this.t = this.idle = this.bounces = 0;
    this.state = WINDUP;
    this.ball.visible = true;
    this.ball.scale.setScalar(1);
    this.shadow.visible = false;
  }

  prepare(dt) {
    const g = this.game, pose = g.owner.pose;
    if (g.park && this.field) this.clear();
    if (!g.park) {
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
    if (this.state === WINDUP) {
      const s = this.t;
      pose.toss = s < .34 ? -.84*Math.sin(s/.34*1.571) : -.84 + 2.31*clamp((s-.34)/.24);
      pose.hold = .17;
    } else if (this.state === FLYING) {
      pose.toss = 1.47 * (1 - clamp(this.t/.5));
      pose.hold = 0;
    } else if (this.state === TAKE) {
      g.rig.play.sniff = Math.max(g.rig.play.sniff, .93*clamp(this.t/.22));
    } else if (this.state === GIVE) pose.kneel = pose.pat = Math.sin(Math.PI*clamp(this.t/.84));
  }

  update(dt) {
    if (this.busy) {
      this.advance(dt);
      const g = this.game;
      let scale = this.shadow.visible ? ballScale(this.pos.distanceTo(g.position)) : 1;
      // The first-person camera is a muzzle length away. Scale the
      // close-up with the head so a small dog still sees over the ball.
      if (g.nose.pov && this.state >= TAKE) {
        const atMouth = clamp(1-this.pos.distanceTo(this.mouth)/.21);
        scale += (.62*g.rig.breed.scale-scale)*atMouth;
      }
      this.ball.scale.setScalar(scale);
      this.ball.position.copy(this.pos);
      if (this.shadow.visible && scale>1) {
        this.ball.position.y = Math.max(this.pos.y, this.shadow.position.y-.019+BALL_RADIUS*scale);
        this.shadow.scale.multiplyScalar(scale);
      }
    }
    // The city freezes the scene's world matrices. Also update while the
    // officer is borrowing the ball, even though no fetch is in progress.
    if (this.ball.visible) this.ball.updateMatrixWorld();
    if (this.shadow.visible) this.shadow.updateMatrixWorld();
  }

  advance(dt) {
    const g = this.game, r = g.rig.play, p = this.pos, v = this.v;
    const owner = g.owner, rig = owner.human.rig;
    const mouth = this.jaw();
    if (this.state === WINDUP) {
      rig.handAt(1,p);
      if (this.t < .54) return;
      const time = this.field ? .82+.047*Math.min(14,p.distanceTo(this.aim)) : 1.56;
      v.subVectors(this.aim, p).multiplyScalar(1/time);
      v.y += GRAVITY * time * .5;
      this.state = FLYING;
      this.t = 0;
      if (g.park) g.friends.joinFetch(this.aim,p);
      g.sound('toss', p, 1);
      return;
    }
    if (this.state === GIVE) {
      rig.handAt(1, this.test);
      p.lerpVectors(this.start, this.test, clamp(this.t/.42));
      if (this.t > .84) {
        this.returns++;
        this.clear(true);
      }
      return;
    }
    if (this.state === CARRY) {
      if (this.snatch && this.t<.09) p.lerpVectors(this.start,mouth,this.t/.09);
      else p.copy(mouth);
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
        this.t = 0; this.state = GIVE; r.grab = 0;
        g.sound('praise', owner.position, 1);
      }
      return;
    }
    let caught = false;
    if (this.state === FLYING) {
      const steps = Math.max(1,Math.ceil(dt*75)), step = dt/steps;
      for (let i = 0; i < steps; i++) {
        this.test.copy(p);
        p.addScaledVector(v,step);
        v.y -= GRAVITY*step;
        const outside = this.field ? this.t>.35 && !this.field.canThrow(this.aim,p.x,p.z) : dogParkAt(p.x,p.z) !== g.park;
        if (outside || g.cm.dogContact(p,BALL_RADIUS,.11,true)) {
          p.copy(this.test);
          v.x *= -.42; v.z *= -.42;
        }
        const y = this.floor(p.x,p.z) + BALL_RADIUS;
        if (p.y <= y) {
          p.y = y;
          v.y = Math.abs(v.y)*.48; v.x *= .29; v.z *= .29;
          if (++this.bounces <= 2) g.sound('bounce', p, v.y*.21);
          if (v.y < .45 || this.bounces > 4) { this.t = 0; this.state = LOOSE; break; }
        }
        if (this.t > .26 && mouth.distanceToSquared(p) < (g.airborne ? .87 : .52)**2 &&
            (!this.field || g.cm.dogSight(g.position,p,false) === 1)) {
          caught = true;
          this.catches++;
          break;
        }
      }
      this.ball.rotation.x += dt*11; this.ball.rotation.z += dt*4;
      if (this.t > 5) { p.y = this.floor(p.x,p.z)+BALL_RADIUS; this.state = LOOSE; }
    }
    if (this.state === LOOSE && !g.airborne && (g.position.x-p.x)**2+(g.position.z-p.z)**2 < 1.08**2 &&
        (!this.field || g.cm.dogSight(g.position,p,false) === 1)) {
      this.state = TAKE;
      this.t = 0;
    }
    if (this.state === TAKE) {
      p.lerp(mouth, clamp(this.t/.25));
      caught = this.t >= .22;
    }
    if (caught) return this.grab();
    this.shadow.visible = true;
    this.shadow.position.set(p.x,this.floor(p.x,p.z)+.019,p.z);
    this.shadow.scale.setScalar(1 + (p.y-this.shadow.position.y)*.21);
  }
}
