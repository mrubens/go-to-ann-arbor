import * as THREE from 'three/webgpu';
import { attribute, diffuseColor, float, fract, mix, normalWorld, positionLocal, positionWorld, sin, smoothstep, texture, time, uniform, uv, vec2, vec3 } from 'three/tsl';
import { grade, parkModel, timber, stone, paint } from './park-model.js';
import { richLights } from './device-tier.js';

// Two courses of staggered pavers, a steel liner and split, charred logs.
function pit(f) {
  const brick = [0x786357,0x987965,0x8b7463,0x766356,0x877465];
  for (let row=0;row<2;row++) for (let i=0;i<14;i++) {
    const p = (u,y,r) => {
      const a = Math.PI*(i+.5*row+u)/7;
      return [Math.sin(a)*r,y,Math.cos(a)*r];
    };
    const h = .15*row, low = row ? .14 : -.08, tint=brick[(i+2*row)%5];
    const a=p(.013,h+.14,.57), b=p(.987,h+.14,.57);
    const c=p(.987,h+.14,.405), d=p(.013,h+.14,.405);
    f.face(a,b,c,d,tint,stone);
    f.face(p(.013,low,.57),p(.987,low,.57),b,a,tint,stone);
    f.face(p(.013,low,.405),p(.013,low,.57),a,d,tint,stone);
    f.face(p(.987,low,.57),p(.987,low,.405),c,b,tint,stone);
    if (row) f.face(p(0,.1,.403),p(0,.295,.403),p(1,.295,.403),p(1,.1,.403),0x282429,paint);
  }
  f.rod([0,.05,0],[0,.194,0],.42,0x341c14,stone,24);
  for (let i=0;i<6;i++) {
    const a=i*1.86, x=Math.sin(a), z=Math.cos(a), h=.3+i*.03;
    f.rod([x*.305,.235,z*.305],[-x*.21,h,-z*.21],.067,i%2 ? 0x341b12 : 0x1e1614,timber,6,.056);
    f.rod([x*.305,.235,z*.305],[x*.311,.235,z*.311],.052,0x915531,timber,6);
  }
}

// Slatted garden chair, with a fan-shaped back and wide armrests.
// The +Z edge is the front, the sitter leans back in the -Z direction.
function chair(f,wood) {
  for (const sign of [-1,1]) {
    const x=.296*sign;
    f.box(.057,.63,.077,x,.262,.176,wood,timber);
    f.rod([x,-.06,-.36],[x,.4,.22],.05,wood,timber,4);
    f.box(.106,.04,.66,x,.582,-.024,wood,timber);
    f.box(.04,.13,.07,x,.49,-.236,wood,timber);
  }
  for (let i=-3;i<=3;i++) {
    const x=i*.077, u=i*.097, y=1.1-.014*i*i;
    const p=(s,z)=>[x+s*.034,.37,z-.216];
    const q=(s,z)=>[u+s*.044,y,z-.38];
    f.face(p(-1,0),p(1,0),q(1,0),q(-1,0),wood,timber);
    f.face(q(-1,0),q(1,0),q(1,-.03),q(-1,-.03),wood,timber);
    f.face(p(-1,-.03),q(-1,-.03),q(-1,0),p(-1,0),wood,timber);
    f.face(p(1,0),q(1,0),q(1,-.03),p(1,-.03),wood,timber);
    f.face(p(1,-.03),p(-1,-.03),q(-1,-.03),q(1,-.03),wood,timber);
  }
  for (let j=0;j<6;j++) f.box(.555,.034,.076,0,.351+.009*j,j*.081-.17,wood,timber);
  f.box(.63,.064,.047,0,.688,-.33,wood,timber);
  f.box(.56,.066,.048,0,.323,.211,wood,timber);
}

// Thin overlapping tongues at different depths. Distort their edges
// with noise carried upward in the plume. A few sparks break away.
export function flames(root,max) {
  const data = new Uint8Array(64*64);
  let seed=8113;
  for (let i=0;i<data.length;i++) data[i]=(seed=Math.imul(seed,1664525)+1013904223)>>>24;
  const noise = new THREE.DataTexture(data,64,64,THREE.RedFormat);
  noise.wrapS=noise.wrapT=THREE.RepeatWrapping;
  noise.minFilter=noise.magFilter=THREE.LinearFilter;
  noise.needsUpdate=true;
  const pos=[], coords=[], info=[], index=[];
  for (let i=0;i<30;i++) {
    const spark=i>=14, a=i*2.41, r=i<3?.04:.125+.078*Math.cos(i*7);
    const w=spark ? .006 : .115+.068*Math.sin(a*1.34), h=spark ? .025 : .54+.23*Math.cos(a*.8);
    const levels=spark ? 1 : 8;
    for (let k=0;k<=levels;k++) {
      const j=pos.length/3, v=k/levels;
      for (const u of [0,1]) {
        const x=(u-.5)*w*2;
        pos.push(Math.sin(a)*r+Math.cos(a)*x, .21+h*v, Math.cos(a)*r-Math.sin(a)*x);
        coords.push(u,v);
        info.push(i*.631,spark?1:0);
      }
      if (k<levels) index.push(j,j+1,j+3,j,j+3,j+2);
    }
  }
  const geo=new THREE.InstancedBufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(coords,2));
  geo.setAttribute('aFlame',new THREE.Float32BufferAttribute(info,2));
  geo.setIndex(index);
  geo.instanceCount=0;
  const fires=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4);
  geo.setAttribute('aPit',fires);
  const m=new THREE.MeshBasicNodeMaterial({depthWrite:false,transparent:true,side:THREE.DoubleSide,
    blending:THREE.AdditiveBlending,toneMapped:false,fog:false});
  m.forceSinglePass=true;
  const pit=attribute('aPit','vec4'), strand=attribute('aFlame','vec2');
  const wind=uniform(new THREE.Vector2()), phase=strand.x.add(pit.w), spark=strand.y;
  const t=time.add(phase), lift=fract(t.mul(.53).add(sin(phase.mul(14)))).mul(spark);
  const u=uv().x, v=uv().y;
  const h=positionLocal.y.sub(.21);
  const shift=h.mul(h).add(lift);
  const twist=t.mul(7.3).sub(h.mul(12.6));
  const curlX=sin(t.mul(6.73)).add(sin(twist).mul(.91));
  const curlZ=sin(t.mul(4.1)).add(sin(twist.mul(.71)).mul(.78));
  const lean=wind.mul(shift.mul(shift)).add(vec2(curlX,curlZ).mul(shift).mul(.19));
  const rise=h.mul(sin(t.mul(11)).mul(.13).add(sin(t.mul(18)).mul(.09))).add(lift.mul(1.48));
  m.positionNode=positionLocal.add(pit.xyz).add(vec3(lean.x,rise,lean.y));
  const p=vec2(phase.add(u.mul(.028)),v.mul(.084).sub(time.mul(.21)));
  const curl=texture(noise,p).r.sub(.5).add(texture(noise,p.mul(2.4)).r.sub(.5).mul(.44));
  const width=u.sub(.5).add(curl.mul(v).mul(.55)).abs().mul(2);
  const edge=float(1).sub(v.mul(.84)).add(curl.mul(.58)).sub(width);
  const heat=smoothstep(-.14,.47,edge).mul(smoothstep(.34,1,v).oneMinus()).mul(smoothstep(.29,.5,u.sub(.5).abs()).oneMinus());
  const ember=smoothstep(.14,.52,uv().sub(.5).length()).oneMinus().mul(smoothstep(.14,.82,lift).oneMinus());
  const tint=mix(vec3(1,.069,.007),vec3(1,.61,.13),heat.mul(heat));
  m.colorNode=mix(tint.mul(1.27),vec3(2.8,.84,.16),spark);
  m.opacityNode=mix(heat.mul(.87),ember.mul(smoothstep(.13,.4,lift)),spark);
  const mesh=new THREE.Mesh(geo,m);
  mesh.name='Embers and flame';
  mesh.frustumCulled=false;
  root.add(mesh);
  geo.addEventListener('dispose',()=>{ noise.dispose(); m.dispose(); });
  return {
    mesh,
    breeze(w) { wind.value.copy(w.dir).multiplyScalar(w.speed*.087); },
    set(sites) {
      let i=0;
      for (const site of sites) fires.setXYZW(i++,site.x,site.y,site.z,site.phase);
      geo.instanceCount=i;
      fires.needsUpdate=true;
    }
  };
}

// The phone and lighter graphics presets omit clustered point lights.
// Shade just this group, and lay one soft pool across the actual slope.
// No extra light loop or shader change for the rest of the city.
function localGlow(root,materials) {
  const source=uniform(new THREE.Vector3()), power=uniform(0);
  const ray=source.sub(positionWorld);
  const side=normalWorld.dot(ray.normalize()).max(0).mul(.92).add(.08);
  const gain=side.mul(power).div(ray.dot(ray).add(.32));
  const warmth=vec3(1,.312,.077).mul(gain).mul(diffuseColor.rgb);
  for (const m of materials) m.emissiveNode=m.emissiveNode ? m.emissiveNode.add(warmth) : warmth;
  const g=new THREE.PlaneGeometry(7,7,8,8).rotateX(-Math.PI/2);
  const mat=new THREE.MeshBasicNodeMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false});
  const r=uv().sub(.5).length();
  mat.colorNode=vec3(.072,.027,.006).mul(power).mul(smoothstep(.025,.49,r).oneMinus().pow(2));
  const glow=new THREE.Mesh(g,mat);
  glow.name='Light on the lawn';
  glow.visible=false;
  root.add(glow);
  let last;
  return light=>{
    glow.visible=!!light;
    power.value=light ? light.intensity*.044*Math.min(1,(52-light.distance)/18) : 0;
    if (!light || light===last) return;
    last=light;
    const {x,z}=light;
    source.value.set(x,light.g+light.y,z);
    glow.position.set(x,light.g,z);
    glow.updateMatrixWorld(true);
    const p=g.attributes.position;
    for (let i=0;i<p.count;i++) p.setY(i,grade(x+p.getX(i),z+p.getZ(i))-light.g+.028);
    p.needsUpdate=true;
  };
}

export function fireRing(root,max,people) {
  const temp=new THREE.Group(), model=parkModel(temp,[],'Backyard',16);
  const f=model.frame(0,0,0,0), matrix=new THREE.Matrix4();
  function batch(name,count) {
    model.flush(name);
    const proto=temp.children.pop();
    const mesh=new THREE.InstancedMesh(proto.geometry,proto.material,count);
    mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.frustumCulled=false;
    root.add(mesh);
    return mesh;
  }
  pit(f);
  const pits=batch('Fire rings',max);
  chair(f,0x98583a);
  const cedar=batch('Cedar chairs',4*max);
  chair(f,0x326055);
  const green=batch('Painted chairs',4*max);
  const fire=flames(root,max);
  function put(mesh,p) {
    mesh.setMatrixAt(mesh.count++,matrix.makeRotationY(p.yaw || 0).setPosition(p.x,p.y,p.z));
  }
  return {
    breeze:fire.breeze,
    light:richLights() ? null : localGlow(root,[pits.material,...people.map(m=>m.material)]),
    place(sites) {
      pits.count=cedar.count=green.count=0;
      const list=[...sites];
      for (const site of list) {
        put(pits,site);
        for (const seat of site.seats) put(site.wood?cedar:green,seat);
      }
      for (const mesh of [pits,cedar,green]) {
        mesh.visible=mesh.count>0;
        mesh.instanceMatrix.needsUpdate=true;
      }
      fire.set(list);
    }
  };
}
