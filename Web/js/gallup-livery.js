// The Gallup Park canoe livery, on the Huron's north bank by Fuller Road: its boardwalk along the shore and the finger
// docks off it (laid where OpenStreetMap has them), racks of canoes and kayaks beside the boathouse, a row of rental
// kayaks pulled up on the bank and pedal boats tied along the docks. Walk up to a kayak or a pedal boat and get in (the
// same key as a car): the player's boat becomes that one, there, and its spot stands empty until another is taken.
// Out on the water, a few people pedal and paddle about the pond.
//
// Everything is drawn smooth: planks laid one by one, round pilings, hulls of curved surfaces, a rub rail round each
// pedal boat. The docked and the moving boats are instanced, one draw for each part.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { groundHeight, riverDepth, riverbedHeight, nearestWater, waterLevel } from './terrain.js';
import { PEDAL_SEAT, pedalBoatGeometry, pedalBoatShadow, pedalMotion } from './pedal-boat.js';
import { fleetVests, kayakGeometry, kayakShadow, paddleGeometry, PADDLE_AT } from './touring-kayak.js';
import { clearFixed, clearHull, dockOutline, hullAt } from './hull-contact.js';
import { pierPush } from './river.js';
import { LIFE } from './street-life.js';
import { PersonCrowd, PersonRig, PERSON_BONES } from './pedestrians.js';
import { cityUniforms, createContactShadowMaterial } from './tsl-materials.js';
import { board, pileMaterial, pileSurface, timberMaterial } from './timber.js';
import { moorings } from './livery-lines.js';
import { onSeason } from './seasons.js';

import { LIFT } from './ground-lifts.js';
import { SHADOW_PROXY_LAYER } from './scene-culling.js';
import { TIER } from './device-tier.js';
import { gpuOnly } from './gpu-only.js';
import { dockHeight, dockLayout, FINGERS, LIVERY, nearLiveryDeck } from './gallup-docks.js';

const NPC_PEDAL = 4, NPC_KAYAK = 3, RANGE = 260; // out on the water, kept within this of the livery
const HULLS = [0xf4f1ea, 0x2f7fd0, 0xf2c230, 0x3fae5a, 0xe0533a, 0xf4f1ea, 0x1fa3a0, 0xee7a2a];
const KAYAK_COLORS = [0xd9342b, 0xf2b705, 0x1f6fb2, 0x2f9e55, 0xee6a1f, 0x16a6a6];

// A canoe, upside down on a rack: a long open hull, its sheer rising to the bow and stern
function canoeGeometry() {
  const g = new THREE.SphereGeometry(1, 40, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.abs(p.getZ(i));
    p.setXYZ(i, p.getX(i) * 0.44 * (1 - 0.75 * t ** 2.2), p.getY(i) * 0.36 * (1 - 0.3 * t * t) + 0.36 + 0.16 * t ** 4, p.getZ(i) * 2.4);
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g.rotateZ(Math.PI).translate(0, 0.36, 0); // keel up, gunwales on the bar
}

function buildLivery(group, pack = null) {
  group.name = 'GallupLivery';
  const water = nearestWater(3970, 335, 200) || { x: 3970, z: 335 };
  const level = waterLevel(water.x, water.z) ?? groundHeight(water.x, water.z);
  const deckY = level + 0.5;
  // The dry bank is the top of the lawn over the terrain mesh. Support
  // the racks, boats and planks on that same visible surface.
  const bankTop = (x, z) => groundHeight(x, z) + LIFT.lawn;
  const segs = dockLayout(bankTop, deckY);
  const planks = [], stringers = [], pilings = [], ties = [];
  const M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  const plank = new THREE.BoxGeometry(1, 0.045, 0.146);
  plank.deleteAttribute('uv');
  let seed = 4411;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (const run of segs) {
    const { ax, az, tx, tz, len, hw, chain, step } = run;
    X.set(tz, 0, -tx);
    const span = k => {
      Z.set(tx, (chain[k + 1].y - chain[k].y) / step, tz).normalize();
      Y.crossVectors(Z, X).normalize();
      M.makeBasis(X, Y, Z);
    };
    const count = Math.max(1, Math.round(len / .154)), pitch = len / count;
    for (let i = 0; i < count; i++) {
      const s = (i + .5) * pitch;
      span(Math.floor(s / step));
      const y = dockHeight(run, s) - .023 + (rand() - .5) * .004;
      const length = hw * 2 + (rand() - .5) * .025;
      const g = board(plank.clone(), planks.length, length)
        .scale(length, 1, (pitch - .006) / .146).rotateY((rand() - .5) * .003);
      M.setPosition(ax + tx * s, y, az + tz * s);
      planks.push(g.applyMatrix4(M));
    }
    for (let k = 0; k < chain.length; k++) {
      const u = step * k;
      if (k + 1 < chain.length) {
        span(k);
        const s = u + step * .5;
        for (const o of [-1, 1]) {
          const g = new RoundedBoxGeometry(.12, .24, step + .041, 1, .014);
          g.deleteAttribute('uv');
          M.setPosition(ax + tx * s + X.x * o * (hw - .1), dockHeight(run, s) - .17,
            az + tz * s + X.z * o * (hw - .1));
          stringers.push(g.applyMatrix4(M));
        }
      }
      if (k === 0 && !run.first) continue;
      for (const o of [-1, 1]) {
        const x = ax + tx * u + X.x * o * (hw + .06), z = az + tz * u + X.z * o * (hw + .06);
        const top = chain[k].y + .28;
        const bed = Math.min(groundHeight(x, z), riverDepth(x, z) > 0 ? riverbedHeight(x, z) : Infinity) - .4;
        const h = top - bed;
        if (h < .3) continue;
        if (hw === .75) ties.push(new THREE.Vector3(x, top, z));
        const g = new THREE.CylinderGeometry(.1, .11, h, 16).translate(x, bed + h / 2, z);
        const cap = new THREE.SphereGeometry(.1, 16, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .4, 1).translate(x, top, z);
        for (const p of [g, cap]) { p.deleteAttribute('uv'); pilings.push(pileSurface(p, x, top + .04, z)); }
      }
    }
  }

  // Beside the boathouse, on the bank: two racks of canoes and kayaks, and the rental kayaks pulled up in a row
  const toLand = (x, z) => {
    // a step up the bank from (x, z), away from the water, to dry ground
    for (let k = 0; k < 12 && riverDepth(x, z) > 0; k++) { x += (LIVERY.x - x) * 0.15; z += (LIVERY.z - z) * 0.15; }
    return [x, z];
  };
  const steel = [], colliders = [];
  const racked = []; // [geometry kind, matrix, colour]
  const rackAt = (cx, cz, yaw) => {
    const y = bankTop(cx, cz);
    const rot = new THREE.Matrix4().makeRotationY(yaw), at = new THREE.Matrix4().makeTranslation(cx, y, cz);
    const place = (g) => { g.deleteAttribute('uv'); steel.push(g.applyMatrix4(rot).applyMatrix4(at)); };
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const slope = (x, z) => bankTop(cx + x * c + z * s, cz - x * s + z * c) - y;
    // The top pair of inverted canoes extend past the uprights. Keep
    // the player clear of both hulls and let the lens see over them.
    const hx = 1.05, hz = 2.4;
    const ex = Math.abs(c) * hx + Math.abs(s) * hz, ez = Math.abs(s) * hx + Math.abs(c) * hz;
    const keel = y + 1.65 + .03 + .024 + .36;
    colliders.push({
      minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez,
      minY: y - .15, maxY: keel, cameraRoof: keel - (y - .15),
      thin: true, obb: { cx, cz, hx, hz, cs: c, sn: s }
    });
    // two frames, 3 m apart, each two posts with arms out to both sides at three heights
    for (const fz of [-1.5, 1.5]) {
      for (const fx of [-.15, .15]) {
        const foot = slope(fx, fz) - .045;
        place(new THREE.CylinderGeometry(.035, .035, 2 - foot, 14).translate(fx, 1 + foot / 2, fz));
      }
      for (const h of [0.45, 1.05, 1.65]) {
        place(new THREE.CylinderGeometry(0.03, 0.03, 2.1, 14).rotateZ(Math.PI / 2).translate(0, h, fz));
        for (const ex of [-1.05, 1.05]) place(new THREE.SphereGeometry(0.045, 12, 8).translate(ex, h, fz));
      }
      const a = slope(-1.15, fz), b = slope(1.15, fz);
      place(new THREE.CylinderGeometry(.028, .028, Math.hypot(2.3, b - a), 10)
        .rotateZ(Math.atan2(b - a, 2.3) - Math.PI / 2).translate(0, .034 + (a + b) / 2, fz));
    }
    // the boats on it, along the arms: canoes up top, kayaks below
    for (const h of [0.45, 1.05, 1.65]) {
      for (const side of [-0.6, 0.6]) {
        const canoe = h > 1.5;
        // Both hulls rest upside down on the pair of horizontal bars.
        // Measure the inverted deck at the support stations, not amidships.
        const m = new THREE.Matrix4().makeTranslation(side, h + .03 + (canoe ? .024 : .229), 0);
        if (!canoe) m.multiply(new THREE.Matrix4().makeRotationZ(Math.PI));
        racked.push([canoe ? 'canoe' : 'kayak', m.premultiply(rot).premultiply(at), canoe ? [0x2f6b3a, 0xa6abad][racked.length % 2] : KAYAK_COLORS[racked.length % KAYAK_COLORS.length]]);
      }
    }
  };
  {
    const [x1, z1] = toLand(3976, 322), [x2, z2] = toLand(3970.2, 318.05);
    rackAt(x1, z1, Math.atan2(0.905, 0.424));
    rackAt(x2, z2, Math.atan2(0.674, 0.739));
  }
  // the rental kayaks, pulled up along the bank by the boardwalk's west end, bows to the water
  const rentals = [];
  {
    const ax = 3959.2, az = 312.7, bx = 3971.7, bz = 326.4, l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l;
    for (let k = 0; k < 6; k++) {
      const s = 2 + k * 1.1;
      let [x, z] = [ax + tx * s + tz * 3.49, az + tz * s - tx * 3.49];
      [x, z] = toLand(x, z);
      // The bank slopes down to the boardwalk. Set the keel, 15.7 cm
      // below the boat origin, against the plane under the whole boat.
      const bed = (u, v) => bankTop(x + tx * u - tz * v, z + tz * u + tx * v);
      const pitch = Math.atan2(bed(0, -1.45) - bed(0, 1.45), 2.9);
      const roll = Math.atan2((bed(.32, 0) - bed(-.32, 0)) * Math.cos(pitch), .64);
      const y = bed(0, 0) + .158 / (Math.cos(pitch) * Math.cos(roll));
      rentals.push({ kind: 'kayak', x, z, y, pitch, roll, yaw: Math.atan2(-tz, tx), color: KAYAK_COLORS[k % KAYAK_COLORS.length] });
    }
  }
  // One pedal boat per open side of a finger, bow facing out. Give
  // each boat a clear route to the pond between the converging docks.
  // [finger index, side, metres in from its tip]
  const slips = [
    [0, -1, .42], [0, 1, 3.7], [2, -1, 3.2], [3, -1, 5.5], [3, 1, 1.4],
    [4, -1, 2.3], [4, 1, 4], [5, -1, 1.04], [5, 1, 3.8], [6, -1, 2.5]
  ];
  for (const [n, [idx, side, inset]] of slips.entries()) {
    const f = FINGERS[idx], [ax, az] = f[0], [bx, bz] = f.at(-1);
    const len = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / len, tz = (bz - az) / len;
    const x = bx - tx * inset + tz * side * 1.75, z = bz - tz * inset - tx * side * 1.75;
    rentals.push({ kind: 'pedal', side, x, z, y: waterLevel(x, z) ?? level, yaw: Math.atan2(tx, tz), color: HULLS[n % HULLS.length] });
  }

  const add = (geo, color, name, rough = 0.85, metal = 0) => {
    if (!geo) return null;
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardNodeMaterial({ color, roughness: rough, metalness: metal }));
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const indexed = (list) => mergeGeometries(list.map((g) => {
    if (!g.index) { const n = g.attributes.position.count; g.setIndex(Array.from({ length: n }, (_, i) => i)); }
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    return g;
  }));
  const deck = new THREE.Mesh(mergeGeometries(planks), timberMaterial(cityUniforms));
  deck.name = 'LiveryDeck';
  deck.castShadow = deck.receiveShadow = true;
  group.add(deck);
  add(indexed(stringers), 0x5e4a38, 'LiveryStringers');
  const posts = new THREE.Mesh(mergeGeometries(pilings), pileMaterial(cityUniforms));
  posts.name = 'LiveryPilings';
  posts.castShadow = posts.receiveShadow = true;
  group.add(posts);
  add(indexed(steel), 0x8e969a, 'LiveryRacks', 0.4, 0.7);

  // Just the dock and racks. The boats, ropes and paddlers added below
  // have their own lifetimes and moving parts.
  if (pack) gpuOnly(group, { compact: true, pack });

  // the boats: kayaks and canoes on the racks, the rental kayaks and pedal boats, and the ones out on the water
  const kayak = kayakGeometry();
  const pedal = pedalBoatGeometry();
  const canoe = canoeGeometry();
  const inst = (geo, mat, count, name) => {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, count));
    m.name = name;
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.count = count;
    group.add(m);
    return m;
  };
  const motion = pedalMotion(), mechanism = new THREE.Matrix4();
  const dark = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: .63, side: THREE.DoubleSide });
  const nKayaks = racked.filter((r) => r[0] === 'kayak').length + rentals.filter((r) => r.kind === 'kayak').length + NPC_KAYAK;
  const nPedals = rentals.filter((r) => r.kind === 'pedal').length + NPC_PEDAL;
  const gel = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: .325 });
  const kHull = inst(kayak.hull, gel, nKayaks, 'LiveryKayaks'), kCockpit = inst(kayak.cockpit, dark, nKayaks, 'LiveryCockpits');
  const pHull = inst(pedal.hull, gel, nPedals, 'PedalBoats');
  const trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: .5 });
  const pFit = inst(mergeGeometries([pedal.outfit, pedal.tiller.clone().applyMatrix4(motion.tiller)]), trim, nPedals, 'PedalBoatFittings');
  const pAxle = inst(pedal.shaft, trim, nPedals, 'PedalCranks');
  const pBlocks = inst(pedal.plate, trim, nPedals * 2, 'PedalTreads');
  const canoes = inst(canoe, new THREE.MeshStandardNodeMaterial({ roughness: 0.45, metalness: 0.2, side: THREE.DoubleSide }), racked.filter((r) => r[0] === 'canoe').length, 'RackedCanoes');
  const paddles = inst(paddleGeometry(), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.45 }), NPC_KAYAK, 'LiveryPaddles');
  const color = new THREE.Color();
  let ki = 0, pi = 0, ci = 0;
  for (const [kind, m, c] of racked) {
    if (kind === 'canoe') { canoes.setMatrixAt(ci, m); canoes.setColorAt(ci++, color.setHex(c)); }
    else { kHull.setMatrixAt(ki, m); kCockpit.setMatrixAt(ki, m); kHull.setColorAt(ki++, color.setHex(c)); }
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  const none = new THREE.Matrix4().makeScale(0, 0, 0);
  let keelCount = 0;
  for (const r of rentals) {
    if (r.kind === 'kayak') r.contactSlot = keelCount++;
    r.slot = r.kind === 'kayak' ? ki++ : pi++;
    (r.kind === 'kayak' ? kHull : pHull).setColorAt(r.slot, color.setHex(r.color));
  }
  const setBoat = (kind, slot, matrix, phase = 0) => {
    if (kind === 'kayak') { kHull.setMatrixAt(slot, matrix); kCockpit.setMatrixAt(slot, matrix); }
    else {
      motion.step(phase, 0);
      pHull.setMatrixAt(slot, matrix);
      pFit.setMatrixAt(slot, matrix);
      pAxle.setMatrixAt(slot, mechanism.multiplyMatrices(matrix, motion.shaft));
      for (let k = 0; k < 2; k++) pBlocks.setMatrixAt(2 * slot + k, mechanism.multiplyMatrices(matrix, motion.plates[k]));
    }
  };
  const contacts = inst(new THREE.PlaneGeometry(1.4, 3.8).rotateX(-Math.PI / 2),
    createContactShadowMaterial({ round: true }), keelCount, 'LiveryKeels');
  contacts.castShadow = contacts.receiveShadow = false;
  contacts.renderOrder = 998;
  const lines = moorings(group, rentals, ties);
  const contact = new THREE.Matrix4(), keel = new THREE.Matrix4().makeTranslation(0, -.152, 0);
  let taken = -1, time = 0;
  const placeRental = (i, bob = 0) => {
    const r = rentals[i];
    if (i === taken) {
      setBoat(r.kind, r.slot, none);
      if (r.kind === 'pedal') lines.set(r.slot, null);
      if (r.kind === 'kayak') { contacts.setMatrixAt(r.contactSlot, none); contacts.instanceMatrix.needsUpdate = true; }
      return;
    }
    e.set(r.pitch ?? Math.sin(time * 1.1 + i) * .015, r.yaw, r.roll ?? Math.sin(time * .9 + i * 2) * .02, 'YXZ');
    m.compose(v.set(r.x, r.y + bob, r.z), q.setFromEuler(e), one);
    setBoat(r.kind, r.slot, m);
    if (r.kind === 'pedal') lines.set(r.slot, m);
    if (r.kind === 'kayak') {
      contacts.setMatrixAt(r.contactSlot, contact.multiplyMatrices(m, keel));
      contacts.instanceMatrix.needsUpdate = true;
    }
  };
  rentals.forEach((_, i) => placeRental(i));
  // somewhere out on the open water about the livery, clear of its docks and of the boats already out (riverDepth is
  // how far into the water a point is, 0 to 1: well in, and open water 6 m to either side)
  const spawnSpot = () => {
    for (let t = 0; t < 60; t++) {
      const a = rand() * Math.PI * 2, d = 25 + rand() * 160, px = water.x + Math.sin(a) * d, pz = water.z + Math.cos(a) * d;
      if (!(riverDepth(px, pz) > 0.95 && riverDepth(px + 6, pz) > 0.8 && riverDepth(px - 6, pz) > 0.8)) continue;
      if (npcs.some((n) => Math.hypot(n.x - px, n.z - pz) < 8)) continue;
      return [px, pz];
    }
    return [water.x, water.z];
  };

  // the people out on the water: pedal boats and kayaks, wandering the open water about the livery
  const npcs = [];
  for (let i = 0; i < NPC_PEDAL + NPC_KAYAK; i++) {
    const isPedal = i < NPC_PEDAL;
    const [x, z] = spawnSpot();
    const slot = isPedal ? pi++ : ki++;
    const hex = isPedal ? HULLS[(i * 3 + 1) % HULLS.length] : KAYAK_COLORS[(i * 2 + 1) % KAYAK_COLORS.length];
    (isPedal ? pHull : kHull).setColorAt(slot, color.setHex(hex));
    const riders = isPedal ? (i % 2 ? 2 : 1) : 1;
    npcs.push({
      pedal: isPedal, hex, slot, x, z, heading: rand() * Math.PI * 2, speed: 0, cruise: isPedal ? 0.9 + rand() * 0.4 : 1.4 + rand() * 0.5,
      phase: rand() * 100, stroke: rand() * 6, root: new THREE.Object3D(),
      rigs: Array.from({ length: riders }, (_, k) => new PersonRig({ seed: 300 + i * 11.7 + k * 3.1, scale: 0.9 + rand() * 0.16, female: rand() < 0.5, girth: 0.9 + rand() * 0.25, hair: rand() * 0.6 })),
      hands: [[new THREE.Vector3(), new THREE.Vector3()], [new THREE.Vector3(), new THREE.Vector3()]]
    });
  }
  const wheels = inst(pedal.wheel, trim, NPC_PEDAL, 'PedalBoatWheels');
  for (const mesh of [kHull, pHull]) if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  if (canoes.instanceColor) canoes.instanceColor.needsUpdate = true;
  const riders = NPC_PEDAL * 2 + NPC_KAYAK;
  const vests = fleetVests(group, kHull.name, riders, PERSON_BONES.CHEST);
  const crowd = new PersonCrowd(riders, { weather: LIFE, packs: false });
  crowd.meshes.forEach((c) => group.add(c));
  const boats = [kHull, kCockpit, pHull, pFit, pAxle, pBlocks, canoes, paddles, wheels];
  if (TIER.shadows) {
    // The visible boat and its caster read the same transforms, including
    // the empty spot at the rack. Upload both on take/return and when the
    // wind rocks the fleet, even with separate WebGPU storage buffers.
    const depth = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
    const cast = (hull, geometry, fittings) => {
      const mesh = inst(geometry, depth, hull.count, hull.name + 'Shadow');
      mesh.instanceMatrix.array = hull.instanceMatrix.array;
      mesh.layers.set(SHADOW_PROXY_LAYER);
      mesh.userData.shadowProxy = true;
      mesh.receiveShadow = false;
      boats.push(mesh);
      hull.castShadow = false;
      for (const part of fittings) part.castShadow = false;
    };
    cast(kHull, kayakShadow(), [kCockpit]);
    cast(pHull, pedalBoatShadow(), [pFit, pAxle, pBlocks, wheels]);
  }
  for (const b of boats) b.instanceMatrix.needsUpdate = true;
  for (const b of npcs) setBoat(b.pedal ? 'pedal' : 'kayak', b.slot, none);
  // a boat taken from its people: it, its wheel or paddle, and they go (they're drawn only with their boat)
  const hideNpc = (b) => {
    setBoat(b.pedal ? 'pedal' : 'kayak', b.slot, none);
    if (b.pedal) wheels.setMatrixAt(b.slot - (nPedals - NPC_PEDAL), none);
    else paddles.setMatrixAt(b.slot - (nKayaks - NPC_KAYAK), none);
  };
  // The people whose boat the player took: over the side, they swim for the nearest bank, wade out and walk a little
  // way up it, then stand about until they're out of sight
  const swimmers = [];
  let lastGlow = -1;
  // (the livery's boats out only in its season, mid-April to mid-October by Ann Arbor's date: seasons.js)
  let openSeason = true;
  onSeason((d) => { openSeason = d >= 105 && d <= 290; });
  const ashore = (x, z) => riverDepth(x, z) <= 0.02;
  const findShore = (x, z) => {
    for (let d = 2; d <= 90; d += 2) {
      let best = null, bd = Infinity;
      for (let a = 0; a < 24; a++) {
        const h = a / 24 * Math.PI * 2, px = x + Math.sin(h) * d, pz = z + Math.cos(h) * d;
        if (!ashore(px, pz)) continue;
        const dd = (px - x) ** 2 + (pz - z) ** 2;
        if (dd < bd) { bd = dd; best = [px, pz, h]; }
      }
      if (best) return best;
    }
    return [water.x, water.z, 0];
  };
  const footing = (o, x, z) => (riverDepth(x, z) > 0 ? riverbedHeight(x, z) : groundHeight(x, z));
  const overboard = (b) => {
    b.rigs.forEach((rig, k) => {
      // from beside their seat, off the side they sat on
      const side = b.pedal ? (k === 0 ? 1 : -1) : 1, c = Math.cos(b.heading), s = Math.sin(b.heading);
      const x = b.x + c * side * 1.1, z = b.z - s * side * 1.1;
      const [sx, sz, h] = findShore(x, z);
      // up the bank a few meters past the water's edge
      const tx = sx + Math.sin(h) * (4 + k * 1.5) + Math.cos(h) * k * 1.2, tz = sz + Math.cos(h) * (4 + k * 1.5) - Math.sin(h) * k * 1.2;
      rig.perched = false;
      swimmers.push({ b, rig, x, z, heading: Math.atan2(tx - x, tz - z), tx, tz, walking: false, still: 0, delay: k * 0.6 });
    });
  };
  const stepSwimmers = (dt, cam) => {
    for (let i = swimmers.length - 1; i >= 0; i--) {
      const p = swimmers[i];
      const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz);
      if (p.delay > 0) p.delay -= dt;
      if (!p.walking) {
        // breaststroke for the bank, until their feet find the bottom
        const go = p.delay > 0 ? 0 : 1;
        let want = Math.atan2(dx, dz) - p.heading;
        want = Math.atan2(Math.sin(want), Math.cos(want));
        p.heading += Math.max(-1, Math.min(1, want)) * Math.min(1, dt * 1.5);
        const nx = p.x + Math.sin(p.heading) * 0.85 * go * dt, nz = p.z + Math.cos(p.heading) * 0.85 * go * dt;
        p.x = nx; p.z = nz;
        if (riverDepth(p.x, p.z) < 0.95) { p.walking = true; p.rig.reset(p.x, p.z, p.heading, footing); }
      } else if (d > 0.4) {
        // wading out and on up the bank
        const sp = (riverDepth(p.x, p.z) > 0.2 ? 0.7 : 1.25) * dt;
        p.heading = Math.atan2(dx, dz);
        p.x += dx / d * Math.min(d, sp); p.z += dz / d * Math.min(d, sp);
      } else p.still += dt;
      const far = Math.hypot(p.x - cam.x, p.z - cam.z);
      // gone once they've stood a while out of sight, or the boat's theirs again
      if ((p.still > 8 && far > 90) || !p.b.taken) { swimmers.splice(i, 1); continue; }
      if (far > 160) continue;
      if (p.walking) p.rig.update(dt, p.x, p.z, p.heading, footing);
      else p.rig.swim(dt, p.x, waterLevel(p.x, p.z) ?? level, p.z, p.heading, p.delay > 0 ? 0 : 1);
      crowd.add(p.rig, far);
    }
  };
  // and given back: a rental to its spot, a boat to people out on the water again, somewhere else
  const putBack = (i) => {
    if (i < 0) return;
    taken = -1;
    if (i < rentals.length) placeRental(i);
    else {
      const b = npcs[i - rentals.length];
      b.taken = false;
      for (let s = swimmers.length - 1; s >= 0; s--) if (swimmers[s].b === b) swimmers.splice(s, 1);
      [b.x, b.z] = spawnSpot();
      b.speed = 0;
    }
    for (const bm of boats) bm.instanceMatrix.needsUpdate = true;
  };

  const SEATS = [1, -1].map(s => new THREE.Vector3(PEDAL_SEAT[0] * s, PEDAL_SEAT[1], PEDAL_SEAT[2]));
  const KAYAK_SEAT = new THREE.Vector3(0, 0.02, -0.14);
  const local = new THREE.Matrix4(), held = new THREE.Matrix4();
  // (a bridge's pier standing in the water is no way through: river.js pierPush)
  const pierOut = { x: 0, z: 0 };
  const open = (x, z) => (pierPush(x, z, 1.2, pierOut) ? 0 : riverDepth(x, z));
  let shown = true;

  const push = { x: 0, z: 0, struck: 0 }, ca = {}, cb = {};
  for (const s of segs) s.outline = dockOutline(s);
  const clearBoat = (a, bx, bz, bh, bkind) => clearHull(a, hullAt(bx, bz, bh, bkind, cb), push);
  const npcKind = (b) => (b.pedal ? 'pedal' : 'kayak');
  // the player's boat, as it last bumped about: the boats out on the water give it room
  const player = { x: 0, z: 0, heading: 0, kind: 'kayak', at: -1 };

  function steer(b, dt) {
    // There can be deep water on both sides of a dock. Leave room
    // for the boats alongside it, even if the far look-ahead is clear.
    const ahead = (h) => {
      const dx = Math.sin(h), dz = Math.cos(h);
      let room = 1;
      for (let d = 2; d <= 8; d += 2) {
        const x = b.x + dx * d, z = b.z + dz * d;
        if (d >= 4 && nearLiveryDeck(x, z, 3.25)) return 0;
        room = Math.min(room, open(x, z));
      }
      return room;
    };
    let want = b.heading + Math.sin(time * 0.09 + b.phase) * 0.35;
    const hx = water.x - b.x, hz = water.z - b.z;
    if (hx * hx + hz * hz > RANGE * RANGE) want = Math.atan2(hx, hz);
    let slow = 1;
    // easing off and turning away from the player's boat ahead of it
    if (time - player.at < 1) {
      const dx = player.x - b.x, dz = player.z - b.z, d2 = dx * dx + dz * dz;
      if (d2 < 49 && dx * Math.sin(b.heading) + dz * Math.cos(b.heading) > 0) {
        const side = dx * Math.cos(b.heading) - dz * Math.sin(b.heading);
        want = b.heading + (side > 0 ? -1.1 : 1.1);
        slow = d2 < 16 ? 0 : 0.3;
      }
    }
    // the one nearest someone standing at the end of a dock comes alongside and waits there, to be taken
    if (b === calling) {
      const dx = foot.x - b.x, dz = foot.z - b.z, d = Math.hypot(dx, dz);
      want = Math.atan2(dx, dz);
      slow = d < 3.6 ? 0 : Math.min(0.6, (d - 3.6) / 4);
    }
    if (b !== calling && ahead(b.heading) < 1.0) {
      const l = ahead(b.heading + 0.7), r = ahead(b.heading - 0.7);
      want = b.heading + (l >= r ? 1.3 : -1.3);
      slow = 0.35;
    }
    // and clear of each other
    for (const o of npcs) {
      if (o === b || o.taken || o.out === false) continue;
      const dx = o.x - b.x, dz = o.z - b.z, d2 = dx * dx + dz * dz;
      if (d2 < 64 && dx * Math.sin(b.heading) + dz * Math.cos(b.heading) > 0) { want = b.heading + 0.9; slow = Math.min(slow, 0.5); }
    }
    let d = want - b.heading;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    b.heading += Math.max(-1, Math.min(1, d)) * Math.min(1, dt * 0.6);
    b.speed += (b.cruise * slow - b.speed) * Math.min(1, dt * 0.8);
    const nx = b.x + Math.sin(b.heading) * b.speed * dt, nz = b.z + Math.cos(b.heading) * b.speed * dt;
    if (open(nx, nz) > 0.6) { b.x = nx; b.z = nz; } else b.speed *= 0.5;
    // and never through a dock, a tied-up boat, another boat or the player's
    push.x = push.z = 0;
    const a = hullAt(b.x, b.z, b.heading, npcKind(b), ca);
    if (Math.abs(b.x - LIVERY.x) < 90 && Math.abs(b.z - LIVERY.z) < 90) {
      clearFixed(a, segs, push);
      for (const r of rentals) if (r.kind === 'pedal' && r !== rentals[taken]) clearBoat(a, r.x, r.z, r.yaw, 'pedal');
    }
    for (const o of npcs) {
      if (o === b || o.taken || o.out === false || Math.abs(o.x - b.x) > 5 || Math.abs(o.z - b.z) > 5) continue;
      clearBoat(a, o.x, o.z, o.heading, npcKind(o));
    }
    if (time - player.at < 1) clearBoat(a, player.x, player.z, player.heading, player.kind);
    if (push.x || push.z) {
      const l = Math.hypot(push.x, push.z), m = Math.min(l, 0.25) / l;
      if (open(b.x + push.x * m, b.z + push.z * m) > 0.4) { b.x += push.x * m; b.z += push.z * m; }
      b.speed *= 1 - Math.min(1, dt * 4);
    }
  }

  const foot = { x: 0, z: 0 };
  let calling = null;
  // Approach the person only when there's a lane to stop within arm's
  // reach of the dock. Don't steer down the far side of another jetty
  // or try to board through a boat already tied there.
  function canApproach(b, distance) {
    if (distance <= 3.6) return true;
    const tx = (b.x - foot.x) / distance, tz = (b.z - foot.z) / distance;
    for (let d = 3.6; d < distance; d += 1.8) {
      const x = foot.x + tx * d, z = foot.z + tz * d;
      if (nearLiveryDeck(x, z, 1.9) || open(x, z) <= .6) return false;
    }
    for (const r of rentals) {
      if (r.kind !== 'pedal' || r === rentals[taken]) continue;
      const dx = r.x - foot.x, dz = r.z - foot.z;
      const d = Math.max(3.6, Math.min(distance, dx * tx + dz * tz));
      if ((dx - d * tx) ** 2 + (dz - d * tz) ** 2 < 3.55 ** 2) return false;
    }
    return true;
  }
  function update(dt, elapsed, cam, person, splash, lens = 1) {
    time = elapsed;
    // someone on foot out on a dock calls over the nearest boat on the water
    calling = null;
    if (person && Math.abs(person.x - LIVERY.x) < 80 && Math.abs(person.z - LIVERY.z) < 80) {
      let bd = 40 * 40;
      for (const s of segs) {
        const dx = person.x - s.ax, dz = person.z - s.az, along = dx * s.tx + dz * s.tz;
        if (along < -0.3 || along > s.len + 0.3 || Math.abs(dx * s.tz - dz * s.tx) > s.hw + 0.05) continue;
        foot.x = person.x; foot.z = person.z;
        for (const b of npcs) {
          if (b.taken || b.out === false) continue;
          const d2 = (b.x - foot.x) ** 2 + (b.z - foot.z) ** 2;
          if (d2 < bd && canApproach(b, Math.sqrt(d2))) { bd = d2; calling = b; }
        }
        break;
      }
    }
    const far = Math.hypot(cam.x - LIVERY.x, cam.z - LIVERY.z);
    const show = far < 1600;
    if (show !== shown) {
      shown = show;
      for (const c of group.children) c.visible = show;
    }
    lines.mesh.visible = far < 200;
    if (!show || dt <= 0) return;
    const near = far < 500;
    if (far < 200) {
      // the tied-up pedal boats rocking a little on the water
      rentals.forEach((r, i) => { if (r.kind === 'pedal') placeRental(i, Math.sin(time * 1.4 + i * 1.7) * 0.02); });
    }
    crowd.begin(); vests.begin();
    // out on the water only by day (river-people.js does the same): each goes or comes back only out of sight
    const glow = cityUniforms.uInteriorGlow.value, day = glow < 0.8 && openSeason;
    const jumped = Math.abs(glow - lastGlow) > 0.3; // (a time button pressed: at once)
    lastGlow = glow;
    for (const b of npcs) {
      if (b.taken) continue;
      if (b.out === undefined) b.out = day; // (as the game opens, as the hour has them at once)
      if (b.out !== day && (jumped || Math.hypot(b.x - cam.x, b.z - cam.z) > 120)) b.out = day;
      if (!b.out) { hideNpc(b); continue; }
      if (near) steer(b, dt);
      const y = (waterLevel(b.x, b.z) ?? level) + Math.sin(time * 1.6 + b.phase) * 0.02;
      e.set(Math.sin(time * 1.1 + b.phase) * 0.015, b.heading, Math.sin(time * 1.3 + b.phase * 2) * 0.025, 'YXZ');
      q.setFromEuler(e);
      b.root.position.set(b.x, y, b.z);
      b.root.quaternion.copy(q);
      m.compose(b.root.position, q, one);
      if (b.pedal) b.stroke += dt * b.speed * 2.2;
      setBoat(b.pedal ? 'pedal' : 'kayak', b.slot, m, b.stroke);
      const distance = Math.hypot(b.x - cam.x, b.z - cam.z);
      const posed = distance < 160;
      if (posed) b.root.updateMatrix();
      if (b.pedal) {
        wheels.setMatrixAt(b.slot - (nPedals - NPC_PEDAL), held.multiplyMatrices(m, motion.wheel));
        if (distance < 38) splash?.fleetStroke(b, held, dt, time);
        if (posed) b.rigs.forEach((rig, k) => {
          const s = SEATS[k], h = b.hands[k];
          motion.handsAt(h, k === 1);
          rig.paddle(b.root, s, h, 0.05 * Math.sin(time * 0.5 + b.phase + k), 'paddleboat', motion);
          vests.add(rig);
          crowd.add(rig, distance * lens);
        });
      } else {
        b.stroke += dt * Math.PI * 2 * 0.6;
        const s = Math.sin(b.stroke), as = Math.abs(s);
        const deep = as < 0.7 ? (as / 0.7) ** 2 * (3 - 2 * as / 0.7) : 1;
        const pr = 0.84 * Math.sign(s) * deep, py = 0.55 * Math.cos(b.stroke);
        local.compose(PADDLE_AT, q.setFromEuler(e.set(0, py, pr, 'YZX')), one);
        paddles.setMatrixAt(b.slot - (nKayaks - NPC_KAYAK), held.multiplyMatrices(m, local));
        if (distance < 38) splash?.fleetStroke(b, held, dt, time);
        if (posed) {
          const dx = Math.cos(pr) * Math.cos(py), dy = Math.sin(pr), dz = -Math.cos(pr) * Math.sin(py), h = b.hands[0];
          h[0].set(PADDLE_AT.x + dx * 0.34, PADDLE_AT.y + dy * 0.34, PADDLE_AT.z + dz * 0.34);
          h[1].set(PADDLE_AT.x - dx * 0.34, PADDLE_AT.y - dy * 0.34, PADDLE_AT.z - dz * 0.34);
          b.rigs[0].paddle(b.root, KAYAK_SEAT, h, -py * 0.6, 'kayak');
          vests.add(b.rigs[0]);
          crowd.add(b.rigs[0], distance * lens);
        }
      }
    }
    stepSwimmers(dt, cam);
    crowd.end(); vests.end();
    for (const bm of boats) bm.instanceMatrix.needsUpdate = true;
  }

  console.log(`[livery] ${segs.length} dock runs, ${rentals.length} boats to rent, ${npcs.length} out on the water`);
  return {
    update, colliders,
    count: rentals.length,
    // standing on a dock: its deck's height at (x, z), else -Infinity
    dockTop(x, z) {
      if (Math.abs(x - LIVERY.x) > 80 || Math.abs(z - LIVERY.z) > 80) return -Infinity;
      let top = -Infinity;
      for (const s of segs) {
        const dx = x - s.ax, dz = z - s.az, along = dx * s.tx + dz * s.tz;
        if (along < -0.3 || along > s.len + 0.3) continue;
        if (Math.abs(dx * s.tz - dz * s.tx) > s.hw + 0.05) continue;
        top = Math.max(top, dockHeight(s, along));
      }
      return top;
    },
    // the player's boat at (x, z) bumping the docks, the tied-up boats and the boats out on the water: how far to
    // move it to clear them (or null), shoving any boat it struck aside
    collide(x, z, heading, kind, speed = 0, from) {
      player.x = x; player.z = z; player.heading = heading; player.kind = kind; player.at = time;
      if (Math.abs(x - LIVERY.x) > 260 || Math.abs(z - LIVERY.z) > 260) return null;
      push.x = push.z = 0;
      const a = hullAt(x, z, heading, player.kind, ca);
      if (Math.abs(x - LIVERY.x) < 90 && Math.abs(z - LIVERY.z) < 90) {
        clearFixed(a, segs, push, from);
        for (const r of rentals) if (r.kind === 'pedal' && r !== rentals[taken]) clearBoat(a, r.x, r.z, r.yaw, 'pedal');
      }
      let struck = 0;
      for (const b of npcs) {
        if (b.taken || b.out === false || Math.abs(b.x - x) > 6 || Math.abs(b.z - z) > 6) continue;
        const px = push.x, pz = push.z, o = clearBoat(a, b.x, b.z, b.heading, npcKind(b));
        if (o <= 0) continue;
        // the struck boat takes half of it, and drifts off
        const sx = push.x - px, sz = push.z - pz;
        if (open(b.x - sx * 0.5, b.z - sz * 0.5) > 0.4) {
          push.x -= sx * 0.5; push.z -= sz * 0.5;
          b.x -= sx * 0.5; b.z -= sz * 0.5;
        }
        b.speed *= 0.5;
        struck = Math.max(struck, Math.abs(speed));
      }
      if (!push.x && !push.z) return null;
      push.struck = struck;
      return push;
    },
    // the rental boat, or a boat out on the water, within `reach` of (x, z), or null
    nearest(x, z, reach, kind, out) {
      if (Math.abs(x - LIVERY.x) > 120 || Math.abs(z - LIVERY.z) > 120) return null;
      let best = null, index = -1, bd = reach * reach;
      for (let i = 0; i < rentals.length; i++) {
        const r = rentals[i];
        if (i === taken || (kind && r.kind !== kind)) continue;
        const d = (r.x - x) ** 2 + (r.z - z) ** 2;
        if (d < bd) { bd = d; best = r; index = i; }
      }
      // A boat out on the water is reached from a dock beside it. Scale
      // its distance into the rentals' reach so the two compare.
      const scale = reach / (reach + 0.9);
      for (let n = 0; n < npcs.length; n++) {
        const b = npcs[n];
        if (b.taken || b.out === false || (kind && npcKind(b) !== kind)) continue;
        const d = Math.hypot(b.x - x, b.z - z) * scale;
        if (d * d < bd) { bd = d * d; best = b; index = rentals.length + n; }
      }
      if (!best) return null;
      const result = out ?? {};
      result.i = index; result.kind = index < rentals.length ? best.kind : npcKind(best);
      result.x = best.x; result.z = best.z; result.d = Math.sqrt(bd);
      return result;
    },
    // takes it from its spot, or from the people out in it (and puts back the one taken before), saying where the
    // player's boat goes and how it faces
    // (`quiet`: as the game opens again with it taken, its people long since ashore)
    take(i, quiet = false) {
      if (i < 0 || i >= rentals.length + npcs.length) return null;
      putBack(taken);
      taken = i;
      if (i >= rentals.length) {
        const b = npcs[i - rentals.length];
        b.taken = true;
        hideNpc(b);
        if (!quiet) overboard(b);
        for (const bm of boats) bm.instanceMatrix.needsUpdate = true;
        return { kind: b.pedal ? 'paddleboat' : 'kayak', x: b.x, z: b.z, y: waterLevel(b.x, b.z) ?? level, heading: b.heading, hex: b.hex };
      }
      placeRental(i);
      for (const b of boats) b.instanceMatrix.needsUpdate = true;
      const r = rentals[i];
      if (r.kind === 'pedal') return { kind: 'paddleboat', x: r.x, z: r.z, y: r.y, heading: r.yaw, hex: r.color };
      // a kayak off the bank goes in the water beside it
      const w = nearestWater(r.x, r.z, 60) || water;
      return { kind: 'kayak', x: w.x, z: w.z, y: waterLevel(w.x, w.z) ?? level, heading: null, hex: r.color };
    },
    // the boat taken goes back to its spot, or out on the water with its people again
    release() { putBack(taken); },
    get taken() { return taken; }
  };
}

export { buildLivery };
