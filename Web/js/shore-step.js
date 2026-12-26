import { Quaternion, Vector3 } from 'three/webgpu';
import { PERSON_BONES as B } from './pedestrians.js';

// The hands use the forearms during a stroke. The two custom grip
// transforms at the end of a pose are only for holding objects.
const parent = [];
for (const side of ['L', 'R']) {
  parent[B['UPPER_ARM_' + side]] = B.CHEST;
  parent[B['FOREARM_' + side]] = B['UPPER_ARM_' + side];
  parent[B['THIGH_' + side]] = B.PELVIS;
  parent[B['SHIN_' + side]] = B['THIGH_' + side];
  parent[B['FOOT_' + side]] = B['SHIN_' + side];
  parent[B['TOE_' + side]] = B['FOOT_' + side];
}

const turn = new Quaternion(),
  from = new Quaternion(),
  to = new Quaternion();
const neck = new Vector3(),
  origin = new Vector3(),
  joint = new Vector3(),
  up = new Vector3(0, 1, 0);
const rotations = Array.from({ length: parent.length }, () => new Quaternion());
const elbow = [B.FOREARM_L, B.FOREARM_R];
const wrists = [new Vector3(), new Vector3()],
  elbows = [new Vector3(), new Vector3()];

// Capture only at push-off or when the feet touch bottom. Carry the
// starting posture with the changing heading, including on a U-turn
// before the transition has finished.
export function prepareShoreStep(p) {
  const rig = p.rig;
  const swim = !!p.swimming;
  if (swim === !!p.waterPose) return;
  p.waterPose = swim;
  if (
    (!rig.placed && swim && !p.shoreStep) ||
    rig.perched ||
    Math.hypot(rig.x - p.position.x, rig.z - p.position.z) > 0.9 ||
    !rig.pose[7]
  ) {
    p.shoreStep = null;
    p.waterStance = +swim;
    return;
  }
  const head = rig.headTransform(new Vector3(), to);
  const hands = elbow.map((b, i) => ({
    wrist: rig.handAt(i, new Vector3()).sub(head),
    elbow: rig.boneTransform(b, new Vector3(), to).sub(head)
  }));
  head.x -= rig.x;
  head.z -= rig.z;
  p.shoreStep = {
    rig,
    head,
    hands,
    yaw: rig.yaw,
    weight: p.waterStance ?? +!swim,
    pose: rig.pose.slice(0, parent.length * 8),
    t: 0,
    duration: swim ? (p.verticalVel < -3 ? 0.21 : 0.48) : 0.56
  };
}

// The neck slides forward to skim the surface, then rises as the
// swimmer steps up. Blending joint translations directly would shrink
// the spine and legs. Rebuild them from their rotations and bind lengths.
export function finishShoreStep(p, dt) {
  const step = p.shoreStep;
  if (!step) return;
  step.t += dt / step.duration;
  const rig = p.rig;
  if (step.t >= 1 || rig !== step.rig || (p.jumping && !p.swimming)) {
    p.waterStance = +!!p.swimming;
    p.shoreStep = null;
    return;
  }
  const k = step.t * step.t * (3 - 2 * step.t);
  p.waterStance = step.weight + (+!!p.swimming - step.weight) * k;
  rig.glide *= p.waterStance;
  turn.setFromAxisAngle(up, p.heading - step.yaw);
  for (let b = 0; b < parent.length; b++) {
    if (b >= B.UPPER_ARM_L && b <= B.FOREARM_R) continue;
    from.fromArray(step.pose, b * 8).premultiply(turn);
    rotations[b].slerpQuaternions(from, to.fromArray(rig.pose, b * 8), k);
  }
  origin.copy(step.head).applyQuaternion(turn);
  origin.x += p.position.x;
  origin.z += p.position.z;
  // Shoulder rotation can cross 180 degrees as the hands sweep around.
  // Guide each wrist and elbow continuously in the swimmer's frame so
  // an arm never snaps round the other way through the water.
  rig.headTransform(neck, to);
  for (let i = 0; i < 2; i++) {
    rig
      .handAt(i, wrists[i])
      .sub(neck)
      .lerp(joint.copy(step.hands[i].wrist).applyQuaternion(turn), 1 - k);
    rig
      .boneTransform(elbow[i], elbows[i], to)
      .sub(neck)
      .lerp(joint.copy(step.hands[i].elbow).applyQuaternion(turn), 1 - k);
    joint.set((i === 0 ? 1 : -1) * 0.42 * k * (1 - k), 0, 0).applyQuaternion(rotations[B.CHEST]);
    wrists[i].addScaledVector(joint, 0.55);
    elbows[i].add(joint);
  }
  neck.lerp(origin, 1 - k);
  rig.writeBone(B.HEAD, rotations[B.HEAD], neck);
  rig.jointFrom(B.HEAD, B.CHEST, rotations[B.CHEST], neck, origin);
  rig.writeBone(B.CHEST, rotations[B.CHEST], origin);
  rig.jointFrom(B.CHEST, B.PELVIS, rotations[B.PELVIS], origin, joint);
  rig.writeBone(B.PELVIS, rotations[B.PELVIS], joint);
  for (let i = 0; i < 2; i++) rig.reachHand(i, wrists[i].add(neck), 1, null, 0, 0, elbows[i].add(neck));
  for (let b = B.THIGH_L; b < parent.length; b++) {
    const a = parent[b];
    rig.boneTransform(a, origin, to);
    rig.writeBone(b, rotations[b], rig.jointFrom(a, b, rotations[a], origin, joint));
  }
  if (rig.soleFloor) {
    plantFoot(rig, 0, B.FOOT_L);
    plantFoot(rig, 1, B.FOOT_R);
  }
}

// An ankle can reach the sloping bed a few frames before the body
// finishes standing. Bend the knee at contact instead of burying the
// boot. Keep its toe pitch and the current direction of the knee.
const hip = new Vector3(),
  knee = new Vector3(),
  ankle = new Vector3();
const sole = new Vector3(),
  axis = new Vector3();
function plantFoot(rig, i, foot) {
  const ground = rig.soleFloor;
  rig.boneTransform(foot, ankle, to);
  let lift = 0;
  for (const z of [-0.06, 0.045, 0.18]) {
    sole.set(0, -0.078, z).multiplyScalar(rig.s).applyQuaternion(to).add(ankle);
    lift = Math.max(lift, ground(sole.x, sole.z) - sole.y);
  }
  if (lift <= 0) return;
  const shin = parent[foot];
  rig.boneTransform(shin, knee, to);
  rig.boneTransform(parent[shin], hip, to);
  // Keep the bend plane of the two blended leg bones.
  axis.subVectors(ankle, hip).normalize();
  knee.sub(hip);
  knee.addScaledVector(axis, -axis.dot(knee));
  if (knee.lengthSq() < 0.0001) knee.set(Math.sin(rig.yaw), 0, Math.cos(rig.yaw));
  ankle.y += Math.min(lift, 0.35 * rig.s);
  const reached = rig.solveLeg(i, hip, ankle, rig.yaw, knee.normalize());
  rig.writeBone(foot, rotations[foot], reached);
  const toe = foot + 1;
  rig.writeBone(toe, rotations[toe], rig.jointFrom(foot, toe, rotations[foot], reached, joint));
}

export function leaveShore(p) {
  p.waterStance = 0;
  p.waterPose = false;
  p.shoreStep = null;
}
