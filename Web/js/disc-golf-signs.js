// A trailhead map drawn from the same lines as the playable course.
import { print } from './metalwork.js';
import { timber, ink } from './park-model.js';
import { bandemer, teeColors, distance, feet } from './disc-golf-courses.js';

const pine = '#173f35', paper = '#fff6df';
const color = n => '#' + n.toString(16).padStart(6,'0');

function guide(ctx, w, h, course) {
  const north = course === bandemer;
  const fill = (x, y, a, b, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, a, b); };
  const dot = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
  const type = (t, x, y, width, height, c = pine) => print(ctx, t, x, y, width, height, c);
  fill(0, 0, w, h, paper);
  fill(0, 0, 444, h, '#9db987');
  // As you look from the lot, the river runs along the left.
  const project = north ? ([x,z]) => [290 - (x - 300) + .53 * (z + 2373), 461 - .53 * (x - 300) - (z + 2373)] :
    ([x,z]) => [225+1.34*(x-3090),68+1.34*(z-4400)];
  const line = (arr, width, c) => {
    ctx.beginPath();
    for (const p of arr) ctx.lineTo(...project(p));
    ctx.strokeStyle = c; ctx.lineWidth = width; ctx.stroke();
  };
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, 444, h); ctx.clip();
  ctx.lineCap = ctx.lineJoin = 'round';
  if (north) {
    line([[259,-2527],[494,-2402],[549,-2278],[554,-2199],[496,-2075],[413,-1972]],62,'#6aa7ae');
    line([[294,-2400],[274,-2350],[303,-2285],[307,-2242],[330,-2200],[333,-2140],[317,-2078],[351,-2012]],6,paper);
    line([[287,-2371],[334,-2365],[400,-2367],[500,-2300],[515,-2247],[510,-2170],[460,-2092],[433,-2055],[368,-1972]],4,'#5f7956');
  } else {
    // Pond, the path to the I-94 footbridge, and the highway to the south.
    line([[2938,4340],[2983,4315],[3069,4319],[3103,4298]],114,'#619ca3');
    line([[2898,4425],[2945,4425],[3004,4417],[3052,4420],[3091,4437],[3115,4436],[3133,4426],[3148,4412],[3184,4302]],5,paper);
    line([[3148,4412],[3164,4464],[3171,4518],[3165,4576],[3173,4594],[3200,4615],[3244,4650],[3251,4662],[3219,4740]],5,paper);
    line([[2930,4680],[3060,4702],[3180,4735],[3290,4776]],20,'#83927a');
    line([[2930,4680],[3060,4702],[3180,4735],[3290,4776]],2,paper);
    type('I-94',124,473,64,17);
    type('MALLETS CREEK',127,26,157,16,paper);
  }
  for (const hole of course.holes) {
    for (const {geometry} of hole.pads) line([geometry,hole.pin],14,'#e2d894');
  }
  for (const hole of course.holes) {
    for (const pad of hole.pads) dot(...project(pad.geometry),5,color(pad.color));
    const [x,z] = project(hole.pin), [a,b] = project(hole.tees.at(-1));
    dot(x,z,6.5,pine);
    dot(x,z,4,'#ffcd39');
    type(hole.number, x*.57+a*.43, z*.57+b*.43, hole.number>9 ? 23 : 14, 19);
  }
  if (course.practice) {
    const [x,y] = project(course.practice.pin);
    dot(x,y,6,pine);
    type('PRACTICE',x+56,y,82,14);
  }
  const [x,y] = project(course.board);
  dot(x,y,9,pine); dot(x,y,5,'#ffcd39');
  type('YOU ARE HERE',x-89,y+(north ? 2 : -19),139,16);
  if (north) type('ARGO POND',85,39,124,17);
  ctx.restore();
  fill(444,0,w-444,145,pine);
  type(course.name.toUpperCase(),730,39,439,32,paper);
  type('DISC GOLF',730,99,439,53,paper);
  type(course.holes.length+' HOLES    /    PAR '+3*course.holes.length,728,190,420,33);
  const names = north ? ['Recreational','Intermediate','Advanced'] : ['Short','Long','Shared pad'];
  for (let i=0; i<names.length; i++) {
    const cy = 262+i*57;
    fill(510,cy-16,36,36,pine); fill(513,cy-13,30,30,color(teeColors[i].color));
    type(names[i],679,cy,215,25);
    if (i < course.tees.length) {
      const length = course.holes.reduce((n,h) => n+distance(h.pin,h.tees[i]),0);
      type(feet(length).toLocaleString('en-US')+' ft',885,cy,112,24);
    }
  }
  fill(508,419,437,3,'#91a68c');
  type('ANN ARBOR   •   PARKS & RECREATION',728,457,428,20);
}

export function courseSigns(site,course) {
  const map = site.art.tile(1024,512,(ctx,w,h)=>guide(ctx,w,h,course));
  // Fit 19 badges and 29 tee signs below the map on the same sheet.
  const [width,height] = course === bandemer ? [112,128] : [100,102];
  const tile = draw => site.art.tile(width,height,draw);
  const badge = n => tile((ctx,w,h) => {
    ctx.fillStyle = '#f3f1e9'; ctx.fillRect(0,0,w,h);
    print(ctx,n,w/2,h/2,w*.72,h*.69,'#202932');
  });
  const numbers = course.holes.map(h=>badge(h.number));
  const practice = course.practice ? badge('P') : null;
  const tees = course.holes.map(h=>h.pads.map(t=>tile((ctx,w,d) => {
    const dark = t.color === course.tees[1].color ? pine : paper;
    ctx.fillStyle = color(t.color); ctx.fillRect(0,0,w,d);
    print(ctx,h.number,w/2,d*.35,w*.64,d*.49,dark);
    print(ctx,t.length+' FT',w/2,d*.81,w*.79,d*.16,dark);
  })));
  const r = site.frame(...course.board,course.angle);
  for (const x of [-1.11,1.11]) {
    r.box(.14,2.42,.143,x,1.03,0,0x775038,timber);
    r.box(.16,.04,.167,x,2.25,0,0x453c32);
  }
  r.box(2.21,1.19,.108,0,1.44,.06,0x583e2d,timber);
  r.face([-1.016,.936,.12],[1.016,.936,.12],[1.016,1.944,.12],[-1.016,1.944,.12],0xffffff,ink,map);
  for (const y of [.899,1.982]) r.box(2.24,.07,.035,0,y,.117,0x946c4b,timber);
  r.box(2.55,.095,.45,0,2.11,0,0x694831,timber);
  r.box(2.61,.046,.51,0,2.17,0,0x25483d);
  r.solid(0,0,2.36,.24,-.05,2.16);
  return { numbers, tees, practice };
}
