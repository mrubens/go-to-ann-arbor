// node Assets/Tools/check-burton.mjs [full|light|slow|phone]
import assert from 'node:assert/strict';
import { visit } from './walk-campus.mjs';
import {
  X,
  Z,
  FLOOR as F,
  BELFRY as B,
  EIGHT as E,
  NINE as N,
  RISE,
  doors,
  liftAt,
  stairs,
  posts,
  UPPER
} from '../../Web/js/burton-site.js';
const { sp, cm, walk, group, point, room, clear, height, tick, entrances, trace, stride, finish } = visit('Burton', 55000, {
  deferred: true
});
assert.deepEqual(
  entrances.map((e) => e.key),
  doors.map((e) => e.key)
);
assert.equal(sp.doors.length, 4);
const here = ([x, z]) => [X + x, Z + z];
function route(name, path, start, end, indoor = true) {
  const at = path.map(here);
  for (const [from, to] of [
    [start, end],
    [end, start]
  ]) {
    const y = trace(at, F + from, indoor);
    assert(Math.abs(y - F - to) < 0.05, name + ' landing ' + (y - F));
    at.reverse();
  }
}
for (const { x, z, nx, nz, arrive } of doors) {
  tick(x, F, z);
  const door = walk.roomAt(x - nx, F, z - nz).shop.doors.filter((d) => d.nx === nx);
  assert(door.length === 2 && door.every((d) => d.t === 1));
  const outside = height(arrive.x, F, arrive.z);
  route(
    'entrance',
    [
      [arrive.x - X, arrive.z - Z],
      [x - X - nx * 1.3, z - Z - nz * 1.3]
    ],
    outside - F,
    0,
    false
  );
}
route(
  'foyer',
  [
    [4.92, 0],
    [-4, 0],
    [0, 0],
    [0, -4.83]
  ],
  0,
  0
);
// The back of the auditorium must stop outside this corner.
route(
  'southwest',
  [
    [-4.84, 2.4],
    [-4.84, 4.96],
    [3.32, 4.96]
  ],
  0,
  0
);
const up = liftAt(point(X - 4.16, F, Z)),
  down = liftAt(point(up.x, up.floor, up.z));
assert.equal(down.floor, F);
assert.equal(up.floor, F + E);
for (const trip of [up, down]) {
  assert(clear(trip.x, trip.floor, trip.z));
  assert(room(trip.x, trip.floor, trip.z));
  assert.equal(height(trip.x, trip.floor, trip.z), trip.floor);
}
assert(!liftAt(point(X - 3.93, F + B, Z)));
assert.equal(stairs[0].steps.length + stairs[1].steps.length, 39);
route(
  'first flight',
  [
    [-4, 0],
    [4.62, 0]
  ],
  E,
  N
);
route(
  'turn',
  [
    [4.62, 0],
    [4.62, 2.41]
  ],
  N,
  N
);
route(
  'second flight',
  [
    [4.62, 2.41],
    [-3.43, 2.41]
  ],
  N,
  B
);
route(
  'whole stair',
  [
    [-4, 0],
    [4.62, 0],
    [4.62, 2.41],
    [-3.43, 2.41]
  ],
  E,
  B
);
route(
  'walkway',
  [
    [-3.43, 2.41],
    [-4.87, 2.41],
    [-4.87, 4.86],
    [4.93, 4.86],
    [4.93, -4.96],
    [-4.87, -4.96],
    [-4.87, 2.41]
  ],
  B,
  B
);
route(
  'playing cabin',
  [
    [-3.07, 2.41],
    [-3.07, 0.23],
    [0, 0.23],
    [0, -1.71]
  ],
  B,
  B
);
for (const [a, b] of [
  [
    [X - 4, F + E, Z],
    [X + 4.62, F + N, Z]
  ],
  [
    [X + 4.62, F + N, Z + 2.41],
    [X - 3.43, F + B, Z + 2.41]
  ]
]) {
  stride(...a, ...b);
  stride(...b, ...a);
}
for (const [x, z] of posts) assert(!clear(X + x, F + B, Z + z));
for (const [x, z, a, b] of UPPER) assert(!clear(X + (x + a) / 2, F + B, Z + (z + b) / 2));

// Walk a continuous ramp at normal speed under both chase heights.
// A rise through the edge of the stairwell used to move the lens by
// half a metre in one frame even when the feet had barely moved.
for (const { start, end, z, far, y, steps } of stairs) {
  for (const reverse of [false, true])
    for (const eye of [1.3, 2.05]) {
      let last;
      for (let n = -65; n < 470; n++) {
        const u = Math.min(1, Math.max(0, n / 380));
        const t = reverse ? 1 - u : u;
        const Xp = X + start + (end - start) * (reverse ? 1 - n / 380 : n / 380);
        const feet = F + y + t * steps.length * RISE;
        const here = point(Xp, feet, Z + (z + far) / 2);
        const dir = Math.sign((end - start) * (reverse ? -1 : 1));
        const camera = point(Xp - dir * 3.6, feet + eye, here.z + dir * 0.4);
        assert(walk.keepIndoors(camera, point(Xp + dir * 2, feet + 1.54, here.z), here));
        if (n > 0) assert(camera.distanceTo(last) < 0.096, 'camera step ' + camera.distanceTo(last));
        last = camera;
      }
    }
}

// With the human stopping a metre downhill, the dog's paws must
// still land on the upper steps. A ring of shared roof colliders used
// to make the dog query from the human's feet and fall to floor 8.
const { setup } = await import('./dog-fixture.mjs');
const { dog, cm: handler, p } = setup();
Object.assign(handler, {
  walkIns: walk,
  stairAt: walk.stairAt,
  nearColliders: cm.nearColliders,
  rampTop: cm.rampTop,
  isPointOnSidewalk: cm.isPointOnSidewalk
});
delete handler.getGroundHeight;
delete handler.personFloor;
p.position.set(X - 0.39, F + B - 0.85, Z + 2.4);
dog.position.set(X - 1.69, F + B - 0.17, Z + 2.4);
handler.personRoof(p.position.x, p.position.z, p.position.y);
assert(handler._personStanding.size);
assert(Math.abs(handler.personFloor(p.position.x, p.position.z, true) - p.position.y) < 0.01);
assert(Math.abs(dog.ground(dog.position.x, dog.position.z) - dog.position.y) < 0.01);

// Check the switchback with the dog pulling ahead of the human,
// including the slower gait on the stairs and the shared landing.
Object.assign(handler, { wantsRun: () => true });
handler.activeMode = 'dog';
dog.active = true;
dog.position.set(X - 4, F + E, Z);
dog.heading = Math.PI / 2;
dog.teleported();
handler.keys.forward = 1;
let onFlight = false;
for (const [x, z] of [
  [4.7, 0],
  [4.7, 2.41],
  [-3.06, 2.41]
]) {
  for (let i = 0; i < 245; i++) {
    const dx = X + x - dog.position.x,
      dz = Z + z - dog.position.z;
    if (Math.hypot(dx, dz) < 0.2) break;
    dog.heading = Math.atan2(dx, dz);
    dog.update(1 / 30);
    if (dog.onSteps > 0.94 && dog.indoorSteps) {
      onFlight = true;
      const eye = point(0, 0, 0);
      dog.view(eye, point(0, 0, 0), dog.heading, 0.09, 1, false);
      const height = eye.y - dog.position.y;
      assert(height > 1.84 && height < 2.1, 'view over a different landing');
    }
    assert(room(dog.position.x, dog.position.y, dog.position.z));
    assert(room(p.position.x, p.position.y, p.position.z));
    assert(Math.abs(dog.position.y - p.position.y) < 2.14, 'handler stranded');
  }
  assert(Math.hypot(dog.position.x - X - x, dog.position.z - Z - z) < 0.2, 'stuck at ' + dog.position.toArray());
}
assert(onFlight && Math.abs(dog.position.y - F - B) < 0.01);

const { bells } = await import('../../Web/js/burton-cage.js');
const { batons, stops, atBench } = await import('../../Web/js/burton-keys.js');
assert.equal(bells.length, 53);
// Orbit up from the return flight and the bench to the steepest
// chase view. No cutting through a casting or the roof over the keys.
for (const [x, z] of [
  [-3.45, 2.4],
  [0.4, 4.8],
  [0, -1.6]
]) {
  const player = point(X + x, F + B, Z + z);
  tick(player.x, player.y, player.z);
  for (let i = 0; i < 48; i++) {
    const angle = (i * Math.PI) / 24;
    const cam = point(player.x + 2.9 * Math.sin(angle), F + B + 4, player.z + 2.9 * Math.cos(angle));
    assert(walk.keepIndoors(cam, point(X, F + B + 1, Z), player));
    assert(cam.y < F + bells[0].y - 0.08 && cam.y < F + B + 2.335);
  }
}
assert(
  bells.every((b) => b.y - b.radius * 0.19 >= B + 2.1),
  'low clapper'
);
assert.equal(batons.length, bells.length);
assert.equal(new Set(stops.flatMap((s) => s.keys)).size, bells.length);
assert(stops.every((s) => s.keys.filter((k) => k.low).length === 8));
assert(atBench(point(X, F + B, Z - 1.62)));
assert(!atBench(point(X, F, Z - 1.62)));
assert(!atBench(point(X + 2, F + B, Z - 1.62)));
const pos = group.getObjectByName(sp.name).geometry.attributes.position;
const rest = pos.array.slice();
for (const key of batons) sp.instrument.play(key.id);
sp.instrument.step(0.055);
assert.equal(pos.updateRanges.length, bells.length);
for (const { start, count } of pos.updateRanges) {
  let travel = 0;
  for (let k = start + 1; k < start + count; k += 3) travel = Math.max(travel, rest[k] - pos.array[k]);
  assert(travel > 0.04 && travel < 0.08, 'baton travel ' + travel);
}
sp.instrument.step(1);
assert.deepEqual(pos.array, rest);

// Exercise the same voice limit as a multi-touch sweep. The automatic
// clock and the playing cabin share two audio buffers per context.
const { manualBells } = await import('../../Web/js/burton-bells.js');
const sources = [],
  audioBuffers = [];
const ctx = {
  state: 'running',
  currentTime: 1,
  createBuffer(ch, n, sampleRate) {
    const data = new Float32Array(n);
    audioBuffers.push(data);
    return { getChannelData: () => data, duration: n / sampleRate };
  },
  createBufferSource() {
    const s = {
      context: ctx,
      playbackRate: {},
      connect: (n) => n,
      disconnect() {},
      start() {
        sources.push(this);
      },
      stop(t) {
        this.stopTime = t;
      }
    };
    return s;
  },
  createGain() {
    return {
      connect() {},
      disconnect() {},
      gain: {
        setTargetAtTime() {},
        setValueAtTime() {},
        linearRampToValueAtTime(v) {
          assert(v > 0 && v <= 1);
        }
      }
    };
  }
};
const audio = { context: ctx, enabled: false, ready: true, mix: {} };
const manual = manualBells(audio);
manual.strike(0);
assert(!sources.length);
audio.enabled = true;
for (const key of batons) manual.strike(key.pitch);
assert.equal(audioBuffers.length, 2);
assert.equal(sources.length, 53);
assert.equal(sources.filter((s) => !s.stopTime).length, 10);
assert(sources.every((s) => s.playbackRate.value > 0 && Number.isFinite(s.playbackRate.value)));
manual.stop();
assert(sources.every((s) => s.stopTime > ctx.currentTime));
for (const voice of sources) voice.onended();

finish();
assert(!sp.instrument, 'Kept a reference to the old baton geometry');
