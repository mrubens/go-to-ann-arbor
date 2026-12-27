// node Assets/Tools/check-shop-visits.mjs [full|light|slow|phone|xbox]
// Use the live sidewalk network, the two real rooms and their customers.
// A visit should be one walk, including the frame each rig changes hands.
import assert from 'node:assert/strict';
import './offline-scene.mjs';

location.search = '?tier=' + (process.argv[2] || 'light');
if (process.argv[2] === 'xbox') Object.defineProperty(navigator, 'userAgent', { value:'Xbox' });
globalThis.Path2D = class extends Path2D { roundRect() {} arc() {} };
const THREE = await import('three/webgpu');
const { buildMoreLandmarks, buildWalkIns } = await import('../../Web/js/more-landmarks.js');
const { createTrafficSystem } = await import('../../Web/js/traffic.js');
const { createSeats } = await import('../../Web/js/seats.js');
const { setSitSpots } = await import('../../Web/js/pedestrian-system.js');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { LIFE, setStreetLife } = await import('../../Web/js/street-life.js');
const { cases, flavors, SUPERMAN, ORIGIN_X, ORIGIN_Z, FRONT } = await import('../../Web/js/dairy-layout.js');
const { PersonRig } = await import('../../Web/js/pedestrians.js');
const { TIER, XBOX } = await import('../../Web/js/device-tier.js');
globalThis.__menorahWatch?.unref();

const walls = [], specs = [], seats = [], group = new THREE.Group();
const exteriors = new THREE.Group();
buildMoreLandmarks(exteriors, walls, seats, specs);
const places = createSeats({seats});
const freeChair = s => places.nearest(s.x,s.z,.07)?.seat;
setSitSpots(places);
setStreetLife('midday');
Object.assign(LIFE, { tempF:72, rain:false, snow:false });
const rooms = buildWalkIns(group, specs);
let seed = 157;
Math.random = () => (seed = (Math.imul(1664525,seed) + 1013904223) >>> 0) / 4294967296;
const tables = walls.filter(c => c.obb && c.picnic);
const traffic = createTrafficSystem(new THREE.Group(), [], tables.map(({minX,maxX,minZ,maxZ}) =>
  ({minX,maxX,minZ,maxZ,pedestrianOnly:true})), [], []);
const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), {
  walkIns:rooms, nearColliders:()=>walls, rampTop:()=>-Infinity, isPointOnSidewalk:()=>true
});
traffic.setPedBeacons([]);
rooms.setShopWalks(traffic.shopWalks, cm);
const camera = new THREE.PerspectiveCamera(65,16/9,.1,400);
const vec = () => new THREE.Vector3();
const at = vec(), hand = vec(), dt = .05;
const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const byTable = p => tables.some(t => p.x > t.minX-.12 && p.x < t.maxX+.12 &&
  p.z > t.minZ-.12 && p.z < t.maxZ+.12);
let clock = 65;
const street = rig => traffic.peds.find(p => p.placed && p.rig === rig);

function tick(target, step = dt) {
  camera.position.copy(at).y += 1.5;
  camera.lookAt(target?.x ?? at.x-2, at.y+1.2, target?.z ?? at.z);
  camera.updateMatrixWorld(true);
  const doc = globalThis.document;
  globalThis.document = undefined; // no traffic HUD in the offline scene
  try { traffic.update(step,clock+=step,at,null,'person',camera); }
  finally { globalThis.document = doc; }
  rooms.update(step,at.x,at.y,at.z,true);
}
function inside(key,x,z) {
  const sp = specs.find(s => s.key === key);
  at.set(x, sp.rooms[0].floor, z);
  tick();
  return rooms.roomAt(at.x,at.y,at.z).shop;
}
const dairy = inside('Dairy',-154.65,642.2);
const { guests } = dairy.visits;
const windowChair = guests.find(g => g.spot.visit === 'window').seat;
assert(windowChair && !freeChair(windowChair),'Shared an occupied window chair with the player');
const reserved = freeChair(dairy.sp.windowSeats[0]);
assert(reserved);
reserved.taken = at;
const buyer = guests.find(g => g.spot.visit === 'choose');
const owner = buyer.rig, lab = buyer.companion?.dog, hook = dairy.sp.hook;
const card = group.getObjectByName('Dairy card');
const terminal = new THREE.Vector3(-157.86,at.y+1.13,641.52);
const diner = guests.find(g => g.spot.visit === 'till').rig;
assert.equal(flavors[buyer.flavor][1], SUPERMAN);
if (!XBOX) assert(lab);
const orders = [], incoming = new Set(), flags = new Set();
let chair, closest = Infinity;
const last = new Map();
function follow(rig, point) {
  const p = last.get(rig);
  if (p && clock-p.t < dt*1.1) {
    assert(dist(p,point) < 2*dt, 'Customer skipped a step or advanced twice');
  }
  last.set(rig,{t:clock,x:point.x,z:point.z});
}
for (let i = 0; i < 85/dt; i++) {
  tick();
  const onFloor = guests.filter(g => g.spot.here && g.stage !== 'away');
  for (const g of onFloor) {
    assert(!street(g.rig), 'Same person indoors and on the street');
    follow(g.rig,g.position);
    assert(rooms.peopleContact(g.position), 'No collision at the moving shopper');
    for (const q of onFloor) if (q !== g) assert(dist(g.position,q.position) > .54);
    if (g.stage === 'enter' && incoming.has(g.rig)) flags.add('welcome');
    if (g.stage === 'order' && incoming.has(g.rig)) flags.add('repeat');
    if (g.stage === 'wait' && !orders.includes(g.rig)) orders.push(g.rig);
    if (g.stage === 'browse' && orders.includes(g.rig)) assert(orders.shift() === g.rig);
    if (g.rig === owner) {
      if (g.service.scoop) {
        assert(dairy.visits.order === g.service);
        flags.add('scooped');
      }
      if (g.stage === 'pay' && g.service.carrying && g.settled > .8 && g.settled < .91) {
        assert(card.visible && card.position.distanceTo(terminal) < .03, 'Missed the card reader');
        flags.add('paid');
      }
      if (g.stage === 'leash') closest = Math.min(closest,owner.handAt(0,hand).distanceTo(hook));
    }
    if (g.service.carrying && g.service.bites < 4) {
      const cone = g.service.item.cone;
      assert(cone.visible && cone.position.distanceTo(g.rig.handAt(1,hand)) < .003);
    }
    if (g.rig === diner && g.stage === 'sit') {
      chair = g.seat;
      assert(chair.taken === g);
      assert(chair !== reserved && !freeChair(chair));
      if (g.service.bites >= 3) flags.add('eating');
    }
    if (g.rig === diner && chair && g.stage === 'exit') {
      assert(!chair.taken);
      assert(freeChair(chair) === chair);
      flags.add('stood');
    }
  }
  for (const p of traffic.peds) {
    if (!p.placed) continue;
    if (p.intoShop) incoming.add(p.rig);
    if (p.intoShop || p.purchase || p.rig === owner) follow(p.rig,p);
    if (p.rig !== owner) continue;
    assert(!byTable(p) && (!p.dog || !byTable(p.dog)), 'Walked through a picnic table');
    if (p.purchase) {
      assert(p.purchase === buyer.service);
      if (p.purchase.bites >= 2) flags.add('walking');
    }
    if (lab && p.dog === lab && p.z < 617 && Math.abs(p.x+161)<3) flags.add('crossed');
  }
}
for (const name of ['scooped','paid','eating','stood','walking','welcome','repeat']) assert(flags.has(name),name);
if (lab) {
  assert(closest < .02,'Hand missed the loop');
  assert(flags.has('crossed'),'Did not cross Madison with the dog');
}
setStreetLife('midnight');
tick();
assert(reserved.taken === at);
reserved.taken = null;
assert(dairy.sp.windowSeats.every(seat => !seat.taken));
assert(!traffic.peds.some(p => p.intoShop));
assert(guests.every(g => !g.spot.here && g.stage === 'away'));
assert(!traffic.shopWalks.waitingDog);
assert(!card.visible);

// Meet someone coming out of Argus. They need to back up and give us
// the red door, then go outside with the same cup and the same face.
setStreetLife('midday');
const argus = inside('Liberty',-313.63,71.51);
// A collision-free opening still looks blocked if the fixed sill or
// window rail runs across it. Test the shell without the moving door.
{
  const { x, y, z, halfWidth } = argus.doors[1];
  exteriors.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(vec(), vec().set(1,0,0), 0, .8);
  for (const h of [.61, .665]) {
    const hits = offset => {
      ray.ray.origin.set(x-.4, y+h, z+offset);
      return ray.intersectObject(exteriors).length;
    };
    assert(hits(-halfWidth-.2) && hits(halfWidth+.2), 'Missing sill or rail beside the greenhouse door');
    assert.equal(hits(0), 0, 'Fixed frame crosses the Argus greenhouse doorway');
  }
}
const visitors = argus.visits.guests;
const customer = visitors.find(g => g.spot.visit === 'coffee');
const who = customer.rig, e = customer.entry;
const indoorCup = group.getObjectByName('Argus coffee');
const barista = argus.folk.find(p => p.spot.role === 'staff' && p.spot.roam).rig;
const drink = vec();
const picker = visitors.find(g => g.spot.visit === 'produce');
const shopper = picker.rig, fruit = picker.apple;
const clerk = argus.folk.find(p => p.spot.role === 'staff' && !p.spot.roam).rig;
const crate = new THREE.Vector3(-304.425,at.y+.736,78.605);
const scale = new THREE.Vector3(-306.825,at.y+1.04,74.517);
const sack = new THREE.Vector3(-307.07,at.y+1.268,75.144);
let bag;
let cup, steppedBack = false, crossing = false, onStreet = false, sip = false;
for (let i = 0; i < 73/dt; ++i) {
  if (customer.stage === 'out' && !crossing && dist(customer.position,e.inner) > .38) {
    at.x = e.outer.x;
    at.z = e.outer.z-.42;
    crossing = true;
  }
  if (crossing && at.x > -313.12) {
    if (at.z < 71.84) at.z += .084;
    else at.x -= .084;
    rooms.peopleContact(at,true);
  }
  // Watch the bag as far as Liberty, then turn back to the entrance.
  tick(!flags.has('groceries') ? street(shopper) || street(who) : null);
  const steam = argus.visits.takeSteam();
  if (steam) {
    assert(indoorCup.visible && customer.stage === 'order' && !customer.cup);
    assert(Math.abs(steam.z-74.02)<.001 && Math.abs(steam.y-argus.sp.rooms[0].floor-1.19)<.001);
    assert(barista.handAt(1,hand).distanceTo(steam)<.22);
    assert.equal(argus.visits.takeSteam(),null,'Repeated the steam cue');
    flags.add('steam');
  }
  if (indoorCup.visible && customer.stage === 'order' && !customer.cup) {
    drink.setFromMatrixPosition(indoorCup.matrixWorld);
    if (drink.distanceTo(barista.handAt(1,hand))<.02) flags.add('brewed');
    if (drink.distanceTo(customer.rig.handAt(0,hand))<.04) flags.add('passed');
  }
  if (customer.rig === who && customer.spot.here) {
    if (customer.cup) cup = customer.cup;
    if (customer.back) steppedBack = true;
    follow(who,customer.position);
    assert(dist(at,customer.position) > .53);
  }
  const p = street(who);
  if (p && p.cup === cup && cup) {
    if (!flags.has('takeaway')) {
      assert(indoorCup.visible,'The cup vanished for one frame at the door');
      flags.add('takeaway');
    } else assert(!indoorCup.visible || customer.spot.here, 'A second cup stayed at the door');
    if (p.route.edge?.street === 'W Liberty St') onStreet = true;
    if (p.cup.sip > .85) sip = true;
  }
  // Follow the produce shopper past the cashier and through the other
  // door. Test the grips on the actual moving bodies, not just timers.
  if (picker.rig === shopper && picker.spot.here) {
    const {stage,settled:t} = picker;
    follow(shopper,picker.position);
    assert(rooms.peopleContact(picker.position));
    if (stage === 'pick' && Math.abs(t-.9)<.01) {
      assert(fruit.visible && shopper.handAt(1,hand).distanceTo(crate)<.03);
      flags.add('picked');
    }
    if ((stage === 'pick' && t>1) || (stage === 'checkout' && t<.73)) {
      assert(fruit.visible && shopper.handAt(1,hand).distanceTo(fruit.position)<.005);
    }
    if (stage === 'checkout') {
      if (Math.abs(t-.75)<.01) {
        assert(shopper.handAt(1,hand).distanceTo(scale)<.03);
        flags.add('weighed');
      }
      if (t>1.09 && t<1.45) {
        assert(fruit.visible && clerk.handAt(0,hand).distanceTo(fruit.position)<.05);
        flags.add('packed');
      }
      if (Math.abs(t-1.75)<.01) {
        assert(fruit.visible && fruit.position.distanceTo(sack)<.03);
        assert(!argus.visits.checkout.takeRustle());
      }
      if (Math.abs(t-1.8)<.01) {
        assert(!fruit.visible && argus.visits.checkout.takeRustle().distanceTo(sack)<.03);
        assert(!argus.visits.checkout.takeRustle(),'Repeated the bag rustle');
        flags.add('paper');
      }
      if (t>2.7) {
        bag = picker.bag;
        assert(!fruit.visible && bag.bag.visible && shopper.handAt(0,hand).distanceTo(bag.bag.position)<.03);
      }
    }
    if (stage === 'out' && picker.entry.door === argus.doors[1]) flags.add('greenhouse');
  }
  const outside = street(shopper);
  if (outside?.purchase && bag && !flags.has('groceries')) {
    follow(shopper,outside);
    assert.equal(outside.purchase,bag);
    if (outside.route.edge?.street === 'W Liberty St' && bag.bag.visible) {
      assert(shopper.handAt(0,hand).distanceTo(bag.bag.position)<.005);
      flags.add('groceries');
    }
  }
  if (visitors.some(g => g.market && g.stage === 'enter' && g.entry.door === argus.doors[0])) {
    flags.add('errand');
  }
  if (onStreet && sip && flags.has('groceries') && flags.has('errand')) break;
}
assert(crossing && steppedBack && at.x < -313, 'Blocked each other at the door');
assert(onStreet, 'Customer never reached the sidewalk with the cup');
assert(sip, 'Customer never drank their coffee');
for (const flag of ['steam','brewed','passed','takeaway','picked','weighed','packed','paper','greenhouse','groceries','errand']) assert(flags.has(flag),flag);
setStreetLife('midnight');
tick();
assert(visitors.every(g => !g.spot.here && !g.incoming && !g.apple?.visible && !g.bag));
assert(!indoorCup.visible);

// Reopen with the player lingering at the first crate, then at the
// middle of the register and finally in the greenhouse passage.
setStreetLife('midday');
at.set(crate.x+.205,at.y,crate.z-.615);
let guest, regular;
for (let i = 0; i < 120/dt; ++i) {
  tick();
  if (!guest) {
    guest = visitors.find(g => g.market && g.stage === 'enter');
    if (!guest) continue;
    regular = guest.rig;
  }
  if (guest.rig !== regular) break;
  if (guest.stage === 'pick' && guest.settled>1.8 && !flags.has('second crate')) {
    assert(guest.position.z<76 && guest.apple.visible);
    flags.add('second crate');
    at.set(-306.14,at.y,75.35);
  }
  if (guest.stage === 'checkout' && Math.abs(guest.settled-2.7)<.01) {
    assert(guest.position.z<74.3 && guest.bag.bag.position.distanceTo(regular.handAt(0,hand))<.03);
    flags.add('beside till');
    at.set(-306.01,at.y,71.33);
  }
  if (guest.stage === 'out' && guest.entry.door === argus.doors[0]) flags.add('red door');
}
for (const flag of ['second crate','beside till','red door']) assert(flags.has(flag),flag);
assert(street(regular)?.purchase?.bag, 'The shopper should get out, still carrying the groceries');

// Order at the opposite end just as the server starts another scoop.
// Both handoffs plus the walk down the case can take over nine seconds.
const first = cases[0].rows[0].at(-1), lastTub = cases[2].rows[0][0];
inside('Dairy', -154.65, 642.2);
buyer.flavor = lastTub.flavor;
buyer.goal.z = ORIGIN_Z + lastTub.z;
at.set(ORIGIN_X + FRONT + .48, at.y, ORIGIN_Z + first.z);
const frame = 1/60;
for (let i = 0; i < 20/frame && !buyer.service.t; i++) tick(buyer.position, frame);
assert(buyer.service.waiting && buyer.service.t > 0);
const person = { position:at, rig:new PersonRig({seed:7.13}), speed:0, heading:-Math.PI/2 };
Object.assign(cm, { activeMode:'person', entities:{person} });
const counter = rooms.counter;
assert.equal(counter.action(person,{},cm), 'Order ' + flavors[first.flavor][0]);
let firstServed = false;
for (let i=0; i<12/frame && counter.waiting; i++) {
  counter.update(cm,frame);
  person.rig.update(frame,at.x,at.z,person.heading,()=>at.y,person);
  counter.poseGuest(cm,person);
  tick(buyer.position, frame);
  if (buyer.service.carrying) firstServed = true;
  if (counter.t) assert(firstServed, 'Interrupted a scoop in progress');
}
assert(counter.carrying, 'Player lost their cone during the second handoff');
console.log('Shop visits', XBOX ? 'xbox' : TIER.name, [...flags], 'Argus order, passing at door, coffee on Liberty.');
