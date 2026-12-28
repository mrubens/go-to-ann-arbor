// node Assets/Tools/check-dog-camera.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { Vector3, PerspectiveCamera } = await import('three/webgpu');
const { CameraSystem } = await import('../../Web/js/cameras.js');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { landmarkFootprint } = await import('../../Web/js/campus-landmarks.js');
globalThis.__menorahWatch?.unref();

const v = (...args) => new Vector3(...args);
const p = v(),
  eye = v(),
  look = v(),
  human = v(),
  dog = { type: 'dog', position: p, passenger: {} };
const rect = (x, z, r, h = 6, info = {}) => ({
  minX: x - r,
  maxX: x + r,
  minZ: z - r,
  maxZ: z + r,
  minY: -1,
  maxY: h,
  ...info
});
const wall = landmarkFootprint([-5, -0.8, 0, -0.8, 0, 1.8, -5, 1.8], 12);
let frames = 0;
function scene(...colliders) {
  p.set(0, 0, 0);
  human.set(12, 0, 15);
  const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), {
    dog,
    entities: { person: { position: human } },
    colliders
  });
  const cs = Object.assign(Object.create(CameraSystem.prototype), {
    controllerManager: cm,
    camera: new PerspectiveCamera(60, 2.3, 0.055),
    currentPos: eye,
    currentLookAt: look
  });
  return { cm, cs };
}
function step(cs, dt, x = 0, z = 5, height = 1.28) {
  eye.set(p.x + x, p.y + height, p.z + z);
  look.set(p.x - x * 0.3, p.y + 0.53 + (cs.lookUp || 0), p.z - z * 0.3);
  cs.pullClear(dog, dt);
  cs.streetClearance(dog, dt, cs.dogLens?.nearby);
  cs.playgroundClearance(p, dt);
  assert.ok(Number.isFinite(eye.length()) && cs.wallPull >= 0 && cs.wallPull <= 1);
  assert.ok(!cs.controllerManager.solidAt(eye.x, eye.y, eye.z), 'camera crossed masonry');
  frames++;
}
for (const hz of [15, 24, 30, 60, 120]) {
  const dt = 1 / hz;
  {
    // The ticket counter on Depot St, with an open walkway on both ends.
    const obb = { cx: 0, cz: 0, hx: 3.085, hz: 0.352, cs: 0.88821, sn: -0.45944 };
    const { cs, cm } = scene(rect(0, 0, 3.2, 1.027, { minY: 0, obb, thin: true }));
    const prev = v();
    for (let n = 0; n <= hz; n++) {
      const t = n * dt - 0.5;
      p.set(-2.91 + 1.6 * t, 0, -1.69 - 3.1 * t);
      step(cs, dt, -0.2, 3.52, 1.2);
      if (n) assert.ok(eye.distanceTo(prev) < 14 * dt, ['counter', hz, n]);
      prev.copy(eye);
    }
    assert.ok(cm.dogSight(v(0, 0, -1), v(0, 0.65, 1), false) < 0.5, 'the desk must still block direct sight');
  }
  {
    const jamb = landmarkFootprint([-10.45, -5.72, -0.019, -0.328, 0.146, -0.648, -10.28, -6.04], 4);
    const { cs } = scene(jamb);
    const ray = v();
    for (let n = 0; n <= 1.8 * hz; n++) {
      const a = 1.04 * n * dt;
      step(cs, dt, 3.4 * Math.cos(a), -3.4 * Math.sin(a));
      const next = v().subVectors(look, eye);
      if (n) assert.ok(next.angleTo(ray) < 0.05 + 6 * dt, ['door jamb', hz, n, next.angleTo(ray)]);
      ray.copy(next);
    }
    assert.ok(cs.wallPull < 0.12, 'stay inside as the view swings toward the platform wall');
  }
  // The angled storefront beside the Briarwood entrance, in metres.
  // Running alongside it and orbiting past it are separate approaches.
  for (const pass of ['run', 'turn']) {
    const shop = landmarkFootprint(
      [10, -8.5, 9.5, -7, 6, -8, 6, -7, 4.5, -7.5, 3, -2.5, 1.5, -1, 0, 0, -3.5, -0.5, -5, -1.5, -6.5, -3, -6.5, -10],
      12
    );
    const { cs } = scene(shop);
    const ray = v();
    let closest = 1;
    const last = v();
    for (let n = 0; n <= hz * 1.5; n++) {
      const t = n * dt;
      if (pass === 'turn') {
        p.set(-0.16, 0, 0.257);
        const a = 0.75 - 1.08 * t;
        step(cs, dt, 6.2 * Math.cos(a), 6.2 * Math.sin(a));
      } else {
        p.set(5.38 - 2.85 * t, 0, -4.25 + 2.85 * t);
        step(cs, dt, 2.27, -4.55);
      }
      const next = v().subVectors(look, eye);
      if (n) {
        assert.ok(next.angleTo(ray) < 0.05 + 6 * dt, [pass, hz, n, next.angleTo(ray)]);
        assert.ok(eye.distanceTo(last) < 0.32 + 12 * dt, [pass, hz, n, eye.distanceTo(last)]);
      }
      ray.copy(next);
      last.copy(eye);
      closest = Math.min(closest, cs.wallPull);
    }
    assert.ok(closest < 0.36, [pass, 'skipped the wall']);
  }
  for (const own of [false, true]) {
    // Bird Hills. Run downhill alongside the buggy just as its rear
    // corner comes between the dog and the chase camera.
    const obb = { cx: 0, cz: 0, hx: 1.08, hz: 2.15, cs: -0.184, sn: 0.983 };
    const { cs, cm } = scene(...(own ? [] : [rect(0, 0, 2.32, 1.85, { minY: 0, obb, special: 'buggy' })]));
    if (own) {
      cm.entities.car = {
        position: v(),
        heading: Math.atan2(obb.sn, obb.cs),
        mesh: { visible: true },
        special: 'buggy',
        boxW: obb.hx,
        boxL: obb.hz
      };
    }
    const prev = v();
    let closest = 1;
    for (let n = 0; n <= 2 * hz; n++) {
      const t = n * dt - 0.5;
      p.set(-2.12 + 2.9 * t, 0.545 - 0.72 * t, -1.08 - 1.49 * t);
      step(cs, dt, -3.25, 3.76, 1.35);
      if (n) assert.ok(eye.distanceTo(prev) < 16 * dt, ['buggy', own, hz, n, eye.distanceTo(prev)]);
      prev.copy(eye);
      closest = Math.min(closest, cs.wallPull);
    }
    assert.ok(closest < 0.6, 'buggy did not affect the chase view');
  }
  for (const side of [-1, 1]) {
    // The top of the rollback cab sits well above the box used for
    // driving. Cross it at walking speed, then back away from the kerb.
    const obb = { cx: 0, cz: 4.5, hx: 1.25, hz: 0.7, cs: 1, sn: 0 };
    const truck = rect(0, 4.5, 1.25, 1.48, { minY: 0, obb, rollback: {}, cameraRoof: 2.84 });
    const { cs } = scene(truck);
    const last = v(),
      dir = v(),
      ray = v();
    for (let n = 0; n <= 4 * hz; n++) {
      p.x = side * (Math.min(2, n * dt) - 1) * 3.6;
      step(cs, dt);
      dir.subVectors(look, eye);
      if (n) {
        assert.ok(eye.distanceTo(last) < 0.42 + 12 * dt, ['truck', hz, n, eye.distanceTo(last)]);
        assert.ok(dir.angleTo(ray) < 0.12 + 4.8 * dt, ['truck', hz, n, dir.angleTo(ray)]);
      }
      if (Math.abs(eye.x) <= obb.hx && Math.abs(eye.z - obb.cz) <= obb.hz)
        assert.ok(eye.y > 2.84, ['inside truck', hz, n, eye.y]);
      ray.copy(dir);
      last.copy(eye);
    }
    assert.ok(cs.carLift < 0.01, 'camera still above the roof');

    // Facing out from beside the cab, retracting the arm should not
    // be mistaken for an orbit back over the roof.
    p.set(1.61 * side, 0, obb.cz);
    for (let n = 0; n <= hz; n++) {
      eye.set(p.x + side * Math.max(1.9, 5 - 10 * n * dt), 0.98, obb.cz);
      cs.streetClearance(dog, dt, [truck]);
      assert.ok(cs.carLift < 0.06, ['raised away from the cab', hz, n, cs.carLift]);
    }
    p.set(0, 0, 0);
    for (const kind of ['lamp', 'tree', 'pillar', 'handler', 'parked']) {
      const r = kind === 'pillar' ? 0.3 : kind === 'tree' ? 0.48 : kind === 'parked' ? 0.84 : 0.16;
      const blockers =
        kind === 'handler'
          ? []
          : kind === 'parked'
            ? [rect(0, 4.5, r, 1.82, { parked: {} })]
            : kind === 'pillar'
              ? [{ ...landmarkFootprint([-r, 2 - r, r, 2 - r, r, 2 + r, -r, 2 + r], 6), thin: true }]
              : [rect(0, 2, r, 6, { knock: { kind } })];
      const { cs, cm } = scene(...blockers);
      const prev = v(),
        ray = v(),
        current = v();
      let closest = 1;
      for (let n = 0; n <= 4 * hz; n++) {
        p.x = side * (Math.min(2, n * dt) - 1) * 3.2;
        if (kind === 'handler') human.set(0, 0, 2);
        step(cs, dt);
        current.subVectors(look, eye);
        if (n) {
          const jump = eye.distanceTo(prev),
            turn = current.angleTo(ray);
          assert.ok(jump < 0.42 + 12 * dt, [kind, hz, n, jump]);
          assert.ok(turn < 0.12 + 4.8 * dt, [kind, hz, n, turn]);
        }
        if (kind === 'handler') assert.ok(eye.y > 1.8 || Math.hypot(eye.x, eye.z - 2) > 0.31);
        else if (kind === 'parked') assert.ok(eye.y > 1.82 || Math.abs(eye.x) > r || Math.abs(eye.z - 4.5) > r);
        else assert.ok(Math.hypot(eye.x, eye.z - 2) > r);
        ray.copy(current);
        prev.copy(eye);
        closest = Math.min(closest, cs.wallPull);
      }
      assert.ok(closest < 0.98, kind + ' never affected the view');
      assert.ok(cs.wallPull > 0.99, 'camera failed to recover its original length');
      p.x = 0;
      if (kind === 'lamp' || kind === 'tree' || kind === 'pillar') {
        assert.ok(cm.dogSight(p, v(0, 1.4, 5), false) < 0.4, 'direct sight still stops immediately');
        for (let n = 0; n < 2 * hz; n++) step(cs, dt);
        assert.ok(eye.z < 2 - r, 'occluded at rest behind ' + kind);
      }
    }
  }
  {
    const { cs, cm } = scene(rect(0, 3, 0.35, 6, { knock: { kind: 'bench', height: 0.8, g: 0 } }));
    for (let n = 0; n < hz; n++) step(cs, dt, 0, 5, 1.68);
    assert.equal(cs.wallPull, 1, 'camera should see over the seat');
    assert.ok(cm.dogSight(p, v(0, 1.68, 5), false) < 0.6, 'gameplay sight keeps its collider');
  }
  {
    // The wire backstop at West Park. The wire itself fades as the
    // camera passes it. Retrieving a ball still needs a clear path.
    const obb = { cx: 0, cz: 1.4, cs: 1, sn: 0, hx: 2.4, hz: 0.08 };
    const panel = rect(0, 1.4, 2.4, 3.6, { thin: true, obb, knock: { kind: 'backstop', height: 3.6, g: 0 } });
    const { cs, cm } = scene(panel);
    for (let n = 0; n < hz * 2; n++) {
      p.x = 3.2 * (n * dt - 1);
      step(cs, dt);
      assert.equal(cs.wallPull, 1, 'wire mesh blocked the follow view');
    }
    p.x = 0;
    assert.ok(cm.dogSight(p, v(0, 1.26, 5), false) < 0.4);
  }
  {
    // A rail can cross the sightline without blocking the lens.
    const rail = rect(0, 1.2, 0.36, 0.95, {
      thin: true,
      underCanopy: true,
      obb: { cx: 0, cz: 1.2, hx: 0.36, hz: 0.07, sn: 0, cs: 1 }
    });
    const { cs, cm } = scene(rail);
    const prev = v();
    let highest = 0;
    cm.playView = (p, eye) => {
      if (Math.abs(p.x) < 1) eye.y = 3.65;
      return -Infinity;
    };
    for (let n = 0; n <= 2 * hz; n++) {
      p.x = (n * dt - 1) * 3;
      step(cs, dt);
      highest = Math.max(highest, eye.y);
      if (n) assert.ok(eye.distanceTo(prev) < 15 * dt, [hz, n, eye.toArray()]);
      prev.copy(eye);
    }
    assert.ok(highest > 3.28 && eye.y < 1.5);
    cm.playView = (p, eye) => (eye.y = 2.7);
    step(cs, dt);
    assert.equal(eye.y, 2.7, 'lens clears the deck itself immediately');
    cm.playView = (p, eye) => {
      eye.y = 0.89;
      return null;
    };
    step(cs, dt);
    assert.equal(eye.y, 0.89, 'keep the tunnel framing');
  }
  {
    // A shop sign above the dog on arrival. A tight wall behind
    // the camera mustn't push the entire dog below the screen.
    for (const close of [true, false]) {
      const { cs } = scene(...(close ? [rect(0, 1.3, 0.2)] : []));
      cs.lookUp = 1.24;
      for (let n = 0; n < hz; n++) step(cs, dt);
      cs.camera.position.copy(eye);
      cs.camera.lookAt(look);
      cs.camera.updateMatrixWorld();
      assert.ok(Math.abs(v(0, 0.45, 0).project(cs.camera).y) < 0.8);
      assert.ok(close ? look.y < 0.6 : look.y > 1.7);
    }
  }
  {
    const { cs } = scene(wall);
    p.set(0.34, 0, 0.25);
    for (let n = 0; n < 4 * hz; n++) {
      const a = (2 * Math.PI * n) / (4 * hz);
      step(cs, dt, 8 * Math.sin(a), 8 * Math.cos(a));
    }
    p.set(0.137, 0, 0.45);
    step(cs, dt, -9, 0);
    assert.ok(eye.x > 0 && eye.x < 0.14, 'the near side of the wall is still respected at full zoom');
  }
}
console.log(frames + ' dog camera frames at five frame rates passed');
