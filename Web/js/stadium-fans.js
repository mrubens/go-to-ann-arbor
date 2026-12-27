// One instanced draw for the whole student section and grandstands. A
// seated figure is just a lap, a jersey and a head in a knit cap. These
// seats share the bowl builder's rays, row heights and aisle cutouts.
import * as THREE from 'three/webgpu';
import { attribute, mix, positionGeometry, positionLocal, vec3, sin, time } from 'three/tsl';
import { stadiumGround, groundHeight } from './terrain.js';
import { LIFT } from './ground-lifts.js';
import { YOST, CRISLER } from './arena-sites.js';
import { arenaSeats } from './arena-stands.js';
import { STADIUM, N, STADIUM_ROWS as ROWS, AISLE_EVERY, AISLE_IN, CONCOURSE, SEAT_TOP, WALL_TOP } from './stadium-shape.js';
import { mixSeed } from './game-day-paths.js';

function fan(indoor) {
  const g = new THREE.BufferGeometry();
  // Three weights choose between the team's colours, skin and denim.
  const v = [], dye = [], triangles = [];
  function band(y,w,d,z,jersey,skin,x=0) {
    const offset = v.length/3;
    v.push(x-w,y,z+d, x+w,y,z+d, x+w,y,z-d, x-w,y,z-d);
    for (let j=0; j<4; j++) dye.push(jersey,skin);
    return offset;
  }
  function connect(a,b) {
    for (let j=0;j<4;j++) {
      const k = (j+1)%4;
      triangles.push(a+j,a+k,b+k,a+j,b+k,b+j);
    }
  }
  const legs = band(0,.15,.23,.115,0,0);
  const waist = band(.18,.16,indoor ? .135 : .19,indoor ? .016 : .085,1,0);
  const shoulders = band(.53,indoor ? .181 : .221,.14,-.02,1,0);
  const neck = band(.63,.095,.1,-.02,1,0);
  const face = indoor ? band(.63,.061,.061,.049,0,.81) : band(.63,.091,.089,.005,0,1);
  const hat = band(.81,.103,.11,0,0,.8);
  // The back of the head is hair or a cap, never a second face.
  for (const i of [face+2,face+3,hat+2,hat+3]) dye[2*i+1] = 0;
  connect(legs,waist);
  connect(waist,shoulders);
  connect(shoulders,neck);
  if (indoor) {
    // Much closer views in the smaller arenas. Rest the sleeves on
    // the lap and tuck the feet back under the knees on the bleachers.
    for (const s of [-1,1]) {
      const sleeve = band(.48,.044,.066,.006,.89,0,s*.181);
      const elbow = band(.22,.047,.069,.095,.68,0,s*.166);
      const wrist = band(.21,.04,.041,.246,.32,.32,s*.087);
      connect(elbow,sleeve);
      connect(wrist,elbow);
      const knee = band(.145,.076,.065,.34,.02,0,s*.087);
      const foot = band(-.375,.052,.059,.291,0,0,s*.084);
      connect(foot,knee);
    }
    const brow = band(.76,.088,.099,.016,0,.96);
    const hair = band(.774,.102,.101,.006,.04,0);
    for (const i of [brow+2,brow+3]) dye[2*i+1]=0;
    connect(face,brow);
    connect(brow,hair);
    connect(hair,hat);
    for (let i=hat; i<hat+4; i++) dye[2*i+1]=0;
  } else connect(face,hat);
  const top = band(.88,.073,.076,0,.24,0);
  connect(hat,top);
  triangles.push(top,top+1,top+2,top,top+2,top+3);
  g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
  g.setAttribute('dye',new THREE.Float32BufferAttribute(dye,2));
  g.setIndex(triangles);
  g.computeVertexNormals();
  return g;
}

export function fillBowl(small) {
  const ground = stadiumGround();
  const rays = STADIUM.rIn.map((r,k) => {
    const a = k*2*Math.PI/N, start = r+AISLE_IN;
    const step = (STADIUM.rOut[k]-CONCOURSE-start)/ROWS;
    return row => {
      const d = start + (row+.56)*step;
      return [STADIUM.cx+d*Math.cos(a),STADIUM.cz+d*Math.sin(a)];
    };
  });
  const positions = [];
  for (let row=0; row<ROWS; row++) {
    if (row === 46 || row === 62) continue;
    const y = ground + WALL_TOP + (row+1)*(SEAT_TOP-WALL_TOP)/ROWS;
    for (let k=0; k<N; k++) {
      if (k%AISLE_EVERY === 0) continue;
      const [x,z] = rays[k](row), [u,v] = rays[(k+1)%N](row);
      const dx = u-x, dz = v-z;
      const n = Math.round(Math.hypot(dx,dz)/(small ? .67 : .51));
      const angle = Math.atan2(-dz,dx);
      for (let j=0; j<n; j++) {
        const seed = (row*N+k)*40+j;
        if (mixSeed(seed+293) < (small ? .26 : .09)) continue;
        const t = (j+.4+.2*mixSeed(seed+17))/n;
        // Shuffle as we build. A prefix of this array fills all sections
        // evenly, and the same fans keep their seats as more arrive.
        const at = Math.floor(mixSeed(seed+631)*(positions.length+1));
        const p = {x:x+t*dx,y,z:z+t*dz,angle,seed};
        if (at < positions.length) positions.push(positions[at]);
        positions[at] = p;
      }
    }
  }
  return seatedFans(positions, small, 'Michigan Stadium crowd',
    new THREE.Sphere(new THREE.Vector3(STADIUM.cx,ground,STADIUM.cz), Math.max(...STADIUM.rOut)+2));
}

export function fillArena(hockey, small) {
  const {x, z} = hockey ? YOST : CRISLER;
  const floor = groundHeight(x,z) + LIFT.paving + LIFT.over;
  const positions = [];
  let id = hockey ? 20000 : 40000;
  arenaSeats(hockey, (dx,dy,dz,angle,upper) => {
    const seed = id++;
    if (mixSeed(seed+293) < (small ? .44 : .07) + (upper ? .15 : 0)) return;
    const at = Math.floor(mixSeed(seed+631)*(positions.length+1));
    if (at < positions.length) positions.push(positions[at]);
    positions[at] = {x:x+dx,y:floor+dy+.42,z:z+dz,angle,seed};
  });
  return seatedFans(positions, small, hockey ? 'Yost crowd' : 'Crisler crowd',
    new THREE.Sphere(new THREE.Vector3(x, floor+7, z), 55), true);
}

function seatedFans(positions, small, name, bounds, indoor=false) {
  const g = fan(indoor), m = new THREE.MeshStandardNodeMaterial({ roughness:.95 });
  const shirts = new THREE.InstancedBufferAttribute(new Float32Array(positions.length*3),3);
  const skin = new THREE.InstancedBufferAttribute(new Float32Array(positions.length),1);
  g.setAttribute('jersey',shirts);
  g.setAttribute('tone',skin);
  const weights = attribute('dye','vec2');
  const cloth = mix(vec3(.024,.04,.076),attribute('jersey','vec3'),weights.x);
  const tone = attribute('tone','float');
  m.colorNode = mix(cloth,vec3(.75,.43,.27).mul(tone),weights.y);
  // Hide just the proxies replaced by an animated person at arm's reach.
  m.positionNode = positionLocal.add(vec3(0,tone.lessThan(0).select(-80,0),0));
  if (indoor) {
    m.emissiveNode = m.colorNode.mul(.116);
    m.colorNode = m.colorNode.mul(.59);
    m.userData.snow = 0;
    // A slight shift of weight above the waist, with a different pace
    // and phase per seat. Keep all the contact points still.
    const phase = time.mul(tone.mul(.44).add(1.02)).add(tone.mul(250));
    // positionLocal already includes the elevation of the bleachers.
    const spine = positionGeometry.y.sub(.2).max(0);
    m.positionNode = m.positionNode.add(vec3(sin(phase).mul(.048),0,sin(phase.mul(1.3)).mul(.093)).mul(spine));
  }
  const crowd = new THREE.InstancedMesh(g,m,positions.length);
  crowd.name = name;
  crowd.receiveShadow = true;
  const root = new THREE.Object3D(), color = new THREE.Color();
  const bins = new Map(), binsize = indoor ? 4 : small ? 6 : 8;
  const key = (x,z) => x*1024+z;
  for (let i=0; i<positions.length; i++) {
    const { x,y,z,angle,seed } = positions[i], t = mixSeed(seed+271);
    color.setHex(t<.46 ? 0xffcb05 : t<.82 ? 0x142c51 : t<.89 ? 0x334f75 : t<.96 ? 0xe9e6dc : 0x8b8e95);
    color.multiplyScalar(.66+mixSeed(seed+413)*.43);
    shirts.setXYZ(i,color.r,color.g,color.b);
    skin.setX(i,.25+.82*mixSeed(seed+21));
    root.position.set(x,y-.02,z);
    root.scale.set(.86+.23*mixSeed(seed+12),.88+.23*mixSeed(seed+724),1);
    root.rotation.y = angle + .38*(mixSeed(seed+395)-.5);
    root.updateMatrix();
    crowd.setMatrixAt(i,root.matrix);
    const bin = key(Math.floor(x/binsize),Math.floor(z/binsize));
    if (!bins.has(bin)) bins.set(bin,[]);
    bins.get(bin).push(i);
  }
  // The bounds must cover the final crowd, even at the first arrival.
  crowd.boundingSphere = bounds;
  // Keep detailed rigs only for this small moving window. The rest of
  // the stadium needs no per-frame pose, bone data or distance checks.
  const nearby = new Map(), eye = new THREE.Vector3();
  const point = new THREE.Vector3(), forward = new THREE.Vector3();
  const seats = crowd.instanceMatrix.array;
  function visit(camera, draw) {
    eye.copy(camera.position);
    const a = Math.floor(eye.x/binsize), b = Math.floor(eye.z/binsize);
    camera.getWorldDirection(forward);
    for (const p of nearby.values()) p.keep = false;
    let changed = false;
    for (let x=a-1; x<=a+1; x++) for (let z=b-1; z<=b+1; z++) {
      const ids = bins.get(key(x,z));
      if (!ids) continue;
      for (const i of ids) {
        if (i >= crowd.count) continue;
        const j = i*16;
        point.fromArray(seats,j+12).sub(eye);
        if (point.lengthSq() > binsize*binsize || point.dot(forward)<-1.25) continue;
        let p = nearby.get(i);
        if (!p) {
          const id = 50000+i;
          p = {id, seat:{y:seats[j+13]+.04}, spot:{pose:'sit',h:.46}, phase:mixSeed(id)};
          nearby.set(i,p);
          skin.setX(i,-skin.getX(i));
          changed = true;
        }
        p.keep = true;
        draw(p,seats[j+12],seats[j+14],Math.atan2(seats[j+8],seats[j+10]),eye);
      }
    }
    for (const [i,p] of nearby) if (!p.keep) {
      skin.setX(i,-skin.getX(i));
      nearby.delete(i);
      changed = true;
    }
    if (changed) skin.needsUpdate = true;
  }
  function clear() {
    if (!nearby.size) return;
    for (const i of nearby.keys()) skin.setX(i,-skin.getX(i));
    nearby.clear();
    skin.needsUpdate = true;
  }
  return { mesh:crowd, visit, clear };
}
