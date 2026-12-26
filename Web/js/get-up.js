// Getting up after a tumble. Blend from the actual landing into
// the first push, even if the fall left a knee folded or an arm
// outstretched. All transforms are in world space.
import { Euler, MathUtils, Quaternion, Vector3 } from 'three/webgpu';

const v = () => new Vector3();
const q = () => new Quaternion();
const angles = new Euler(),
  basis = q(),
  first = q(),
  second = q();
const delta = v(),
  a = v(),
  b = v();
const zAngle = (p) => Math.atan2(p.x, p.z);
const pitch = (p) => Math.atan2(p.y, Math.hypot(p.x, p.z));
const orient = (az, el) => basis.setFromEuler(angles.set(-el, az, 0, 'YXZ'));
const lerp = MathUtils.lerp;

function frame(rig, B) {
  const pos = [],
    rot = [];
  for (let i = 0; i <= B.TOE_R; i++) {
    rot.push(q());
    pos.push(rig.boneTransform(i, v(), rot[i]));
  }
  // Hand grips are inactive on the ground. Infer the end of
  // the arm from the forearm just as the skin does.
  pos[B.GRIP_L] = rig.handAt(0, v());
  pos[B.GRIP_R] = rig.handAt(1, v());
  return { pos, rot };
}

export class GroundRecovery {
  constructor(rig, B, time, ground, back) {
    rig.solveRagdoll();
    this.start = frame(rig, B);
    rig.solveDive(time, ground, back);
    this.goal = frame(rig, B);
  }

  pose(rig, B, L, t, ground) {
    const { start, goal } = this;
    const arc = Math.sin(t * Math.PI) * rig.s;
    const pos = (this.pos ??= start.pos.map(v));
    const rot = (this.rot ??= start.rot.map(q));
    // Keep the spine and limb sockets together as the trunk rolls.
    const socket = (parent, i) => {
      rig.jointFrom(parent, i, rot[parent], pos[parent], pos[i]);
      // Contact constraints may have compressed the fallen pose
      // a few mm. Carry that difference out over the roll.
      rig.jointFrom(parent, i, start.rot[parent], start.pos[parent], a);
      pos[i].addScaledVector(a.subVectors(start.pos[i], a), 1 - t);
    };
    const trunk = (i, parent) => {
      rot[i].slerpQuaternions(start.rot[i], goal.rot[i], t);
      if (parent === null) {
        pos[i].lerpVectors(start.pos[i], goal.pos[i], t);
        pos[i].y += arc * 0.014;
      } else socket(parent, i);
      rig.writeBone(i, rot[i], pos[i]);
    };
    trunk(B.PELVIS, null);
    trunk(B.CHEST, B.PELVIS);
    trunk(B.HEAD, B.CHEST);
    rig.pelvisY = pos[B.PELVIS].y;

    // Interpolate the direction of the segment separately from
    // its twist. This keeps the length constant and lets a boot
    // or elbow sweep across the ground without going through it.
    const segment = (i, j, clearance) => {
      a.subVectors(start.pos[j], start.pos[i]);
      b.subVectors(goal.pos[j], goal.pos[i]);
      const az0 = zAngle(a),
        az1 = zAngle(b),
        turn = az1 - az0;
      const az = az0 + Math.atan2(Math.sin(turn), Math.cos(turn)) * t;
      const el0 = pitch(a),
        el1 = pitch(b);
      const len = lerp(a.length(), b.length(), t);
      const floor = Math.min(ground + clearance * rig.s, lerp(start.pos[j].y, goal.pos[j].y, t));
      const lower = Math.asin(MathUtils.clamp((floor - pos[i].y) / Math.max(0.001, len), -1, 1));
      const el = Math.max(lower, lerp(el0, el1, t));
      first.copy(orient(az0, el0)).invert().multiply(start.rot[i]);
      second.copy(orient(az1, el1)).invert().multiply(goal.rot[i]);
      rot[i].slerpQuaternions(first, second, t).premultiply(orient(az, el));
      rig.writeBone(i, rot[i], pos[i]);
      delta.set(0, 0, len).applyQuaternion(basis);
      pos[j].addVectors(pos[i], delta);
    };
    for (let side = 0; side < 2; side++) {
      const arm = L.upperArm[side],
        elbow = L.forearm[side];
      const hip = L.thigh[side],
        knee = L.shin[side],
        foot = L.foot[side],
        toe = L.toe[side];
      socket(B.CHEST, arm);
      socket(B.PELVIS, hip);
      segment(arm, elbow, 0.058);
      segment(elbow, L.grip[side], 0.044);
      segment(hip, knee, 0.065);
      segment(knee, foot, 0.079);
      segment(foot, toe, 0.024);
      rot[toe].slerpQuaternions(start.rot[toe], goal.rot[toe], t);
      rig.writeBone(toe, rot[toe], pos[toe]);
    }
  }
}
