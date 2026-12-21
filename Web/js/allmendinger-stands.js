// Section and seating plan on sheet 5 of the city's construction drawings.
// https://www.a2gov.org/media/l0sbsppp/rfp_24-56_plans.pdf#page=5
// In metres, u runs along each row. d runs up the aisle from the front.
import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { LIFT } from './ground-lifts.js';
import { metalwork } from './metalwork.js';

const ft = .3048, width = 19.5*ft, depth = 9.35*ft;
const run = 2*ft, rise = 8*ft/12, seat = 16*ft/12;
const half = width/2, front = depth/2, aisle = 2.25*ft, bay = half-3*ft;
const plank = 0xbfc4c6, frame = 0x737d83, rail = 0x8b969c;
const spans = r => r===4 ? [[-half,half,13]] :
  [[-(r<2?bay:half),-aisle,r<2?3:5], [aisle,r<2?bay:half,r<2?3:5]];

function buildStand() {
  const b = metalwork();
  function tube(u,y,d,x,h,e,r=.023) {
    b.rod([u,y,front-d],[x,h,front-e],r,rail,undefined,8);
  }
  const box = (u,y,d,w,h,l,hue) => b.box(w,h,l,u,y,front-d,hue);
  for (let r=0;r<5;r++) {
    const y = r*rise, d = r*run+.127;
    for (const [left,right] of spans(r)) {
      const mid=(left+right)/2, length=right-left;
      box(mid,y+seat-.021,d,length,.042,.254,plank);
      box(mid,y+seat-.052,d-.115,length,.032,.019,frame);
      // The seat supports terminate at the deck, including the two
      // companions on either side of the open front corners.
      const count = Math.ceil(length/1.65);
      for (let i=0;i<=count;i++) {
        const u=left+.14+(length-.28)*i/count;
        box(u,y+seat/2,d,.042,seat,.056,frame);
        box(u,y+seat-.067,d,.056,.054,.224,frame);
      }
    }
    // Double foot planks and a riser below each row above grade.
    if (!r) continue;
    const reach = r===1 ? bay : half;
    for (const off of [-.139,.139]) box(0,y-.02,d-.308+off,reach*2,.04,.272,plank);
    box(0,y-rise/2,d-.59,reach*2,rise,.027,frame);
    for (const sign of [-1,1]) for (const u of [.9144,reach-.19]) {
      box(sign*u,y/2-.125,d-.405,.055,y+.25,.055,frame);
      box(sign*u,y-.072,d-.29,.057,.064,.57,frame);
    }
  }
  // Rear stringers and crossed braces below the upper deck. Run the
  // supports into the pad, accounting for the slope across the slab.
  for (const u of [-9,-3,3,9]) {
    const x = u*ft;
    box(x,.29,2.56,.065,1.01,.058,frame);
    box(x,.744,2.55,.067,.092,.52,frame);
    tube(x,0,2.56,x,.65,1.83,.018);
    tube(x,.66,2.56,x,.04,1.83,.018);
  }
  // Picket guard across the back and round the upper ends.
  const rear = depth-.04;
  function guard(a,d,c,e) {
    const n = Math.ceil(Math.hypot(c-a,e-d)/.116);
    for (let i=0;i<=n;i++) {
      if (i===n && e===rear && d!==rear) continue; // shared corner post
      const u = a+(c-a)*i/n, v = d+(e-d)*i/n;
      const post = i===0 || i===n || i%16===0;
      const w = post ? .042 : .018;
      box(u,post ? 1.10 : 1.656,v,w,post ? 2.65 : 1.49,w,rail);
    }
    for (const y of [.91,2.4]) tube(a,y,d,c,y,e,.029);
  }
  guard(-half,rear,half,rear);
  for (const sign of [-1,1]) guard(sign*half,1.21,sign*half,rear);
  // Center handrail. Keep the landings open at both ends.
  tube(0,.16,.37,0,1.09,.37);
  tube(0,1.09,.37,0,1.63,2);
  tube(0,1.63,2,0,.74,2);
  const geometry = b.geometry();
  geometry.deleteAttribute('finish');
  return new THREE.Mesh(geometry,new THREE.MeshStandardNodeMaterial({vertexColors:true,roughness:.52,metalness:.46}));
}

// Share the geometry and material between the two sites. Each stand
// sits level on its own slab and registers in the usual bleacher grid.
export function accessibleStands(group,seats,colliders) {
  let model;
  return ([cx,cz,h]) => {
    const ax = Math.cos(h), az = -Math.sin(h), fx = -az, fz = ax;
    const point = (u,d) => [cx+u*ax+(front-d)*fx,cz+u*az+(front-d)*fz];
    const g = groundHeight(cx,cz)+LIFT.lawn+.034;
    if (!model) model = buildStand();
    const stand = model.clone();
    stand.name = 'Allmendinger accessible bleachers';
    stand.position.set(cx,g,cz);
    stand.rotation.y = h;
    stand.castShadow = stand.receiveShadow = true;
    stand.userData.cullDistance = 300;
    group.add(stand);
    for (let r=0;r<5;r++) for (const [a,b,n] of spans(r)) for (let i=0;i<n;i++) {
      const u = a+(i+.5)*(b-a)/n, d = r*run+.127;
      const [x,z] = point(u,d);
      // The front row has concrete underfoot. Upper rows share a
      // level footboard. Keep paws off the plank behind the sitter.
      const baseY = r ? g+r*rise : groundHeight(...point(u,d-.45))+LIFT.lawn+.034;
      const beside = r<2 ? point(u+Math.sign(u)*.8,-.95) : null;
      seats.push({x,z,y:g+r*rise+seat,baseY,beside,yaw:h,kind:'bleacher'});
    }
    function surface(u,v,wheels=false) {
      const d = front-v;
      if (d<.82 && Math.abs(u)>bay) return -Infinity;
      if (wheels) return g+.07+1.14*d/depth;
      const r = Math.min(4,Math.max(0,Math.floor(d/run)));
      const onSeat = (r===4 || Math.abs(u)>aisle) && (r>=2 || Math.abs(u)<=bay) && d-r*run<.254;
      if (onSeat) return g+r*rise+seat;
      const tread = Math.min(4,Math.floor((d+run-.16)/run));
      return g+tread*rise;
    }
    function stepOn(x,z,y,mode,climb=.6) {
      const u = (x-cx)*ax+(z-cz)*az;
      const v = THREE.MathUtils.clamp((x-cx)*fx+(z-cz)*fz,-front,front);
      if (mode==='person') return surface(u,v)<=y+.55;
      return (mode==='car' || mode==='cyclist') && surface(u,v,true)<=y+climb;
    }
    function solid(u,d,hx,hz,height,steps) {
      const [x,z] = point(u,d);
      const ex = Math.abs(ax)*hx+Math.abs(fx)*hz, ez = Math.abs(az)*hx+Math.abs(fz)*hz;
      colliders.push({minX:x-ex,maxX:x+ex,minZ:z-ez,maxZ:z+ez,minY:g-.24,maxY:g+height,
        obb:{cx:x,cz:z,cs:ax,sn:fx,hx,hz},stand:true,...(steps ? {stepOn} : {thin:true})});
    }
    // No full-width box across the two wheelchair bays.
    solid(0,.41,bay,.41,.62,true);
    solid(0,(depth+.82)/2,half,(depth-.82)/2,1.23,true);
    solid(0,depth-.04,half,.034,2.43);
    for (const end of [-half,half]) solid(end,(1.21+depth)/2,.032,(depth-1.21)/2,2.43);
    solid(0,1.185,.023,.815,1.65);
    return {cx,cz,ax,az,fx,fz,g,length:width,depth,surface};
  };
}
