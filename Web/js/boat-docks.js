import * as THREE from 'three/webgpu';
import { attribute, mix, positionGeometry, positionLocal, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { plantWetlands } from './wetlands.js';
import { BARTON_DOCK } from './barton-site.js';
import { clearFixed, clearHull, dockOutline, HULL_REACH, hullAt, keelClearance } from './hull-contact.js';
import { fitDocks, fitMoorings, miter } from './dock-fit.js';
import { log } from '../lamp-game.js';
import { asset } from './city-asset.js';
import { MOBILE } from './device-tier.js';
import { detailRange } from './scene-culling.js';
import { kayakGeometry } from './touring-kayak.js';
import { board, timberMaterial } from './timber.js';
import { cityUniforms } from './tsl-materials.js';
import { groundHeight, nearestWater, riverDepth, riverbedHeight, waterColumn, waterLevel } from './terrain.js';

// Lamp: the docks and boat launches on the Huron and its ponds (data/boat-docks.json, Assets/Tools/build-boat-docks.py),
// all but the Gallup Park livery's own (gallup-livery.js). Each dock is a timber deck of planks laid across it, in
// sections a couple of metres long that follow it from the bank out over the water, on posts running down to the
// riverbed, with a canoe, a kayak or a rowboat tied up alongside some of them. Each launch is a concrete ramp from the
// bank down under the water. Everything one instanced mesh per piece. `dockTop` is walked on, as the livery's docks
// are; `collide` keeps the player's boat off the docks and the boats tied there.

const flat = (g) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const SECTION = 2.4; // length of a deck section
const BOAT_COLORS = [0xd9342b, 0x2f6fae, 0x2f9e55, 0xe6b422, 0xe8e2d4, 0x9a3b2a, 0x17807a];
const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };

// a deck section 1 long (local x, scaled to the section) and 1 wide (local z, scaled to the dock), its top at 0: planks
// laid across it with a finger's gap between them, on two stringers underneath
function deckGeometry(decks, wood) {
  const parts = [];
  const n = 10;
  for (let k = 0; k < n; k++) {
    const g = board(new THREE.BoxGeometry(1 / n - .005, .045, 1, 1, 1, 2), k, 2, true);
    parts.push(g.translate(-.5 + (k + .5) / n, -.0225, 0));
  }
  for (const s of [-.42, .42]) {
    parts.push(board(new THREE.BoxGeometry(1, .16, .05), s + 1, SECTION, false, false).translate(0, -.125, s));
  }
  const geo = mergeGeometries(parts.map(flat));
  // Cut the corners to meet the adjoining deck. The centre vertex
  // keeps boards across the stem of a T straight. Keep the shared
  // end heights fixed even when the two arms climb at different grades.
  const cuts = new Float32Array(decks.length * 4), axes = new Float32Array(decks.length * 2);
  let extension = 0;
  decks.forEach(({ start, end, tx, tz, sx }, i) => {
    if (start) cuts.set(start, i * 4);
    if (end) cuts.set([-end[0], -end[1]], i * 4 + 2);
    axes.set([tx, tz], i * 2);
    if (start) extension = Math.max(extension, -start[0] / sx, -start[1] / sx);
    if (end) extension = Math.max(extension, -end[0] / sx, -end[1] / sx);
  });
  geo.setAttribute('cuts', new THREE.InstancedBufferAttribute(cuts, 4));
  geo.setAttribute('axis', new THREE.InstancedBufferAttribute(axes, 2));
  const c = attribute('cuts', 'vec4'), axis = attribute('axis', 'vec2');
  const k = mix(c.xy, c.zw, positionGeometry.x.add(.5));
  const s = positionGeometry.z.mul(2);
  const u = s.negate().max(0).mul(k.x).add(s.max(0).mul(k.y));
  wood.positionNode = positionLocal.add(vec3(axis.x.mul(u), 0, axis.y.mul(u)));
  // Include the outer corners in the bounds shared by the river chunks.
  geo.computeBoundingBox();
  geo.boundingBox.expandByVector(new THREE.Vector3(extension, 0, 0));
  geo.boundingSphere = geo.boundingBox.getBoundingSphere(new THREE.Sphere());
  return geo;
}
// a post, its top at 0 and running 1 down (scaled to the water's depth and a little into the bed)
const postGeometry = () => flat(new THREE.CylinderGeometry(0.09, 0.1, 1, 8).translate(0, -0.5, 0));
// a launch's slab, 1 long (local x, down the slope) and 1 wide, 0.2 thick
function rampGeometry() {
  const parts = [new THREE.BoxGeometry(1, 0.2, 1).translate(0, -0.1, 0)];
  return mergeGeometries(parts.map(flat));
}

// the boats tied up: a hull along local z, its waterline at 0, scaled from a unit shape (`around`, `down`: how finely,
// finer for the player's own, controllers.js dressBoat)
function hullShape(L, B, H, open, around = 18, down = 6) {
  const shape = (geo, height, lift) => {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const t = Math.min(1, Math.abs(pos.getZ(i)));
      pos.setXYZ(i, pos.getX(i) * B * (1 - 0.6 * t * t), pos.getY(i) * height * (1 - 0.2 * t * t) + lift + 0.08 * t ** 3, pos.getZ(i) * L);
    }
    return geo;
  };
  const parts = [shape(new THREE.SphereGeometry(1, around, down, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), H, H * 0.55)];
  if (!open) parts.push(shape(new THREE.SphereGeometry(1, around, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0.1, H * 0.55));
  const g = mergeGeometries(parts.map(flat));
  g.computeVertexNormals();
  return g;
}
// Cross-sections of the open hulls are shared by the tied boats
// and the close-up model. Span is the half-width at a given height.
const FLOOR = 0.072;
function openProfile(L, B, H) {
  const rim = (t) => H * 0.55 + 0.08 * Math.abs(t) ** 3;
  const end = (t) => Math.sqrt(Math.max(0, 1 - t * t));
  const depth = (t) => H * (1 - 0.2 * t * t) * end(t);
  const width = (t) => B * (1 - 0.6 * t * t) * end(t);
  const span = (z, y) => {
    const t = z / L;
    return width(t) * end((rim(t) - y) / Math.max(0.0001, depth(t)));
  };
  const halfLength = (x) => {
    let lo = 0,
      hi = L;
    for (let j = 0; j < 14; j++) {
      const mid = (lo + hi) / 2;
      if (span(mid, FLOOR) > Math.abs(x)) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  return { rim, width, depth, span, halfLength };
}

// The farther boats keep their seat, floor and inwale silhouettes in
// one batch. Taper the ends of the boards so they don't pierce the bow.
function seatsGeometry(L, B, H, n, benches = n <= 2) {
  const { span, halfLength } = openProfile(L, B, H);
  const parts = [gunwaleGeometry(L, B, H, 0.018, 72)];
  for (let k = 0; k < n; k++) {
    const z = -L * 0.55 + (k / Math.max(1, n - 1)) * L * 1.1;
    const y = H * 0.4 + (benches && k === 0 ? 0.053 : 0);
    const seat = new THREE.BoxGeometry(2, 0.035, benches ? 0.26 : k === 1 ? 0.08 : 0.245);
    const pos = seat.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) * span(z + pos.getZ(i), y + pos.getY(i)) * 0.99);
    parts.push(seat.translate(0, y, z));
  }
  const floor = new THREE.BoxGeometry(2 * span(0, FLOOR), 0.012, 2, 24);
  const pos = floor.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) * halfLength(pos.getX(i)));
  parts.push(floor.translate(0, FLOOR - 0.006, 0));
  return mergeGeometries(parts.map(flat));
}
// the rail round an open boat's top edge (as hullShape shapes it), a little round wooden strip
function gunwaleGeometry(L, B, H, r = 0.022, segments = 144) {
  const pts = [];
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2, t = Math.abs(Math.sin(a));
    pts.push(new THREE.Vector3(-Math.cos(a) * B * (1 - 0.6 * t * t), H * 0.55 + 0.08 * t ** 3, Math.sin(a) * L));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), segments, r, 6, true);
}
const BOATS = {
  kayak: { L: 1.885, B: .375, H: .2, open: false, seats: 0 },
  canoe: { L: 2.4, B: 0.42, H: 0.34, open: true, seats: 3 },
  rowboat: { L: 1.9, B: 0.7, H: 0.42, open: true, seats: 3, benches: true }
};

function createBoatDocks(group, data) {
  group.name = 'BoatDocks';
  const D = data?.docks ? data.docks.concat(BARTON_DOCK) : [], S = data?.slips || [];
  const decks = [], posts = [], ramps = [], boats = { kayak: [], canoe: [], rowboat: [] };
  const runs = fitDocks(D, SECTION, groundHeight, waterLevel), moored = [];
  for (const { ax, az, tx, tz, len, hw, step, ys, start, end } of runs) {
    const n = ys.length - 1, w = hw * 2, yaw = Math.atan2(-tz, tx);
    const nx = tz, nz = -tx; // across it
    for (let k = 0; k < n; k++) {
      const y0 = ys[k], y1 = ys[k + 1], mx = ax + tx * step * (k + 0.5), mz = az + tz * step * (k + 0.5);
      decks.push({
        tx, tz, start: k === 0 && start, end: k === n - 1 && end,
        x: mx, y: (y0 + y1) / 2, z: mz, yaw, pitch: Math.atan2(y1 - y0, step), sx: Math.hypot(step, y1 - y0) + .004, sz: w
      });
    }
    for (let k = 0; k <= n; k++) {
      const px = ax + tx * step * k, pz = az + tz * step * k, top = ys[k] - 0.15;
      for (const s of [-1, 1]) {
        const v = -s * (hw - .08);
        const u = k === 0 ? miter(start, v / hw) : k === n ? -miter(end, v / hw) : 0;
        const qx = px - nx * v + tx * u, qz = pz - nz * v + tz * u;
        if ((k === 0 || k === n) && posts.some(p => (p.x - qx) ** 2 + (p.z - qz) ** 2 < .18 ** 2)) continue;
        const bed = riverDepth(qx, qz) > 0.02 ? riverbedHeight(qx, qz) - 0.4 : groundHeight(qx, qz) - 0.3;
        if (top - bed > 0.1) posts.push({ x: qx, y: top, z: qz, yaw: 0, sx: 1, sy: top - bed, sz: 1 });
      }
    }
    // a boat or two tied up alongside where it's out over deep enough water
    let tied = 0;
    for (let u = 1.6; u < len - 1.2 && tied < 3; u += 3.6) {
      const h = hash(ax + u * 3.1, az - u);
      if (h > 0.55) continue;
      const s = h < 0.28 ? 1 : -1, kind = h < 0.18 ? 'canoe' : h < 0.4 ? 'kayak' : 'rowboat', b = BOATS[kind];
      const off = w / 2 + b.B + 0.25, x = ax + tx * u + nx * s * off, z = az + tz * u + nz * s * off;
      if (riverDepth(x, z) < 0.4 || riverDepth(x + tx * b.L, z + tz * b.L) < 0.3 || riverDepth(x - tx * b.L, z - tz * b.L) < 0.3) continue;
      const level = waterLevel(x, z);
      if (level == null) continue;
      // along the dock, bow either way
      const boat = { x, y: level - 0.04, z, yaw: Math.atan2(tx, tz) + (hash(x, z) < 0.5 ? Math.PI : 0) + (h - 0.25) * 0.15, color: BOAT_COLORS[Math.floor(hash(z, x) * BOAT_COLORS.length)] };
      moored.push({ x, z, tx, tz, L: b.L, B: b.B, kind, k: boats[kind].length, boat, taken: false });
      boats[kind].push(boat);
      tied++;
    }
  }
  // Check the keel in its final orientation before tying up. A
  // boat taken from a berth must be free to move on the first frame.
  const deep = a => riverDepth(a.x, a.z) > .45 &&
    keelClearance(waterColumn, a.x, a.z, Math.atan2(a.tx, a.tz), a.kind) > .03;
  fitMoorings(moored, runs, deep, waterLevel);
  // the launches: a ramp from the bank down into the water toward the nearest open water
  let launches = 0;
  for (let i = 0; i + 1 < S.length; i += 2) {
    const [x, z] = [S[i], S[i + 1]];
    const water = nearestWater(x, z, 60);
    if (!water) continue;
    const d = Math.hypot(water.x - x, water.z - z) || 1, fx = (water.x - x) / d, fz = (water.z - z) / d;
    // its foot: the first point out from the bank under the water
    let edge = 0;
    for (let k = -6; k < 40; k++) if (riverDepth(x + fx * k * 0.5, z + fz * k * 0.5) > 0.05) { edge = k * 0.5; break; }
    const x0 = x + fx * (edge - 5), z0 = z + fz * (edge - 5), x1 = x + fx * (edge + 3), z1 = z + fz * (edge + 3);
    const level = waterLevel(x1, z1);
    if (level == null) continue;
    const y0 = groundHeight(x0, z0) + 0.06, y1 = Math.min(level - 0.35, riverbedHeight(x1, z1) + 0.15);
    const run = Math.hypot(x1 - x0, z1 - z0);
    ramps.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, yaw: Math.atan2(-fz, fx), pitch: Math.atan2(y1 - y0, run), sx: Math.hypot(run, y1 - y0), sy: 1, sz: 4 });
    launches++;
  }

  const wood = timberMaterial(cityUniforms, 0x836245);
  const piling = new THREE.MeshStandardNodeMaterial({ color: 0x4f3d2c, roughness: 0.9 });
  const concrete = new THREE.MeshStandardNodeMaterial({ color: 0x9c9a94, roughness: 0.92 });
  const hullMat = new THREE.MeshStandardNodeMaterial({ color: 0xffffff, roughness: 0.45, side: THREE.DoubleSide });
  const seatMat = new THREE.MeshStandardNodeMaterial({ color: 0xbc8956, roughness: .57 });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YZX'), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  const inst = (geo, mat, list, cull, colored) => {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((it, k) => {
      q.setFromEuler(e.set(0, it.yaw, it.pitch || 0));
      m.setMatrixAt(k, m4.compose(v.set(it.x, it.y, it.z), q, sc.set(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1)));
      if (colored) m.setColorAt(k, col.setHex(it.color));
    });
    m.castShadow = m.receiveShadow = true;
    // A single batch spans the entire river. Use nearby copies on phones,
    // retaining the mooring index for taking and returning individual boats.
    m.userData.cullDistance = MOBILE ? Math.max(700, cull) : cull;
    if (MOBILE) detailRange(m);
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
    return m;
  };
  inst(deckGeometry(decks, wood), wood, decks, 380);
  inst(postGeometry(), piling, posts, 240);
  inst(rampGeometry(), concrete, ramps, 420);
  const boatMeshes = {};
  for (const [kind, b] of Object.entries(BOATS)) {
    if (kind === 'kayak') {
      const kit = kayakGeometry();
      const gel = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: .325 });
      const trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: .63, side: THREE.DoubleSide });
      boatMeshes[kind] = [inst(kit.hull, gel, boats[kind], 300, true), inst(kit.cockpit, trim, boats[kind], 300)];
      continue;
    }
    boatMeshes[kind] = [inst(hullShape(b.L, b.B, b.H, b.open, 36, 8), hullMat, boats[kind], 300, true)];
    if (b.seats) boatMeshes[kind].push(inst(seatsGeometry(b.L, b.B, b.H, b.seats, b.benches), seatMat, boats[kind], 160));
  }
  // a boat taken off its dock is gone from its spot until it's put back
  let taken = -1;
  const show = (i, on) => {
    const m = moored[i];
    if (!m) return;
    m.taken = !on;
    const it = m.boat;
    q.setFromEuler(e.set(0, it.yaw, 0));
    for (const mesh of boatMeshes[m.kind]) {
      if (!mesh) continue;
      mesh.setMatrixAt(m.k, m4.compose(v.set(it.x, it.y, it.z), q, sc.setScalar(on ? 1 : 0)));
      mesh.instanceMatrix.needsUpdate = true;
    }
  };

  // Include the neighbouring cell when a bow can reach the last
  // plank, or the end of a moored boat, from across the boundary.
  const buckets = new Map(), key = (i, j) => i * 100003 + j;
  function index(item, field, outline) {
    item.outline = outline;
    const { x, z, points } = outline;
    let x0 = x, z0 = z, x1 = x, z1 = z;
    for (let k = 0; k < points.length; k += 2) {
      x0 = Math.min(x0, x + points[k]); x1 = Math.max(x1, x + points[k]);
      z0 = Math.min(z0, z + points[k + 1]); z1 = Math.max(z1, z + points[k + 1]);
    }
    for (let i = Math.floor((x0 - HULL_REACH) / 64); i <= Math.floor((x1 + HULL_REACH) / 64); i++)
      for (let j = Math.floor((z0 - HULL_REACH) / 64); j <= Math.floor((z1 + HULL_REACH) / 64); j++) {
        const k = key(i, j);
        if (!buckets.has(k)) buckets.set(k, { runs: [], boats: [] });
        buckets.get(k)[field].push(item);
      }
  }
  for (const r of runs) index(r, 'runs', dockOutline(r));
  for (const m of moored) index(m, 'boats', hullAt(m.x, m.z, m.boat.yaw, m.kind));
  const moving = {}, push = { x: 0, z: 0, struck: 0 };

  const nBoats = moored.length;
  log(`[docks] ${runs.length} dock runs (${decks.length} sections, ${posts.length} posts), ${launches} launches, ${nBoats} boats tied up`);
  return {
    count: runs.length,
    // standing on a dock: its deck's height at (x, z), else -Infinity
    dockTop(x, z, margin = 0) {
      const b = buckets.get(key(Math.floor(x / 64), Math.floor(z / 64)));
      if (!b) return -Infinity;
      let top = -Infinity;
      for (const r of b.runs) {
        const dx = x - r.ax, dz = z - r.az, along = dx * r.tx + dz * r.tz;
        const side = dz * r.tx - dx * r.tz;
        if (Math.abs(side) > r.hw + .05 + margin) continue;
        const s = Math.max(-1, Math.min(1, side / r.hw));
        const start = miter(r.start, s), end = miter(r.end, s);
        if (along < start - (r.start[0] ? .002 : .1) - margin || along > r.len - end + (r.end[0] ? .002 : .1) + margin) continue;
        const k = Math.max(0, Math.min(r.ys.length - 2, Math.floor(along / r.step)));
        const a = !k ? start : 0, b = k === r.ys.length - 2 ? end : 0;
        const f = Math.max(0, Math.min(1, (along - k * r.step - a) / (r.step - a - b)));
        top = Math.max(top, r.ys[k] + (r.ys[k + 1] - r.ys[k]) * f);
      }
      return top;
    },
    // the player's boat at (x, z) against the docks and the boats tied to them: how far to move it to clear them, or null
    collide(x, z, heading, kind, from) {
      const b = buckets.get(key(Math.floor(x / 64), Math.floor(z / 64)));
      if (!b) return null;
      push.x = push.z = 0;
      const a = hullAt(x, z, heading, kind, moving);
      for (const m of b.boats) if (!m.taken) clearHull(a, m.outline, push);
      clearFixed(a, b.runs, push, from);
      return push.x || push.z ? push : null;
    },
    // a boat tied up at a dock within `reach` of (x, z), or null
    nearest(x, z, reach, kind, out) {
      let best = null, bd = reach * reach;
      const i0 = Math.floor((x - reach) / 64), i1 = Math.floor((x + reach) / 64), j0 = Math.floor((z - reach) / 64), j1 = Math.floor((z + reach) / 64);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const b = buckets.get(key(i, j));
        if (!b) continue;
        for (const m of b.boats) {
          if (m.taken || (kind && m.kind !== kind)) continue;
          // the nearest point along its hull
          const dx = x - m.x, dz = z - m.z, along = Math.max(-m.L, Math.min(m.L, dx * m.tx + dz * m.tz));
          const d = (dx - m.tx * along) ** 2 + (dz - m.tz * along) ** 2;
          if (d < bd) {
            bd = d; best ??= out ?? {};
            best.i = moored.indexOf(m); best.kind = m.kind;
            best.x = m.x; best.z = m.z; best.d = Math.sqrt(d);
          }
        }
      }
      return best;
    },
    // takes it off the dock (and puts back the one taken before), saying where the player's boat goes, how it faces
    // and its colour
    take(i) {
      const m = moored[i];
      if (!m) return null;
      if (taken >= 0) show(taken, true);
      taken = i;
      show(i, false);
      return { kind: m.kind, x: m.x, y: m.boat.y + 0.04, z: m.z, heading: m.boat.yaw, hex: m.boat.color };
    },
    release() { if (taken >= 0) show(taken, true); taken = -1; },
    get taken() { return taken; }
  };
}

async function buildBoatDocks(group) {
  let data = null;
  try {
    data = JSON.parse(new TextDecoder().decode(await asset('data/boat-docks.json')));
  } catch (error) { log(`[docks] no dock data: ${error}`); }
  const flowers = plantWetlands(group, data);
  const docks = createBoatDocks(group, data);
  docks.flowers = flowers;
  return docks;
}

export { buildBoatDocks, BOATS, FLOOR, openProfile, hullShape, seatsGeometry, gunwaleGeometry };
