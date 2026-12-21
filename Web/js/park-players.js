// A park player uses the pedestrian gait, ground contacts and two-bone
// arm solve. Times here are in seconds relative to release or impact.
import * as THREE from 'three/webgpu';
import { PersonRig } from './pedestrians.js';
import { backhand } from './flying-disc.js';
import { STRINGS, BARREL } from './park-equipment.js';

const detours = [0,.94,-.94,1.72,-1.72];
const ease = THREE.MathUtils.smoothstep;
const limit = THREE.MathUtils.clamp;
const ground = (p,x,z) => p.field.floor(x,z);
const normal = new THREE.Vector3(), across = new THREE.Vector3(), basis = new THREE.Matrix4();
const local = new THREE.Vector3();

// Pedestrian looks with the backpack put away. Pick a stable pair or
// trio for each site without building fresh rigs as the camera travels.
const looks = [47,18,122,55,16,65,22, 49,20,13,28,57,58,53, 44,51,76,17,60,35,10].map(seed=>({
  seed, female:seed%2, scale:.94+(seed%6)*.018,
  girth:.91+(seed%4)*.052, hair:seed%2 ? .69 : .21
}));

function blend(v,t,right,height,forward) {
  if (t) v.lerp(local.set(right,height,forward),t);
}

export class ParkPlayer {
  constructor(slot,gear) {
    this.slot = slot;
    this.rig = new PersonRig(looks[slot]);
    this.rig.sport = this;
    this.gear = gear;
    this.grips = gear?.name === 'bat' ? 2 : gear?.name === 'racket' ? 1 : 0;
    this.hands = [new THREE.Vector3(),new THREE.Vector3()];
    this.axis = new THREE.Vector3();
    this.left = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.contact = new THREE.Vector3();
    this.base = new THREE.Vector3();
    this.start = new THREE.Vector3();
    this.goal = new THREE.Vector3();
    this.reachDown = this.bend = this.fold = this.look = this.pitch = 0;
    this.stance = this.grips===2 ? 1.12 : 0;
    this.spread = this.grips===2 ? .166 : .085;
  }

  stand(field,along,right,heading) {
    this.field = field;
    const group = Math.abs(Math.round(field.x*13+field.z*37))%3;
    this.rig.applyLook(looks[this.slot+7*group]);
    const x = field.x+field.fx*along-field.fz*right;
    const z = field.z+field.fz*along+field.fx*right;
    this.base.set(x,field.floor(x,z),z);
    this.x = x; this.z = z;
    this.homeHeading = heading;
    this.face(heading);
    this.start.copy(this.base); this.goal.copy(this.base);
    this.rig.placed = false;
    this.reachDown = this.bend = this.fold = this.look = this.pitch = 0;
  }

  face(heading) {
    this.heading = heading;
    this.sin = Math.sin(heading); this.cos = Math.cos(heading);
  }

  step(right,forward) {
    this.start.set(this.x,0,this.z);
    this.goal.set(this.base.x-this.cos*right+this.sin*forward,0,this.base.z+this.sin*right+this.cos*forward);
  }

  move(t) {
    this.x = this.start.x+(this.goal.x-this.start.x)*t;
    this.z = this.start.z+(this.goal.z-this.start.z)*t;
  }

  pursue(dt,cm,x,z,focus,speed) {
    const dx=x-this.x, dz=z-this.z, d=Math.hypot(dx,dz);
    const heading = d>.08 ? Math.atan2(dx,dz) : focus ?
      Math.atan2(focus.x-this.x,focus.z-this.z) : this.homeHeading;
    const turn = heading-this.heading;
    this.face(this.heading+limit(Math.atan2(Math.sin(turn),Math.cos(turn)),-8*dt,8*dt));
    if (d<.01) return;
    const step = Math.min(d,dt*speed*Math.min(1,.27+d)*Math.max(0,Math.cos(turn)));
    if (!step) return;
    // A return to the original spot can cut across an obstacle the
    // player went around on the way out. Try a sidestep on the lawn.
    const f = this.field, floor = f.floor(this.x,this.z), aim = Math.atan2(dx,dz);
    for (const angle of detours) {
      const a = aim+angle;
      const nx = this.x+Math.sin(a)*step, nz = this.z+Math.cos(a)*step;
      if (!f.contains(nx,nz,-.42) || (f.half && !f.canThrow(this.base,nx,nz))) {
        if (!angle) return;
        continue;
      }
      local.set(nx,f.floor(nx,nz),nz);
      if (Math.abs(local.y-floor)>.25 || cm.dogContact(local,.31,1.82,true)) continue;
      this.x=nx; this.z=nz;
      break;
    }
  }

  // Map right, height, forward into the world. Positive x on a person
  // facing down +z is their left.
  world(v) {
    return v.set(this.sin*v.z-this.cos*v.x, v.y, this.cos*v.z+this.sin*v.x);
  }

  // Plan a shot to the far player's new foot placement. The final few
  // centimetres use the actual solved position of the glove or strings.
  aim(out,low) {
    const s = this.rig.s;
    if (this.grips===1) out.set(.48*s+.94*STRINGS,.99*s-.21*STRINGS,.32*s+.27*STRINGS);
    else if (this.grips===2) out.set(.34*s+.98*BARREL,1.07*s+.09*BARREL,.41*s+.16*BARREL);
    else if (this.field.disc) out.set(0,(low ? .57 : 1.12)*s,.48*s);
    else out.set(-.22*s,(low ? .75 : 1.23)*s,.46*s);
    this.world(out);
    out.x += this.goal.x; out.z += this.goal.z;
    out.y += this.field.floor(out.x,out.z);
    return out;
  }

  swing(t) {
    const [l,r] = this.hands, a = this.axis;
    const load = ease(t,-.66,-.22), hit = ease(t,-.22,0), follow = ease(t,0,.23);
    const ready = ease(t,.23,.74);
    this.twist = (-.57*load+.64*hit+.51*follow)*(1-ready);
    this.drop = .062+.055*load*(1-hit)-.045*follow*(1-ready);
    this.lean = .13+.08*load*(1-hit);
    if (this.grips===1) {
      r.set(.18,1.02,.4); a.set(.62,.65,.34);
      blend(r,load,.56,1.07,-.13); blend(a,load,.65,.36,-.72);
      blend(r,hit,.48,.99,.32); blend(a,hit,.94,-.21,.27);
      blend(r,follow,-.09,1.39,.44); blend(a,follow,-.58,.76,.23);
      blend(r,ready,.18,1.02,.4); blend(a,ready,.62,.65,.34);
      l.set(-.13,1.07,.4);
      blend(l,load,-.1,1.26,.53);
      blend(l,hit,-.56,1.19,.27);
      blend(l,follow,-.44,.92,.17);
      blend(l,ready,-.13,1.07,.4);
    } else {
      // Stand side-on in the box, hands just behind the back shoulder.
      // Uncoil the shoulders towards the pitch while the feet stay put.
      this.twist += .43+(.62*hit-.62*ready);
      r.set(.29,1.34,-.06); a.set(.25,.94,-.32);
      blend(r,load,.35,1.43,-.17); blend(a,load,-.06,.85,-.53);
      blend(r,hit,.34,1.07,.41); blend(a,hit,.98,.09,.16);
      blend(r,follow,-.18,1.37,.39); blend(a,follow,-.89,.3,-.24);
      blend(r,ready,.29,1.34,-.06); blend(a,ready,.25,.94,-.32);
      l.copy(r).addScaledVector(a,-.095);
    }
  }

  toss(t,caught,low,snow) {
    const [l,r] = this.hands;
    const reach = ease(caught,-.51,-.06)*(1-ease(caught,.04,.39));
    const pack = snow ? ease(t,-1.77,-1.32)*(1-ease(t,-1.21,-.69)) : 0;
    const load = ease(t,-.63,-.2), release = ease(t,-.2,0);
    const follow = ease(t,0,.21), rest = ease(t,.21,.66);
    this.twist = (-.52*load+.63*release+.34*follow)*(1-rest);
    this.fold = .46*pack;
    this.lean = .09+.14*follow*(1-rest)+.73*pack+(low ? .32 : .08)*reach;
    this.drop = .035+.04*load*(1-release)+.485*pack+(low ? .16 : .02)*reach;
    l.set(-.12,1.09,.35); r.set(.075,1.11,.35);
    blend(l,reach,-.22,low ? .75 : 1.23,.46);
    blend(r,reach,.11,low ? .91 : 1.19,.35);
    blend(l,pack,-.13,.105,.39); blend(r,pack,.075,.085,.41);
    blend(l,load,-.25,1.32,.47); blend(r,load,.41,1.62,-.27);
    blend(l,release,-.37,.99,.16); blend(r,release,.24,1.49,.55);
    blend(l,follow,-.35,.87,-.12); blend(r,follow,-.08,1.04,.49);
    blend(l,rest,-.12,1.09,.35); blend(r,rest,.075,1.11,.35);
    // Watching the dogs run downfield. Drop the catching stance, with
    // one hand at the hip or both arms loose by the sides.
    if (this.watching) {
      this.drop *= 1-this.watching;
      this.lean *= 1-this.watching;
      blend(l,this.watching,-.275,.82,.075);
      if (this.slot) blend(r,this.watching,.259,.98,.08);
      else blend(r,this.watching,.29,.815,.09);
    }
  }

  pose(dt,focus,t,caught,low,snow,reaction,lowThrow) {
    const [l,r] = this.hands, a = this.axis, s = this.rig.s;
    if (this.grips) this.swing(t);
    else if (this.field.disc) backhand(this,t,caught,low,lowThrow);
    else this.toss(t,caught,low,snow);
    if (reaction) {
      // Pause, turn to watch the thief and raise a free hand.
      const weight = ease(reaction,0,.35)*(1-ease(reaction,2,3.4));
      const wave = .16*Math.sin(reaction*10);
      this.drop *= 1-weight;
      this.lean *= 1-weight;
      if (!this.grips) blend(r,weight,.48+wave,1.83,.24);
      else if (this.grips===1) blend(l,weight,-.47+wave,1.83,.23);
      else {
        blend(r,weight,.3,.93,.19); blend(a,weight,.54,-.81,.21);
        l.copy(r).addScaledVector(a,-.095);
      }
    }
    // Swing with the actual footfalls, then crouch to the height of
    // the muzzle or the dropped toy. Keep the bat in both hands.
    this.bend += ((this.reachDown || 0)-this.bend)*(1-Math.exp(-dt*9));
    if (reaction && this.grips!==2) {
      const jog = ease(this.rig.speed,.12,2.7), swing = Math.cos(2*Math.PI*this.rig.phase);
      const bend = this.bend, low = bend*limit((1.15-focus.y+this.field.floor(this.x,this.z))/.96,0,1);
      this.fold = .52*low;
      this.lean += .14*jog+.65*low;
      this.drop += .46*low;
      blend(l,jog,-.27,1.05,.06+.36*swing);
      if (!this.grips) blend(r,jog,.27,1.05,.06-.36*swing);
      if (this.holding) {
        blend(l,1,-.16,1.08,.34);
      } else if (bend) {
        blend(l,bend,-.075,limit((focus.y-this.field.floor(this.x,this.z))/s,.1,1.32),.57);
      }
    }
    const y = this.field.floor(this.x,this.z);
    for (let i=0; i<2; i++) {
      const hand = this.world(this.hands[i]).multiplyScalar(s);
      hand.x += this.x; hand.y += y; hand.z += this.z;
    }
    if (this.grips) this.world(a).normalize();
    const dx = focus.x-this.x, dz = focus.z-this.z;
    const gap = Math.max(.15,Math.hypot(dx,dz));
    const yaw = Math.atan2(dx*this.cos-dz*this.sin,dx*this.sin+dz*this.cos);
    const k = 1-Math.exp(-dt*10);
    const look = yaw+this.stance;
    this.look += (limit(look>Math.PI ? look-2*Math.PI : look,-1.27,1.27)-this.look)*k;
    this.pitch += (limit(Math.atan2(y+s*1.56-focus.y,gap),-.54,.65)-this.pitch)*k;
    this.rig.update(dt,this.x,this.z,this.heading-this.stance,ground,this);
    this.rig.handAt(0,this.left);
    this.rig.handAt(1,this.right);
    const gear = this.gear;
    if (this.grips) {
      this.contact.copy(this.right).addScaledVector(a,this.grips===1 ? STRINGS : BARREL);
    } else if (this.field.disc) {
      this.contact.lerpVectors(this.right,this.left,this.reach*.5);
      this.contact.x += .085*this.sin*(1-this.reach);
      this.contact.z += .085*this.cos*(1-this.reach);
    } else {
      this.contact.copy(this.left);
      if (gear) {
        this.contact.y += .045;
        a.set(0,1,0);
      }
    }
    if (gear) {
      gear.visible = true;
      gear.position.copy(this.grips ? this.right : this.left);
      normal.set(this.sin,0,this.cos);
      across.crossVectors(a,normal).normalize();
      normal.crossVectors(across,a);
      gear.quaternion.setFromRotationMatrix(basis.makeBasis(across,a,normal));
      gear.updateMatrixWorld();
    }
  }
}
