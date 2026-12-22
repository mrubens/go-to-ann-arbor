// Wingbeats for the birds beyond the close-up skeletons. A single moving mesh,
// in metres, rather than a draw call (and a skeleton) per member of a flock.
import * as THREE from 'three/webgpu';
import { BIRD_SPECIES } from './animal-birds.js';
import { groundHeight } from './terrain.js';

const colours = {
  jay:new THREE.Color(0x4b76ad), chickadee:new THREE.Color(0x5d6266), downy:new THREE.Color(0x3e4145),
  redwing:new THREE.Color(0x1c1922), oriole:new THREE.Color(0xbf6610), warbler:new THREE.Color(0xe5bc11),
  goldfinch:new THREE.Color(0xe8c026), kingfisher:new THREE.Color(0x536b82),
  crow: new THREE.Color(0x191b23), pigeon: new THREE.Color(0x737888),
  cardinal: new THREE.Color(0xb52d24), sparrow: new THREE.Color(0x866949), robin: new THREE.Color(0x655546)
};
const stride = 26; // eight body and tail points and nine on each wing
const tau = 2 * Math.PI;

export function flightMesh(group, capacity) {
  const geometry = new THREE.BufferGeometry(), indices = [];
  const points = new THREE.BufferAttribute(new Float32Array(capacity * stride * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const coloursAt = new THREE.BufferAttribute(new Float32Array(points.array.length), 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', points);
  geometry.setAttribute('color', coloursAt);
  for (let i = 0; i < capacity * stride; i += stride) {
    // A pointed head, keeled breast, tapered body, fan tail
    for (const j of [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1, 5, 1, 4, 5, 4, 3,
      5, 3, 2, 5, 2, 1, 1, 6, 7, 1, 7, 3]) indices.push(i + j);
    for (const wing of [i + 8, i + 17]) {
      for (const j of [0,1,2, 1,2,3, 2,3,4, 3,4,5, 4,5,6, 5,6,7, 6,7,8]) indices.push(wing + j);
    }
  }
  geometry.setIndex(indices);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, roughness: 1 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Birds in flight';
  mesh.frustumCulled = mesh.visible = false;
  group.add(mesh);
  let count = 0, colour;
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  function point(x, y, z, shade = 1) {
    v.set(x, y, z).applyMatrix4(m);
    points.setXYZ(count, v.x, v.y, v.z);
    coloursAt.setXYZ(count++, colour.r * shade, colour.g * shade, colour.b * shade);
  }
  function add(kind, x, y, z, q, scale, phase, beat, glide) {
    const s = BIRD_SPECIES[kind], l = s.len, w = s.w, h = s.d, c = s.wing.chord;
    colour = colours[kind];
    m.makeRotationFromQuaternion(q).scale(v.setScalar(scale)).setPosition(x, y + s.cy * scale, z);
    point(0, .64*h, .85*l, .65);
    point(w, 0, .09*l); point(0, h, .09*l); point(-w, 0, .09*l); point(0, -h, .09*l);
    point(0, 0, -.52*l); point(s.tail.w, .4*h, -.5*l-s.tail.len, .6); point(-s.tail.w, .4*h, -.5*l-s.tail.len, .6);
    // On the upstroke the wrist folds and the outer primaries trail the elbow.
    const a = .94 * beat * Math.sin(phase) + .14 * glide;
    const b = .9 * beat * Math.sin(phase - .83) + .21 * glide;
    const r = s.wing.half;
    const elbow = r * .49 * Math.cos(a), lift = .35*h + r * .49 * Math.sin(a);
    const reach = r * .51 * Math.cos(b), rise = r * .51 * Math.sin(b);
    const sweep = (.28 + .55 * beat * Math.max(0, Math.cos(phase))) * c;
    for (let side = -1; side <= 1; side += 2) {
      point(side*w*.35, .33*h, c*.62);
      point(side*w*.35, .33*h, -c*.45);
      point(side*elbow, lift, c*.72);
      point(side*elbow, lift, -c*.43);
      point(side*(elbow+.6*reach), lift+.63*rise, c*.5-sweep*.38, .7);
      point(side*(elbow+.6*reach), lift+.63*rise, -c*.45-sweep*.38, .7);
      point(side*(elbow+.95*reach), lift+.98*rise, c*.38-sweep, .52);
      point(side*(elbow+.93*reach), lift+rise, -c*.3-sweep, .52);
      point(side*(elbow+reach), lift+rise, -sweep, .5);
    }
  }
  function finish() {
    mesh.visible = count > 0;
    geometry.setDrawRange(0, count / stride * 72); // 24 triangles
    if (count) for (const a of [points, coloursAt]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, count * 3);
      a.needsUpdate = true;
    }
    count = 0;
  }
  return { add, finish, dispose() { mesh.removeFromParent(); geometry.dispose(); material.dispose(); } };
}

export function roostEvening(ctx) {
  return (ctx.month<=2 || ctx.month>=11) && ctx.evening && !ctx.rain &&
    (ctx.look==='golden' || ctx.look==='twilight');
}

// Ann Arbor's winter roost. Loose groups join the same circuit over Central
// Campus before dark. Their paths are fixed in town, independent of the camera.
// https://lsa.umich.edu/eeb/news-events/all-news/search-news/what-the-flock---why-crows-congregate-on-the-umich-campus.html
export function winterRoost(flight, size) {
  const birds = Array.from({length:size},()=>({kind:'crow',mode:'air',spec:BIRD_SPECIES.crow,scale:1,x:0,y:0,z:0}));
  const cx = 842, cz = 293;
  const q = new THREE.Quaternion(), turn = new THREE.Euler(0,0,0,'YXZ');
  const at = new THREE.Vector3();
  let level, callAt = 0;
  function update(ctx, now) {
    const cp = ctx.camera.position;
    if (!roostEvening(ctx) || Math.hypot(cp.x - cx, cp.z - cz) > 520) return 0;
    level ??= groundHeight(cx, cz);
    let d2 = Infinity;
    for (let i = 0; i < size; i++) {
      const seed = i * 7.39, t = now + seed;
      // Below the high, wide streams a few groups sweep low over the
      // open Diag, clear of the library and the bell tower.
      const family = i % 7, low = family < 3;
      const a = now * (low ? .255 : .082) + family * 1.91 + .39*Math.sin(seed) + .04*Math.sin(t*.6);
      const u = Math.cos(a), v = Math.sin(a);
      const radius = low ? 33 + 7*Math.cos(2*seed) + 3*Math.sin(t*.3) : 103 + 18*Math.cos(2*seed) + 6*Math.sin(t*.3);
      const x = cx + radius * u, z = cz + radius * .86 * v;
      const h = low ? 17 + 4*Math.sin(1.61*seed) + 1.7*Math.sin(t*.55) + 3*u
        : 35 + family * 2 + 8*Math.sin(1.61*seed) + 4*Math.sin(t*.34) + 6*u;
      const phase = tau * (now * (3.2 + .32*Math.sin(seed)) + seed);
      const beat = .81 * THREE.MathUtils.smoothstep(Math.sin(t * 1.19), -.66, .15);
      q.setFromEuler(turn.set(.08*v - .14*Math.cos(t*.34), Math.atan2(-v, .86*u), .18 + .19*Math.sin(t*.6)));
      const b=birds[i];
      b.x=x; b.y=level+h; b.z=z; b.scale=.96 + .07*Math.cos(seed);
      flight.add('crow', x, b.y, z, q, b.scale, phase, beat, 1-beat);
      const d = (cp.x-x)**2 + (cp.z-z)**2;
      if (d < d2) { d2 = d; at.set(x, level+h, z); }
    }
    if (now > callAt) {
      ctx.cue?.('caw', at, .95);
      callAt = now + 3.8 + 2.6*Math.sin(now*1.4);
    }
    return size;
  }
  return { update, birds };
}
