// Swift Run. Keep the static hardware in the same batch as the park.
// Only the pivoting board needs a separate transform.
import * as THREE from 'three/webgpu';
import { metalwork } from './metalwork.js';

const blue = 0x235f98, navy = 0x1a436a, gold = 0xe3ad38, white = 0xeae9db;
const steel = 0x808d8d, sleeve = 0x687575;

// Anti-slip slats, aluminium edge caps and yellow contact zones at both
// approaches. The walking surface and the rendered boards sample one profile.
function approaches(b,x,ramp,top,half,length,flat=0) {
  const slats = Math.ceil(length/.3);
  for (const s of [-1,1]) {
    function panel(l, r, from, to, offset, depth, color) {
      const u = ramp+s*(flat+from), v = ramp+s*(flat+to);
      const z = s > 0 ? v : u, w = s > 0 ? u : v;
      const y = top(z)+offset, h = top(w)+offset;
      const tl = [x+l,y,z], tr = [x+r,y,z], br = [x+r,h,w], bl = [x+l,h,w];
      const dl = [x+l,y-depth,z], dr = [x+r,y-depth,z], fr = [x+r,h-depth,w], fl = [x+l,h-depth,w];
      b.face(tl,tr,br,bl,color);
      b.face(dl,fl,fr,dr,navy);
      b.face(dl,dr,tr,tl,color);
      b.face(dr,fr,br,tr,color);
      b.face(fr,fl,bl,br,color);
      b.face(fl,dl,tl,bl,color);
    }
    if (length>.91) panel(-half,half,0,length-.91,0,.068,blue);
    panel(-half,half,length-.91,length,0,.068,gold);
    for (let i = 1; i < slats; i++) {
      const d = i*length/slats;
      panel(.056-half,half-.056,d-.021,d+.021,.016,.019,d > length-.91 ? 0xf0c45c : 0x4886b9);
    }
    for (const i of [-1,1]) {
      const u = i*half;
      panel(u-.034,u+.034,0,length,.019,.11,steel);
    }
  }
}

// A step up a shallow approach is permitted. Arriving broadside at an
// elevated edge needs a jump. Vehicles always hit the full frame.
function support({solid},x,z,hx,hz,base,peak,level) {
  const frame = solid(x,z,0,hx,hz,base,peak-base);
  frame.stepOn = (u,v,y,mode,step) => (mode==='person' || mode==='dog') && y+step >= level(v);
  return (u,v) => Math.abs(u-x)<=hx && Math.abs(v-z)<=hz ? level(v) : -Infinity;
}

function outward(kit) {
  const {b,a,yAt,solid} = kit;
  const { x, bar, tunnel, ramp, half, length, rise } = a;
  const low = yAt(x,bar);
  for (const s of [-1,1]) {
    const u = x + s*1.12;
    b.box(.096,.064,.89,u,low+.019,bar,navy);
    b.box(.086,.97,.086,u,low+.49,bar,white);
    b.box(.109,.047,.109,u,low+.982,bar,blue);
    b.box(.104,.071,.105,u,low+.12,bar,blue);
    for (const i of [-1,1]) {
      b.box(.102,.075,.076,u,low+.022,bar+i*.417,steel);
      b.rod([u,low+.05,bar+i*.34],[u,low+.26,bar],.017,steel);
    }
    for (let n = 0; n < 5; n++) {
      const y = low+.24+n*.119;
      b.box(.103,.023,.102,u, y,bar,navy);
      b.box(.066,.021,.078,u-s*.069,y,bar,steel);
    }
    solid(u,bar,0,.055,.057,low,1);
  }
  const rod = low+.519;
  b.rod([x-1.081,rod,bar],[x+1.081,rod,bar],.031,white,undefined,12);
  for (let i = -2; i <= 2; i++) {
    const u = x+i*.423;
    b.rod([u-.116,rod,bar],[u+.116,rod,bar],.032,i%2 ? gold : blue,undefined,12);
  }
  solid(x,bar,0,1.1,.035,low,.551).dogLog = true;

  // Open-ended sleeve. Separate inside faces and stitched end bands
  // let the chase camera follow the dog through the arch.
  const base = yAt(x,tunnel);
  function hoop(z,rad) {
    const row = [[x+rad,base-.078,z]];
    for (let j = 0; j <= 16; j++) {
      const t = Math.PI*j/16;
      row.push([x+rad*Math.cos(t),base+.921+rad*Math.sin(t),z]);
    }
    row.push([x-rad,base-.078,z]);
    return row;
  }
  const ribs = [];
  for (let i = 0; i <= 20; i++) {
    const z = tunnel+(i-10)*.18;
    ribs.push(hoop(z,1.035));
    if (i < 20) ribs.push(hoop(z+.09,1.003));
    b.skin([hoop(z-.023,1.026),hoop(z,1.058),hoop(z+.023,1.026)],i%10 ? 0x326ea6 : gold,undefined,false);
  }
  b.skin(ribs,blue,undefined,false);
  b.skin([hoop(tunnel-1.8,.972),hoop(tunnel+1.8,.972)],navy,undefined,false,true);
  for (const s of [-1,1]) {
    const end = tunnel+s*1.8;
    b.skin([hoop(end-s*.115,1.059),hoop(end,1.068),hoop(end+s*.04,1.023),
      hoop(end,.959),hoop(end-s*.115,.954)],gold,undefined,false,s < 0);
    for (const i of [-1,1]) {
      b.box(.32,.179,.44,x+i*1.107,base+.071,end-s*.29,navy);
      b.box(.34,.021,.117,x+i*1.107,base+.167,end-s*.29,steel);
    }
    solid(x+s*1.026,tunnel,0,.064,1.84,base,1.66);
  }
  const roof = solid(x,tunnel,0,1,1.84,base,1.99);
  roof.minY = base+1.843;

  // Two textured rubber faces, slatted for grip. The metal rim and
  // the collision slope share the same ridge and contact ends.
  const peak = yAt(x,ramp)+rise;
  const top = z => peak - Math.min(1,Math.abs(z-ramp)/length)*(rise-.032);
  approaches(b,x,ramp,top,half,length);
  for (const s of [-1,1]) for (const i of [-1,1]) {
    const rail = x+i*half;
    b.rod([rail,top(ramp+s*1.52)-.048,ramp+s*1.52],[rail,top(ramp)-rise,ramp],.026,sleeve);
  }
  b.rod([x-half-.068,peak-.014,ramp],[x+half+.068,peak-.014,ramp],.044,steel,undefined,12);
  return support(kit,x,ramp,half,length,peak-rise,peak,top);
}

function slalom({b,solid,yAt,a:{x,weave}}) {
  let last;
  for (let i=0;i<weave.count;i++) {
    const z=weave.z-i*weave.gap, y=yAt(x,z);
    const foot = [x,y+.018,z];
    if (last) b.rod(last,foot,.022,steel,undefined,4);
    last=foot;
    const toe = x+(i%2 ? -.56 : .56);
    b.box(.61,.036,.079,(x+toe)/2,y+.014,z,navy);
    b.rod([x,y-.04,z],[x,y+.14,z],.057,steel);
    b.rod(foot,[x,y+1.23,z],.039,white,undefined,10);
    for(let j=0;j<3;j++) {
      const r=y+.14+j*.397;
      b.rod([x,r,z],[x,r+.242,z],.04,i%2 ? gold : blue,undefined,10);
    }
    b.rod([x,y+1.21,z],[x,y+1.25,z],.047,navy,undefined,10);
    // A narrow pole can cross the middle of the chase lens on every
    // turn. It blocks paws, but the camera needn't spring forward.
    solid(x,z,0,.042,.042,y,1.25).dogLog=true;
  }
}

// The striped vinyl ring and the space to jump through share the same
// inner radius. Separate lower and upper spans keep the middle open.
function tireJump({b,solid,yAt,a:{back:x,tire:{z,radius,base}}}) {
  const floor=yAt(x,z), mid=floor+base+radius, tube=.092;
  const outside=radius+2*tube;
  const row=(i,r) => {
    const angle=i*Math.PI/24;
    return Array.from({length:12},(_,k)=>{
      const a=k*Math.PI/6, d=radius+tube+r*Math.cos(a);
      return [x+Math.cos(angle)*d,mid+Math.sin(angle)*d,z+r*Math.sin(a)];
    });
  };
  for(let i=0;i<48;i++) {
    const band=i%6===0;
    const arc=[row(i,tube),row(i+.48,tube+.006),row(i+1,tube)];
    b.skin(arc,band?white:Math.floor(i/6)%2?gold:blue,undefined,true,true);
  }
  for(const s of [-1,1]) {
    const u=x+s*(outside+.19);
    b.box(.088,mid+outside-floor+.16,.092,u,(floor+mid+outside+.14)/2,z,navy);
    b.box(.138,.078,1.42,u,floor+.023,z,blue);
    b.rod([x+s*(outside-.052),mid,z],[u,mid,z],.031,steel);
    for(const dir of [-1,1]) {
      b.rod([u,floor+.057,z+dir*.6],[u,floor+.51,z],.022,steel);
      b.box(.147,.08,.1,u,floor+.025,z+dir*.68,sleeve);
    }
    solid(u,z,0,.05,.05,floor,mid+outside+.14-floor);
  }
  b.box(2*outside+.49,.094,.108,x,mid+outside+.14,z,navy);
  b.rod([x,mid+outside-.022,z],[x,mid+outside+.14,z],.025,steel);
  // Short chords around the hole, including narrow side sections. A
  // corner of a jump can clip the rim even if the centre clears it.
  // Resolve the flatter central span first. Adjacent narrow boxes
  // otherwise push a dog sideways when it stops against the lower rim.
  for(const i of [0,-3,3,-4,4,-5,5,-6,6]) {
    const u=i*radius/6;
    const half=i===0 ? radius*2.5/6 : Math.abs(i)===6 ? .13 : radius/12;
    const opening=Math.sqrt(Math.max(0,radius*radius-(i ? u : .32)**2));
    const reach=Math.sqrt(outside*outside-u*u);
    const lower=solid(x+u,z,0,half,tube,floor,mid-opening-floor);
    const upper=solid(x+u,z,0,half,tube,floor,mid+reach-floor);
    lower.minY=mid-reach;
    upper.minY=mid+opening;
    lower.dogLog=upper.dogLog=true;
  }
}

function dogWalk(kit) {
  const {a:{back:x,walk:{z,half,flat,run,rise}},b,yAt}=kit;
  const y=yAt(x,z), deck=y+rise;
  const north=yAt(x,z-flat-run), south=yAt(x,z+flat+run);
  const top=v => {
    const t=Math.min(1,Math.max(0,(Math.abs(v-z)-flat)/run));
    return deck+((v<z ? north : south)+.034-deck)*t;
  };
  b.box(2*half,.087,flat*2,x,deck-.044,z,blue);
  approaches(b,x,z,top,half,run,flat);
  for(const s of [-1,1]) {
    b.box(.067,.11,flat*2,x+s*half,deck-.036,z,steel);
    const knee = z+s*(flat-.13);
    for(const i of [-1,1]) {
      const u=x+i*(half-.085), foot=x+i*(half+.16);
      b.rod([foot,y-.081,knee],[u,deck-.082,knee],.051,navy);
      b.rod([foot,y+.078,knee],[u,deck-.065,knee-s*.8],.023,sleeve);
      b.box(.176,.087,.41,foot,y+.01,knee,navy);
    }
    b.rod([x-half,deck-.094,knee],[x+half,deck-.094,knee],.046,steel);
  }
  return support(kit,x,z,half,flat+run,Math.min(north,south),deck,top);
}

function pauseTable(kit) {
  const {a:{back:x,table:{z,half,rise}},b,yAt}=kit;
  const y=yAt(x,z), top=y+rise;
  b.box(2*half,.086,2*half,x,top-.043,z,navy);
  b.box(2*half-.02,.029,2*half-.02,x,top-.012,z,gold);
  b.box(2*half-.19,.026,2*half-.19,x,top-.006,z,blue);
  for (const i of [-1,1]) for (const j of [-1,1]) {
    const u=x+i*(half-.092), v=z+j*(half-.092);
    b.rod([u,y-.036,v],[u,top-.07,v],.055,steel);
    b.rod([u,y-.045,v],[u,y+.07,v],.068,sleeve);
  }
  return support(kit,x,z,half,half,y,top,()=>top);
}

// A pivot rather than a pre-timed animation. Paws on the approach
// hold it down. Beyond the fulcrum the far contact drops onto its stop.
// The counterweight resets the board once the player has walked clear.
function seesaw(kit) {
  const {a:{back:x,seesaw:{z,half,length,rise}},b,group,trim,yAt}=kit;
  const y=yAt(x,z), pivot=y+rise;
  const lo=Math.asin((yAt(x,z-length)+.047-pivot)/length);
  const hi=Math.asin((pivot-yAt(x,z+length)-.047)/length);
  for(const s of [-1,1]) {
    const u=x+(half+.042)*s;
    b.box(.121,.09,1.36,u,y+.018,z,navy);
    for(const i of [-1,1]) b.rod([u,y+.043,z+i*.584],[u,pivot-.104,z],.047,blue);
  }
  b.rod([x-half-.142,pivot-.103,z],[x+half+.142,pivot-.103,z],.062,steel,undefined,12);
  const frame=metalwork();
  frame.box(2*half,.077,2*length,0,-.061,0,navy);
  frame.box(2*half,.028,2*length-1.94,0,-.014,0,blue);
  for(const s of [-1,1]) {
    frame.box(2*half,.028,.97,0,-.014,s*(length-.485),gold);
    frame.box(.043,.078,2*length,s*(half-.014),-.047,0,steel);
    frame.box(half*1.28,.058,.122,0,-.122,s*(length-.545),sleeve);
  }
  const beam=new THREE.Mesh(frame.geometry(),trim);
  beam.name='Swift Run seesaw';
  beam.position.set(x,pivot,z);
  beam.castShadow=beam.receiveShadow=true;
  group.add(beam);
  let angle=lo, speed=0;
  beam.rotation.x=angle;
  const surface=v=>pivot-Math.tan(angle)*(v-z);
  const top=support(kit,x,z,half,length,y,pivot+rise+.09,surface);
  function tip(dt,p) {
    if (!(dt>0)) return;
    const loaded = p && Math.abs(p.x-x)<=half && Math.abs(p.z-z)<=length &&
      Math.abs(p.y-surface(p.z))<.145;
    if (!loaded && angle===lo && speed===0) return;
    const lever=loaded ? Math.max(-1,Math.min(1,(p.z-z)/1.3)) : -.22;
    const t=Math.min(.08,dt);
    speed=(speed+lever*10.3*t)*Math.exp(-2.1*t);
    angle+=t*speed;
    if (angle<=lo || angle>=hi) {
      angle=Math.max(lo,Math.min(hi,angle));
      speed=0;
    }
    beam.rotation.x=angle;
    beam.updateMatrixWorld();
  }
  return {tip,top};
}

export function buildAgility(kit) {
  const {a}=kit, ramp=outward(kit);
  slalom(kit);
  tireJump(kit);
  const walk=dogWalk(kit), table=pauseTable(kit), beam=seesaw(kit);
  function top(x,z) {
    if (Math.abs(x-a.x)<=a.half) return ramp(x,z);
    if (Math.abs(x-a.back)>a.table.half) return -Infinity;
    return Math.max(walk(x,z),table(x,z),beam.top(x,z));
  }
  return {top,tip:beam.tip};
}
