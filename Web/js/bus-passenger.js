import { Matrix4, Object3D } from 'three/webgpu';
import { RIDER, CORD, reachCord, graspCord, pullCord } from './bus-layout.js';

// One window seat in both views, with or without a dog in the aisle seat.
// Local +X points to the driver's side. Knees, soles and wrists stay put
// while shoulders yield to a bend or come forward under braking.
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export class BusPassenger {
  constructor() {
    this.root = new Object3D();
    this.root.matrixAutoUpdate = false;
    this.seat = new Matrix4().makeTranslation(RIDER.x + 0.057, RIDER.y, RIDER.z);
    this.head = [0, 0];
    this.hip = [0, 0.457, -0.036];
    this.shoulder = [0, 0.997, -0.087];
    this.foot = [0.132, 0.073, 0.486];
    this.hands = [
      [0.125, 0.604, 0.241],
      [-0.139, 0.606, 0.256]
    ];
    this.seatKnees = true;
    this.twist = this.lean = this.brake = this.t = 0;
    this.acc = this.bend = this.speed = 0;
    this.call = this.rang = null;
    this.stopped = true;
    this.scale = 1;
  }

  step(frame, dt, yaw, pitch, inside, scale = 1) {
    if (this.scale !== scale) {
      // The seat stays put. A shorter rider's feet hang clear of
      // the floor and their palms rest closer to their hips.
      this.scale = scale;
      this.foot[0] = 0.132 * scale;
      this.foot[1] = 0.073 + 0.4 * Math.max(0, 1 - scale);
      this.foot[2] = 0.486 * scale;
      this.hands[0][0] = 0.125 * scale;
      this.hands[0][2] = 0.241 * scale;
    }
    const t = this.call?.age ?? 1;
    const reach = reachCord(t),
      right = this.hands[1];
    const targetX = CORD.x - this.seat.elements[12];
    right[0] = -0.139 * scale * (1 - reach) + targetX * reach;
    right[1] = 0.606 * (1 - reach) + (CORD.y - RIDER.y - pullCord(t)) * reach;
    right[2] = 0.256 * scale * (1 - reach) + (CORD.z - RIDER.z) * reach + 0.29 * reach * (1 - reach);
    this.grasp = graspCord(t);
    this.chime = !!this.call && this.rang !== this.call && t >= CORD.ring;
    if (this.chime) this.rang = this.call;
    this.root.matrix.multiplyMatrices(frame, this.seat);
    this.root.matrixWorldNeedsUpdate = true;
    this.t += dt;
    const settle = 1 - Math.exp(-dt * 6);
    this.brake += (clamp(-this.acc * 0.016, -0.025, 0.067) - this.brake) * settle;
    this.lean += (clamp(this.bend * 0.047, -0.08, 0.08) - this.lean) * settle;
    // A shorter rider comes off the seat back to reach the cord.
    const stretch = reach * clamp((1 - scale) / 0.24, 0, 1);
    this.shoulder[2] = -0.087 + this.brake + 0.004 * Math.sin(2.8 * this.t) + stretch * 0.123;
    const glance = -0.46 + 0.52 * Math.sin(this.t * 0.78) + 0.12 * Math.sin(this.t * 1.71);
    const target = inside ? Math.atan2(Math.sin(yaw), Math.cos(yaw)) : glance * (1 - reach) - 0.98 * reach;
    this.twist += (clamp(target * 0.21, -0.28, 0.28) * (1 - reach) - this.twist) * settle;
    const nod = inside ? clamp(pitch * 0.77, -0.22, 0.55) : 0.03 + 0.051 * Math.cos(this.t * 1.34);
    this.head[0] += (clamp(target, -1.23, 1.23) - this.head[0]) * (1 - Math.exp(-dt * 10));
    this.head[1] += (nod - this.head[1]) * settle;
  }
}
