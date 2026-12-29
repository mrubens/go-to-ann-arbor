// node Assets/Tools/check-drafted-yards.mjs [full|light|slow|phone]
// Exercise both export formats even when the current neighborhood has no outlined yard pieces.
import assert from 'node:assert/strict';
import { checkTier } from './offline-scene.mjs';
const tier = checkTier();
location.search = '?tier=' + tier;
const { Group } = await import('three/webgpu');
const { buildDraftedYard, yardLeaves } = await import('../../Web/js/drafted-yards.js');
const { groundHeight, loadTerrain } = await import('../../Web/js/terrain.js');
const { LIFT } = await import('../../Web/js/ground-lifts.js');

const x = -694, z = 1540, houseRot = -Math.PI / 2;
const piece = { kind: 'bed', x, z, w: 4, d: 5, h: 1.2, houseRot, rot: houseRot, color: '#456432' };
const l = [[-2.5, -2], [2.5, -2], [2.5, -1], [-1.5, -1], [-1.5, 2], [-2.5, 2]].map(([u, v]) => [x + u, z + v]);
function yard(...items) {
  const group = new Group();
  buildDraftedYard(group, items);
  return group;
}
const plans = group => group.getObjectByName('DraftedYardPlans');
const close = (a, b, e = 1e-3) => assert(Math.abs(a - b) < e, a + ' vs ' + b);

// Area projected on the ground. A reversed or occluded triangle would leave a hole when viewed from above.
function check(group, inBounds, lift, expected) {
  const { position: p, color, normal } = plans(group).geometry.attributes;
  assert.equal(p.count, color.count);
  let area = 0;
  for (let i = 0; i < p.count; i += 3) {
    const a = p.getX(i), b = p.getZ(i);
    const det = (p.getZ(i+1) - b) * (p.getX(i+2) - a) - (p.getX(i+1) - a) * (p.getZ(i+2) - b);
    assert(det >= -1e-5);
    area += det / 2;
    for (let j = i; j < i + 3; j++) {
      const u = p.getX(j), v = p.getZ(j);
      if (det > .0001) assert(normal.getY(j) > 0);
      assert(inBounds(u - x, v - z));
      close(p.getY(j) - groundHeight(u, v), lift, .015);
    }
  }
  close(area, expected, .003);
}

const withinL = (u, v) => Math.abs(u) <= 2.501 && Math.abs(v) <= 2.001 && (u <= -1.499 || v <= -.999);
for (const plan of [l, [...l].reverse(), [...l, l[0]]]) {
  for (const kind of ['shrub', 'bed', 'hedge']) {
    const { bushes, hedges } = yardLeaves([{ ...piece, plan, kind }]);
    const plants = kind === 'hedge' ? hedges : bushes;
    assert(plants.some(p => p.x > x) && plants.some(p => p.z > z), 'both arms of ' + kind);
    for (const p of plants) assert(withinL(p.x - x, p.z - z));
  }
  const bed = yard({ ...piece, plan });
  assert(!bed.getObjectByName('DraftedYardBoxes'), 'no rectangular mulch under the plan');
  check(bed, withinL, LIFT.lawn + .06, 8);
}

// An existing rectangular yard uses the mapped paving. A zero turn can still differ from the house.
const path = { ...piece, kind: 'walk', w: 6, d: 1 };
assert(!plans(yard(path)));
check(yard({ ...path, rot: 0 }), (u, v) => Math.abs(u) <= 3 && Math.abs(v) <= .5, LIFT.paving + .01, 6);
const turn = Math.PI / 4, a = Math.cos(turn), b = Math.sin(turn);
const onWalk = (u, v) => Math.abs(a * u - b * v) <= 3.001 && Math.abs(b * u + a * v) <= .501;
check(yard({ ...path, rot: turn }), onWalk, LIFT.paving + .01, 6);
for (const kind of ['hedge', 'shrub', 'bed']) {
  const { bushes, hedges } = yardLeaves([{ ...path, rot: turn, kind }]);
  for (const p of [...bushes, ...hedges]) {
    assert(onWalk(p.x - x, p.z - z));
    close(p.yaw, Math.PI / 2 + turn);
  }
}
for (const plan of [null, [], [[1, 2], [3, 4]], [null, [1, 1], [2, 3]], [[1, 2], [2, 3], [3, 4]]]) {
  const group = yard({ ...piece, plan });
  assert(!plans(group) && group.getObjectByName('DraftedYardBoxes'), 'bad outline falls back to the bed rectangle');
}

await loadTerrain();
for (const [kind, height] of [['lawn', LIFT.lawn + .002], ['bed', LIFT.lawn + .06], ['drive', LIFT.paving + .005], ['walk', LIFT.paving + .01]]) {
  check(yard({ ...piece, kind, plan: l }), withinL, height, 8);
}
check(yard({ ...path, rot: turn }), onWalk, LIFT.paving + .01, 6);
assert.equal(yard({ ...piece, plan: l }, { ...path, rot: turn }).children.length, 1, 'ground patches share a draw');
console.log(tier + ' drafted yards passed for rotated rectangles, concave outlines, foliage and terrain');
