// A couple of neighbours take turns throwing up the south lawn. Share
// the park games' ball, pedestrian rigs, interception and return rules.
import { Vector3, MathUtils } from 'three/webgpu';
import { BALL_RADIUS, ballAtMouth } from './dog-fetch.js';
import { dogRig, freeStride, stepDog } from './dog-stride.js';
import { dressAs } from './dog-walking.js';
import { LIFE } from './street-life.js';

const {clamp,smoothstep} = MathUtils;
const angle = a => a-2*Math.PI*Math.round(a/(2*Math.PI));
const starts = [-2.3,1.2,-.72,2.68];
const gap = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);

export class LawnFetch {
  constructor(match) {
    this.m = match;
    this.dogs = [3,8,2,10].map((breed,i)=>freeStride(dressAs(dogRig(57+i),breed)));
    this.ground = (x,z) => match.field.floor(x,z);
    this.v = new Vector3();
    this.mouth = new Vector3();
  }

  arrive() {
    const {field:f,players} = this.m;
    players[0].stand(f,-11.6,-1.63,Math.PI-.21);
    players[1].stand(f,-10.85,1.42,Math.PI+.26);
    for (const p of players) p.watching=0;
    this.count = LIFE.weekday===0 || LIFE.weekday===6 ? 4 : 3;
    for (let i=0;i<this.count;i++) {
      const d=this.dogs[i];
      d.x=f.x+starts[i]; d.z=f.z+8.9-(i%3)*.9;
      d.y=this.ground(d.x,d.z);
      d.yaw = Math.atan2(players[0].x-d.x,players[0].z-d.z);
      d.vx=d.vz=d.speed=d.turn=d.play.grab=d.play.bark=d.play.sniff=0;
      d.active=false;
    }
  }

  ready() {
    const m=this.m, f=m.field, n=m.serve;
    this.state='windup';
    this.time=0;
    this.delay=n ? 1.48+.47*Math.sin(3.83*n) : .94;
    this.lead=n%this.count;
    m.receiver=1-m.sender;
    const x=f.x+7.1*Math.sin(2.36*n+.23), z=f.z-2.1-2.9*Math.cos(2.77*n);
    m.to.set(x,this.ground(x,z)+BALL_RADIUS,z);
  }

  launch() {
    const m=this.m;
    const t=1.19+.17*Math.sin(2.73*m.serve);
    this.v.subVectors(m.to,m.pos).multiplyScalar(1/t);
    this.v.y+=4.905*t;
    this.time=this.bounces=0;
    this.state='chase';
    m.flying=true;
    m.serve++;
    m.players[m.sender].thrown=0;
    this.sound('toss',m.pos,.65);
  }

  sound(kind,p,weight,voice) {
    const g=this.m.games;
    if ((g.x-p.x)**2+(g.z-p.z)**2<32**2) g.dog.sound(kind,p,weight,voice);
  }

  fly(dt) {
    const m=this.m, p=m.pos, v=this.v;
    m.last.copy(p);
    p.addScaledVector(v,dt);
    p.y-=4.905*dt*dt;
    v.y-=9.81*dt;
    const floor=this.ground(p.x,p.z)+BALL_RADIUS;
    if (p.y<=floor) {
      p.y=floor;
      if (!this.bounces) this.sound('bounce',p,.46);
      if (this.bounces<3) this.bounces++;
      const k=this.bounces<3 ? .51 : Math.exp(-dt*6);
      v.x*=k; v.z*=k;
      v.y=this.bounces<3 ? -.34*v.y : 0;
    }
    if (this.time>.08 && m.games.dog.fetch.intercept(m.last,p,m.field,m.ball,false)) {
      m.reaction=.001;
      m.flying=false;
    }
  }

  // The first dog takes the line to the bounce. Stagger the other starts
  // and let them fan out on either side, leaving a clear run back.
  run(dt,batch) {
    const m=this.m, g=m.games, f=m.field, state=this.state;
    const chase=state==='chase' && !m.reaction, back=state==='return' || state==='give';
    const owner=m.players[m.receiver];
    for(let i=0;i<this.count;i++) {
      const d=this.dogs[i], r=d.play, b=d.breed;
      const order=(i-this.lead+this.count)%this.count;
      const winner=!order && !m.reaction;
      const carrying=winner && back;
      const side=order%2 ? -1 : 1;
      let x=f.x+starts[i], z=f.z+8.8-1.55*Math.sin(1.7*i+m.serve);
      let pace=2.1, stop=.18, sniff=0;
      if (m.reaction) {
        const at=m.reclaimed ? owner : m.pos;
        x=f.x+clamp(at.x-f.x,-10,10)+starts[i];
        z=f.z+clamp(at.z-f.z,-10,10)+1.5;
        pace=4.7; stop=1.25;
      } else if (chase) {
        const target=this.bounces ? m.pos : m.to;
        x=target.x; z=target.z;
        if (winner) {
          stop=.44*b.scale;
          sniff=1-smoothstep(Math.hypot(x-d.x,z-d.z),.66,1.78);
        } else {
          x+=side*(1.21+.46*order);
          z+=order===3 ? 5 : -.68+1.5*Math.sin(i+m.serve);
          stop=.55;
        }
        pace=this.time<.08+.15*order ? 0 : winner ? 7.25 : 5.4+.48*b.scale;
      } else if (carrying && this.time<.16 && state==='return') {
        x=m.from.x; z=m.from.z;
        pace=0; sniff=1-smoothstep(this.time,0,.16);
      } else if (carrying) {
        x=owner.x+.56*owner.sin; z=owner.z+.56*owner.cos;
        pace=5.54; stop=.52*b.scale;
      } else if (back) {
        pace=3.68+.61*Math.sin(i*2+m.serve);
        sniff=gap(d,owner)<3 && order===2 ? .68 : 0;
      }
      const dx=x-d.x,dz=z-d.z,dist=Math.hypot(dx,dz);
      const watch=dist<stop+.27 && !carrying;
      let tx=watch ? m.pos.x-d.x : dx, tz=watch ? m.pos.z-d.z : dz;
      // Leave space for the player and the other runners. Keep the
      // retriever's last step accurate at both ends of the throw.
      for(let j=0;j<=this.count;j++) {
        const a=j===this.count ? (g.dog.active ? g.dog.position : null) : this.dogs[j];
        if (!a || d===a || (winner && (j!==this.count || dist<1.75))) continue;
        const u=d.x-a.x, v=d.z-a.z, r2=u*u+v*v;
        if (r2<1.56) {
          const push=(1.56-r2)*Math.max(1,dist)*1.45;
          tx+=u*push; tz+=v*push;
        }
      }
      const turn=angle(Math.atan2(tx,tz)-d.yaw);
      d.turn=clamp(turn,-1,1);
      d.yaw+=turn*(1-Math.exp(-dt*9));
      const speed=Math.min(pace,Math.max(0,dist-stop)*4)*Math.max(0,Math.cos(turn));
      d.speed+=(speed-d.speed)*(1-Math.exp(-dt*12));
      d.vx=d.speed*Math.sin(d.yaw); d.vz=d.speed*Math.cos(d.yaw);
      d.x+=dt*d.vx; d.z+=dt*d.vz;
      r.base=this.ground(d.x,d.z);
      r.sniff+=(sniff-r.sniff)*(1-Math.exp(-dt*12));
      r.grab=carrying ? (state==='give' ? 1-smoothstep(this.time,.02,.21) : 1) : 0;
      r.bark=Math.max(0,r.bark-4*dt);
      if (chase && order===1 && this.time>=.22 && this.time-dt<.22 && m.serve%3!==2) {
        this.sound('bark',d,b.scale,b.index);
        r.bark=1;
      }
      const focus=carrying ? owner.right : m.pos;
      r.interest=1; r.wag=chase || carrying ? 1 : .66;
      r.look=clamp(angle(Math.atan2(focus.x-d.x,focus.z-d.z)-d.yaw),-.57,.57);
      r.up=carrying ? .08 : clamp(Math.atan2(focus.y-d.y-.6*b.scale,gap(d,focus)),0,.48);
      const range=Math.hypot(d.x-g.x,d.z-g.z);
      stepDog(d,dt,0,0,0,1,this.ground,true,1,range<16,g.dog.contacts);
      batch?.submit(d,null,range);
    }
  }

  play(dt,crowd,batch) {
    const m=this.m, g=m.games, d=this.dogs[this.lead];
    this.time+=dt;
    if (m.flying) this.fly(dt);
    this.run(dt,batch);
    ballAtMouth(d,this.mouth);
    const receiver=m.players[m.receiver], sender=m.players[m.sender];
    for (const p of m.players) {
      const winding=this.state==='windup' && p===sender;
      const receiving=p===receiver && (this.state==='return' || this.state==='give');
      const looks=receiving ? this.mouth : winding ? m.to : m.pos;
      const aim=angle(Math.atan2(looks.x-p.x,looks.z-p.z)-p.homeHeading);
      p.face(p.heading+angle(p.homeHeading+clamp(aim,-.93,.93)-p.heading)*(1-Math.exp(-dt*5)));
      p.reachDown=receiving ? 1-smoothstep(gap(d,p),1.4,2.38) : 0;
      p.thrown+=dt;
      const watching=!winding && p.thrown>.54 && !m.reaction && !p.reachDown;
      p.watching+=((watching ? 1 : 0)-p.watching)*(1-Math.exp(-dt*9));
      p.pose(dt,looks,winding ? this.time-this.delay : p.thrown,10,false,false,p.reachDown || p.bend>.01 ? 4 : 0);
      crowd.add(p.rig,Math.hypot(p.x-g.x,p.z-g.z));
      g.people[g.peopleCount++]=p;
    }
    if (m.reaction) return;
    if (this.state==='windup') {
      m.pos.lerpVectors(sender.left,sender.right,smoothstep(this.time,0,.34));
      if (this.time>=this.delay) this.launch();
    } else if (this.state==='chase') {
      if (this.bounces && this.mouth.distanceTo(m.pos)<.32) {
        this.state='return'; this.time=0;
        m.flying=false;
        m.from.copy(m.pos);
        this.sound('catch',m.pos,.63);
      }
    } else if (this.state==='return') {
      m.pos.lerpVectors(m.from,this.mouth,smoothstep(this.time,0,.105));
      if (receiver.bend>.8 && receiver.left.distanceTo(m.pos)<.25) {
        this.time=0;
        this.state='give';
      }
    } else {
      m.pos.lerpVectors(this.mouth,receiver.left,smoothstep(this.time,0,.21));
      if (this.time>=.21) {
        m.sender=m.receiver;
        this.ready();
      }
    }
  }
}
