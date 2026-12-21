// The bathhouse sits between the arena and the two basins. Keep the
// approach from the loop drive open to the ice and to the pool gate.
// https://www.a2gov.org/parks-and-recreation/parks-and-places/buhr-ice-arena-and-pool/
import { arena, arenaPoint } from './buhr-site.js';
import { brick, ink, stone, windowPane } from './park-model.js';

const blue=0x234d79, white=0xe9e5d8, trim=0xb6b5ab, steel=0x464d52;

function admissions(site,r,original,pv) {
  const {box,face,solid}=r;
  const wall=0x9a7059;
  // Pool side, changing rooms, west service wing and the taller
  // warming room on the north end. Each roof has its own fascia.
  function wing(x,z,w,d,h,replaces) {
    box(w,h+.42,d,x,(h-.42)/2,z,wall,brick);
    box(w+.45,.2,d+.45,x,h,z,steel);
    box(w+.25,.05,d+.25,x,h+.11,z,0x848787,stone);
    box(w+.07,.16,d+.07,x,h-.23,z,trim,stone);
    solid(x,z,w,d,-.58,h+.135,{thin:false,underCanopy:false,replaces});
  }
  wing(-6.27,38.08,37.38,6.88,3.45,original);
  wing(-12.03,31.35,29.91,6.59,3.33);
  wing(-19.17,26.73,11.26,2.67,3.25);
  wing(7.64,30.43,17.27,16.84,3.9);
  for(const x of [-24,-19,-13,-8,1,9]) {
    box(1.43,2.37,.12,x,1.12,41.67,trim);
    box(1.27,2.28,.072,x,1.1,41.747,blue);
    box(.92,.57,.03,x,1.81,41.8,0x354d58,windowPane);
    box(.34,.067,.07,x+.33,1.02,41.8,trim);
  }
  // Solar racks staggered across both roof levels.
  for(const [x,v,y,n] of [[-21,29,3.52,17],[-18,36.2,3.65,14],[.2,28.1,4.09,13],[.2,34.1,4.09,13]]) {
    for(let i=0;i<n;i++) for(let j=0;j<2;j++) {
      const a=x+1.14*i,b=a+1.119,z=v+1.96*j,h=y+(1-j)*.29;
      face([a,h,z+1.95],[b,h,z+1.95],[b,h+.29,z],[a,h+.29,z],blue,ink,pv);
      if (!j && !(i%3)) box(.065,.56,.08,a+.06,y+.23,z,steel);
    }
  }
  for(const x of [-21,-18,-15]) {
    box(2.02,.87,1.64,x,3.82,26.93,0xbdbcb3);
    for(let i=0;i<5;i++) box(1.78,.04,.03,x,3.64+i*.1,26.1,steel);
  }
  // Rental window, paired doors and windows facing the arena.
  for(let i=0;i<8;i++) {
    const x=.79+i*1.94;
    box(1.88,1.56,.095,x,1.74,21.951,trim);
    box(1.72,1.37,.08,x,1.74,21.87,0x324653,windowPane);
    box(.065,1.43,.06,x,1.74,21.79,white);
    box(1.93,.12,.34,x,.92,21.81,0x7b756d,stone);
  }
  for(const z of [24,25.87,27.74,31,32.08,35.3,36.38]) {
    const door=z>30;
    box(.14,door?2.48:1.45,door?1.09:1.83,16.32,door?1.1:1.62,z,door?blue:trim);
    box(.077,1.1,door?.89:1.67,16.424,1.69,z,0x3e515d,windowPane);
    if(door) box(.085,.063,.81,16.48,.94,z,white);
  }
  box(3,.16,11.5,17.58,3.06,31.55,0x325782);
  box(.18,.53,11.52,19.05,2.89,31.55,blue);
  for(const z of [26,37]) {
    box(.14,3.34,.14,18.91,1.32,z,trim);
    solid(18.91,z,.15,.15,-.46,3.08);
  }
  const sign=site.plaque('BUHR PARK   •   POOL & ICE ARENA',512,72,'#1c4676','#f5f4e9');
  face([19.15,2.63,33.69],[19.15,2.63,29.48],[19.15,3.14,29.48],[19.15,3.14,33.69],blue,ink,sign);
  // Walks are flush to the gate, the gallery and the existing sidewalk.
  for(const [x,z,w,d] of [[20.21,30.26,8.08,17.54],[32.1,29.31,15.95,3.3],[24.3,20.08,16.13,4.43],[-8.74,20.12,49.96,4.1],[14.65,40.34,3.7,3.22]]) {
    r.pad(w,d,0xbeb7a7,x,z);
  }
  for(const x of [25.8,32.8,39]) r.pad(.045,3.3,0x8f897e,x,29.31,.024);
  site.flush('bathhouse and approach',476);
}

function sunshade(r,x,z) {
  const y=r.level(x,z);
  const corners=[[1,1],[1,-1],[-1,-1],[-1,1]].map(([a,b])=>{
    const u=x+2*a,v=z+2*b;
    r.rod([u,r.level(u,v),v],[u,y+2.47,v],.045,steel);
    r.solid(u,v,.095,.095,y-.18,y+2.52);
    return [u,y+2.46,v];
  });
  for(let i=0;i<4;i++) {
    const a=corners[i],b=corners[(i+1)%4];
    r.triangle(a,b,[x,y+3.37,z],i%2?0x898e8d:0x929998);
    r.rod(a,b,.055,steel);
  }
}

function lounge(site,seats,x,z,a) {
  const r=site.frame(...arenaPoint(x,z),a+arena[2]);
  for(const s of [-1,1]) {
    const u=.323*s;
    for(const v of [-.29,.67]) r.box(.046,.36,.054,u,.19,v,white);
    r.box(.052,.076,1.2,u,.385,.24,white);
    r.rod([u,.38,-.32],[u,.88,-.925],.037,white,undefined,5);
  }
  const fabric=0x4086b0;
  r.box(.61,.05,1.14,0,.389,.258,fabric);
  r.face([-.311,.414,-.312],[.311,.414,-.312],[.311,.896,-.917],[-.311,.896,-.917],fabric);
  const chair=r.solid(0,-.128,.7,1.27,.074,.825);
  seats.push({x:r.x,y:r.y+.414,z:r.z,yaw:-r.a,kind:'bench',box:chair});
}

function poolSide(site,r,seats) {
  // Light-coloured pavers pick out the edge of the L. The real water,
  // lane lines, ladders and outer screen live with the other city pools.
  for(const [x,z,w,d] of [[-.2,48.68,25.5,.76],[12.55,56.97,.78,15.98],[-12.94,62.3,.82,26.44],
      [6.64,65.07,11.9,.76],[1.55,70.57,.78,10.3],[-5.64,75.8,13.64,.74]]) {
    r.pad(w,d,0xb6806d,x,z,.045);
  }
  for(let i=0;i<25;i++) if(i%7!==5) lounge(site,seats,16.85,47+i*1.235,Math.PI/2);
  for(let i=0;i<19;i++) if(i!==10) lounge(site,seats,-14.6+i*1.41,80.12,Math.PI);
  for(const [u,v] of [[-13.76,79.3],[-9.51,79.3],[-5.26,79.3],[-1.01,79.3],[21.38,51],[21.38,55.25],
                      [29.1,57.87],[29.1,62.13],[24.84,62.13]]) sunshade(r,u,v);
  // A blue and yellow deck umbrella over the round table by the well.
  const x=6.06,z=68.72,h=r.level(x,z);
  r.rod([x,h,z],[x,h+2.7,z],.04,steel);
  r.rod([x,h+.812,z],[x,h+.87,z],1.018,0x4478a9,undefined,20);
  r.solid(x,z,1.65,1.65,h,h+.87);
  for(let i=0;i<16;i++) {
    const p=(t)=>[x+2.08*Math.cos(t*Math.PI/8),h+2.31,z+2.08*Math.sin(t*Math.PI/8)];
    r.triangle(p(i),p(i+1),[x,h+2.86,z],i%2?0x246097:0xf4d362);
  }
  // Low spray fixtures in the shallow water. The stem extends to the
  // floor so they are still mounted when the pool is drained.
  for(const [u,v,col] of [[24.5,71.9,0xd4583f],[27.9,79.6,0x2184a0]]) {
    const y=r.level(u,v);
    r.rod([u,y-.63,v],[u,y+.97,v],.056,col);
    r.rod([u,y+.97,v],[u,y+1.15,v],.076,col,undefined,8,.32);
    r.rod([u,y+1.15,v],[u,y+1.24,v],.318,0xe3ab40,undefined,8,.048);
    r.solid(u,v,.12,.12,y-.72,y+1.15);
  }
  site.flush('pool deck',264);
}

export function buhrBath(site,seats,original,pv) {
  const r=site.frame(...arena);
  admissions(site,r,original,pv);
  poolSide(site,r,seats);
}
