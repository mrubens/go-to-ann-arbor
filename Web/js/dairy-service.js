// Walk up to a tub. The server comes to that spot and passes a cone
// over the glass. The player can still walk or look around.
import * as THREE from 'three/webgpu';
import { ORIGIN_X, ORIGIN_Z, FRONT, cases, flavors } from './dairy-layout.js';
import { workCounter } from './counter-staff.js';
import { coneOf } from './dairy-cone.js';
import { PERSON_BONES } from './pedestrians.js';

const { smoothstep: ease, clamp, lerp } = THREE.MathUtils;
const rail = ORIGIN_X + FRONT, handoff = 1.75, sleeve = .061;
const up = new THREE.Vector3(0,1,0), axis = new THREE.Vector3();
const target = new THREE.Vector3(), palm = new THREE.Vector3();
// The left hand's knuckles are mirrored. Keep the thumb on top of the
// sleeve in both hands without changing the axis of the cone itself.
const grip = new THREE.Vector3();
const holdCone = (hand, direction) => hand ? direction : grip.copy(direction).negate();
const head = new THREE.Vector3(), turn = new THREE.Quaternion();
const nod = new THREE.Quaternion(), right = new THREE.Vector3(1, 0, 0);
const contact = 1.07, swallow = 1.33, lower = 1.95, release = 2.32;
const freeHand = p => p.rig.leash === -1 ? 0 : 1;
const busy = p => p.fallen || p.riding || p.swimming || p.sled || p.swing || p.chute ||
  p.onBus || p.golf || p.fishing || p.hookGame || p.footing?.vault.active || p.rig.pet?.target;

// Looking farther down selects the row nearest the aisle. Walking the
// length of the counter also works with just a keyboard.
export function selectedTub(p, camera) {
  const yaw = p.heading + (camera?.orbitYawOffset || 0), dx = Math.sin(yaw);
  if (dx > -.55 || Math.sin(p.heading) > -.35) return;
  const near = (camera?.orbitPitchOffset ?? .09) > .27;
  const x = cases[0].rows[+near][0].x;
  const z = p.position.z - ORIGIN_Z + (ORIGIN_X + x - p.position.x) * Math.cos(yaw) / dx;
  for (const {a,b,rows} of cases) {
    if (z<a-.005 || z>b+.005) continue;
    const row = rows[+near];
    return row[clamp(Math.floor((b-z)*row.length/(b-a)), 0, row.length-1)];
  }
}

export class DairyService {
  constructor(group, dairy) {
    this.group = group;
    this.shop = dairy;
    this.waiting = this.carrying = false;
    this.focus = this.lift = 0;
    this.bites = 0;
    this.t = this.age = this.eat = 0;
    this.pass = new THREE.Vector3();
    this.receiving = new THREE.Vector3();
    this.scoop = null;
  }

  canOrder(p) {
    const {x,y,z} = p.position;
    return x > rail && x < rail+1.19 && z > ORIGIN_Z+1.28 && z < ORIGIN_Z+9.29 &&
      this.shop.near && this.shop.sp.open() && Math.abs(y-this.shop.sp.rooms[0].floor)<.16 &&
      !p.sitting && !p.jumping && !p.jumpPrep && !busy(p);
  }

  // Same priority on keyboard, touch and controller. Eat is the fallback
  // only when there is no other nearby action such as Sit or Get in.
  action(p, camera, cm) {
    if (this.waiting) {
      if (cm) this.end();
      return 'Cancel order';
    }
    if (this.carrying || !this.canOrder(p)) return '';
    const tub = selectedTub(p, camera);
    if (!tub) return '';
    if (cm) this.order(p, tub.flavor, cm.visitSerial);
    return 'Order ' + flavors[tub.flavor][0];
  }

  order(p, flavor, visit) {
    this.visit = visit;
    this.hand = freeHand(p);
    this.center = p.position.z;
    this.waiting = true;
    this.age = this.t = this.bites = 0;
    this.item ??= coneOf(this.group);
    this.item.fill(flavor);
  }

  end() {
    if (this.item) this.item.cone.visible = false;
    this.resetExpression();
    this.waiting = this.carrying = false;
    this.scoop = null;
    this.t = this.age = this.eat = 0;
    this.seat = null;
  }

  bite() {
    if (this.carrying && !this.eat) this.eat = .001;
  }

  // Turn and close the last half step using normal locomotion. Any
  // steering out of it wins. No snapping through a customer in line.
  approach(cm, p, dt, speed, radius) {
    if (speed < 0 || cm.keys.left || cm.keys.right) {
      this.end();
      return speed;
    }
    const delta = -Math.PI/2 - p.heading;
    const angle = Math.atan2(Math.sin(delta), Math.cos(delta));
    p.heading += clamp(angle, -dt*3.4, dt*3.4);
    return Math.abs(angle)<.12 ? Math.min(1.12, Math.max(0, (p.position.x-rail-radius)*5)) : 0;
  }

  update(cm, dt) {
    const p = cm.entities.person;
    if (this.carrying || this.waiting) {
      // A customer at the far end can take most of the wait allowance.
      // Only count time before the server starts our scoop.
      const timedOut = this.t === 0 && this.age + dt > 9;
      if (cm.activeMode!=='person' || cm.visitSerial!==this.visit || busy(p) ||
          (this.waiting && (timedOut || !this.canOrder(p) || Math.abs(p.position.z-this.center)>.45 || cm.observing))) {
        this.end();
      }
    }
    if (p.rig) p.rig.tasting = 0;
    // A bite straight off the counter can start from the handoff view.
    // Don't pull back toward chase just as the lens starts to move in.
    if (cm.activeMode!=='person' || cm.visitSerial!==this.visit) this.focus = 0;
    else if (this.waiting || (this.carrying && this.t < handoff+.64)) this.focus = Math.min(1, this.focus + dt*1.6);
    else if (!this.eat || this.eat >= contact || cm.viewInside || Math.abs(p.speed) > .4) {
      this.focus = Math.max(0, this.focus - dt*1.25);
    }
    this.trackGuest(p, dt, cm);
  }

  resetExpression() {
    if (this.biteSmile) {
      this.biteSmile.showSmile(this.biteSmile.smile);
      this.biteSmile = null;
    }
  }

  // The server and the held cone use the same targets for everyone,
  // even when a customer takes their cone with them down the street.
  trackGuest(p, dt, cm) {
    this.resetExpression();
    if (!this.carrying && !this.waiting) return;
    this.age += dt;
    this.hand = freeHand(p);
    this.lift = clamp(this.lift + (cm?.viewInside && !p.sitting ? 1 : -1)*dt*3.6,0,1);
    const side = this.hand ? -1 : 1;
    // Meet lower and a little nearer the aisle for shorter avatars.
    if (this.waiting) {
      this.scale = p.rig.s;
      this.ready = p.position.x < rail+.528 && Math.abs(p.speed)<.17 && Math.sin(p.heading)<-.985;
      const small = 1-ease(this.scale,.76,1);
      this.pass.set(ORIGIN_X+3.97+.145*small, this.shop.sp.rooms[0].floor+1.486-.113*small, p.position.z+.175*side);
    }
    if (this.scoop && this.t>.45) this.scoop = null;
    if (this.carrying) {
      this.t += dt;
      if (this.seat!==p.sitting) {
        this.seat = p.sitting;
        this.age = 0;
      }
      if (p.sitting && !p.sitting.motion?.leaving && this.age > 4.1 && !cm?.observing) this.bite();
      if (this.eat && !cm?.observing) {
        if (this.eat < contact && this.eat + dt >= contact) this.bites++;
        this.eat += dt;
        if (this.eat > (this.bites >= 4 ? release : lower)) {
          this.eat = this.age = 0;
          if (this.bites>=4) this.end();
        }
      }
    }
  }

  stroll(p, dt) {
    p.rig.tasting = 0;
    if (this.age > (p.dog ? 13.5 : 4.3) && !p.node && !p.waiting &&
        !p.conversation && p.v < 2 && !p.rig.pet) this.bite();
    this.trackGuest(p,dt);
    // Redraw the cone only if the person is also drawn.
    this.item.cone.visible = false;
  }

  drawOnWalk(p) { this.poseGuest(null,p); }

  get lean() {
    if (!this.t) return 0;
    return (.316+.144*(1-ease(this.scale,.76,1))) * ease(this.t,1.02,1.63) * (1-ease(this.t,handoff,handoff+.44));
  }

  poseGuest(cm, p) {
    const t = this.t, rig = p.rig;
    if (t<=.98 && !this.carrying) return;
    const take = ease(t,.98,1.62), draw = ease(t,handoff,handoff+.52);
    const bite = this.eat;
    rig.tasting = .82*ease(bite,contact-.22,contact)*(1-ease(bite,swallow-.13,swallow+.1));
    if (bite > swallow-.05 && bite < lower) {
      const smile = .69 * ease(bite,swallow-.05,swallow+.21) * (1-ease(bite,swallow+.31,lower));
      rig.showSmile(Math.max(smile, rig.smile));
      this.biteSmile = rig;
    }
    const taste = ease(bite,0,contact) * (1-ease(bite,swallow,lower));
    // Advance the bite count once. Let the hand follow the shrinking
    // scoop continuously while the lips are still touching it.
    const eaten = this.bites - (bite >= contact ? 1-ease(bite,contact,swallow) : 0);
    const side = this.hand ? -1 : 1;
    const s = rig.s;
    rig.chestTransform(head,turn);
    const pov = ease(this.lift,0,1);
    target.set((.23-.075*pov)*side, .088+.221*pov + .016*Math.sin(t*4), .35+.184*pov).multiplyScalar(s)
      .applyQuaternion(turn).add(head);
    // Keep the point of the cone above the tabletop at rest.
    if (p.sitting) target.y = Math.max(target.y, p.position.y+p.sitting.hipY+.435);
    target.lerp(this.pass, 1-draw);
    rig.headTransform(head,turn);
    if (bite && !cm?.viewInside) {
      const tilt = .19*ease(bite,.08,contact-.21)*(1-ease(bite,swallow-.12,swallow+.35));
      turn.multiply(nod.setFromAxisAngle(right,tilt));
      rig.writeBone(PERSON_BONES.HEAD,turn,head);
    }
    // Move the top of the scoop to the mouth in the head's own frame.
    // Tip the wrist so the cone clears the chin on the way back down.
    const tip = ease(bite,.38,contact)*(1-ease(bite,swallow,swallow+.47));
    axis.set(.045*side,.83,-.56).applyQuaternion(turn).lerp(up,1-tip).normalize();
    palm.set(.01*side,.049,.118).multiplyScalar(s).applyQuaternion(turn).add(head)
      .addScaledVector(axis,-.134 + .015*eaten + .032*ease(eaten,3,4));
    target.lerp(palm,taste);
    const finish = this.bites>=4 ? 1-ease(bite,lower-.3,release) : 1;
    rig.carryHand(this.hand, target, holdCone(this.hand, axis), take*finish, .87*(1-ease(t,1.5,1.69)));
    rig.handAt(this.hand,this.receiving);
    if (!this.carrying) return;
    this.item.raise(this.receiving, axis, eaten);
    this.item.cone.visible = !cm?.observing && eaten<4;
  }

  serve(person, dt, time) {
    const { rig, spot } = person;
    const t = this.t;
    const serving = this.waiting || (this.carrying && t<handoff+.6);
    if (!serving) {
      rig.showSmile(0);
      workCounter(person,dt,time);
      return;
    }
    const draw = ease(t,handoff,handoff+.53);
    const dip = ease(t,0,.46) * (1-ease(t,.48,1));
    const offer = ease(t,1,1.61)*(1-draw);
    const low = 1-ease(this.scale,.76,1);
    rig.counterLean = .154*dip + (.219+.104*low)*offer;
    const walk = workCounter(person,dt,time,this.center-spot.z,.16*ease(t,0,.4)*(1-draw),.54*dip+.1*offer);
    rig.counterLean = 0;
    rig.showSmile(.56*ease(t,1.08,1.56)*(1-ease(t,1.94,2.33)));
    if (t>.01) {
      // Lift vertically before moving forward so the cone clears the
      // steel shelf. Each palm covers its own half of the paper sleeve.
      const out = ease(t,.91,1.6)*(1-ease(t,handoff,handoff+.36));
      target.set(ORIGIN_X+3.287, spot.y+lerp(1.025,1.58,ease(t,.42,.97)), this.pass.z);
      target.lerp(this.pass,out);
      const i = 1-this.hand;
      const release = ease(t,handoff-.045,handoff+.09);
      // Retreat around the sleeve before lifting back over the ledge.
      target.y += .119*out*ease(t,handoff+.055,handoff+.19) - sleeve;
      target.x -= .021*out;
      target.z += (i ? 1 : -1)*.123*out*ease(t,handoff-.01,handoff+.14);
      const retract = ease(t,handoff+.28,handoff+.6);
      // Let the elbow hang until the wrist is out over the glass.
      const high = .79*ease(out,.03,.64);
      rig.reachHand(i, target, ease(t,0,.37)*(1-retract), holdCone(i, up), high, .9*release);
      if (this.waiting && t>=.45) {
        rig.handAt(i,palm).y += sleeve;
        palm.lerp(this.receiving,ease(t,1.53,handoff));
        this.item.raise(palm,up);
      }
    }
    if (!this.waiting || (t===0 && (walk.rest<.18 || !this.ready))) return;
    if (t < .22 && t+dt >= .22) this.scoop = {x:rig.x,y:spot.y+.96,z:rig.z};
    if (t>=handoff) {
      this.carrying = true;
      this.waiting = false;
      this.age = 0;
    } else this.t = Math.min(handoff,t+dt);
  }
}
