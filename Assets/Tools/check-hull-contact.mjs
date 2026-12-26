// Independent projections onto flat banks, plus joints, posts and passing boats.
import assert from 'node:assert/strict';
import {
  clearFixed,
  clearHull,
  deflectHull,
  dockOutline,
  hullAt,
  keelClearance,
  pierOutline,
  HULL_REACH
} from '../../Web/js/hull-contact.js';

const types = {
  kayak: [1.85, 0.365],
  canoe: [2.4, 0.42],
  rowboat: [1.9, 0.7],
  paddleboat: [1.35, 0.8],
  motorboat: [3, 1.18],
  tube: [0.69, 0.69]
};
const close = (a, b, tol = 1e-6) => assert(Math.abs(a - b) < tol, `${a} vs ${b}`);
const origin = () => ({ x: 0, z: 0 });
const hit = {};
const arm = {};
let tests = 0;
for (const [kind, [length, beam]] of Object.entries(types)) {
  // A one-to-one cut bank. All centres are deep enough to float,
  // but the bow or gunwale can run ashore at a different heading.
  const bank = (x) => x;
  assert(keelClearance(bank, length, 0, -Math.PI / 2, kind) < 0);
  assert(keelClearance(bank, length + 0.2, 0, -Math.PI / 2, kind) > 0);
  assert(keelClearance(bank, beam, 0, 0, kind) < 0);
  assert(keelClearance(bank, beam + 0.2, 0, 0, kind) > 0);
  const shape = hullAt(0, 0, 0, kind, arm);
  const points = shape.points;
  let bow = -Infinity,
    stern = -Infinity,
    radius = 0;
  for (let i = 0; i < points.length; i += 2) {
    bow = Math.max(bow, points[i + 1]);
    stern = Math.max(stern, -points[i + 1]);
    radius = Math.max(radius, Math.abs(points[i]));
    assert(Math.hypot(points[i], points[i + 1]) <= HULL_REACH + 0.00001);
    const j = (i + 2) % points.length,
      k = (i + 4) % points.length;
    assert(
      (points[j] - points[i]) * (points[k + 1] - points[j + 1]) >=
        (points[j + 1] - points[i + 1]) * (points[k] - points[j])
    );
  }
  close(bow, length, 0.026);
  close(stern, kind === 'motorboat' ? 3.69 : length, 0.026);
  close(radius, beam, 0.026);
  // The pier spans both cells. Each yaw should clear its face in
  // one push without drifting along it. A second pass has no effect.
  for (let deg = 0; deg < 360; deg++) {
    const yaw = (deg * Math.PI) / 180;
    const nx = Math.cos(yaw),
      nz = Math.sin(yaw);
    const support = Math.max(...points.filter((_, i) => i % 2 === 0).map((x, k) => -x * nx - points[2 * k + 1] * nz));
    const pier = pierOutline({ x: 320, z: -384, ux: nx, uz: nz, along: 0.185, across: 5 });
    const d = support + 0.185 - 0.048;
    const a = hullAt(320 + nx * d, -384 + nz * d, 0, kind, hit);
    const push = origin();
    close(clearHull(a, pier, push), 0.048);
    close(push.x, 0.048 * nx);
    close(push.z, 0.048 * nz);
    close(push.armX * nx + push.armZ * nz, -support);
    assert.equal(clearHull(a, pier, push), 0);
    tests++;
  }
  const post = pierOutline({ x: 0, z: 0, r: 0.31 });
  const push = origin();
  const near = hullAt(0, -bow - 0.25, 0, kind, hit);
  close(clearHull(near, post, push), 0.06);
  close(push.armZ, bow);
  close(push.armX, 0);
  assert.equal(clearHull(near, post, push), 0);
  // A straight line of short, thin segments. An invisible end cap
  // between two runs must not grab a bow or fling it sideways.
  const segments = [-9, -6, -3, 0, 3, 6].map((ax) => ({
    outline: dockOutline({ ax, az: 0, tx: 1, tz: 0, len: 3, hw: 0.2 })
  }));
  for (let i = -70; i <= 70; i++) {
    const x = i / 100;
    const before = { x, z: -bow - 0.26 };
    const a = hullAt(x, -bow + 0.34, 0, kind, hit);
    const move = origin();
    clearFixed(a, segments, move, before);
    close(move.x, 0);
    close(move.z, -0.54);
    close(move.armZ, bow);
    const k = { position: { x, z: a.z }, heading: 0, boat: kind, speed: 18, driftX: 0, driftZ: 0, turnVel: 0 };
    close(
      deflectHull(k, move, 1 / 30, () => true),
      18
    );
    close(k.speed, 0);
    close(k.position.z, -bow - 0.2);
    close(k.driftX, 0);
    close(k.driftZ, 0);
    tests++;
  }
  // Every pairing separates, including a tube abreast of a transom.
  for (const [other, [, width]] of Object.entries(types)) {
    const abeam = (boat) => (boat === 'motorboat' ? -3 : 0);
    const b = hullAt(beam + width - 0.06, abeam(kind) - abeam(other), 0, other);
    const move = origin();
    const o = clearHull(shape, b, move);
    assert(o > 0 && o < 0.13, kind + ' and ' + other + ': ' + o);
    assert.equal(clearHull(shape, b, move), 0);
    tests++;
  }
}
// Glancing contact preserves the component along the dock. Reverse
// and current carrying us clear of the face are left alone.
for (const speed of [-1, 4]) {
  const heading = 0.42;
  const k = { position: origin(), heading, boat: 'kayak', speed, driftX: 0.1, driftZ: 0.2, turnVel: 0 };
  const vx = speed * Math.sin(heading) + k.driftX,
    vz = speed * Math.cos(heading) + k.driftZ;
  const hit = { x: 0, z: -0.12, armX: 0.73, armZ: 1.68 };
  close(
    deflectHull(k, hit, 1 / 30, () => true),
    Math.max(0, vz)
  );
  close(k.speed * Math.sin(heading) + k.driftX, vx);
  close(k.speed * Math.cos(heading) + k.driftZ, Math.min(0, vz));
  assert.equal(k.turnVel > 0, speed > 0);
  const y = k.position.z;
  deflectHull(k, hit, 1 / 30, () => false);
  close(k.position.z, y);
}
console.log(tests, 'hull contacts across', Object.keys(types).length, 'boats');
