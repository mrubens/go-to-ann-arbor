// Sitters have a sidewalk to return to. Before standing, check both
// the first step off the seat and the way back to that line.
import { MathUtils, Vector3 } from 'three/webgpu';
import { benchPose, stepOut } from './bench-transfer.js';
import { seatFooting } from './seats.js';

const { smoothstep } = MathUtils;
const pivotTime = 0.72;

export function departure(p, access, floor, room) {
  const place = p.seat;
  const chair = place.kind === 'chair';
  // Picnic tables share their collider with the long seats. Bleachers
  // need stairs. Leave those sitters in place while they're in view.
  if (!access || p.homeless || (!chair && (place.kind !== 'bench' || place.y != null))) return null;
  const baseY = place.baseY ?? (place.y == null ? floor(place.x, place.z) : place.y - 0.44);
  const hipY = place.y == null ? 0.47 : place.y - baseY;
  const side = Math.sign(p.dodge * (p.ux * Math.sin(place.yaw) + p.uz * Math.cos(place.yaw))) || p.dir;
  for (const turn of chair ? [-side * 1.7, side * 1.7] : [0]) {
    const yaw = place.yaw + turn,
      s = Math.sin(yaw),
      c = Math.cos(yaw);
    const seat = { ...place, baseY, yaw };
    for (const d of [0.87, 0.73]) {
      const x = seat.x + s * d,
        z = seat.z + c * d;
      const t = (x - p.ax) * p.ux + (z - p.az) * p.uz;
      if (t < 0.25 || t > p.len - 0.25 || !room(x, z, 0.64, false, p)) continue;
      const at = { x, z, y: floor(x, z), heading: yaw };
      if (Math.abs(at.y - baseY) > 0.26 || !access.canStandAt(at)) continue;
      const tx = p.ax + p.ux * t,
        tz = p.az + p.uz * t;
      const y = floor(tx, tz);
      if (
        Math.abs(at.y - y) > 0.26 + 0.15 * Math.hypot(x - tx, z - tz) ||
        !access.clearAccess(at, tx, y, tz, null, true)
      )
        continue;
      const move = riseAt(p, seat, hipY, at, access, floor, turn);
      if (move) return move;
    }
  }
  return null;
}

// A shelter has a separate path to the front door, even when a
// railing or a row of other stops separates it from the sidewalk.
export function riseAt(p, seat, hipY, at, access, floor, turn = 0) {
  const st = { seat, hipY, footOffsets: seatFooting(seat, hipY, floor, p.rig.s) };
  const motion = stepOut(access, st, at);
  if (!motion) return null;
  const actor = { position: new Vector3(), heading: seat.yaw, rig: p.rig };
  return { ...st, actor, motion, turn, pivot: turn ? pivotTime : 0 };
}

// Pivot on the chair before putting weight through the feet. Lead
// with the outside knee and lift the other foot clear of the table.
export function leaveSeat(p, dt) {
  const st = p.departure;
  const { actor } = st;
  const done = exitSeat(st, p.seat, dt);
  p.x = actor.position.x;
  p.z = actor.position.z;
  p.t = (p.x - p.ax) * p.ux + (p.z - p.az) * p.uz;
  p.dodge = (p.x - p.ax) * p.uz - (p.z - p.az) * p.ux;
  return done;
}

export function exitSeat(st, seat, dt) {
  const delay = st.pivot;
  st.motion.leaving = true;
  st.pivot = Math.max(0, delay - dt);
  benchPose(st.actor, st, Math.max(0, dt - delay));
  turnInChair(st, seat);
  return st.motion.t === 0;
}

// At a café table the approach is the reverse of the same step out.
// Turn knees and feet towards the table only once the hips are down.
export function enterSeat(st, seat, dt) {
  const { actor, motion } = st;
  motion.leaving = false;
  const extra = Math.max(0, motion.t + dt - motion.duration);
  benchPose(actor, st, dt);
  st.pivot = Math.min(pivotTime, st.pivot + extra);
  turnInChair(st, seat);
  return st.pivot === pivotTime;
}

function turnInChair(st, seat) {
  if (st.pivot) {
    const { actor, motion, turn } = st;
    const t = 1 - st.pivot / pivotTime;
    const yaw = smoothstep(t, 0, 1);
    actor.heading = seat.yaw + turn * yaw;
    for (let i = 0; i < 2; i++) {
      const leading = turn > 0 ? i === 0 : i === 1;
      const start = leading ? 0 : 0.2;
      const arc = smoothstep(t, start, start + 0.8);
      const lift = Math.sin(Math.PI * arc);
      // Rotate the ankle in the moving hip frame so the other shoe
      // stays where it was until its own lift, then plants once.
      const angle = turn * (arc - yaw);
      const foot = motion.pose.ankles[i],
        u = foot[0],
        v = foot[2] - 0.13 * lift;
      foot[0] = u * Math.cos(angle) + v * Math.sin(angle);
      foot[1] += 0.08 * lift;
      foot[2] = v * Math.cos(angle) - u * Math.sin(angle);
      motion.pose.footTurns[i] = angle;
      motion.pose.contacts[i] = 1 - smoothstep(lift, 0, 0.08);
    }
  }
}
