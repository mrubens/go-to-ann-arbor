// Run the two player movement loops on a level patch spanning grid cells.
import './offline-scene.mjs';
import assert from 'node:assert/strict';
import { setup, v } from './dog-fixture.mjs';
import { picnicPlanks } from '../../Web/js/seats.js';
globalThis.__menorahWatch?.unref();

function fixture(yaw=0, style='park', lift=0) {
  const {cm,p,dog} = setup();
  delete cm.nearColliders;
  delete cm.personFloor;
  delete cm.getGroundHeight;
  const cx = -48, cz = 96, cs = Math.cos(yaw), sn = Math.sin(yaw);
  const base = cm.getGroundHeight(cx,cz,'person',0,true)+lift;
  const box = picnicPlanks({minX:cx-1.3, maxX:cx+1.3, minZ:cz-1.3, maxZ:cz+1.3,
    minY:base-1, obb:{cx,cz,cs,sn,hx:.944,hz:.754}, thin:true,
    knock:{kind:'picnic',down:false}},base,style);
  cm.colliders = [box];
  cm.nearColliders(cx,cz,1);
  cm.entities.car.position.set(40,0,84);
  p.cameraTargetOffset = v(); p.chaseHeight=2; p.chaseDistance=4;
  const at = (u,w,h=0)=>v(cx+cs*u+sn*w,base+h,cz-sn*u+cs*w);
  const width = pos=>(pos.x-cx)*sn+(pos.z-cz)*cs;
  return {cm,p,dog,box,base,at,width};
}

for (const [style,high,low] of [['park',.77,.46],['patio',.78,.47],['shop',.76,.455]]) {
  const {cm,at,box,base} = fixture(.75,style);
  const top=(u,w,h)=>{
    const a=at(u,w,h);
    return cm.picnicHeight(a.x,a.z,a.y)-base;
  };
  for(const s of [-1,1]) {
    assert.equal(top(0,s*.62,0),-Infinity);
    assert.equal(top(0,s*.81,1),-Infinity);
    assert.equal(top(s*1.05,0,1),-Infinity);
    assert(Math.abs(top(s*.84,s*.62,1)-low)<1e-6);
    assert(Math.abs(top(s*.84,s*.22,1)-high)<1e-6);
    assert.equal(cm.dogContact(at(.4,s*.8),.24,.65,true),box);
    assert.equal(cm.dogContact(at(.4,s*.62,low),.24,.65,true),null);
  }
  box.knock.down=true;
  assert.equal(top(0,0,1),-Infinity);
  box.knock.down=false; box.knock.loose=true;
  delete box.obb;
  assert.equal(top(0,.6,1),-Infinity);
}

for(const paws of [false,true]) for(const fps of [30,60]) for(const pad of [0,.19]) {
  const yaw=.68, {cm,p,dog,box,base,at,width}=fixture(yaw,'park',pad);
  const actor = paws ? dog : p;
  if(paws) {
    cm.setMode('dog');
    dog.active=true;
    dog.owner.state='loose';
    p.position.copy(at(4,0));
  }
  const pos=actor.position;
  actor.heading=yaw;
  pos.copy(at(0,-1.65,-pad));
  const step=(w,hop=false)=>{
    cm.keys.forward=w;
    cm.keys.up=+hop;
    if(paws) dog.move(1/fps,false); else cm.movePerson(p,1/fps,false);
  };
  // Pressing forward must stop at the table until a jump clears it.
  for(let i=0;i<fps;i++) step(1);
  assert(width(pos)<-.89 && pos.y<base+.1);
  let peak=pos.y;
  for(let i=0;i<fps*1.4;i++) {
    step(width(pos)<-.18?1:0,i===0);
    peak=Math.max(peak,pos.y);
  }
  const tag=(paws?'dog':'person')+' at '+fps+' fps';
  assert(peak>base+.79,tag+' clears the top');
  assert(Math.abs(width(pos))<.4 && Math.abs(pos.y-box.maxY)<.01,tag+' lands and stays on the tabletop');
  for(let i=0;i<fps*1.6;i++) step(1);
  assert(width(pos)>1.6 && pos.y<base+.1,tag+' returns to ground');

  // Descend on a bench or a table from above with no forward speed.
  for (const w of [-.62,.62,0]) {
    pos.copy(at(0,w,1.24));
    actor.speed=0;
    if (paws) { dog.airborne=true; dog.vy=-1; }
    else { p.jumping=true; p.verticalVel=-1; }
    for(let i=0;i<fps;i++) step(0);
    assert(Math.abs(pos.y-(w ? box.picnic.bench : box.maxY))<.01,tag+' correct plank height');
  }
  box.knock.down=true; box.maxY=-1e6;
  for(let i=0;i<fps;i++) step(0);
  assert(pos.y<base+.1,tag+' no invisible table after a knockdown');
}
console.log('Picnic benches and tabletops checked on foot and on paws.');
