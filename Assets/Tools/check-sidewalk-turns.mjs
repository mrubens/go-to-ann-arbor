// node Assets/Tools/check-sidewalk-turns.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';

const { turnOnto, passingRoom, fitOffset } = await import('../../Web/js/pedestrian-routes.js');
globalThis.__menorahWatch?.unref();

// The destination is free, but a lamp post blocks the route there.
// Check the same manoeuvre in both directions on an angled sidewalk.
for (const dir of [-1, 1]) {
  const p = { ax: 50, az: 11, ux: .8, uz: .6, len: 22, t: 9, dir };
  const x = p.ax + p.ux * (p.t + dir * .72) + p.uz * .85;
  const z = p.az + p.uz * (p.t + dir * .72) - p.ux * .85;
  const clear = (x0, x1, z0, z1) => x1 < x - .1 || x0 > x + .1 || z1 < z - .1 || z0 > z + .1;
  assert(!passingRoom(p, .85, 2.5, clear), 'Passing through a post');
  assert(passingRoom(p, -.64, 2.5, clear), 'Room on the other side');
  p.t += dir * 2.3;
  assert(passingRoom(p, .85, 2.5, clear), 'Clear of the post');
}

// A knock along the wall can carry on, one through it cannot.
for (const s of [-1, 1]) {
  const p = { x: 2, z: 3, bx: -.43, bz: .86 * s };
  const wall = (x0, x1, z0, z1) => s > 0 ? z1 < 3.66 : z0 > 2.34;
  fitOffset(p, wall);
  assert.equal(p.bx, -.43);
  assert(p.bz * s > .37 && p.bz * s < .41);
}

function center(p) {
  const side = p.shift + (p.keep || 0);
  return [p.ax + p.ux * p.t + p.uz * side + (p.bx || 0), p.az + p.uz * p.t - p.ux * side + (p.bz || 0)];
}
function step(p, track, dir) {
  const [x, z] = center(p);
  turnOnto(p, { track, dir }, 1.6);
  assert(p.t >= 0 && p.t <= track.len);
  if (track.node) assert((dir > 0 ? p.t : track.len - p.t) <= 1.60000001);
  const [a, b] = center(p);
  assert(Math.hypot(a - x, b - z) < 1e-8, 'changing track cannot move a pedestrian');
}
// A right turn at the Kerrytown curb while making room to pass another
// walker. The passing offset used to disappear in a single frame.
const turn = {
  ax: 199.70334699255608,
  az: -568.246794453527,
  ux: 0.9745333032695509,
  uz: -0.22424281664868856,
  dir: 1,
  t: 2.141291144717563,
  shift: -0.625
};
step(
  turn,
  {
    ax: 201.79010652507952,
    az: -568.7269636110833,
    ux: 0.03854699776823743,
    uz: -0.999256788299712,
    len: 13.5,
    node: {}
  },
  1
);
assert(turn.t === 0 && Math.hypot(turn.bx, turn.bz) > 0.6);

// Ordinary corners, a very short link and both directions through a
// crossing. Include both offset terms that survive on the shared path.
let count = 0;
for (let angle = -180; angle <= 180; angle++) {
  const rad = (angle * Math.PI) / 180,
    ux = Math.sin(rad),
    uz = Math.cos(rad);
  for (const dir of [-1, 1])
    for (const shift of [-1.1, -0.4, 0, 0.625])
      for (const keep of [0, 0.72, -1.3]) {
        for (const len of [0.19, 13.5]) {
          const p = { ax: 0, az: -4, ux: 0, uz: 1, t: 4, dir: 1, bx: 0.25, bz: -0.1, shift, keep };
          const track = {
            len,
            ux,
            uz,
            ax: dir < 0 ? -len * ux : 0,
            az: dir < 0 ? -len * uz : 0,
            node: len > 1 ? {} : null
          };
          step(p, track, dir);
          assert.equal(p.dir, dir);
          count++;
        }
      }
}
console.log('Kerrytown corner and ' + count + ' passing, trail and shoulder offsets stayed continuous');
