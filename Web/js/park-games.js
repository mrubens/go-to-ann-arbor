// Small neighbourhood games share the pedestrian draw. The budget covers
// a court, a diamond, a lawn, Allmendinger fetch and Burns pétanque.
import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { LIFT } from './ground-lifts.js';
import { cityUniforms } from './tsl-materials.js';
import { LIFE } from './street-life.js';
import { previewMonth } from './seasons.js';
import { lawns } from './park-lawns.js';
import { BALL_RADIUS, ballScale } from './dog-fetch.js';
import { DiscFlight, orientDisc, DISC_REST } from './flying-disc.js';
import { ParkKit } from './park-equipment.js';
import { ParkPlayer } from './park-players.js';
import { diamondAt } from './allmendinger-fields.js';
import { LawnFetch } from './allmendinger-fetch.js';
import { Petanque, nearBoules } from './burns-petanque.js';

export const GAME_PLAYERS = 2+3+2+2+2;
const smooth = THREE.MathUtils.smoothstep;
const dist2 = (a,x,z) => (a.x-x)**2+(a.z-z)**2;

class Field {
  constructor(x,z,h,mound=0,base=0,disc=false) {
    this.disc = disc;
    this.x = x; this.z = z;
    this.fx = Math.sin(h); this.fz = Math.cos(h);
    this.mound = mound; this.base = base;
  }

  // The painted infield is raised above the grass in ball-diamonds.
  floor(x,z) { return groundHeight(x,z)+LIFT.lawn+(this.mound ? .015+LIFT.over : 0); }

  contains(x,z,pad=0) {
    const a = this.mound;
    return (x-this.x-a*this.fx)**2+(z-this.z-a*this.fz)**2 <= ((a ? a+3.5 : this.radius ?? 10)+pad)**2;
  }

  canThrow(from,x,z) { return this.contains(x,z); }
}

function infield(rows) {
  const fields = [];
  for (let i=0; i+5<rows.length; i+=6) {
    const {plate,pitch,base} = diamondAt(rows,i);
    fields.push(new Field(...plate,pitch,base));
  }
  return fields;
}

// The recreation and building surveys overlap at a handful of sites.
// Check the throwing lanes in the loaded city before bringing in a team.
// Skip the net itself and give the moving players room at the ends.
const spot = new THREE.Vector3();
function clearLane(cm,f,a,b,end,side,net=false) {
  const steps = Math.ceil(Math.hypot(end-a,side-b)/1.5);
  for (let i=0; i<=steps; i++) {
    const u = a+(end-a)*i/steps, v = b+(side-b)*i/steps;
    if (net && Math.abs(u)<1) continue;
    const x = f.x+u*f.fx-v*f.fz, z = f.z+u*f.fz+v*f.fx;
    spot.set(x,f.floor(x,z),z);
    if (cm.dogContact(spot,.88,2.4,true)) return false;
  }
  return true;
}

function openForPlay(cm,f) {
  if (f.mound) {
    const a = f.base*1.11, b = -f.base*.35;
    return clearLane(cm,f,0,0,f.mound,0) && clearLane(cm,f,0,0,a,b) &&
      clearLane(cm,f,f.mound,0,a,b);
  }
  const end = f.half ? Math.min(11.35,f.half-1.1) : 5;
  return clearLane(cm,f,-end,0,end,0,!!f.half);
}

function arc(out,a,b,t,duration) {
  out.lerpVectors(a,b,t);
  out.y += 4.905*duration*duration*t*(1-t);
}

class Game {
  constructor(games,sites,sport) {
    this.games = games;
    this.sites = sites;
    this.sport = sport;
    this.field = null;
    this.players = [];
    this.balls = {};
    this.pos = new THREE.Vector3();
    this.from = new THREE.Vector3();
    this.to = new THREE.Vector3();
    this.last = new THREE.Vector3();
    this.bounce = new THREE.Vector3();
    this.pos.active = false;
  }

  stop() {
    this.field = null;
    this.pos.active = false;
    if (this.ball) this.ball.visible = this.shadow.visible = false;
    for (const p of this.players) if (p.gear) p.gear.visible = false;
  }

  select(x,z,sport) {
    if (this.field && sport && (this.field.disc || sport===this.sport) && dist2(this.field,x,z)<104**2) return;
    if (this.field) this.stop();
    if (!sport) return;
    let nearest = null, distance = 88**2;
    for (let i=0; i<this.sites.length; i++) {
      const field = this.sites[i], d = dist2(field,x,z);
      if (d < distance && openForPlay(this.games.dog.cm,field)) {
        distance = d;
        nearest = field;
      }
    }
    if (nearest) this.begin(nearest,nearest.disc ? 'disc' : sport);
  }

  begin(field,sport) {
    this.sport = sport;
    this.field = field;
    const kit = this.games.kit;
    const tennis = sport==='tennis', baseball = sport==='baseball';
    this.snow = sport==='snow';
    if (!this.players.length) {
      const roles = tennis ? ['racket','racket'] : baseball ? ['mitt','bat','mitt'] : [null,null];
      const slot = tennis || sport==='fetch' ? 0 : baseball ? 2 : 5;
      for (let i=0; i<roles.length; i++) {
        this.players.push(new ParkPlayer(slot+i,roles[i] ? kit.gear(roles[i]) : null));
      }
      this.shadow = kit.shadow();
    }
    if (field.disc) this.glide ??= new DiscFlight();
    this.ball = this.balls[sport] ??= kit.ball(sport);
    const [first,second,third] = this.players;
    const h = Math.atan2(field.fx,field.fz);
    if (sport==='fetch') {
      this.pack ??= new LawnFetch(this);
      this.pack.arrive();
    } else if (baseball) {
      first.stand(field,field.mound,0,h+Math.PI);
      second.stand(field,0,-.88,h);
      third.stand(field,field.base*1.11,-field.base*.35,h+Math.PI+.4);
    } else {
      const end = tennis ? Math.min(11.35,field.half-1.1) : 5;
      first.stand(field,-end,tennis ? -.88 : 0,h);
      second.stand(field,end,tennis ? .88 : 0,h+Math.PI);
    }
    this.serve = 0;
    this.reset(0);
    // A weather change can bring the pair back into view while their
    // ball or disc is still with the dog. Resume the chase.
    if (this.games.dog.fetch.field===field) {
      this.receiver = 0;
      this.reaction = 7;
    }
  }

  reset(who) {
    this.runner = null;
    this.reclaimed = false;
    this.waiting = 0;
    this.sender = who;
    this.receiver = -1;
    this.flying = this.low = false;
    this.pos.active = false;
    this.reaction = this.time = 0;
    this.duration = this.snow ? 1.86 : 1.12;
    for (const player of this.players) {
      player.thrown = player.received = 10;
      player.bend = player.reachDown = player.fold = 0;
      player.holding = false;
      player.low = player.lowThrow = false;
      player.step(0,0);
    }
    this.pos.copy(this.players[who].base);
    this.pos.y += 1.14;
    this.pack?.ready();
  }

  // Hit through the pitch, field the ball and throw it back to the
  // mound. A tennis return instead goes straight into the next stroke.
  release() {
    const f = this.field, tennis = this.sport==='tennis';
    const who = this.sender, n = ++this.serve;
    const i = this.receiver = (who+1)%this.players.length;
    const p = this.players[who], q = this.players[i];
    this.from.copy(p.grips || f.disc ? p.contact : p.right);
    this.pos.copy(this.from);
    this.pos.active = this.flying = true;
    this.time = p.thrown = 0;
    const width = Math.sin(1.83*n+f.x);
    const grounder = f.mound && i===2;
    this.low = f.disc ? p.lowThrow : !!grounder || (this.sport==='catch' && n%3===0);
    const side = tennis ? width*Math.min(f.side*.39,1.93) : grounder ? 1.7*width :
      this.snow ? (width>0 ? .92 : -.92) : f.mound ? 0 : width*.62;
    q.step(side,tennis ? .57*Math.cos(n) : grounder ? 1 : 0);
    q.aim(this.to,this.low);
    if (f.disc) {
      this.duration = this.glide.begin(this.from,this.to,.68-.28*width,this.low,false);
      this.split = 0;
      return;
    }
    if (this.snow) {
      this.to.copy(q.base);
      this.to.y += BALL_RADIUS;
    }
    const span = this.from.distanceTo(this.to);
    this.duration = tennis ? 1.28+span*.019 :
      f.mound ? (i===1 ? .80 : grounder ? 1.98 : 1.34) : this.snow ? 1.05 : 1.25+.13*width;
    this.split = tennis ? .68 : this.low ? .71 : 0;
    if (this.split) {
      this.bounce.lerpVectors(this.from,this.to,this.split);
      this.bounce.y = f.floor(this.bounce.x,this.bounce.z)+BALL_RADIUS;
    }
    if (p.grips && !this.games.onHit?.(this.sport, this.from) && dist2(this.from,this.games.x,this.games.z)<32**2)
      this.games.dog.sound('bounce',this.from,p.grips===2 ? 1 : .7);
  }

  receive() {
    const who = this.sender = this.receiver, p = this.players[who];
    p.received = this.snow ? 10 : 0;
    p.low = this.low;
    this.receiver = -1;
    this.time = 0;
    this.pos.active = this.flying = false;
    if (this.snow) {
      this.games.kit.burst(this.pos,this.pos.y-BALL_RADIUS);
      this.duration = 1.92;
      p.step(0,0);
    } else if (p.grips) this.release();
    else {
      p.start.copy(p.goal);
      this.duration = 1.08+.21*Math.sin(this.serve*3.34+this.field.z);
    }
  }

  // The last centimetres track the solved palm or the centre of the
  // strings. Limit the adjustment to the end so the shot stays ballistic.
  fly(u) {
    const q = this.players[this.receiver];
    this.last.copy(this.pos);
    if (this.split && u<this.split) {
      arc(this.pos,this.from,this.bounce,u/this.split,this.duration*this.split);
    } else {
      const t = (u-this.split)/(1-this.split);
      if (this.field.disc) this.glide.at(this.pos,t);
      else arc(this.pos,this.split ? this.bounce : this.from,this.to,t,this.duration*(1-this.split));
      if (!this.snow) {
        const k = smooth(this.time-this.duration,-.085,0);
        this.pos.x += k*(q.contact.x-this.to.x);
        this.pos.y += k*(q.contact.y-this.to.y);
        this.pos.z += k*(q.contact.z-this.to.z);
      }
    }
    this.pos.y = Math.max(this.pos.y,this.field.floor(this.pos.x,this.pos.z)+(this.field.disc ? DISC_REST : BALL_RADIUS));
    const f = this.games.dog.fetch;
    if (this.time>.07 && f.intercept(this.last,this.pos,this.field,this.ball,this.snow)) {
      this.pos.active = this.flying = false;
      this.reaction = .001;
      this.ball.visible = this.shadow.visible = false;
      return;
    }
    if (u===1) this.receive();
  }

  // One player goes for the stolen ball. Let the others move up for
  // a return without crossing the net or crowding the dog. A handler
  // gets first dibs on a handoff and a few seconds to throw it again.
  recover(dt,f) {
    const { dog } = this.games, field = this.field;
    const lost = f.field !== field, home = lost || this.reclaimed;
    const aim = this.pos;
    if (!home) {
      if (!f.busy) f.palm(aim);
      else aim.copy(f.pos);
    }
    this.waiting = !home && !f.busy ? this.waiting+dt : 0;
    // A snowball breaks up by itself. A live throw belongs to Fetch
    // until it lands, and never changes hands in midair.
    const available = !home && !this.snow && this.reaction > 1.15 &&
      (this.waiting > 5 || (f.carrying && !dog.airborne && Math.abs(dog.speed)<2.9) ||
       (f.inPlay && !f.airborne && !f.throwing && f.t > 2.5));
    if (!home) {
      let best = Infinity;
      for (const p of this.players) {
        if (p.grips===2 || (field.half && field.along(p.base.x,p.base.z)*field.along(aim.x,aim.z)<0)) continue;
        const d = dist2(p,aim.x,aim.z) * (this.runner===p ? .62 : 1);
        if (d < best) { best = d; this.runner = p; }
      }
    }
    let ready = true;
    for (const p of this.players) {
      const chase = this.runner===p;
      p.reachDown = 0;
      p.holding = chase && this.reclaimed;
      const dx = aim.x-p.base.x, dz = aim.z-p.base.z;
      const d = Math.hypot(dx,dz);
      const close = Math.max(0,d-(chase ? .63 : 2.8));
      const k = home ? 0 : Math.min(close,chase ? 15 : 2.1)/(d || 1);
      const x = p.base.x+dx*k, z = p.base.z+dz*k;
      if (this.reaction>.23) p.pursue(dt,dog.cm,x,z,home ? null : aim,(chase || home) ? 3.85 : 1.86);
      if (home) {
        if (dist2(p,p.base.x,p.base.z)>.003) ready = false;
      } else if (chase && available && dist2(p,aim.x,aim.z)<.92**2) {
        p.reachDown = 1;
      }
    }
    if (home && ready && this.reaction>(this.snow ? 4.4 : .65)) {
      for (const p of this.players) p.face(p.homeHeading);
      this.reset(this.reclaimed ? this.players.indexOf(this.runner) : this.receiver);
    }
  }

  // Transfer at the solved left hand, never by proximity alone. The
  // field ball stays hidden while the dog or its owner has the toy.
  takeBack(dt,f) {
    const p = this.runner;
    if (!p) return;
    if (!this.reclaimed && p.reachDown && p.bend>.72 && p.left.distanceToSquared(this.pos)<.31**2) {
      spot.set(p.x,this.field.floor(p.x,p.z),p.z);
      if (this.games.dog.cm.dogSight(spot,this.pos,false)<1) return;
      f.clear();
      this.reclaimed = true;
      this.from.copy(this.pos);
      this.lift = 0;
      this.games.dog.sound('catch',p.left,.65);
    }
    if (!this.reclaimed) return;
    this.lift = Math.min(1,this.lift+dt/.16);
    const b = this.ball;
    b.visible = true;
    b.position.lerpVectors(this.from,p.left,this.lift);
    if (this.field.disc) orientDisc(b,p.heading,-.14,0);
    b.scale.setScalar(1);
    b.updateMatrixWorld();
  }

  update(dt,crowd,dogs) {
    const g = this.games, f = g.dog.fetch;
    if (this.reaction) {
      this.reaction += dt;
      this.recover(dt,f);
    }
    if (this.pack) {
      if (!this.reaction) {
        this.pack.play(dt,crowd,dogs);
        this.draw(dt);
        this.pos.active = this.flying;
        return;
      }
      // A visiting dog intercepted the ball. The people use the same
      // pursuit and handoff as the other games. The pack follows along.
      this.pack.run(dt,dogs);
    }
    this.time = Math.min(this.duration,this.time+dt);
    const t = this.time, u = t/this.duration;
    // The return from shortstop comes from behind the pitcher. Pivot
    // as the hit travels into the field, then turn home with the ball.
    if (this.field.mound && !this.reaction) {
      const pitcher = this.players[0], fielder = this.players[2];
      const turn = this.sender===1 ? smooth(t,.29,1.45) : this.sender===2 ? 1 :
        this.flying || pitcher.received>3 ? 0 : 1-smooth(u,.04,.8);
      const h = Math.atan2(fielder.goal.x-pitcher.x,fielder.goal.z-pitcher.z)-pitcher.homeHeading;
      pitcher.face(pitcher.homeHeading + turn*Math.atan2(Math.sin(h),Math.cos(h)));
    }
    const where = this.reaction && (this.reclaimed || f.field !== this.field) ? g.dog.position : this.pos;
    for (let i=0; i<this.players.length; i++) {
      const p = this.players[i];
      p.thrown += dt; p.received += dt;
      const next = !this.reaction && i===this.receiver;
      if (!this.reaction && (next || !this.flying)) p.move(smooth(u,.06,this.snow && next ? .78 : .84));
      const hitting = !this.reaction && ((!this.flying && i===this.sender) || (next && p.grips));
      const catching = next && !p.grips && !this.snow;
      const look = hitting && !this.flying && (!this.snow || u>.62) ?
        this.players[(i+1)%this.players.length].base : where;
      // A low opening pass gives even a little dog a chance to intercept.
      if (hitting && this.field.disc) p.lowThrow = this.serve%3===0;
      p.pose(dt,look,hitting ? t-this.duration : p.thrown,catching ? t-this.duration : p.received,
        catching ? this.low : p.low,this.snow,this.reaction,p.lowThrow);
      crowd.add(p.rig,Math.sqrt(dist2(p,g.x,g.z)));
      g.people[g.peopleCount++] = p;
    }
    if (this.reaction) return this.takeBack(dt,f);
    if (this.flying) this.fly(u);
    else {
      const p = this.players[this.sender];
      if (p.grips) {
        // Drop-feed the first forehand. Subsequent returns meet the ball.
        const k = smooth(t-this.duration,-.35,0);
        this.pos.lerpVectors(p.left,p.contact,k);
        this.pos.y += 1.7*k*(1-k);
      } else if (this.snow) this.pos.copy(p.right);
      else if (this.field.disc) this.pos.copy(p.contact);
      else this.pos.lerpVectors(p.contact,p.right,smooth(p.received,.15,.43));
      if (u===1) this.release();
    }
    this.draw(dt);
  }

  draw(dt) {
    const p = this.pos, b = this.ball, s = this.shadow;
    b.visible = !this.reaction && (!this.snow || this.flying || this.time>.61);
    this.pos.active = b.visible;
    s.visible = b.visible && this.flying;
    if (!b.visible) return;
    const dist = Math.sqrt(dist2(p,this.games.x,this.games.z));
    const disc = this.field.disc;
    const size = disc || (this.pack && !this.flying) ? 1 : ballScale(dist);
    b.scale.setScalar(size);
    b.position.copy(p);
    if (disc) {
      if (this.flying) this.glide.orient(b,this.time/this.duration);
      else orientDisc(b,this.players[this.sender].heading,.06,0);
    } else if (this.flying) {
      b.rotation.x += dt*12;
      b.rotation.z += dt*5;
    }
    if (this.flying) {
      const floor = this.field.floor(p.x,p.z);
      b.position.y = Math.max(p.y,floor+(disc ? DISC_REST : BALL_RADIUS*size));
      s.position.set(p.x,floor+.016,p.z);
      s.scale.setScalar((disc ? 1.8 : size)*(1+.21*(b.position.y-floor)));
      s.updateMatrixWorld();
    }
    b.updateMatrixWorld();
  }
}

export class ParkGames {
  constructor(scene,dog,courts,diamonds) {
    this.dog = dog;
    this.scene = scene;
    this.kit = new ParkKit(scene,dog.fetch);
    this.people = new Array(GAME_PLAYERS);
    this.peopleCount = 0;
    // Neighbours throw upfield from Potter on the open lawn. Keep the
    // park's normal walking and leash controls for the player.
    const south = new Field(-621,1404,Math.PI);
    south.radius = 20;
    this.matches = [
      new Game(this,courts,'tennis'),
      new Game(this,infield(diamonds),'baseball'),
      new Game(this,lawns.map(([x,z,h,game])=>new Field(x,z,h,0,0,game==='disc')),'catch'),
      new Game(this,[south],'fetch')
    ];
    this.next = 0;
    this.scent = null;
  }

  update(dt,x,z,crowd,dogs) {
    this.x = x; this.z = z;
    const day = LIFE.hour >= 8 && LIFE.hour < 20.5 && cityUniforms.uInteriorGlow.value<.95 && !LIFE.rain;
    const snow = LIFE.snow || cityUniforms.uSnow.value>.08;
    const month = previewMonth() || LIFE.month;
    const summer = day && !snow && month>=4 && month<=10;
    if ((this.next -= dt)<=0 || day!==this.day || summer!==this.summer || snow!==this.snow ||
        (x-this.oldX)**2+(z-this.oldZ)**2 > 12**2) {
      this.day = day; this.summer = summer; this.snow = snow;
      this.oldX = x; this.oldZ = z;
      this.next = .36;
      this.matches[0].select(x,z,summer && 'tennis');
      this.matches[1].select(x,z,summer && 'baseball');
      this.matches[2].select(x,z,day && (snow ? 'snow' : 'catch'));
      this.matches[3].select(x,z,day && 'fetch');
    }
    this.peopleCount = 0;
    this.scent = null;
    const p = this.dog.position;
    let best = 35**2;
    for (let i=0; i<this.matches.length; i++) {
      const m = this.matches[i];
      if (!m.field) continue;
      m.update(dt,crowd,dogs);
      if (!m.pos.active) continue;
      const d = dist2(m.pos,p.x,p.z);
      if (d<best) { best = d; this.scent = m.pos; }
    }
    if (summer && nearBoules(x,z)) {
      this.boules ??= new Petanque(this.scene);
      this.boules.play(dt,this,crowd);
    } else if (this.boules) this.boules.group.visible=false;
    this.kit.update(dt);
  }

  dispose() {
    this.boules?.dispose();
    this.kit.dispose();
    this.peopleCount = 0;
    this.scent = null;
  }
}
