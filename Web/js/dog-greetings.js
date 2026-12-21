// A play bow, a short pass along the other dog's flank, then both go
// back to their own walk. Only an NPC changes course. A player can always
// steer, fetch or leave, and nobody is held in place by a greeting.
export const HELLO = 3.25;
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const wrap = a => Math.atan2(Math.sin(a),Math.cos(a));

export function available(p) {
  return p.placed && p.dog?.active && !p.node && !p.waiting && !p.ragdoll && !p.rig.diving &&
    !p.dodge && !p.dodgeTarget && !p.seat && !p.rig.pet && !p.returning && p.t>=2 && p.len-p.t>=2;
}

// Wait for the player to slow down before starting the cooldown. A
// passing runner should be free to stop just beyond the other walker.
export function readyToGreet(g) {
  if (!g.active || g.riding || g.passenger.exiting || g.fetch.busy || g.swim || g.shake ||
      g.airborne || g.people.walker || g.nose.mark || g.nose.trace) return false;
  if (g.following) return g.family.free && Math.abs(g.owner.human.speed)<.8;
  return g.cm.activeMode==='dog' && Math.abs(g.speed)<1.1 && Math.abs(g.turn)<1.8;
}

export function greet(cm,a,b,handler,other) {
  const pair={a,b,cm,handler,other,side:0,pivot:0,yaw:b.yaw,goal:{},chat:null};
  a.visitor=b;
  b.visitor=a;
  a.greeting=b.greeting=pair;
  a.hello=b.hello=HELLO;
  a.again=b.again=10;
  if (!handler) return;
  // Unaccompanied park dogs don't borrow a passerby. When there are two
  // walkers, use the street's real conversation and spatial voice system.
  const h=other?.position ?? other;
  if (!h || handler.conversation || other.conversation || !(Math.hypot(handler.x-h.x,handler.z-h.z)<4.8)) return;
  const chat={a:handler,b:other,duration:HELLO,remaining:HELLO,dogs:pair};
  pair.chat=chat;
  handler.conversation=other.conversation=chat;
  handler.rig.dogChat=other.rig.dogChat=chat;
}

export function goodbye(d) {
  const pair=d.greeting;
  if (!pair) return;
  const {a,b,chat}=pair;
  if (chat) {
    for (const h of [chat.a,chat.b]) {
      if (h.conversation===chat) h.conversation=null;
      if (h.rig.dogChat===chat) h.rig.dogChat=null;
    }
    chat.remaining=0;
  }
  for (const dog of [a,b]) if (dog.greeting===pair) {
    if (dog.site) dog.parting=.75;
    dog.visitor=dog.greeting=null;
    dog.hello=dog.bow=dog.nosing=0;
  }
}

export function canContinue(pair) {
  const {a,b,chat,handler,other,cm}=pair;
  if ((a.x-b.x)**2+(a.z-b.z)**2>2.66**2 || Math.abs(a.y-b.y)>.64 ||
      a.chase || b.chase || a.called || b.called || a.play?.ride || b.play?.ride) return false;
  const g=cm.dog;
  if (g.rig===b && !readyToGreet(g)) return false;
  if (!handler) return true;
  if (!available(handler) || handler.dog!==a || !g.traffic.peds.includes(handler)) return false;
  if (other?.position) {
    if (other.jumping || other.swimming || other.fallen) return false;
  } else if (other && (!available(other) || other.dog!==b || !g.traffic.peds.includes(other))) return false;
  return !chat || (chat.a.conversation===chat && chat.b.conversation===chat);
}

// Plan in the stationary dog's frame. Approach a shoulder first so the
// moving dog's muzzle passes outside the ribs rather than through them.
function goalFor(pair,side,along,across) {
  const {b,goal,yaw}=pair, fx=Math.sin(yaw), fz=Math.cos(yaw);
  goal.x=b.x+along*fx+side*across*fz;
  goal.z=b.z+along*fz-side*across*fx;
  goal.y=b.y;
  return goal;
}

function approach(pair) {
  const {cm,a,b,handler}=pair, size=a.breed.scale, ref=b.breed.scale;
  // Shift a few inches and pivot when the other dog takes its turn.
  pair.pivot=clamp((HELLO-a.hello-1.46)/.7,0,1);
  const along=.114*(size+ref)+.245*(size-ref)*(1-2*pair.pivot);
  const across=.174*(size*Math.sqrt(a.breed.thick ?? 1)+ref*Math.sqrt(b.breed.thick ?? 1))+.019;
  const fx=Math.sin(pair.yaw), fz=Math.cos(pair.yaw);
  const dx=a.x-b.x, dz=a.z-b.z, lateral=dx*fz-dz*fx;
  if (!pair.side) {
    const first=lateral<0?-1:1;
    for(const side of [first,-first]) {
      const to=goalFor(pair,side,along,across);
      const radius=.14+.13*size;
      if (cm.dogContact(to,radius,.77,true) || !cm.dog.trail.clear(a,to,radius)) continue;
      pair.side=side;
      break;
    }
  }
  if (!pair.side) return null;
  const near=dx*fx+dz*fz;
  const flank=pair.side*lateral<across*.87;
  const goal=goalFor(pair,pair.side,flank?near:along,across+(flank ? .094 : 0));
  if (handler && Number.isFinite(handler.x)) {
    const x=goal.x-handler.x,z=goal.z-handler.z,r=Math.hypot(x,z);
    if (r>2.04) {
      goal.x=handler.x+2.04*x/r;
      goal.z=handler.z+2.04*z/r;
    }
  }
  return goal;
}

export function sideStep(d,dt) {
  const pair=d.greeting, friend=d.visitor;
  if (!pair || !friend || !d.hello) return false;
  const {b,cm}=pair;
  const elapsed=HELLO-d.hello;
  let aim=Math.atan2(friend.x-d.x,friend.z-d.z);
  const x=d.x, z=d.z;
  if (elapsed<.54) pair.yaw=b.yaw;
  else if (b===d) aim=pair.yaw;
  else {
    const goal=approach(pair);
    if (goal) {
      const dx=goal.x-x, dz=goal.z-z, gap=Math.hypot(dx,dz);
      const angle=Math.atan2(dx,dz);
      const align=clamp((.44-gap)*3.5,0,1);
      const pivot=.055-.33*pair.pivot + .48*Math.max(0,b.breed.scale-d.breed.scale)*(1-pair.pivot);
      aim=angle+align*wrap(pair.yaw+Math.PI+pair.side*pivot-angle);
      const k=Math.min(1-Math.exp(-dt*8.6),2.08*dt/Math.max(.001,gap));
      goal.x=x+dx*k; goal.z=z+dz*k;
      if (!cm.dogContact(goal,.14+.13*d.breed.scale,.77,true)) {
        d.x=goal.x; d.z=goal.z;
      }
    }
  }
  const turn=wrap(aim-d.yaw);
  d.turn=clamp(turn,-1,1);
  d.yaw+=clamp(turn*(1-Math.exp(-dt*10)),-dt*5.8,dt*5.8);
  d.vx=(d.x-x)/Math.max(dt,.001);
  d.vz=(d.z-z)/Math.max(dt,.001);
  d.speed=Math.hypot(d.vx,d.vz);
  return true;
}
