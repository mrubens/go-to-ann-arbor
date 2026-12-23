// Small, fictional gatherings behind houses. The choice travels with the
// Detroit date, even when the surrounding blocks stream out and back in.
import * as THREE from 'three/webgpu';
import { LIFE } from './street-life.js';
import { clearings } from './backyard-sites.js';
import { detroitInstant, detroitParts, isoDay } from './game-clock.js';
import { dayOfYear } from './seasons.js';
import { sunTimes } from './lighting.js';
import { grade } from './park-model.js';
import { PersonCrowd, PersonRig, PERSON_STYLE } from './pedestrians.js';
import { poseOf } from './shop-interiors.js';
import { fireRing } from './fire-ring.js';
import { TIER, XBOX } from './device-tier.js';

const small = TIER.name === 'phone' || XBOX || TIER.name === 'slow';
const reach = small ? 82 : 125;
const roll = n => {
  n = Math.imul(n ^ n>>>16, 0x45d9f3b);
  n = Math.imul(n ^ n>>>16, 0x45d9f3b);
  return ((n ^ n>>>16) >>> 0) / 4294967296;
};
const key = (x,z) => Math.imul(x*4,73856093) ^ Math.imul(z*4,19349663);

export function fireChance(life, hour, sunset, weather, wind) {
  const { month, weekday, tempF } = life;
  if (month<4 || month>11 || hour<sunset || hour>=23 || life.rain || life.snow ||
      wind>=6.7 || weather?.thunder || weather?.depth>0 || weather?.kind==='fog' ||
      (tempF!=null && (tempF<40 || tempF>79))) return 0;
  const weekend = weekday===5 || weekday===6;
  const season = month===9 || month===10 ? 1.12 : (month===4 || month===11 ? .55 : .86);
  return season * (weekend ? .36 : weekday===0 ? .17 : .10);
}

export function gather(life, chance, hour, sunset) {
  if (!chance) return [];
  const date = life.year*1000+life.dayOfYear;
  return clearings.filter(([x,z])=>{
    const seed = key(x,z)+date;
    return roll(seed)<chance && hour>=sunset+.44*roll(seed+113) && hour<23-.85*roll(seed+51);
  });
}

// The closest fire to `from` at a chosen moment, if its evening turns out
// mild and dry, and a place on the grass just outside the circle of seats.
export function fireNear(ms, from) {
  const p = detroitParts(ms), day = isoDay(p);
  const set = detroitParts(sunTimes(detroitInstant(day,'12:00')).set);
  const hour = p.hour+p.minute/60, sunset = set.hour+set.minute/60;
  const life = { year:p.year, month:p.month, weekday:new Date(day+'T12:00Z').getUTCDay(),
    dayOfYear:dayOfYear(day)+1 }; // LIFE counts from 1
  let site, best = Infinity;
  for (const [x,z] of gather(life,fireChance(life,hour,sunset,null,0),hour,sunset)) {
    const d = (x-from.x)**2+(z-from.z)**2;
    if (d<best) { best=d; site={x,z}; }
  }
  return site && { fire:site, x:site.x, z:site.z+4.2, heading:Math.PI };
}

function seatAt(x,z,seed,index,count) {
  const a = Math.PI*2*(index/count+roll(seed))+.21*(roll(seed+index+1)-.5);
  const d = 1.5+.28*roll(seed+index+11);
  x+=Math.sin(a)*d;
  z+=Math.cos(a)*d;
  const yaw = a+Math.PI+.31*(roll(seed+index+34)-.5);
  const id = seed+index*7919;
  return {x,z,y:grade(x,z),yaw,id,phase:roll(id+13),spot:{pose:'sit',h:.448}};
}

function guest(id) {
  const female = roll(id+7)<.52;
  const rig = new PersonRig({ seed:roll(id+2)*941, female, scale:(female ? .91 : .96)+.10*roll(id+5),
    girth:.91+.24*roll(id+4), hair:female && roll(id+12)>.5 ? 1 : .34*roll(id+3) });
  rig.setStyle(PERSON_STYLE.CASUAL);
  return rig;
}

function siteAt([x,z]) {
  const seed = key(x,z), y = grade(x,z), seats = [], walls = [];
  const n = 2+Math.floor(roll(seed+96)*3);
  const wood = roll(seed+85)>.63;
  for (let i=0; i<n; i++) seats.push(seatAt(x,z,seed,i,n));
  for (const p of [{x,y,z},...seats]) {
    const r = p.yaw==null ? .53 : .375;
    walls.push({minX:p.x-r,maxX:p.x+r,minZ:p.z-r,maxZ:p.z+r,minY:p.y-.12,
      maxY:p.y+(p.yaw==null ? .34 : 1.18),thin:true,underCanopy:true});
  }
  return { x,y,z,seats,walls,wood,phase:roll(seed+77)*43,
    light:{ x,z,g:y,y:.54,color:0xff9a47,dist:6.8,intensity:0 } };
}

// Share one light with the street lamps. Sites are at least 108 m apart,
// so one nearby point source covers every guest in earshot of a fire.
export function createBackyards(scene, add, remove, near) {
  const root = new THREE.Group(), anchor = new THREE.Object3D();
  root.name = 'Backyard fires';
  root.visible = false;
  scene.add(root);
  let crowd, model, clock=0, version=-1, chance=-1, oldHour=-1, oldSunset=-1;
  let oldX=Infinity, oldZ=Infinity, open=[];
  const nearby = new Map();
  function refresh(eye) {
    oldX=eye.x; oldZ=eye.z;
    const next = new Set();
    for (const point of open) {
      const [x,z] = point;
      if ((x-oldX)**2+(z-oldZ)**2>reach**2) continue;
      next.add(point);
      if (nearby.has(point)) continue;
      // Hand-placed trees and other props outside the survey.
      if (near(x,z,3).some(b=>b.maxY>b.minY && b.minX<x+2.6 && b.maxX>x-2.6 &&
          b.minZ<z+2.6 && b.maxZ>z-2.6)) continue;
      const site = siteAt(point);
      nearby.set(point,site);
      add(site.walls);
    }
    for (const [point,site] of nearby) {
      if (next.has(point)) continue;
      remove(site.walls);
      nearby.delete(point);
    }
    root.visible = !!nearby.size;
    if (!root.visible) return;
    if (!model) {
      // Within 125 m at most ten nonoverlapping 54 m radius discs fit,
      // by area including the border. Four seats at any one fire.
      crowd = new PersonCrowd(48,{weather:LIFE,farDistance:24,castShadow:false});
      model = fireRing(root,12,crowd.meshes);
      root.add(...crowd.meshes);
    }
    model.place(nearby.values());
  }

  function pose(p,dist,speaker,beat) {
    const rig = p.rig ||= guest(p.id);
    const body = poseOf(p,clock);
    // Turn to listen, nod, take a turn talking with one hand lifted.
    const phase = clock*(.78+p.phase*.29)+p.phase*24;
    // Set the soles down where the grass actually meets the toes.
    body.foot[1] += (p.footHeight ??= grade(p.x+Math.sin(p.yaw)*body.foot[2],p.z+Math.cos(p.yaw)*body.foot[2])-p.y);
    const talk = p===speaker ? beat : 0;
    const warm = Math.max(0,Math.cos(phase*.69)-.53)*2*(1-talk);
    const hand = body.hands[p.id & 1];
    hand[1] += talk*(.22+.08*Math.sin(phase*5));
    hand[2] += talk*.09;
    for (const arm of body.hands) {
      arm[1] += .14*warm;
      arm[2] += .19*warm;
    }
    body.shoulder[2] += warm*.23;
    if (p!==speaker) {
      const yaw = Math.atan2(speaker.x-p.x,speaker.z-p.z)-p.yaw;
      const turn = Math.atan2(Math.sin(yaw),Math.cos(yaw));
      body.head[0] += (turn*.73-body.head[0])*beat;
    }
    body.head[1] += .06*Math.sin(phase*4)*talk+.17*warm;
    anchor.position.set(p.x,p.y,p.z);
    anchor.rotation.set(0,p.yaw,0);
    rig.perch(anchor,body);
    rig.showSmile(.42+talk*.33);
    crowd.add(rig,dist);
  }

  function update(dt,eye,hour,sunset,weather,wind) {
    const next = fireChance(LIFE,hour,sunset,weather,wind.speed);
    if (next!==chance || (next && (version!==LIFE.version || oldHour!==hour || oldSunset!==sunset))) {
      chance=next; version=LIFE.version; oldHour=hour; oldSunset=sunset;
      open=gather(LIFE,chance,hour,sunset);
      oldX=Infinity;
    }
    if (!open.length && !nearby.size) return null;
    if ((eye.x-oldX)**2+(eye.z-oldZ)**2>100) refresh(eye);
    if (!root.visible) return null;
    clock+=dt;
    model.breeze(wind);
    crowd.begin();
    let closest=null;
    for (const site of nearby.values()) {
      const dist = Math.hypot(site.x-eye.x,site.z-eye.z,site.y-eye.y);
      if (dist<(small?63:100)) {
        const round = (clock+site.phase)/4.4;
        const speaker = site.seats[Math.floor(round)%site.seats.length];
        const beat = Math.min(1,3*Math.sin((round%1)*Math.PI)**2);
        for (const p of site.seats) pose(p,dist,speaker,beat);
      }
      if (dist<52) {
        const t = clock+site.phase, l = site.light;
        l.distance=dist;
        l.intensity=31+3.1*Math.sin(t*8.3)+2.7*Math.sin(t*13.82)+1.8*Math.sin(t*24.4);
        closest=l;
      }
    }
    crowd.end();
    model.light?.(closest);
    return closest;
  }
  return {update};
}
