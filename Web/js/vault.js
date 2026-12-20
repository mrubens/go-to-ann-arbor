// The same short movement can finish on a car, down inside its bed,
// or back on the ground beyond a fence. Distances are measured along
// the approach, with the hand/paw contact fixed to the lip.
import { Object3D, Vector3 } from 'three/webgpu';

const mix = (a,b,t) => a+(b-a)*t;
function ease(a,b,t) {
  const u = Math.max(0,Math.min(1,(t-a)/(b-a)));
  return u*u*(3-2*u);
}
const pair = () => [[0,0,0],[0,0,0]];

export class Vault {
  constructor() {
    this.active = false;
    this.end = new Vector3();
  }

  start(e,to,lip,edge,dog) {
    const p = e.position, dx = to.x-p.x, dz = to.z-p.z;
    this.span = Math.hypot(dx,dz);
    this.edge = Math.min(edge,this.span-.1);
    this.end.copy(to);
    this.angle = Math.atan2(dx,dz);
    this.startYaw = e.heading;
    this.carYaw = null;
    this.lip = lip;
    this.from = p.y;
    this.high = lip-to.y;
    this.dog = dog;
    this.scale = dog ? e.rig.breed.scale : e.rig.s;
    this.duration = (dog ? .47 : .62)+.19*(lip-p.y)+.11*this.high+.08*Math.max(0,this.span-1.4);
    this.active = true;
    this.t = 0;
    this.pose(e);
  }

  follow(frame,x,z,y) {
    const yaw = frame.yaw;
    if (this.carYaw != null) {
      const turn = Math.atan2(Math.sin(yaw-this.carYaw),Math.cos(yaw-this.carYaw));
      this.startYaw += turn;
      this.angle += turn;
    }
    this.carYaw = yaw;
    this.from += y-this.end.y;
    this.lip = y+this.high;
    frame.at(this.end,x,y-frame.y,z);
  }

  pose(e) {
    const t = this.t, s = this.scale, edge = this.edge, to = this.end;
    const push = ease(.06,.58,t), settle = ease(.59,.99,t);
    const contact = Math.max(0,edge-(this.dog ? .32 : .4)*s);
    const along = mix(mix(0,contact,ease(0,.35,t)),mix(edge,this.span,ease(.55,1,t)),ease(.3,.63,t));
    const sn = this.sn = Math.sin(this.angle), cs = this.cs = Math.cos(this.angle);
    this.reach = edge-along;
    const diff = this.angle-this.startYaw;
    e.heading = this.startYaw+Math.atan2(Math.sin(diff),Math.cos(diff))*ease(0,.32,t);
    const drop = Math.sin(Math.PI*ease(0,.24,t));
    const land = Math.sin(Math.PI*ease(.84,1,t));
    const height = this.dog
      ? mix(mix(this.from,this.lip+.074*s,push),to.y,settle)
      : mix(mix(this.from+.95*s,this.lip+.58*s,push),to.y+.95*s,settle)-.95*s;
    e.position.set(to.x+sn*(along-this.span),height,to.z+cs*(along-this.span));
    this.dip = .125*drop+.146*land;
    if (this.dog) {
      const r = e.rig.play;
      r.pitch = -.54*Math.sin(Math.PI*ease(.04,.58,t))+.39*Math.sin(Math.PI*ease(.55,.98,t));
      r.air = ease(.06,.26,t)*(1-ease(.74,1,t));
      r.lean = 0;
      r.land = land;
    }
  }

  paw(f,side,front,scale) {
    const t = this.t, toe = f.p;
    const hold = front ? ease(.19,.365,t)*(1-ease(.47,.64,t)) :
      ease(.52,.67,t)*(1-ease(.74,.91,t));
    const x = this.end.x+(this.edge-this.span)*this.sn+side*.088*scale*this.cs;
    const z = this.end.z+(this.edge-this.span)*this.cs-side*.088*scale*this.sn;
    toe.x = mix(toe.x,x,hold);
    toe.z = mix(toe.z,z,hold);
    toe.y = mix(toe.y,this.lip+.015,hold);
    f.pitch *= 1-hold;
  }

  human(e) {
    const root = this.root ??= new Object3D();
    const p = this.poseData ??= {
      hip:[0,0,0], shoulder:[0,0,0], head:[0,0], foot:[0,0,0],
      hands:pair(), ankles:pair(), knees:pair(), footTurns:[0,0],
    };
    const t = this.t, s = this.scale;
    root.position.copy(e.position);
    root.rotation.y = e.heading;
    const lean = .08+.95*Math.sin(Math.PI*ease(.01,.86,t))+.28*this.dip;
    const height = (.95-this.dip)*s;
    p.hip[1] = height-.06;
    p.hip[2] = -.02;
    p.shoulder[1] = p.hip[1]+.45*Math.cos(lean);
    p.shoulder[2] = p.hip[2]+.45*Math.sin(lean);
    p.head[1] = .33*Math.sin(Math.PI*t);
    const lip = this.lip-e.position.y;
    const spread = Math.sin(Math.PI*ease(.16,.91,t));
    for (let i=0;i<2;i++) {
      const sign = 1-i*2, delay = i*.095;
      const hand = p.hands[i], ankle = p.ankles[i], knee = p.knees[i];
      const grip = ease(.01,.25+delay*.35,t)*(1-ease(.475+delay,.73+delay,t));
      hand[0] = sign*s*(.22+.14*spread);
      hand[1] = mix(height-(.13-.28*spread)*s,lip+.078*s,grip);
      hand[2] = mix(-sign*.26*s*spread,this.reach,grip);
      const swing = Math.sin(Math.PI*ease(.15+delay,.83+delay,t));
      const over = ease(.35+delay,.62+delay,t);
      const cross = Math.sin(Math.PI*ease(.27+delay,.79+delay,t));
      knee[0] = sign*(.17+1.24*cross);
      knee[1] = .75*swing;
      knee[2] = 1;
      ankle[0] = sign*s*(.107+.245*cross);
      ankle[1] = (.087+.21*swing+.16*cross)*s;
      if (cross>0) ankle[1] = Math.max(ankle[1],mix(ankle[1],lip+.15*s,cross));
      ankle[2] = s*mix(-.32,.30,over)*swing;
      p.footTurns[i] = sign*(.08+.5*cross);
    }
    e.rig.perch(root,p);
  }
}
