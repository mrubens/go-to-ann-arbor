// Rotary Centennial Playground. The round swing uses the same pendulum
// and rider pose as a belt seat. The other three are walk-on pieces.
import * as THREE from 'three/webgpu';
import { metalwork } from './metalwork.js';
import { both, tau, bend, oval, fir, plum, lime, amber } from './park-play-tools.js';

function moving(group,r,label,build,pivot=0) {
  const b=metalwork();
  build(b,{...b,point:(x,y,z)=>[x,y,z]});
  const m=new THREE.Mesh(b.geometry(),new THREE.MeshStandardNodeMaterial({
    vertexColors:true,roughness:.6,metalness:.12,side:THREE.DoubleSide
  }));
  m.name='Gallup '+label;
  m.position.set(r.x,r.y+pivot,r.z);
  m.rotation.set(0,-r.a,0,'YXZ');
  m.userData.terrain='set';
  m.userData.cullDistance=170;
  m.castShadow=m.receiveShadow=true;
  group.add(m);
  m.updateMatrixWorld();
  return m;
}

export function roundSwing(group,r,chain,pivot,tire=false) {
  const p=[0,pivot,0];
  for (const s of both) {
    const x=1.95*s;
    for (const t of both) {
      r.rod([x,r.level(x,t)-.12,t],[x,pivot,0],.082,plum);
      r.solid(x,t,.16,.18,-.1,1.55);
    }
    r.rod(p,[x*1.07,pivot,0],.084,plum);
    r.rod([x,pivot,0],[x,pivot+.12,0],.105,amber);
  }
  const m=moving(group,r,tire?'Whirlpool tire swing':'Oodle swing',b=>{
    if(tire) {
      for(let i=0;i<24;i++) {
        const point=j=>[.463*Math.cos(j*tau/24),-.074-chain,.463*Math.sin(j*tau/24)];
        b.rod(point(i),point(i+1),.126,0x322f2a,undefined,9);
        if(i%8===0) b.rod(point(i),[0,0,0],.023,0x737474);
      }
      return;
    }
    const at=(i,k=.64,y=.08)=>[k*Math.cos(i*tau/24),y-chain,k*Math.sin(i*tau/24)];
    b.rod([0,-chain-.092,0],[0,-chain,0],.61,0x494333,undefined,24);
    for(let i=0;i<24;i++) {
      b.rod(at(i),at(i+1),.086,amber,undefined,9);
      b.rod(at(i,.59,.083),at(i,.586,-.04),.033,fir);
      if(!(i%3)) b.rod(at(i,.52,.006),at(i,.08,.004),.008,0x8d816b);
    }
    for(const s of both) for(const t of both) {
      b.rod([s*.64,0,0],[s*.495,.08-chain,t*.405],.022,0x483c33);
      b.rod([s*.495,.08-chain,t*.405],[s*.51,.28-chain,t*.36],.046,fir);
    }
  },pivot);
  return {custom:m,base:m.matrix.clone(),x:r.x,z:r.z,theta:0,omega:0,pump:0,rider:null,phase:1.35};
}

function spinner(group,r) {
  const m=moving(group,r,'OmniSpin',b=>{
    b.rod([0,.075,0],[0,.224,0],1.14,0x87a12c,undefined,36);
    b.rod([0,.22,0],[0,.24,0],1.06,0xc6ba73,undefined,36);
    // Six scooped backrests, with the low gaps left open for transfer.
    for(let i=0;i<6;i++){
      const pts=Array.from({length:11},(_,j)=>{
        const t=i*tau/6+.088*j-.44, s=Math.sin(t),c=Math.cos(t);
        const h=.265+.56*Math.sin(Math.PI*j/10)**.6;
        return [[c*.96,.235,s*.96],[c*1.02,h,s*1.02],[c*1.106,h,s*1.106],[c*1.14,.206,s*1.14]];
      });
      b.skin(pts,i%2?0xb4c348:lime,undefined,false);
      for(let j=1;j<pts.length;j++) b.rod(pts[j-1][1],pts[j][1],.032,fir);
    }
    b.rod([0,.24,0],[0,.71,0],.082,plum);
    b.rod([0,.682,0],[0,.748,0],.275,amber,undefined,14);
  });
  r.walk(1.15,(x,z)=>x*x+z*z<1.14**2 ? .24 : -Infinity);
  r.solid(0,0,.18,.18,0,.71);
  let px=0,pz=0,w=0;
  return (dt,x,z,h)=>{
    const dx=x-px,dz=z-pz,d=x*x+z*z;
    if (d<1.55**2 && Math.abs(h-.24)<.68 && dx*dx+dz*dz<.75) {
      const spin=(z*dx-x*dz)/(Math.max(.4,d)*dt);
      w+=(Math.min(3,Math.max(-3,spin))-w)*(1-Math.exp(-4*dt));
    }
    px=x;pz=z;
    w*=Math.exp(-.84*dt);
    if (Math.abs(w)<.002) return;
    m.rotation.y+=w*dt;
    m.updateMatrixWorld();
  };
}

// A damped torsion spring about the fulcrum or the hanging links. Keep
// the substep short even at the phone frame rate.
function spring(move) {
  let v=0,value=0;
  return (dt,target)=>{
    if(!target && !v && !value) return;
    const n=Math.ceil(dt*90), step=dt/n;
    for(let i=0;i<n;i++) {
      v+=((target-value)*24-3.7*v)*step;
      value+=v*step;
    }
    if(!target && Math.abs(v)+Math.abs(value)<.0005) v=value=0;
    move(value);
  };
}

function seesaw(group,r) {
  for(const s of both) {
    r.rod([0,-.1,.31*s],[0,.478,.31*s],.176,fir);
    r.rod([-.28,.475,.31*s],[.28,.475,.31*s],.085,fir);
  }
  const m=moving(group,r,'We-saw',(b,q)=>{
    b.box(3.96,.136,.77,0,0,0,fir);
    b.box(3.82,.035,.68,0,.082,0,0xb8ab69);
    for (const s of both) {
      for(const t of both) {
        oval({b},q,[1.92*s,.075,.51*t],.355,.105,.365,amber);
        b.rod([1.92*s,-.024,.51*t],[1.77*s,-.024,.18*t],.055,fir);
        oval({b},q,[2.19*s,.285,.51*t],.104,.275,.36,amber);
        bend(q,[[s*1.57,.07,.27*t],[s*1.57,.49,.27*t],[s*1.54,.54,.32*t],[s*1.54,.54,.71*t]],.031,fir);
      }
      b.rod([s*.76,.08,0],[s*.76,.55,0],.038,fir);
      b.rod([s*.76,.55,-.34],[s*.76,.55,.34],.037,fir);
    }
  },.47);
  const tilt=spring(a=>{
    m.rotation.z=Math.max(-.148,Math.min(.148,a));
    m.updateMatrixWorld();
  });
  r.walk(2.24,(x,z)=>{
    const end=Math.abs(x)>1.62 && Math.abs(x)<2.21 && Math.abs(z)<.845 && Math.abs(z)>.19;
    if (!end && (Math.abs(x)>1.98 || Math.abs(z)>.38)) return -Infinity;
    return (end ? .65 : .57)+x*Math.tan(m.rotation.z);
  });
  return (dt,x,z,h)=>tilt(dt,Math.abs(x)<2.25 && Math.abs(z)<.84 && h<1.32 && h>-.1 ? -.067*x : 0);
}

function sway(group,r) {
  for(const s of both) for(const t of both) {
    r.rod([s*1.53,-.17,t*1.11],[s*1.53,1.01,t*1.11],.078,lime);
  }
  // Bug panels across the ends, a table in the centre, level entry at
  // each side. The whole floor glides on short links under the benches.
  const m=moving(group,r,'Sway Fun',(b,q)=>{
    b.box(3.04,.158,1.98,0,.116,0,0x494637);
    b.box(.61,.079,1.01,0,.8,0,fir);
    for(const s of both) {
      b.rod([0,.195,s*.337],[0,.8,s*.337],.035,fir);
      b.box(.48,.08,1.84,s*1.145,.55,0,0x92af37);
      for(let j=-4;j<=4;j++) b.rod([s*1.35,.19,j*.208],[s*1.35,.535,j*.208],.023,fir);
      for(const t of both) {
        const x=1.471*s,z=.473*t;
        oval({b},q,[x,.71,z],.099,.544,.512,0x659b40);
        for(let j=-1;j<2;j++) {
          bend(q,[[1.554*s,.4,z+.193*j],[1.58*s,.716,z+.205*j],[1.55*s,1.08,z+.16*j]],.022,lime);
        }
        bend(q,[[x,1.12,z],[x,1.45,.39*t],[x,1.58,.27*t],[x,1.59,.19*t],[x,1.47,.155*t]],.032,lime);
        oval({b},q,[x,1.362,.16*t],.115,.115,.115,0xc4c6bd);
        oval({b},q,[x+.097*s,1.368,.16*t],.03,.061,.065,0x353634);
      }
    }
  });
  const sway=spring(a=>{
    m.position.x=r.x+Math.cos(r.a)*a;
    m.position.z=r.z+Math.sin(r.a)*a;
    m.position.y=r.y+.84*a*a;
    m.updateMatrixWorld();
  });
  let last=0;
  const shift=()=>Math.cos(r.a)*(m.position.x-r.x)+Math.sin(r.a)*(m.position.z-r.z);
  r.walk(1.96,(x,z)=>{
    const u=Math.abs(x-shift());
    if (Math.abs(z)>.99 || u>1.51) return -Infinity;
    const high=u>.905 && Math.abs(z)<.92, counter=u<.3 && Math.abs(z)<.51;
    return (counter ? .84 : high ? .59 : .195)+m.position.y-r.y;
  });
  return (dt,x,z,h)=>{
    const dx=x-last;
    last=x;
    const on=Math.abs(x-shift())<1.54 && Math.abs(z)<1.026 && h>-.16 && h<1.21;
    sway(dt,on ? Math.min(.235,Math.max(-.235,x*.136+Math.max(-.13,Math.min(.13,dx/dt*.05)))) : 0);
  };
}

export function rotaryRides(group,site,chain,pivot) {
  const movers=[];
  function mount(build,x,z,angle=0) {
    const r=site.frame(x,z,angle),update=build(group,r),c=Math.cos(angle),s=Math.sin(angle);
    movers.push((dt,p)=>{
      const dx=p.x-x,dz=p.z-z;
      update(dt,dx*c+dz*s,dz*c-dx*s,p.y-r.y);
    });
  }
  mount(spinner,4502.5,678.15);
  mount(sway,4511.9,655.16,.36);
  mount(seesaw,4541.4,648.8,-.25);
  const swing=roundSwing(group,site.frame(4547.28,648.92,-.24),chain,pivot);
  return {swing,update(dt,p){for(const move of movers) move(dt,p);}};
}
