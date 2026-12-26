// node Assets/Tools/check-dog-attention.mjs
import './offline-scene.mjs';
import assert from 'node:assert/strict';
const { setup } = await import('./dog-fixture.mjs');
globalThis.__menorahWatch?.unref();

function walk(rate, side, kind, steer) {
  const { dog, cm } = setup();
  dog.active = true;
  cm.setMode('dog');
  dog.position.set(0, 0, 85);
  dog.heading = 0;
  dog.teleported();
  const target = { x: side * 0.63, z: 87, y: 0.22, r: 0.17, kind };
  if (kind === 'squirrel') dog.animals.nearestSquirrel = () => target;
  else if (kind) dog.findScent = () => target;
  cm.keys.forward = 1;
  cm.keys.left = steer;
  let gaze = 0,
    lean = 0;
  for (let i = 0; i < rate * 1.1; i++) {
    dog.update(1 / rate);
    const r = dog.rig.play;
    gaze = Math.max(gaze, r.look * side);
    lean = Math.max(lean, -r.lean * side);
    assert.equal(dog.nose.mark, null);
  }
  if (kind && !steer) {
    assert(gaze > 0.15, kind + ' caught the eye');
    assert(lean > 0.008 && lean < 0.059, kind + ' shifted shoulders');
  }
  return [dog.heading, ...dog.position.toArray()];
}
let n = 0;
for (const hz of [15, 30, 60, 90, 120])
  for (const steer of [0, 0.05, 0.7, 1]) {
    const direct = walk(hz, 1, null, steer);
    for (const side of [-1, 1])
      for (const kind of ['squirrel', 'tree', 'hydrant']) {
        assert.deepEqual(walk(hz, side, kind, steer), direct);
        n++;
      }
  }
const { cm, dog } = setup();
dog.active = true;
cm.setMode('dog');
dog.position.set(0, 0, 85);
dog.heading = 0;
dog.teleported();
const target = { kind: 'hydrant', x: 0.15, z: 85.72, r: 0.21 };
dog.findScent = () => target;
for (let i = 0; i < 30; i++) dog.update(1 / 60);
assert.equal(dog.nose.mark, target, 'a deliberate stop still starts a sniff');
console.log(n, 'straight and turning approaches past distractions matched. Idle sniff passed.');
