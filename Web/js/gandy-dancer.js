// The old Michigan Central depot. The long wall follows the Michigan
// Line. Positive v faces Depot Street. The two ends of the surveyed
// platform wall give a better bearing than a box around the outbuildings.
import { groundHeight } from './terrain.js';
import { LIFT } from './ground-lifts.js';
import { depotWall, depotPlan as plan } from './gandy-site.js';

const { tx, tz } = depotWall;
const granite = [[.56,.51,.46], [.62,.56,.48], [.49,.46,.45], [.48,.42,.39], [.64,.59,.54], [.54,.51,.49]];
const red = [.49,.25,.18], russet = [.63,.36,.26], buff = [.74,.62,.49], mortar = [.37,.33,.3];
const slate = [.25,.265,.29], lead = [.37,.39,.4], wood = [.23,.135,.105], iron = [.14,.145,.14];
const glass = [.18,.23,.27], brass = [.86,.66,.35], pine = [.07,.24,.205], glow = [1,.78,.47];

export function buildGandyDancer(B, T, s, polyCollider) {
  const g = groundHeight(...plan(46.4, 5)) + LIFT.lawn;
  const edge = { ...depotWall, nx: -tz, nz: tx };
  const P = (u, y, v) => [edge.ax + tx * u - tz * v, g + y, edge.az + tz * u + tx * v];
  const box = (l, r, b, t, lo, hi, col, mat) => T.ebox(edge, l, r, g + b, g + t, lo, hi, col, mat);
  const face = (l, r, b, t, v, col, mat = B.stone) =>
    B.quad(mat, P(l,b,v), P(r,b,v), P(r,t,v), P(l,t,v), col);
  const colliders = [];
  const block = (l, r, lo, hi, y, roof, base = -2) => {
    colliders.push(polyCollider([plan(l,lo), plan(r,lo), plan(r,hi), plan(l,hi)],
      g + base, g + y, roof ? { roofs: [roof] } : {}));
  };

  // Offset courses of fieldstone, tighter at the plinth. Use the shop
  // masonry for its close-up grain, then vary the larger individual stones.
  let seed = 1886;
  const pick = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  function courses(l, r, bottom, top, v, dir = 1) {
    const n = Math.ceil((top - bottom) / .43), h = (top - bottom) / n;
    for (let i = 0; i < n; ++i) {
      const y = bottom + i * h;
      for (let u = l; u < r;) {
        let end = u + .53 + .6 * pick();
        if (end + .27 > r) end = r;
        const col = granite[Math.floor(pick() * granite.length)];
        face(u + .012, end - .012, y + .011, y + h - .011, v + dir * (.016 + pick() * .025), col, B.rock);
        u = end;
      }
    }
  }

  // Draw and register each roof from the same ridge, eaves and pitch.
  function hip(l, r, lo, hi, eaves, rise, over = .54) {
    const a = l - over, b = r + over, c = lo - over, d = hi + over;
    const mid = (lo + hi) / 2, h = (d - c) / 2, peak = eaves + rise;
    const [cx, cz] = plan((l + r) / 2, mid);
    const roof = { type: 'hip', cx, cz, ax: tx, az: tz, bx: -tz, bz: tx,
      ha: (b - a) / 2, hb: h, top: g + eaves, rh: rise };
    block(l, r, lo, hi, peak, roof);
    box(a, b, eaves - .19, eaves, c, d, wood);
    const left = P(a+h,peak,mid), right = P(b-h,peak,mid);
    for (const v of [c,d]) {
      B.quad(B.stone, P(a,eaves,v), P(b,eaves,v), right, left, slate);
      // Fine overlapping courses of slate and lead flashing at the hip.
      for (let y = .26; y < rise; y += .26) {
        const t = y / rise, u = h * t, z = v + (mid - v) * t;
        const step = (mid - v) * .018 / rise;
        B.quad(B.stone, P(a+u,eaves+y+.012,z), P(b-u,eaves+y+.012,z),
          P(b-u,eaves+y+.03,z+step), P(a+u,eaves+y+.03,z+step), iron);
      }
      for (const [x, end, sign] of [[a,left,1], [b,right,-1]]) {
        B.quad(B.stone, P(x,eaves+.02,v), P(x+sign*.12,eaves+.02,v),
          P(x+sign*(h+.12),peak+.02,mid), [end[0],end[1]+.02,end[2]], lead);
      }
    }
    B.tri(B.stone, P(a,eaves,c), P(a,eaves,d), left, slate);
    B.tri(B.stone, P(b,eaves,c), P(b,eaves,d), right, slate);
    box(a+h-.08, b-h+.08, peak-.06, peak+.115, mid-.105, mid+.105, lead);
  }

  function wing(l, r, lo, hi, top, rise) {
    box(l,r,-2,top-.12,lo,hi,mortar,B.rock);
    box(l-.045,r+.045,-1,.66,lo-.07,hi+.07,red,B.rock);
    box(l-.08,r+.08,.6,.76,lo-.1,hi+.1,russet);
    courses(l,r,.76,top-.45,hi);
    box(l-.1,r+.1,top-.46,top-.29,lo-.11,hi+.11,russet);
    box(l-.21,r+.21,top-.31,top-.17,lo-.22,hi+.22,wood);
    hip(l,r,lo,hi,top,rise);
  }
  wing(0,16.6,-10.6,1.6,4.55,3.7);
  wing(16.6,66.8,-11,2.4,6.23,6.73);
  wing(66.8,88.65,-10.6,1.85,5.06,4.31);

  // Sandstone jambs and individual wedge stones around a recessed fanlight.
  // On the entrance arch the soffit runs all the way back to the door.
  function arch(x, v, sill, spring, radius, trim, recess = 0) {
    const l = x - radius, r = x + radius, back = v - recess;
    const at = (a, h, z) => P(x + h * Math.cos(a), spring + h * Math.sin(a), z);
    const count = radius >= 2 ? 21 : 11;
    const side = radius >= 2 ? .21 : .14;
    face(l,r,sill,spring,back+.05,glass,B.glass);
    for (const u of [l-trim, r]) {
      box(u,u+trim,sill,spring,back,v+side,red,B.rock);
      box(u-.07,u+trim+.07,spring-.16,spring,v,v+side+.05,russet);
      box(u-.09,u+trim+.09,spring-.045,spring+.035,v+.03,v+side+.09,buff);
    }
    for (let i = 0; i < count; i++) {
      const a = Math.PI * i / count, b = Math.PI * (i + 1) / count;
      const key = i * 2 + 1 === count, out = radius + trim * (key ? 1.22 : 1);
      const z = v + side + (key ? .065 : 0), c = key ? buff : i % 3 === 0 ? russet : red;
      B.tri(B.glass, P(x,spring,back+.05), at(a,radius,back+.05), at(b,radius,back+.05), glass);
      B.quad(B.stone, at(a,radius,z), at(b,radius,z), at(b,out,z), at(a,out,z), c);
      B.quad(B.stone, at(a,radius,z), at(b,radius,z), at(b,radius,back+.04), at(a,radius,back+.04), wood);
      B.quad(B.stone, at(a,out,z), at(b,out,z), at(b,out,v), at(a,out,v), red);
      if (recess) {
        B.quad(B.rock, at(a,radius,v), at(b,radius,v),
          P(x+radius*Math.cos(b),spring+radius,v), P(x+radius*Math.cos(a),spring+radius,v), granite[2]);
      }
    }
    const n = radius > 2 ? 6 : 3;
    face(l,r,spring-.065,spring+.055,back+.073,wood);
    for (let i = 1; i < n; ++i) {
      const a = i * Math.PI / n, w = .024 / radius;
      B.quad(B.stone, at(a-w,radius,back+.08), at(a+w,radius,back+.08),
        P(x-.02,spring,back+.08), P(x+.02,spring,back+.08), wood);
    }
    const panes = radius > 2 ? 4 : 2;
    for (let i = 0; i <= panes; ++i) {
      const u = l + i * radius * 2 / panes;
      face(u-.04,u+.04,sill,spring,back+.08,wood);
    }
    if (!recess) {
      face(l,r,spring-.52,spring-.46,back+.071,wood);
      box(l-trim-.05,r+trim+.05,sill-.14,sill,v,v+side+.065,russet);
    }
  }

  // The eastern gable shelters a real inset, with solids to either
  // side, overhead and at the door. The western one frames a large window.
  function gable(x, half, v, eave, top, entrance) {
    const a = x - half, b = x + half, lo = -4.3;
    const radius = entrance ? 2.58 : 2.23, spring = entrance ? 2.92 : 3.55;
    const depth = entrance ? 1.14 : 0, back = v - depth;
    const [cx,cz] = plan(x,(lo+v)/2);
    const roof = { cx,cz, type: 'gable', ax: -tz, az: tx, bx: tx, bz: tz,
      ha: (v-lo)/2+.2, hb: half+.24, top: g+eave, rh: top-eave };
    const pier = (left,right) => {
      box(left,right,-1.5,eave,2.35,v,mortar,B.rock);
      courses(left,right,.7,eave,v);
      box(left-.035,right+.035,-1,.7,2.35,v+.085,red,B.rock);
      block(left,right,2.4,v,top,roof);
    };
    if (entrance) {
      pier(a,x-radius);
      pier(x+radius,b);
      box(x-radius,x+radius,-1,eave,2.35,back,wood);
      block(x-radius,x+radius,2.4,back,top,roof);
      block(x-radius,x+radius,back,v,top,roof,spring);
      box(x-radius,x+radius,spring+radius,eave,back,v,mortar,B.rock);
      courses(x-radius,x+radius,spring+radius,eave,v);
    } else pier(a,b);
    box(a,b,6.05,eave,-.3,2.35,granite[2],B.rock);
    B.tri(B.rock, P(a,eave,v), P(b,eave,v), P(x,top,v), granite[1]);
    for (const u of [a,b]) {
      const side = u < x ? -1 : 1;
      B.quad(B.stone, P(u+side*.24,eave,lo), P(u+side*.24,eave,v+.26),
        P(x,top,v+.26), P(x,top,lo), slate);
      // Stepped stone coping above the slate.
      B.quad(B.rock, P(u+side*.24,eave-.31,v+.28), P(u+side*.24,eave+.2,v+.28),
        P(x,top+.23,v+.28), P(x,top-.31,v+.28), red);
      B.quad(B.stone, P(u+side*.24,eave+.2,v-.12), P(u+side*.24,eave+.2,v+.28),
        P(x,top+.23,v+.28), P(x,top+.23,v-.12), russet);
      box(u-.18,u+.18,eave-.54,eave+.23,v-.18,v+.3,red);
      box(u-.25,u+.25,eave+.17,eave+.32,v-.23,v+.37,buff);
    }
    const belt = eave-.53;
    box(a-.09,b+.09,belt-.28,belt,2.35,v+.13,red);
    box(a-.14,b+.14,belt-.05,belt+.08,2.3,v+.22,buff);
    const n = entrance ? 2 : 1;
    for (let j = -n; j <= n; ++j) {
      arch(x + j*1.12,v,belt+.39,belt+1.99-.18*Math.abs(j),.38,.14);
    }
    arch(x,v,entrance ? 0 : 1,spring,radius,.49,depth);
    box(x-.21,x+.21,top-.35,top+.48,v-.11,v+.22,red);
    box(x-.27,x+.27,top+.39,top+.53,v-.17,v+.28,buff);

    if (!entrance) return;
    for (const dir of [-1,1]) {
      const u = x + dir*3.52;
      box(u-.17,u+.17,2.13,2.78,v+.13,v+.47,glow,B.lit);
      for (const h of [2.07,2.76]) box(u-.235,u+.235,h,h+.08,v+.05,v+.52,iron);
      for (const i of [-1,1]) face(u+i*.155-.021,u+i*.155+.021,2.12,2.79,v+.48,iron);
      // Dark oak double doors with brass pulls.
      const d = x + dir*.65;
      face(d-.63,d+.63,.04,2.53,back+.11,wood);
      face(d-.53,d+.53,.58,2.38,back+.14,glass,B.glass);
      const handle = x + dir*.14;
      box(handle-.027,handle+.027,.8,1.34,back+.13,back+.215,brass);
    }
    // Green canvas over the entrance and a gilt pinstripe along the valance.
    B.quad(B.cloth, P(x-2.21,3.35,back+.17), P(x+2.21,3.35,back+.17),
      P(x+2.35,2.9,v+1.32), P(x-2.35,2.9,v+1.32), pine);
    face(x-2.35,x+2.35,2.45,2.9,v+1.32,pine,B.cloth);
    face(x-2.35,x+2.35,2.48,2.51,v+1.34,brass);
    const [sx,sy,sz] = P(x,2.716,v+1.346);
    B.signBands.push({ tenant: 'Gandy Dancer', x:sx, y:sy, z:sz, nx:-tz, nz:tx, width:4.2, height:.35, cloth:true });
    // The map also has a listing for jazz nights. Share the entrance
    // instead of floating its lettering over the western fanlight.
    const j = x + 3.52;
    box(j-.88,j+.88,1.19,1.75,v+.04,v+.12,brass);
    face(j-.85,j+.85,1.22,1.72,v+.131,pine);
    const [jx,jy,jz] = P(j,1.47,v+.14);
    B.signBands.push({ tenant: 'Gandy Dancer Jazz', x:jx, y:jy, z:jz, nx:-tz, nz:tx, width:1.58, height:.24 });
    // Walk from the sidewalk to the door, staying just above the lawn.
    const stone = (u,z) => {
      const [x,w] = plan(u,z);
      return [x,groundHeight(x,w) + LIFT.lawn + LIFT.over,w];
    };
    for (let i = 0; i < 4; ++i) {
      const a = back + i*(7.5-back)/4, b = back + (i+1)*(7.5-back)/4;
      const l = x-radius, r = x+radius;
      B.pave.push(...stone(l,a),...stone(r,a),...stone(l,b),...stone(l,b),...stone(r,a),...stone(r,b));
    }
  }
  gable(24.6,5.25,4.25,6.98,11.9,false);
  gable(46.4,5.83,5.16,7.47,13.23,true);
  for (const u of [32.1,35.28,38.46,54.6,57.85,61.1,64.35]) arch(u,2.4,.92,3.69,1.07,.3);
  for (let i = 0; i < 5; ++i) arch(1.9+i*3.13,1.6,.88,2.83,.84,.23);
  for (let i = 0; i < 6; ++i) arch(68.85+i*3.51,1.85,1.52,3.24,.92,.24);

  // The short walls face the two approaches along Depot. Carry the
  // sandstone courses around each corner and set the sashes into reveals.
  for (const [u,dir] of [[0,-1],[88.65,1]]) {
    const end = (l,r,b,t,d,col,mat = B.stone) => {
      const x = u + dir * d;
      B.quad(mat,P(x,b,l),P(x,b,r),P(x,t,r),P(x,t,l),col);
    };
    for (const v of [-8.15,-4.55,-.95]) {
      const sill = dir < 0 ? 1 : 1.58;
      end(v-1.04,v+1.04,sill-.13,sill+2.5,.05,red,B.rock);
      end(v-.84,v+.84,sill,sill+2.32,.065,glass,B.glass);
      end(v-.04,v+.04,sill,sill+2.32,.085,wood);
      for (const y of [sill+.92,sill+1.77]) end(v-.84,v+.84,y,y+.075,.09,wood);
      for (const y of [sill-.13,sill+2.34]) end(v-1.13,v+1.13,y,y+.15,.11,russet);
    }
  }

  // Eyebrow dormers. Taper the curved roof back into the slate.
  function eyebrow(x) {
    const v = 1.28, y = 7.84;
    const roof = a => P(x + 1.42*Math.cos(a), y + .78*Math.sin(a), v);
    for (let i = 0; i < 12; ++i) {
      const a = i*Math.PI/12, b = (i+1)*Math.PI/12;
      B.tri(B.glass, P(x,y,v), roof(a), roof(b), glass);
      B.quad(B.stone, roof(a), roof(b), P(x+1.42*Math.cos(b),9.2,-.24), P(x+1.42*Math.cos(a),9.2,-.24), lead);
    }
    for (const d of [-.73,0,.73]) face(x+d-.039,x+d+.039,y,y+(d ? .67 : .78),v+.025,wood);
    box(x-1.45,x+1.45,y-.085,y+.015,v-.24,v+.04,lead);
  }
  for (const u of [33.2,37.55,55.8,60.15]) eyebrow(u);

  // The turret, squat tower and chimney are on the *track* side. Leave
  // the platform clear of the live line, whose centre lies at v = -19.5.
  const turret = [], sides = 16, u = 29.8, v = -11.78;
  const point = (a,y,r) => P(u + Math.cos(a)*r,y,v + Math.sin(a)*r);
  for (let i = 0; i < sides; ++i) {
    const a = i*2*Math.PI/sides, b = (i+1)*2*Math.PI/sides;
    turret.push(plan(u + Math.cos(a)*2.65,v + Math.sin(a)*2.65));
    const belt = (y,h,r,col,m = B.stone) => B.quad(m, point(a,y,r),point(b,y,r),point(b,h,r),point(a,h,r),col);
    belt(-1,1,2.67,red,B.rock);
    belt(1,10.32,2.65,granite[i%3],B.rock);
    belt(6.1,6.46,2.75,red);
    belt(10,10.38,2.81,russet);
    const pane = (y,t) => B.quad(B.glass, point(a+.064,y,2.67),point(b-.064,y,2.67),
      point(b-.064,t,2.67),point(a+.064,t,2.67),glass);
    pane(1.3,4.56);
    pane(6.8,9.41);
    B.tri(B.stone, point(a,10.38,3.05),point(b,10.38,3.05),P(u,15,v),slate);
    B.tri(B.stone, point(a,10.38,3.05),point(b,10.38,3.05),P(u,10.38,v),wood);
  }
  const [cx,cz] = plan(u,v);
  colliders.push(polyCollider(turret,g-1,g+15,{ roofs: [
    { type: 'cone', cx, cz, ax: tx, az: tz, bx: -tz, bz: tx, ha: 3.05, hb: 3.05, top: g+10.38, rh: 4.62 }
  ] }));
  box(u-.054,u+.054,14.91,15.74,v-.054,v+.054,brass);
  box(43.2,49.4,-1,11.13,-13.1,-7.32,granite[0],B.rock);
  for (const h of [1,6.2,10.59]) box(43,49.6,h,h+.31,-13.28,-7.25,red);
  for (let i = 0; i < 4; ++i) face(43.85+1.34*i,44.71+1.34*i,7.2,9.91,-13.17,glass,B.glass);
  hip(43.2,49.4,-13.1,-7.32,11.19,4.6,.34);
  box(53.23,54.91,2,14.68,-10.91,-9.65,granite[3],B.rock);
  for (const h of [13.85,14.36]) box(53.1,55.04,h,h+.21,-11.04,-9.52,red);
  block(53.23,54.91,-10.91,-9.65,14.68);

  // Glazed dining rooms look onto the tracks. Low sills, dark frames
  // and a sloping roof along each length of the original train shed.
  for (const [l,r,inner] of [[2.7,27.3,-10.6],[32.45,43.15,-11],[49.48,82.54,-10.6]]) {
    const z = -12.54;
    box(l,r,-1,1,z,inner,red,B.rock);
    box(l,r,1,3.76,z,inner,glass,B.glass);
    const n = Math.ceil((r-l)/1.78);
    for (let i = 0; i <= n; ++i) {
      const x = l+(r-l)*i/n;
      box(x-.069,x+.069,.87,3.82,z-.09,z+.06,pine);
    }
    for (const y of [1,3.1,3.67]) face(l,r,y,y+.097,z-.057,pine);
    B.quad(B.stone, P(l,3.7,z-.37),P(r,3.7,z-.37),P(r,4.31,inner+.1),P(l,4.31,inner+.1),slate);
    const [cx,cz] = plan((l+r)/2,(z+inner)/2);
    block(l,r,z,inner,4.31,{ type:'shed', cx,cz, ax:tx,az:tz, bx:-tz,bz:tx,
      ha:(r-l)/2, hb:(inner-z)/2+.16, top:g+3.7, rh:.61, high:1 });
  }
  return { s, maxY: g+15.79, colliders };
}
