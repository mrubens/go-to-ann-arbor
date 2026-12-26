// node Assets/Tools/check-trail-stairs.mjs
import './offline-scene.mjs';
import assert from 'node:assert/strict';
const THREE = await import('three/webgpu');
const { PersonRig } = await import('../../Web/js/pedestrians.js');
const { stairSpeed } = await import('../../Web/js/step-contact.js');
const { gap } = await import('./sole-gap.mjs');
const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
const { blockLift } = await import('../../Web/js/wheel-support.js');
const { TRAILS } = await import('../../Web/js/hiking-trails.js');
const { planStairs, buildTrailStairs } = await import('../../Web/js/trail-stairs.js');
const { setup, v } = await import('./dog-fixture.mjs');
const { normalizeDog } = await import('../../Web/js/dog-looks.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();

const plans = planStairs(TRAILS, groundHeight);
const group = new THREE.Group(),
  stairs = buildTrailStairs(group, TRAILS, groundHeight);
assert.equal(plans.flights.length, 4);
assert.equal(plans.flights.filter((f) => f.barton).length, 1);
assert.equal(stairs.length, plans.length);
assert(stairs.length > 420 && stairs.vertices < 48000);
group.traverse((o) => {
  if (!o.geometry) return;
  for (const a of Object.values(o.geometry.attributes)) assert(a.array.every(Number.isFinite), o.name);
});
assert.equal(stairs.at(0, 0), null);
assert.equal(stairs.wheel(0, 0, 0, 1, 0.33), -Infinity);
const ground = (x, z) => groundHeight(x, z) + blockLift(x, z);
const floor = (x, z) => Math.max(stairs.at(x, z)?.height ?? -Infinity, ground(x, z));
const feet = (_, x, z) => floor(x, z);
let samples = 0,
  maxRise = 0,
  tyreError = 0,
  planted = 0,
  low = 0,
  high = 0,
  clear = 0;
for (const { steps } of plans.flights) {
  for (const [i, t] of steps.entries()) {
    const { a, b } = t;
    const previous = steps[i - 1];
    if (previous) maxRise = Math.max(maxRise, Math.abs(t.height - previous.height));
    // Include both sides, the narrow inside of the tightest bend and
    // every shared boundary. A boundary belongs to the higher tread.
    for (let j = 0; j <= 8; j++)
      for (let k = 0; k <= 40; k++) {
        const f = j / 8,
          g = k / 40;
        const blend = (n) =>
          (a.left[n] * (1 - f) + b.left[n] * f) * (1 - g) + (a.right[n] * (1 - f) + b.right[n] * f) * g;
        const x = blend('x'),
          z = blend('z');
        assert(t.height > ground(x, z) + 0.004);
        const top = stairs.at(x, z).height;
        assert(j === 0 || j === 8 ? top >= t.height : top === t.height);
        samples++;
      }
    // A tyre can contact the next riser well ahead of the axle.
    // Compare the clipped support to a dense sweep of the lower arc.
    for (const yaw of [0, 0.67, 1.45]) {
      const angle = Math.atan2(t.ux, t.uz) + yaw,
        ux = Math.sin(angle),
        uz = Math.cos(angle);
      const x = a.x + (b.x - a.x) * 0.29,
        z = a.z + (b.z - a.z) * 0.29,
        r = i % 2 ? 0.34 : 0.225;
      let sampled = -Infinity;
      for (let j = -500; j <= 500; j++) {
        const a = (j * Math.PI) / 1000,
          d = Math.sin(a) * r;
        const level = stairs.at(x + ux * d, z + uz * d)?.height ?? -Infinity;
        sampled = Math.max(sampled, level - r + r * Math.cos(a));
      }
      const fit = stairs.wheel(x, z, ux, uz, r);
      tyreError = Math.max(tyreError, Math.abs(sampled - fit));
    }
  }
  for (const rate of [1.87, 6])
    for (const reverse of [false, true]) {
      const line = [steps[0].a, ...steps.map((t) => t.b)];
      if (reverse) line.reverse();
      const rig = new PersonRig({ seed: 4.2, scale: 1 });
      const p = { position: new THREE.Vector3(), heading: 0, speed: 0, rig };
      const env = { stairAt: stairs.at };
      const dt = 1 / 30;
      let s = -1.2,
        start = true;
      for (let k = 0; k + 1 < line.length; k++) {
        const a = line[k],
          b = line[k + 1];
        const d = Math.hypot(b.x - a.x, b.z - a.z);
        const ux = (b.x - a.x) / d,
          uz = (b.z - a.z) / d;
        p.heading = Math.atan2(ux, uz);
        const place = () => {
          const x = a.x + s * ux,
            z = a.z + s * uz;
          p.position.set(x, groundHeight(x, z), z);
        };
        if (start) {
          place();
          rig.soleFloor = floor;
          rig.reset(p.position.x, p.position.z, p.heading, feet, env);
          start = false;
        }
        while (s < d + (k === line.length - 2 ? 1.2 : 0)) {
          const wanted = stairSpeed(p, rate, stairs.at);
          assert(wanted > 0.3);
          p.speed += Math.max(-12 * dt, Math.min((5.5 * dt * wanted) / rate, wanted - p.speed));
          s += p.speed * dt;
          place();
          rig.update(dt, p.position.x, p.position.z, p.heading, feet, env);
          for (const [i, f] of rig.feet.entries()) {
            const below = gap(rig, i, floor);
            low = Math.min(low, below);
            if (!f.swing && f.contact > 0.6) {
              planted++;
              high = Math.max(high, below);
              if (below < 0.035) clear++;
            }
          }
        }
        s -= d;
      }
    }
}
console.log({
  steps: stairs.length,
  vertices: stairs.vertices,
  maxRise,
  samples,
  tyreError,
  planted,
  low,
  high,
  clear
});
assert(maxRise <= 0.171 && tyreError < 0.002);
assert(low > -0.016 && high < 0.085 && clear > planted * 0.99);

// Keep both members of the pair on the stairs. A regular sidewalk
// offset would put one of them through the rail or out on the grass.
const { steps } = plans.flights.find((f) => f.barton);
const { x, z } = steps[0].a,
  { ux, uz } = steps[0];
for (const leading of [true, false]) {
  const { cm, p, dog } = setup();
  cm.bikeRoutes = { steps: stairs };
  cm.stairAt = stairs.at;
  cm.personFloor = cm.getGroundHeight = p.rig.soleFloor = floor;
  p.position.set(x - ux, 0, z - uz);
  p.position.y = floor(p.position.x, p.position.z);
  p.heading = Math.atan2(ux, uz);
  dog.setFamily(normalizeDog({ base: 'Dolly' }));
  if (leading) {
    cm.setMode('dog');
    dog.position.copy(p.position);
    dog.heading = p.heading;
    dog.teleported();
    cm.keys.forward = 1;
  }
  const eye = v(),
    look = v();
  let on = 0;
  for (let frame = 0; frame < 600; frame++) {
    if (!leading) {
      p.speed = 1.08;
      p.position.x += (ux * p.speed) / 30;
      p.position.z += (uz * p.speed) / 30;
      p.position.y = groundHeight(p.position.x, p.position.z);
    }
    dog.update(1 / 30);
    p.rig.update(1 / 30, p.position.x, p.position.z, p.heading, feet, cm);
    dog.afterPose(1 / 30);
    const leader = leading ? dog.position : p.position,
      follower = leading ? p.position : dog.position;
    const along = ux * (leader.x - x) + uz * (leader.z - z);
    if (along < 3) continue;
    if (along > 12) break;
    assert.equal(dog.owner.clip, 1);
    assert(stairs.at(follower.x, follower.z));
    if (leading) {
      dog.view(eye, look, dog.heading, 0, 1, false);
      assert(eye.y - groundHeight(eye.x, eye.z) > 1.6);
    }
    on++;
  }
  assert(on > 160);
}
