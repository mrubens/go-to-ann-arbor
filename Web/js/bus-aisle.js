// A rider walks in coach coordinates once both shoes are on board.
// A stop, a turn or a hill then changes the pose as a whole without
// feeding the speed of the coach into the gait solver.
import { CatmullRomCurve3, MathUtils, Vector3, Matrix4 } from 'three/webgpu';
import { readerFoot, deckFoot, forward } from './bus-step.js';
import { BUS_DOORS, RIDER, READER } from './bus-layout.js';

const { smoothstep, clamp } = MathUtils;
const curve = (points) => new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, RIDER.y, z)));
const front = curve([
  [-readerFoot, BUS_DOORS[0]],
  [-0.528, 4.68],
  [-0.349, 4.363],
  [-0.217, 4.096],
  [-0.05, 3.642],
  [-0.03, 2.925],
  [-0.03, 2.007]
]);
const rear = curve([
  [-0.03, 2.007],
  [0, 1.69],
  [0, 0.09],
  [0, -0.793],
  [-0.07, -1.185],
  [-deckFoot, BUS_DOORS[1] + forward]
]);
const floor = () => RIDER.y;
const at = new Vector3(),
  forwardPoint = new Vector3(),
  hand = new Vector3(),
  up = new Vector3(0, 1, 0);

const across = new Vector3(),
  wrist = new Vector3(),
  pinch = new Vector3();
const angle = 0.31,
  alongWrist = Math.sqrt(1 - angle * angle);

// U-M riders swipe a yellow card on TheRide. Lift the lower edge clear
// before bringing it down between the guides, then withdraw it in reverse.
function swipe(rider, t, reach) {
  const rig = rider.p.rig;
  const z = READER.z + 0.109 - 0.218 * smoothstep(t, 0.48, 0.76);
  const lift = 1 - smoothstep(t, 0.325, 0.47) * (1 - smoothstep(t, 0.77, 0.94));
  const pass = (rider.pass ??= new Matrix4());
  pass.makeRotationZ(-1.19 * (1 - reach));
  // The thumb and middle fingertip meet on opposite faces. Roll
  // the card with them on the way to and from the coat pocket.
  across.set(angle, 0, -alongWrist).applyMatrix4(pass);
  wrist.set(-alongWrist, 0, -angle).applyMatrix4(pass);
  pinch.set(0.0115 * rig.s, -0.027 - 0.02 * rig.s, -0.034 * rig.s).applyMatrix4(pass);
  hand.set(READER.x, READER.y + 0.029 + 0.077 * lift, z).sub(pinch);
  rig.reachHand(1, hand, reach, across, 0.035, 0, null, wrist);
  pass.setPosition(rig.handAt(1, hand).add(pinch));
}

function along(rig, aisle, dt, t, duration) {
  // Ease into the first stride and out of the last one. Keep a steady
  // pace in the middle. Look a little ahead when rounding the reader.
  const r = 0.47;
  const run = clamp(t, 0, duration);
  const u =
    (run < r
      ? (0.5 * run * run) / r
      : run <= duration - r
        ? run - r * 0.5
        : duration - r - (0.5 * (duration - run) ** 2) / r) /
    (duration - r);
  aisle.getPointAt(u, at);
  aisle.getTangentAt(clamp(u + 0.049, 0, 1), forwardPoint);
  const yaw = Math.PI + Math.atan2(-forwardPoint.x, -forwardPoint.z);
  const heading =
    aisle === front
      ? Math.PI * 0.5 + (yaw - Math.PI * 0.5) * smoothstep(t, -0.08, 0.58)
      : yaw + (1.5 * Math.PI - yaw) * smoothstep(t, duration - 0.69, duration);
  rig.update(dt, at.x, at.z, heading, floor);
}

export function aisleWalk(rider, bus, dt) {
  const rig = rider.p.rig;
  if (!rider.inside) {
    rider.inside = true;
    rider.aisleTime = 0;
    rig.reset(-readerFoot, BUS_DOORS[0], Math.PI * 0.5, floor);
  }
  const pause = bus.um ? 0.18 : 1.16;
  const t = (rider.aisleTime += dt);
  const walk = t - pause;
  if (!rider.toRear && walk > 3.45 && !bus.standee && !bus.dwellUntil) rider.toRear = t;
  const left = rider.toRear ? t - rider.toRear : 0;
  const reach = bus.um ? 0 : smoothstep(t, 0, 0.36) * (1 - smoothstep(t, 0.88, 1.16));
  rig.counterLean = (0.1 + smoothstep(rig.s, 0.94, 1.08) * 0.16) * reach;
  rig.lookAround(dt, 0, 0.35 * (1 - smoothstep(walk, -0.35, 0.34)));
  if (rider.toRear) along(rig, rear, dt, left, 3.72);
  else along(rig, front, dt, walk, 3.06);
  if (reach) swipe(rider, t, reach);
  else rider.pass = null;
  rig.counterLean = 0;
  const grip = smoothstep(walk, 2.36, 3.1) * (1 - smoothstep(left, 0, 0.37));
  if (grip > 0) rig.reachHand(0, hand.set(-0.434, RIDER.y + 1.31 * rig.s, 1.526), grip, up, 0.4, 1 - grip);
  if (left > 3.14) {
    const hold = smoothstep(left, 3.14, 3.8);
    rig.reachHand(0, hand.set(-0.434, RIDER.y + 1.31 * rig.s, -0.882), hold, up, 0.4, 1 - hold);
  }
  return left >= 4.12;
}
