// Exercise actual steering, poses and contact on an empty length of path.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { createPedestrianSystem } = await import('../../Web/js/pedestrian-system.js');
globalThis.__menorahWatch?.unref();
const player = { active: true };
const crowd = createPedestrianSystem(
  { nodes: [], walkable: () => true, onSidewalk: () => true },
  {
    player,
    nearEdges: [],
    nearSignals: [],
    visible: () => true,
    nearView: () => true
  }
);
crowd.setBusy(20 / crowd.peds.length);
const p = crowd.peds[0],
  initial = { ...p };
const origin = 20000;
const track = { trail: true, b2b: true, width: 3, ax: origin, az: origin - 80, ux: 0, uz: 1, len: 160, chain: [] };
let clock = 0;
function ride(hz, dir, vz, lane, kind = 'cyclist', gap = 19) {
  const mode = kind === 'cyclist' ? 'cyclist' : 'car';
  const narrow = kind !== 'van';
  Object.assign(player, {
    mode,
    x: origin + lane,
    z: origin - gap,
    fx: 0,
    fz: 1,
    vx: 0,
    vz,
    halfW: narrow ? 0.35 : 1,
    halfL: narrow ? 0.85 : 2.5,
    entity: { bike: kind === 'bmx', quiet: kind === 'bmx', position: { y: 0 } }
  });
  const keep = -0.72 * dir;
  Object.assign(p, initial, track, {
    route: track,
    placed: true,
    dir,
    t: 80,
    speed: 1.32,
    v: 1.32,
    x: origin + keep,
    z: origin,
    keep,
    socialTime: Infinity,
    restTime: Infinity
  });
  p.rig.reset(p.x, p.z, dir === 1 ? 0 : Math.PI, () => 0);
  const dt = 1 / hz;
  let near = 20,
    dive = false,
    knock = false,
    turns = 0,
    top = 0,
    step = 0;
  for (let i = 0; i < hz * (gap / (vz - dir * 1.32) + 3); i++) {
    const x = p.x;
    clock += dt;
    player.z += vz * dt;
    crowd.update(dt, clock, player.x, player.z, false, true, mode);
    assert(p.placed);
    if (Math.abs(player.z - p.z) < player.halfL + 0.25) near = Math.min(near, Math.abs(player.x - p.x));
    dive ||= p.diveStart > 0;
    knock ||= p.ragdoll;
    turns += p.dir !== dir;
    step = Math.max(step, Math.abs(x - p.x) * hz);
    top = Math.max(top, p.v);
    if (knock || dive) break;
  }
  return { near, dive, knock, turns, top, step, offset: p.keep - keep };
}
let cases = 0;
for (const hz of [15, 30, 60, 120])
  for (const dir of [-1, 1]) {
    for (const lane of [0, -0.72 * dir, 0.72 * dir])
      for (const [kind, v] of [
        ['cyclist', 4.3],
        ['cyclist', 7.4],
        ['bmx', 11]
      ]) {
        const result = ride(hz, dir, v, lane, kind);
        const key = JSON.stringify({ kind, hz, dir, lane, v, result });
        assert(!result.dive && !result.knock && !result.turns, key);
        assert(result.top < 1.4 && result.step < 1.23 && result.near > 0.72, key);
        assert(Math.abs(result.offset) < 0.001, key);
        if (lane === 0.72 * dir) assert(result.step === 0, key);
        cases++;
      }
  }
// A wall next to the walker or a red light must veto a step.
const { makeRoom } = await import('../../Web/js/bike-passing.js');
const rider = { x: 0, z: 0, fx: 0, fz: 1, vx: 0, vz: 7, halfW: 0.35, halfL: 0.85 };
const walker = { ...p, node: null, x: 0, z: 9, dir: 1, keep: 0, passUntil: 0 };
let checked = false;
assert.equal(
  makeRoom(walker, rider, clock, (w, step) => {
    checked = true;
    assert(step < 0);
    return false;
  }),
  false
);
assert(checked && !walker.passUntil);
assert.equal(
  makeRoom({ ...walker, node: {} }, rider, clock, () => true),
  false
);

// A van on the path should still trigger the existing escape.
const van = ride(30, 1, 8, -0.72, 'van');
assert(van.top > 3 || van.dive || van.turns);
// With just a metre of warning the contact is real.
assert(ride(60, 1, 8, -0.72, 'cyclist', 1).knock);
console.log('Checked', cases, 'trail passes, a van and a last-second collision.');
