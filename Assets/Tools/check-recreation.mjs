// Run with node Assets/Tools/check-recreation.mjs.
import assert from 'node:assert/strict';
import { noop } from './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { sound } = await import('../../Web/lamp-game.js');
const { PersonRig, PERSON_BONES: B } = await import('../../Web/js/pedestrians.js');
const { SWING, powerAt, swingAt } = await import('../../Web/js/shot-meter.js');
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
const element = () => ({
  classList: { add: noop, remove: noop, toggle: noop }, style: {},
  querySelector: element, addEventListener: noop, setAttribute: noop
});
document.getElementById = element;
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
window.innerHeight = 906;
const golf = new GolfPlay(config);
golf.mouseBound = true;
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

function stepGolf(keys = {}, steps = 1, seconds = dt) {
  cm.keys = keys;
  for (let i = 0; i < steps; i++) {
    golf.update(seconds);
    p.pullPressed = false;
  }
}
assert.equal(golf.hints, 'golf');
const driverAim = golf.on.aim;
stepGolf({ backward:true }, 9);
assert.equal(golf.on.club, 1, 'one club per press');
stepGolf();
stepGolf({ forward:true });
assert.equal(golf.on.club, 0);
stepGolf({ left:1, forward:.55 }, 6);
assert.equal(golf.on.club, 0, 'diagonal stick aims without changing the club');
assert.ok(golf.on.aim < driverAim);
// The face starts just behind the ball, square to the chosen line.
function faceGap() {
  const back = v().set(-Math.cos(golf.on.aim), 0, -Math.sin(golf.on.aim));
  const [hit] = new THREE.Raycaster(v().copy(golf.on.ball), back).intersectObject(golf.head);
  assert.ok(hit, 'the club must be in line with the ball after aiming');
  return hit.distance - golf.ball.geometry.parameters.radius;
}
assert.ok(faceGap() > 0 && faceGap() < .06, 'club at address');
stepGolf({ up: true }, 36);
const chosen = golf.snapshot();
assert.ok(Math.abs(golf.on.power - powerAt(.6)) < 1e-7);
stepGolf();
assert.equal(golf.hints, 'golfLine');
const locked = golf.on.dist;
stepGolf({ right: true, backward: true }, 318);
assert.equal(golf.on.phase, 'line', 'the accuracy pass waits for another press');
assert.equal(golf.on.dist, locked);
assert.equal(golf.on.aim, chosen.aim);
assert.ok(Math.abs(golf.on.off - swingAt(318*dt, 2)) < 1e-7);
assert.ok(golf.cancelSwing());
stepGolf({}, 2);
assert.equal(golf.on.phase, 'address');
assert.equal(golf.on.strokes, 0);
stepGolf({ up:true }, 18);
cm.keysSuspended = true;
stepGolf();
cm.keysSuspended = false;
stepGolf();
assert.equal(golf.on.phase, 'address', 'opening the map cancels a held swing');
stepGolf({ up:true }, 30);
stepGolf();
p.pullPressed = true; // tap between frames
stepGolf({}, 1, SWING[2].period / 4);
assert.equal(golf.on.phase, 'down');
assert.ok(Math.abs(golf.on.off) < 1e-6);
const aim = golf.on.aim;
assert.ok(Math.abs(Math.atan2(golf.on.target.z - chosen.ball.z, golf.on.target.x - chosen.ball.x) - aim) < 1e-6);
stepGolf({}, 22);
assert.equal(golf.on.phase, 'flight');
assert.deepEqual(golf.snapshot(), chosen, 'reload never respawns a ball halfway through a shot');
golf.restore(chosen);
assert.equal(golf.on.aim, aim);
assert.equal(golf.on.phase, 'address');

// The first backswing of a new round used to feed NaN to both sleeves and the club.
for (let i = 0; i < 88; ++i) {
  cm.keys.up = i < 40 || i === 57;
  golf.update(dt);
  cameraSystem.updateOverride(dt);
  cameraSystem.camera.updateMatrixWorld();
  golf.mark(cameraSystem.camera);
  assert.ok(v().setFromMatrixPosition(golf.ball.matrixWorld).distanceTo(golf.ball.position) < .0001, 'ball drawn where it flies');
  assert.ok(Number.isFinite(golf.on.phi));
  assert.ok(golf.club.matrixWorld.elements.every(Number.isFinite));
  grips(p.golf.pose);
  if (golf.on.phase === 'flight' && golf.on.hangTime === 0) assert.ok(Math.abs(faceGap()) < .0005, 'club at impact');
  if (i === 39) assert.ok(golf.on.phi > 1);
}
assert.equal(golf.on.phase, 'flight');
assert.ok(Math.abs(golf.on.phi + golf.on.top) < .01, 'half swing finishes as far forward as the takeaway');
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
const [pinX, pinZ] = golf.hole().pin;
const lie = { ...chosen, strokes: 2, ball: { x:pinX, z:pinZ+1.8 } };
golf.restore(lie);
assert.equal(golf.hints, 'golfTap');
p.pullPressed = true;
stepGolf({}, 165);
assert.equal(golf.on.phase, 'holed');
assert.equal(golf.on.card[0].strokes, 3);
stepGolf({}, 210);
assert.equal(golf.holeNumber(), 2);
assert.equal(golf.on.strokes, 0);
assert.equal(golf.totalScore.textContent, '−1');
golf.quit();
assert.ok(golf.hud.hidden && golf.meter.aim.hidden && golf.meter.tag.hidden);
assert.equal(p.golf, null);
assert.equal(cameraSystem.override, null);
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
