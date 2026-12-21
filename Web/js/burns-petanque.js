// A practice end on the gravel by the hut. Pitch the little
// jack first, point two steel boules, then walk to the other end and
// collect them. The hand-off at either end uses the solved wrist.
import * as THREE from 'three/webgpu';
import { ballScale } from './dog-fetch.js';
import { ParkPlayer } from './park-players.js';
import { groundHeight } from './terrain.js';
import { LIFT } from './ground-lifts.js';
import { boules } from './burns-site.js';

const {smoothstep:ease}=THREE.MathUtils;
const [x,z,,,angle]=boules[0];
const field={x,z,fx:-Math.sin(angle),fz:Math.cos(angle),
  floor:(a,b)=>groundHeight(a,b)+LIFT.lawn+.025};
export const nearBoules=(a,b)=>(a-x)**2+(b-z)**2<86**2;
const bearing=Math.atan2(field.fx,field.fz);
const goal=new THREE.Vector3();
function spot(out,v,u=0) {
  const a=x+field.fx*v+field.fz*u,b=z+field.fz*v-field.fx*u;
  return out.set(a,field.floor(a,b),b);
}

class Thrower extends ParkPlayer {
  // One smooth underarm swing with the palm coming up past the thigh.
  toss(t) {
    const [l,r]=this.hands;
    const back=ease(t,-.82,-.35), fire=ease(t,-.35,.095), relax=ease(t,.14,.72);
    const swing=1.96*fire-.95*back;
    const weight=back*(1-relax),stride=Math.min(1,this.rig.speed*.72);
    const gait=Math.sin(2*Math.PI*this.rig.phase)*stride;
    this.lean=.235*weight+.05;
    this.drop=.088*weight;
    this.twist=(.49*fire-.31*back)*(1-relax);
    this.fold=0;
    l.set(-.285-.28*weight,.86+.21*weight,.14+gait*.29);
    r.set(.282,.84,.08-gait*.29);
    r.lerp(goal.set(.273,1.34-.63*Math.cos(swing),.13+.68*Math.sin(swing)),ease(t,-1,-.68)*(1-relax));
  }
}

function ball(radius,hex) {
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,12,8),
    new THREE.MeshStandardNodeMaterial({color:hex,metalness:radius>.03 ? .67 : 0,roughness:.38}));
  mesh.castShadow=true;
  return {mesh,radius,held:true,rest:new THREE.Vector3()};
}

export class Petanque {
  constructor(scene) {
    this.group=new THREE.Group();
    this.group.name='Wells Street pétanque';
    this.people=[new Thrower(6),new Thrower(3)];
    this.balls=[ball(.023,0xff7331),ball(.039,0xc8d2ce),ball(.039,0x67737e)];
    this.start=new THREE.Vector3();
    this.mark=new THREE.Vector3();
    this.focus=new THREE.Vector3();
    this.pickup=new THREE.Vector3();
    for (const b of this.balls) this.group.add(b.mesh);
    this.group.visible=false;
    scene.add(this.group);
  }

  reset() {
    this.group.visible=true;
    this.end=0;
    this.turn=0;
    this.clock=0;
    this.people[0].stand(field,-5.01,0,bearing);
    this.people[1].stand(field,-4.83,-1.49,bearing);
    for(const b of this.balls) b.held=true;
  }

  play(dt,g,crowd) {
    if (!this.group.visible) this.reset();
    this.step(dt,g,crowd);
    // The city freezes static world matrices. These three balls move
    // independently of the player meshes and must follow their poses.
    for (const {mesh,held} of this.balls) {
      mesh.scale.setScalar(held ? 1 : ballScale(Math.hypot(mesh.position.x-g.x,mesh.position.z-g.z)));
      mesh.updateMatrixWorld();
    }
  }

  step(dt,g,crowd) {
    const dir=this.end%2===0?1:-1;
    const turn=this.turn, pick=turn===3, throwing=turn===2?1:0;
    const t=this.clock;
    const release=turn===0 ? 1.91 : turn===1 ? 1.48 : 3.42;
    const active=this.balls[turn];
    const target=4.37+.37*Math.sin(this.end*4.74);
    const lateral=turn===0 ? .04 : turn===1 ? -.47 : .64;
    spot(this.mark,dir*(target+(turn===0 ? -.63 : turn===1 ? .04 : .42)),lateral+.125*Math.sin(3.68*this.end+turn));
    if(!pick && active.held) this.focus.copy(this.mark);
    else this.focus.copy((active || this.balls[0]).mesh.position);

    for(let i=0;i<2;i++) {
      const p=this.people[i], b=this.balls[i+1], jack=this.balls[0];
      const shift=turn===2 ? ease(t,i ? .75 : 0,i ? 2 : .98) : turn<2 ? 0 : 1;
      // Both feet in the ring for the release. Pass on opposite sides.
      let u=i ? 1.49*(1-shift) : -1.53*shift, v=-dir*5.01;
      let focus=this.focus;
      p.reachDown=0;
      if(pick) {
        // Collect the jack first, step over, then bend for the first boule.
        // Aim at each resting point even after the ball travels with the hand.
        const stride=ease(t,.05,5.33), step=i ? 1 : ease(t,5.97,6.97);
        const home=ease(t,7.63,9.51);
        focus=this.pickup.lerpVectors(jack.rest,b.rest,step);
        const lane=(focus.x-x)*field.fz-(focus.z-z)*field.fx;
        const along=(focus.x-x)*field.fx+(focus.z-z)*field.fz;
        u=THREE.MathUtils.lerp(u+(i?1:-1)*Math.sin(stride*Math.PI)*.38,lane-.075*dir,stride);
        v=THREE.MathUtils.lerp(v,along-.51*dir,stride);
        u=THREE.MathUtils.lerp(u,i?1.49:0,home);
        v=THREE.MathUtils.lerp(v,5.01*dir,home);
        p.reachDown=ease(t,5,5.52)*(1-ease(t,5.84,6.3));
        if(!i) p.reachDown+=ease(t,6.58,7.15)*(1-ease(t,7.46,7.98));
      }
      const dest=spot(goal,v,u);
      p.x=dest.x;p.z=dest.z;
      const heading=bearing+(dir===1?0:Math.PI);
      p.face(heading+(pick?Math.PI*ease(t,7.94,9.72):0));
      p.pose(dt,focus,!pick&&throwing===i?t-release:2,10,true,false,pick?4:0);
      crowd.add(p.rig,Math.hypot(p.x-g.x,p.z-g.z));
      g.people[g.peopleCount++]=p;
    }
    for(const [i,b] of this.balls.entries()) {
      const p=this.people[i===2?1:0];
      if(pick) {
        const when=i===1 ? 7.19 : 5.59;
        if(t<when) continue;
        b.held=true;
        const pass=i===1 ? 0 : ease(t,5.93,6.53);
        b.mesh.position.lerpVectors(b.rest,goal.lerpVectors(p.left,p.right,pass),ease(t,when,when+.19));
      } else if(b.held) {
        const pass=i===1 ? (turn===0?0:ease(t,0,.38)) : 1;
        b.mesh.position.lerpVectors(p.left,p.right,pass);
      }
    }
    if(!pick && t>=release) {
      const ball=active.mesh.position;
      if(active.held) {
        active.held=false;
        this.start.copy(ball);
      }
      // Leave a metre for the low bounce and roll on crushed stone.
      const age=t-release,flight=1.07,progress=Math.min(1,age/flight);
      const roll=Math.min(1,Math.max(0,age-flight)/.69);
      ball.lerpVectors(this.start,this.mark,.872*progress+.128*roll*(2-roll));
      const floor=field.floor(ball.x,ball.z)+active.radius;
      if(age<flight) ball.y+=4.905*age*(flight-age)+progress*active.radius;
      else ball.y=floor+.118*Math.sin(Math.PI*Math.min(1,(age-flight)/.31));
      if(age>2.37) {
        active.rest.copy(ball);
        this.turn++;
        this.clock=0;
        return;
      }
    }
    if(pick && t>9.91) {
      this.end++;
      this.turn=0;
      this.clock=0;
      return;
    }
    this.clock+=dt;
  }

  dispose() {
    this.group.removeFromParent();
    for(const {mesh} of this.balls) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
