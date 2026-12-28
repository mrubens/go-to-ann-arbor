// Run with node Assets/Tools/check-passport.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { PassportBook } = await import('../../Web/js/passport-book.js');
const { parks, ParkVisits } = await import('../../Web/js/passport-parks.js');
const { TELEPORT_LOCATIONS, parkLandmarkAt } = await import('../../Web/js/city-config.js');
globalThis.__menorahWatch?.unref();

let disk, writes = 0, day = '2026-09-12';
const storage = {
  load:()=>structuredClone(disk),
  save:(key,data)=>{assert.equal(key,'passport');disk=structuredClone(data);writes++;return true;},
  today:()=>day
};
let book = new PassportBook([parks],storage);
const receipts = [];
book.receipt = (items,first)=>receipts.push([items.length,first]);
const visitor = {position:{x:0,z:0}}, cm = {activeMode:'person',getActiveEntity:()=>visitor};
const visits = new ParkVisits(book);
const run = (x,z,mode,moving=true)=>{
  cm.activeMode = mode;
  for (let i=0;i<26;i++) {
    visitor.position = {x:x+(moving?i*.16:0),z};
    visits.update(.1,cm);
    book.flush();
  }
};

for (const place of parks.entries) {
  const key = place.id.split('.')[1], t=TELEPORT_LOCATIONS[key];
  assert.equal(parkLandmarkAt(place.x,place.z)?.id,key);
  run(t.x,t.z,'person',false);
  run(t.x,t.z,'helicopter');
  visitor.airborne=true;
  run(t.x,t.z,'car');
  visitor.airborne=false;
  run(t.x,t.z,'dog',false);
  assert.equal(writes,0);
}
run(1528,1698,'car');
run(3145,3140,'cyclist');
assert.equal(writes,0);
for (const [x,z,mode,id] of [
  [-572,1412,'dog','allmendinger'],[1770,1450,'cyclist','burnspark'],[3100,3360,'car','buhr'],
  [3150,4690,'person','doyle'],[375,-1971,'person','bandemer'],[4637,404,'kayak','gallup']
]) {
  run(x,z,mode);
  run(x,z,'person');
  assert.deepEqual(book.marks.get('park.'+id),{day,mode});
  day='2025-02-28';
}
assert.equal(writes,6);
assert.equal(receipts.length,6);
assert.deepEqual(receipts[0],[1,true]);
assert.equal(book.count(parks),6);
assert.equal(book.ordered(parks)[0].label,'Allmendinger');
assert.equal(book.ordered(parks).at(-1).label,'Gallup');
assert.equal(book.memory(parks,book.ordered(parks)),'First stop on four paws, last stop by water.');
const lastGap = new PassportBook([parks],{...storage,load:()=>null});
const gap = parks.entries[2];
for (const entry of parks.entries) if (entry!==gap) lastGap.stamp(entry.id,'cyclist');
assert.equal(lastGap.nextMissing(parks,parks.entries[4]),gap);
assert.equal(lastGap.nextMissing(parks,gap),null);
lastGap.stamp(gap.id,'cyclist');
assert.equal(lastGap.nextMissing(parks,parks.entries[1]),null);
assert.equal(lastGap.memory(parks,lastGap.ordered(parks)),'All by bike.');
assert.equal(disk.unread,'park.gallup');
disk.quiet=true; // Old saves must still get the next receipt.
disk.marks['unlisted.site']={day,mode:'dog'};
book=new PassportBook([parks],storage);
assert.equal(book.unread,true);
assert.equal(book.count(parks),6);
assert.equal(book.recent,'park.gallup');
book.opened();
book.opened();
assert.equal(writes,7);
assert.equal(disk.unread,null);
assert.ok(!('quiet' in disk));
assert.equal(disk.marks['unlisted.site'].mode,'dog');
assert.equal(new PassportBook([parks],storage).unread,false);
const old=new PassportBook([parks],{...storage,load:()=>({version:1,quiet:true,marks:{}})});
let announced=0;
old.receipt=()=>announced++;
old.stamp('park.buhr','dog','',true);
old.flush();
assert.ok(!old.unread);
old.stamp('park.allmendinger','person');
old.flush();
assert.ok(old.unread);
assert.equal(announced,1);
let failedWrites=0;
const problem=new PassportBook([parks],{...storage,load:()=>null,save:()=>{failedWrites++;return false;}});
assert.ok(problem.stamp('park.gallup','dog'));
assert.equal(problem.stamp('park.gallup','person'),false);
for (let i=0;i<9000;i++) problem.flush();
assert.equal(failedWrites,1);
assert.ok(problem.failed);
assert.equal(problem.count(parks),1);
problem.save=storage.save;
problem.flush(true);
assert.ok(!problem.failed);
assert.equal(disk.marks['park.gallup'].mode,'dog');
console.log('Passport collection, storage and six park visits OK');

const { makeFirsts, importFirsts, Outings } = await import('../../Web/js/passport-firsts.js');
const { paintedTrail } = await import('../../Web/js/b2b-route.js');
const { CASCADE_START,CASCADE_DROPS,CASCADE_FOOT } = await import('../../Web/js/cascades.js');
const firsts=makeFirsts([{name:'Gallup',x:0,z:1}]);
const fresh = ()=>new PassportBook([parks,firsts],{...storage,load:()=>null});
function outing() {
  const b = fresh();
  return new Outings(b,new ParkVisits(b));
}

const catchRecord = {g:435,in:12,at:'Barton Pond pier',when:1738843200000};
const savedRound = {hole:1,tee:0,strokes:0,card:[3],lie:[292.7,-2339.7]};
for (const [records,expected] of [
  [{fishingBest:{perch:catchRecord},discGolfBestDoyle:{White:62}},['first.fish','first.disc']],
  [{discGolfBest:{Blue:27}},['first.disc']],
  [{discGolfRound:savedRound},['first.disc']],
  [{discGolfBest:{Unknown:22},discGolfBestDoyle:{White:7},discGolfRound:{...savedRound,practice:true}},[]],
  [{discGolfRound:{...savedRound,card:[]},fishingBest:{perch:{g:1},phantom:catchRecord}},[]],
  [{discGolfRound:{...savedRound,card:[-1]},fishingBest:{carp:{...catchRecord,at:'unknown'}}},[]],
  [{discGolfRound:{...savedRound,course:'doyle'}},[]]
]) {
  const b=fresh();
  b.receipt=()=>assert.fail('Earlier records must be silent');
  importFirsts(b,firsts,key=>records[key]);
  b.flush();
  assert.deepEqual([...b.marks.keys()],expected);
  for(const mark of b.marks.values()) assert.deepEqual(mark,{earlier:true});
  importFirsts(new PassportBook([parks,firsts],storage),firsts,()=>assert.fail('Import each page once'));
}

for (const scenario of ['east','west','sideways','start in middle','near road','teleport','fall','car']) {
  const o=outing();
  cm.activeMode=scenario==='car'?'car':'cyclist';
  for(let i=0;i<=24;i++) {
    let t=scenario==='west' ? 1-i/24 : scenario==='start in middle' ? .5+i/48 : i/24;
    if(scenario==='sideways') t=.5;
    const {x,z}=paintedTrail(t);
    visitor.position={x,z:z+(scenario==='near road'?4:scenario==='sideways'?i/2-6:0)};
    visitor.fallen=scenario==='fall' && i===10;
    if (scenario==='teleport' && i===11) o.reset();
    o.update(.1,cm);
  }
  assert.equal(o.book.marks.has('first.paint'),['east','west'].includes(scenario),scenario);
}
cm.activeMode='kayak';
const course = [CASCADE_START,...CASCADE_DROPS.map(({a,b})=>({x:(a[0]+b[0])/2,z:(a[1]+b[1])/2})),
  {x:622.8,z:-1089.7},CASCADE_FOOT];
for(const scenario of ['full','second half','upstream','bridge','change','reset','miss outlet','jump ahead']) {
  const o=outing();
  cm.activeMode=scenario==='bridge'?'person':'kayak';
  const line=scenario==='upstream'?course.slice().reverse():scenario==='second half'?course.slice(4):course;
  for(let j=1;j<line.length;j++) {
    if(scenario==='miss outlet' && j===line.length-1) break;
    const a=line[j-1],b=line[j],n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/2.5);
    if(scenario==='reset' && j===4)o.reset();
    if(scenario==='jump ahead' && j===5)continue;
    for(let i=0;i<=n;i++) {
      visitor.boat=(scenario==='change'&&j===4)?'canoe':'kayak';
      visitor.position={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n};
      o.update(.1,cm);
    }
  }
  assert.equal(o.book.marks.has('first.drops'),scenario==='full',scenario);
}

const o=outing();
cm.activeMode='dog';
visitor.position={x:-699,z:1288};
o.update(.05,cm,.06);
for(let i=0;i<80;i++)o.update(.05,cm,0);
assert.equal(o.book.marks.size,0);
for(let i=0;i<10;i++)o.update(.05,cm,.05);
let received=0;
o.book.receipt=(batch,first)=>{ received++;assert.equal(batch.length,2);assert.ok(first); };
o.book.flush();
assert.equal(o.book.recent,'first.spin');
assert.equal(o.book.count(parks),1);
assert.equal(received,1);
console.log('Earlier play, batch receipts, roundabout, both painted trail directions and all nine Argo drops OK');

const { jumps, PassportJumps } = await import('../../Web/js/passport-jumps.js');
const { STADIUM, radiiAt, wallTopAt } = await import('../../Web/js/stadium-shape.js');
const { stadiumGround } = await import('../../Web/js/terrain.js');
for (const path of ['clear','tumble','reset','bail','switch','arrive','short','reverse','through wall','end in air']) {
  const b = new PassportBook([jumps],{...storage,load:()=>null});
  const tracker = new PassportJumps(b);
  const edge = STADIUM.cx+radiiAt(0)[1];
  cm.activeMode = 'car';
  const f = (u,y,airborne)=>{
    Object.assign(visitor,{position:{x:edge+u,y:stadiumGround()+wallTopAt(0)+y,z:STADIUM.cz},airborne,vy:airborne?10:0});
    tracker.update(.05,cm);
  };
  f(-8,-.65,path==='arrive');
  f(path==='reverse'?-9:-6,-.4,true);
  f(-2,path==='through wall'?-2:1,true);
  if(path==='reset') tracker.reset();
  if(path==='switch') visitor.chassisPivot={};
  if(path==='bail')cm.activeMode='person';
  f(1,path==='through wall'?-1:2,path!=='short');
  for(let i=1;i<=8;i++) {
    visitor.tumble = i===2 && path==='tumble';
    f(1+2*i,0,path==='end in air');
  }
  assert.equal(b.marks.has('jump.rim'),path==='clear',path);
}
console.log('Stadium run-up, airborne crossing, clean landing and interrupted jumps OK');

const { readFileSync } = await import('node:fs');
const { librarySites, blockAt } = await import('../../Web/js/city-config.js');
const { makeBoxes, treeTown, treeArrival, FieldVisits } = await import('../../Web/js/passport-walks.js');
const { makeFishGuide, recordFish, importFish } = await import('../../Web/js/passport-fish.js');
const { SPECIES, SPOTS, BAITS } = await import('../../Web/js/fishing-data.js');
const { plates } = await import('../../Web/js/passport-art.js');
const { libraries } = JSON.parse(readFileSync(new URL('../../Web/data/street-furniture.json',import.meta.url)));
const boxes=makeBoxes(libraries), points=librarySites(libraries);
assert.equal(boxes.entries.length,20);
for (const e of boxes.entries) assert.ok(points.some(p=>p.x===e.x && p.z===e.z),e.name+' is actually drawn');
assert.deepEqual(makeBoxes([0,0,...libraries]).entries.map(e=>e.id),boxes.entries.map(e=>e.id));
assert.equal(treeTown.entries.length,59);
assert.equal(treeArrival(0, 0), null);
for (const e of treeTown.entries) {
  const at = treeArrival(e.near.x, e.near.z);
  const dx = e.near.x - at.x, dz = e.near.z - at.z;
  assert.ok(Math.hypot(dx, dz) >= 3.599, e.name);
  assert.ok(Math.hypot(e.x - at.x, e.z - at.z) < 3.601, e.name);
  assert.equal(at.heading, Math.atan2(dx, dz));
}
assert.match(treeTown.entries[0].fact,/89 feet across, 82 feet high/);
for(const e of treeTown.entries.slice(0,6)) assert.ok(blockAt(e.near.x,e.near.z)?.parkName,e.name);

const fishPage=makeFishGuide(SPOTS);
assert.deepEqual(fishPage.entries.map(e=>e.id.slice(5)).sort(),Object.keys(SPECIES).sort());
for (const e of fishPage.entries) {
  const id=e.id.slice(5), spot=SPOTS.find(s=>s.name===e.place);
  assert.ok(spot?.fish[id]>0,e.name);
  const bait=BAITS.find(b=>e.hint.toLowerCase().includes(b.name.toLowerCase()));
  assert.ok(bait && SPECIES[id].baits[bait.id]>0,e.hint);
}
const guideBook=()=>new PassportBook([boxes,treeTown,fishPage],{...storage,load:()=>null});
const guide=guideBook();
for (const {entry} of guide.index.values()) {
  assert.ok(plates.includes('id="pp-'+entry.icon+'"'),entry.id+' ink');
  assert.ok(entry.name && entry.hint && !entry.hint.includes('undefined'),entry.id);
}
for (const page of [boxes,treeTown]) for (const e of page.entries) {
  assert.ok(Number.isFinite(e.x) && Number.isFinite(e.z) && e.place!=='undefined · Champion tree');
  const watch=new FieldVisits(guide,[page]);
  const p={position:{x:e.x,z:e.z}}, player={activeMode:'person',getActiveEntity:()=>p};
  for (let j=0;j<40;j++) watch.update(.1,player);
  assert.ok(!guide.marks.has(e.id),'waiting does not count');
  for (const mode of ['car','helicopter','dog','cyclist']) {
    player.activeMode=mode;
    p.jumping=mode==='dog';
    for (let j=0;j<15;j++) {
      p.position.x=e.x+(j-7)*.3;
      watch.update(.1,player);
    }
    assert.equal(guide.marks.has(e.id),mode==='cyclist',mode+' near '+e.id);
  }
}
assert.equal(guide.count(treeTown),59);
assert.equal(guide.count(boxes),20);
{
  const b=guideBook(), t=treeTown.entries[0], watch=new FieldVisits(b,[treeTown]);
  const nose={mark:{...t.near,kind:'tree',fixed:true},t:-.65};
  const dog={position:t.near,nose};
  const pet={activeMode:'dog',dog,getActiveEntity:()=>dog};
  for (let j=0;j<5;j++) watch.update(.1,pet);
  assert.equal(b.marks.size,0);
  nose.t=.3;
  watch.update(.1,pet);
  assert.equal(b.marks.get(t.id).mode,'dog');
}
const angler=guideBook();
importFish(angler,fishPage,()=>({perch:catchRecord,carp:{...catchRecord,in:-1}}));
assert.deepEqual(angler.marks.get('fish.perch'),{earlier:true,bestIn:12});
assert.equal(angler.count(fishPage),1);
recordFish(angler,'perch',14,'Argo Pond');
assert.deepEqual(angler.marks.get('fish.perch'),{earlier:true,bestIn:14});
recordFish(angler,'carp',23,'Gallup Park pier');
const firstCarp={...angler.marks.get('fish.carp')};
recordFish(angler,'carp',31,'Barton Pond pier');
recordFish(angler,'carp',21,'Bandemer Park');
assert.deepEqual(angler.marks.get('fish.carp'),{...firstCarp,bestIn:31});
assert.equal(angler.memory(fishPage,angler.ordered(fishPage)),'Longest catch · '+fishPage.entries.find(s=>s.id==='fish.carp').name+', 31 in');
assert.equal(angler.pending.length,1);
console.log('20 placed book boxes, 59 public tree views, 11 catchable species, records and field visits OK');

const { townPages }=await import('../../Web/js/passport-town.js');
const { ART_PLACES }=await import('../../Web/js/art-places.js');
const walkBook = new PassportBook(townPages,{...storage,load:()=>null});
assert.deepEqual(townPages.map(p=>p.entries.length),[6,6,6,12,20]);
for (const {page,entry:e} of walkBook.index.values()) {
  assert.ok(e.name && e.hint && Number.isFinite(e.x+e.z),e.id);
  assert.ok(plates.includes('id="pp-'+e.icon+'"'),e.id+' art');
  for (const site of e.near?[e,e.near]:[e]) {
    const b=new PassportBook(townPages,{...storage,load:()=>null});
    const w=new FieldVisits(b,townPages);
    const p={position:{x:site.x,z:site.z}}, human={getActiveEntity:()=>p,activeMode:'person'};
    for(let i=0;i<16;i++) w.update(.125,human);
    assert.equal(b.marks.size,0,'standing at '+e.id);
    p.position.x+=2;
    w.update(.125,human);
    assert.ok(b.marks.has(e.id),e.name);
  }
  if(page.id==='bronze'||page.id==='murals')
    assert.ok(ART_PLACES.some(p=>p.x===e.x && p.z===e.z),e.name+' is in the world');
}
console.log('Downtown and campus stops, six trailheads, 12 murals and 20 sculptures OK');

const { PassportSeasons }=await import('../../Web/js/passport-season.js');
const { Delivery }=await import('../../Web/js/passport-gifts.js');
const { detroitParts }=await import('../../Web/js/game-clock.js');
const { roostEvening }=await import('../../Web/js/bird-flight.js');
const { Scene }=await import('three/webgpu');
const seasons=new PassportSeasons();
const passport=new PassportBook([parks,firsts,jumps,boxes,treeTown,fishPage,...townPages,...seasons.pages],
  {...storage,load:()=>null});
assert.equal(passport.pages.length,13);
assert.equal(passport.index.size,164);
for (const {entry:e} of passport.index.values()) {
  assert.ok(e.id && e.hint && e.name && plates.includes('id="pp-'+e.icon+'"'),e.id);
}
const scene=new Scene();
scene.matrixWorldAutoUpdate=false;
const delivery = new Delivery(scene,passport,seasons.gifts.entries);
let version=1;
function visitTime(e) {
  const d=detroitParts(e.replay.ms);
  seasons.refresh({...d,version:++version,hour:d.hour+d.minute/60},false);
  return d;
}
const [farm,game,birds]=seasons.year.entries;
visitTime(farm);
assert.ok(farm.available('person',farm));
assert.ok(!game.available('dog',game));
seasons.refresh({month:6,day:20,year:2026,hour:15,version:++version},false);
assert.ok(!farm.available('person',farm),'closed market');
visitTime(game);
assert.ok(game.available('person',game));
assert.match(game.memory,/Oklahoma/);
assert.ok(!game.available('dog',{x:-73,z:1813}),'away from Pioneer');
const dusk=visitTime(birds);
assert.ok(!birds.available(),'clock alone is insufficient');
const evening={month:dusk.month,look:'twilight',evening:true,rain:false};
assert.ok(roostEvening(evening));
for (const change of [{month:7},{look:'midday'},{rain:true},{evening:false}]) assert.ok(!roostEvening({...evening,...change}));
seasons.refresh({...dusk,version:++version},true);
assert.ok(birds.available());
assert.equal(new PassportSeasons(false).year.entries[2].name,'Winter sunset');
const gifts=seasons.gifts.entries;
visitTime(gifts[0]);
delivery.update(seasons.december);
assert.equal(scene.children.length,6);
for (let i=0;i<6;i++) {
  const item=scene.children[i];
  assert.ok(item.isMesh && item.visible);
  item.geometry.computeBoundingBox();
  const {min,max}=item.geometry.boundingBox;
  assert.ok(min.y<=0 && max.y<.34 && max.x-min.x>.48,'low parcel rests on the ground');
  assert.equal(item.material.map,scene.children[0].material.map,'one paper atlas for the six parcels');
  assert.ok(item.material.map?.isTexture && item.geometry.attributes.uv.array.every(Number.isFinite));
  assert.equal(item.matrixWorld.elements[13],gifts[i].ground);
  assert.equal(item.matrixWorld.elements[12],gifts[i].x);
  assert.equal(item.matrixWorld.elements[14],gifts[i].z);
}
for (const e of gifts) {
  const w=new FieldVisits(passport,[seasons.gifts]);
  const p={position:{x:e.x-2,y:e.ground,z:e.z}}, player={getActiveEntity:()=>p,activeMode:'person'};
  for (const mode of ['cyclist','car','dog']) {
    player.activeMode=mode;
    p.position.x=e.x-2;
    w.reset();
    for (let i=0;i<12;i++) w.update(.1,player);
    assert.ok(!passport.marks.has(e.id),'wait near parcel');
    for (let i=0;i<6;i++) { p.position.x+=.34; w.update(.1,player); }
    assert.equal(passport.marks.has(e.id),mode==='dog',mode+' near '+e.id);
  }
  delivery.update(true);
  const left=6-passport.count(seasons.gifts);
  assert.equal(scene.children.length,left);
  seasons.refresh({year:2027,month:7,day:7,hour:12,version:++version},false);
  delivery.update(false);
  assert.equal(scene.children.length,0);
  assert.ok(!e.available('dog',p.position));
  seasons.refresh({year:2028,month:12,day:5,hour:12,version:++version},false);
  delivery.update(true);
  assert.equal(scene.children.length,left,'return in a later year');
}
delivery.dispose();
assert.equal(passport.count(seasons.gifts),6);
console.log('All 164 stamps, local replays, closed sessions, December props and later years OK');
