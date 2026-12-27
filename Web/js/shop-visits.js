import * as THREE from 'three/webgpu';
import { ORIGIN_X, ORIGIN_Z, FRONT, TILL, cases, flavors, SUPERMAN } from './dairy-layout.js';
import { DairyService } from './dairy-service.js';
import { coffeeService, pickup } from './coffee-service.js';
import { argusMarket } from './argus-market.js';
import { dairyDog } from './dairy-dog.js';
import { dairyCheckout } from './dairy-checkout.js';
import { shopAisle } from './shop-aisle.js';
import { riseAt, enterSeat, exitSeat } from './seat-departure.js';
import { LIFE } from './street-life.js';

const west = -Math.PI/2, rail = ORIGIN_X + FRONT;
const tubs = cases.flatMap(c => c.tubs);
const superman = flavors.findIndex(([, tile]) => tile === SUPERMAN);
const { smoothstep, clamp } = THREE.MathUtils;
const d = (a,b) => Math.hypot(b.x-a.x,b.z-a.z);
const root = new THREE.Object3D(), hand = new THREE.Vector3();
const till = { x:rail+.47, z:ORIGIN_Z+TILL, heading:west };
const besideTill = { ...till, z:till.z-.88, heading:west+.61 };
const pastTill = { ...till, z:till.z+.88, heading:west-.61 };
const queue = Array.from({length:5}, (_,i) => ({x:rail+1.76, z:639.9-1.08*i, heading:west}));

function entrances(s, street) {
  const dairy = s.sp.key === 'Dairy';
  // Join the sidewalk between the picnic tables, clear of the window
  // boxes. At Argus turn past the wheel stops. Keep the red-door
  // walk beside the picnic benches, clear of the greenhouse landing.
  const paths = dairy ? [
    [{x:-152.4,z:628.94}],
    [{x:-147.7,z:644.8}]
  ] : [
    [{x:-309.1,z:58.68},{x:-308.82,z:63.79},{x:-309.16,z:64.23},{x:-310.06,z:64.94},{x:-310.06,z:68.8}],
    [{x:-309.1,z:58.68},{x:-308.82,z:63.79},{x:-308.91,z:64.26}]
  ];
  return paths.map(([at,...path], i) => {
    const door = s.doors[i];
    const point = t => ({ x:door.x+t*door.nx, z:door.z+t*door.nz });
    const inner = point(-1.31), outer = point(dairy ? 1.51 : i ? .83 : 1.02);
    path.push(outer);
    const homeward = dairy && i === 1 ? {
      x:-217, z:530, cross:'W Madison St', at:-161
    } : null;
    const wait = dairy ? (i ? {x:-153.74,z:646.1} : {x:-154.17,z:635.42})
      : (i ? {x:-305.48,z:66.13} : {x:-311.84,z:72.1});
    wait.heading = Math.atan2(door.nx,door.nz);
    const stepAside = point(dairy ? 1.83 : 1.36);
    stepAside.x -= door.nz;
    stepAside.z += door.nx;
    stepAside.heading = Math.atan2(-door.nx,-door.nz);
    return { door, inner, outer, path, at, home:street.sidewalk(at), homeward, wait, stepAside };
  });
}

function change(g, stage, goal) {
  g.stage = stage;
  g.settled = g.age = 0;
  g.blocked = g.stopped = 0;
  g.goal = goal;
  g.aside = null;
  g.back = false;
  g.via = g.destination = null;
  g.replan = 0;
}

function vacate(g) {
  if (g.seat?.taken === g) g.seat.taken = null;
  g.sitting = g.seat = null;
}

function withCone(g, flavor, bites) {
  const c = g.service;
  c.order(g,flavor);
  c.waiting = false;
  c.carrying = true;
  c.t = 3;
  c.scale = g.rig.s;
  c.bites = bites;
  g.flavor = flavor;
}

function gap(dairy) {
  const { hour, rain, snow, tempF } = LIFE;
  const busy = dairy ? hour >= 12 && tempF >= 52 : hour < 11 || (hour >= 12 && hour < 14);
  return (busy ? 10 : 17) * (rain || snow ? 1.38 : 1) * (.78+.6*Math.random());
}

// One slot per local customer, including the one walking in from
// outside. Empty slots never leave a prop or invisible collision behind.
export function shopVisits(group, s, street, top, counter, access) {
  const { sp } = s;
  const dairy = sp.key === 'Dairy';
  const coffee = dairy ? null : coffeeService(group,counter);
  const y = sp.rooms[0].floor;
  const market = dairy ? null : argusMarket(group,y,change,exit);
  const checkout = dairy ? dairyCheckout(group,y) : market;
  const entries = entrances(s, street);
  const guests = s.folk.filter(p => p.spot.visit);
  const line = [];
  const aisle = shopAisle(sp.rooms, sp.fittings);
  const floor = (x,z) => {
    const h = top(x,z,y);
    return Number.isFinite(h) ? h : street.floorAt(x,z);
  };
  const ground = (_,x,z) => floor(x,z);
  const chairAccess = { personFloor:floor, clearAccess:(...args) => access.clearAccess(...args) };
  const player = { x:Infinity, z:Infinity, vx:0, vz:0 };
  let current, dog, next, open = false, serial = 0;
  for (const g of guests) {
    g.position = new THREE.Vector3();
    g.market = g.spot.visit === 'groceries' || g.spot.visit === 'produce';
    if (dairy) g.service = new DairyService(group,s);
    g.spot.moving = true;
    change(g,'away');
  }
  function start(g) {
    const { x,z,yaw,visit } = g.spot;
    if (d(player,g.spot) < .82) return;
    g.position.set(x,y,z);
    g.heading = yaw;
    g.speed = 0;
    g.pace = 1.06 + g.phase*.26;
    g.direction = g.phase > .56 ? -1 : 1;
    g.rig.placed = false;
    g.rig.leash = g.rig.hold = g.rig.tasting = 0;
    g.cup = null;
    g.entry = entries[0];
    g.toStay = false;
    g.companion = null;
    if (visit === 'regular') {
      withCone(g,10,0);
      g.entry = entries[1];
      change(g,'taste');
      g.service.bite();
    } else if (visit === 'window') {
      const seat = g.spot.seat;
      if (!seat.taken && sit(g,seat,true)) withCone(g,5,2);
    } else if (visit === 'till') {
      withCone(g,16,0);
      g.toStay = true;
      change(g,'pay',till);
    } else if (visit === 'coffee') {
      choose(g);
    } else if (g.market) {
      g.entry = entries[1];
      market.start(g,visit === 'groceries');
    } else if (visit === 'choose') {
      g.entry = entries[1];
      g.companion = dog = dairyDog(street,sp.hook,g);
      choose(g,superman);
    } else {
      g.entry = entries[1];
      join(g);
    }
  }
  function close() {
    if (!open) return;
    dog?.release(false);
    dog = null;
    for (const g of guests) {
      if (g.incoming) street.cancel(g.incoming,g.entry);
      g.incoming = g.cup = g.companion = null;
      if (g.stage !== 'away') g.service?.end();
      if (g.market) market.clear(g);
      vacate(g);
      change(g,'away');
      g.spot.here = false;
    }
    current = null;
    line.length = 0;
    if (dairy) checkout.clear();
    coffee?.clear();
    open = false;
  }
  function join(g) {
    change(g,'wait',queue[line.length]);
    line.push(g);
  }
  function choose(g, flavor) {
    current = g;
    if (!dairy) {
      const at = counter?.waiting ? {x:counter.center,z:72.9} : player;
      change(g,'browse',pickup(at));
      return;
    }
    const tub = flavor == null ? tubs[Math.floor(Math.random()*tubs.length)] : tubs.find(t => t.flavor === flavor);
    g.flavor = tub.flavor;
    change(g,'browse',{x:rail+.465, z:ORIGIN_Z+tub.z, heading:west});
  }
  function exit(g) {
    change(g,'exit',g.entry.inner);
  }

  // Approach a window chair from the aisle. A player can take it right
  // up until the first foot plants for the turn. Never reserve it while
  // walking across the room.
  const beside = seat => ({x:seat.x-.87,y,z:seat.z,heading:west});
  function findTable(g) {
    const free = sp.windowSeats.filter(q => !q.taken && !q.busy?.() &&
      d(beside(q),player) > .91 && !guests.some(p => p !== g && p.table === q && p.stage === 'table'));
    free.sort((a,b) => d(a,g.position)-d(b,g.position));
    if (!free.length) { exit(g); return; }
    g.table = free[0];
    change(g,'table',beside(g.table));
  }
  function sit(g, seat, seated) {
    const step = riseAt(g,{...seat,yaw:west},seat.y-y,beside(seat),chairAccess,floor,
      Math.atan2(Math.sin(west-seat.yaw),Math.cos(west-seat.yaw)));
    if (!step) return false;
    seat.taken = g;
    g.seat = seat;
    g.sitting = step;
    if (!seated) step.motion.t = step.pivot = 0;
    g.speed = 0;
    change(g,seated ? 'sit' : 'lower');
    return true;
  }
  function chair(g,dt) {
    const st = g.sitting;
    if (g.stage === 'rise') {
      if (exitSeat(st,g.seat,dt)) {
        g.heading = st.actor.heading;
        g.position.copy(st.actor.position);
        vacate(g);
        exit(g);
        return;
      }
    } else if (enterSeat(st,g.seat,dt)) {
      if (g.stage === 'lower') change(g,'sit');
      if (!g.service.carrying && aisle.clear(g.position,beside(g.seat),.81,true)) change(g,'rise');
    }
    g.heading = st.actor.heading;
    g.position.copy(st.actor.position);
  }

  function invite(dt) {
    next -= dt;
    if (next > 0) return;
    const vacant = g => g.stage === 'away' && !g.incoming && !g.service?.carrying;
    const preferred = guests[serial % guests.length];
    const g = market && vacant(preferred) ? preferred : guests.find(vacant);
    if (!g) return;
    next = 1.8;
    // Come in through the red door and take groceries out through the
    // greenhouse. If the red door or the connecting aisle is obstructed,
    // wait for a clear path between the bistro chairs and use that door.
    const red = entries[0];
    const throughGlass = market && (inDoor(red,red.outer,red.inner) ||
      d(player,red.inner)<.74 || g.market && inCafePassage());
    if (throughGlass && guests.some(q => q.stage !== 'away' || q.incoming)) return;
    for (let i=0; i<entries.length; ++i) {
      if (market && i) break;
      g.entry = dairy ? entries[(serial+i)%entries.length] : entries[+throughGlass];
      if (inDoor(g.entry,g.entry.outer,g.entry.inner) ||
          guests.some(q => q.entry === g.entry && (q.incoming || q.stage === 'outside'))) continue;
      g.incoming = street.invite(g.entry);
      if (g.incoming) break;
    }
    if (!g.incoming) return;
    g.waitUntil = null;
    serial++;
    g.direction = Math.random() < .5 ? 1 : -1;
    next = gap(dairy);
    g.toStay = dairy && serial % 3 !== 2;
  }
  function inCafePassage() {
    return Math.abs(player.x+308.48)<1.24 && Math.abs(player.z-72.52)<.56;
  }
  function passing(g) {
    // Both Argus doors share the narrow gap by the wheel stop. Give
    // someone already turning off Liberty time to round that corner.
    if (market && guests.some(q => q !== g && q.incoming?.route?.storefront && q.incoming.z < 64.7)) return true;
    return guests.some(q => q !== g && q.entry === g.entry &&
      (q.stage === 'out' || q.stage === 'leash' || q.stage === 'enter' || q.stage === 'outside' ||
       q.incoming?.route?.storefront || q.stage === 'exit' && q.goal === g.entry.inner &&
         d(q.position,g.entry.inner) < 1.04));
  }
  // Only one set of shoulders fits between the rails. Someone coming
  // the other way needs the landing as well as the door itself.
  function inDoor(e, from, to) {
    if (!Number.isFinite(player.x)) return false;
    const { nx,nz } = e.door;
    const dx = player.x-from.x, dz = player.z-from.z;
    const offset = dx*nz-dz*nx;
    const sense = to === e.inner ? -1 : 1;
    const ahead = sense*(dx*nx+dz*nz);
    const approaching = sense*(player.vx*nx+player.vz*nz) < -.1;
    return Math.abs(offset) < .74 && ahead > -.06 && ahead < d(from,to)+(approaching ? 1.6 : .73);
  }

  function doorstep(g,dt) {
    const e = g.entry, entering = g.stage === 'enter';
    const from = entering ? e.outer : e.inner, to = entering ? e.inner : e.outer;
    if (!g.back && inDoor(e,g.position,to)) g.back = true;
    if (g.back) {
      if (aisle.move(g,from,dt,true)) {
        if (entering) change(g,'outside',e.stepAside);
        else exit(g);
      }
      return false;
    }
    if (e.door.t < .85 && d(g.position,e.door) < 1.14) {
      g.speed = 0;
      return false;
    }
    return aisle.move(g,to,dt,true);
  }
  function welcome(g) {
    const busy = passing(g) || market && guests.some(q => q.stage === 'out');
    const arrived = street.approach(g.incoming,g.entry,g,busy);
    if (arrived == null) return;
    g.incoming = null;
    if (!arrived) return;
    g.pace = Math.min(1.32,1.08 + g.phase*.27);
    change(g,'enter',g.entry.inner);
  }
  function leave(g) {
    const purchase = g.service?.carrying ? g.service : g.bag;
    const walk = street.depart(g,g.entry,g.companion ? 1 : g.direction,g.companion?.dog,purchase,g.cup);
    if (!walk) return;
    if (g.companion) {
      g.companion.release(true);
      dog = g.companion = null;
    }
    g.cup = g.bag = null;
    g.spot.here = false;
    change(g,'away');
  }
  function makeRoom(g,dt) {
    // Anyone already being handed their order can finish that gesture.
    // Someone still choosing steps back and lets the player order first.
    const p = g.position;
    const atCase = g.stage === 'browse' || g.stage === 'order';
    const inWay = atCase && (d(player,g.goal) < (dairy ? 1.35 : .94) ||
      (counter?.waiting && (dairy ? Math.abs(player.z-g.goal.z)<1.4 : Math.abs(counter.center-g.goal.x)<.94)));
    const approaching = d(player,p) < 1.26 &&
      (p.x-player.x)*player.vx + (p.z-player.z)*player.vz > .08;
    if (g.stage === 'order' && (g.service?.t || coffee?.busy)) return false;
    if (g.market && (g.stage === 'pick' || g.stage === 'checkout') && g.settled > 0) return false;
    if (!inWay && !approaching && !g.aside) return false;
    // While a drink is being made, wait by the other pickup spot.
    // Standing one step back puts a backpack right in front of the bar.
    if (inWay && coffee && counter?.waiting && Math.abs(counter.center-g.goal.x)<.94) {
      choose(g);
      return false;
    }
    if (inWay && g.stage === 'order') {
      g.service?.end();
      change(g,'browse',g.goal);
    }
    // Someone staying in front of a case gets first choice. Keep the
    // line moving at the next case if they're still there after a while.
    if (inWay && !counter?.waiting && (g.blocked += dt) > 4) {
      if (dairy) {
        const free = tubs.filter(t => Math.abs(player.z-ORIGIN_Z-t.z) > 2);
        choose(g,free[Math.floor(g.phase*free.length)].flavor);
      } else choose(g);
      return false;
    }
    if (!inWay) g.blocked = 0;
    if (inWay || approaching) {
      if (!g.aside || d(player,g.aside) < .74) {
        g.aside = aisle.aside(p,player,g.goal || p);
      }
      g.pardon = .78;
    }
    if (g.aside && (g.pardon > 0 || inWay)) return true;
    g.aside = null;
    return inWay;
  }

  function walk(g,dt) {
    g.age += dt;
    g.pardon = Math.max(0,(g.pardon || 0)-dt);
    const c = g.service;
    if (g.sitting) { chair(g,dt); return; }
    const e = g.entry;
    if (g.market) market.makeRoom(g,player,dt);
    if (g.stage === 'wait') g.goal = queue[line.indexOf(g)];
    if (g.stage === 'pay' && !g.settled && d(player,g.goal)<.74 && g.age>3) {
      g.goal = [till,besideTill,pastTill].find(p => d(player,p)>.79) || g.goal;
    }
    if (g.stage === 'order' && (dairy ? c.carrying && c.t > 2.58 : g.cup && !coffee.busy)) {
      current = null;
      if (dairy) change(g,'pay',till);
      else exit(g);
    }
    if (g.stage === 'exit') {
      const blocked = inDoor(e,e.inner,e.outer) || d(player,e.inner)<.74;
      const other = entries.find(q => q !== e);
      if ((blocked && g.age > 5 || g.stopped > 2.3) && !g.companion &&
          !inDoor(other,other.inner,other.outer) && d(player,other.inner)>.74) {
        // If someone's hanging out on the steps or in the narrow
        // passage between the two rooms, use the other door.
        // The dog walker still needs to collect the leash on Ashley.
        g.entry = other;
        exit(g);
        return;
      }
      g.goal = passing(g) || blocked ? e.wait : e.inner;
    }
    if (g.stage === 'outside') {
      const blocked = inDoor(e,e.outer,e.inner) || passing(g);
      if (aisle.move(g,blocked ? e.stepAside : e.outer,dt,true) && !blocked) change(g,'enter',e.inner);
      return;
    }
    const crossing = g.stage === 'out' || g.stage === 'enter';
    if (!crossing && g.stage !== 'leash' && makeRoom(g,dt)) {
      if (g.aside) aisle.move(g,g.aside,dt);
      else g.speed = 0;
      g.settled = 0;
      return;
    }
    if (g.stage === 'taste') {
      if (g.age > 3.5) exit(g);
      return;
    }
    if (g.stage === 'table' && (g.table.taken || g.table.busy?.())) {
      findTable(g);
      return;
    }
    // A shopper who can't get into the next room can still go back
    // the way they came. Never drop a purchase to change direction.
    if (g.stage === 'pick' && g.stopped > 3 && !g.settled) {
      g.entry = entries[0];
      exit(g);
      return;
    }
    if (!(crossing ? doorstep(g,dt) : aisle.move(g,g.goal,dt,g.stage === 'leash'))) {
      g.settled = 0;
      return;
    }
    g.settled = (g.settled || 0) + dt;
    switch (g.stage) {
      case 'enter':
        if (g.market) {
          g.entry = entries[1];
          market.start(g);
        }
        else if (!current && !line.length) choose(g);
        else join(g);
        break;
      case 'pick':
      case 'checkout':
        market.arrived(g);
        break;
      case 'browse':
        if (g.settled > 1.3 + g.phase*1.35 && !counter?.waiting) {
          if (dairy) c.order(g,g.flavor);
          change(g,'order',g.goal);
        }
        break;
      case 'pay':
        if (g.settled > 1.79+.4*g.phase) {
          if (g.toStay) findTable(g);
          else exit(g);
        }
        break;
      case 'table':
        if (Math.cos(g.rig.yaw-west)>.98 && !sit(g,g.table,false)) exit(g);
        break;
      case 'exit':
        if (g.goal === g.entry.inner && g.entry.door.t >= .85 && !passing(g)) {
          change(g,'out',g.entry.outer);
        }
        break;
      case 'out':
        if (g.companion) change(g,'leash',g.companion.at);
        else g.go = true;
        break;
      case 'leash':
        if (g.settled > 1.4) g.go = true;
        break;
    }
  }

  function pose(g,dt,clock) {
    const { rig, position:p, service:c } = g;
    const order = g.stage === 'order' || g.stage === 'browse' && g.settled > .1;
    const choosing = order && dairy && !c.carrying;
    const hello = g.aside || g.pardon > 0;
    const turn = Math.atan2(player.x-p.x,player.z-p.z) - rig.yaw;
    const nod = order ? Math.sin(clock*4.6)*.046 : 0;
    const paying = g.stage === 'pay' && g.goal === till && g.settled > 0;
    const down = g.market ? market.gaze(g) : g.stage === 'leash' ? .56 : paying ? .42*(1-smoothstep(g.settled,.9,1.23))
      : choosing ? .48*(1-smoothstep(g.age,.08,.8)*(g.stage==='order')) : .04;
    const look = g.stage === 'pick' && g.settled ? -.33 : .17*Math.sin(clock*.95 + g.phase*7);
    rig.lookAround(dt,hello ? clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-.78,.78)
      : look, down+nod);
    rig.tasting = 0;
    if (c) {
      if (c.carrying && !g.sitting && g.stage === 'exit' && c.age > 3.8) c.bite();
      c.trackGuest(g,dt);
    }
    if (g.sitting) {
      const m = g.sitting.motion;
      root.position.copy(p);
      root.rotation.set(0,g.heading,0);
      root.updateMatrixWorld(true);
      rig.perch(root,m.pose);
    } else {
      p.y = floor(p.x,p.z);
      const loop = g.stage === 'leash' ? smoothstep(g.settled,0,.53) * (1-smoothstep(g.settled,.83,1.33)) : 0;
      rig.leash = g.stage === 'leash' && g.settled > .76 ? 1 : 0;
      rig.counterLean = g.market ? market.lean(g) : paying ? checkout.lean(g.settled) : (c?.lean || coffee?.lean || 0) + .47*loop;
      rig.update(dt,p.x,p.z,g.heading,ground,g);
      rig.counterLean = 0;
      if (loop || rig.leash) g.companion.reach(g);
      if (choosing && g.stage === 'browse') {
        const reach = smoothstep(g.settled,.13,.61)*(1-smoothstep(g.settled,1,1.32));
        hand.set(rail-.1,y+1.205,p.z-.16);
        rig.reachHand(1,hand,reach*.92);
      }
      if (paying) checkout.pay(g);
    }
    c?.poseGuest(null,g);
    if (g.market) market.pose(g);
    else coffee?.pose(g,clock);
  }

  function update(dt,clock,x,py,z,onFoot) {
    const bodies = aisle.bodies;
    bodies.length = 0;
    if (onFoot && Math.abs(py-y)<1.6) {
      const delta = Math.hypot(x-player.x,z-player.z);
      player.vx = delta < 1 ? clamp((x-player.x)/dt,-1,1) : 0;
      player.vz = delta < 1 ? clamp((z-player.z)/dt,-1,1) : 0;
      player.x = x; player.z = z;
      bodies.push(player);
    } else player.x = player.z = Infinity;
    if (!open) {
      for (const e of entries) {
        e.home ||= street.sidewalk(e.at);
        if (!e.home) return;
      }
      open = true;
      next = gap(dairy)*.42;
      for (const g of guests) if (!g.service?.carrying) start(g);
    }
    for (const g of guests) {
      g.spot.here = g.stage !== 'away';
      if (g.spot.here) bodies.push(g.position);
    }
    if (market) {
      bodies.push(...sp.aisleSeats);
      for (const p of sp.people) if (p.here && !p.moving && !p.seat) bodies.push(p);
    }
    invite(dt);
    if (dairy) checkout.clear();
    coffee?.begin();
    if (!current && line.length) choose(line.shift());
    for (const g of guests) {
      if (g.incoming) welcome(g);
      if (!g.spot.here) continue;
      walk(g,dt);
      pose(g,dt,clock);
    }
  }
  function serve(staff,dt,clock) {
    if (coffee) { coffee.serve(staff,current,dt,clock); return; }
    const c = current?.service;
    const engaged = c && (c.waiting || c.carrying && c.t < 2.35);
    const servingPlayer = counter.waiting || counter.carrying && counter.t < 2.35;
    const order = engaged && (c.t > 0 || !servingPlayer) ? c : counter;
    order.serve(staff,dt,clock);
  }
  function finish() {
    for (const g of guests) if (g.go) {
      leave(g);
      g.go = false;
    }
  }
  function opens(door) {
    return guests.some(g => g.spot.here && g.entry.door === door && d(g.position,door) < 1.91);
  }
  return { guests, close, update, serve, finish, opens, checkout,
    takeSteam: coffee?.takeSteam,
    get order() { return current?.service; }
  };
}
