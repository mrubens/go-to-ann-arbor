// The calendar, the parked cars, the campers and every solid part of the
// setup use one attendance decision, even when changing dates in place.
import * as THREE from 'three/webgpu';
import { TIER, XBOX } from './device-tier.js';
import { LIFE, onStreetLife } from './street-life.js';
import { grade } from './park-model.js';
import { lots, tailgateLayout, attends, tailgateSession } from './tailgate-site.js';
import { tailgateProps } from './tailgate-props.js';
import { supporter, fanDistance, routeFan } from './game-days.js';
import { approach, followLane, mixSeed } from './game-day-paths.js';
import { PersonCrowd } from './pedestrians.js';
import { poseOf } from './shop-interiors.js';

const small = TIER.name === 'phone' || XBOX;
const back = Math.PI;
function camp(site,colliders) {
  const { angle, id, canopy, boards } = site, c = Math.cos(angle), s = Math.sin(angle);
  const parts = [], guests = [], walls = [];
  const at = (u,v,a=0) => {
    const x = site.x+c*u-s*v, z = site.z+s*u+c*v;
    return {x,z,y:grade(x,z),yaw:a-angle};
  };
  function piece(key,u,v,a=0) {
    const p = {key,...at(u,v,a)};
    parts.push(p);
    return p;
  }
  function solid(p,w,d,h) {
    const {x,y,z,yaw} = p, cs = Math.cos(yaw), sn = Math.sin(yaw), hx = w/2, hz = d/2;
    const dx = Math.abs(cs)*hx+Math.abs(sn)*hz, dz = Math.abs(sn)*hx+Math.abs(cs)*hz;
    const box = { minX:x-dx,maxX:x+dx,minZ:z-dz,maxZ:z+dz,minY:y-.23,maxY:-Infinity,
      thin:true,underCanopy:true,obb:{cx:x,cz:z,hx,hz,cs,sn} };
    colliders.push(box);
    walls.push({box,top:y+h});
  }
  function guest(p,pose) {
    const seed = id*10+guests.length+90000;
    const g = {...p,seed,phase:mixSeed(seed+13),spot:{pose,h:.444}};
    guests.push(g);
    return g;
  }
  if (canopy) {
    piece(['blue','yellow','blue','white','blue'][id%5],0,0);
    for (const u of [-1.42,1.42]) for (const v of [-1.42,1.42]) solid(at(u,v),.083,.083,2.17);
  }
  if (id%3===0) {
    piece('flag',-1.63,-1.28,.33*(id%4)-.55);
    solid(at(-1.63,-1.28),.077,.077,4.8);
  }
  solid(piece('lunch',0,-.74),1.83,.74,.76);
  solid(piece('cooler',-1.3,-.67,.18),.674,.43,.43);
  const chair = (u,v,a,occupied) => {
    const p = piece((id+parts.length)%3 ? 'chair' : 'seat',u,v,a);
    solid(p,.57,.55,.82);
    if (occupied) guest(p,'sit');
  };
  chair(-.97,.56,.58,id%5!==0);
  chair(.92,.62,-.44,id%4===0);
  chair(-1.13,2.22,2.26,id%3!==0);
  guest(at(.37,2.16,3.53),'talk');
  guest(at(-.07,.13,3.17),id%2?'browse':'lean');
  guest(at(-2.12,1.25,1.49),'talk');
  if (id%3!==1) guest(at(-2.64,2.44,2.72),'talk');
  if (boards) {
    // Player and target are side by side at either end of the lane.
    for (const [end,v] of [[0,-1.65],[1,4.68]]) {
      const board = piece('board',3.21,v,end*back);
      solid(board,.6,1.2,.29);
      const player = guest(at(end?4.02:2.41,v,end*back+.125),'throw');
      player.end = end;
      const target = at(3.21, end ? -1.77 : 4.8);
      player.target = new THREE.Vector3(target.x,target.y+.25,target.z);
    }
  } else {
    guest(at(2.65,.17,-.4),'talk');
    guest(at(2.14,1.64,2.76),'talk');
  }
  return { ...site,parts,guests,walls };
}

export function createTailgates(scene,colliders,parked,traffic) {
  const root = new THREE.Group(), lawn = new THREE.Group(), anchor = new THREE.Object3D();
  const start = new THREE.Vector3();
  const camps = tailgateLayout().map(site=>camp(site,colliders));
  const walks = lots.map(({aisles},i)=>approach({paths:aisles,groups:[]},94000+i*500,small).lanes);
  const at = {};
  let session, open = [], props, crowd, bags, clock = 0, frame = 0, oldX = Infinity, oldZ = Infinity;
  root.name = 'Football tailgates';
  root.visible = false;
  root.add(lawn);
  scene.add(root);
  onStreetLife(life=>{
    session = tailgateSession(life);
    if (!session && !open.length) return;
    open = [];
    for (const site of camps) {
      const present = attends(site,session);
      if (present) open.push(site);
      for (const {box,top} of site.walls) box.maxY = present ? top : -Infinity;
    }
    parked.setEventParking(site=>attends(site,session));
    oldX = Infinity;
    root.visible = false;
  });

  function pose(p,near,dt,onBag) {
    const rig = p.rig || (p.rig = supporter(p.seed));
    // Seated guests are already protected by the chair collider.
    if (p.spot.pose !== 'sit' && routeFan(p,p.x,p.z,p.yaw,dt,frame,traffic)) {
      p.from = null;
      crowd.add(rig,near);
      return;
    }
    const body = poseOf(p,clock);
    if (p.spot.pose==='talk') {
      const phase = clock*(.81+.1*p.phase)+p.phase*24;
      const talk = Math.max(0,Math.sin(phase)), hand = body.hands[p.seed%2];
      hand[1] += talk*(.38+.11*Math.sin(phase*5));
      hand[2] += talk*.33;
      body.head[1] += talk*.05*Math.sin(phase*6);
    }
    const t = p.target ? (clock+Math.floor((p.seed-90000)/10)*3.14+p.end*7.6)%15.2-1 : 10;
    if (t<2) {
      const swing = Math.sin(Math.PI*Math.max(0,1-Math.abs(t-.08)/.64)*.5);
      const hand = body.hands[1];
      hand[0] = -.27;
      hand[1] = .86+.4*swing;
      hand[2] = .055+.533*swing;
    }
    anchor.position.set(p.x,p.y,p.z);
    anchor.rotation.set(0,p.yaw,0);
    rig.perch(anchor,body);
    rig.showSmile(.52);
    crowd.add(rig,near);
    if (t >= 2 || near>45) return;
    // Release from the palm and follow a gravity arc to the other board.
    if (t<0 || !p.from) {
      rig.handAt(1,start);
      (p.from ||= new THREE.Vector3()).copy(start);
    }
    const u = Math.max(0,Math.min(1,t/1.15));
    if (u === 1 && t - dt < 1.15) onBag?.(p.target);
    anchor.position.lerpVectors(p.from,p.target,u);
    anchor.position.y += .5*9.81*1.15*1.15*u*(1-u);
    anchor.rotation.set(-.18+2*Math.PI*u,p.yaw,.32*(1-u));
    anchor.updateMatrix();
    bags.setMatrixAt(bags.count++,anchor.matrix);
  }

  function update(dt,eye,onBag) {
    frame++;
    if (!open.length) return;
    clock += dt;
    if (Math.hypot(eye.x-oldX,eye.z-oldZ)>11) {
      oldX=eye.x; oldZ=eye.z;
      const nearby = open.filter(p=>Math.hypot(eye.x-p.x,eye.z-p.z)<(small?162:310));
      root.visible = !!nearby.length;
      if (!root.visible) return;
      if (!props) {
        props = tailgateProps(lawn,camps.length);
        crowd = new PersonCrowd(small?130:285,{weather:LIFE,farDistance:22,castShadow:TIER.shadows && 'silhouette',contacts:true});
        bags = new THREE.InstancedMesh(new THREE.BoxGeometry(.158,.048,.158),
          new THREE.MeshStandardMaterial({color:0xf9ba24,roughness:.94}),camps.length);
        bags.name = 'Cornhole bags';
        bags.frustumCulled = false;
        root.add(...crowd.meshes,bags);
      }
      props.begin();
      for (const site of nearby) for (const p of site.parts) props.put(p);
      props.end();
    }
    if (!root.visible) return;
    crowd.begin();
    bags.count = 0;
    for (const site of open) {
      const near = Math.hypot(site.x-eye.x,site.z-eye.z);
      if (near>(small?52:96)) continue;
      for (const p of site.guests) {
        if (p.target ? session.busy<.4 : p.phase>session.busy) continue;
        pose(p,near,dt,onBag);
      }
    }
    for (const [i,lanes] of walks.entries()) {
      const mix = session.levels[i]*(.22+.42*session.busy);
      for (const lane of lanes) for (const p of lane.people) {
        if (p.present>=mix) continue;
        followLane(lane,p.phase,clock,false,at);
        // Friends share a pace but spread across the wide grass aisle.
        const offset = 3*(mixSeed(p.id+217)-.5) + .19*Math.sin(clock*.36+p.id);
        at.x += lane.dz*offset;
        at.z -= lane.dx*offset;
        const near = fanDistance(p,frame,eye,at.x,at.z);
        if (near>(small?48:85)) continue;
        const rig = p.rig || (p.rig = supporter(p.id));
        routeFan(p,at.x,at.z,at.yaw,dt,frame,traffic);
        crowd.add(rig,near);
      }
    }
    bags.visible = bags.count>0;
    if (bags.visible) bags.instanceMatrix.needsUpdate = true;
    crowd.end();
  }
  return { update, get contacts(){ return root.visible && crowd?.contacts; }, get camps() { return open; }, get session() { return session; } };
}
