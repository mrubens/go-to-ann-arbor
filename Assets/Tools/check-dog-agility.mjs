// Swift Run. Drive the dog with the actual game inputs, jump physics,
// collision bodies and support heights, on the dog fixture's level lawn.
import './offline-scene.mjs';
import assert from 'node:assert/strict';
const {setup,v}=await import('./dog-fixture.mjs');
const {dressAs,breeds}=await import('../../Web/js/dog-walking.js');
const {buildDogParks}=await import('../../Web/js/dog-parks.js');
const {dogParkAt,dogParkFixture,DOG_PARKS}=await import('../../Web/js/dog-park-sites.js');
globalThis.__menorahWatch?.unref();
const site=DOG_PARKS[1], a=site.agility, x=a.back;
const { PassportJumps } = await import('../../Web/js/passport-jumps.js');
const {cm,dog,p}=setup(), obstacles=[];
const park=buildDogParks(cm.scene,obstacles);
const {top}=park;
const seesaw=cm.scene.getObjectByName('Swift Run seesaw');
cm.nearColliders=()=>obstacles;
cm.getGroundHeight=(u,v)=>Math.max(.18,top(u,v));
p.position.set(site.x,.18,site.z);
dog.afterPose(.04);
assert.ok(dog.enter());
const start=(u,z,angle=0)=>{
  dog.position.set(u,cm.getGroundHeight(u,z),z);
  dog.heading=angle;
  dog.teleported();
  cm.keys.up=cm.keys.boost=0;
  cm.keys.forward=1;
};
const step=(dt=.04)=>{
  dog.update(dt);
  park.update(dt,dog.position,true,p.position);
};
for (const z of [a.tire.z,a.walk.z,a.table.z,a.seesaw.z]) {
  assert.ok(dogParkFixture(x,z));
  assert.equal(dogParkAt(x,z),site);
}
assert.ok(!dogParkFixture(x+3.6,a.table.z),'open grass between the lanes');
for(let i=0;i<a.weave.count;i++) {
  const z=a.weave.z-i*a.weave.gap;
  assert.ok(dogParkFixture(a.x,z));
  assert.ok(cm.dogContact(v(a.x,.18,z),.31,.8,true),'solid weave pole');
  for(const s of [-1,1]) assert.ok(!cm.dogContact(v(a.x+s*.56,.18,z),.31,.8,true));
  if(i) assert.ok(!cm.dogContact(v(a.x,.18,z+a.weave.gap/2),.31,.8,true));
}
assert.ok(cm.dogContact(v(x,.18,a.tire.z),.31,.8,true),'bottom of the hoop');
assert.ok(!cm.dogContact(v(x,1.21,a.tire.z),.31,.8,true),'open ring');
assert.ok(cm.dogContact(v(x,1.95,a.tire.z),.31,.8,true),'upper rim');
assert.ok(cm.dogContact(v(x+a.tire.radius,1.1,a.tire.z),.31,.8,true),'outer rim');
assert.ok(cm.dogContact(v(x+a.walk.half+.12,.18,a.walk.z),.31,.8,true),'walk needs an approach');
const eye=v(), look=v();
for(let j=0;j<breeds.length;j++) {
  dressAs(dog.rig,j);
  dog.breedChanged();
  for (const dir of [-1,1]) {
    const angle=dir===1?0:Math.PI, name=dog.rig.breed.name;
    start(x,a.tire.z-dir*2.35,angle);
    const marks=new Set();
    const jumps=new PassportJumps({marks,stamp:id=>marks.add(id)});
    for(let i=0;i<27;i++) { step(); jumps.update(.04,cm); }
    assert.equal(marks.size,0);
    assert.ok((a.tire.z-dog.position.z)*dir>.22,name+' cannot run through the lower rim');
    cm.keys.up=1;
    let seen=false;
    for(let i=0;i<32;i++) {
      step();
      jumps.update(.04,cm);
      cm.keys.up=0;
      if(Math.abs(a.tire.z-dog.position.z)<.2) {
        seen=true;
        assert.ok(dog.airborne);
        dog.view(eye,look,dog.heading,.09,1,false);
        assert.ok(cm.dogSight(dog.position,eye)>.65,name+' ring sightline');
      }
      if ((dog.position.z-a.tire.z)*dir>2 && !dog.airborne) break;
    }
    assert.ok(seen && (dog.position.z-a.tire.z)*dir>1,name+' clears the ring');
    for(let i=0;i<6;i++) { step(); jumps.update(.04,cm); }
    assert.ok(marks.has('jump.hoop'),name+' lands after a jump through the ring');
    start(x,a.walk.z-dir*6.8,angle);
    cm.keys.boost=dir===1;
    let peak=0;
    for(let i=0;i<130;i++) {
      step();
      assert.ok(!dog.airborne,name+' stays planted on both ramps');
      peak=Math.max(dog.position.y,peak);
      if ((dog.position.z-a.walk.z)*dir>6.1) break;
    }
    assert.ok(peak>1.2 && dog.position.y===.18 && (dog.position.z-a.walk.z)*dir>6,name+' traverses the walk');
  }
  start(x,a.table.z-2.6);
  let cleared=false;
  for(let i=0;i<40;i++) {
    cm.keys.up=i===7;
    step();
    if (dog.position.z>a.table.z-.61) cm.keys.forward=0;
    if (Math.abs(dog.position.z-a.table.z)<a.table.half && !dog.airborne) cleared=true;
  }
  assert.ok(cleared && !dog.airborne && dog.position.y>.62,dog.rig.breed.name+' pauses on the table');
  for (const station of [a.walk,a.table]) {
    start(x,station.z,Math.PI/2);
    let dropped=false;
    for(let i=0;i<24;i++) { step(); dropped ||= dog.airborne; }
    assert.ok(dropped && !dog.airborne && dog.position.y===.18,'drop from a side, then land');
  }
}

const rest=seesaw.rotation.x;
assert.ok(rest<0);
for(const dt of [1/24,1/60,1/120]) {
  start(x,a.seesaw.z-a.seesaw.length-1);
  const log = {up:false,over:false,down:false};
  for(let i=0;i<4/dt;i++) {
    step(dt);
    const at=dog.position.z-a.seesaw.z;
    if (at<-1 && at>-2) log.up ||= seesaw.rotation.x<-.12;
    log.over ||= dog.position.y>.68;
    if (at>1 && at<3) log.down ||= seesaw.rotation.x>.12;
    if (at>4) break;
  }
  assert.ok(log.up && log.over && log.down && !dog.airborne,'ride the board over its pivot');
  assert.ok(dog.position.z-a.seesaw.z>4);
  assert.ok(Math.abs(seesaw.matrixWorld.elements[6]-Math.sin(seesaw.rotation.x))<.00001);
  for(let i=0;i<2/dt;i++) park.update(dt,dog.position,true,p.position);
  assert.equal(seesaw.rotation.x,rest,'unloaded board resets');
  const weight=v(x,.18,a.seesaw.z+1.44);
  for(let i=0;i<1/dt;i++) park.update(dt,weight,true,p.position);
  assert.equal(seesaw.rotation.x,rest,'walking beside or below the board does not move it');
}

// Alternate the actual left and right keys at a trot. A dog at the
// largest turning radius still needs room to clear every pole.
for (let j=0;j<breeds.length;j++) {
  dressAs(dog.rig,j);dog.breedChanged();
  const {z,gap,count}=a.weave;
  const w=Math.PI/gap,dt=1/60, width=.542;
  start(a.x-width,z+gap,Math.PI);
  let n=0;
  for (let i=0;i<500;i++) {
    const t=(z-dog.position.z)*w, d=dog.position.x-a.x;
    const c=Math.cos(t), s=Math.sin(t);
    const desired=Math.atan(width*w*s+1.25*(d-width*c));
    const curve=width*w*w*c*dog.speed/(1+(width*w*s)**2);
    const steer=curve+10*(desired+Math.PI-dog.heading)-.18*(dog.turn-curve);
    cm.keys.left=steer>.3;cm.keys.right=steer<-.3;
    step(dt);
    if (dog.position.z<=z-gap*n) {
      assert.ok((n%2?-1:1)*(dog.position.x-a.x)>dog.radius+.04,'correct side of pole '+n);
      n++;
    }
    if(n===count)break;
  }
  assert.equal(n,count,dog.rig.breed.name+' completes the weave');
  cm.keys.left=cm.keys.right=0;
}
console.log(breeds.length+' breeds, both directions through the hoop and walk, weave, table and seesaw passed.');
