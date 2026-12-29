// Sounds that belong to a particular place or action. The city mixer
// supplies the clock and the listener. Keep no audio timers on the page.
import { drivingSounds, leaveCar } from './audio-driving.js';
import { basketballSites, parkSounds } from './audio-parks.js';
import { neighborhood, leafCover } from './audio-neighborhood.js';
import { dogSounds } from './audio-dogs.js';
import { ORIGIN_X, ORIGIN_Z, FRONT } from './dairy-layout.js';
import { STADIUM } from './stadium-geodata.js';

const quietHalls = new Set(['UMMA', 'Museum', 'Rackham', 'Law', 'Hatcher', 'Hill']);
const unit = x => Math.max(0, Math.min(1, x));
const between = (a, b) => a + Math.random() * (b - a);

export class TownSounds {
  constructor(audio, city) {
    this.audio = audio;
    this.city = city;
    this.beds = city.outdoors.sound;
    this.env = city.outdoors.state;
    this.p = audio.listener;
    this.hoops = basketballSites(city.courts);
    this.active = new Map();
    this.due = new Map();
    this.onOpen = (shop, door) => {
      if (!this.beds.playing || this.audio.context.currentTime < this.nextBell) return;
      const name = shop === 'Dairy' ? 'shopbell' : (shop === 'Liberty' || this.city.cm?.walkIns?.studyHalls?.some(h => h.sp.key === shop)) ? 'shopdoor' : null;
      if (name && this.shot(name, { x: door.x, y: door.y + 2, z: door.z }, name === 'shopbell' ? .29 : .2, 4, 16))
        this.nextBell = this.audio.context.currentTime + 1.4;
    };
    this.onHit = (sport, at) => sport === 'tennis'
      ? this.shot('tennis', at, .29 * this.outside, 8, 62)
      : this.shot('bat', at, .41 * this.outside, 14, 95);
    this.onBag = at => this.shot('cornhole', at, .33 * this.outside, 4, 24);
    this.reset();
  }

  reset() {
    // CityAudioSystem.reset also stops the voices in OutdoorsAudio.
    this.active.clear();
    this.due.clear();
    this.car = null;
    leaveCar(this);
    this.nextScrape = 0;
    this.nextAxle = 0;
    this.nextBell = 0;
    this.checkKey = null;
    this.pet = null;
    this.yard = null;
    this.playUntil = 0;
    this.murmurUntil = 0;
    this.dribble = null;
    this.outside = 1;
  }

  at({x, z}, height = 1) {
    return { x, y: this.city.groundHeight(x, z) + height, z };
  }

  distance({x, y, z}) {
    return Math.hypot(x - this.p.x, y - this.p.y, z - this.p.z);
  }

  nearest(sites, radius) {
    let best = null, d2 = radius * radius;
    for (const site of sites) {
      const r2 = (site.x - this.p.x) ** 2 + (site.z - this.p.z) ** 2;
      if (r2 < d2) { best = site; d2 = r2; }
    }
    return best;
  }

  // Only keep a countdown while its source is in earshot. Start within
  // a shorter window on arrival so an occasional sound needn't be common.
  time(key, min, max, firstMin = min, firstMax = max) {
    let timer = this.due.get(key);
    if (!timer) {
      timer = { at: this.now + between(firstMin, firstMax) };
      this.due.set(key, timer);
    }
    timer.tick = this.now;
    if (this.now < timer.at) return false;
    timer.at = this.now + between(min, max);
    return true;
  }

  // Never queue a missed sound while its file is loading. In particular,
  // a bag must hit the board on screen and in the audio at the same time.
  shot(name, at, intensity, ref, range, kind = name, rate = between(.954, 1.05)) {
    const a = this.audio;
    if (!this.beds.playing || a.jumping || !a.haveListener || !(intensity > .001) ||
        !(this.distance(at) < range)) return false;
    const clip = a.resources.samples.take(name, kind);
    if (!clip) return false;
    // Outdoor activities already include this.outside. Keep a latch
    // on the threshold as audible from inside as from the pavement.
    return a.emit('local', { roomMixed: true, id: name, x: at.x, y: at.y, z: at.z },
      { clip, intensity, rate, reach: [ref, range],
        priority: name === 'leash' || name === 'shopbell' || name === 'espresso' });
  }

  // One moving source per activity, even in a row of dozens of tents.
  // The panner handles distance. Feather its outer edge before retiring.
  loop(name, at, level, ref, range, cutoff = 6500, rate = 1, fade = .26, synth) {
    const volume = at ? level * unit((range - this.distance(at)) / (.32 * range)) : level;
    if (!(volume > .0005)) return;
    const v = this.beds.localBed(name, volume, this.now, at, ref, [['lowpass', cutoff, .7]], null, fade, synth);
    if (!v) return;
    this.active.set(name, this.now);
    if (Math.abs(v.sources[0].playbackRate.value - rate) > .002)
      v.sources[0].playbackRate.setTargetAtTime(rate, this.now, .09);
    const filter = v.filters[0][0];
    if (Math.abs(filter.frequency.value - cutoff) > 10)
      filter.frequency.setTargetAtTime(cutoff, this.now, .14);
  }

  leaves(sole, surface) {
    return leafCover(this, sole, surface);
  }

  // A couple of isolated key checks through the nearest door. Reuse
  // the grand's two middle A samples. Let the natural decay carry into
  // the lobby but never start a sound from an empty bench inside.
  hillSteps(hall) {
    const { cm } = this.city;
    const door = hall.openNow && (cm.activeMode === 'person' || cm.activeMode === 'dog') &&
      this.nearest(hall.doors, 16);
    const outside = p => (p.x - door.x) * door.nx + (p.z - door.z) * door.nz >= 0;
    if (!door || !outside(this.p) || !outside(cm.getActiveEntity().position) ||
        Math.abs(this.p.y - door.y) > 6 || this.audio.acoustics?.space === 'shop') {
      this.checkKey = null;
      return;
    }
    const clips = this.samples.get('piano')?.piano;
    if (!clips || this.audio.jumping) return;
    if (!this.due.has('tuning')) this.checkKey = null;
    const second = this.checkKey !== null;
    if (!this.time('tuning', second ? 11 : .87, second ? 19 : 1.52, .46, 1.13)) return;
    const key = second ? this.checkKey : Math.random() < .5 ? 2 : 3;
    this.checkKey = second ? null : key;
    this.audio.emit('local', { id: 'tuning', x: door.x, y: door.y + 1.54, z: door.z, roomMixed: true }, {
      clip: clips[key], rate: 1, reach: [5, 18],
      intensity: (second ? .084 : .116) * (1 + .42 * door.t)
    });
  }

  shops() {
    const shops = this.city.cm?.walkIns, dairy = shops?.dairy, argus = shops?.argus;
    if (shops?.studyHalls) for (const hall of shops.studyHalls) {
      if (!hall.near) continue;
      this.samples.get('shopdoor');
      if (hall.sp.key === 'Hill') this.hillSteps(hall);
      const cafe = hall.sp.coffeeBar;
      if (cafe && hall.openNow && Math.hypot(this.p.x-cafe.x,this.p.z-cafe.rail)<14) {
        this.samples.get('espresso');
        const steam = hall.brewer?.takeSteam();
        if (steam && this.audio.acoustics?.space === 'shop') this.shot('espresso', steam, .27, 3.2, 11, 'espresso', 1);
      }
      if (this.audio.acoustics?.space === 'shop' &&
          shops.roomAt(this.p.x, this.p.y, this.p.z)?.shop === hall) {
        this.loop('roomTone', null, .021, 1, 1, 6200, 1, .43);
        // Coming straight to the stage (for instance on a reload)
        // also prepares the keyboard, even after hours.
        const instrument = hall.sp.instrument;
        if (instrument?.name === 'piano' && this.distance(instrument.seat) < 8) this.samples.get('piano');
        if (!hall.openNow || quietHalls.has(hall.sp.key)) continue;
        // Let a conversation occasionally rise above the room tone.
        if (this.time('murmur', 16, 32, 6, 13)) this.murmurUntil = this.now + between(1.8, 3.4);
        const level = this.now < this.murmurUntil ? .026 : .004;
        const hearth = hall.sp.hearth;
        if (hearth?.lit) this.loop('hearth', hearth, .113, 2.5, 10.2, 4750, .94, .39, 'fire');
        const sites = hall.sp.studyHall;
        this.loop('study', Array.isArray(sites) ? this.nearest(sites, Infinity) : sites, level, 10, 35, 1650, .964, .7);
      }
    }
    if (argus && Math.hypot(this.p.x-argus.cx, this.p.z-argus.cz) < 32) {
      this.samples.get('shopdoor');
      this.samples.get('espresso');
      if (this.audio.acoustics?.space === 'shop' && argus.visits) {
        const steam = argus.visits.takeSteam?.();
        if (steam) this.shot('espresso', steam, .27, 3.2, 11, 'espresso', 1);
        this.samples.get('stall');
        const bag = argus.visits.checkout.takeRustle();
        if (bag) this.shot('stall', bag, .23, 3, 11, 'paper');
      }
    }
    if (dairy && Math.hypot(this.p.x - dairy.cx, this.p.z - dairy.cz) < 32) {
      this.samples.get('shopbell');
      if (this.audio.acoustics.space === 'shop') {
        const y = dairy.sp.rooms[0].floor + 1;
        const counter = { x: ORIGIN_X + FRONT - .6, y, z: ORIGIN_Z + 5.3 };
        this.loop('cooler', counter, .079, 4.2, 20, 1450);
        if (dairy.sp.open(this.city.life)) {
          this.samples.get('scoop');
          // The player can be waiting while the server finishes a
          // customer's cone. The movement decides which case we hear.
          const order = shops.counter?.scoop ? shops.counter : dairy.visits?.order || shops.counter;
          if (order?.scoop) {
            this.shot('scoop', order.scoop, .34, 3.7, 15);
            order.scoop = null;
          } else if (!dairy.visits && !order?.waiting && this.time('scoop', 6, 15, 1.7, 4.1)) {
            this.shot('scoop', counter, .31, 3.7, 15);
          }
        }
      }
    }

    const hour = this.city.life.hour;
    if (this.audio.acoustics?.space !== 'arcade' || hour < 8 || hour >= 21) return;
    const doors = shops.arcade.doors;
    const closest = this.nearest(doors, 12);
    if (!closest) return;
    this.samples.get('shopdoor');
    this.loop('gallery', closest, .119, 5, 18, 4000);
    if (this.time('shopdoor', 10, 26, 2.7, 7.8)) this.shot('shopdoor', closest, .24, 4.3, 17);
  }

  football() {
    const { gameDays, tailgates, life } = this.city;
    const game = gameDays.matches.find(m => m.game.sport === 'football');
    const elapsed = game && life.hour * 60 - game.game.minute;
    if (game && elapsed >= 0 && elapsed < game.game.length) {
      const bowl = this.at({ x: STADIUM.cx, z: STADIUM.cz }, 18);
      const d = this.distance(bowl);
      if (d < 1480) {
        const level = this.outside * game.filled;
        this.loop('stands', bowl, .16 * level, 235, 1480, 1050 + 1800 * unit(1 - d / 600));
        this.samples.get('cheer');
        if (this.time('cheer', 46, 104, 8, 22)) this.shot('cheer', bowl, .73 * level, 420, 1680);
      }
    } else {
      // A change of date can take the crowd away in mid-cheer.
      for (const e of this.audio.events) if (e.kind === 'local' && e.id === 'cheer') e.voice.dispose();
    }
    if (!tailgates.session) return;
    const camp = this.nearest(tailgates.camps, 45);
    if (!camp) return;
    const busy = tailgates.session.busy;
    this.loop('picnic', this.at(camp, 1.45), this.outside * (.08 + .13 * busy), 9, 45, 4600);
    if (busy >= .4) this.samples.get('cornhole');
  }

  market() {
    const market = this.city.market;
    if (!market?.session) return;
    const table = this.nearest(market.tables, 46);
    if (!table) return;
    const at = this.at(table), { busy, saturday, season } = market.session;
    const level = busy ? .235 : season === 'winter' ? .10 : saturday ? .17 : .13;
    this.loop('market', at, this.outside * level, 10, 46, 5200);
    if (this.distance(at) > 14) return;
    this.samples.get('stall');
    if (this.time('stall', busy ? 3 : 6, busy ? 8 : 15, 1.5, 5))
      this.shot('stall', at, .28 * this.outside, 4, 16, Math.random() < .56 ? 'paper' : 'crate');
  }

  train() {
    // Use the nearest point on each car's length. The locomotive can
    // have passed around a bend while wagons are still at the crossing.
    let closest = null, distance = 320, speed = 0, car = null;
    for (const t of this.city.railways.trains) {
      if (t.hidden || Math.abs(t.v) < .3) continue;
      for (const c of t.cars) {
        if (!c.mesh.visible) continue;
        const {position: p, rotation} = c.mesh;
        const dx = this.p.x - p.x, dz = this.p.z - p.z, half = c.L / 2;
        if (Math.abs(dx) > distance + half || Math.abs(dz) > distance + half) continue;
        const s = Math.sin(rotation.y), cos = Math.cos(rotation.y);
        const u = Math.max(-half, Math.min(half, dx * s + dz * cos));
        const d = Math.hypot(dx - u * s, this.p.y - p.y - .5, dz - u * cos);
        if (d >= distance) continue;
        distance = d;
        closest = { x: p.x + u * s, y: p.y + .5, z: p.z + u * cos };
        car = c;
        speed = Math.abs(t.v);
      }
    }
    if (closest) {
      const pace = unit(speed / 28), level = this.outside * unit(speed / 6);
      this.loop('rail', closest, (.22 + .19 * pace) * level, 22, 320, 1200 + pace * 2600, .59 + .66 * pace, .12);
      if (distance < 95) this.samples.get('bogie');
      // Adjacent trucks roll past in pairs at the gap between cars.
      if (car !== this.car && distance < 72 && this.now >= this.nextAxle) {
        this.shot('bogie', closest, .56 * level, 15, 80, 'bogie', .72 + .56 * pace);
        this.nextAxle = this.now + .29;
      }
    }
    this.car = car;
  }

  update(dt, now) {
    if (this.beds.context == null || !this.beds.playing || !this.audio.haveListener) return;
    this.now = now;
    this.samples = this.audio.resources.samples;
    this.outside = (this.audio.acoustics?.room?.street ?? 1) * (this.env.inCar ? .61 : 1);
    this.shops();
    this.football();
    this.market();
    this.train();
    dogSounds(this, dt);
    drivingSounds(this);
    neighborhood(this);
    parkSounds(this);
    for (const [key, timer] of this.due) if (timer.tick !== now) this.due.delete(key);
    for (const [name, tick] of this.active) {
      if (tick === now) continue;
      this.beds.localBed(name, 0, now, null, 1, [], null, .17);
      if (!this.beds.voices[name]) this.active.delete(name);
    }
  }
}
