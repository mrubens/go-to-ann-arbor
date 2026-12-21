// A trailhead map drawn from the same lines as the playable course.
import { print } from './metalwork.js';
import { timber, ink } from './park-model.js';
import { BANDEMER, BOARD, TEES, distance, feet } from './bandemer-site.js';

const pine = '#173f35', paper = '#fff6df';
const color = i => '#' + TEES[i].color.toString(16);

function guide(ctx, w, h) {
  const fill = (x, y, a, b, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, a, b); };
  const dot = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
  const type = (t, x, y, width, height, c = pine) => print(ctx, t, x, y, width, height, c);
  fill(0, 0, w, h, paper);
  fill(0, 0, 444, h, '#9db987');
  // As you look from the lot, the river runs along the left.
  const project = ([x,z]) => [290 - (x - 300) + .53 * (z + 2373), 461 - .53 * (x - 300) - (z + 2373)];
  const line = (arr, width, c) => {
    ctx.beginPath();
    for (const p of arr) ctx.lineTo(...project(p));
    ctx.strokeStyle = c; ctx.lineWidth = width; ctx.stroke();
  };
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, 444, h); ctx.clip();
  ctx.lineCap = ctx.lineJoin = 'round';
  line([[259,-2527],[494,-2402],[549,-2278],[554,-2199],[496,-2075],[413,-1972]],62,'#6aa7ae');
  line([[294,-2400],[274,-2350],[303,-2285],[307,-2242],[330,-2200],[333,-2140],[317,-2078],[351,-2012]],6,paper);
  line([[287,-2371],[334,-2365],[400,-2367],[500,-2300],[515,-2247],[510,-2170],[460,-2092],[433,-2055],[368,-1972]],4,'#5f7956');
  for (const hole of BANDEMER) {
    for (const t of hole.tees) line([t,hole.pin],14,'#d3ce91');
    for (const [i,t] of hole.tees.entries()) dot(...project(t),4.8,color(i));
    dot(...project(hole.pin),6.5,pine);
    dot(...project(hole.pin),4,'#ffcd39');
  }
  for (const hole of BANDEMER) {
    const [x,z] = project(hole.pin), [a,b] = project(hole.tees[2]);
    type(hole.number, x * .68 + a * .32, z * .68 + b * .32, 14, 19);
  }
  const [x,y] = project(BOARD);
  dot(x,y,9,pine); dot(x,y,5,'#ffcd39');
  type('YOU ARE HERE',x-89,y+2,139,16);
  type('ARGO POND',85,39,124,17);
  ctx.restore();
  fill(444,0,w-444,145,pine);
  type('B A N D E M E R   P A R K',730,39,439,32,paper);
  type('DISC GOLF',730,99,439,53,paper);
  type('9 HOLES    /    PAR 27',728,190,420,33);
  const names = ['Recreational','Intermediate','Advanced'];
  for (let i = 0; i < TEES.length; i++) {
    const cy = 262+i*57;
    fill(510,cy-16,36,36,pine); fill(513,cy-13,30,30,color(i));
    type(names[i],679,cy,215,25);
    const length = BANDEMER.reduce((n,h) => n + distance(h.pin,h.tees[i]),0);
    type(feet(length).toLocaleString('en-US')+' ft',885,cy,112,24);
  }
  fill(508,419,437,3,'#91a68c');
  type('ANN ARBOR   •   PARKS & RECREATION',728,457,428,20);
}

export function courseSigns(site) {
  const map = site.art.tile(1024,512,guide);
  const numbers = BANDEMER.map(h => site.art.tile(112,128,(ctx,w,d) => {
    ctx.fillStyle = '#f3f1e9'; ctx.fillRect(0,0,w,d);
    print(ctx,h.number,w/2,d/2,53,83,'#202932');
  }));
  const tees = TEES.map((_,i) => BANDEMER.map(h => site.art.tile(112,128,(ctx,w,d) => {
    const dark = i === 1 ? pine : paper;
    ctx.fillStyle = color(i); ctx.fillRect(0,0,w,d);
    print(ctx,h.number,w/2,42,43,59,dark);
    print(ctx,feet(distance(h.tees[i],h.pin))+' FT',w/2,97,78,17,dark);
  })));
  const r = site.frame(...BOARD,2.39);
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
  return { numbers, tees };
}
