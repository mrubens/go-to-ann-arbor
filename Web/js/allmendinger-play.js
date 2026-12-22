// The two play structures and Nature Play in the Hutchins grove. Locations
// from the 2026 Ann Arbor orthophoto and the city's playground diagram.
// https://www.wemu.org/wemu-news/2023-08-01/more-creative-and-open-park-on-ann-arbors-west-side-receiving-upgrade-expansion
import * as THREE from 'three/webgpu';
import { hollowLog } from './allmendinger-site.js';
import { metalwork } from './metalwork.js';

const tau = Math.PI*2, sides = [-1,1];
const bark = 0x785339, cut = 0xc59c67, walnut = 0x62422f;
const steel = 0x8b9090, red = 0x75382e, sand = 0xdfc696, spruce = 0x244e41;
const wood = {kind:1,rough:.93,metal:0}, end = {kind:2,rough:.92,metal:0};
const rock = {kind:3,rough:.96,metal:0}, plastic = {rough:.55,metal:0};

function timber(b,a,z,r,r2 = r,hex = bark) {
  b.rod(a,z,r,hex,wood,10,r2);
  const n = Math.hypot(...a.map((v,i) => v-z[i]));
  for (const s of sides) {
    const p = s<0 ? a : z, face = p.map((v,i) => v+s*(z[i]-a[i])*.005/n);
    const w = s<0 ? r : r2;
    b.rod(p,face,w*.93,cut,end,10);
  }
}

// Place one support per foothold, using the same endpoints as the mesh.
// No level platform underneath the entire play area.
function nature({b,base,support,solid,stone}) {
  const stumps = [[-698.82,1306.15],[-698.23,1306.64],[-697.65,1307.16],
    [-697.06,1307.8],[-696.93,1308.57],[-696.73,1309.28],[-696.02,1309.59],
    [-695.22,1309.48],[-694.46,1309.74],[-693.79,1310.13],[-693,1310.44],
    [-692.21,1310.47],[-691.51,1310.22],[-690.75,1310.06]];
  for (let i=0;i<stumps.length;i++) {
    const [x,z] = stumps[i], r = .25+.055*Math.sin(i*3.8);
    const y = base(x,z), top = y+.29+.106*Math.sin(i*1.42-.8);
    timber(b,[x,y-.08,z],[x,top,z],r+.018,r, i%3===0 ? walnut : 0x937049);
    support(x,z,r+.03,(u,v) => u*u+v*v<r*r ? top : -Infinity);
  }
  // The branch pile at the west end, including the crooked upright
  // crotches that distinguish this climber from a stack of cut logs.
  const ax = -702.1, az = 1304.7;
  const A = (u,y,w) => [ax+u,base(ax+u,az+w)+y,az+w];
  function trunk(points,thick,hue) {
    for (let i=1;i<points.length;i++) {
      const a = A(...points[i-1]), p = A(...points[i]);
      const r = thick*(1-(i-1)*.55/(points.length-1));
      timber(b,a,p,r,r-thick*.55/(points.length-1),hue);
      const dx = p[0]-a[0], dz = p[2]-a[2], len = Math.hypot(dx,dz);
      support(a[0],a[2],len+r,(u,v) => {
        const k = Math.min(1,Math.max(0,(dx*u+dz*v)/(len*len)));
        return (u-k*dx)**2+(v-k*dz)**2 < r*r ? a[1]+(p[1]-a[1])*k+r : -Infinity;
      });
    }
  }
  trunk([[2.48,.21,-.7],[.57,.65,-.14],[-.9,1.01,.24],[-2.59,1.54,.63]],.28,0x795238);
  trunk([[-.96,.08,1.79],[-.6,.97,.38],[.35,1.57,-.22],[.79,2.32,-.7]],.21,0x91643d);
  trunk([[-1.08,.1,-1.41],[-.28,1.44,-.22],[.48,1.19,.3],[1.58,.1,1.28]],.21,0x6b4833);
  trunk([[.8,.08,1.86],[.53,.75,.58],[-.5,1.71,.14],[-.83,2.23,-.45]],.19,0x835f45);
  trunk([[-.4,1.46,.19],[-.61,1.92,.76],[-1.08,2.13,.81]],.11,walnut);
  // Log Jaunt. Stagger the pairs to step from one to the next.
  for (let i=0;i<6;i++) {
    const x = -689.55+i*1.08, z = 1310.06+i*.226+(i%2)*.58;
    const dx = 2.08, dz = .63, r = .185, y = base(x,z)+.17+.074*(i%2);
    timber(b,[x,y,z],[x+dx,y,z+dz],r,r*.97,i%2 ? bark : 0x997049);
    for (const k of [.12,.88]) {
      const u = x+dx*k, v = z+dz*k;
      b.rod([u,base(u,v)-.16,v],[u,y,v],.102,walnut,wood);
    }
    support(x,z,2.81,(u,v) => {
      const t = (u*dx+v*dz)/(dx*dx+dz*dz);
      const d = (u-t*dx)**2+(v-t*dz)**2;
      return t>=0 && t<=1 && d<r*r ? y+Math.sqrt(r*r-d) : -Infinity;
    });
  }
  // A rounded hill of climbing boulders with progressively smaller courses.
  const cx = -680.36, cz = 1309.12, g = base(cx,cz);
  for (let i=0;i<3;i++) {
    const count = [8,6,3][i], radius = [1.01,.73,.345][i];
    for (let j=0;j<count;j++) {
      const a = tau*j/count+.61*i;
      stone(cx+radius*Math.cos(a),g+.18+i*.43,cz+radius*Math.sin(a)*1.37,
        .55-.048*i,.4,.592-i*.053,i*8+j,true);
    }
  }
  stone(cx,g+1.48,cz,.41,.345,.46,27,true);
  // The low arch is made of transverse half-round timbers.
  const domeX = -684.55, domeZ = 1306.21, domeY = base(domeX,domeZ);
  for (let j=0;j<=24;j++) {
    const a = (j/24-.5)*Math.PI, v = Math.sin(a)*1.033, h = Math.cos(a)*1.033;
    timber(b,[domeX-.946,domeY+h,domeZ+v],[domeX+.946,domeY+h,domeZ+v],.069,.069,j%3 ? 0xb58950 : 0xc39b62);
  }
  for (const side of sides) {
    const x = domeX+side*.82;
    b.rod([x,domeY-.1,domeZ-.97],[x,domeY-.1,domeZ+.97],.13,walnut,wood);
  }
  support(domeX,domeZ,1.15,(u,v) => Math.abs(u)<.95 && Math.abs(v)<1.045 ?
    domeY+.068+Math.sqrt(Math.max(0,1.066-v*v)) : -Infinity);

  // Double-lobed sand bed, boulders at the waist and a hollow log at
  // the north end. Keep an open passage sized for a dog beneath the log.
  const {x,z,half} = hollowLog, floor = base(x,z)+.044;
  // A single bed through the waist, with no overlapping discs or
  // edging logs running through the sand when viewed from the tunnel.
  const bed = [];
  for (let j=0;j<=36;j++) {
    const v = 1.91-4.545*Math.cos(j*Math.PI/36), north = v/2.64, south = (v-3.68)/2.78;
    const n = Math.abs(north)<=1 ? 2.78*Math.sqrt(1-north*north) : -Infinity;
    const s = Math.abs(south)<=1 ? 2.56*Math.sqrt(1-south*south) : -Infinity;
    const row = [Math.max(n,s-.63),Math.min(-n,-s-.63)].map(du => [x+du,base(x+du,z+v)+.055,z+v]);
    bed.push(row);
  }
  b.skin(bed,0xd5b579,rock,false);
  const border = [...bed.map(row=>row[0]),...bed.map(row=>row[1]).reverse()];
  border.forEach((a,j)=>b.rod(a,border[(j+1)%border.length],.076,0x795b3e,wood,7));
  for (const s of sides) for (let n=0;n<6;n++) {
    const u = x+2.22*s-.3-n*.097, v = z+.93+n*.4;
    stone(u,base(u,v)+.116,v,.295,.26,.31,n+(s+1)*4,true);
  }
  // One shell. The bark and cut ends meet along the same scalloped edge.
  // Capped rods over a flat ring used to flicker across both ends.
  const crown = floor+.22;
  const rim = (s,r) => Array.from({length:91},(_,i) => {
    const a = i*Math.PI/90;
    // Five faces per half-round stave. A continuous inner lining leaves
    // the full crawl space open instead of projecting ribs into the bore.
    const radius = r ?? [1.078,1.129,1.15,1.15,1.129][i%5];
    return [x+radius*Math.cos(a),crown+radius*Math.sin(a),z+s*half];
  });
  const front = rim(1), back = rim(-1);
  for (let i=0;i<90;i+=5) {
    b.skin([back.slice(i,i+6),front.slice(i,i+6)],i%10?0x78512d:0x916237,wood,false);
  }
  b.skin([rim(-1,.925),rim(1,.925)],0x785738,wood,false,true);
  for (const s of sides) {
    const edge = rim(s,1.046), inner = rim(s,.925);
    b.skin([s<0?back:front,edge],0xae7745,end,false,s<0);
    b.skin([edge,inner],cut,end,false,s<0);
    // No box caps sticking into the cut ends at the spring line.
    const outside = x+s*1.078, inside = x+s*.925, low = floor-.13;
    const wall = (a,w) => [[a,low,z+w],[a,crown,z+w]];
    b.skin([wall(outside,-half),wall(outside,half)],bark,wood,false,s<0);
    b.skin([wall(inside,-half),wall(inside,half)],walnut,wood,false,s>0);
    for (const w of [-half,half]) {
      b.skin([wall(outside,w),wall(inside,w)],0x996b43,end,false,s*w<0);
    }
    solid(x+s,z,.085,half,0,floor-.12,floor+.59);
  }
  solid(x,z,.93,half,0,floor+1.13,floor+1.37);
  support(x,z,1.16,(u,v,y) => {
    if (Math.abs(v)>half || Math.abs(u)>1.15) return -Infinity;
    const top = floor+.22+Math.sqrt(1.15**2-u*u);
    return y>=top-.42 ? top : -Infinity;
  });
}

// A real low metal roundabout. Angular impulse comes from the component
// of a passing stride tangent to the deck, and coasts down on its bearing.
function roundabout(group,base,support,solid) {
  // The small circle by the Hutchins fence, northwest of the swings.
  const x = -699.45, z = 1287.96, y = base(x,z), r = 1.3;
  const b = metalwork();
  b.rod([0,.14,0],[0,.235,0],r,0xbb3432,undefined,36);
  b.rod([0,.232,0],[0,.247,0],r-.038,0x687574,undefined,36);
  for (let i=0;i<6;i++) {
    const a = i*tau/6, s = Math.sin(a), c = Math.cos(a);
    const p = (d,h) => [d*s,h,d*c];
    const path = [[.26,.25],[.26,.93],[.3,1.02],[.4,1.06],[1.04,1.06],[1.14,1.02],[1.18,.93],[1.18,.25]];
    for (let k=1;k<path.length;k++) b.rod(p(...path[k-1]),p(...path[k]),.027,0x602e36,undefined,8);
    for (const j of [.26,1.18]) b.rod(p(j,.247),p(j,.274),.068,red);
  }
  const wheel = new THREE.Mesh(b.geometry(), new THREE.MeshStandardNodeMaterial({vertexColors:true,roughness:.54,metalness:.28}));
  wheel.name = 'Allmendinger roundabout';
  wheel.userData.terrain = 'set';
  wheel.position.set(x,y,z);
  wheel.receiveShadow = wheel.castShadow = true;
  group.add(wheel);
  support(x,z,r,(u,v) => u*u+v*v<r*r ? y+.247 : -Infinity);
  solid(x,z,.145,.145,0,y,y+1.06);
  let lastX=0, lastZ=0, speed=0;
  return (dt,focus) => {
    const u = focus.x-x, v = focus.z-z, d = Math.hypot(u,v);
    const dx = u-lastX, dz = v-lastZ;
    let driven = 0;
    if (dt>0 && d<1.52 && Math.abs(focus.y-y)<1.2 && dx*dx+dz*dz<.8) {
      const spin = (v*dx-u*dz)/(Math.max(.45,d*d)*dt);
      speed += (Math.max(-3.5,Math.min(3.5,spin))-speed)*(1-Math.exp(-4*dt));
      // The part of the turn the walker actually drove. Coasting at
      // rest and a passing stride by a stationary wheel don't count.
      if (spin*speed>.25 && Math.abs(speed)>.45) driven = speed*dt;
    }
    lastX = u; lastZ = v;
    speed *= Math.exp(-.78*dt);
    if (Math.abs(speed)>.003) {
      wheel.rotation.y += speed*dt;
      wheel.updateMatrixWorld(); // the rest of the city has frozen transforms
    }
    return driven;
  };
}

// A lower toddler deck to the west, the higher twin-chute unit and its
// freestanding climbing wall to the east. Both chutes admit a running start.
function playset({b,base,solid,support},x,z,large) {
  const y = base(x,z), h = large ? 1.44 : .88, deck = y+h;
  const paint = large ? red : spruce, width = large ? 1.06 : .76;
  const top = large ? 2.96 : 2.1;
  const stairLength = h*1.56, stairCount = large ? 8 : 5;
  b.box(width*2,.14,1.79,x,deck-.07,z,0x504643,plastic);
  support(x,z,width+.02,(u,v) => Math.abs(u)<width && Math.abs(v)<.905 ? deck : -Infinity);
  for (const s of sides) {
    const dx = x+s*width;
    for (const k of sides) {
      const dz = z+k*.85;
      b.rod([dx,y-.29,dz],[dx,y+top,dz],.063,paint,undefined,10);
      b.rod([dx,y+top,dz],[dx,y+top+.054,dz],.071,0x332f28,plastic,10,.048);
      for(const high of [.025,.93]) b.rod([dx,deck+high,dz],[dx,deck+high+.072,dz],.083,steel);
      solid(dx,dz,.072,.072,0,y,top+y);
    }
    if (!large || s===-1) {
      b.box(.052,.846,1.66,dx,deck+.471,z,paint);
      for (let j=-4;j<=4;j++) b.box(.062,.68,.063,dx,deck+.474,z+.163*j,sand,plastic);
    }
    const sx = x+s*.58;
    b.rod([sx,deck+.88,z-.85],[sx,deck+.88-h,z-.85-stairLength],.032,paint);
    for (let j=0;j<=stairCount;j+=2) {
      const dz = z-.85-stairLength*j/stairCount, level = deck-h*j/stairCount;
      b.rod([sx,level-.12,dz],[sx,level+.88,dz],.029,paint);
    }
  }
  for(let j=0;j<stairCount;j++) {
    const len = stairLength/stairCount;
    b.box(1.15,.092,len+.017,x,deck-.045-h*(j+1)/stairCount,z-.89-(j+.5)*len,0x5d5145,plastic);
  }
  support(x,z-.89,stairLength,(u,v) => Math.abs(u)<.594 && v<=0 && v>=-stairLength ?
    deck+h*v/stairLength : -Infinity);
  // Give each lane a curved bed, turned-up sides, a rolled exit
  // lip and a hood. Use the same profile to plant feet and tyres.
  const len = large ? 3.58 : 2.45;
  const lip = base(x,z+.887+len)+.16;
  const slide = t => deck+(lip-deck)*(t*t*(3-2*t)*.92+.08*t);
  for (const side of large ? sides : [0]) {
    const at = x+side*.494, dz = z+.884;
    const path = (t,u,v) => [at+u,slide(t)+v,dz+len*t];
    const shape = [[-.453,.173],[-.469,.08],[-.45,-.08],[.45,-.08],[.469,.08],[.453,.173],
      [.394,.204],[.35,.151],[.319,.031],[.21,.001],[-.21,.001],[-.319,.031],[-.35,.151],[-.394,.204]];
    const rows = Array.from({length:17},(_,i) => shape.map(([u,v])=>path(i/16,u,v)));
    b.skin(rows,sand,plastic);
    for(let j=0;j<shape.length;j++) {
      const k = (j+1)%shape.length;
      const lip = t => [at+shape[t][0],slide(1)+shape[t][1]*.7-.066,dz+len+.034];
      b.face(rows[16][j],rows[16][k],lip(k),lip(j),0xccaf83,plastic);
    }
    b.rod(path(1,-.42,-.025),path(1,.42,-.025),.086,sand,plastic,9);
    const hood = w => Array.from({length:17},(_,k) => {
      const a = k*Math.PI/16;
      return [at+.44*Math.cos(a),deck+.42+.52*Math.sin(a),dz+w];
    });
    b.skin([hood(-.45),hood(.08)],0xd7bb91,plastic,false);
    const ring = hood(.08);
    for(let j=1;j<ring.length;j++) b.rod(ring[j-1],ring[j],.044,0xbfa478,plastic);
    for(const s of sides) {
      b.box(.076,.507,.546,at+s*.44,deck+.209,dz-.18,0xc7af86,plastic);
      const px=at+s*.342, pz=dz+len*.77;
      b.rod([px,base(px,pz)-.08,pz],[px,slide(.77)-.04,pz],.045,paint);
    }
    support(at,dz,len+.06,(u,v) => Math.abs(u)<.457 && v>=0 && v<len+.06 ? slide(Math.min(1,v/len)) : -Infinity);
  }
  if (!large) return;
  // Curved ladder at the side of the taller unit.
  const rung = (t,w) => [x+width+1.83*Math.sin(t*1.4),deck-h*t*t,z+w+.87*t];
  for (let i=0;i<=8;i++) {
    const t = i/8;
    b.rod(rung(t,-.38),rung(t,.38),.032,steel);
    for (const s of sides) if (i) b.rod(rung(t-.125,s*.4),rung(t,s*.4),.043,paint);
  }
  support(x+width,z,2.1,(u,v) => {
    if (u<0 || u>1.81) return -Infinity;
    const t = Math.asin(u/1.83)/1.4;
    return Math.abs(v-.87*t)<.43 ? deck-h*t*t : -Infinity;
  });
}

// Short A-frame with two opposed handhold walls, independent of the tower.
function wall({b,base,support}) {
  const x = -683.82, z = 1299.47, y = base(x,z), H = 2.26, W = 1.58;
  const colors = [0xa65d48,0x354755,0x496948,0x82532b];
  for (const side of sides) {
    const p = (k,u,v=0) => [x+side*(W*(1-k)+v),y+k*H,z+u];
    const pts = [p(0,-.65),p(1,-.65),p(1,.65),p(0,.65)];
    if (side<0) pts.reverse();
    b.face(...pts,0xb5a395,plastic);
    for (const s of sides) b.rod(p(0,s*.68),p(1,s*.68),.059,0x555459);
    for (let k=0;k<7;k++) for (const s of sides) {
      const t = .084+.127*k+.031*s, u = s*(.28+.13*Math.sin(k*13+s));
      b.rod(p(t,u),p(t+.015,u,.095),.092,colors[(k+s+1)%4],plastic,6,.057);
    }
  }
  b.rod([x,y+H,z-.74],[x,y+H,z+.74],.083,steel);
  support(x,z,W,(u,v) => Math.abs(v)<.68 ? y+H*(1-Math.abs(u)/W) : -Infinity);
}

export function naturePlay(kit,group) {
  nature(kit);
  playset(kit,-690.14,1302.26,false);
  playset(kit,-675.89,1302.63,true);
  wall(kit);
  return roundabout(group,kit.base,kit.support,kit.solid);
}
