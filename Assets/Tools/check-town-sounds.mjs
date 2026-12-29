// Exercise scheduling independent of the device, codec and frame rate.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { TownSounds } = await import('../../Web/js/audio-town.js');
const { PACKS, LOOPS } = await import('../../Web/js/audio-samples.js');
const { gameCrowds } = await import('../../Web/js/home-games.js');
const { marketSession, marketLayout } = await import('../../Web/js/market-site.js');
const { tailgateLayout, tailgateSession } = await import('../../Web/js/tailgate-site.js');

let clock = 0;
const calls = [], requests = new Set(), voices = {}, listener = { x: 0, y: 2, z: 0 };
const param = value => ({value, setTargetAtTime(v) { this.value = v; }});
const sound = { playing: true, context: {}, voices,
  localBed(name, volume, now, at, ref, filters) {
    assert(LOOPS[name] || name === 'study', name);
    if (!volume) { delete voices[name]; return; }
    if (name === 'roomTone') assert.equal(at, null);
    else assert(Number.isFinite(at.y) && ref > 0);
    assert(volume > 0 && volume <= 1);
    const v = (voices[name] ??= { sources: [{playbackRate:param(1)}], filters: [[{frequency:param(filters[0][1])}]] });
    Object.assign(v, { volume, at });
    return v;
  }
};
const samples = {
  get(name) { assert(PACKS[name] || LOOPS[name], name); requests.add(name); return {}; },
  take(name, kind) { assert(PACKS[name]?.[1][kind], kind); return kind; }
};
const audio = { listener, events: [], haveListener: true, resources: { samples },
  emit(kind, at, options) {
    assert.equal(kind, 'local');
    assert(options.intensity > 0 && options.intensity <= 1);
    assert(Number.isFinite(options.rate) && Number.isFinite(at.y));
    calls.push({ name:at.id, at, ...options });
    return true;
  } };
const life = { year:2026, month:9, day:12, hour:13, weekday:6 };
const state = {};
const city = { outdoors:{sound,state}, groundHeight:() => 0, life,
  market:{tables:marketLayout().stalls}, tailgates:{camps:tailgateLayout()}, gameDays:{}, railways:{trains:[]} };
const town = new TownSounds(audio, city);
function tick(sec = .1) {
  city.gameDays.matches = gameCrowds(life);
  city.market.session = marketSession(life);
  city.tailgates.session = tailgateSession(life);
  town.update(.1, clock += sec);
  return calls.splice(0);
}
function go(x,z,y=2) { Object.assign(listener,{x,y,z}); }
go(-640, 1420); // Allmendinger
assert.deepEqual(tick(), []);
assert(voices.stands && !voices.picnic);
assert.equal(tick(23)[0].name, 'cheer');
assert.deepEqual(tick(10), []);
life.hour = 11;
const party = city.tailgates.camps.find(c => c.boards);
go(party.x,party.z);
tick();
assert(!voices.stands && voices.picnic && requests.has('cornhole'));
town.onBag(listener);
assert.equal(tick()[0].name, 'cornhole');
sound.playing = false;
town.onBag(listener);
sound.playing = true;
assert.deepEqual(tick(), []);
life.day++;
tick();
assert(!voices.stands && !voices.picnic);
assert(!town.due.has('cheer'));

const stall = city.market.tables[0];
go(stall.x, stall.z);
Object.assign(life, {month:7, day:11, hour:10});
tick();
const peak = voices.market.volume;
assert.equal(tick(6)[0].name,'stall');
life.hour = 14;
tick();
assert(voices.market.volume < peak);
life.hour = 15;
assert.deepEqual(tick(20), []);
assert(!voices.market && !town.due.has('stall'));

go(0,0);
const wagon = z => ({L:20, mesh:{position:{x:8,y:1,z}, visible:true, rotation:{y:0}}});
const train = { v:22, cars:[wagon(-8),wagon(13)] };
city.railways.trains.push(train);
assert.equal(tick()[0].name, 'bogie');
assert.equal(voices.rail.at.z,0);
const fast = voices.rail.sources[0].playbackRate.value;
assert.deepEqual(tick(.5), []);
for (const c of train.cars) c.mesh.position.z -= 8;
train.v = 5;
assert.equal(tick()[0].name, 'bogie');
assert(voices.rail.sources[0].playbackRate.value < fast);
train.hidden = true;
tick();
assert(!voices.rail);
train.hidden = false;
train.v = 0;
assert.deepEqual(tick(), []);
assert(!voices.rail);
town.reset();
assert.equal(town.active.size + town.due.size, 0);

// Follow real paw phase boundaries, not wall time. A pair of nails
// clicks on a hard path, but stays silent when airborne or in sand.
const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
await loadTerrain();
go(-642,1441,groundHeight(-642,1441)+2);
const foot = { x: listener.x, y: listener.y-2, z: listener.z };
const rig = { snap:{...foot,y:foot.y+.52}, breed:{scale:1}, speed:0, phase:.31,
              paws:Array.from({length:4}, () => ({p:foot})) };
city.cm = {};
const dog = city.dog = { active:true, passenger:{}, rig, owner:{clip:0}, trot:3.7 };
audio.parkSurface = () => 'pavement';
assert(!tick().some(e => e.name === 'leash'));
assert(requests.has('collar') && requests.has('paws'));
rig.speed = 1;
assert(tick().some(e => e.name === 'collar'));
dog.owner.clip = .98;
rig.phase = .54;
const plants = tick();
assert(plants.some(e => e.name === 'paws'));
assert.equal(plants.filter(e => e.name === 'leash' && e.priority).length, 1);
assert(!tick().some(e => e.name === 'leash'));
audio.parkSurface = () => 'grass';
rig.phase = .03;
assert(!tick().some(e => e.name === 'paws'));
dog.airborne = true;
rig.phase = .53;
assert(!tick().some(e => e.name === 'paws'));
dog.airborne = false;
rig.speed = 7;
for (let i=0; i<18; i++) tick();
assert(voices.pant);
rig.speed = 0;
assert(!tick().some(e => e.name === 'paws'));
assert(voices.pant);
for (let i=0; i<70; i++) tick();
assert(!voices.pant);
dog.riding = true;
tick();
assert(!town.pet);
dog.active = false;
town.reset();

const { listeningSpace } = await import('../../Web/js/audio-acoustics.js');
assert.equal(listeningSpace({parking:{ceiling:()=>4}}, {x:0, y:2, z:0}), 'garage');
assert.equal(listeningSpace({parking:{ceiling:()=>Infinity}}, listener), null);
const track = {railways:{trackTop:(x,z,feet)=>feet>=5?6:-Infinity}};
assert.equal(listeningSpace(track, {x:0,y:2,z:0}), 'bridge');
assert.equal(listeningSpace(track, {x:0,y:7,z:0}), null);
const counter = {x:-158, y:2, z:637};
go(counter.x,counter.z);
const shop = {cx:-157, cz:640, sp:{ rooms:[{floor:0}], open: () => life.hour > 5 }};
city.cm.walkIns = {dairy:shop, roomAt:()=>shop};
assert.equal(listeningSpace(city.cm, listener), 'shop');
audio.acoustics = {space:'shop'};
audio.context = {currentTime:clock};
life.hour = 13;
tick();
assert(voices.cooler && requests.has('scoop'));
town.onOpen('Dairy', counter);
town.onOpen('Dairy', counter);
assert.deepEqual(tick(5).map(e=>e.name), ['shopbell','scoop']);
city.cm.walkIns.counter = {waiting:true, scoop:counter};
assert.deepEqual(tick(.1).map(e=>e.name),['scoop']);
assert.deepEqual(tick(.3),[],'Repeated the scoop');
assert.deepEqual(tick(15),[],'Random work noises over the order');
const neighbor = { x:-158, y:2, z:634 };
shop.visits = {order:{scoop:neighbor}};
const [scoop] = tick(.1);
assert.equal(scoop.name,'scoop');
assert.equal(scoop.at.z,neighbor.z,'Heard the player order instead of the person being served');
city.cm.walkIns.counter.waiting = false;
assert.deepEqual(tick(20),[],'Scoop between customers');
life.hour = 3;
assert.deepEqual(tick(18), []);
assert(voices.cooler);
audio.acoustics.space = null;
tick();
assert(!voices.cooler);
go(-307,75);
audio.acoustics.space = 'shop';
audio.context.currentTime = clock;
let bag = {x:-307, y:1.25, z:75};
let steam;
city.cm.walkIns.argus = {cx:-309,cz:74,visits:{
  checkout:{takeRustle:()=>bag},
  takeSteam() { const pos = steam; steam = null; return pos; }
}};
town.onOpen('Liberty',bag);
town.onOpen('Liberty',bag);
assert.deepEqual(tick().map(e=>e.clip),['shopdoor','paper']);
bag = null;
assert.deepEqual(tick(1),[]);
assert(requests.has('espresso'), 'Load the machine sample before an order starts');
steam = {x:-312.5, y:1.19, z:74.02};
const [brew] = tick();
assert.equal(brew.clip,'espresso');
assert.equal(brew.at.x,-312.5);
assert.equal(brew.rate,1);
assert.deepEqual(tick(.04),[], 'Played the same extraction twice');
assert.deepEqual(tick(18),[], 'Played a random hiss in a quiet shop');
audio.acoustics.space = null;
steam = {x:-311.95, y:1.19, z:74.02};
assert.deepEqual(tick(),[], 'Machine audible outside');

go(882, 763);
const hall = { near: true, openNow: true, sp: { key: 'Ross', studyHall: { x: 882, y: 1.3, z: 763 } } };
city.cm.walkIns = { studyHalls: [hall], roomAt: () => ({ shop: hall }) };
audio.acoustics.space = 'shop';
tick();
assert(!voices.gallery, 'The arcade crowd is audible in a reading room');
assert(voices.study, 'Students silent during study hours');
const hush = voices.study.volume;
assert(hush > 0 && hush < .01, 'Reading room as loud as the arcade');
assert(voices.study.filters[0][0].frequency.value < 1900);
tick(13);
assert(voices.study.volume > hush && voices.study.volume < .03);
tick(5);
assert.equal(voices.study.volume, hush);
hall.openNow = false;
tick();
assert(!voices.study, 'Voices after the students left');
assert(voices.roomTone, 'Room went dead after hours');
hall.openNow = true;
for (const key of ['UMMA', 'Museum', 'Rackham', 'Law', 'Hatcher', 'Hill']) {
  hall.sp.key = key;
  tick(14);
  assert(voices.roomTone.volume > 0 && voices.roomTone.volume < .03);
  assert(!voices.study && !voices.gallery, key + ' has a conversation loop');
}
hall.sp.instrument = { name: 'piano', seat: { x: 882, y: 1.3, z: 778 } };
tick();
assert(!requests.has('piano'), 'Downloaded the piano in the audience');
hall.sp.instrument.seat.z = 766;
city.cm.walkIns.roomAt = () => ({ shop: {} });
tick();
assert(!voices.roomTone, 'Room tone leaked into a neighboring shop');
assert(!requests.has('piano'));
city.cm.walkIns.roomAt = () => ({ shop: hall });
tick();
assert(voices.roomTone);
assert(requests.has('piano'), 'Piano unavailable on stage');
audio.acoustics.space = null;
tick();
assert(!voices.study && !voices.roomTone, 'Study hall audible outside');

// From the plaza, only the closest open hall can be heard. Do not
// request the bank for a ride past, or queue missed strikes on decode.
const getSample = samples.get;
const player = { x:882, y:1, z:769 };
const entry = { x:882, y:1, z:765, nx:0, nz:1, t:0 };
hall.doors = [{ ...entry, x:876 }, entry];
city.cm.activeMode = 'car';
city.cm.getActiveEntity = () => ({ position:player });
requests.delete('piano');
go(882,771);
tick();
assert(!requests.has('piano'));
city.cm.activeMode = 'person';
tick();
assert(requests.has('piano'));
assert.deepEqual(tick(6), []);
const keys = [0,1,2,3,4];
samples.get = name => name === 'piano' ? { piano:keys } : getSample(name);
assert.deepEqual(tick(), []);
const [first] = tick(1.2);
assert.equal(first.name, 'tuning');
assert.equal(first.at.x, entry.x);
assert.equal(first.at.z, entry.z);
assert([2,3].includes(first.clip));
assert(first.intensity < .17);
assert.equal(tick(1.6)[0].clip, first.clip);
assert.deepEqual(tick(8), []);
player.z = 762; // Chase camera is still on the steps.
assert.deepEqual(tick(20), []);
assert(!town.due.has('tuning'));
player.z = 769;
hall.openNow = false;
assert.deepEqual(tick(6), []);
assert.deepEqual(tick(6), []);
hall.openNow = true;
city.cm.activeMode = 'dog';
tick();
assert.equal(tick(1.3)[0].name, 'tuning');
go(882,785);
tick();
assert(!town.due.has('tuning'));
go(882,770);
assert.deepEqual(tick(), []);
assert.equal(tick(1.2)[0].intensity, first.intensity);
samples.get = getSample;
delete city.cm.getActiveEntity;
delete city.cm.activeMode;

go(counter.x,counter.z);
audio.acoustics.space = 'arcade';
city.cm.walkIns = {arcade:{doors:[counter]}};
life.hour = 14;
tick();
assert(voices.gallery && voices.gallery.volume > 4*hush);
assert.equal(tick(8)[0].name,'shopdoor');
life.hour = 23;
tick();
assert(!voices.gallery);
audio.acoustics.space = null;
city.cm.walkIns = null;
town.reset();

// Short nudges must not set off the turn relay. Lamps and relay share
// the same state. Zero dt here is the vehicle change/reset path.
const { turnLights } = await import('../../Web/js/car-signals.js');
const lamps = {x:1,y:0,z:0,w:0};
const car = {carState:{value:lamps}, speed:7, steerAngle:.28, position:foot};
turnLights(car,1,.1);
assert(!lamps.y && !lamps.z);
turnLights(car,1,.14);
assert(lamps.y && !lamps.z && lamps.x);
turnLights(car,1,.4);
assert(!lamps.y && !lamps.z);
turnLights(car,-1,.28);
assert(lamps.z && !lamps.y);
turnLights(car,0,0);
assert(!lamps.z && !lamps.y);
car.speed = 30;
turnLights(car,1,.38);
assert(!lamps.y && !lamps.z);
turnLights(car,0,0);
car.special = 'snowplow';
car.speed = 8;
car.roadSnow = .6;
Object.assign(city.cm, {activeMode:'car', entities:{car}, snowBanks:{blade:{bx:foot.x,bz:foot.z+3}}});
go(foot.x,foot.z,foot.y+2);
assert.equal(tick()[0].name,'plowhit');
assert(voices.slush && voices.blade);
assert.deepEqual(tick(), []);
car.airborne = true;
tick();
assert(!voices.slush && !voices.blade);
car.airborne = false;
car.speed = -3;
tick();
assert(voices.slush && !voices.blade);
car.speed = 0;
tick();
assert(!voices.slush);
city.cm.activeMode = 'person';
tick();
assert(!town.cabin);
town.reset();

// A Thursday block west of Allmendinger. The collection sound comes
// from the street, the power tools from the actual garage instead.
const { readFileSync } = await import('node:fs');
const { doorsNear } = await import('../../Web/js/houses.js');
const { streetBeside, onRoute } = await import('../../Web/js/curb-carts.js');
const { cityUniforms } = await import('../../Web/js/tsl-materials.js');
globalThis.__menorahWatch?.unref();
const { zones } = JSON.parse(readFileSync(new URL('../../Web/data/collection-days.json', import.meta.url)));
const [x,z] = [-920,1300];
const door = doorsNear(x,z).find(([a,b,c,d]) => {
  const xx = (a+c)/2, zz = (b+d)/2, road = streetBeside(xx,zz);
  return Math.hypot(xx-x,zz-z) > 17 && road && Math.hypot(road.x-x,road.z-z) > 18;
});
assert(door);
go(x,z);
Object.assign(city, {
  doorsNear:() => [door],
  pickupBeside:(day,a,b) => onRoute(zones[day],a,b) ? streetBeside(a,b) : null,
  litterAt:() => .5
});
Object.assign(life,{hour:11, month:6, dayOfYear:164});
const random = Math.random;
function visit(day, choice = .99) {
  town.reset();
  life.weekday = day;
  try {
    Math.random = () => choice;
    tick();
    return tick(24).map(c => c.name);
  } finally { Math.random = random; }
}
assert.deepEqual(visit(4), ['pickup']);
assert.deepEqual(visit(3), ['garage']);
assert.deepEqual(visit(6), ['saw']);
assert.deepEqual(visit(6, .01), ['garage']);
life.rain = true;
assert.deepEqual(visit(6), ['garage']);
life.rain = false;
life.hour = 22;
assert.deepEqual(visit(6), []);
life.hour = 12;
life.month = 10;
cityUniforms.uLitter.value = .65;
visit(0);
assert(voices.leafblower && !voices.snowblower);
const sole = { x,y:0,z };
assert(town.leaves(sole,'grass') > .5);
assert(!town.leaves({...sole,y:2},'pavement'));
assert(!town.leaves(sole,'boards'));
life.rain = true;
tick();
assert(!voices.leafblower && !town.leaves(sole,'grass'));
life.rain = false;
state.snow = .21;
visit(0);
assert(voices.snowblower && !voices.leafblower && !town.leaves(sole,'grass'));
tick(23);
assert(!voices.snowblower);
state.snow = cityUniforms.uLitter.value = 0;
city.doorsNear = () => [];
assert.deepEqual(visit(4), []);
town.reset();

// Allmendinger's playground and basketball court are distinct sites.
// The two racket strikes are at opposite baselines, not the listener.
const { basketballSites } = await import('../../Web/js/audio-parks.js');
const furniture = JSON.parse(readFileSync(new URL('../../Web/data/street-furniture.json',import.meta.url)));
town.hoops = basketballSites(furniture.courts);
const games = dog.games = { summer:true, day:true, snow:false, matches:[
  {sport:'tennis',field:{}}, {sport:'baseball',field:{}}
] };
state.altitude = 2;
go(-685,1324);
tick();
tick(6);
assert(voices.playground && !requests.has('hoops'));
assert(requests.has('tennis') && requests.has('bat'));
games.day = games.summer = false;
tick();
assert(!voices.playground);
games.day = games.summer = true;
go(-543,1299);
tick();
const start = tick(6);
assert.equal(start[0].name, 'hoops');
assert(Math.abs(start[0].at.x+565)<1);
assert.deepEqual(tick(.15), []);
assert.equal(tick(.44)[0].name, 'hoops');
go(-566,1300);
assert.deepEqual(tick(.65), []);
assert(!town.dribble);
for (const end of [-1,1]) town.onHit('tennis',{x:-545,y:1,z:1296+end*10});
town.onHit('baseball',{x:-594,y:1,z:1310});
const hits = tick();
assert.deepEqual(hits.map(c=>c.name), ['tennis','tennis','bat']);
assert.equal(hits[1].at.z - hits[0].at.z,20);
assert(!town.onHit('tennis',{x:0,y:1,z:0}));
games.snow = true;
games.summer = false;
go(-543,1299);
tick();
assert.deepEqual(tick(18), []);
assert(!town.dribble && !voices.playground);
town.reset();
console.log('Game days, market, trains, dogs, rooms, driving, leaves, pickup zones and park sounds passed.');
