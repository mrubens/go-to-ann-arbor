// The same date drives the calendar, collisions, tables and crowd. Keep
// the shed roofs in more-landmarks even when this whole group is asleep.
import * as THREE from 'three/webgpu';
import { TIER, XBOX } from './device-tier.js';
import { PersonCrowd, PersonRig } from './pedestrians.js';
import { LIFE, onStreetLife } from './street-life.js';
import { grade } from './park-model.js';
import { seatContacts } from './park-ground.js';
import { marketLayout, marketSession } from './market-site.js';
import { carryTote, marketLane, trip, walk } from './market-walk.js';
import { moveSupporter } from './game-day-contact.js';
import { poseOf } from './shop-interiors.js';
import { marketBags, marketStalls } from './market-stalls.js';

const ground = (_,x,z) => grade(x,z)+.01;
const small = TIER.name === 'phone' || XBOX;
const hash = n => { const t = Math.sin(n*34.41+53.68)*10291.73; return t-Math.floor(t); };

function person(i) {
  const female = hash(i) < .52;
  return new PersonRig({
    seed: hash(i+103)*901, female, scale: (female ? .9 : .96) + hash(i+75)*.105,
    girth: .88+.27*hash(i+2), hair: female && hash(i+5) < .55 ? 1 : .4*hash(i+7)
  });
}

function counter(stall, colliders) {
  const {x,z,angle,width} = stall, c = Math.cos(angle), s = Math.sin(angle);
  const hx = width*.5, hz = .46;
  const ex = Math.abs(c)*hx+Math.abs(s)*hz, ez = Math.abs(s)*hx+Math.abs(c)*hz;
  const top = grade(x,z)+1.05;
  const box = { minX:x-ex, maxX:x+ex, minZ:z-ez, maxZ:z+ez, minY:top-1.12, maxY:-1e6,
    thin:true, underCanopy:true, obb:{cx:x,cz:z,hx,hz,cs:c,sn:-s} };
  colliders.push(box);
  return open => { box.maxY = open ? top : -1e6; };
}

export function buildFarmersMarket(parent, colliders) {
  const { stalls, aisles } = marketLayout();
  const lanes = aisles.map(a=>[marketLane(a,-1),marketLane(a),marketLane(a,1)]);
  const root = new THREE.Group();
  parent.add(root);
  root.name = 'Kerrytown market day';
  root.visible = false;
  const counters = stalls.map(stall => counter(stall,colliders));
  const sellers = [], shoppers = [], walkers = [];
  const poseRoot = new THREE.Object3D(), step = {};
  let routes, frame = 0;
  let session, tables = [], clock = 0, display, crowd, bags, lastSeason;
  onStreetLife(life => {
    const next = marketSession(life);
    if (next?.season !== session?.season) {
      tables = stalls.filter(({id}) => {
        const open = next && (next.season === 'winter' ? id%3 === 0 : id%7 !== 4);
        counters[id](open);
        return open;
      });
      routes = aisles.filter(a=>a.end>=7).map(a=>trip(a,tables));
    }
    session = next;
    if (!session) root.visible = false;
  });

  function update(dt, observer, traffic) {
    frame++;
    if (!session || Math.hypot(observer.x-155,observer.z+476) > 185) {
      root.visible = false;
      return;
    }
    root.visible = true;
    if (!display) display = marketStalls(root);
    if (lastSeason !== session.season) {
      display(tables,aisles,session.season);
      lastSeason = session.season;
    }
    if (!crowd) {
      crowd = new PersonCrowd(128, { weather:LIFE, farDistance:25, castShadow:TIER.shadows && 'silhouette', contacts:true });
      root.add(...crowd.meshes);
      bags = marketBags(root);
    }
    clock += dt;
    crowd.begin();
    bags.count = 0;
    const body = traffic?.playerBody;
    function draw(pool, i, seed, x, z, yaw, look, pitch, lane) {
      const distance = Math.hypot(x-observer.x,z-observer.z);
      if (distance > (small ? 44 : 85)) return;
      const selling = pool===sellers;
      if (!pool[i]) {
        const spot = pool===walkers ? null : selling ? { pose:'counter', role:'staff', h:1 } : { pose:i%3 ? 'browse' : 'lean' };
        pool[i] = { id:seed, rig:person(seed), spot, phase:hash(seed+23) };
      }
      const p = pool[i], { rig } = p;
      const arrived = p.last!==frame-1;
      if (arrived) {
        rig.clearance = .08;
        p.detour=rig.ragdolling=false;
        p.rise=0;
        rig.reset(x,z,yaw,ground,p);
      }
      p.last=frame;
      rig.lookAround(dt,look,pitch);
      // Use the same swept contact and sidestep as the crowds on game
      // days. The market's surface sits on top of the brick apron.
      const avoiding=moveSupporter(p,x,z,yaw,dt,ground,body,traffic?.walkerHit,lane);
      if (!avoiding) {
        if (!p.spot) rig.update(dt,x,z,yaw,ground);
        else {
          poseRoot.position.set(x,ground(null,x,z),z);
          poseRoot.rotation.set(0,yaw,0);
          rig.perch(poseRoot,poseOf(p,clock));
          if (selling) rig.showSmile(.5);
        }
      }
      if (!selling && i%3!==1 && !rig.ragdolling && !p.rise && distance < 32 && bags.count < bags.instanceMatrix.count) {
        carryTote(p,poseRoot,ground(null,rig.x,rig.z),dt,arrived);
        bags.setMatrixAt(bags.count++,poseRoot.matrix);
      }
      crowd.add(rig,distance);
    }
    const {busy, saturday, season} = session;
    for (const {index,along,side,id,angle} of tables) {
      const { at } = aisles[index];
      const phase = clock*(.47+.25*hash(id+43)) + 18*hash(id);
      const [x,z] = at(along + .83*Math.sin(id*21.7),side*3.39);
      const browsing = hash(id+34) < (busy ? .58 : saturday ? .3 : .19);
      const [bx,bz] = at(along-1.25*Math.cos(id*8),side*1.54);
      // Keep the feet planted. Look over the display when a visitor
      // comes up to the front, or across to a browsing customer.
      const dx=observer.x-x,dz=observer.z-z;
      const front = dz*Math.cos(angle)-dx*Math.sin(angle);
      const visitor = front>0 && dx*dx+dz*dz<8.4 && Math.abs(observer.y-ground(null,x,z))<2.5;
      const talk = browsing && Math.sin(phase)>.08;
      const look = visitor ? Math.atan2(dx,dz)+angle : talk ? Math.atan2(bx-x,bz-z)+angle : .23*Math.sin(phase);
      const low = visitor && body?.mode==='dog';
      draw(sellers,id,id,x,z,-angle,look,low ? .27 : visitor || talk ? -.155 : .08,lanes[index][1+side]);
      if (browsing) {
        const toward=Math.atan2(x-bx,z-bz)+angle-Math.PI;
        draw(shoppers,id,id+200,bx,bz,Math.PI-angle,talk?toward:.16*Math.cos(phase),talk?-.16:.18,lanes[index][1]);
      }
    }
    let i = 0;
    for (const route of routes) {
      const gap = (busy ? 8 : saturday ? 13 : 19) * (season === 'winter' ? 2 : 1) * (small ? 1.45 : 1);
      const n = Math.max(1, Math.floor(route.lap/gap));
      for (let j=0; j<n; j++,i++) {
        const time = clock*(1.13+.16*hash(route.aisle.index)) + route.duration*(j + .15 + .45*hash(i))/n;
        walk(route,time,step);
        draw(walkers,i,i+400,step.x,step.z,step.yaw,step.look,step.watch*.33,lanes[route.aisle.index][1]);
      }
    }
    bags.visible = !!bags.count;
    if (bags.count) bags.instanceMatrix.needsUpdate = true;
    crowd.end();
  }
  // Match the four legs in market-stalls. Store the floor samples
  // with the stall so opening and closing the market leaves no decals.
  function contactPads(eye,stamp) {
    for (const stall of tables) {
      const {x,z,width,angle} = stall;
      const dist = (eye.x-x)**2 + (eye.z-z)**2;
      if (dist>625) continue;
      if (!stall.pad) {
        const dx = width*.42, c = Math.cos(angle), s = Math.sin(angle);
        const feet = [];
        for (const v of [-.31,.31]) for (const u of [-dx,dx])
          feet.push(ground(null,x+u*c-v*s,z+u*s+v*c));
        stall.pad = {kind:'stall',x,z,yaw:-angle,baseY:0,support:[dx,.31],feet};
      }
      seatContacts(stall.pad,Math.min(1,(625-dist)/300),stamp);
    }
  }
  return { update, contactPads, get contacts(){ return root.visible && crowd?.contacts; }, get tables() { return tables; }, get session() { return session; } };
}
