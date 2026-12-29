// node Assets/Tools/check-umma.mjs [full|light|slow|phone]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { visit } from './walk-campus.mjs';
import { FLOOR as F, HALL as H, UPPER as U, entries, statues, portico, rails } from '../../Web/js/umma-site.js';
import { width, height as sheetHeight, cells } from '../../Web/js/umma-sheet.js';

const { collection, viewableArt } = await import('../../Web/js/umma-art.js');
const { vessels, caseBounds } = await import('../../Web/js/umma-ceramics.js');
const { artworkFor } = await import('../../Web/js/art-viewer.js');
const { sp, walk, group, point, room, clear, height, tick, entrances, trace, stride, finish } = visit('UMMA', 112000, {
  deferred: true
});

assert.deepEqual(
  entrances.map((e) => e.key),
  entries.map((e) => e.key)
);
assert.equal(sp.doors.length, 6);
for (const e of entries) {
  const { x, z, nx, y } = e;
  tick(x, F + y, z);
  const a = e.arrive;
  const door = walk.roomAt(x - nx, F + y, z).shop.doors.filter((d) => d.x === x);
  assert.equal(door.length, 2);
  assert(door.every((d) => d.t === 1));
  assert(clear(a.x, height(a.x, F, a.z), a.z));
  const outside = height(a.x, F, a.z);
  const to = [
    [a.x, a.z],
    [x - nx * 1.1, z]
  ];
  assert(Math.abs(trace(to, outside, false) - F - y) < 0.05);
  assert(Math.abs(trace(to.reverse(), F + y, false) - outside) < 0.05);
}
for (const { x, z } of statues) assert(!clear(x, F + H, z));
for (const [x, z, X, Z] of rails) assert(!clear((x + X) / 2, F + U, (z + Z) / 2), 'Open gallery edge');

// Walk the full loop in both directions and sight the next turn with
// the chase camera. The two staircases link different pairs of levels.
const routes = [
  [
    'east-west',
    [
      [697.35, 445],
      [712.25, 445]
    ],
    0,
    0
  ],
  [
    'west-south',
    [
      [697.35, 445],
      [704.8, 445],
      [704.8, 460],
      [704.8, 464.82],
      [700.04, 464.82],
      [700.04, 472],
      [683, 472]
    ],
    0,
    H
  ],
  [
    'portico',
    [
      [674.16, 472],
      [677.85, 472],
      [680.83, 472],
      [683, 472]
    ],
    portico.steps[0][4],
    H,
    false
  ],
  [
    'cross',
    [
      [683, 472],
      [721.81, 472]
    ],
    H,
    H
  ],
  [
    'north base',
    [
      [704.8, 445],
      [704.8, 422.6],
      [684, 422.6],
      [684, 419],
      [680.4, 419]
    ],
    0,
    0
  ],
  [
    'cafe',
    [
      [704.8, 422.6],
      [718.13, 422.6],
      [726, 422.6],
      [726, 426.1],
      [729.88, 426.1]
    ],
    0,
    0
  ],
  [
    'north stairs',
    [
      [680.4, 419],
      [680.4, 431.57],
      [685.85, 431.57]
    ],
    0,
    U
  ],
  [
    'loft',
    [
      [685.85, 431.57],
      [685.85, 422.39],
      [699.18, 422.39],
      [699.18, 451.98],
      [704.8, 451.98],
      [704.8, 459]
    ],
    U,
    U
  ],
  [
    'east upstairs',
    [
      [704.8, 451.98],
      [710.1, 451.98],
      [710.1, 425.64],
      [713.95, 425.64],
      [713.95, 421.89],
      [729.16, 421.89],
      [729.16, 428.92]
    ],
    U,
    U
  ],
  [
    'balcony',
    [
      [704.8, 459],
      [704.8, 464.68],
      [717.83, 464.68],
      [717.83, 478.36],
      [704.8, 478.36],
      [704.8, 485.85],
      [701.19, 485.85],
      [701.19, 487.45]
    ],
    U,
    U
  ],
  [
    'south stairs',
    [
      [701.19, 487.45],
      [686.1, 487.45],
      [686.1, 472]
    ],
    U,
    H
  ],
  [
    'south loop',
    [
      [700.04, 472],
      [700.04, 479.89],
      [704.8, 479.89],
      [704.8, 485.85],
      [715.64, 485.85]
    ],
    H,
    H
  ]
];
const flights = [
  [680.4, 0, 419, 680.4, U, 431.57],
  [686.12, H, 487.45, 700.27, U, 487.45],
  [704.8, 0, 451.45, 704.8, H, 457.61],
  [673.4, 0, 472, 680.5, H, 472]
];
for (const [name, path, y, Y, indoors = true] of routes) {
  assert(Math.abs(trace(path, F + y, indoors) - F - Y) < 0.06, name);
  assert(Math.abs(trace(path.slice().reverse(), F + Y, indoors) - F - y) < 0.06, name);
}
for (const [a, b, c, d, e, f] of flights) {
  const l = [a, height(a, F + b, c), c],
    r = [d, F + e, f];
  stride(...l, ...r);
  stride(...r, ...l);
}

// Check the real browsing prompt, including the two floors sharing the
// same end wall. A standing visitor and a bench block some approaches.
const asset = (name) => readFileSync(new URL('../../Web/assets/umma/' + name, import.meta.url));
const { works } = JSON.parse(asset('sources.json'));
assert.equal(collection.length, 33);
assert.deepEqual(collection.map((p) => p.id).sort(), Object.keys(cells).sort());
assert.deepEqual(Object.keys(works).sort(), Object.keys(cells).sort());
assert.equal(group.getObjectByName('UMMA collection').geometry.index.count, 6 * collection.length);
for (const p of collection) {
  const record = works[p.id];
  assert(record.source && record.title && ['Public domain', 'CC0-1.0'].includes(record.license));
  assert.equal(asset(p.id + '.webp').toString('ascii', 8, 12), 'WEBP');
  const [a, b, w, h] = cells[p.id];
  assert(w > 0 && h > 0 && a >= 4 && b >= 4 && a + w <= width - 4 && b + h <= sheetHeight - 4);
  assert(p.rect.every((v) => v > 0 && v < 1));
  const y = F + p.level,
    heading = Math.atan2(-p.nx, -p.nz);
  let shown = 0;
  for (const k of [0.68, 1.35, 2, 2.6, 3]) {
    const x = p.x + p.nx * k,
      z = p.z + p.nz * k;
    if (!room(x, y, z) || !clear(x, y, z)) continue;
    const actor = { position: point(x, y, z), heading };
    assert.equal(height(x, y, z), y, p.id);
    assert.equal(artworkFor(actor, walk)?.id, p.id);
    const camera = { matrixWorld: { elements: { 8: -p.nx, 10: -p.nz } } };
    assert.notEqual(artworkFor(actor, walk, camera), p);
    assert.notEqual(artworkFor({ ...actor, heading: heading + Math.PI }, walk), p);
    const blocker = {
      x0: (x + p.x) / 2 - 0.1,
      x1: (x + p.x) / 2 + 0.1,
      z0: (z + p.z) / 2 - 0.1,
      z1: (z + p.z) / 2 + 0.1,
      minY: y,
      maxY: y + 2
    };
    assert.notEqual(viewableArt(actor, null, [blocker]), p);
    shown++;
  }
  assert(shown >= 2, 'No clear viewing position for ' + p.id);
}
for (const p of vessels) {
  const actor = { position: point(p.x, F + U, p.z - 1.8), heading: 0 };
  assert.equal(artworkFor(actor, walk), p);
  assert(!clear(p.x, F + U, caseBounds[1] + 0.1));
  assert(clear(p.x, F + U, caseBounds[1] - 0.5));
  assert.notEqual(artworkFor({ ...actor, heading: Math.PI }, walk), p);
  assert.notEqual(artworkFor({ ...actor, position: point(p.x, F, p.z - 1.8) }, walk), p);
  assert.equal(p.profile[0][0], 0);
  assert.equal(p.profile.at(-1)[0], 100);
  assert(p.profile.every(([h, r], i) => r > 0 && r <= 100 && (!i || p.profile[i - 1][0] < h)));
}
assert.equal(artworkFor({ position: point(665, F, 445), heading: 1.57 }, walk), undefined);
for (const f of ['walls', 'walls-small']) assert.equal(asset(f + '.webp').toString('ascii', 8, 12), 'WEBP');

// Run the animated counter in the real museum, not a room without a ceiling.
const { noop } = await import('./offline-scene.mjs');
window.addEventListener = document.addEventListener = noop;
const { CameraSystem } = await import('../../Web/js/cameras.js');
const { PersonRig } = await import('../../Web/js/pedestrians.js');
const { PerspectiveCamera, Quaternion } = await import('three/webgpu');

// Enter the tall gallery. The eye can tilt up to the balcony once the
// camera clears the doors, but the visitor must stay in frame throughout.
for (const fps of [25, 60]) {
  const { x, z } = entries[0];
  const p = { type: 'person', position: point(x - 6, F, z), heading: Math.PI / 2, speed: 2.4 };
  const person = {
    activeMode: 'person',
    entities: { person: p },
    keys: {},
    getActiveEntity: () => p,
    nearColliders: () => [],
    solidAt: () => false,
    walkIns: walk
  };
  const cam = new PerspectiveCamera(56, 16 / 9);
  const chase = new CameraSystem({ style: {}, addEventListener: noop }, person, cam);
  for (let i = 0; i <= 4.2 * fps; i++) {
    p.position.x = x - 6 + (i * p.speed) / fps;
    walk.update(1 / fps, p.position.x, F, z, true);
    chase.update(1 / fps, i / fps);
    cam.updateMatrixWorld();
    const torso = point(p.position.x, F + 1.12, z).project(cam);
    assert(Math.abs(torso.y) < 0.95, 'Museum visitor out of frame ' + [i, fps, torso.y]);
  }
}

const { barista, west, east, rail } = sp.coffeeBar;
for (const [weekday, hour, open] of [
  [2, 8, true],
  [0, 9, false],
  [6, 10.9, false],
  [6, 11, true],
  [4, 16.9, true],
  [2, 17, false]
]) {
  const life = { weekday, hour };
  assert.equal(sp.open(life) && sp.present(barista, life), open);
}
tick(west, F, rail - 0.7);

// Survey all the moving visitors. A person can enter a gallery, stop to
// look at a painting, or leave the trailing dog right across their path.
{
  const folk = walk.roomAt(west, F, rail - 0.7).shop.folk.filter((p) => p.spot.stroll && !p.spot.entrance);
  assert.equal(folk.length, 5);
  const observers = folk.map(({ spot }) => ({ x: spot.x, z: spot.z, range: 0, travel: 0, gaze: 0 }));
  for (let i = 0; i < 720; i++) {
    const dt = i % 2 ? 0.042 : 0.079;
    walk.update(dt, 705, F, 446, true);
    for (const [k, { spot, rig }] of folk.entries()) {
      const { x, y, z } = spot,
        v = observers[k];
      assert(spot.here && room(x, y, z));
      assert.equal(y, height(x, y, z));
      assert(walk.peopleContact(point(x, y, z)));
      assert(Math.hypot(x - rig.x, z - rig.z) < 1e-6);
      const d = Math.hypot(x - v.x, z - v.z);
      assert(d <= 1.08 * dt, 'Visitor teleported');
      v.travel += d;
      v.x = x;
      v.z = z;
      v.gaze = Math.max(v.gaze, Math.abs(rig.gaze?.pitch ?? 0));
      v.range = Math.max(v.range, rig.gait);
      if (i % 4 === 0) {
        spot.here = false;
        assert(clear(x, y, z), 'Obstructed gallery path');
        spot.here = true;
      }
    }
  }
  for (const v of observers) assert(v.range > 0.72 && v.travel > 4.75 && v.gaze > 0.055);
  for (const trailing of [true, false]) {
    let min = Infinity,
      pause = 0;
    // Only the lower visitor at the Corot passes this marker.
    const guest = folk[1].spot,
      at = point(696.55, F + H, 457.06);
    for (let i = 0; i < 540; i++) {
      walk.update(0.065, trailing ? 705 : at.x, at.y, trailing ? 446 : at.z, true, null, trailing ? at : null);
      const d = Math.hypot(at.x - guest.x, at.z - guest.z);
      if (i > 300) min = Math.min(min, d);
      if (Math.abs(d - 0.89) < 0.01) pause++;
    }
    assert(min > 0.88 && min < 0.91 && pause > 20);
    for (let i = 0; i < 58; i++) walk.update(0.065, 705, F, 446, true);
    assert(Math.abs(guest.x - at.x) > 1.3);
  }
}
const order = walk.counter,
  brewer = order.shop.brewer;
assert.equal(order.shop.sp, sp);
assert(barista.here && brewer);
const vec = () => point(0, 0, 0);
let count = 0;
for (const [i, scale] of [0.76, 0.91, 1, 1.08].entries()) {
  const dt = 1 / [20, 30, 60, 25][i];
  const p = {
    type: 'person',
    rig: new PersonRig({ scale, seed: 7.13, female: i % 2 === 1 }),
    position: point(i < 2 ? west : east, F, rail - 1.25),
    heading: 0,
    speed: 0
  };
  p.rig.applyLook({ seed: 7.13, scale, female: i % 2 === 1 });
  p.rig.leash = i % 2 ? -1 : 1;
  const person = {
    activeMode: 'person',
    entities: { person: p },
    keys: {},
    visitSerial: i + 3,
    getActiveEntity: () => p,
    nearColliders: () => [],
    walkIns: walk
  };
  const cam = new PerspectiveCamera(56, 16 / 9);
  const chase = new CameraSystem({ style: {}, addEventListener: noop }, person, cam);
  let steam = 0,
    t = 0;
  function frame() {
    t += dt;
    order.update(person, dt);
    if (order.waiting) {
      p.speed = order.approach(person, p, dt, 0, 0.48);
      p.position.x += Math.sin(order.direction) * dt * p.speed;
      p.position.z += Math.cos(order.direction) * dt * p.speed;
    } else p.speed = 0;
    p.rig.counterLean = order.lean || 0;
    p.rig.update(dt, p.position.x, p.position.z, p.heading, () => F, p);
    p.rig.counterLean = 0;
    order.poseGuest(person, p);
    walk.update(dt, p.position.x, F, p.position.z, true);
    if (brewer.takeSteam()) steam++;
    chase.update(dt, t);
    cam.updateMatrixWorld();
  }
  const action = () => order.action(p, chase, person);
  frame();
  assert.equal(action(), 'Order coffee');
  assert.equal(action(), 'Cancel order');
  assert.equal(action(), 'Order coffee');
  const immediate = i === 1 || i === 2;
  while (t < 13 && order.t < (immediate ? 1.86 : 2.84)) {
    frame();
    if (order.t >= 1.41 && order.t <= 1.87) {
      const cup = vec().setFromMatrixPosition(order.cup.matrix);
      assert(cup.distanceTo(order.offer) < 0.028);
      const ndc = cup.project(cam);
      assert(Math.abs(ndc.x) < 0.6 && Math.abs(ndc.y) < 0.78, 'Handoff out of frame ' + ndc.toArray());
    }
  }
  assert(order.carrying);
  assert.equal(steam, 1);
  order.consume();
  let seen = 0;
  for (let i = 0; i < 3.1 / dt; i++) {
    const prior = cam.quaternion.clone();
    frame();
    if (immediate && order.taste < 1.54) {
      const rate = prior.angleTo(cam.quaternion) / dt;
      assert(rate < 2.6, 'Sudden pickup-to-sip pan ' + rate + ' rad/s');
    }
    if (order.taste < 1.24 || order.taste > 1.56) continue;
    const head = p.rig.headTransform(vec(), new Quaternion());
    const cup = vec().setFromMatrixPosition(order.cup.matrix);
    assert(cam.position.z > p.position.z, 'Sip hidden behind the player');
    for (const pt of [head, cup]) {
      const ndc = pt.project(cam);
      assert(Math.abs(ndc.x) < 0.46 && Math.abs(ndc.y) < 0.66, 'Sip out of frame');
    }
    seen++;
  }
  assert.equal(order.sips, 1);
  assert(seen);
  person.visitSerial++;
  frame();
  assert(!order.waiting && !order.carrying && !order.cup.visible);
  count++;
}
console.log(count, 'coffee handoffs, service hours, steam, sips and camera passed.');

finish();
// Walk away while the GPU is compiling, then teleport back inside.
// Finishing the stale request must dispose that geometry and leave the
// new visit visible with exactly one set of prints.
let release,
  dropped = 0;
const compile = (g) => {
  g.getObjectByName(sp.name).geometry.addEventListener('dispose', () => dropped++);
  return new Promise((resolve) => {
    release = resolve;
  });
};
const step = () => walk.update(0.04, 687, F, 445, true, undefined, undefined, compile);
step();
assert(!release);
tick(0, 0, 0);
for (let i = 0; !release && i < 90; i++) step();
assert(release);
assert(!group.getObjectByName(sp.name));
tick(0, 0, 0);
walk.update(0.04, 711, F + U, 458, true);
const restored = group.getObjectByName(sp.name);
assert(restored);
release();
await Promise.resolve();
assert.equal(dropped, 1);
assert.equal(group.getObjectByName(sp.name), restored);
assert.equal(group.getObjectsByProperty('name', 'UMMA collection').length, 1);
tick(0, 0, 0);
assert(!group.getObjectByName('UMMA collection'));
console.log(collection.length, 'works, landings, stairs, art sightlines and deferred return passed.');
