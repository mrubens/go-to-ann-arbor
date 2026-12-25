// The same date drives the calendar, collisions, tables and crowd. Keep
// the shed roofs in more-landmarks even when this whole group is asleep.
import * as THREE from 'three/webgpu';
import { TIER, XBOX } from './device-tier.js';
import { PersonCrowd, PersonRig } from './pedestrians.js';
import { LIFE, onStreetLife } from './street-life.js';
import { grade } from './park-model.js';
import { marketLayout, marketSession } from './market-site.js';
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

// A continuous walking route in each aisle, with a rounded turnaround
// at either end. Other shoppers can linger right at the tables.
function walk(aisle, distance) {
  const r = .58, leg = aisle.end - 2.4, half = leg + Math.PI*r;
  const u = distance % (2*half), back = u >= half, t = u % half;
  const turn = Math.max(0,(t-leg)/r), step = Math.min(t,leg) + Math.sin(turn)*r;
  const [x,z] = aisle.at(1.2+(back ? leg-step : step),(back ? 1 : -1)*Math.cos(turn)*r);
  return { x, z, yaw: Math.PI/2 - aisle.angle - turn + (back ? Math.PI : 0) };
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
  const root = new THREE.Group();
  parent.add(root);
  root.name = 'Kerrytown market day';
  root.visible = false;
  const counters = stalls.map(stall => counter(stall,colliders));
  const sellers = [], shoppers = [], walkers = [];
  const poseRoot = new THREE.Object3D();
  let session, tables = [], clock = 0, display, crowd, bags, lastSeason;
  onStreetLife(life => {
    const next = marketSession(life);
    if (next?.season !== session?.season) {
      tables = stalls.filter(({id}) => {
        const open = next && (next.season === 'winter' ? id%3 === 0 : id%7 !== 4);
        counters[id](open);
        return open;
      });
    }
    session = next;
    if (!session) root.visible = false;
  });

  function update(dt, observer) {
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
      crowd = new PersonCrowd(128, { weather:LIFE, farDistance:25, castShadow:false });
      root.add(...crowd.meshes);
      bags = marketBags(root);
    }
    clock += dt;
    crowd.begin();
    bags.count = 0;
    function draw(pool, i, seed, x, z, yaw, selling) {
      const distance = Math.hypot(x-observer.x,z-observer.z);
      if (distance > (small ? 44 : 85)) return;
      if (!pool[i]) {
        const spot = selling ? { pose:'counter', role:'staff', h:1 } : { pose:i%3 ? 'browse' : 'lean' };
        pool[i] = { rig:person(seed), spot, phase:hash(seed+23) };
      }
      const p = pool[i], { rig } = p;
      if (pool === walkers) {
        rig.clearance = .08;
        rig.update(dt,x,z,yaw,ground);
      } else {
        poseRoot.position.set(x,ground(null,x,z),z);
        poseRoot.rotation.set(0,yaw,0);
        rig.perch(poseRoot,poseOf(p,clock));
        if (selling) rig.showSmile(.5);
      }
      if (!selling && i%3 !== 1 && distance < 32 && bags.count < bags.instanceMatrix.count) {
        rig.handAt(0,poseRoot.position);
        poseRoot.rotation.set(0,yaw,0);
        poseRoot.updateMatrix();
        bags.setMatrixAt(bags.count++,poseRoot.matrix);
      }
      crowd.add(rig,distance);
    }
    const {busy, saturday, season} = session;
    for (const {index,along,side,id,angle} of tables) {
      const { at } = aisles[index];
      const phase = clock*(.47+.25*hash(id+43)) + 18*hash(id);
      const [x,z] = at(along + .83*Math.sin(id*21.7),side*3.39);
      draw(sellers,id,id,x,z,-angle+.27*Math.sin(phase),true);
      if (hash(id+34) < (busy ? .58 : saturday ? .3 : .19)) {
        const [bx,bz] = at(along-1.25*Math.cos(id*8),side*1.54);
        draw(shoppers,id,id+200,bx,bz,Math.PI-angle+.21*Math.cos(phase));
      }
    }
    let i = 0;
    for (const aisle of aisles) {
      if (aisle.end < 7) continue;
      const gap = (busy ? 8 : saturday ? 13 : 19) * (season === 'winter' ? 2 : 1) * (small ? 1.45 : 1);
      const lap = 2*(aisle.end-2.4+.58*Math.PI), n = Math.max(1, Math.floor(lap/gap));
      for (let j=0; j<n; j++,i++) {
        const distance = clock*(.93+.13*hash(aisle.index)) + lap*(j + .15 + .45*hash(i))/n;
        const { x,z,yaw } = walk(aisle,distance);
        draw(walkers,i,i+400,x,z,yaw);
      }
    }
    bags.visible = !!bags.count;
    if (bags.count) bags.instanceMatrix.needsUpdate = true;
    crowd.end();
  }
  return { update, get tables() { return tables; }, get session() { return session; } };
}
