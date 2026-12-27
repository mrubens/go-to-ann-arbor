// node Assets/Tools/check-sidewalk-routes.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';

const THREE = await import('three/webgpu');
const { buildRoadNetwork } = await import('../../Web/js/road-network.js');
const { createPedestrianRoutes } = await import('../../Web/js/pedestrian-routes.js');
const { blockAt } = await import('../../Web/js/city-config.js');
const { buildTheaterMarquees } = await import('../../Web/js/theater-marquees.js');
globalThis.__menorahWatch?.unref();

// The Michigan marquee over Liberty has a solid ceiling but open doors.
const obstacles = [];
assert(buildTheaterMarquees(new THREE.Group(), obstacles));
const marquee = obstacles.find((r) => r.minX > 540 && r.maxX < 555 && r.minY < 3.5);
assert(marquee && marquee.walkUnder && marquee.minY > 3);
const net = buildRoadNetwork([], obstacles);
const edge = net.edges.find((e) => e.street === 'E Liberty St' && Math.abs(e.sx - 532.86) < 0.1);
assert(edge && edge.general);
const x = (marquee.minX + marquee.maxX) / 2,
  z = (marquee.minZ + marquee.maxZ) / 2;
assert(net.walkable(x - 0.4, x + 0.4, z - 0.4, z + 0.4));
const open = createPedestrianRoutes(net, blockAt);
const under = open.along(edge);
assert(under.some((t) => t.az < 24 && t.len > 78));

// Only part of the angled sidewalk is covered by the street graph's
// rectangles. Two lamps and a patio leave a clear but winding passage.
function post(distance, inset, r) {
  const x = edge.sx + edge.dx * distance + edge.rx * (edge.half + inset);
  const z = edge.sz + edge.dz * distance + edge.rz * (edge.half + inset);
  net.addWalkObstacle({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r });
}
post(9, 1.15, 0.32);
post(36, 2.7, 0.4);
post(54, 1.37, 0.32);
post(edge.len, 1.4, 0.24);
const routes = createPedestrianRoutes(net, blockAt);
const points = routes.along(edge).filter((t) => t.az > 34);
assert(points.length > 2);
const reverse = edge.to.out.find((e) => e.to === edge.from);
assert.equal(routes.along(reverse), routes.along(edge));
const island = blockAt(points[0].ax, points[0].az);
for (const [i, t] of points.entries()) {
  const along = (t.ax - edge.sx) * edge.dx + (t.az - edge.sz) * edge.dz;
  if (i === 0) assert(Math.abs(along) < 0.001);
  if (i === points.length - 1) assert(Math.abs(along + t.len * (edge.dx * t.ux + edge.dz * t.uz) - edge.len) < 0.001);
  if (i) {
    assert.equal(points[i - 1], t.before);
    assert.equal(points[i - 1].after, t);
    assert.equal(routes.next(t, -1, 0, 0)[0].track, points[i - 1]);
    assert.equal(routes.next(t.before, 1, 0, 0)[0].track, t);
  }
  for (let s = 0; s <= t.len; s += 0.1) {
    const x = t.ax + t.ux * s,
      z = t.az + t.uz * s;
    assert.equal(blockAt(x, z), island);
    const offset = (x - edge.sx) * edge.rx + (z - edge.sz) * edge.rz - edge.half;
    assert(offset >= 0.849 && offset <= 2.851);
    assert(net.walkable(x - 0.4, x + 0.4, z - 0.4, z + 0.4));
  }
}
// A truly blocked side, including any fallback bands, stays blocked.
post(63, 1.91, 1.7);
const closed = createPedestrianRoutes(net, blockAt).along(edge);
assert(closed.length && closed.every((t) => t.az < 24));

// Friends on N Fifth by Beakes were walking along the row of trees
// instead of on the pavement. Both sides should still reach the corners.
const fifth = net.edges.find((e) => e.street === 'N Fifth Ave' && Math.abs(e.sx - 215) < 1 && Math.abs(e.sz + 690) < 1);
assert(fifth);
const tracks = open.along(fifth);
assert.equal(tracks.length, 4);
const offsets = tracks.map((t) => {
  for (const dir of [-1, 1]) assert(open.next(t, dir, 0, 0, () => 0)?.length);
  const x = t.ax + t.ux * t.len / 2, z = t.az + t.uz * t.len / 2;
  const offset = (x - fifth.sx) * fifth.rx + (z - fifth.sz) * fifth.rz;
  const inset = Math.abs(offset) - fifth.half;
  assert(inset >= 2.9 && inset <= 4.6);
  return offset;
}).sort((a, b) => a - b);
assert(offsets[1] < 0 && offsets[2] > 0);
assert(offsets[1] - offsets[0] > .8 && offsets[3] - offsets[2] > .8);
console.log('Open theater canopy, bent sidewalk, clearances, impassable lot and tree lawn passed');
