// Small park landmarks. Keep the frames and the collision test in the
// same coordinate system. Rigid structures sit level, paths follow grade.
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, color, float, fract, floor, fwidth, mix, positionGeometry, positionWorld, smoothstep, texture, vec2 } from 'three/tsl';
import { drawOver, groundHeight } from './terrain.js';
import { LIFT } from './ground-lifts.js';
import { cityUniforms } from './tsl-materials.js';
import { gravel } from './surface-tile.js';
import { sawnTimber } from './timber.js';
import { metalwork, lettering, print } from './metalwork.js';

export const timber = {kind:1,rough:.91,metal:0}, brick = {kind:2,rough:.97,metal:0};
export const stone = {kind:3,rough:.96,metal:0}, ink = {kind:4,rough:.84,metal:0};
export const windowPane = {kind:5,rough:.38,metal:.16}, paint = {rough:.72,metal:.09};
export const grade = (x,z) => groundHeight(x,z)+LIFT.lawn+.01;

function finish(atlas,ground) {
  const m = new THREE.MeshStandardNodeMaterial({side:THREE.DoubleSide});
  const p = positionGeometry, base = attribute('color','vec3');
  const pores = texture(gravel(),vec2(p.x.add(p.z.mul(.31)),p.z.sub(p.y.mul(.83))).mul(.8));
  const grit = pores.b.add(pores.g).mul(.58).add(.46);
  if (ground) {
    const mottling = texture(gravel(),p.xz.mul(.059));
    m.roughness = 1;
    m.colorNode = base.mul(grit.mul(.65).add(pores.r.mul(.41)).add(.21)).mul(mottling.g.mul(.38).add(.78));
    return drawOver(m,.02);
  }
  const f = attribute('finish','vec4'), kind = f.z.mul(255).round();
  const grain = texture(sawnTimber(),vec2(p.x.add(p.z.mul(.72)).mul(.62),p.y.mul(1.35).add(p.z.mul(.09))));
  const fine = mix(float(1),grain.r.sub(.54).mul(1.45).add(1),float(kind.equal(1)));
  const tint = mix(fine,grit,float(kind.equal(3)));
  // Stretcher bond with staggered joints on either face of a brick wall.
  const row = p.y.mul(13);
  const col = p.x.add(p.z).mul(4.87).add(floor(row).mul(.5));
  const joint = smoothstep(.024,.07,fract(col)).mul(smoothstep(.04,.15,fract(row)));
  const bond = mix(joint,float(.86),smoothstep(.28,.82,fwidth(row)));
  const clay = mix(color(0xaaa18e),base.mul(grit),bond.mul(.82).add(.18));
  const coat = mix(base.mul(tint),clay,float(kind.equal(2)));
  const stamp = texture(atlas);
  const glass = float(kind.equal(5));
  const night = smoothstep(.38,1.45,cityUniforms.uInteriorGlow);
  const ray = positionWorld.sub(cameraPosition).normalize();
  const sky = smoothstep(-.11,.18,ray.y.add(pores.g.mul(.058)));
  const reflected = mix(color(0x263e3f),color(0x92b3cf),sky);
  const surface = mix(coat,stamp.rgb,stamp.a.mul(float(kind.equal(4))));
  m.colorNode = mix(surface,base.mul(.39),glass);
  m.emissiveNode = mix(reflected.mul(.53),color(0xffcf93).mul(pores.g.mul(.1).add(.31)),night).mul(glass);
  m.roughnessNode=f.x;
  m.metalnessNode=f.y;
  return m;
}

export function corners([x,z,w,d,a=0]) {
  const c=Math.cos(a), s=Math.sin(a), u=w*c/2, v=w*s/2, l=-d*s/2, k=d*c/2;
  return [x-u-l,z-v-k, x+u-l,z+v-k, x+u+l,z+v+k, x-u+l,z-v+k];
}

export function parkModel(group,colliders,name,atlasHeight=512) {
  const art = lettering(name,1024,atlasHeight), structures=finish(art.map,false), paving=finish(null,true);
  let parts=metalwork(), pads=metalwork();
  const walks=[];
  function flush(label,distance=370) {
    for(const [b,flat] of [[parts,false],[pads,true]]) {
      if (!b.count) continue;
      const m=new THREE.Mesh(b.geometry(),flat ? paving : structures);
      m.name=name+' '+label+(flat ? ' ground' : '');
      m.castShadow=!flat;
      m.receiveShadow=true;
      m.userData.terrain='set';
      m.userData.cullDistance=distance;
      group.add(m);
    }
    parts=metalwork();
    pads=metalwork();
  }
  function frame(x,z,a=0,y=grade(x,z)) {
    const c=Math.cos(a),s=Math.sin(a);
    const point=(u,h,v)=>[x+u*c-v*s,y+h,z+u*s+v*c];
    const level=(u,v)=>grade(x+u*c-v*s,z+u*s+v*c)-y;
    const base=(u,v,up=0)=>point(u,level(u,v)+up,v);
    function box(w,h,d,u,b,v,hex,f=paint) {
      if (!a) return parts.box(w,h,d,x+u,y+b,z+v,hex,f);
      const p=(i,j,k)=>point(u+i*w/2,b+j*h/2,v+k*d/2);
      const A=p(-1,-1,1),B=p(1,-1,1),C=p(1,1,1),D=p(-1,1,1);
      const E=p(-1,-1,-1),F=p(1,-1,-1),G=p(1,1,-1),H=p(-1,1,-1);
      for(const q of [[A,B,C,D],[F,E,H,G],[B,F,G,C],[E,A,D,H],[D,C,G,H],[B,A,E,F]]) parts.face(...q,hex,f);
    }
    function rod(p,q,r,hex,f=paint,n=7,end=r) {
      parts.rod(point(...p),point(...q),r,hex,f,n,end);
    }
    function face(p,q,r,t,hex,f=paint,uv) {
      parts.face(point(...p),point(...q),point(...r),point(...t),hex,f,uv);
    }
    function triangle(p,q,r,hex,f=paint) {
      parts.triangle(point(...p),point(...q),point(...r),hex,f,[0,0],[0,0],[0,0]);
    }
    function solid(u,v,w,d,low,high,extra) {
      const [cx,,cz]=point(u,0,v),hx=w/2,hz=d/2;
      const ex=Math.abs(c)*hx+Math.abs(s)*hz,ez=Math.abs(c)*hz+Math.abs(s)*hx;
      const o={minX:cx-ex,maxX:cx+ex,minZ:cz-ez,maxZ:cz+ez,minY:y+low,maxY:y+high,
        thin:true,underCanopy:true,obb:{cx,cz,hx,hz,cs:c,sn:-s},...extra};
      colliders.push(o);
      return o;
    }
    // A surface height in this local frame. Return -Infinity off it.
    function walk(r,at) { walks.push({x,z,c,s,y,r,at}); }
    function pad(w,d,hex,u=0,v=0,up=.015) {
      const n=Math.ceil(w/1.85),m=Math.ceil(d/1.85);
      const p=(i,j)=>base(u+w*(i/n-.5),v+d*(j/m-.5),up);
      for(let i=0;i<n;i++) for(let j=0;j<m;j++) {
        pads.face(p(i,j+1),p(i+1,j+1),p(i+1,j),p(i,j),hex,stone);
      }
    }
    function circle(u,v,r,hex,up=.016,inner=0,aspect=1,edge=null) {
      const n=Math.max(24,Math.ceil(7*r)), m=Math.ceil((r-inner)/1.1);
      const p=(i,j)=>{
        const a = i*2*Math.PI/n, radius = inner+j*((edge ? edge(a)*r : r)-inner)/m;
        return base(u+Math.cos(a)*radius,v+aspect*Math.sin(a)*radius,up);
      };
      for(let j=0;j<m;j++) for(let i=0;i<n;i++) {
        if (!j&&!inner) pads.triangle(p(i,j),p(i+1,j+1),p(i,j+1),hex,stone,[0,0],[0,0],[0,0]);
        else pads.face(p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),hex,stone);
      }
    }
    // Contour a narrow path to the terrain. Cut across the bisector of
    // each bend so consecutive segments meet along one edge.
    function path(line,width,hex,up=.018) {
      const rows=[];
      for (let i=0;i<line.length;i++) {
        const [u,v]=line[i];
        const [a,b]=line[Math.max(0,i-1)], [p,q]=line[Math.min(i+1,line.length-1)];
        const k=width*.5/Math.max(.01,Math.hypot(p-a,q-b));
        const row=[-1,1].map(s=>[u+s*(b-q)*k,v+s*(p-a)*k]);
        const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/1.36));
        const prev=rows.at(-1) || row;
        for(let j=1;j<=n;j++) rows.push(row.map(([i,z],m)=>[prev[m][0]+(i-prev[m][0])*j/n,prev[m][1]+(z-prev[m][1])*j/n]));
      }
      pads.skin(rows.map(row=>row.map(([u,v])=>base(u,v,up))),hex,stone,false);
    }
    return {x,z,y,a,point,level,base,box,rod,face,triangle,solid,walk,pad,circle,path};
  }
  function plaque(words,w=512,h=112,fill='#245c50',text='#f5f0d7') {
    return art.tile(w,h,(ctx,W,H)=>{
      ctx.fillStyle=fill;ctx.fillRect(0,0,W,H);
      ctx.strokeStyle=text;ctx.lineWidth=2;ctx.strokeRect(6,6,W-12,H-12);
      print(ctx,words,W/2,H/2,W*.85,H*.51,text,'bold 72px Arial');
    });
  }
  function top(x,z,h) {
    let out=-Infinity;
    for (const p of walks) {
      const dx=x-p.x,dz=z-p.z;
      if (Math.abs(dx)>p.r || Math.abs(dz)>p.r) continue;
      out=Math.max(out,p.y+p.at(p.c*dx+p.s*dz,p.c*dz-p.s*dx,h-p.y));
    }
    return out===-Infinity ? out : out-grade(x,z);
  }
  return {frame,art,plaque,flush,top,get b(){return parts;}};
}
