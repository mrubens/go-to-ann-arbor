import { parkModel, timber, ink, stone } from './park-model.js';
import { BASKET, teeAngle } from './disc-golf-courses.js';
import { courseSigns } from './disc-golf-signs.js';

const zinc = { rough: .44, metal: .49 };
const grey = 0xc9cccb, shadow = 0x888f8e;
const tau = 2 * Math.PI;
const polar = (a, r, h) => [Math.cos(a) * r, h, Math.sin(a) * r];

// A thin loop of zinc wire. Alternating the plane of the links leaves
// light between them while keeping each link down to four quads.
function chain(r, angle, outer, top) {
  const n = 14;
  const at = k => polar(angle, .097+(outer ? .161 : .057)*(Math.max(0,k)/n)**.79, .746+(top-.746)*k/n);
  for (let i=0; i<n; i++) {
    const twist = angle*1.5 + (i%2)*Math.PI/2;
    const p = (h,w) => {
      const [x,y,z] = at(i+h);
      return [x+Math.cos(twist)*w, y, z+Math.sin(twist)*w];
    };
    const ring = (w,low,high) => [p(low,-w),p(low,w),p(high,w),p(high,-w)];
    const a = ring(.011,-.075,1.075), b = ring(.0065,.055,.945);
    for (let j=0; j<4; j++) {
      const k = (j+1)%4;
      r.face(a[j],a[k],b[k],b[j],j%2 ? grey : 0xabb2b0,zinc);
    }
  }
}

// Bare patches from foot traffic. Vary the outline with the spot.
const worn = seed => a => .96+.12*Math.cos(3*a+seed)+.08*Math.sin(5*a-seed)+.055*Math.cos(11*a+seed);

function basket(site, hole, badge) {
  const { floor, rim, tray, top, chains } = BASKET;
  const r = site.frame(...hole.pin, teeAngle(hole.tees[0], hole.pin));
  r.circle(0, 0, 1.26, 0x74694b, .012, 0, .93, worn(hole.number));
  r.rod([0,-.14,0],[0,.085,0],.094,0x938e80,stone,10);
  r.rod([0,0,0],[0,top+.086,0],.03,grey,zinc,10);
  r.rod([0,.85,0],[0,top-.045,0],.032,0xff4515);
  r.rod([0,top-.047,0],[0,top+.06,0],.044,shadow,zinc);
  // Hoop wire, spokes and a pair of concentric curtains of chain. The
  // inner chains hang straighter.
  const wire = (a,b,radius = .0065,c = grey) => r.rod(a,b,radius,c,zinc,4);
  for (const [rad,h,width] of [[tray,rim,.012],[tray-.027,floor,.01],[tray-.014,.712,.006],
    [.185,floor,.007],[chains,top,.011],[.155,top,.006],[.099,.746,.009]]) {
    for (let i=0; i<24; i++) wire(polar(i*tau/24,rad,h),polar((i+1)*tau/24,rad,h),width);
  }
  for (let i=0; i<16; i++) {
    const a = tau*i/16;
    wire(polar(a,tray,rim),polar(a,tray-.027,floor));
    wire(polar(a,tray-.027,floor),[0,floor,0]);
    wire(polar(a,chains,top),[0,top,0]);
    chain(r,a,true,top);
    if (i%2) chain(r,a+.18,false,top);
  }
  const tag = top+.149;
  r.rod([0,tag,-.017],[0,tag,.017],.117,0xf4f1ef,zinc,24);
  for (const s of [-1,1]) {
    const p = (x,y) => [s*x,tag+y,s*.021];
    r.face(p(-.063,-.073),p(.063,-.073),p(.063,.073),p(-.063,.073),0xffffff,ink,badge);
  }
  r.solid(0,0,.18,.18,-.1,tag+.117);
  r.solid(0,0,.58,.58,floor,top);
}

function pad(site, data, tint, sign) {
  const [x,z,w,d,a] = data;
  const r = site.frame(x,z,a);
  // A broom-finished concrete slab with a darker reveal and a worn
  // landing just beyond the front edge. Follow the grade at both ends.
  r.circle(0,-1.23,1.09,0x7d7050,.011,0,1.27,worn(x));
  r.pad(w+.09,d+.09,0x746d5f,0,0,.021);
  r.pad(w,d,0xb3afa1,0,0,.04);
  r.pad(w-.07,.074,tint,0,-d/2+.08,.046);
  const u = -1.32, v = -1.38, y = r.level(u,v);
  r.box(.15,1.24,.14,u,y+.45,v,0x745137,timber);
  r.box(.152,.081,.142,u,y+.67,v,tint);
  r.box(.334,.39,.065,u,y+.924,v+.096,0x453c2e,timber);
  const p = (i,j) => [u+i*.15,y+.924+j*.177,v+.131];
  r.face(p(-1,-1),p(1,-1),p(1,1),p(-1,1),tint,ink,sign);
  r.solid(u,v,.15,.16,y-.08,y+1.14);
}

export function buildDiscCourse(group, colliders, course) {
  const site = parkModel(group,colliders,course.name,1024);
  const signs = courseSigns(site,course);
  site.flush('course map',130);
  for (const [i,hole] of course.holes.entries()) {
    for (const [j,t] of hole.pads.entries()) pad(site,t.geometry,t.color,signs.tees[i][j]);
    basket(site,hole,signs.numbers[i]);
    site.flush('disc golf ' + hole.number,145);
  }
  if (course.practice) {
    basket(site,course.practice,signs.practice);
    // Small worn patches instead of concrete in the putting area.
    for (const [i,t] of course.practice.tees.entries()) {
      site.frame(...t).circle(0,0,.42,0x8b8050,.012,0,1.43,worn(i));
    }
    site.flush('practice basket',110);
  }
}
