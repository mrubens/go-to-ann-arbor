// The same bar serves Argus, UMMA and the Michigan League. While the barista works
// the cup belongs to the shop. Once picked up it follows the player,
// even after the interior has unloaded.
import * as THREE from 'three/webgpu';
import { PERSON_BONES } from './pedestrians.js';
import { cupBase, handsBusy, liftCup, paperCup } from './takeaway.js';

const { clamp, smoothstep:ease } = THREE.MathUtils;
const head = new THREE.Vector3(), turn = new THREE.Quaternion(), pitch = new THREE.Quaternion();
const forward = new THREE.Vector3(), level = new THREE.Quaternion();
const right = new THREE.Vector3(1,0,0), up = new THREE.Vector3(0,1,0);
const hand = new THREE.Vector3(), size = new THREE.Vector3();
const lastSip = 5;
const freeHand = p => p.rig.leash === 1 ? 1 : 0;

// These two gaps in the equipment leave the cup clear of the register,
// the espresso machine and both grinders.
const liberty = coffeeBar(-312.2, 73.3);
export const { west, east } = liberty;
export function coffeeBar(x, rail, barista, yaw = 0) {
  // The League is tilted two degrees off the street grid. Use the
  // same line for the cup, staff and player. At the far end even
  // that small tilt puts an axis-aligned stop behind the collider.
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const along = (u, depth = 0) => x + cs*u + sn*depth;
  const lineZ = (at, depth = 0) => rail + (depth - (at-x)*sn)/cs;
  return { x, rail, barista, yaw, cs, along, lineZ, west:along(-.81,.14), east:along(1.72,.14) };
}
// Look in from the end of the counter so the espresso machine doesn't
// hide the barista's hands. Keep the camera inside the west wall.
const westView = { across:-.88, back:.37, height:2.15, aim:.52 };
const eastView = { across:1.02, back:.49, height:2.15, aim:-.52 };

export function takeCup(rig, hand, offer, t) {
  // Close on the sleeve before the handoff, even on a slow frame.
  if (t>1.1) rig.reachCup(hand,offer,ease(t,1.1,1.72),up,.2,.68*(1-ease(t,1.54,1.76)));
}

export function coffeeCup(group,name) {
  const mesh = new THREE.Mesh(paperCup(true, true), new THREE.MeshStandardNodeMaterial({ vertexColors:true, roughness:.81 }));
  mesh.name = name;
  mesh.matrixAutoUpdate = mesh.visible = false;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.material.userData.snow = 0;
  group.add(mesh);
  return mesh;
}

export class CoffeeOrder {
  constructor(group,shop) {
    this.group = group;
    this.shop = shop;
    this.bar = shop.sp.coffeeBar ?? liberty;
    this.offer = new THREE.Vector3();
    this.focus = this.sips = this.serial = 0;
    this.end();
  }

  end() {
    this.waiting = this.carrying = false;
    this.ready = false;
    this.age = this.t = this.clock = this.taste = 0;
    if (this.cup) this.cup.visible = false;
    this.seat = null;
  }

  canOrder(p) {
    const { x,y,z } = p.position;
    const { x:machine, lineZ, yaw } = this.bar;
    const rail = lineZ(x);
    return this.shop.near && this.shop.openNow && (this.bar.barista?.here || this.shop.visits) &&
      x > machine-1.88 && x < machine+2.08 && z > rail-1.47 && z < rail &&
      Math.abs(y-this.shop.sp.rooms[0].floor)<.17 && Math.cos(p.heading-yaw)>.47 &&
      !p.sitting && !p.jumping && !p.jumpPrep && !handsBusy(p);
  }

  action(p, camera, cm) {
    if (this.waiting) {
      if (cm) this.end();
      return 'Cancel order';
    }
    if (this.carrying || !this.canOrder(p)) return '';
    if (cm) {
      this.visit = cm.visitSerial;
      this.serial++;
      this.hand = freeHand(p);
      const { west:left, east:right, lineZ } = this.bar;
      const x = p.position.x < (left+right)/2 ? left : right;
      this.counterView = x === left ? westView : eastView;
      this.offer.set(x,this.shop.sp.rooms[0].floor+.99+cupBase,lineZ(x,.14));
      this.center = x + (this.hand ? .17 : -.17);
      this.waiting = true;
      this.sips = this.age = this.t = 0;
      this.cup ??= coffeeCup(this.group,'Takeaway coffee');
    }
    return 'Order coffee';
  }

  approach(cm,p,dt,speed,radius) {
    if (speed < 0 || cm.keys.left || cm.keys.right) {
      this.end();
      return speed;
    }
    const turn = p.heading-this.bar.yaw;
    const angle = Math.atan2(Math.sin(turn),Math.cos(turn));
    p.heading -= clamp(angle,-dt*3.3,dt*3.3);
    // Give a customer already at the bar room to turn and walk past.
    // Pressing against their back would block their first sideways step.
    const rail = this.bar.lineZ(this.center);
    const guest = this.shop.visits?.guests?.find(g => g.spot.here && g.spot.visit==='coffee' &&
      Math.abs(g.position.x-this.center)<.79 && g.position.z>rail-.86);
    const stop = guest ? guest.position.z-.81 : this.bar.lineZ(this.center,-radius);
    const dx = this.center-p.position.x, dz = stop-p.position.z;
    this.direction = Math.atan2(dx,dz);
    return Math.abs(angle)<.27 ? Math.min(1.12,Math.hypot(dx,dz)*5) : 0;
  }

  // Shared with the shop's service clock until the hand reaches the cup.
  get lean() {
    return (.26+.15*(1-ease(this.scale,.76,1))) * ease(this.t,1.19,1.78)*(1-ease(this.t,1.92,2.5));
  }

  receive() {
    this.ready = this.waiting = false;
    this.carrying = true;
    this.age = 0;
  }

  get consumeLabel() { return 'Sip coffee'; }
  consume() {
    if (this.carrying && !this.taste && this.sips < lastSip) this.taste = .001;
  }

  update(cm,dt) {
    const p = cm.entities.person;
    const away = cm.activeMode!=='person' || cm.visitSerial!==this.visit;
    if (this.waiting || this.carrying) {
      if (away || handsBusy(p) ||
          this.waiting && (!this.canOrder(p) || cm.observing || (!this.t && this.age>20))) this.end();
    }
    if (away) this.focus = 0;
    else if (this.waiting || this.carrying && this.t < 2.5) this.focus = Math.min(1,this.focus+dt*1.6);
    else if (!this.taste || this.taste > 1 || cm.viewInside || Math.abs(p.speed)>.4)
      this.focus = Math.max(0,this.focus-dt*1.25);
    if (p.rig) p.rig.tasting = 0;
    if (!this.waiting && !this.carrying) return;
    this.age += dt;
    this.clock += dt;
    this.scale = p.rig.s;
    if (this.waiting) {
      this.ready = Math.abs(p.position.x-this.center)<.07 && p.position.z>this.bar.lineZ(this.center,-.54) &&
        Math.abs(p.speed)<.16 && Math.cos(p.heading-this.bar.yaw)>.99;
      return;
    }
    this.t += dt;
    if (p.sitting !== this.seat) {
      this.age = 0;
      this.seat = p.sitting;
    }
    if (cm.observing) return;
    if (this.seat && !this.seat.motion?.leaving && this.age > 8) this.consume();
    if (this.taste && this.t>2.45) {
      const t = this.taste;
      this.taste += dt;
      if (t < 1.54 && this.taste >= 1.54) this.sips++;
      if (this.taste >= 2.54 && this.sips < lastSip) this.taste = this.age = 0;
      if (this.taste >= 3.14) this.end();
    }
  }

  poseGuest(cm,p) {
    const cup = this.cup;
    if (!cup) return;
    cup.visible = false;
    const rig = p.rig;
    if (this.waiting) {
      takeCup(rig,this.hand,this.offer,this.t);
      return;
    }
    if (!this.carrying || cm.observing) return;
    const t = this.taste;
    const lift = ease(t,.06,1.04)*(1-ease(t,1.76,2.53));
    const tip = ease(t,1.03,1.46)*(1-ease(t,1.49,1.77));
    if (lift) {
      rig.tasting = .24*tip;
      // Looking up and to the side can lift the elbow past the shoulder.
      // Turn back toward the cup as it rises, leaving the orbit alone.
      rig.chestTransform(forward,level);
      forward.set(0,0,1).applyQuaternion(level);
      level.setFromAxisAngle(up,Math.atan2(forward.x,forward.z));
      rig.headTransform(head,turn);
      turn.rotateTowards(level, Math.max(0,turn.angleTo(level)-.13)*ease(lift,0,.86));
      if (!cm.viewInside) turn.multiply(pitch.setFromAxisAngle(right,.12*lift-.14*tip));
      rig.writeBone(PERSON_BONES.HEAD,turn,head);
    }
    const rest = this.sips===lastSip ? ease(t,2.26,3.14) : 0;
    liftCup(rig,lift,tip,this.clock,p.sitting,cup.matrix,this.offer,1-ease(this.t,1.86,2.52),this.hand,1-rest);
    if (rest) {
      // The empty cup tips with the palm as the arm returns to its swing.
      rig.boneTransform(this.hand ? PERSON_BONES.GRIP_R : PERSON_BONES.GRIP_L,hand,turn);
      const axis = size.set(this.hand ? 1 : -1,0,0).applyQuaternion(turn);
      head.setFromMatrixColumn(cup.matrix,1);
      pitch.setFromUnitVectors(head,axis).multiply(turn.setFromRotationMatrix(cup.matrix));
      cup.matrix.makeRotationFromQuaternion(pitch).setPosition(hand);
      cup.matrix.scale(size.setScalar(1-ease(rest,.76,1)));
    }
    cup.visible = true;
    cup.updateMatrixWorld(true);
  }
}
