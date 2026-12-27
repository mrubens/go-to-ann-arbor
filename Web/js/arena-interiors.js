// Inside the existing landmark shells. Coordinates are local to centre
// ice/court, x east, z south, y up. Static fittings share a single draw.
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, float, mix, normalWorld, positionWorld, smoothstep, texture, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { LIFT } from './ground-lifts.js';
import { cityUniforms } from './tsl-materials.js';
import { metalwork } from './metalwork.js';
import { wallBox } from './room-walls.js';
import { YOST, CRISLER } from './arena-sites.js';
import { arenaArt, playingSurface, courtWidth, courtDepth } from './arena-art.js';
import { rinkLength, rinkWidth } from './hockey-rink.js';
import { hockeyBoards, baskets } from './arena-equipment.js';
import { seating, rafters, bowlRoof } from './arena-stands.js';

const blue = 0x06284e,
  maize = 0xffca05,
  steel = 0x242e3a,
  white = 0xe1e6e7;
const ink = { kind: 1 },
  bulb = { kind: 2 },
  windowPane = { kind: 3 };
const night = smoothstep(0.45, 1.4, cityUniforms.uInteriorGlow);
const slab = LIFT.paving + LIFT.over;

function arena(group, colliders, site) {
  const hockey = site === YOST,
    art = arenaArt(hockey);
  const { x, z } = site,
    y = groundHeight(x, z) + slab;
  const name = hockey ? 'Yost' : 'Crisler';
  const parts = metalwork(),
    glass = metalwork();
  const { box, rod, face } = parts;
  function panel(px, py, pz, nx, nz, w, h, tile) {
    const p = (u, v) => [px + nz * u, py + v, pz - nx * u];
    face(p(-w / 2, -h / 2), p(w / 2, -h / 2), p(w / 2, h / 2), p(-w / 2, h / 2), white, tile === art.arch ? windowPane : ink, tile);
  }
  function solid(u, v, a, b, d, bottom, top) {
    const c = wallBox(x + u, z + v, x + a, z + b, d, y + bottom, y + top);
    c.solid = true; // no exterior wall launch on an indoor rail or the boards
    colliders.push(c);
    return c;
  }
  function add(geo, m, label) {
    m.userData.snow = 0;
    return mount(new THREE.Mesh(geo, m), label);
  }
  function mount(mesh, label, distance = 225) {
    mesh.name = name + ' ' + label;
    mesh.position.set(x, y, z);
    mesh.userData.terrain = 'set';
    mesh.userData.cullDistance = distance;
    group.add(mesh);
    return mesh;
  }
  function finish() {
    // Fixed house lights. Wall shades follow the face, while lamps,
    // ribbon and video displays stay luminous after dark.
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
    const kind = attribute('finish', 'vec4').z.mul(255).round();
    const paint = attribute('color', 'vec3').mul(normalWorld.y.mul(0.24).add(0.76));
    const paper = texture(art.map).rgb;
    const windowColor = paper.mul(mix(vec3(1), vec3(0.21, 0.26, 0.36), night));
    const color = mix(mix(paint, paper, float(kind.equal(1))), windowColor, float(kind.equal(3)));
    const lamps = mix(vec3(3.5, 3.8, 3.9), vec3(1.7, 1.88, 2.1), night);
    m.colorNode = mix(color.mul(night.mul(-0.14).add(1)), lamps, float(kind.equal(2)));
    add(parts.geometry(), m, 'interior');
    if (glass.count)
      add(
        glass.geometry(),
        new THREE.MeshBasicMaterial({
          color: 0x95c7d1,
          transparent: true,
          opacity: 0.13,
          side: THREE.DoubleSide,
          depthWrite: false,
          forceSinglePass: true
        }),
        'glass'
      );
  }
  return { x, y, z, art, parts, glass, box, rod, face, panel, solid, add, mount, finish, bulb, hockey };
}

function floor(r) {
  const ice = r.hockey;
  const w = ice ? rinkLength * 2 : courtWidth,
    d = ice ? rinkWidth * 2 : courtDepth;
  const geo = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  if (ice) geo.rotateY(Math.PI / 2);
  const map = playingSurface(ice);
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.57 });
  const paint = texture(map).rgb;
  // A diffuse pool cast by the work lights over the playing surface.
  const p = positionWorld.sub(vec3(r.x, r.y, r.z));
  const edge = (ice ? p.xz : p.zx).div(ice ? 14 : 12);
  const shade = edge.x.mul(edge.x).mul(0.18).add(edge.y.mul(edge.y).mul(0.04));
  const light = float(1).sub(shade).clamp(0.46, 1);
  // A soft reflection of the overhead light banks at grazing angles.
  const ray = positionWorld.sub(cameraPosition);
  const h = ray.y.negate().max(0.01);
  const reflected = p.xz.add(ray.xz.mul(ice ? 11.5 : 14).div(h));
  const q = (ice ? reflected : reflected.yx).abs();
  const strip = float(1)
    .sub(smoothstep(0.05, 1.65, q.x.sub(ice ? 9.6 : 8.4).abs()))
    .mul(float(1).sub(smoothstep(ice ? 26 : 15, ice ? 30 : 18, q.y)));
  m.colorNode = paint.mul(0.15);
  const exposure = mix(float(0.82), float(ice ? 0.5 : 0.69), night);
  m.emissiveNode = paint.mul(light).add(strip.mul(0.16)).mul(exposure);
  const surface = r.add(geo, m, ice ? 'ice' : 'court');
  surface.receiveShadow = true;
  surface.position.y += 0.018;
}

// From the mouth in the masonry to the gate at the foot of the
// stands. The drive is on the underlying grade, including the long
// uphill approach on the north side of Crisler.
function tunnel(r, nx, nz, offset, half, inner, outer, height, title, head) {
  const at = (u, v, d) => [nx ? nx * d : offset + u, v, nz ? nz * d : offset + u];
  const ground = (u, d) => {
    const [x, , z] = at(u, 0, d);
    return groundHeight(r.x + x, r.z + z) + slab - r.y;
  };
  const wall = (u, d, h) => at(u, ground(0, d) + h, d);
  const box = (u, h, d, w, t, l, col, mat) => r.box(nx ? l : w, t, nx ? w : l, ...at(u, h, d), col, mat);
  const n = Math.ceil((outer - inner) / 1.5);
  for (let i = 0; i < n; i++) {
    const a = inner + (i * (outer - inner)) / n,
      b = inner + ((i + 1) * (outer - inner)) / n;
    for (let j = 0; j < 8; j++) {
      const u = half * (j / 4 - 1),
        v = u + half / 4;
      const p = (k, t) => at(k, ground(k, t) + 0.038, t);
      r.face(p(u, a), p(v, a), p(v, b), p(u, b), 0x67727e);
    }
    for (const k of [-1, 1]) {
      const u = k * half;
      for (const [lo, hi, col] of [
        [-1, 0.27, steel],
        [0.27, 1.18, blue],
        [1.18, 1.29, maize],
        [1.29, height + 0.2, 0xabb1b3]
      ]) {
        r.face(wall(u, a, lo), wall(u, b, lo), wall(u, b, hi), wall(u, a, hi), col);
      }
      const p = (u, d) => at(u, ground(u, d) + 0.055, d);
      r.face(p(u * 0.89, a), p(u * 0.89, b), p(u * 0.92, b), p(u * 0.92, a), maize);
    }
    r.face(wall(-half, a, height), wall(half, a, height), wall(half, b, height), wall(-half, b, height), steel);
  }
  // Ceiling follows the grade. Group flat spans into one box and use
  // short steps on ramps so the view can follow a car under the lintel.
  for (let a = inner; a < outer;) {
    let b = Math.min(a + 2, outer);
    const y = ground(0, a);
    while (b + 2 <= outer && Math.abs(ground(0, b + 2) - y) < 0.1) b += 2;
    const [x, , z] = at(0, 0, a),
      [u, , v] = at(0, 0, b);
    const base = height + Math.min(y, ground(0, b));
    r.solid(x, z, u, v, 2 * half, base, base + 1);
    a = b;
  }
  for (const k of [-1, 1]) {
    const u = k * (half + 0.12),
      [a, , b] = at(u, 0, inner),
      [c, , d] = at(u, 0, outer);
    r.solid(a, b, c, d, 0.24, -7, 10);
    for (let t = inner + 0.6; t < outer; t += 4) {
      const y = ground(0, t);
      box(k * (half - 0.035), y + height * 0.5, t, 0.09, height, 0.14, steel);
      box(k * half * 0.51, y + height - 0.085, t, 1.42, 0.08, 0.33, white, r.bulb);
    }
  }
  const top = head ?? ground(0, outer) + height;
  const bottom = ground(0, outer) - 0.57;
  for (const k of [-1, 1]) {
    box(k * (half + 0.29), (bottom + top) * 0.5, outer, 0.58, top - bottom, 1.25, blue);
    box(k * (half + 0.08), (bottom + top) * 0.5, outer + 0.64, 0.13, top - bottom, 0.09, maize);
  }
  if (title) {
    box(0, top + 0.52, outer, 2 * half + 1.2, 1.18, 1.44, blue);
    box(0, top - 0.045, outer + 0.72, 2 * half + 1.2, 0.095, 0.08, maize);
    r.panel(...at(0, top + 0.519, outer + 0.731), nx, nz, 2 * half - 0.24, 1.06, title);
  }
}

function scoreboard(r) {
  const { panel, box, rod, art, hockey } = r;
  const y = hockey ? 10.1 : 10.7,
    radius = hockey ? 3.28 : 4;
  const size = radius * 2;
  box(size, 5.1, size, 0, y, 0, 0x111720);
  for (const side of [-1, 1]) {
    box(size + 0.18, 0.13, size + 0.18, 0, y + side * 2.56, 0, maize);
    box(size + 0.26, 0.18, size + 0.26, 0, y + side * 2.7, 0, steel);
    for (const end of [-1, 1]) {
      const x = side * radius * 0.68,
        z = end * radius * 0.68;
      rod([x, y + 2.72, z], [x * 1.23, hockey ? 21.8 : 21, z * 1.23], 0.045, steel);
    }
  }
  for (const [nx, nz] of [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0]
  ]) {
    const sign = (h, w, d, t) => panel(nx * (radius + 0.015), y + h, nz * (radius + 0.015), nx, nz, w, d, t);
    sign(-0.36, size - 0.3, 3.85, art.screen);
    sign(1.98, size - 0.28, 0.86, art.michigan);
  }
  box(3.4, 0.095, 3.4, 0, y - 2.58, 0, blue);
  for (const k of [-1, 1]) box(2.7, 0.05, 0.11, 0, y - 2.65, k * 1.1, white, r.bulb);
  r.solid(-radius, 0, radius, 0, size, y - 2.8, y + 2.8);
}

export function yostRink(group, colliders, seats, north, head) {
  const r = arena(group, colliders, YOST);
  floor(r);
  const { gate, half, state, stateHalf } = YOST;
  tunnel(r, 0, -1, gate - r.x, half, 30.42, r.z - north, 4.18, r.art.entry, head - r.y);
  tunnel(r, 0, 1, gate - r.x, half, 30.42, 48.5, 4.18, r.art.entry, head - r.y);
  tunnel(r, 1, 0, state - r.z, stateHalf, rinkWidth, 25.25, 4.37, null, head - r.y);
  hockeyBoards(r);
  seating(r, seats);
  rafters(r);
  scoreboard(r);
  r.finish();
}

export function crislerBowl(group, colliders, seats) {
  const r = arena(group, colliders, CRISLER);
  floor(r);
  tunnel(r, 0, -1, CRISLER.north - r.x, CRISLER.half, 14, 61.85, 4.54, r.art.name);
  tunnel(r, 0, 1, CRISLER.south - r.x, CRISLER.half, 14, 62, 4.55, r.art.name);
  baskets(r);
  seating(r, seats);
  bowlRoof(r);
  scoreboard(r);
  r.finish();
}
