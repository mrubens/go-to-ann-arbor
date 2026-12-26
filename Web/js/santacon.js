// SantaCon on South First, Liberty and Main. Use the same walking, talk
// poses, detours and player contact as the crowds outside a home game.
import * as THREE from 'three/webgpu';
import { TIER, XBOX } from './device-tier.js';
import { onStreetLife } from './street-life.js';
import { grade } from './park-model.js';
import { PersonCrowd, PERSON_STYLE } from './pedestrians.js';
import { festiveAccessory } from './avatar-accessories.js';
import { poseOf } from './shop-interiors.js';
import { approach, followLane, mixSeed } from './game-day-paths.js';
import { supporter, fanDistance, routeFan } from './game-days.js';
import { santaConSession } from './santacon-site.js';

const small = TIER.name === 'phone' || XBOX;
const blocks = [
  {
    key: 'first', x: -229, z: -49, radius: 42,
    // Keep the crossing, hydrant and the gap in front of the door open.
    paths: [[-227.63,-67, -228.15,-45, 1], [-228.7,-39, -230.2,-15, 1]],
    pairs: [[-229.16,-64], [-229.12,-56.6], [-229.15,-52.5], [-226.86,-48], [-227.36,-34]]
  }, {
    key: 'liberty', x: -120, z: 14, radius: 87,
    // The walk narrows to less than a metre here. Stay in the wider
    // stretches between doors, parking spaces and poles.
    paths: [[-208,-7.75, -186.7,-8.5, 1], [-171.7,13.6, -159,13.7, 1], [-109,13.74, -93.55,13.74, 1]],
    pairs: []
  }, {
    key: 'main', x: -20, z: 54, radius: 46,
    paths: [[-30.1,19, -32.15,90, 1], [-8.82,22, -10.54,91, 1]],
    pairs: [[-28.64,25.5], [-29.34,42.25], [-29.84,53.7], [-30.55,69.2], [-31,87.5]]
  }
];

// Face each other lengthwise in the narrow gaps between the shop doors,
// tree grates and light poles, leaving both directions of travel clear.
function meetUp(block, index) {
  let id = 21000 + index*1000;
  const { lanes } = approach({ paths:block.paths, groups:[] }, id, small);
  const friends = [];
  id += 500;
  for (const [x,z] of block.pairs) {
    const present = mixSeed(id + 314);
    for (const side of [-1,1]) {
      friends.push({ id, present, phase:mixSeed(id+7), spot:{ pose:'talk' },
        x:x + side*.1, z:z + side*.61, yaw:side === 1 ? Math.PI+.26 : .1 });
      id++;
    }
  }
  return { lanes, friends };
}

// A friend punctuates a story with one hand, or waves to someone
// approaching. The rest of the body keeps the shop's standing pose.
function greeting(p, clock) {
  const body = poseOf(p,clock), t = clock*(.83+.24*p.phase)+p.phase*25;
  const hand = body.hands[p.id%2];
  const talk = Math.max(0, Math.sin(t));
  const wave = Math.max(0, Math.sin(t*.51)) ** 7;
  hand[0] += (p.id%2 ? -1 : 1)*wave*(.16+.09*Math.sin(t*12));
  hand[1] += .37*talk*(1-wave) + .87*wave;
  hand[2] += .28*talk*(1-wave) + .24*wave;
  body.head[1] += talk*.064*Math.sin(t*5);
  return body;
}

// A folding board facing both ways on the sidewalk. The entrance to
// The Circ is upstairs, so leave the ground-floor storefronts in place.
const checkIn = { x: -226.68, z: -55.78, yaw: .28, width: .85 };
function checkInBoard() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1c302a';
  ctx.fillRect(0, 0, 512, 640);
  ctx.strokeStyle = '#efcf83';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 484, 612);
  ctx.fillStyle = '#b3212b';
  ctx.fillRect(0, 148, 512, 148);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff6e1';
  ctx.font = 'bold 49px Georgia';
  ctx.fillText('The Circ Bar', 256, 102);
  ctx.font = 'italic bold 94px Georgia';
  ctx.fillText('SantaCon', 252, 252, 476);
  ctx.font = 'bold 71px Arial';
  ctx.fillText('CHECK-IN', 256, 402);
  ctx.fillStyle = '#efcf83';
  ctx.font = 'bold 46px Arial';
  ctx.fillText('4 – 8 PM', 256, 480);
  ctx.font = 'bold 36px Georgia';
  ctx.fillText('210 S First St  ·  Upstairs', 256, 578, 438);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const face = new THREE.MeshStandardNodeMaterial({ map, roughness: .86, emissiveMap: map, emissive: 0x777777 });
  const frame = new THREE.MeshStandardNodeMaterial({ color: 0x67442a, roughness: .84 });
  const root = new THREE.Group();
  root.name = 'The Circ Bar check-in';
  const wood = new THREE.BoxGeometry(checkIn.width, 1.15, .052), poster = new THREE.PlaneGeometry(.77, .963);
  for (const turn of [0, Math.PI]) {
    const panel = new THREE.Mesh(wood, frame);
    const paper = new THREE.Mesh(poster, face);
    panel.rotation.set(-.22, turn, 0, 'YXZ');
    panel.position.set(0, .56, Math.cos(turn)*.149);
    paper.position.set(0, .046, .029);
    panel.add(paper);
    root.add(panel);
  }
  const { x, z, yaw } = checkIn;
  root.position.set(x, grade(x,z), z);
  root.rotation.y = yaw;
  return root;
}

function dress(p) {
  const rig = p.rig = supporter(p.id);
  const pick = mixSeed(p.id + 913);
  p.trim = pick < .72 ? 1 : pick < .86 ? 2 : 0;
  p.beard = p.trim === 1 && mixSeed(p.id + 27) < .56;
  // A few came straight from campus in maize and blue with a Santa hat.
  rig.setStyle(PERSON_STYLE.CASUAL | (p.trim ? 0 : PERSON_STYLE.MAIZE_BLUE));
  rig.showSmile(.4 + .54*mixSeed(p.id+289));
}

export function createSantaCon(scene, colliders, traffic) {
  const root = new THREE.Group(), anchor = new THREE.Object3D(), head = new THREE.Object3D(), at = {};
  root.name = 'SantaCon';
  root.visible = false;
  scene.add(root);
  let session, sites, crowd, pieces, sign, frame = 0, clock = 0;
  const range = small ? 41 : 68;

  // The folding board shares the tailgates' collision convention. It
  // takes up sidewalk space only while check-in is open.
  const { x, z, yaw, width } = checkIn;
  const y = grade(x,z), cs = Math.cos(yaw), sn = Math.sin(yaw), hx = width/2, hz = .29;
  const dx = cs*hx + sn*hz, dz = cs*hz + sn*hx;
  const board = { minX:x-dx, maxX:x+dx, minZ:z-dz, maxZ:z+dz, minY:y-.1, maxY:-Infinity,
    thin:true, underCanopy:true, obb:{cx:x,cz:z,hx,hz,cs,sn} };
  colliders.push(board);
  onStreetLife(life => {
    session = santaConSession(life);
    board.maxY = session?.checkIn ? y+1.12 : -Infinity;
  });

  function build() {
    sites = blocks.map(meetUp);
    const count = sites.reduce((n, site) => n + site.friends.length +
      site.lanes.reduce((k, lane) => k + lane.people.length, 0), 0);
    crowd = new PersonCrowd(count, { festive: true, farDistance: 22, castShadow: !small, contacts: true });
    pieces = [
      festiveAccessory('santaHat', 0xd92431, count),
      festiveAccessory('elfHat', 0x148357, count),
      festiveAccessory('santaBeard', 0xfff6e6, count)
    ];
    sign = checkInBoard();
    root.add(...crowd.meshes, ...pieces, sign);
    // Static world matrices have already been baked when we arrive.
    root.updateMatrixWorld(true);
  }

  function draw(p, x, z, yaw, dt, eye) {
    const distance = fanDistance(p,frame,eye,x,z);
    if (distance > range) return;
    if (!p.rig) dress(p);
    const rig = p.rig;
    if (!routeFan(p,x,z,yaw,dt,frame,traffic)) {
      anchor.position.set(x,grade(x,z),z);
      anchor.rotation.set(0,yaw,0);
      rig.perch(anchor,greeting(p,clock));
    }
    crowd.add(rig,distance,p.trim);
    // Use the final posed head, including when sidestepping the player.
    rig.headTransform(head.position, head.quaternion);
    head.scale.setScalar(rig.s);
    head.updateMatrix();
    const hat = pieces[p.trim === 2 ? 1 : 0];
    hat.setMatrixAt(hat.count++, head.matrix);
    if (p.beard) pieces[2].setMatrixAt(pieces[2].count++, head.matrix);
  }

  function update(dt, camera) {
    frame++;
    root.visible = false;
    if (!session) return;
    const eye = camera.position;
    clock += dt;
    for (let i=0; i<blocks.length; i++) {
      const block = blocks[i], present = session[block.key];
      if (!present || Math.hypot(eye.x-block.x,eye.z-block.z) > block.radius + range || eye.y-grade(block.x,block.z) > 55) continue;
      if (!crowd) build();
      if (!root.visible) {
        root.visible = true;
        crowd.begin();
        for (const piece of pieces) piece.count = 0;
        sign.visible = false;
      }
      if (block.key === 'first') sign.visible = session.checkIn;
      const {friends, lanes} = sites[i];
      for (const p of friends) if (p.present < present) {
        draw(p,p.x,p.z,p.yaw + .13*Math.sin(clock + p.phase*8),dt,eye);
      }
      for (const lane of lanes) for (const p of lane.people) if (p.present < present) {
        followLane(lane,p.phase,clock,false,at);
        draw(p,at.x,at.z,at.yaw,dt,eye);
      }
    }
    if (!root.visible) return;
    crowd.end();
    for (const piece of pieces) {
      piece.visible = piece.count > 0;
      if (piece.visible) piece.instanceMatrix.needsUpdate = true;
    }
  }
  // The apartment block across the street would otherwise take the
  // location line even at the check-in board.
  function labelAt({ x, z }) {
    return session?.checkIn && x > -231 && x < -225 && z > -65 && z < -44
      ? 'SantaCon at The Circ Bar · S First St' : null;
  }
  return { update, labelAt, get contacts(){ return root.visible && crowd?.contacts; } };
}
