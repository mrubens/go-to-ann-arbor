// node Assets/Tools/check-golf-swing.mjs [full|phone]
import assert from 'node:assert/strict';
import { checkTier, noop } from './offline-scene.mjs';

location.search = '?tier=' + checkTier();
const THREE = await import('three/webgpu');
const { GOLF_HEIGHT } = await import('../../Web/js/golf.js');
const { GolfPlay } = await import('../../Web/js/golf-play.js');
const { PersonRig, PERSON_BONES: B } = await import('../../Web/js/pedestrians.js');
const { sound } = await import('../../Web/lamp-game.js');
sound.samples = noop;
const control = {
  classList: { add: noop, remove: noop, toggle: noop },
  style: {},
  querySelector: () => control,
  setAttribute: noop,
  addEventListener: noop
};
document.getElementById = () => control;
window.addEventListener = noop;

const v = (...xyz) => new THREE.Vector3(...xyz);
const player = { position: v(), rig: new PersonRig({ scale: 1 }) };
const cm = { activeMode: 'person', keys: {}, entities: { person: player } };
const golf = new GolfPlay({ scene: new THREE.Scene(), cm, cameraSystem: {}, notice: noop, soundOn: () => false });
golf.start(0);

const o = golf.on;
const camera = new THREE.PerspectiveCamera(62, 1.7, 0.1, 1000);
const radius = 0.0214;
function checkBall(distance) {
  camera.position.copy(golf.ball.position).add(v(0, 0, distance));
  camera.updateMatrixWorld();
  golf.mark(camera);
  assert.equal(golf.ball.geometry.parameters.radius, radius);
  assert.deepEqual(golf.ball.scale.toArray(), [1, 1, 1]);
  assert(golf.ball.position.distanceTo(o.ball) < 1e-6);
  assert(v().setFromMatrixPosition(golf.ball.matrixWorld).distanceTo(o.ball) < 1e-6);
}

// Exercise the actual charge, release and strike, including the first
// frame of flight when the ball and the club still appear together.
for (const height of [390, 768, 1200]) {
  window.innerHeight = height;
  golf.beginHole(0);
  golf.chooseClub(0);
  const contact = GOLF_HEIGHT.tee + radius;
  assert.equal(o.ball.y, contact, 'rests on the tee');
  const tick = (up, frames) => {
    cm.keys.up = up;
    for (let i = 0; i < frames; i++) {
      golf.update(1 / 60);
      checkBall(6.3);
      assert.equal(golf.tracker.visible, false);
    }
  };
  tick(false, 1);
  tick(true, 70);
  tick(false, 17);
  assert.equal(o.phase, 'line');
  tick(true, 1);
  tick(false, 12);
  assert.equal(o.phase, 'flight');
  assert.equal(o.hangTime, 0);
  assert.equal(o.ball.y, contact, 'no jump at impact');
  assert(!golf.contact.visible, 'no ground shading in midair');
  checkBall(25);
  assert(!golf.tracker.visible);
  tick(false, 18);
  assert(o.phi < -2, 'full swing follows through');
  checkBall(13);
  assert(golf.tracker.visible);
  const initial = golf.tracker.material.opacity;
  checkBall(25);
  assert(initial > 0 && initial < golf.tracker.material.opacity);
  assert(golf.tracker.visible);
  assert(golf.tracker.getWorldPosition(v()).distanceTo(o.ball) < 1e-6);
  o.putt = true;
  checkBall(25);
  assert(!golf.tracker.visible);
  o.putt = false;
  o.phase = 'rest';
  checkBall(25);
  assert(!golf.tracker.visible);
}

// Follow a shot through touchdown and resume on the same patch of grass.
o.phase = 'flight';
for (let n = 0; n < 1800 && o.phase === 'flight'; n++) golf.update(1 / 60);
assert.equal(o.phase, 'rest');
const lieHeight = GOLF_HEIGHT[o.lie] + radius;
assert.equal(o.ball.y, lieHeight);
assert(golf.contact.visible);
golf.address();
assert.equal(o.ball.y, lieHeight);

const root = new THREE.Object3D();
const q = new THREE.Quaternion();
let poses = 0;
function checkArm(i, axis) {
  const rig = player.rig;
  const sign = i ? -1 : 1;
  const palm = rig.boneTransform(i ? B.GRIP_R : B.GRIP_L, v(), q);
  const towardIndex = v(-sign, 0, 0).applyQuaternion(q);
  assert(towardIndex.dot(axis) > 0.9999, 'both index fingers should point down the handle');
  const heel = v(sign * 0.05, 0.06, 0)
    .applyQuaternion(q)
    .multiplyScalar(rig.s)
    .add(palm);
  const elbow = rig.boneTransform(i ? B.FOREARM_R : B.FOREARM_L, v(), q);
  const forearm = v(sign * Math.sin(0.14), -Math.cos(0.14), 0)
    .applyQuaternion(q)
    .multiplyScalar(0.255 * rig.s);
  assert(elbow.add(forearm).distanceTo(heel) < 0.001, 'detached wrist');
  assert(forearm.angleTo(palm.clone().sub(heel)) < 1.25, 'wrist folded back');
  const grip = golf.grip.worldToLocal(palm.clone());
  assert(Math.hypot(grip.x, grip.z) < 0.001, 'open space between shaft and hand');
  assert(Math.abs(grip.y + i * 0.079) < 0.001, 'lead hand above trail hand');
  return heel;
}

function sample(phi) {
  golf.pose(phi);
  player.rig.perch(root, player.golf.pose);
  const axis = v(0, -1, 0).applyQuaternion(golf.club.quaternion);
  const left = checkArm(0, axis),
    right = checkArm(1, axis);
  assert(left.distanceTo(right) > 0.1 * player.rig.s, 'wrists crossing');
  for (const toe of [B.TOE_L, B.TOE_R]) {
    const pos = player.rig.boneTransform(toe, v(), q);
    const pivot = root.worldToLocal(pos).divideScalar(player.rig.s);
    assert(Math.abs(pivot.y - 0.02) < 0.001, 'toe height changes during the swing');
    if (toe === B.TOE_R) assert(Math.abs(pivot.x + (o.putt ? 0.17 : 0.22)) < 0.001, 'trail foot sliding');
  }
  poses++;
}

for (const female of [true, false])
  for (const scale of [0.72, 1, 1.18]) {
    player.rig = new PersonRig({ scale, female });
    for (const club of [0, 3, 8])
      for (const aim of [-2.3, 0, 1.36])
        for (const rise of [-0.16, 0, 0.16]) {
          o.putt = club === 8;
          o.aim = aim;
          o.phase = 'address';
          o.phi = 0;
          o.ball.y = GOLF_HEIGHT.rough + rise + radius;
          golf.chooseClub(club);
          root.position.copy(player.position);
          root.rotation.y = player.heading;
          const forward = v(Math.cos(aim), 0, Math.sin(aim));
          const ball = v().copy(o.ball);
          const face = () => golf.head.localToWorld(v(0.009, 0, 0.038));
          assert(ball.clone().sub(face()).dot(forward) > radius, 'addressing the ball');
          o.phase = 'down';
          sample(0);
          assert(face().addScaledVector(forward, radius).distanceTo(ball) < 0.0001, 'face must meet the ball on a slope');
          const [hit] = new THREE.Raycaster(ball, forward.clone().negate()).intersectObject(golf.head);
          assert(hit && Math.abs(hit.distance - radius) < 0.0005, 'the physical clubface must touch the ball');
          const length = golf.shaft.scale.y;
          for (let j = 0; j <= 80; j++) {
            sample(o.putt ? 0.55 - (j * 1.1) / 80 : 2.35 - (j * 4.45) / 80);
            assert.equal(golf.shaft.scale.y, length);
          }
        }
  }
golf.quit();
assert.equal(player.golf, null);
golf.dispose();
console.log('Golf swing passed', poses, 'poses, grip, feet, contact, ball size and tracking.');
