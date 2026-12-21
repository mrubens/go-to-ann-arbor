import { parkModel, grade, stone, timber, paint } from './park-model.js';
import { both, tau, bend, oval, approach, flume, boulder, rubber, fir, lime, amber, moss, ninebark } from './park-play-tools.js';
import { riverPlay,bridgePlay,rotaryPlay,playMats } from './gallup-site.js';
import { rotaryPlayground,turtle } from './gallup-rotary.js';
import { rotaryRides,roundSwing } from './gallup-rides.js';

function mats(site,start,end) {
  for(const [x,z,w,d,a,c] of playMats.slice(start,end)) {
    const r=site.frame(x,z,a);
    r.circle(0,0,w+.206,0x897e6a,.023,w,d/w);
    r.circle(0,0,w,c,.031+(x%1)*.007,0,d/w);
  }
}

function frog(site,r) {
  const pea=0x799745;
  oval(site,r,[.19,.43,0],.746,.43,.655,pea,stone);
  oval(site,r,[-.361,.626,0],.584,.35,.631,moss,stone);
  oval(site,r,[-.498,.455,0],.426,.226,.549,0xb4b264,stone);
  for(const s of both) {
    oval(site,r,[-.547,.869,.419*s],.19,.228,.193,lime,stone);
    oval(site,r,[-.681,.908,.482*s],.08,.115,.121,0xc39c48);
    oval(site,r,[-.749,.918,.498*s],.035,.061,.085,0x292721);
    oval(site,r,[.466,.28,.583*s],.577,.257,.285,pea,stone);
    bend(r,[[-.228,.455,.622*s],[-.46,.125,.762*s],[-.776,.096,.698*s]],.116,pea,stone);
    for(let i=-1;i<=1;i++) {
      const p=[-.998,.083,.7*s+i*.152];
      r.rod([-.717,.076,.69*s],p,.038,pea,stone);
      oval(site,r,p,.075,.046,.07,pea,stone,7,4);
    }
  }
  bend(r,[[-.724,.54,-.492],[-.907,.508,-.24],[-.946,.503,0],[-.907,.508,.24],[-.724,.54,.492]],.018,fir);
  r.walk(1.03,(x,z)=>{
    const d=x*x+z*z/.643;
    return d<1 ? .253+.635*Math.sqrt(1-d) : -Infinity;
  });
}

// The low ship, waterfall slide, frog, kayak, tire swing and turtle sand
// pit are landmarks of the river-themed playground by the rental desk.
function ship(site,r) {
  const blue=0x315d88,rail=0xd8b357,deck=.848;
  const hull=[[-2.11,.744],[-1.23,1.116],[1.388,1.116],[2.291,.76],[3.136,.078]];
  for(const s of both) {
    for(let i=1;i<hull.length;i++) {
      const [a,b]=hull[i-1],[c,d]=hull[i];
      const p=t=>[a+(c-a)*t,(b+(d-b)*t)*s];
      for(let k=0;k<4;k++) {
        const y=k*.22,h=y+.221;
        const point=(t,height)=>{
          const [x,z]=p(t);
          return [x,height-.036,z*(height*.31+.735)];
        };
        r.face(point(0,y),point(1,y),point(1,h),point(0,h),k===3?0xe7cb82:k===2?0x396e90:blue);
      }
      r.face([a,deck,0],[a,deck,b*s],[c,deck,d*s],[c,deck,0],0x98643d,timber);
      if(s===1 && i===2) continue;
      r.rod([a,deck,b*s],[a,1.427,b*s],.046,blue);
      for(const y of [1.076,1.427]) r.rod([a,y,b*s],[c,y,d*s],.036,rail);
    }
    for(const x of [-1.09,-.44,.21,.86]) r.rod([x,.516,1.006*s],[x,.516,1.048*s],.116,0x273840,paint,14);
  }
  r.rod([3.136,.14,0],[3.136,1.46,0],.11,blue);
  r.rod([1.33,.84,-.324],[1.33,3.376,-.324],.088,ninebark,timber);
  r.rod([1.33,3.3,-.324],[1.33,3.463,-.324],.122,rail);
  r.triangle([1.35,3.263,-.324],[1.35,2.827,-.324],[2.204,3.08,-.258],0xbc4937);
  r.rod([1.262,1.388,-.325],[1.064,1.388,-.325],.089,ninebark);
  for(let i=0;i<10;i++) {
    const p=j=>[1.063,1.388+.257*Math.cos(tau*j/10),-.325+.257*Math.sin(tau*j/10)];
    r.rod(p(i),p(i+1),.023,ninebark);
    r.rod([1.063,1.388,-.325],p(i),.014,rail);
  }
  approach(r,-2.11,0,-2.23,1.21,deck,blue,0,5);
  r.walk(3.17,(x,z,feet)=>{
    if (feet<deck-.46) return -Infinity;
    for(let j=1;j<hull.length;j++) {
      const [a,b]=hull[j-1],[c,d]=hull[j];
      if(x>=a && x<c && Math.abs(z)<b+(d-b)*(x-a)/(c-a)) return deck;
    }
    return -Infinity;
  });
  r.solid(1.33,-.324,.137,.137,deck,3.3);
  const [x,,z]=r.point(0,0,1.09);
  approach(site.frame(x,z,r.a+Math.PI/2,r.y),0,0,2.55,.848,deck,blue,0,0,false);
}

function riverWorld(site) {
  const r=site.frame(4013.2,269.52,.694);
  mats(site,8,10);
  ship(site,r);
  frog(site,site.frame(4008.55,270.02,-.251));
  r.circle(-4.956,-2.952,1.19,0x71a5a5,.045);
  r.circle(-4.956,-2.952,1.631,0x8bbfb4,.047,1.53);
  const falls=site.frame(4017.718,270.944,1.166);
  falls.box(1.56,.145,1.81,0,1.249,0,ninebark,timber);
  falls.walk(1.21,(x,z,feet)=>feet>.86 && Math.abs(x)<.78 && Math.abs(z)<.905 ? 1.321 : -Infinity);
  for(const s of both) for(const t of both) {
    falls.rod([s*.689,-.18,t*.816],[s*.689,2.232,t*.816],.087,0x436665);
    if (s===1) falls.rod([-.689,2.039,t*.816],[.689,2.039,t*.816],.046,amber);
  }
  approach(falls,-.78,0,-2.01,1.192,1.32,0x436665,-.032,7);
  flume(falls,t=>[.743+t*3.52,.196*Math.sin(t*5.8)],1.223,0x2c82ac,1.328);
  for(let i=0;i<5;i++) boulder(site,falls,-1.38+i*.566,-1.561-.457*Math.sin(i*.61),.584,.519+.264*Math.sin(i*.742),i);
  const sand=site.frame(4025.136,275.24,.19);
  sand.circle(0,0,4.192,0xd5bd94,.041,0,.67);
  turtle(site,site.frame(4026.64,275.26,-2.86));
  const canoe=site.frame(4011.1,264.636,.35);
  oval(site,canoe,[0,.23,0],1.688,.326,.426,0xdd7930);
  oval(site,canoe,[0,.467,0],.67,.127,.304,0x293934);
  canoe.walk(1.71,(x,z)=>x*x/2.84+z*z/.181<1 ? .499 : -Infinity);
}

// The smaller play lot at the south landing of the vehicle bridge.
function southLanding(site) {
  mats(site,10,11);
  const r=site.frame(3833.2,484.74,.65),h=1.37;
  r.box(2.334,.16,2.13,0,h-.08,0,ninebark,timber);
  r.walk(1.605,(x,z,feet)=>feet>h-.46 && Math.abs(x)<1.169 && Math.abs(z)<1.065 ? h : -Infinity);
  approach(r,-1.166,0,-2.583,1.092,h,fir,0,8);
  flume(r,t=>[1.167+3.286*t,-.414-1.067*t*t],.8,0xd08a2d,h);
  flume(r,t=>[1.167+3.286*t,.507+.628*t*t],.763,0xe8b54c,h);
  for(const s of both) {
    for(const t of both){
      r.rod([1.097*s,-.17,1.047*t],[1.097*s,3.21,1.047*t],.068,fir);
      r.solid(1.097*s,1.047*t,.135,.135,-.17,3.21);
    }
    r.rod([-1.091,2.176,s*1.04],[1.091,2.176,s*1.04],.048,fir);
    for(let j=-5;j<=5;j++) r.rod([.179*j,h,s*1.04],[.179*j,2.176,s*1.04],.022,0x9c513e);
    r.face([-1.313,3.081,1.273*s],[1.313,3.081,1.273*s],[1.313,3.751,0],[-1.313,3.751,0],0x905043);
    r.triangle([1.29*s,3.081,-1.271],[1.29*s,3.081,1.271],[1.29*s,3.742,0],0xb97542,timber);
  }
  for(let i=0;i<6;i++) boulder(site,r,-3.8+i*1.185,2.378+.321*Math.sin(i*.98),.53,.302+.214*Math.sin(i*.73),i);
}

export function gallupPlay(group,colliders,areas,chain,pivot) {
  const site=parkModel(group,colliders,'Gallup playground');
  const swings=[];
  let rotary;
  if(areas.has(bridgePlay)) {
    southLanding(site);
    site.flush('south landing',236);
  }
  if(areas.has(riverPlay)) {
    riverWorld(site);
    swings.push(roundSwing(group,site.frame(4006.13,263.716,.71),chain,pivot,true));
    site.flush('river world',245);
  }
  if(areas.has(rotaryPlay)) {
    // Local paths loop around the existing tree islands. The regional
    // trails and parking lot belong to the normal city layers.
    const ground=site.frame(4500,660);
    for(const line of [
      [[-16.8,15.27],[-10.45,14.914],[-7.19,11.658],[-6.738,6.19],[-8.548,.608],[-5.34,-1.829],[1.656,-3.222],[9.164,-3.002]],
      [[-10.45,14.914],[-6.1,16.5],[-2.5,12],[2.825,11.53],[6.364,16.985]],
      [[3.632,11.715],[8.464,10.15],[13.163,4.671],[22.796,2.07],[32.6,4.5],[40.47,13.137]],
      [[30.354,3.502],[36.217,1.34],[46.22,-3.516],[55.861,-6.264],[59.462,-12.09],[57.907,-17.096],[52.547,-18.777],[48.725,-15.262]],
      [[38.734,11.035],[46.364,7.49],[54.273,1.398],[63.818,-1.812]]
    ]) ground.path(line,1.918,0xb9b2a1);
    mats(site,0,8);
    rotaryPlayground(site);
    rotary=rotaryRides(group,site,chain,pivot);
    swings.push(rotary.swing);
    site.flush('Rotary Centennial',295);
  }
  function top(x,z,y) {
    if(x<3812 || x>4565 || z<252 || z>689) return -Infinity;
    return site.top(x,z,y);
  }
  // The dog's chase camera sits low enough to go through the stairs.
  // Follow the sightline back to the player and clear the first lip.
  // Allow a dog under the nest to keep looking through the supports.
  function view(p,eye,look) {
    if(!((p.x>3815 && p.x<3851 && p.z>468 && p.z<497) ||
      (p.x>3996 && p.x<4036 && p.z>253 && p.z<289) ||
      (p.x>4485 && p.x<4563 && p.z>633 && p.z<687))) return;
    const neck=p.y+.42;
    let height=eye.y;
    for(let i=2;i<=12;i++) {
      const t=i/12,x=p.x+(eye.x-p.x)*t,z=p.z+(eye.z-p.z)*t;
      const h=top(x,z,p.y+1.35);
      if (h===-Infinity) continue;
      height=Math.max(height,neck+(grade(x,z)+h+.18-neck)/t);
    }
    if(height>eye.y) {
      const k=Math.min(1,(height-eye.y)*.74);
      eye.y=Math.max(eye.y,Math.min(height,p.y+3.65));
      look.x+=(p.x-look.x)*k;
      look.z+=(p.z-look.z)*k;
    }
  }
  return {swings,top,view,update:rotary?.update};
}
