// Hutchins to Edgewood, in the survey's east/south metres. Leave the
// mapped courts, bleachers, shelter, fountain, furniture and paths in
// their own systems so their seats, nets and other interactions still work.
// https://www.a2gov.org/parks-and-recreation/parks-and-places/allmendinger-park/
// https://www.a2gov.org/media/l0sbsppp/rfp_24-56_plans.pdf (sheet 7)
// https://a2maps.a2gov.org/a2arcgis/rest/services/CachedAerials/2026Color/MapServer
import * as THREE from 'three/webgpu';
import { attribute, float, mix, texture, vec2, positionGeometry } from 'three/tsl';
import { groundHeight, drawOver } from './terrain.js';
import { LIFT } from './ground-lifts.js';
import { metalwork, lettering, print } from './metalwork.js';
import { sawnTimber } from './timber.js';
import { gravel } from './surface-tile.js';
import { approaches } from './allmendinger-paths.js';
import { hollowLog } from './allmendinger-site.js';
import { naturePlay } from './allmendinger-play.js';

// Chip bed inside the diagonal access path, including the south nature strip.
export const allmendingerChips = [
  -705.4,1304.3, -704.8,1306.7, -702,1307.3, -699.8,1307.5, -696.6,1311,
  -693,1311.8, -689.1,1311.64, -683.4,1313, -678.3,1312.85, -674,1311.94,
  -670.7,1312.1, -666.2,1313.56, -664.46,1312.9, -663,1310.6, -662.7,1301.1,
  -672.72,1295.42, -693.28,1280.72, -702.1,1281, -703,1287.4,
  -702.78,1298.52, -704.9,1301.4,
];

const tau = Math.PI*2, base = (x,z) => groundHeight(x,z)+LIFT.lawn+.01;
const wood = {kind:1,rough:.92,metal:0}, stoneFinish = {kind:3,rough:.97,metal:0};
const signFace = {kind:4,rough:.87,metal:0};

function finish(atlas) {
  const m = new THREE.MeshStandardNodeMaterial({side:THREE.DoubleSide});
  const f = attribute('finish','vec4'), kind = f.z.mul(255).round();
  const p = positionGeometry, tint = attribute('color','vec3');
  const timber = texture(sawnTimber(),vec2(p.x.add(p.z.mul(.64)).mul(.52),p.y.mul(1.26).add(p.z.mul(.25))));
  const pores = texture(gravel(),vec2(p.x.add(p.z.mul(.34)),p.z.sub(p.y.mul(.7))).mul(.9));
  const grain = mix(float(1),timber.r.sub(.54).mul(1.73).add(1),float(kind.equal(1)));
  const grit = mix(grain,pores.b.add(pores.g).mul(.41).add(.58),float(kind.equal(3)));
  const stamp = texture(atlas);
  m.colorNode = mix(tint.mul(grit),stamp.rgb,stamp.a.mul(float(kind.equal(4))));
  m.roughnessNode = f.x;
  m.metalnessNode = f.y;
  return m;
}

// Weathered split boards face west at the path entrance on Hutchins.
function entrance({b,solid},art) {
  const x = -708.25, z = 1269.16, y = base(x,z);
  for (const s of [-1,1]) {
    b.box(.123,1.58,.119,x,y+.68,z+s*.91,0x746352,wood);
    b.box(.081,.353,2.67,x-.092,y+1.24+s*.185,z,s>0?0x705e52:0x847366,wood);
    for (const i of [-1,1]) {
      b.rod([x-.132,y+1.24+s*.185,z+i*1.19],[x-.149,y+1.24+s*.185,z+i*1.19],.029,0x45403a);
    }
  }
  const words = art.tile(1024,288,(ctx,w,h) => {
    const cream = '#e0ddd4';
    print(ctx,'A L L M E N D I N G E R',447,68,716,81,cream,'500 90px Arial');
    print(ctx,'P A R K',222,209,263,77,cream,'500 90px Arial');
    ctx.fillStyle = '#eeeae5';
    ctx.fillRect(602,167,92,83);
    ctx.strokeStyle = '#aa4032'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(648,198,22,0,tau); ctx.moveTo(630,180); ctx.lineTo(666,216); ctx.stroke();
    print(ctx,'NO SMOKING',648,235,76,10,'#40392c');
    ctx.fillRect(725,167,153,83);
    for (let i=0;i<3;i++) {
      ctx.fillStyle = ['#4b9992','#267869','#438871'][i];
      ctx.fillRect(763+i*37,198,5,16);
      ctx.beginPath(); ctx.arc(765+i*37,195-i%2*9,16,0,tau); ctx.fill();
    }
    print(ctx,'PARKS & RECREATION',801,234,139,13,'#296e62');
  });
  b.face([x-.134,y+.884,z-1.31],[x-.134,y+.884,z+1.31],
    [x-.134,y+1.596,z+1.31],[x-.134,y+1.596,z-1.31],0x7b685d,signFace,words);
  solid(x-.045,z,.102,1.33,0,y,y+1.61);
  // 180 feet of two-rail timber fencing, following the grade. Leave
  // the northwest path and the corner curb ramp clear for arrivals.
  const rail = (i,h) => {
    const z = 1266.8+i*54.86/22, x = -708.04+i*.057;
    return [x,base(x,z)+h,z];
  };
  for (let i=0;i<=22;i++) {
    const [px,py,pz] = rail(i,0);
    b.box(.158,1.27,.158,px,py+.455,pz,0x837366,wood);
    if (!i) continue;
    for (const h of [.355,.79]) {
      const a = rail(i-1,h), c = rail(i,h);
      b.rod(a,c,.093,0x918172,wood,5,.085);
    }
    const [ax,ay,az] = rail(i-1,0);
    solid((ax+px)/2,(az+pz)/2,.087,(pz-az)/2,.023,Math.min(ay,py)-.12,Math.max(ay,py)+1.08);
  }
}

export function allmendinger(group,colliders) {
  const b = metalwork(), supportAreas = [];
  function solid(x,z,hx,hz,angle,minY,maxY) {
    const cs = Math.cos(angle), sn = Math.sin(angle);
    const ex = Math.abs(cs)*hx+Math.abs(sn)*hz, ez = Math.abs(sn)*hx+Math.abs(cs)*hz;
    colliders.push({minX:x-ex,maxX:x+ex,minZ:z-ez,maxZ:z+ez,minY,maxY,thin:true,underCanopy:true,
      obb:{cx:x,cz:z,hx,hz,cs,sn}});
  }
  function support(x,z,r,at) { supportAreas.push({x,z,r,at}); }
  function stone(x,y,z,w,h,d,i,climb) {
    const rows = [], hex = [0x9c8b79,0x968f81,0x7e7971,0xad9d8b,0x77716d,0x858379][i%6];
    for(const [height,width] of [[-.95,.54],[-.59,.91],[.14,1],[.75,.76],[.96,.4]]) {
      const ring = [];
      for (let k=0;k<9;k++) {
        const a = -tau*k/9+i*1.45+.13*height, r = width*(.94+.069*Math.sin(26*i+11*k+height));
        ring.push([x+Math.cos(a)*r*w,y+h*(height+.05*Math.sin(k*13+i)),z+Math.sin(a)*r*d]);
      }
      rows.push(ring);
    }
    b.skin(rows,hex,stoneFinish);
    b.cap(rows.at(-1),hex,stoneFinish);
    b.cap(rows[0],hex,stoneFinish,true);
    if (climb) support(x,z,Math.max(w,d),(u,v) => {
      const rr = (u/w)**2+(v/d)**2;
      return rr<1 ? y+h*Math.sqrt(1-rr) : -Infinity;
    });
  }
  const art = lettering('Allmendinger Park',1024,512);
  const kit = {b,base,solid,support,stone};
  entrance(kit,art);
  const spin = naturePlay(kit,group);
  const pads = metalwork();
  approaches(kit,pads,group,art);
  const walks = new THREE.Mesh(pads.geometry(),drawOver(finish(art.map),.032));
  walks.name = 'Allmendinger parking and accessible pads';
  walks.userData.terrain = 'set';
  walks.receiveShadow = true;
  group.add(walks);
  const mesh = new THREE.Mesh(b.geometry(),finish(art.map));
  mesh.name = 'Allmendinger Park';
  mesh.userData.terrain = 'set';
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  function top(x,z,y) {
    if (x < -707 || x > -660 || z < 1287 || z > 1318) return -Infinity;
    let best = -Infinity;
    for (const s of supportAreas) {
      const u = x-s.x, v = z-s.z;
      if (Math.abs(u)<=s.r && Math.abs(v)<=s.r) best = Math.max(best,s.at(u,v,y));
    }
    return best===-Infinity ? best : best-base(x,z);
  }
  // The low chase camera can end up *inside* walkable surfaces. Follow
  // the curve over a timber dome or a slide, but aim through the log when
  // the dog has gone underneath. Leave first-person and free cameras alone.
  function view(p,eye,look) {
    if (p.x < -710 || p.x > -658 || p.z < 1285 || p.z > 1320) return;
    const {x,z,half} = hollowLog;
    if (Math.abs(p.x-x)<1.04 && Math.abs(p.z-z)<9 && p.y<base(x,z)+.78) {
      const gap = Math.max(0, Math.min(p.z,eye.z)-z-half, z-half-Math.max(p.z,eye.z));
      if (gap<1.1) {
        const k = 1-Math.max(0,(gap-.15)/.95);
        eye.x += (Math.max(x-.39,Math.min(x+.39,eye.x))-eye.x)*k;
        eye.y -= Math.max(0,eye.y-base(x,z)-.92)*k;
        look.y -= Math.max(0,look.y-p.y-.5)*k;
        return;
      }
    }
    const neck = p.y+.42;
    let height = eye.y;
    for (let i=2;i<=15;i++) {
      const t = i/15, u = p.x+(eye.x-p.x)*t, v = p.z+(eye.z-p.z)*t;
      let h = top(u,v,Infinity);
      if (h===-Infinity) continue;
      if (Math.abs(u+675.89)<1 && Math.abs(v-1303.33)<.38 ||
          Math.abs(u+690.14)<.48 && Math.abs(v-1302.96)<.38) h += 1.02;
      height = Math.max(height,neck+(base(u,v)+h+.18-neck)/t);
    }
    if (height>eye.y) {
      const k = Math.min(1,(height-eye.y)*.74);
      eye.y = Math.max(eye.y,Math.min(height,p.y+3.65));
      look.x += (p.x-look.x)*k;
      look.z += (p.z-look.z)*k;
    }
  }
  return {top,spin,view};
}
