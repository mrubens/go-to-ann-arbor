// F selects a park dog or a dog already out walking with its handler.
import * as THREE from 'three/webgpu';
import { waterLevel, riverDepth } from './terrain.js';
import { TOWN_BOUNDS } from './city-config.js';
import { dogRig, freeStride, stepDog } from './dog-stride.js';
import { dressAs, dressDog } from './dog-walking.js';
import { familyLook, sameDog } from './dog-looks.js';
import { footing, followOntoCar } from './car-footing.js';
import { FamilyDog } from './dog-family.js';
import { hollowLog } from './allmendinger-site.js';
import { dogParkAt } from './dog-park-sites.js';
import { ParkDogs, playLabels } from './dog-friends.js';
import { DogPeople, DogWalk } from './dog-people.js';
import { DogContacts } from './dog-contact.js';
import { dogCab } from './dog-seats.js';
import { DogPassenger } from './dog-passenger.js';
import { DogAccessories } from './dog-gear.js';
import { DogCompanion } from './dog-companion.js';
import { goodbye } from './dog-greetings.js';
import { DogNose } from './dog-instincts.js';
import { DogScents } from './dog-scents.js';
import { Fetch } from './dog-fetch.js';
import { DogOwner, ScentTrail } from './dog-owner.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b,x));
const smooth = (x, y, rate, dt) => x + (y-x)*(1-Math.exp(-dt*rate));

export class PlayerDog {
  constructor({ scene, cm, traffic, camera, select, notice, sound, animals, findScent, rideMaterial }) {
    this.type = 'dog';
    this.label = 'Dog';
    this.position = new THREE.Vector3();
    this.cameraTargetOffset = new THREE.Vector3(0,.48,0);
    this.chaseDistance = 2.5; this.chaseHeight = .91;
    this.heading = this.speed = this.desired = this.vy = 0;
    this.age = this.idle = this.turn = this.barkTime = this.shake = this.cool = 0;
    this.lastBark = this.replyAfter = -10;
    this.airborne = this.held = this.jumpPressed = this.swim = this.active = this.riding = false;
    this.park = null;
    this.radius = .31;
    this.stamina = { left: 1, running: false, empty: false, available: true };
    this.stain = { pending: false, yellow: true, side: 1, contact: 1, px: 0, py: 0, pz: 0, yaw: 0 };
    this.onSteps = this.overShoulder = this.watchBall = 0;
    this.shoulder = -1;
    this.cm = cm; this.traffic = traffic; this.camera = camera;
    this.select = select; this.notice = notice; this.sound = sound;
    this.rig = freeStride(dressAs(dogRig(20),3));
    this.friends = new ParkDogs(cm);
    this.trail = new ScentTrail(cm);
    footing(cm,this);
    this.ground = (x,z,y = this.position.y) => {
      const floor = cm._personStanding?.size ? cm.personFloor(x,z,true,y) : cm.getGroundHeight(x,z,'person',y,true);
      return this.footing.support ? Math.max(floor,this.footing.surface(x,z)) : floor;
    };
    this.owner = new DogOwner(this);
    this.fetch = new Fetch(this, scene);
    this.animals = animals; this.findScent = findScent;
    this.scents = new DogScents(this, scene);
    this.nose = new DogNose(this);
    this.people = new DogPeople(this);
    this.contacts = new DogContacts(cm);
    this.walk = null;
    this.family = null;
    this.passenger = new DogPassenger(this);
    this.companion = new DogCompanion(this, scene, rideMaterial);
    this.accessories = new DogAccessories(scene,rideMaterial);
    this.wet = false;
    // Share the foot-shadow material, including its phone fallback.
    this.mesh = new THREE.Group();
    this.mesh.name = 'PlayerDog';
    this.shadow = new THREE.Mesh(cm.entities.person.shadow.geometry, cm.entities.person.shadow.material);
    this.shadow.renderOrder = 998;
    this.mesh.add(this.shadow);
    this.mesh.visible = false;
    scene.add(this.mesh);
    // A transient viewpoint. Do not save it as an extra parked vehicle,
    // add it to vehicle collisions, or restore it without a park dog.
    Object.defineProperty(cm.entities, 'dog', { value: this, configurable: true });
    cm.dog = this;
    traffic.dogs.play = this;
  }

  breedChanged() {
    this.accessories.dress(this.rig.breed);
    this.radius = .14 + .18*this.rig.breed.scale;
    this.label = this.rig.breed.dogName;
    this.rig.active = false;
  }

  get trot() { return 2.27 + 1.47*this.rig.breed.scale; }

  get following() { return this.active && !!this.family && this.cm.activeMode === 'person' && !this.riding; }
  get controlling() { return this.active && !this.family?.human; }
  get exitMode() { return this.family?.human ? 'person' : 'dog'; }

  // Only a committed profile opts in. Browsing portraits or changing
  // clothes must not unseat a passenger or end an unrelated park walk.
  setFamily(profile) {
    if (profile?.home) profile = null;
    if (sameDog(this.family?.profile,profile)) return false;
    const mode = this.cm.activeMode, h = this.owner.human;
    const activity = this.companion.activity;
    const onFoot = mode === 'person' && !activity;
    const asHuman = !this.active || this.family?.human || onFoot;
    if (this.active) this.stop();
    if (!profile) {
      if (mode === 'dog') this.select('person');
      return true;
    }
    const pet = this.family = new FamilyDog(this,profile);
    pet.human = !!asHuman;
    this.active = true;
    this.stamina.left = 1;
    dressDog(this.rig,familyLook(profile));
    this.breedChanged();
    if (h.onBus || h.sled) this.companion.board('person',h.onBus ? 'bus' : 'sled');
    else if (mode !== 'person' && mode !== 'dog') this.board(mode,true);
    else pet.place();
    return true;
  }

  // Preserve the pair's positions, lead and any live retrieve when
  // transferring control. In particular, don't spend the walker's stamina.
  handOver(human) {
    this.family.human = human;
    this.family.reset();
    this.owner.human.speed = 0;
    this.owner.human.rig.leash = this.owner.clip > 0 ? this.owner.side : 0;
    this.owner.human.rig.pet = this.owner.pose;
    this.overShoulder = this.owner.led ? 1 : 0;
    this.watchBall = 0;
  }

  get action() {
    if (this.passenger.exiting) return '';
    if (this.following) return this.family.action;
    if (this.fetch.here) return this.fetch.cue;
    return this.owner.action;
  }

  get atGate() {
    return this.park && Math.hypot(this.position.x-this.park.x,this.position.z-this.park.z) < 3;
  }

  get interaction() {
    if (this.passenger.exiting) return '';
    const ride = this.passenger.nearest();
    if (ride) return ride.label;
    if (this.atGate) return 'Return to human';
    return this.nose.cue;
  }

  get playCue() {
    if (this.active) return '';
    const walker = !this.friends.near && this.people.nearbyWalker();
    return walker ? playLabels[walker.dog.breed.index] : this.friends.cue;
  }

  enter() {
    if (this.active || this.cm.activeMode !== 'person') return false;
    const friend = this.friends.near;
    const walker = !friend && this.people.nearbyWalker();
    if (!friend && !walker) return false;
    if (walker) this.walk = new DogWalk(this,walker);
    else {
      this.friends.choose(friend);
      dressAs(this.rig, friend.breed.index);
    }
    const dog = friend || walker.dog;
    this.active = true;
    this.stamina.left = 1;
    this.position.set(dog.x,dog.y,dog.z);
    this.heading = walker ? dog.yaw : this.cm.entities.person.heading;
    this.breedChanged();
    this.teleported(true);
    this.select('dog');
    this.camera.resetForTeleport();
    this.notice(this.label, 1.7);
    return true;
  }

  teleported(keepOwner = false) {
    this.contacts.begin(null);
    this.footing.reset();
    this.endGreeting();
    if (!keepOwner) this.cm._personStanding?.clear();
    this.people.reset();
    this.onSteps = 0;
    this.indoorSteps = false;
    const p = this.position, human = this.owner.human;
    if (this.passenger.exiting) this.passenger.stop();
    this.park = dogParkAt(p.x,p.z);
    // The door, ramp or teleport already chose a level. Query from the
    // paws so an overhead garage deck can't become the landing surface.
    const floor = this.ground(p.x,p.z);
    p.y = floor;
    // Selecting a dog or stepping out of the car preserves the handler's
    // location. A true teleport has already checked the pair will fit.
    if (!keepOwner && this.owner.landing(p,this.heading)) {
      human.position.copy(this.owner.goal);
      human.heading = this.heading;
    }
    this.airborne = this.held = this.jumpPressed = this.swim = false;
    this.stamina.running = this.stamina.empty = false;
    this.stamina.available = true;
    this.stain.pending = false;
    this.nose.clear();
    this.wet = false;
    this.speed = this.vy = this.desired = this.turn = this.age = this.shake = this.barkTime = 0;
    this.lastBark = this.replyAfter = -10;
    this.rig.active = false;
    const r = this.rig.play;
    r.base = floor; r.stalk = r.swim = r.land = r.scramble = r.sniff = r.raise = r.squat = r.kick = r.tension = 0;
    r.pitch = r.lean = r.sit = r.wind = r.air = r.slip = r.shake = r.grab = r.gallop = 0; r.size = 1; r.ride = null;
    this.trail.end = 0;
    this.trail.record(p);
    this.owner.start(this.following);
    this.shoulder = this.owner.side;
    this.overShoulder = this.park ? 0 : 1;
    if (!this.park) this.owner.change('led');
    this.watchBall = 0;
    this.fetch.clear();
  }

  get rideMode() {
    return this.riding ? this.companion.mode || 'car' : null;
  }

  // F boards a nearby ride. The mode keys can also go directly from
  // one ride to another, retaining the selected dog and its stamina.
  board(mode, seated = false) {
    this.footing.reset();
    const v = this.cm.entities[mode];
    if (mode === 'helicopter' || mode === 'cyclist' || (mode === 'car' && (dogCab(v) || this.passenger.bike(this.cm.carLook?.kind))) ||
        mode === 'kayak') this.companion.board(mode);
    else if (mode === 'car' && v.cockpit) this.passenger.board(v,seated);
  }

  startRide() {
    this.endGreeting();
    if (this.family && !this.riding && (this.cm.activeMode === 'person' || this.cm.activeMode === 'dog')) {
      this.family.human = this.cm.activeMode === 'person';
    }
    this.passenger.stop();
    this.companion.stop();
    this.people.reset();
    this.owner.stop();
    this.fetch.clear();
    this.nose.clear();
    this.mesh.visible = false;
    this.park = null;
    this.swim = this.airborne = this.wet = false;
    this.riding = true;
    const r = this.rig.play;
    r.slip = r.swim = r.sniff = r.grab = r.raise = r.squat = r.kick = r.shake = r.scramble = r.land = r.gallop = 0;
  }

  endGreeting() {
    const d = this.rig;
    goodbye(d);
    d.visitor = null;
    d.hello = d.bow = d.again = 0;
  }

  stop() {
    if (this.controlling) this.owner.human.footing?.reset();
    this.footing.reset();
    if (!this.active) return;
    this.endGreeting();
    this.nose.clear();
    this.fetch.clear();
    this.people.reset();
    this.passenger.stop();
    this.companion.stop();
    this.friends.leave();
    const swimming = this.owner.human.swimming;
    this.owner.stop();
    if (this.walk) {
      this.walk.finish(this,swimming);
      this.walk = null;
    }
    this.mesh.visible = false;
    this.active = this.riding = false;
    this.family = null;
    this.park = null;
  }

  interact() {
    if (this.passenger.exiting) return;
    if (this.atGate) this.select('person');
    else this.nose.sniff();
  }

  actionKey() {
    if (this.passenger.exiting) return;
    if (this.following) return this.family.play();
    if (this.fetch.here) this.fetch.startThrow();
    else this.owner.slip();
  }

  bark() {
    if (!this.active || this.barkTime > 0) return;
    this.barkTime = .33;
    this.lastBark = this.age;
    this.sound('bark',this.position,this.rig.breed.scale,this.rig.breed.index);
    this.friends.reply(this.position.x,this.position.z);
    const crowd = this.traffic.peds, pos = this.position;
    let replies = 0;
    for (let i = 0; i < crowd.length; i++) {
      const p = crowd[i];
      if (!p.placed || p.ragdoll || (p.x-pos.x)**2+(p.z-pos.z)**2 > 15*15) continue;
      p.rig.lookAtDog(pos.x, pos.z);
      if (p.dog && p.dog.answerIn <= 0 && replies < 2) p.dog.answerIn = .23 + .18*++replies;
    }
  }

  // One answer to a threat display and another as the bird breaks away.
  // Use the dog's own voice, jaw and ear animation. A manual bark counts too.
  answerGoose(b) {
    if (b?.kind !== 'goose' || this.age < this.replyAfter || this.fetch.busy || this.shake ||
        this.swim || this.nose.trace || this.nose.mark || this.owner.fastening || this.footing.riding) return;
    const dx = b.x-this.position.x, dz = b.z-this.position.z;
    if (dx*dx+dz*dz > 11*11 || dx*Math.sin(this.heading)+dz*Math.cos(this.heading) <= 0) return;
    const leaving = b.state === 'rush' || (b.mode === 'air' && b.from?.dog === this && b.flight.t < .68);
    if (!leaving && !(b.state === 'display' && b.p.hiss > .63)) return;
    if (this.age - this.lastBark < (leaving ? .57 : 2.5)) return;
    this.bark();
    this.replyAfter = this.age + (leaving ? 3.6 : .57);
  }

  tipChair(hit,vx,vz) {
    // An empty café chair can tip. Keep clear of seated customers,
    // people walking past, and the handler. No vehicle damage events.
    const a = hit.knock, list = this.traffic.peds;
    for (let i = 0; i < list.length; i++) {
      const h = list[i];
      if (h.placed && ((h.x-a.x)**2+(h.z-a.z)**2 < 2.7**2 || h.seat?.box === hit)) return;
    }
    if (this.owner.distance < 2) return;
    const m = 35*this.rig.breed.scale**2;
    if (!this.cm.knockdowns?.hit(hit, this.speed, m, vx,vz) || !a.fly) return;
    const f = a.fly;
    f.vx = vx*.075; f.vz = vz*.075; f.vy = .6; f.w = 4.3;
  }

  // Traffic yields in its normal lane model. A fast turn into the side of
  // a moving vehicle slides the walker around its footprint without an impact.
  clearTraffic(p,r) {
    const all = this.traffic.vehicles;
    for (let i = 0; i < all.length; i++) {
      const c = all[i];
      if (!c?.edge || (p === this.position && c === this.footing.over) || Math.abs(c.x-p.x)>13 || Math.abs(c.z-p.z)>13 || Math.abs(c._gy-p.y)>2.6) continue;
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      const dx = p.x-c.x, dz = p.z-c.z;
      const s = dx*fx+dz*fz, t = dx*fz-dz*fx;
      const side = c.halfWidth + r - Math.abs(t);
      const end = c.half + r - Math.abs(s);
      if (side <= 0 || end <= 0) continue;
      if (side < end) {
        p.x += fz*side*(t < 0 ? -1 : 1); p.z -= fx*side*(t < 0 ? -1 : 1);
      } else {
        p.x += fx*end*(s < 0 ? -1 : 1); p.z += fz*end*(s < 0 ? -1 : 1);
      }
    }
  }

  // Bound horizontal substeps as well as frame dt: even a tiny dog at
  // full tilt can't tunnel through a chain-link panel on a slow frame.
  move(dt, sprint) {
    const p = this.position, d = this.rig, r = d.play, scale = d.breed.scale;
    const keys = this.cm.keys, owner = this.owner;
    const foot = this.footing;
    const pressed = this.jumpPressed;
    this.jumpPressed = false;
    if (foot.begin(dt)) {
      this.park = dogParkAt(p.x,p.z);
      this.held = keys.up > .3;
      return;
    }
    const step = foot.hold ? 0 : +keys.forward - .58*keys.backward;
    const steer = this.nose.mark ? 0 : +keys.left - keys.right;
    let speed = this.swim ? 3.42+1.66*scale : sprint ? 7.2 + 4.65*scale : this.trot;
    // Take shorter strides while the person at the end of the lead
    // is descending a steep flight. A loose dog is free to run ahead.
    if (owner.led && this.onSteps && !this.airborne) {
      const pace = sprint ? 1.9 : 1.4;
      speed -= Math.max(0,speed-pace)*this.onSteps;
    }
    this.desired = speed * step;
    if (owner.state === 'approach' && !this.swim && !owner.human.swimming) speed = Math.min(speed,1.58);
    if (owner.state === 'clip' || this.shake > 0) speed = 0;
    const rate = (4.61 - scale*1.07) / (1+.077*Math.abs(this.speed));
    const tug = foot.riding || (foot.rampAhead && step>0 && !this.nose.search) ? 0 : this.nose.tug;
    this.turn = smooth(this.turn, steer * rate + tug, this.nose.mark ? 25 : 15, dt);
    this.heading += this.turn * dt * (this.airborne ? .65 : 1);
    const jump = pressed || keys.up > .3;
    if (jump && !this.nose.mark && !this.held && !this.airborne && !this.swim && this.shake <= 0 && owner.state !== 'clip') {
      this.held = true;
      this.vy = (5.05 + 1.64*scale) * (this.owner.led ? .92 : 1);
      this.vy = foot.leap(this.vy,17);
      if (!this.vy) { foot.begin(dt); return; }
      this.airborne = true;
    }
    this.held = jump;
    const drive = !speed ? 0 : this.nose.mark || this.nose.step ? this.nose.step : step*speed;
    if (this.nose.mark) this.desired = drive;
    this.speed = smooth(this.speed, drive, this.airborne ? 1.25 : (sprint ? 7.62 : 11.53), dt);
    if (this.speed>foot.limit) this.speed = foot.limit;
    if (Math.abs(this.speed) < .018) this.speed = 0;
    // A small weight shift toward whatever caught the dog's eye.
    // The paws and the chase view stay on the player's line.
    const interest = step > 0 && !this.nose.mark && !this.fetch.busy
      ? this.rig.play.look * .062 * (1 - Math.min(1, Math.abs(steer))) : 0;
    this.advance(dt,17,interest);
  }

  advance(dt, gravity, interest = 0) {
    const p = this.position, d = this.rig, r = d.play, scale = d.breed.scale;
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    const foot = this.footing;
    let vx = fx*this.speed+foot.coastX, vz = fz*this.speed+foot.coastZ;
    const radius = this.riding ? Math.max(this.radius,.62*scale) : this.radius;
    const n = Math.max(1, Math.ceil(Math.hypot(vx,vz)*dt/.18)), t = dt/n;
    let floor = p.y;
    for (let i = 0; i < n; i++) {
      const previousX = p.x, previousZ = p.z;
      p.x = clamp(p.x+vx*t,TOWN_BOUNDS.minX+4,TOWN_BOUNDS.maxX-4);
      p.z = clamp(p.z+vz*t,TOWN_BOUNDS.minZ+4,TOWN_BOUNDS.maxZ+760);
      const tx = p.x, tz = p.z;
      const carried = foot.support;
      if (!this.riding && !this.following) foot.step(this.airborne);
      if (!this.park) this.clearTraffic(p,radius);
      if (!this.riding) {
        this.people.contact(fx,fz);
        if (this.contacts.resolve(d,p,fx,fz)) this.people.blocked = true;
      }
      const hit = this.cm.dogContact(p,radius,.79*scale,false,foot.skip);
      // A running start from the grass can clear the whole table. A dog
      // pressed against the bench shouldn't bank that speed for a jump.
      if (hit?.picnic && !this.airborne && !this.riding) {
        const advance = ((p.x-previousX)*fx+(p.z-previousZ)*fz)/t;
        this.speed = clamp(advance, Math.min(0,this.speed), Math.max(0,this.speed));
      }
      // Passive flight after a bike impact. Keep glancing momentum along a
      // wall, with a small rebound instead of pushing the muzzle into it.
      if (this.riding && (p.x !== tx || p.z !== tz)) {
        const distance = Math.hypot(p.x-tx,p.z-tz);
        const nx = (p.x-tx)/distance, nz = (p.z-tz)/distance;
        const into = -(nx*vx+nz*vz);
        if (into > 0) {
          const bounce = Math.min(2.2,into*.22);
          vx = (vx+nx*into)*.82+nx*bounce;
          vz = (vz+nz*into)*.82+nz*bounce;
          this.speed = Math.hypot(vx,vz);
          this.heading = Math.atan2(vx,vz);
          if (this.vy > 0) this.vy *= .72;
        }
      }
      if (!this.riding && hit?.knock?.kind === 'chair' && this.speed > 7.3) this.tipChair(hit,vx,vz);
      floor = Math.max(this.ground(p.x,p.z),foot.floor);
      if (this.airborne && Math.abs(p.x-hollowLog.x)<.94 && Math.abs(p.z-hollowLog.z)<hollowLog.half && p.y-floor<.81) {
        const clearance = .26 + Math.sqrt(Math.max(0,.925**2-(p.x-hollowLog.x)**2));
        const head = floor + Math.max(0,clearance-.87*scale);
        if (this.vy>0 && p.y+this.vy*t>head) {
          p.y = head;
          this.vy = 0;
        }
      }
      if (!foot.support && p.y>floor+.34 && !this.airborne &&
          (carried || this.cm.picnicHeight?.(previousX,previousZ,p.y)>-Infinity)) {
        this.airborne = true;
        this.vy = 0;
      }
      const a = this.park?.agility;
      if (a) {
        // A sudden loss of support at a side rail or a high seesaw end
        // is a drop. Keep all four feet planted on the contact slopes.
        if (!this.airborne && p.y > floor+.25 &&
            (Math.abs(p.x-a.x)<1.5 && Math.abs(p.z-a.ramp)<a.length ||
             Math.abs(p.x-a.back)<1.4 && p.z>a.walk.z-a.walk.run-a.walk.flat && p.z<a.seesaw.z+a.seesaw.length+.32)) {
          this.airborne = true;
          this.vy = 0;
        }
        if (this.airborne && Math.abs(p.z-a.tunnel) < 1.85 && Math.abs(p.x-a.x) < .99) {
          const headroom = 1.74-.95*scale;
          if (p.y + this.vy*t > floor+headroom) {
            p.y = floor+headroom;
            this.vy = 0;
          }
        }
      }
      const level = waterLevel(p.x,p.z);
      const water = level != null && riverDepth(p.x,p.z) > .34*scale && floor < level-.32*scale;
      const surface = water ? level : floor;
      if (this.airborne) {
        p.y += this.vy * t - .5*gravity*t*t;
        this.vy -= gravity*t;
      }
      if (!this.airborne || p.y <= surface) {
        const landing = this.airborne && !water;
        if (landing) r.land = 1;
        this.airborne = false;
        this.vy = 0;
        p.y = surface;
        if (landing) {
          foot.land();
          if (foot.support) vx = vz = 0;
        }
        if (water) { this.wet = true; foot.reset(); }
        else if (this.wet && (level == null || floor >= level+.012 || riverDepth(p.x,p.z) < .015)) {
          this.shake = 1; this.wet = false; this.sound('splash',p,.37);
        }
        if (!this.swim && water) {
          // The root moves from the lake bed to the surface this frame.
          // Start with the legs already partway into the first stroke.
          r.swim = Math.max(.5, r.swim);
          this.sound('splash',p,.64);
        }
        this.swim = water;
        if (water) this.shake = 0;
      }
    }
    r.land *= Math.exp(-dt*12);
    r.air = this.airborne ? clamp((p.y-floor)*4,0,1) : 0;
    r.pitch = this.airborne ? -this.vy*.051 : 0;
    const lean = this.swim || this.airborne ? 0 : interest;
    r.lean = (-.059*this.turn - lean)*Math.min(1,Math.abs(this.speed)*.28);
    this.park = dogParkAt(p.x,p.z);
  }

  update(dt) {
    if (this.passenger.exiting) return;
    dt = Math.min(.085, dt);
    const p = this.position, d = this.rig, r = d.play;
    const x = p.x, z = p.z;
    this.age += dt;
    this.barkTime = Math.max(0,this.barkTime-dt);
    this.shake = Math.max(0,this.shake-dt);
    r.sniff = 0; r.interest = 0; r.look = r.up = 0; r.low = false;
    if (this.fetch.busy && !this.fetch.returning) {
      const ball = this.fetch.pos;
      const dx = ball.x - p.x, dz = ball.z - p.z;
      r.interest = .88;
      r.look = clamp(Math.atan2(dx*Math.cos(this.heading)-dz*Math.sin(this.heading),
        dx*Math.sin(this.heading)+dz*Math.cos(this.heading)), -.62,.62);
      r.up = clamp(Math.atan2(ball.y-p.y-.58, Math.hypot(dx,dz)), -.37, .52);
    }
    const follower = this.following;
    const stairs = this.cm.bikeRoutes?.steps;
    const flight = this.cm.walkIns?.stairAt;
    if (stairs || flight) {
      const lead = follower ? this.owner.human : this, {x,y,z} = lead.position;
      const tail = follower ? this.position : this.owner.position;
      const sx = Math.sin(lead.heading), sz = Math.cos(lead.heading);
      // Close up before the first step. Stay in line until the
      // trailing member of the pair clears the last one.
      // A landing can turn back on itself. Check both ends of the
      // leash at their own heights before spreading out again.
      const inside = flight && (flight(x,z,y) || flight(x+sx*1.2,z+sz*1.2,y) || flight(tail.x,tail.z,tail.y));
      const near = inside || (stairs && (stairs.at(x,z) || stairs.at(x+sx*1.2,z+sz*1.2) || stairs.at(x-sx*1.8,z-sz*1.8)));
      if (near || this.onSteps <= .001) this.indoorSteps = !!inside;
      this.onSteps = smooth(this.onSteps, near ? 1 : 0, 5, dt);
    }
    if (!follower && !this.footing.riding) this.nose.update(dt);
    if (this.nose.dip) r.sniff = Math.max(r.sniff,this.nose.dip/(1+Math.abs(this.speed)));
    const sprint = !follower && this.cm.wantsRun(this.stamina) && !this.swim;
    const fromPark = this.park, inAir = this.airborne;
    this.people.collect();
    if (!follower) {
      this.move(dt, sprint);
      this.trail.record(p);
    }
    if (!followOntoCar(this,dt)) {
      if (follower) this.family.update(dt);
      else this.owner.update(dt, fromPark, inAir);
    }
    this.overShoulder = smooth(this.overShoulder, this.owner.playing || this.owner.loose ? 0 : 1, 6, dt);
    this.answerGoose(follower ? this.family.prey : this.nose.prey);
    this.fetch.prepare(dt);
    // Lead a rising throw by a fraction of a second. Ease back to the
    // horizon on the descent, without following every bounce or carry.
    const f = this.fetch;
    let tilt = 0;
    if (f.airborne) {
      const dx = f.pos.x-p.x, dz = f.pos.z-p.z, ahead = dx*Math.sin(this.heading) + dz*Math.cos(this.heading);
      const high = f.pos.y+.11*f.v.y-p.y-.7*d.breed.scale;
      tilt = clamp(Math.atan2(high,Math.max(1,ahead-.32))-.28,0,.86)*clamp(ahead*1.8,0,1);
    }
    this.watchBall = smooth(this.watchBall, tilt, 11, dt);
    d.x = p.x; d.z = p.z; d.yaw = this.heading;
    d.turn = this.turn*.29;
    d.vx = (p.x-x-this.footing.dx)/Math.max(.001,dt);
    d.vz = (p.z-z-this.footing.dz)/Math.max(.001,dt);
    const speed = Math.hypot(d.vx,d.vz);
    // Only spend a burst on forward distance actually gained. A fence
    // or a taut lead can stop the dog while Shift is still held.
    this.stamina.available = !this.swim;
    const forward = d.vx*Math.sin(this.heading) + d.vz*Math.cos(this.heading);
    this.cm.spendStamina(this.stamina, dt, sprint && forward > this.trot);
    if ((this.owner.led || this.people.blocked) && Math.abs(this.speed) > speed) this.speed = Math.sign(this.speed)*speed;
    d.speed = smooth(d.speed,speed,19,dt);
    r.base = p.y;
    r.stalk = smooth(r.stalk,r.low && !this.airborne && !this.swim && speed<2.8 ? 1 : 0,11,dt);
    if (r.stalk < .001) r.stalk = 0;
    r.wag = this.fetch.busy || this.barkTime > 0 || this.people.walker ? 1 : .5;
    r.bark = Math.sin(Math.PI*this.barkTime/.33);
    r.shake = Math.sin(Math.PI*this.shake);
    r.swim = smooth(r.swim, this.swim ? 1 : 0, 16, dt);
    if (!this.swim && r.swim < .02) r.swim = 0;
    this.people.lookUp();
    stepDog(d,dt,0,0,0,1,this.ground,true,1,true);
    this.people.update(dt);
    const y = this.ground(p.x,p.z);
    this.mesh.visible = !this.swim && (this.airborne || !this.hasContacts);
    this.mesh.position.set(p.x,y+.016,p.z);
    this.mesh.rotation.y = this.heading;
    const size = d.breed.scale;
    this.shadow.scale.set(.85*size,1,size*1.48);
  }

  poseOnCar() {
    const p = this.position, d = this.rig;
    d.x = p.x; d.z = p.z; d.yaw = this.heading;
    d.play.base = p.y;
    this.mesh.position.set(p.x,p.y+.016,p.z);
    stepDog(d,0,0,0,0,1,this.ground,true,1,true);
    this.fetch.syncCarry();
  }

  // Right-hand targets are ready after poseCharacters. Submit together
  // with the crowd a little later in the frame (also in both mirrors).
  afterPose(dt) {
    // A route bus gets its body matrix later, during traffic.update.
    // Pose both passengers only after that frame has been written.
    if (this.companion.activity === 'bus') this.busStep = Math.min(dt,.085);
    else if (this.companion.mode) this.companion.update(Math.min(dt,.085));
    else if (this.riding || this.passenger.exiting) this.passenger.update(Math.min(dt,.085));
    else if (this.active) this.fetch.update(dt);
    // The unpersisted dog isn't in the scene's list of vehicle roots.
    if (this.mesh.visible) this.mesh.updateMatrixWorld();
    const eye = this.cm.getActiveEntity().position;
    this.fetch.strays?.update(dt,eye,this.cm);
    this.contacts.begin(this.active && !this.riding && !this.passenger.exiting ? this.rig : null);
    this.friends.update(dt,this.following ? this.position : eye,this.active ? this.rig : null,this.sound);
  }

  drawDogs(batch) {
    if (this.busStep != null && this.companion.activity === 'bus') this.companion.update(this.busStep);
    this.busStep = null;
    this.friends.drawDogs(batch);
    this.accessories.hide();
    if (!this.active) return;
    // The passenger stays visible from the driver's seat. Once thrown,
    // the first-person lens is inside the dog's head and goggles.
    // Keep the dog in view, but don't draw a lead up to an invisible
    // hand when the walker steps out of the frame to look or paint.
    const hand = this.riding || this.passenger.exiting || (this.following && this.cm.observing) ? null : this.owner.grip();
    const ride = this.companion;
    // Looking back over a shoulder on two wheels, the dog carrier
    // wraps around the eye just like the rider's jacket. Both return
    // on the first frame of chase. A dog in a car seat stays visible.
    if (this.cm.viewInside && ride.packed && ride.mode === this.cm.activeMode && !ride.inCrash) {
      if (ride.gear) ride.gear.base.visible = ride.gear.wear.visible = false;
      return;
    }
    if (this.cm.viewInside && this.controlling && (!this.riding || this.companion.inCrash)) {
      if (hand) batch.submitLead(this.rig,hand,this.camera.camera,this.owner.side);
      if (this.companion.gear) this.companion.gear.wear.visible = false;
      return;
    }
    this.accessories.place(this.rig,this.riding && !!(ride.packed || ride.air),this.riding && ride.biking);
    batch.submit(this.rig,hand);
  }

  view(out, look, yaw, pitch, zoom, pov) {
    if (!pov) yaw += this.nose.orbit;
    const p = this.position, size = this.rig.breed.scale, sx = Math.sin(yaw), sz = Math.cos(yaw);
    const h = this.swim ? .29 : (.73+.389*(this.rig.breed.leg-1))*size;
    const face = clamp((Math.cos(yaw-this.heading)-.6)*2.5,0,1);
    if (pov) {
      // Let the muzzle sniff without bobbing the player's view on Q.
      const height = this.swim ? .28 : h - (this.nose.mark ? .4*this.rig.play.sniff*size : 0);
      // The eye is behind the tip of the muzzle. Give the corners of
      // the near plane room even when a paw is against a parked car.
      const eye = Math.max(.035,this.radius-.17);
      out.set(p.x+eye*sx,p.y+height,p.z+eye*sz);
      look.set(out.x + 6*sx, out.y + 6*Math.tan(this.watchBall*face) - 6*Math.sin(pitch) - .31, out.z + 6*sz);
      this.nose.watchScent(out,look);
      return;
    }
    const line = this.overShoulder;
    const aboard = this.footing.over && this.footing.riding ? 1 : 0;
    // Float over the swinging gate while the owner catches up, keeping
    // the camera out of the mesh even when the second leaf shuts behind us.
    const site = this.friends.area;
    const pass = site ? clamp((8-Math.hypot(p.x-site.gateX,p.z-site.gateZ))*.28,0,1) : 0;
    const lift = pass*pass*(3-2*pass);
    // Give the throw some headroom and keep the landing visible over the dog.
    const chase = this.fetch.chasing ? face : 0;
    // Come beside the dog's shoulder as it points. The usual wide
    // leash shot would sweep through the handler when the dog turns.
    const focus = this.nose.watch;
    const dist = (2.1 + 1.85*aboard + 1.45*chase + .48*size + 1.92*line - (1.92*line+.15)*focus + Math.min(1.13,Math.abs(this.speed)*.102))*zoom;
    const along = Math.cos(pitch)*dist, side = this.shoulder*(line*(1.75-.76*this.onSteps)*(1-focus)+.92*focus) + lift*.47*(1-line);
    const x = p.x - sx*along + sz*side, z = p.z - sz*along - sx*side;
    const y = this.swim ? .66 : .646 + 1.44*aboard + .292*size + .66*chase + .49*focus;
    // Before the indoor camera pulls in, its arm may land over an
    // entirely different flight. Follow the paws until clear of it.
    const floor = this.indoorSteps ? p.y : this.ground(x,z);
    out.set(x, Math.max(floor+.29, p.y + y*zoom + dist*Math.sin(pitch) + 1.94*lift), z);
    // On a descent the ground behind the dog can be nearly two
    // metres higher. Look over the rail and the trailing handler.
    if (this.onSteps > .001) {
      const high = floor + 1.97;
      out.y += this.onSteps * Math.max(0,high-out.y);
    }
    const a = site?.agility;
    if (a && Math.abs(x-a.x) < 1 && Math.abs(p.x-a.x) < 1) {
      // Keep the line of sight under the arch even when the dog
      // jumps just inside the opening and the lens is still outside.
      const gap = Math.max(0,Math.min(Math.abs(z-a.tunnel),Math.abs(p.z-a.tunnel))-2);
      if (gap < 2) {
        const offset = (x-a.x)*.98;
        out.y = Math.min(out.y,this.ground(x,z)+.76+Math.sqrt(1-offset*offset)+gap*gap);
      }
    }
    // At tight zoom, aim closer to the paws. Looking two metres ahead
    // can put a small dog below the frame on a steep downward orbit.
    const ahead = (1.9 - 1.25*this.onSteps - 1.1*aboard - 1.46*lift - (this.nose.mark ? .7 : 0))*Math.min(1,zoom*zoom);
    const rise = this.fetch.airborne ? clamp((this.fetch.pos.y-p.y-.73)*.51,0,1.5) : 0;
    look.set(p.x+sx*ahead, p.y + h*.68 + rise*chase, p.z+sz*ahead);
    this.nose.watchScent(out,look);
  }
}
