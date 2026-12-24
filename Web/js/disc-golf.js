// Walk up to a course board or any tee. Play once around the course
// from there, keeping the chosen set of tees for the whole round.
import { hot, load, save, rumble } from '../lamp-game.js';
import { bandemer, courses, distance, feet } from './disc-golf-courses.js';
import { grade } from './park-model.js';
import { riverDepth } from './terrain.js';
import { DiscThrow } from './flying-disc.js';
import { GolfDisc, DISCS, SWING, chooseDisc, powerAt, swingAt, tapIn } from './disc-golf-flight.js';
import { DiscView, relative } from './disc-golf-view.js';
import { discSound } from './disc-golf-cues.js';

const round = 'discGolfRound';
const result = ['', 'Ace!', 'Birdie', 'Par', 'Bogey', 'Double bogey', 'Triple bogey'];
const par = 3;
const floor = (x,z) => grade(x,z)+.012;
const turn = k => (Number(k.left)||0) - (Number(k.right)||0);
const lift = k => (Number(k.forward)||0) - (Number(k.backward)||0);
// Aiming with a stick or thumb pad at a slant mustn't change the disc:
// only a push that is mostly up or down counts.
const change = k => {
  const v = lift(k), n = Math.abs(v);
  return n > .5 && (n > .98 || n > 1.5*Math.abs(turn(k))) ? Math.sign(v) : 0;
};
const total = card => card.reduce((a,b) => a+b,0);
const onCourse = (course,x,z) => course.contains(x,z,14) && riverDepth(x,z) < .08;

// The Passport can recognise a saved scorecard without starting the
// round, changing modes or placing the player back on the fairway.
export function validDiscRound(s) {
  if (!s || s.practice) return false;
  // Saves written before the second course belong to Bandemer.
  const course = courses.find(c => c.id === (s.course ?? bandemer.id));
  return !!(course && Number.isInteger(s.hole) && course.holes[s.hole] &&
    Number.isInteger(s.tee) && course.tees[s.tee] && Number.isInteger(s.strokes) && s.strokes >= 0 &&
    Array.isArray(s.card) && s.card.length < course.holes.length && s.card.every(n => Number.isInteger(n) && n>0) &&
    Array.isArray(s.lie) && s.lie.length === 2 && s.lie.every(Number.isFinite) && onCourse(course,...s.lie));
}

export class DiscGolf {
  constructor({scene,cm,cameraSystem,onChange,soundOn,catchSound}) {
    this.cm = cm;
    this.camera = cameraSystem;
    this.onChange = onChange;
    this.soundOn = soundOn;
    this.catchSound = catchSound;
    this.view = new DiscView(scene);
    this.pose = new DiscThrow();
    this.follow = (dt,pos,look) => this.on && this.view.camera(this.on,pos,look,this.woods());
    this.trees = [];
    this.near = [];
    this.on = null;
  }

  // The standing trees that could come between the camera and the disc.
  woods() {
    const {flight,lie} = this.on, at = flight || lie, out = this.near;
    out.length = 0;
    for (const c of this.cm.nearColliders(at.x,at.z,12,false)) {
      const k = c.knock || c.fixedTree;
      if (k?.kind !== 'tree' || k.down) continue;
      out.push({ x:k.x, z:k.z, g:k.g ?? grade(k.x,k.z), trunk:k.trunk || .18, height:k.height || 8, evergreen:k.evergreen });
    }
    return out;
  }

  get active() { return !!this.on; }
  get hints() {
    if (this.on.phase === 'line') return 'discLine';
    if (this.on.phase !== 'aim') return 'discFlight';
    if (this.on.distance <= tapIn) return 'discPutt';
    return this.choosing && !this.on.practice ? 'discTee' : 'discGolf';
  }
  get choosing() { return this.on && !this.on.card.length && !this.on.strokes; }

  start({course = bandemer.id,hole,tee,strokes = 0,card = [],lie,practice = false}) {
    const site = courses.find(c => c.id === course);
    const first = practice ? site?.practice : site?.holes[hole];
    if (!first?.tees[tee]) return;
    const o = this.on = { course:site,hole,tee,strokes,card,score:total(card)-par*card.length };
    if (practice) o.practice = { ...first, made:0, attempts:0 };
    const p = this.cm.entities.person;
    p.golf = { disc: this.pose };
    p.jumping = false;
    p.jumpPrep = 0;
    this.camera.override = this.follow;
    this.address(lie || first.tees[tee]);
  }

  address([x,z]) {
    const o = this.on, p = this.cm.entities.person, h = o.practice || o.course.holes[o.hole];
    const [tx,tz] = h.pin;
    o.target = { x:tx, y:grade(tx,tz), z:tz };
    o.distance = distance([x,z],h.pin);
    o.aim = Math.atan2(tx-x,tz-z);
    // Back up for a tap-in so neither arm nor the camera clips the cage.
    if (o.distance < 1.55) {
      x = tx-Math.sin(o.aim)*1.55;
      z = tz-Math.cos(o.aim)*1.55;
      o.distance = 1.55;
    }
    o.lie = { x,y:floor(x,z),z };
    o.disc = chooseDisc(o.distance);
    o.t = o.power = o.off = 0;
    o.cut = true;
    p.pullPressed = false;
    o.pressed = !!this.cm.keys.up;
    o.selector = change(this.cm.keys);
    o.phase = 'aim';
    o.flight = null;
    p.position.copy(o.lie);
    // Moving from basket to tee is a cut. A traffic sweep from the
    // previous lie could otherwise hit someone passing on the B2B.
    p.prevX = x;
    p.prevZ = z;
    p.speed = p.verticalVel = 0;
    p.heading = o.aim;
    p.rig.placed = false;
    this.pose.aim(p,-.54);
    this.view.show(o);
    this.onChange();
    this.keep();
  }

  aim(dt,p,k) {
    const o = this.on, button = !!k.up, dir = change(k);
    if (dir && !o.selector && !o.t && o.distance > tapIn) {
      // On a round's first throw, up goes through the tees and down
      // through the discs. Practice only changes the distance.
      if (this.choosing && (o.practice || dir > 0)) {
        const tees = (o.practice || o.course.holes[o.hole]).tees;
        o.tee = (o.tee+dir+tees.length)%tees.length;
        this.address(tees[o.tee]);
        return;
      }
      // The disc for the distance is already in hand (address).
      o.disc = (o.disc+dir+DISCS.length)%DISCS.length;
      this.view.show(o);
    }
    if (dir || Math.abs(lift(k)) < .35) o.selector = dir;
    if (o.distance > tapIn) {
      o.aim += turn(k)*dt*(o.t ? .22 : o.distance < 16 ? .62 : .38);
    }
    p.heading = o.aim;
    if (button && (!o.pressed || o.t)) {
      o.t += dt;
      o.power = powerAt(o.t);
    }
    // A tap can start and end between frames. Read the same input
    // edge the movement controller consumes just after this update.
    const close = o.distance <= tapIn;
    const tapped = close && !o.pressed && p.pullPressed;
    if (!button && (o.t || tapped)) {
      if (close) this.release();
      else {
        // Power is set. Now time the line.
        o.phase = 'line';
        o.s = 0;
        o.off = swingAt(0,o.disc);
        this.view.show(o);
        this.onChange();
      }
    } else if (o.t) this.view.charge(o.power);
    o.pressed = button;
    this.pose.aim(p,-.54+.34*Math.min(1,4*Math.max(0,o.t)));
  }

  // The needle sweeps for as long as it takes: only a fresh press throws.
  // Read the between-frames tap edge as for a putt.
  line(dt,p,k) {
    const o = this.on, button = !!k.up;
    o.s += dt;
    o.off = swingAt(o.s,o.disc);
    p.heading = o.aim;
    this.view.swing(o.off);
    if ((button && !o.pressed) || p.pullPressed) this.release();
    o.pressed = button;
    this.pose.aim(p,-.2);
  }

  release() {
    const o = this.on;
    o.phase = 'throw';
    o.t = -.2;
    o.strokes++;
    this.onChange();
    this.view.show(o, o.practice ? 'Practice  ·  Putt '+(o.practice.attempts+1) : 'Hole '+(o.hole+1)+'  ·  Throw '+o.strokes);
  }

  // Use the posed hand on the exact frame of release, after the
  // controller has applied the avatar's scale and planted both feet.
  syncHand() {
    const o = this.on;
    if (!o || o.flight) return;
    this.view.grip(this.cm.entities.person);
    if (o.phase !== 'throw' || o.t < 0) return;
    const disc = DISCS[o.disc];
    const m = o.distance <= tapIn ? o.distance : Math.max(1.4,o.power*disc.range);
    const line = o.aim + o.off*SWING[o.disc].spread;
    o.flight = new GolfDisc(this.view.mesh.position,o.lie,line,disc,m,o.target,this.cm.golfWind,floor);
    o.phase = 'fly';
    o.t = 0;
    this.cue('throw',.35+.55*o.power);
    rumble(0,.06,.21*o.power,.085);
  }

  cue(name,volume) {
    if (!this.soundOn()) return;
    if (name === 'chains' && this.catchSound?.(this.on.flight,volume)) return;
    discSound(name,volume);
  }

  fly(dt) {
    const o = this.on, d = o.flight;
    const trees = this.trees;
    trees.length = 0;
    for (const c of this.cm.nearColliders(d.x,d.z,4,false)) {
      const k = c.knock;
      if (k?.kind === 'tree' && Math.abs(k.x-d.x)<4 && Math.abs(k.z-d.z)<4) trees.push(k);
    }
    const state = d.state, tree = d.hitTree, rim = d.hitCage;
    d.advance(dt,trees);
    this.view.flying(d);
    if (d.state === 'caught' && state !== d.state) {
      this.cue('chains',.84);
      rumble(0,.22,.44,.18);
    } else if ((!tree && d.hitTree) || (!rim && d.hitCage)) {
      this.cue(d.hitCage ? 'rim' : 'tree',.71);
      rumble(0,.19,.12,.07);
    }
    if (!d.done) return;
    o.t = 0;
    if (o.practice) {
      const p = o.practice;
      p.attempts++;
      if (d.state === 'caught') p.made++;
      this.view.show(o,(d.state === 'caught' ? 'In!' : 'Miss')+'  ·  '+p.made+' of '+p.attempts);
      o.strokes = 0;
      o.phase = 'rest';
      o.next = p.tees[o.tee];
      return;
    }
    if (d.state === 'caught') {
      o.phase = 'score';
      o.card.push(o.strokes);
      this.onHole?.(o.course,o.hole,o.strokes);
      o.score += o.strokes-par;
      this.view.show(o,'Hole '+(o.hole+1)+'  ·  '+(result[o.strokes] || o.strokes+' throws')+'  ·  '+relative(o.score));
      this.keep();
      if (o.card.length === o.course.holes.length) this.finish();
    } else {
      o.phase = 'rest';
      o.next = this.nextLie(d,o);
      this.view.show(o,o.next ? (d.hitTree ? 'Tree  ·  ' : d.hitCage ? 'Off the rim  ·  ' : '') +
        feet(distance(o.next,o.course.holes[o.hole].pin))+' ft left' : 'Out of bounds  ·  +1  ·  Throw again');
      this.keep();
    }
  }

  nextLie(d,o) {
    // Keep a missed throw inside the park. Allow a sideways step around
    // a tree if the disc stops hard against its trunk.
    let x = d.x, z = d.z;
    const [a,b] = o.course.holes[o.hole].pin;
    if (!onCourse(o.course,x,z) || Math.hypot(a-x,b-z) > 126) return null;
    for (const k of this.trees) {
      const len = Math.hypot(x-k.x,z-k.z), r = (k.trunk || .18)+.72;
      if (k.down || len >= r) continue;
      const dist = Math.hypot(a-k.x,b-k.z) || 1;
      const nx = (b-k.z)/dist, nz = (k.x-a)/dist;
      const side = (x-k.x)*nx+(z-k.z)*nz < 0 ? -r : r;
      x = k.x + nx*side;
      z = k.z + nz*side;
    }
    return onCourse(o.course,x,z) ? [x,z] : null;
  }

  finish() {
    const o = this.on, best = load(o.course.record) || {};
    const score = total(o.card), name = o.course.tees[o.tee].name;
    const improved = !best[name] || score < best[name];
    if (improved) { best[name] = score; save(o.course.record,best); }
    this.view.show(o,name+' tees  ·  '+score+' throws ('+relative(o.score)+')  ·  '+(improved ? 'Personal best!' : 'Best '+best[name]));
    // Put the scores in hole order even if the player started at a later tee.
    const n = o.hole+1;
    this.view.scorecard(o.card.slice(-n).concat(o.card.slice(0,-n)),par);
  }

  update(dt) {
    const o = this.on;
    if (!o) return;
    const cm = this.cm, p = cm.entities.person, k = cm.keys;
    if (cm.activeMode !== 'person' || p.fallen || p.chute || p.onBus || !p.golf?.disc ||
        Math.hypot(p.position.x-o.lie.x,p.position.z-o.lie.z) > 5) return this.quit();
    if (cm.keysSuspended) {
      if ((o.phase === 'aim' && o.t) || o.phase === 'line') {
        o.pressed = true;
        o.t = o.power = o.off = 0;
        o.phase = 'aim';
        this.view.show(o);
      }
      return;
    }
    p.position.copy(o.lie);
    p.speed = p.verticalVel = 0;
    if (o.phase === 'aim') return this.aim(dt,p,k);
    if (o.phase === 'line') return this.line(dt,p,k);
    o.t += dt;
    if (o.phase === 'throw') this.pose.aim(p,Math.min(0,o.t));
    if (o.phase === 'fly') {
      this.pose.aim(p,o.t);
      this.fly(dt);
    }
    if (o.phase === 'score' && o.t >= (o.card.length === o.course.holes.length ? 6 : 1.85)) {
      if (o.card.length === o.course.holes.length) return this.quit();
      o.hole = (o.hole+1)%o.course.holes.length;
      o.strokes = 0;
      this.address(o.course.holes[o.hole].tees[o.tee]);
    } else if (o.phase === 'rest' && o.t >= (o.next ? 1.08 : 1.85)) {
      if (!o.next) o.strokes++;
      this.address(o.next || [o.lie.x,o.lie.z]);
    }
  }

  // Save stable lies, including the destination of an in-progress
  // transition. Reopening during flight replays that throw only.
  snapshot() {
    const o = this.on;
    if (!o || o.practice || o.card.length === o.course.holes.length) return null;
    let hole = o.hole, strokes = o.strokes, lie = [o.lie.x,o.lie.z];
    if (o.phase === 'throw' || o.phase === 'fly') strokes--;
    if (o.phase === 'score') {
      hole = (hole+1)%o.course.holes.length;
      lie = o.course.holes[hole].tees[o.tee];
      strokes = 0;
    }
    if (o.phase === 'rest') {
      if (o.next) lie = o.next;
      else strokes++;
    }
    return { course:o.course.id,hole,tee:o.tee,strokes,card:o.card.slice(),lie };
  }
  keep() { save(round,this.snapshot()); }

  resume(s = load(round)) {
    if (this.on || this.cm.activeMode !== 'person' || !validDiscRound(s)) return;
    this.cm.teleportActiveTo(...s.lie,0);
    this.start(s);
  }

  quit() {
    if (!this.on) return;
    const p = this.cm.entities.person;
    p.golf = null;
    p.rig.placed = false;
    if (this.camera.override === this.follow) this.camera.override = null;
    this.on = null;
    this.keep();
    this.view.hide();
    this.onChange();
  }

  dispose() {
    if (this.camera.override === this.follow) this.camera.override = null;
    this.view.dispose();
  }
}

hot(import.meta).accept();
