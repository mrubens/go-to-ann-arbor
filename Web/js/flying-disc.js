// One shallow shell with a rolled rim. The inset bands are part of the
// mesh, so the off-centre flashes show spin without a texture or decal.
import * as THREE from 'three/webgpu';

export const DISC_RADIUS = .118, DISC_REST = .016;
const ease = THREE.MathUtils.smoothstep;

export function discGeometry() {
  const profile = [
    [0,.01],[.09,.005],[.105,.002],[.108,-.002],[.108,-.011],
    [.111,-.014],[.115,-.014],[DISC_RADIUS,-.01],[DISC_RADIUS,.004],
    [.115,.009],[.108,.011],[.098,.011],[.094,.011],[.079,.012],[.073,.013],[0,.015]
  ].map(([r,y])=>new THREE.Vector2(r,y));
  const geo = new THREE.LatheGeometry(profile,48).toNonIndexed();
  const colors = new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3);
  const orange = new THREE.Color(0xff5005), gold = new THREE.Color(0xffde28);
  const cream = new THREE.Color(0xfff4cf), navy = new THREE.Color(0x192859);
  for (let i=0; i<colors.count; i+=6) {
    const j = i/6, ring = j%(profile.length-1), sector = Math.floor(j/(profile.length-1));
    const flash = (sector+ring)%24;
    const color = ring===11 ? cream : ring===13 ? gold :
      ring>=8 && ring<=12 && flash<5 ? (flash===4 ? navy : gold) : orange;
    for (let k=i; k<i+6; k++) colors.setXYZ(k,color.r,color.g,color.b);
  }
  return geo.setAttribute('color',colors);
}

// Tilt the flight plane first, then spin around the disc's own normal.
export function orientDisc(disc,yaw,pitch,bank,spin=0) {
  disc.rotation.set(-pitch,yaw,bank,'YXZ');
  disc.rotateY(spin);
}

export class DiscFlight {
  constructor() {
    this.start = new THREE.Vector3();
    this.end = new THREE.Vector3();
  }

  begin(from,to,curve,low,land) {
    this.start.copy(from);
    this.end.copy(to);
    const x = to.x-from.x, z = to.z-from.z, range = Math.hypot(x,z);
    this.yaw = Math.atan2(x,z);
    this.drag = Math.max(.01,range*.034);
    this.rate = Math.expm1(this.drag);
    this.bank = curve*Math.min(.24,range*.024);
    this.side = this.bank*range*.23;
    this.loft = land ? Math.min(.58,range*.054) : low ? .032 : .46;
    this.duration = land ? Math.min(2.6,.76+range*.12) : .57+range*.106;
    this.spin = Math.PI*2*Math.round(this.duration*4.6);
    return this.duration;
  }

  at(p,t) {
    // Quadratic drag along the throw. Let the disc bank back to its
    // mark and lose lift late, as airspeed drops.
    const s = Math.log1p(t*this.rate)/this.drag;
    const sweep = this.side*4*s*(1-s);
    p.lerpVectors(this.start,this.end,s);
    p.x += Math.cos(this.yaw)*sweep;
    p.z -= Math.sin(this.yaw)*sweep;
    p.y = THREE.MathUtils.lerp(this.start.y,this.end.y,t) + 4*t*(1-t)*this.loft*(.55+.9*t);
  }

  orient(disc,t) {
    orientDisc(disc,this.yaw,.09-.15*t*t,this.bank*4*t*(1-t),this.spin*t*(1.12-.12*t));
  }
}

const target = new THREE.Vector3();
function blend(v,k,x,y,z) { v.lerp(target.set(x,y,z),k); }

// Catch between open palms, shift to the right hand, sweep across the
// chest and follow through to the right. Targets are in body space.
export function backhand(pose,t,caught,low,lowThrow) {
  const l = pose.hands[0], r = pose.hands[1];
  const reach = ease(caught,-.49,-.08)*(1-ease(caught,.09,.43));
  const load = ease(t,-.54,-.2), release = ease(t,-.2,0);
  const follow = ease(t,0,.23), rest = ease(t,.23,.64);
  const dip = lowThrow ? load*(1-follow) : 0;
  pose.reach = reach;
  pose.twist = (.68*load-.82*release-.47*follow)*(1-rest);
  pose.lean = .09+.42*dip+(low ? .51 : .11)*reach;
  pose.drop = .04+.235*dip+(low ? .255 : .03)*reach;
  l.set(-.23,1.08,.26); r.set(.23,1.02,.3);
  blend(l,reach,-.04,low ? .63 : 1.18,.48);
  blend(r,reach,.04,low ? .51 : 1.06,.48);
  blend(l,load,-.42,1.14,.18);
  blend(r,load,-.22,lowThrow ? .78 : 1.06,.36);
  blend(l,release,-.53,1.07,-.06);
  blend(r,release,.26,lowThrow ? .61 : 1.09,.56);
  blend(l,follow,-.34,.92,-.29);
  blend(r,follow,.72,lowThrow ? .98 : 1.24,.26);
  blend(l,rest,-.23,1.08,.26);
  blend(r,rest,.23,1.02,.3);
}

export class DiscThrow {
  constructor() {
    this.hands = [new THREE.Vector3(),new THREE.Vector3()];
    this.grips = this.look = this.fold = 0;
    this.pitch = .04;
    this.spread = .09;
  }

  aim(human,t) {
    backhand(this,t,10,false,false);
    const s = Math.sin(human.heading), c = Math.cos(human.heading);
    for (let i=0; i<2; i++) {
      const v = this.hands[i];
      v.set(s*v.z-c*v.x,v.y,c*v.z+s*v.x).multiplyScalar(human.rig.s).add(human.position);
    }
  }
}
