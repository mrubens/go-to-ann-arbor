// node Assets/Tools/check-hair-motion.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const T = await import('three/webgpu');
const { PersonRig, PersonCrowd } = await import('../../Web/js/pedestrians.js');
const { hairMotion } = await import('../../Web/js/hair-motion.js');
const { DEFAULT_LOOK, rigLook, resolveLook } = await import('../../Web/js/avatar-looks.js');
const { makeAccessories, wear, place } = await import('../../Web/js/avatar-accessories.js');
globalThis.__menorahWatch?.unref();

const floor = () => 0;
const rest = [0, 0, 0, 0];
const look = { ...DEFAULT_LOOK, hairStyle: 'ponytail' };
const player = new PersonRig(rigLook(look));
const set = makeAccessories(new T.Group(), 'test', 1);
wear(set, resolveLook(look));
const mesh = new PersonCrowd(1, { player: true, farDistance: Infinity });
const tie = new T.Vector3(0, .124, -.116);
const tip = new T.Vector3(0, -.066, -.147);
let lateral = 0, trail = 0, bounce = 0, deflection = 0;
for (let frame = 0; frame < 255; ++frame) {
  const t = frame / 60;
  const air = Math.max(0, 4 * (t - .5) * (1.3 - t));
  const x = Math.max(0, Math.min(1, t - 1)) * 4;
  player.update(1 / 60, x, 5 * Math.min(t, 1), t > 1 ? Math.PI / 2 : 0, floor, null, air);
  const before = player.pose.slice();
  mesh.begin();
  mesh.add(player);
  mesh.end();
  assert.deepEqual(player.pose, before, 'motion is visual, independent of hands and contact points');
  const b = player.hairMotion.bend;
  const drawn = mesh.lods[0].pose.value.array;
  assert.deepEqual(drawn.slice(before.length, before.length + 4), new Float32Array(b.toArray()));
  const once = b.clone();
  assert.deepEqual(hairMotion(player), once, 'second pass cannot advance the spring again');
  assert.ok(b.toArray().every(v => Number.isFinite(v) && Math.abs(v) < .09));
  lateral = Math.max(lateral, Math.abs(b.x - b.w));
  trail = Math.max(trail, -b.z);
  bounce = Math.max(bounce, Math.abs(b.y));
  place(set, player, true);
  const tail = set.hair, rotated = tail.matrix;
  const base = new T.Matrix4().compose(tail.position, tail.quaternion, tail.scale);
  const offset = p => p.clone().applyMatrix4(rotated).distanceTo(p.clone().applyMatrix4(base));
  assert.ok(offset(tie) < 1e-6, 'the elastic must stay against the head');
  deflection = Math.max(deflection, offset(tip));
}
assert.ok(lateral > .01 && trail > .025 && bounce > .01 && deflection > .029);
assert.ok(player.hairMotion.bend.length() < .009, 'settles after the stop');
player.update(1 / 60, 435, 938, 2, floor);
assert.deepEqual(hairMotion(player).toArray(), rest, 'no impulse from teleporting');

// A rider changes pose while the walk cycle is paused.
const { motoRiderPose } = await import('../../Web/js/motorcycles.js');
const rider = motoRiderPose('scooter');
const anchor = new T.Group(), fixed = player.time;
for (let i = 0; i < 45; ++i) {
  anchor.position.z = .08 * i;
  anchor.updateMatrixWorld();
  player.perch(anchor, rider);
  player.hairClock = i / 30;
  mesh.begin();
  mesh.add(player);
}
assert.equal(player.time, fixed);
assert.ok(player.hairMotion.bend.z < -.009, 'trails the moving seat');
mesh.begin({ open: 0 });
mesh.add(player);
assert.deepEqual(Array.from(mesh.lods[0].pose.value.array.slice(player.pose.length)), rest, 'no wind in a car');
assert.ok(!Number.isFinite(player.hairMotion.time));

// A nearer walker can take a different instance slot each frame.
const people = new PersonCrowd(4);
const long = new PersonRig({ seed: 9, hair: .97 });
const short = new PersonRig({ seed: 7, hair: .1 });
for (let i = 0; i < 55; ++i) {
  people.begin();
  for (const rig of i % 2 ? [short, long] : [long, short]) {
    rig.update(1 / 60, i / 30, 0, 1.45, floor);
    people.add(rig);
  }
  people.end();
  const n = long.pose.length, data = people.lods[0].pose.value.array;
  assert.deepEqual(Array.from(data.slice(n + (1 - i % 2) * (n + 4), n + (1 - i % 2) * (n + 4) + 4)), rest);
  assert.deepEqual(data.slice(n + (i % 2) * (n + 4), n + (i % 2) * (n + 4) + 4), new Float32Array(long.hairMotion.bend.toArray()));
}
assert.equal(short.hairMotion, undefined);
const swept = new PersonRig({ seed: 3, hair: .48 });
for (let i = 0; i < 18; i++) {
  people.begin();
  swept.update(1 / 60, i / 30, 0, 1.45, floor);
  people.add(swept);
  people.end();
}
assert.ok(swept.hairMotion.bend.length() > .003, 'loose forelock follows the walker');
const near = people.lods[0].mesh.geometry;
for (const attr of Object.values(near.attributes)) assert.ok(attr.array.every(Number.isFinite));
assert.ok(near.index.array.every(i => i < near.attributes.position.count));
long.applyLook({ seed: 345, hair: .83 });
assert.deepEqual(hairMotion(long).toArray(), rest, 'new walker in a pooled rig');

// The same measured path in real time, independent of the gait solver.
function motion(hz, scale) {
  const trail = [];
  const walker = {
    s: scale,
    headTransform(p, q) {
      const t = this.time;
      q.setFromAxisAngle(new T.Vector3(0, 1, 0), .5 * Math.sin(3 * t));
      p.set(.4 * Math.sin(4 * t), 1.52 + .022 * Math.sin(10 * t), 2 * t).multiplyScalar(this.s);
    }
  };
  for (let i = 0; i <= 3 * hz; ++i) {
    walker.time = i / hz;
    const b = hairMotion(walker);
    if (i >= hz && i % (hz / 12) === 0) trail.push(b.toArray());
  }
  walker.time += 1;
  assert.deepEqual(hairMotion(walker).toArray(), rest, 'offscreen gap');
  return trail.flat();
}
const ref = motion(120, 1);
for (const hz of [24, 60, 120]) {
  const values = motion(hz, .82);
  assert.equal(values.length, ref.length);
  const error = Math.max(...values.map((n, i) => Math.abs(n - ref[i])));
  assert.ok(error < .009, hz + ' Hz, maximum error ' + error);
}
console.log('hair motion: ok');
