// node Assets/Tools/check-camera-orbit.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';

const { PerspectiveCamera, Vector3 } = await import('three/webgpu');
const { CameraSystem } = await import('../../Web/js/cameras.js');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { landmarkFootprint } = await import('../../Web/js/campus-landmarks.js');
const { polygonStripEntry, boxStripEntry } = await import('../../Web/js/building-collision.js');
globalThis.__menorahWatch?.unref();

const box = (cx, cz, hx, hz, yaw) => {
  const cs = Math.cos(yaw),
    sn = Math.sin(yaw);
  const outer = [
    [-hx, -hz],
    [hx, -hz],
    [hx, hz],
    [-hx, hz]
  ].map(([u, v]) => ({ x: cx + u * cs + v * sn, z: cz - u * sn + v * cs }));
  return { obb: { cx, cz, hx, hz, cs, sn }, polygon: { outer, holes: [] } };
};

// Use four explicit edges as an independent reference. Exercise
// narrow beams, parallel edges, grazing corners and paths clipped in Y.
let hits = 0,
  rays = 0;
for (const yaw of [0, 0.15, -0.54, 1.123, Math.PI / 2]) {
  const { obb, polygon } = box(3.2, -0.7, 0.12, 1, yaw);
  for (const width of [0, 0.1, 0.42]) {
    for (const length of [3, 6]) {
      for (let n = -130; n <= 130; n++) {
        const dx = length * Math.cos(n / 100),
          dz = length * Math.sin(n / 100);
        const end = n % 3 ? 1 : 0.67;
        const expected = polygonStripEntry(polygon, 0, 0, dx, dz, width, 0, end);
        const actual = boxStripEntry(obb, 0, 0, dx, dz, width, 0, end);
        assert.ok(actual === expected || Math.abs(expected - actual) < 1e-8, [yaw, width, n, expected, actual]);
        if (actual !== Infinity) hits++;
        rays++;
      }
    }
  }
}
assert(hits > 1000 && hits < rays / 2);
// A rider brushes the AADL wall, looking toward the street. The
// roof margin should never have made the plain wall half a metre thicker.
{
  const wall = { minX: 0.65, maxX: 2.5, minZ: -9, maxZ: 4, maxY: 8 };
  const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), { colliders: [wall] });
  assert(!cm.solidAt(0.35, 1.4, 0));
  assert(cm.solidAt(0.7, 1.4, 0));
  assert.equal(cm.cameraWallLimit(0, 1.2, 0, -1.27, 1.2, 4.67, 0.42, [wall]), Infinity);
  assert(Math.abs(cm.cameraWallLimit(0, 1.2, 0, 5, 0.8, 0, 0.42, [wall]) - 0.13) < 1e-10);
}
// The Gandy Dancer porch shares a roof across separate piers.
{
  const roof = { type: 'gable', cx: 0, cz: 0, ax: 1, az: 0, bx: 0, bz: 1, ha: 4, hb: 5, top: 6, rh: 4 };
  const piers = [-1, 1].map((side) => {
    const x = side * 2;
    return { ...landmarkFootprint([x, -2, x + side, -2, x + side, 2, x, 2], 10), keepsSurvey: true, roofs: [roof] };
  });
  const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), { colliders: piers });
  for (const side of [-1, 1]) {
    assert(!cm.solidAt(side * 1.76, 1.43, 0), 'open at eye level');
    assert(cm.solidAt(side * 2.13, 1.43, 0), 'clear both piers');
    assert(cm.solidAt(side * 1.76, 6.13, 0), 'keep the projecting roof');
    assert(
      Math.abs(cm.cameraWallLimit(0, 1.2, 0, 3 * side, 0.45, 0, 0.13, piers) - 2 / 3) < 1e-9,
      'sweep under the gable'
    );
  }
}
const beam = box(2.47, 0.622, 0.12, 1, -0.54).obb;
const support = {
  obb: beam,
  minX: 1.85,
  maxX: 3.09,
  minZ: -0.3,
  maxZ: 1.55,
  minY: -0.17,
  maxY: 2.53,
  underCanopy: true
};
const corner = landmarkFootprint([6.04, 1.11, 0.943, 1.293, 0.443, -12.707, 5.54, -12.889], 19);
let frames = 0,
  worst = 0;
for (const hz of [15, 24, 30, 60, 120]) {
  const dt = 1 / hz;
  for (const [aspect, near] of [
    [16 / 9, 0.085],
    [844 / 390, 0.35],
    [2.45, 0.07]
  ]) {
    for (const type of ['cyclist', 'car', 'person']) {
      // A zoom during a drag at the League and the swings in Burns Park.
      const car = type === 'car';
      const entity = {
        type,
        speed: 0,
        position: new Vector3(),
        bodySpec: {},
        boxL: car ? 2.275 : undefined,
        chaseHeight: car ? 2.12 : 2.05,
        dogRider: type === 'cyclist'
      };
      const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), {
        colliders: [car ? support : corner]
      });
      const cs = Object.assign(Object.create(CameraSystem.prototype), {
        controllerManager: cm,
        wallPull: 1,
        camera: new PerspectiveCamera(56, aspect, near),
        currentPos: new Vector3(),
        currentLookAt: new Vector3(),
        _roofRay: new Vector3()
      });
      const prev = new Vector3(),
        ray = new Vector3(),
        eye = new Vector3();
      let shortest = 1;
      for (let i = 0; i <= hz * 4; i++) {
        const t = i * dt,
          a = t * 1.04 - 0.67,
          x = Math.sin(a),
          z = Math.cos(a);
        const length = car ? 7 + 2.9 * Math.sin((t - 0.84) * Math.PI) : 4.35 + 1.67 * Math.sin((t - 0.8) * Math.PI);
        cs.currentPos.set(x * length, car ? 1.61 : 1.35, z * length);
        cs.currentLookAt.set(-x * 4, type === 'cyclist' ? 2.9 : 1.14, -z * 4);
        cs.pullClear(entity, dt);
        shortest = Math.min(shortest, cs.wallPull);
        const e = cs.currentPos;
        assert.ok(!cm.solidAt(e.x, e.y, e.z), [type, hz, near, i, 'crossed wall']);
        ray.subVectors(cs.currentLookAt, e);
        if (i) {
          const turn = ray.angleTo(prev);
          assert.ok(turn < 0.05 + dt * 8, [type, hz, near, i, turn]);
          assert.ok(e.distanceTo(eye) < 0.12 + dt * 34, [type, hz, near, i, e.distanceTo(eye)]);
          if (hz === 30) worst = Math.max(worst, turn);
        }
        prev.copy(ray);
        eye.copy(e);
        frames++;
      }
      assert.ok(shortest < 0.55, [type, hz, near, shortest]);
    }
  }
}
// Swing around to look back while riding toward the side of a house
// at 23 mph. Reach the siding under the eaves and turn along the wall.
for (const hz of [15, 24, 30, 60, 120]) {
  const dt = 1 / hz;
  const house = landmarkFootprint([-14, 0, 14, 0, 14, 6.4, -14, 6.4], 5);
  house.roofs = [{ type: 'gable', cx: 0, cz: 3.2, ax: 1, az: 0, bx: 0, bz: 1, ha: 14, hb: 3.2, top: 3.3, rh: 1.7 }];
  const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), { colliders: [house] });
  assert(!cm.solidAt(0, 1.6, -0.31));
  assert(cm.solidAt(0, 3.18, -0.31));
  assert(cm.solidAt(0, 1.6, 0.02));
  const cs = Object.assign(Object.create(CameraSystem.prototype), {
    controllerManager: cm,
    wallPull: 1,
    camera: new PerspectiveCamera(56, 844 / 390, 0.35),
    currentPos: new Vector3(),
    currentLookAt: new Vector3(),
    _roofRay: new Vector3()
  });
  const position = new Vector3();
  const bike = { type: 'cyclist', position, speed: 10.25, chaseHeight: 2.05 };
  const prev = new Vector3(),
    ray = new Vector3();
  for (let i = 0; i <= 2 * hz; i++) {
    const t = i * dt;
    position.set(9 - 9.77 * t, 0, Math.min(-0.65, -4.3 + 3.1 * t));
    const angle = (t - 0.9) * 1.04;
    cs.currentPos.set(-8 * Math.cos(angle), 2.34, 8 * Math.sin(angle)).add(position);
    cs.currentLookAt.set(4 * Math.cos(angle), 1.51, -4 * Math.sin(angle)).add(position);
    cs.pullClear(bike, dt);
    const eye = cs.currentPos;
    assert(!cm.solidAt(eye.x, eye.y, eye.z), ['under eaves', hz, i]);
    ray.subVectors(cs.currentLookAt, eye);
    if (i) {
      const turn = ray.angleTo(prev);
      assert(turn < 0.04 + dt * 8, ['approach', hz, i, turn]);
      if (hz === 30) worst = Math.max(worst, turn);
    }
    prev.copy(ray);
    frames++;
  }
}
// Parked tight to a green roof post at the Farmers Market. A long
// orbit can see beyond the post early, while the lens is still closing in.
for (const hz of [15, 24, 30, 60, 120]) {
  const dt = 1 / hz;
  const post = { minX: -1.19, maxX: -0.89, minZ: -2.51, maxZ: -2.21, maxY: 3.44, keepsSurvey: true };
  const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), { colliders: [post] });
  const cs = Object.assign(Object.create(CameraSystem.prototype), {
    controllerManager: cm,
    wallPull: 1,
    camera: new PerspectiveCamera(56, 844 / 390, 0.35),
    currentPos: new Vector3(),
    currentLookAt: new Vector3(),
    _roofRay: new Vector3()
  });
  const car = { type: 'car', position: new Vector3(), bodySpec: {}, speed: 0, boxL: 2.275, chaseHeight: 2.12 };
  const prev = new Vector3(),
    ray = new Vector3();
  for (let i = 0; i <= 2 * hz; i++) {
    const a = i * dt * 1.02 - 0.835;
    const x = Math.sin(a),
      z = Math.cos(a);
    cs.currentPos.set(-10 * x, 0.72, -10 * z);
    cs.currentLookAt.set(5 * x, 1.2, 5 * z);
    cs.pullClear(car, dt);
    ray.subVectors(cs.currentLookAt, cs.currentPos);
    const turn = ray.angleTo(prev);
    if (i) assert(turn < 0.05 + dt * 8, ['market', hz, i, turn]);
    if (i && hz === 30) worst = Math.max(worst, turn);
    prev.copy(ray);
    frames++;
  }
}
console.log(
  rays,
  'rotated-box sweeps,',
  hits,
  'hits,',
  frames,
  'orbit frames. Largest step at 30 fps',
  ((worst * 180) / Math.PI).toFixed(1),
  'degrees'
);
