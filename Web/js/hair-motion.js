// Follow the back of the skull in world space. A walk, a nod or a
// sudden stop moves the anchor. The loose ends lag in the head's frame.
// Distances are in bind metres so the same motion fits a child or adult.
import { Vector3, Vector4, Quaternion, MathUtils } from 'three/webgpu';

const { clamp } = MathUtils;
const joint = new Vector3(), anchor = new Vector3(), speed = new Vector3();
const impulse = new Vector3(), down = new Vector3(), head = new Quaternion();
const rest = new Vector4(0, 0, 0, 0);

export function hairMotion(rig) {
  const h = rig.hairMotion ??= {
    time: NaN, last: new Vector3(), velocity: new Vector3(), bend: rest.clone(),
    rate: rest.clone(), moving: false
  };
  const now = rig.hairClock ?? rig.time;
  const dt = now - h.time;
  if (dt === 0) return h.bend; // reflection or second view of this pose
  h.time = now;
  rig.headTransform(joint, head);
  anchor.set(0, .115, -.098).multiplyScalar(rig.s).applyQuaternion(head).add(joint);
  const delta = speed.subVectors(anchor, h.last);
  h.last.copy(anchor);
  if (!(dt > 0 && dt <= .12) || delta.lengthSq() > (dt * 14 + .06) ** 2) {
    h.moving = false;
    h.rate.copy(rest);
    return h.bend.copy(rest);
  }

  speed.multiplyScalar(1 / (dt * rig.s));
  head.invert();
  down.set(0, -1, 0).applyQuaternion(head);
  impulse.subVectors(speed, h.velocity).applyQuaternion(head);
  h.velocity.copy(speed);
  speed.applyQuaternion(head);
  const b = h.bend, v = h.rate;
  // Limit the effect of an abrupt pose change or an uneven paving slab.
  // Use the change in velocity directly, so a landing is one impulse.
  if (h.moving) {
    v.x -= clamp(.46 * impulse.x, -.78, .78);
    v.y -= clamp(.21 * impulse.y, -.56, .56);
    v.z -= clamp(.33 * impulse.z, -.68, .68);
  }
  h.moving = true;
  const x = clamp(.13 * down.x - .011 * speed.x, -.05, .05);
  const y = clamp(-.004 * speed.y + .003 * Math.abs(speed.z), -.012, .032);
  const z = clamp(.108 * down.z - .007 * speed.z, -.066, .012);
  // A second, slightly slower response at the tips. Substep to keep the
  // same weight in the swing on a phone and on a high refresh display.
  const steps = Math.ceil(dt * 120), t = dt / steps;
  for (let i = 0; i < steps; ++i) {
    v.x += (160 * (x - b.x) - 12 * v.x) * t;
    v.y += (276 * (y - b.y) - 16 * v.y) * t;
    v.z += (182 * (z - b.z) - 13 * v.z) * t;
    v.w += (210 * (b.x - b.w) - 17 * v.w) * t;
    b.x = clamp(b.x + t * v.x, -.064, .064);
    b.y = clamp(b.y + t * v.y, -.025, .043);
    b.z = clamp(b.z + t * v.z, -.083, .018);
    b.w = clamp(b.w + t * v.w, -.073, .073);
  }
  return b;
}
