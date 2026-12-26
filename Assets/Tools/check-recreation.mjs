// Run with node Assets/Tools/check-recreation.mjs.
import assert from 'node:assert/strict';
import { noop } from './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { sound } = await import('../../Web/lamp-game.js');
const { PersonRig, PERSON_BONES: B } = await import('../../Web/js/pedestrians.js');
const { GolfPlay } = await import('../../Web/js/golf-play.js');
const { FishingPlay } = await import('../../Web/js/fishing-play.js');
const { CameraSystem } = await import('../../Web/js/cameras.js');
globalThis.__menorahWatch?.unref();

// Keep the real controllers, geometry and skinning rigs. Stand in for sound and the two HUD elements.
sound.samples = noop;
const make = document.createElement;
document.createElement = name => name === 'div' ? {
  firstChild: {}, lastChild: { firstChild: { style: {} } }, style: {},
  classList: { add: noop, remove: noop }, remove: noop
} : make(name);
document.querySelector = noop;
document.body = { appendChild: noop };
const v = () => new THREE.Vector3(), root = new THREE.Group();
const p = { position: v(), rig: new PersonRig(), heading: 0 };
const cm = { activeMode: 'person', entities: { person: p }, keys: {}, getGroundHeight: () => 0 };
const cameraSystem = Object.assign(Object.create(CameraSystem.prototype), {
  camera: new THREE.PerspectiveCamera(), currentPos: v(), currentLookAt: v(),
  _desiredPos: v(), _desiredLook: v()
});
const config = { scene: new THREE.Scene(), cm, cameraSystem, notice: noop, soundOn: () => false };
const golf = new GolfPlay(config);
golf.mouseBound = golf.escapeBound = true;
golf.start(0);

const dt = 1/60;
function pose(posture) {
  root.rotation.y = p.heading;
  root.position.copy(p.position);
  p.rig.perch(root, posture);
  assert.ok(p.rig.pose.every(Number.isFinite), 'finite arm transforms');
}
function palm(bone) {
  const point = v();
  p.rig.boneTransform(bone, point, new THREE.Quaternion());
  assert.ok(p.rig.pose[bone * 8 + 7] > 0);
  return point;
}
function grips(posture) {
  pose(posture);
  for (const [i,bone] of [B.GRIP_L, B.GRIP_R].entries()) {
    const target = root.localToWorld(v().fromArray(posture.hands[i]));
    assert.ok(palm(bone).distanceTo(target) < .002, 'hand on grip');
  }
}

// The first backswing of a new round used to feed NaN to both sleeves and the club.
for (let i = 0; i < 80; ++i) {
  cm.keys.up = i < 40;
  golf.update(dt);
  assert.ok(Number.isFinite(golf.on.phi));
  assert.ok(golf.club.matrixWorld.elements.every(Number.isFinite));
  grips(p.golf.pose);
  if (i === 39) assert.ok(golf.on.phi > 1);
}
assert.equal(golf.on.phase, 'flight');
assert.ok(golf.on.phi < -2);
for (const scale of [.76, 1, 1.08]) for (const female of [true, false]) {
  p.rig.applyLook({ scale, female });
  for (const putt of [false, true]) {
    golf.on.putt = putt;
    golf.on.club = golf.clubFor(putt ? 1 : 205);
    for (let n = putt ? -55 : -210; n <= (putt ? 55 : 235); n += 5) {
      golf.pose(n / 100);
      grips(p.golf.pose);
      assert.ok(palm(B.GRIP_L).distanceTo(golf.club.position) < .002);
    }
  }
}
golf.quit();
const fish = new FishingPlay(config);
fish.spots = [{name: 'Argo', x: 0, z: 0, faceA: Math.PI/2, fish: { smallmouth: 1 }}];
fish.start(0);
const o = fish.on;
fish.draw(dt);
grips(p.fishing.pose);

// Carry the reel smoothly over vertical. The right hand stays on the rod, the left cranks.
for (const scale of [.76, 1, 1.08]) for (const female of [true, false]) {
  p.rig.applyLook({ scale, female });
  let previous;
  for (let i = 0; i <= 40; ++i) {
    o.rodPitch = .2 + .05 * i;
    o.crankA = .15 * i;
    fish.draw(dt);
    grips(p.fishing.pose);
    const left = palm(B.GRIP_L), right = palm(B.GRIP_R);
    assert.ok(right.distanceTo(fish.grip.position) < .011);
    if (previous) assert.ok(left.distanceTo(previous) < .02, 'no reel flip');
    previous = left;
  }
}
const camera = () => {
  assert.ok(cameraSystem.updateOverride(dt));
  assert.ok(cameraSystem.currentPos.distanceTo(cameraSystem._desiredPos) < .001);
  assert.ok(cameraSystem.currentLookAt.distanceTo(cameraSystem._desiredLook) < .001);
};
camera();
o.fish = fish.makeFish('smallmouth');
fish.landed();
fish.draw(dt);
camera();
grips(p.fishing.pose);
const [left, right] = p.fishing.pose.hands;
assert.ok(left[0] > 0 && right[0] < 0, 'arms on the correct sides');
assert.ok(palm(B.GRIP_L).distanceTo(fish.held.position) < fish.held.scale.x * .25 + .016);
assert.ok(palm(B.GRIP_R).distanceTo(fish.grip.position) < .011);
fish.throwBack();
fish.update(dt);
camera();
pose(p.fishing.pose);
assert.ok(palm(B.GRIP_R).distanceTo(fish.grip.position) < .011);
// Wind up and follow through on the same hand path, including the
// frame on which the button goes up. A full cast used to launch from
// behind the head while the camera turned to follow the lure.
for (const scale of [.76, 1, 1.08]) for (const held of [6, 33, 66]) {
  fish.quit();
  p.rig.applyLook({ scale });
  fish.start(0);
  let last, release;
  for (let i = 0; i < held + 27; i++) {
    cm.keys.up = i < held;
    fish.update(dt);
    const { phase, tip, lure } = fish.on;
    grips(p.fishing.pose);
    const grip = palm(B.GRIP_R);
    if (last) assert.ok(grip.distanceTo(last) < .075, 'continuous grip at release');
    last = grip;
    if (phase !== 'cast' || !release) {
      assert.ok(fish.line.visible);
      assert.ok(Math.abs(lure.y - tip.y + .35) < .001);
      if (phase === 'cast') {
        assert.ok(tip.z > 0 && lure.vz > 0, 'bait leaves in front');
        release = i;
      }
    }
    cameraSystem.updateOverride(dt);
    assert.ok(cameraSystem._desiredPos.z < -2, 'stay behind the angler');
  }
  assert.ok(release > held && release < held + 12);
}
console.log('First swing, putts, grips, cast, reel, catch and return camera checked');
