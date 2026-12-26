// Exercise every fitted launch, including the upstream bends and Gallup's seating decks.
import './offline-scene.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BARTON_DOCK } from '../../Web/js/barton-site.js';
import { keelClearance } from '../../Web/js/hull-contact.js';
import { fitDocks, miter } from '../../Web/js/dock-fit.js';
const THREE = await import('three/webgpu');
const { loadTerrain, groundHeight, waterColumn, waterLevel, riverFlow, riverDepth } =
  await import('../../Web/js/terrain.js');
const { buildBoatDocks } = await import('../../Web/js/boat-docks.js');
const { PEDAL_GRIP } = await import('../../Web/js/pedal-boat.js');
const { buildLivery } = await import('../../Web/js/gallup-livery.js');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { parkedLift } = await import('../../Web/js/camera-traffic.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();
const data = JSON.parse(readFileSync(new URL('../../Web/data/boat-docks.json', import.meta.url))).docks.concat(
  BARTON_DOCK
);
const runs = fitDocks(data, 2.4, groundHeight, waterLevel);
const { setupSceneCulling, updateSceneCulling, SHADOW_PROXY_LAYER } = await import('../../Web/js/scene-culling.js');
const world = new THREE.Scene(), dockGroup = new THREE.Group();
world.add(dockGroup);
const docks = await buildBoatDocks(dockGroup);
setupSceneCulling(world, [dockGroup], true);
assert.equal(runs.length, 50);
assert.equal(docks.count, runs.length);

const joints = new Map();
let samples = 0,
  seams = 0,
  minClearance = Infinity;
for (const [i, r] of runs.entries()) {
  const { ax, az, tx, tz, hw, ys, len, step } = r;
  const [x, z, ex, ez] = data.slice(5 * i, 5 * i + 4);
  const surveyed = Math.hypot(ex - x, ez - z);
  if (x === BARTON_DOCK[0] && z === BARTON_DOCK[1]) assert(ys[0] - ys.at(-1) > 0.8, 'ramp descends to T');
  for (const j of [0, ys.length - 1]) {
    const offset = i * 5 + (j ? 2 : 0);
    const at = data[offset] + ',' + data[offset + 1];
    if (joints.has(at)) {
      assert.equal(ys[j], joints.get(at), 'unequal deck heights at ' + at);
      // Continue beyond this edge onto its neighbour, including T stems
      // whose deck ends a metre short of the survey point.
      for (const s of [-0.65, 0, 0.65]) {
        const sign = j ? -1 : 1;
        let top = ys[j];
        for (let c = 0; c <= 20; c++) {
          const u = step * j + sign * (miter(j ? r.end : r.start, s) - c * 0.01);
          const h = docks.dockTop(ax + tx * u - tz * hw * s, az + tz * u + tx * hw * s);
          assert(Math.abs(h - top) < 0.004, 'step across seam at ' + at);
          top = h;
        }
      }
      seams++;
    }
    joints.set(at, ys[j]);
  }
  for (let k = 1; k < ys.length; k++) {
    assert(Math.abs(ys[k] - ys[k - 1]) <= 0.14 * step + 1e-6, 'steep ramp on run ' + i);
    if (hw >= 1.4 && surveyed < 9) assert.equal(ys[k], ys[0], 'tilted seating on run ' + i);
    const n = Math.ceil(step / 0.1);
    for (let j = 0; j <= n; j++) {
      const y = ys[k - 1] + (ys[k] - ys[k - 1]) * (j / n);
      for (let s = -3; s <= 3; s++) {
        const v = (s * hw) / 3;
        const a = k === 1 ? miter(r.start, s / 3) : 0;
        const b = k === ys.length - 1 ? miter(r.end, s / 3) : 0;
        assert(step - a - b > 0.8, 'crossed miters on run ' + i);
        assert(Math.abs(ys[k] - ys[k - 1]) <= 0.14 * (step - a - b) + 1e-6, 'steep inside corner on run ' + i);
        const u = step * (k - 1) + a + (step - a - b) * (j / n);
        const x = ax + tx * u - tz * v,
          z = az + tz * u + tx * v;
        const clearance = y - groundHeight(x, z);
        minClearance = Math.min(minClearance, clearance);
        assert(clearance >= 0.18, 'bank exposed on run ' + i);
        assert(Math.abs(docks.dockTop(x, z) - y) < 0.002, 'no walking surface on run ' + i);
        samples++;
      }
    }
  }
}
assert.equal(seams, 20);
console.log(
  runs.length,
  'runs,',
  seams,
  'connections,',
  samples,
  'walkable points, minimum clearance',
  minClearance.toFixed(3),
  'm'
);

// From Barton Pond approach the seam in the T head on, with each
// kind of bow and the runabout's outboard. The first face struck is
// the end of travel. Reversing a few centimetres must clear it.
const [cx, cz, bx, bz, width] = BARTON_DOCK.slice(-5);
const angle = Math.atan2(cz - bz, bx - cx);
const nx = -Math.sin(angle),
  nz = -Math.cos(angle);
for (const [kind, length] of Object.entries({
  kayak: 1.85,
  canoe: 2.4,
  rowboat: 1.9,
  tube: 0.69,
  paddleboat: 1.35,
  motorboat: 3,
  stern: 3.69
})) {
  const yaw = angle + (kind === 'stern' ? Math.PI : 0);
  const at = (d) => ({ x: cx + nx * (width / 2 + length + d), z: cz + nz * (width / 2 + length + d) });
  const before = at(0.08),
    overlap = at(-0.45);
  const boat = kind === 'stern' ? 'motorboat' : kind;
  assert.equal(docks.collide(before.x, before.z, yaw, boat), null);
  const hit = docks.collide(overlap.x, overlap.z, yaw, boat, before);
  assert(hit, kind + ' through Barton pier');
  assert(Math.abs(hit.x * nx + hit.z * nz - 0.45) < 0.03, kind + ' stops at the edge');
  assert(Math.abs(hit.x * nz - hit.z * nx) < 0.005, kind + ' catches on join');
}
// Count the visible hull and fittings and the geometry sent to the
// shadow camera. Taking a kayak used to leave both shadow copies here.
function atMooring({ x, y, z }) {
  updateSceneCulling(new THREE.Vector3(x, y + 2, z));
  let drawn = 0, casting = 0;
  world.traverseVisible(mesh => {
    if (!mesh.isInstancedMesh) return;
    const t = mesh.instanceMatrix.array;
    for (let i = 0; i < mesh.count * 16; i += 16) {
      if (Math.abs(t[i + 12] - x) > .01 || Math.abs(t[i + 14] - z) > .01) continue;
      if (Math.hypot(t[i], t[i + 1], t[i + 2]) < .01) continue;
      if (!mesh.layers.isEnabled(SHADOW_PROXY_LAYER)) drawn++;
      if (mesh.castShadow) casting++;
    }
  });
  return [drawn, casting];
}

let launches = 0;
for (let i = 0; ; i++) {
  const rental = docks.take(i);
  if (!rental) break;
  const { x, z, heading, kind } = rental;
  assert(keelClearance(waterColumn, x, z, heading, kind) > 0.03, 'grounded boat ' + i);
  assert.equal(docks.collide(x, z, heading, kind), null, 'took overlapping boat ' + i);
  assert.deepEqual(atMooring(rental), [0, 0], kind + ' still at empty mooring ' + i);
  docks.release();
  assert.deepEqual(atMooring(rental), [2, 2], kind + ' missing at mooring ' + i);
  assert(docks.collide(x, z, heading, kind), 'no returned boat ' + i);
  launches++;
}
assert.equal(launches, 23);
console.log(launches, 'moored boats taken and returned');

const liveryGroup = new THREE.Group();
const livery = buildLivery(liveryGroup);
assert.equal(livery.colliders.length, 2);
{
  const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), {
    entities: {},
    colliders: livery.colliders
  });
  const hull = liveryGroup.getObjectByName('RackedCanoes');
  const m = new THREE.Matrix4(),
    v = new THREE.Vector3(),
    pos = hull.geometry.attributes.position;
  for (const [i, rack] of livery.colliders.entries()) {
    const { cx, cz, cs, sn, hx, hz } = rack.obb;
    for (const side of [0, 1]) {
      hull.getMatrixAt(i * 2 + side, m);
      for (let j = 0; j < pos.count; j++) {
        v.fromBufferAttribute(pos, j).applyMatrix4(m);
        const x = v.x - cx,
          z = v.z - cz;
        assert(Math.abs(cs * x - sn * z) <= hx + 0.001 && Math.abs(sn * x + cs * z) <= hz + 0.001);
        assert(v.y <= rack.minY + rack.cameraRoof + 0.001);
      }
    }
    const p = { x: cx, y: groundHeight(cx, cz), z: cz };
    assert.equal(cm.dogContact({ ...p }, 0.25, 0.65, true), rack);
    for (const sign of [-1, 1]) {
      assert.equal(cm.dogContact({ ...p, x: cx + 1.5 * cs * sign, z: cz - 1.5 * sn * sign }, 0.25, 0.65, true), null);
    }
  }
  // From the path by the benches the green canoe used to cover the whole upper half of the screen.
  const person = { type: 'person', position: { x: 3978.24, y: 0.365, z: 326.305 }, speed: 1.8, heading: 0.29 };
  const eye = { x: 3976.6, y: 2.502, z: 322.816 };
  const first = livery.colliders[0],
    lift = parkedLift(first, person, eye, 0.14);
  assert(eye.y + lift > first.maxY + 0.1, 'canoe in the camera');
}
assert.equal(livery.count, 16);
const lightPass = ['LiveryKayaks', 'PedalBoats'].map((name) => {
  const boat = liveryGroup.getObjectByName(name);
  const shadow = liveryGroup.getObjectByName(name + 'Shadow');
  assert(!boat.castShadow && shadow.castShadow && !shadow.receiveShadow);
  assert(shadow.layers.isEnabled(SHADOW_PROXY_LAYER) && !shadow.layers.isEnabled(0));
  const triangles = (shadow.geometry.index ?? shadow.geometry.attributes.position).count / 3;
  assert(triangles > 0 && triangles <= 512, name + ' caster');
  return { boat, shadow };
});
function checkShadows() {
  for (const { boat, shadow } of lightPass) {
    assert.equal(shadow.count, boat.count);
    assert.deepEqual(shadow.instanceMatrix.array, boat.instanceMatrix.array);
  }
}
const eye = new THREE.Vector3(3980, 3, 317);
// One line per pedal rental. The end at the piling must stay put
// while the other end moves with the side rail, even under full roll.
const lines = liveryGroup.getObjectByName('LiveryMoorings');
const locations = lines.geometry.attributes.position;
const nSlips = 10,
  perSlip = locations.count / nSlips;
assert(Number.isInteger(perSlip) && perSlip > 0);
const point = (i) => new THREE.Vector3().fromBufferAttribute(locations, i);
const starts = Array.from({ length: nSlips }, (_, i) => point(i * perSlip));
const pedals = liveryGroup.getObjectByName('PedalBoats');
const mount = new THREE.Matrix4();
const slips = new Map();
for (let i = 0; i < nSlips; i++) {
  pedals.getMatrixAt(i, mount);
  const p = new THREE.Vector3().setFromMatrixPosition(mount);
  const rental = livery.nearest(p.x, p.z, 0.5, 'pedal');
  assert(rental && rental.i < livery.count);
  slips.set(rental.i, i);
}
assert.equal(slips.size, nSlips);
function checkLines(taken) {
  assert(lines.visible);
  for (let i = 0; i < nSlips; i++) {
    const start = i * perSlip;
    assert(point(start).equals(starts[i]), 'mooring slipped on piling');
    if (i === taken) {
      for (let j = start; j < start + perSlip; j++)
        assert(point(j).distanceTo(starts[i]) < 0.29, 'loose line over open water');
      continue;
    }
    pedals.getMatrixAt(i, mount);
    const grips = [-1, 1].map((s) =>
      new THREE.Vector3(s * PEDAL_GRIP.x, PEDAL_GRIP.y, PEDAL_GRIP.z).applyMatrix4(mount)
    );
    let nearest = Infinity;
    for (let j = start; j < start + perSlip; j++) {
      const p = point(j);
      assert(Number.isFinite(p.lengthSq()));
      nearest = Math.min(nearest, p.distanceTo(grips[0]), p.distanceTo(grips[1]));
    }
    assert(nearest < 0.028 && nearest > 0.014, 'line drifting off or through grip at slip ' + i);
  }
}
livery.update(1 / 30, 0, { x: 0, z: 0 });
assert(!lines.visible);
for (let step = 0; step < 48; step++) {
  livery.update(1 / 30, 1 + step * 0.21, eye);
  checkLines();
}
checkShadows();
for (let i = 0; i < livery.count; i++) {
  const { x, z, heading, kind, hex } = livery.take(i, true);
  checkShadows();
  checkLines(slips.get(i));
  assert(Number.isInteger(hex), 'missing hull paint for ' + i);
  const flow = {};
  const h = heading ?? (riverFlow(x, z, flow) && Math.atan2(flow.x, flow.z));
  assert(Number.isFinite(h), 'no launch heading ' + i);
  const sn = Math.sin(h),
    cs = Math.cos(h);
  for (let d = 0; d <= 12; d += 0.25) {
    const px = x + sn * d,
      pz = z + cs * d;
    assert(riverDepth(px, pz) > 0.45);
    assert(keelClearance(waterColumn, px, pz, h, kind) > 0.03, 'dry launch ' + i);
    assert.equal(livery.collide(px, pz, h, kind), null, 'blocked exit ' + i + ' at ' + d);
  }
  livery.release();
  checkLines();
  checkShadows();
  if (kind === 'paddleboat') {
    // The player must be able to board from a finger dock,
    // even with another boat on the opposite side.
    const reachable = [-1.4, 1.4].some((d) => {
      const px = x + cs * d,
        pz = z - sn * d;
      return Number.isFinite(livery.dockTop(px, pz)) && livery.nearest(px, pz, 3.2)?.i === i;
    });
    assert(reachable, 'no boarding point for ' + i);
  }
}
console.log(livery.count, 'rental launch paths clear for 12 m');
