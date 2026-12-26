// node Assets/Tools/check-seat-departure.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { PersonRig } = await import('../../Web/js/pedestrians.js');
const { departure, leaveSeat } = await import('../../Web/js/seat-departure.js');
globalThis.__menorahWatch?.unref();

const x = 31,
  z = 62;
const obstacle = (x, z, w, d) => ({ minX: x - w, maxX: x + w, minZ: z - d, maxZ: z + d, minY: -1, maxY: 1 });
function setup(chair, side, scale) {
  const personFloor = (x, z) => (x - 31) * 0.046 + (z - 62) * 0.017;
  const box = chair ? obstacle(x, z, 0.26, 0.26) : obstacle(x, z, 0.92, 0.27);
  const seat = chair
    ? { kind: 'chair', box, x, z, yaw: 0, y: 0.47 }
    : { kind: 'bench', box, x, z, yaw: 0, y: null, baseY: 0 };
  const rig = new PersonRig({ seed: 1.4, scale });
  const p = {
    rig,
    seat,
    x,
    z,
    ax: chair ? x + side * 2 : x - 5,
    az: chair ? z - 5 : z + 2,
    ux: chair ? 0 : 1,
    uz: chair ? 1 : 0,
    len: 10,
    t: 5,
    dir: side,
    dodge: chair ? -side * 2 : 2
  };
  const colliders = [box];
  if (chair) colliders.push(obstacle(x, z + 0.62, 0.36, 0.36));
  const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), { colliders, personFloor });
  const plan = (free = () => true) => departure(p, cm, personFloor, free);
  return { p, plan, colliders };
}
const root = new THREE.Object3D();
let frames = 0,
  peak = 0;
for (const chair of [false, true])
  for (const hz of [24, 60, 120])
    for (const side of [-1, 1])
      for (const scale of [0.91, 1.08]) {
        const { p, plan } = setup(chair, side, scale);
        assert.equal(
          plan(() => false),
          null,
          'Someone is already standing there'
        );
        p.departure = plan();
        assert(p.departure);
        const { actor, motion, turn } = p.departure;
        if (chair) assert.equal(Math.sign(turn), side);
        const prev = new THREE.Vector3(x, 0.03, z);
        let ready = false;
        const last = [null, null];
        for (let i = 0; i < hz * 3 && !ready; i++) {
          ready = leaveSeat(p, 1 / hz);
          root.position.copy(actor.position);
          root.rotation.set(0, actor.heading, 0);
          p.rig.perch(root, motion.pose);
          assert(p.rig.pose.every(Number.isFinite));
          if (i) peak = Math.max(peak, prev.distanceTo(actor.position) * hz);
          const feet = p.rig.seatedFeet;
          for (let k = 0; k < 2; k++) {
            const f = feet[k];
            if (last[k] && last[k].contact > 0.99 && f.contact > 0.99) {
              assert(Math.hypot(f.px - last[k].px, f.pz - last[k].pz) < 0.015, 'Loaded foot sliding');
            }
            last[k] = { ...f };
          }
          prev.copy(actor.position);
          assert(Math.hypot(p.ax + p.t * p.ux + p.uz * p.dodge - p.x, p.az + p.t * p.uz - p.ux * p.dodge - p.z) < 1e-6);
          if (chair) assert(p.z <= z + 0.002, 'Stand away from the table');
          frames++;
        }
        assert(ready);
        assert(Math.hypot(p.x - x, p.z - z) > 0.71);
        assert(Math.abs(p.dodge) < 1.3);
      }
assert(peak < 4.2);
for (const chair of [false, true]) {
  const { p, plan, colliders } = setup(chair, 1, 1);
  colliders.push(obstacle(x, z + 1.52, 1.8, 0.15), obstacle(x + 1.5, z, 0.1, 0.6));
  assert.equal(plan(), null, 'A clear first step can still end at a railing');
  colliders.length = 1;
  p.homeless = true;
  assert.equal(plan(), null);
  p.homeless = false;
  for (const kind of ['bleacher', 'picnic table']) {
    p.seat.kind = kind;
    assert.equal(plan(), null);
  }
}
console.log(frames, 'poses, peak travel', peak.toFixed(2), 'm/s');
