// A sniff borrows live positions from the city. Only the short trail a
// moving animal actually left behind survives after it disappears.
import { ScentRibbons } from './dog-scent-ribbons.js';

const distance2 = (a,b) => (a.x-b.x)**2 + (a.z-b.z)**2;
const PATHS = 4, SAMPLES = 48, LIFE = 5;
const damp = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

class Track {
  constructor() {
    this.samples = Array.from({length:SAMPLES}, () => ({x:0,y:0,z:0,t:0,d:0}));
    this.clear();
  }

  clear() {
    this.actor = null;
    this.end = this.count = 0;
    this.last = this.moved = -Infinity;
  }

  sample(a, now) {
    const previous = this.samples[(this.end+SAMPLES-1)%SAMPLES];
    // Don't connect a leap, despawn or teleport to an old footprint.
    const gap = distance2(previous,a);
    if (a !== this.actor || now-this.last > .4 || gap > 2.5**2 || Math.abs(a.y-previous.y) > 1) {
      this.clear();
      this.actor = a;
    }
    this.last = now;
    if (this.count && gap < .19**2) return;
    const s = this.samples[this.end];
    s.d = this.count ? previous.d + Math.sqrt(gap) : 0;
    if (this.count) this.moved = now;
    s.x = a.x; s.y = a.y; s.z = a.z; s.t = now;
    this.end = (this.end+1)%SAMPLES;
    this.count = Math.min(this.count+1,SAMPLES);
  }
}

export class DogScents {
  constructor(game,scene) {
    this.game = game;
    this.scene = scene;
    this.eye = {x:0,y:0,z:0};
    this.sources = Array.from({length:12}, () => ({at:null}));
    this.runners = Array.from({length:PATHS-1}, () => ({at:null, distance:Infinity}));
    this.tracks = Array.from({length:PATHS}, () => new Track());
    this.marks = Array.from({length:8}, () => ({at:null}));
    this.nextMark = this.time = 0;
    this.visible = a => game.cm.dogSight(game.position,a,false) >= (a.mode === 'trunk' ? .97 : 1);
    this.reset();
  }

  reset() {
    this.next = this.sampleIn = this.count = 0;
    for (const s of this.sources) s.at = null;
    for (const t of this.tracks) t.clear();
    for (const r of this.runners) r.at = null;
    if (this.ink) this.ink.mesh.visible = false;
    this.game.fetch.dogColors(false);
  }

  remember(o,breed) {
    const m = this.marks[this.nextMark++%this.marks.length];
    m.at = o; m.breed = breed; m.until = this.time+180;
    this.next = 0;
  }

  // Keep the strongest few scents in a busy dog park. Facing one helps
  // choose between two nearby sources without locking onto the closest.
  add(at,kind,height,range,weight,radius = 0) {
    const g = this.game, p = g.position;
    const dx = at.x-p.x, dz = at.z-p.z, d2 = dx*dx+dz*dz;
    if (d2 > range*range || d2 < .25 || Math.abs((at.y ?? p.y)-p.y) > 12) return;
    const d = Math.sqrt(d2), near = 1-d/range;
    const face = (dx*this.fx+dz*this.fz)/d;
    const score = weight*(.34+.66*near)*(.82+.18*face);
    let slot = this.count;
    if (slot === this.sources.length) {
      slot = 0;
      for (let i=1; i<this.count; i++) if (this.sources[i].score < this.sources[slot].score) slot = i;
      if (this.sources[slot].score >= score) return;
    } else this.count++;
    const s = this.sources[slot];
    s.at = at; s.kind = kind; s.height = height; s.radius = radius;
    s.score = score; s.near = near; s.ground = at.y ?? g.ground(at.x,at.z);
  }

  friend(d) {
    const g = this.game;
    if (!d?.active || d === g.rig || d === g.friends.away) return;
    this.add(d,'dog',.48*d.breed.scale,22,1.35);
  }

  scan(aim = false) {
    const g = this.game, p = g.position;
    this.fx = Math.sin(g.heading); this.fz = Math.cos(g.heading);
    this.count = 0;
    const ball = g.fetch.scent;
    if (ball) this.add(ball,'ball',0,35,4.6);
    if ((g.owner.loose || g.owner.playing || g.fetch.carrying) && g.owner.distance > 3 && !g.owner.human.swimming) {
      this.add(g.owner.position,'human',.83,44,g.owner.loose || g.fetch.carrying ? 3.1 : .96);
    }
    const tracking = g.nose.target;
    const a = !aim && tracking?.mode === 'trunk' ? tracking :
      g.animals?.nearestSquirrel?.(p.x,p.z,this.fx,this.fz,32,aim ? this.visible : null);
    if (a) this.add(a,'wild',.04,32,2.75);
    const bird = g.animals?.riverBirds?.nearestWaterfowl?.(p.x,p.z,this.fx,this.fz);
    if (bird) this.add(bird,'wild',.12,18,1.56);
    const pack = g.friends.pack, people = g.traffic.peds;
    if (pack) for (let i=0; i<pack.length; i++) if (pack[i].show) this.friend(pack[i]);
    for (let i=0; i<people.length; i++) if (people[i].placed) this.friend(people[i].dog);

    // Pick out a post or tree, rather than lighting up an entire forest.
    // nearColliders lends one shared list. Finish reading before any
    // ground or line-of-sight queries borrow it again.
    const near = g.cm.nearColliders(p.x,p.z,10,false);
    let best = null, marked = false, score = 0;
    for (let i=0; i<near.length; i++) {
      const o = near[i].knock || near[i].fixedTree;
      if (!o || o.down || o.loose || (o.kind !== 'tree' && o.kind !== 'lamp' && o.kind !== 'hydrant')) continue;
      const d2 = distance2(p,o);
      if (d2 > 100 || d2 < .25) continue;
      let strength = o.kind === 'hydrant' ? 1.42 : .68;
      let fresh = false;
      for (let j=0; j<this.marks.length; j++) {
        const m = this.marks[j];
        if (o === m.at && m.until > this.time) {
          fresh = true;
          strength += m.breed !== g.rig.breed.index ? 1.8 : .72;
          break;
        }
      }
      const facing = (o.x-p.x)*this.fx+(o.z-p.z)*this.fz;
      const appeal = strength*(.82+.18*facing/Math.sqrt(d2))/(1+.05*d2);
      if (appeal > score) { best = o; score = appeal; marked = fresh; }
    }
    if (best) this.add(best,marked ? 'mark' : 'post',.38,10,marked ? 2 : best.kind === 'hydrant' ? 1.4 : .64,
      Math.max(.16,best.trunk || best.r || 0));
    this.next = .17;
  }

  strongest() {
    this.scan(true);
    const g = this.game, p = g.position, eye = this.eye;
    let best = null;
    for (let i=0; i<this.count; i++) {
      const s = this.sources[i], a = s.at;
      if (best && best.score >= s.score) continue;
      const gap = Math.sqrt(distance2(p,a));
      if (gap < .92) continue;
      eye.x = a.x; eye.z = a.z; eye.y = s.ground+s.height;
      // A post can occupy the last few inches of its own sight line.
      if ((1-g.cm.dogSight(p,eye,false))*gap <= .32+s.radius) best = s;
    }
    return best;
  }

  // Share the three animal paths across squirrels and dogs. A distant
  // squirrel shouldn't displace a playmate passing right in front of us.
  consider(a,wild = false) {
    const g = this.game;
    if (!wild && (!a?.active || a === g.rig || a === g.friends.away)) return;
    const d2 = distance2(g.position,a);
    if (d2 > (wild ? 32**2 : 22**2)) return;
    const distance = a === g.nose.target ? -1 : d2;
    let slot = this.runners[0];
    for (let i=1; i<this.runners.length; i++) {
      if (this.runners[i].distance > slot.distance) slot = this.runners[i];
    }
    if (slot.distance <= distance) return;
    slot.at = a;
    slot.distance = distance;
  }

  record() {
    const g = this.game, animals = g.animals?.squirrels;
    if (g.owner.loose && !g.owner.human.swimming) this.tracks[0].sample(g.owner.position,this.time);
    const runners = this.runners;
    for (let i=0; i<runners.length; i++) {
      runners[i].at = null;
      runners[i].distance = Infinity;
    }
    if (animals) for (let i=0; i<animals.length; i++) {
      if (animals[i].mode === 'ground') this.consider(animals[i],true);
    }
    const pack = g.friends.pack, people = g.traffic.peds;
    if (pack) for (let i=0; i<pack.length; i++) if (pack[i].show) this.consider(pack[i]);
    for (let i=0; i<people.length; i++) if (people[i].placed) this.consider(people[i].dog);

    // Update returning actors before recycling the oldest spare track.
    // Otherwise a newcomer can steal the history of a dog still in view.
    for (let i=0; i<runners.length; i++) {
      const r = runners[i];
      if (!r.at) continue;
      for (let j=1; j<PATHS; j++) if (this.tracks[j].actor === r.at) {
        this.tracks[j].sample(r.at,this.time);
        r.at = null;
        break;
      }
    }
    for (let i=0; i<runners.length; i++) {
      const a = runners[i].at;
      if (!a) continue;
      let track = this.tracks[1];
      for (let j=2; j<PATHS; j++) if (this.tracks[j].last < track.last) track = this.tracks[j];
      track.sample(a,this.time);
    }
  }

  update(dt,camera) {
    const g = this.game, nose = g.nose;
    this.time += dt;
    if (!g.active) return;
    g.fetch.dogColors(nose.pov);
    if (!nose.onPaws || g.swim) {
      if (this.ink) this.ink.mesh.visible = false;
      return;
    }
    // Keep a short memory even in chase view, before the player asks.
    if ((this.sampleIn -= dt) <= 0) {
      this.sampleIn = .10;
      this.record();
    }
    if (!nose.pov && !nose.strength) {
      this.next = 0;
      if (this.ink) this.ink.mesh.visible = false;
      return;
    }
    if ((this.next -= dt) <= 0) this.scan();
    this.ink ??= new ScentRibbons(this.scene,this.sources.length,PATHS,SAMPLES);
    const amount = nose.pov ? .31+.69*nose.strength : nose.strength;
    this.ink.begin(camera,damp?.matches ? 0 : this.time);
    for (let i=0; i<PATHS; i++) {
      const t = this.tracks[i];
      if (t.count > 1 && this.time-t.moved < LIFE && (i || g.owner.loose)) {
        this.ink.trail(t,this.time,LIFE,amount);
      }
    }
    for (let i=0; i<this.count; i++) {
      const s = this.sources[i], a = s.at;
      if (a.down || a.mode === 'gone' || a.active === false || (s.kind === 'ball' && a !== g.fetch.scent)) continue;
      let strength = amount;
      for (let j=0; j<PATHS; j++) {
        const t = this.tracks[j];
        if (a === t.actor && t.count > 2) strength *= Math.min(1,.16+1.7*(this.time-t.moved));
      }
      this.ink.wisp(s,strength,!!nose.watch && a === nose.target);
    }
    this.ink.finish();
  }

  dispose() { this.ink?.dispose(); }
}
