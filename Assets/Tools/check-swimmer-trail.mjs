// node Assets/Tools/check-swimmer-trail.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { Vector3, Quaternion } = await import('three/webgpu');
const { PersonCrowd, PersonRig, PERSON_BONES: B } = await import('../../Web/js/pedestrians.js');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { swimmerTrail } = await import('../../Web/js/swimmer-trail.js');
const { WATER_RIPPLES, waterDisturb } = await import('../../Web/js/tsl-materials.js');
const { loadTerrain, waterLevel, groundHeight } = await import('../../Web/js/terrain.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();
const x = 236,
  z = -1240,
  y = waterLevel(x, z);
const crowd = new PersonCrowd(1, { player: true, farDistance: Infinity });
const v = new Vector3(),
  q = new Quaternion();
for (const hz of [15, 24, 30, 60, 120]) {
  const dt = 1 / hz,
    drops = [];
  const cm = Object.create(ThirdPersonControllerManager.prototype);
  const pool = {
    driftX: 1,
    driftZ: 4,
    ripples: Array.from({ length: WATER_RIPPLES }, () => ({ x: 0, z: 0, age: 99, strength: 0 }))
  };
  const p = { position: new Vector3(x, y - 1, z), rig: new PersonRig({ scale: 1, seed: 8 }), speed: 2, swimming: true };
  cm.entities = { person: p, kayak: pool };
  cm.activeMode = 'person';
  const swim = swimmerTrail(
    () => {
      const d = {};
      drops.push(d);
      return d;
    },
    () => 0.5
  );
  const events = [];
  for (let i = 0; i < hz * 6; i++) {
    p.rig.swim(dt, x, y, z, 0, 1);
    assert(p.rig.boneTransform(B.FOREARM_L, v, q).y < y + 0.04, 'elbow clear of face');
    if (p.rig.swimPhase < 0.07) {
      const neck = p.rig.headTransform(v, q).z;
      assert(p.rig.handAt(0, v).z - neck > 0.44, 'extend past the head');
      crowd.begin();
      crowd.add(p.rig);
      crowd.end();
      for (const b of [B.GRIP_L, B.GRIP_R]) {
        q.fromArray(crowd.lods[0].pose.value.array, 8 * b);
        assert(v.set(0, 0, 1).applyQuaternion(q).y > 0.87, 'flat palm on the glide');
      }
    }
    const sound = swim(cm, dt);
    if (sound) events.push(i * dt);
    if (i === 0) assert.equal(drops.length, 0);
  }
  assert(events.length >= 5 && events.length <= 6, 'one splash per breaststroke');
  assert(events.every((t, i) => !i || t - events[i - 1] > 0.82));
  assert(drops.length >= events.length * 8 && drops.length <= events.length * 25);
  assert(
    drops.every((d) => Math.abs(d.x - x) < 1 && Math.abs(d.z - z) < 1.5 && d.y > y && d.floor === y && d.r < 0.012)
  );
  assert(pool.ripples.some((r) => r.age < 1.1 && r.strength > 0.18));
  const swimmingDrops = drops.length;
  // Water treading moves the highlights but the hands stay below water.
  p.speed = 0;
  for (let i = 0; i < hz * 3; i++) {
    p.rig.swim(dt, x, y, z, 0, 0);
    swim(cm, dt);
  }
  assert.equal(drops.length, swimmingDrops);
  assert(pool.ripples.some((r) => r.strength <= 0.15 && r.age < 1));
  p.rig.damp = { x: 1 };
  p.swimming = false;
  p.speed = 1.5;
  p.position.y = y - 0.1;
  const left = p.rig.feet[0];
  left.px = x;
  left.pz = z;
  left.swing = true;
  swim(cm, dt);
  left.swing = false;
  swim(cm, dt);
  assert.equal(drops.length, swimmingDrops + 5);
  assert.equal(pool.driftZ, 4, 'keep independent boat motion');
  p.position.y = groundHeight(x, z);
  for (let i = 0; i < hz * 5; i++) {
    left.swing = !left.swing;
    swim(cm, dt);
  }
  assert.equal(drops.length, swimmingDrops + 5, 'dry shoes on the bridge');
  assert(
    waterDisturb.ripples.every((r) => !r.value.w),
    'a ripple should expire off the river'
  );
  cm.activeMode = 'kayak';
  pool.ripples[0].age = 0.17;
  swim(cm, dt);
  assert.equal(pool.ripples[0].age, 0.17, 'a paddle wave should only age once');
  console.log(hz + ' Hz', events.length, 'strokes,', swimmingDrops, 'droplets');
}
