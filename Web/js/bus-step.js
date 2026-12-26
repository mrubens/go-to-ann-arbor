import { MathUtils, Vector3 } from 'three/webgpu';
import { RIDER } from './bus-layout.js';

const { lerp, smoothstep } = MathUtils;
const deck = RIDER.y;
export const stepTime = 2.46;
export const roadFoot = 2.02;
export const deckFoot = 0.304;
// The front doorway ends beside the fare reader. Turn into the aisle
// here, with enough room for a hand between the hip and the pedestal.
export const readerFoot = 0.657;
// Stand close enough to wrap the forward rail, then move through
// the middle of the opening with the second stride.
export const forward = 0.113;
const recenter = (x) => forward * (1 - smoothstep(x, deckFoot, 1.12));

// Test the curb under both the initial footfall and the final stance.
// Reject drops to the road beneath a bridge and blocked thresholds.
export function atDoor(frame, door, floor, world) {
  function landing(offset) {
    const foot = new Vector3(-offset, deck, door).applyMatrix4(frame);
    const rise = foot.y - floor(foot.x, foot.z);
    if (rise < -0.04 || rise > 0.405) return null;
    foot.y -= rise;
    return foot;
  }
  const at = landing(roadFoot),
    lip = landing(1.65);
  return at && lip && world.canStandAt(at) && world.clearAccess(lip, at.x, at.y, at.z, null, true) ? at : null;
}

// Walking speed alone can't tell the gait solver which side of the
// nosing to plant a foot on. Carry a heel clear before lowering the
// shoe, then take weight on that leg while the other passes it.
const strides = [
  [
    [0.42, 0.88, deckFoot, 1.015],
    [1.55, 2.09, 1.015, roadFoot]
  ],
  [
    [0.035, 0.411, deckFoot, 0.76],
    [0.93, 1.5, 0.76, 1.655],
    [2.12, stepTime, 1.655, roadFoot]
  ]
];
const entry = [
  [[0.42, 0.88, readerFoot, 1.015], strides[0][1]],
  [[0.09, 0.407, readerFoot, 0.826], [0.93, 1.5, 0.826, 1.655], strides[1][2]]
];

export function downStep(rig, frame, door, age, floor) {
  return doorway(rig, frame, door, age, floor, false);
}
export function upStep(rig, frame, door, age, floor) {
  return doorway(rig, frame, door, stepTime - age, floor, true);
}

// Mirror the stance and the direction of the heel roll on ascent.
// In either direction the lead sole clears the edge before crossing.
function doorway(rig, frame, door, t, floor, boarding) {
  const m = frame.elements;
  const a = Math.atan2(-m[0], -m[2]);
  const c = Math.cos(a),
    s = Math.sin(a);
  const x = m[12] + door * m[8] + deck * m[4],
    z = m[14] + door * m[10] + deck * m[6];
  const back = (u, v) => m[13] + (door + v) * m[9] + deck * m[5] - u * m[1];
  const inside = boarding
    ? readerFoot + (0.984 - readerFoot) * smoothstep(t, 0.13, 1.16)
    : deckFoot + 0.39 * smoothstep(t, 0.02, 0.73) + 0.29 * smoothstep(t, 0.49, 1.16);
  const body =
    inside + 0.35 * smoothstep(t, 1, 1.63) + 0.416 * smoothstep(t, 1.48, 2.14) + 0.27 * smoothstep(t, 1.89, stepTime);
  const dip = smoothstep(t, 0.93, 1.52);
  const surface = lerp(back(body, 0), floor(x + roadFoot * s, z + roadFoot * c), dip);
  const bias = boarding ? 0 : recenter(body);
  rig.x = x + body * s + bias * c;
  rig.z = z + body * c - bias * s;
  rig.yaw = boarding ? a + Math.PI : a;
  rig.sway = 0.026 * Math.sin(2 * Math.PI * t) * Math.sin((Math.PI * t) / stepTime);
  rig.pelvisY =
    rig.standingHeight(surface) -
    0.013 * (1 - smoothstep(t, 1.5, stepTime)) -
    0.045 * Math.sin((t * Math.PI) / stepTime);
  rig.pelvisTilt = 0.025 + 0.105 * Math.sin((t * Math.PI) / stepTime);
  rig.headTurn = 0.07 * Math.sin(t * 2.5);
  rig.gait = 0.49 * Math.sin((t * Math.PI) / stepTime);
  for (let i = 0; i < 2; i++) {
    const foot = rig.feet[i];
    const steps = boarding ? entry[i] : strides[i];
    let j = 0;
    while (j + 1 < steps.length && t > steps[j][1]) j++;
    const [start, end, from, to] = steps[j];
    const w = MathUtils.clamp((t - start) / (end - start), 0, 1);
    const crossing = from < 1.31 && to > 1.31;
    const f = lerp(from, to, smoothstep(w, 0, crossing ? 0.85 : 1));
    const side = foot.side * 0.074 * rig.s * (boarding ? -1 : 1);
    const shift = side + (boarding ? 0 : recenter(f));
    const baseX = x + shift * c,
      baseZ = z - shift * s;
    const floor0 =
      from < 1.31 ? back(from, side + (boarding ? 0 : recenter(from))) : floor(baseX + from * s, baseZ + from * c);
    const floor1 = to < 1.31 ? back(to, side + (boarding ? 0 : recenter(to))) : floor(baseX + to * s, baseZ + to * c);
    const lifting = Math.sin(w * Math.PI);
    foot.px = baseX + f * s;
    foot.pz = baseZ + f * c;
    foot.py = lerp(floor0, floor1, smoothstep(w, crossing ? 0.52 : 0, 1)) + 0.096 * lifting * lifting;
    foot.contact = 1 - smoothstep(lifting, 0, 0.14);
    foot.groundPitch = foot.toe = 0;
    foot.yaw = rig.yaw + foot.side * 0.08;
    foot.swing = false;
    rig.plant(foot, (boarding ? -0.18 : 0.18) * Math.sin(2 * Math.PI * w) * lifting);
    // As the lower shoe lands, flex the knee still on the bus.
    const dy = Math.sqrt(Math.max(0, (rig.legLength * 0.993) ** 2 - (f - body) ** 2 - 0.001));
    rig.pelvisY = Math.min(rig.pelvisY, foot.ay + 0.04 * rig.s + dy);
  }
  // Come upright relative to the tilted deck as weight transfers
  // to it. Without this the hips jump downhill at the first frame
  // of the aisle walk on a grade.
  if (boarding) {
    const onDeck = 1 - smoothstep(t, 0, 0.83);
    const height = rig.standingHeight(0) - 0.0015;
    rig.pelvisRoll = -Math.asin(m[9]) * onDeck;
    rig.pelvisTilt -= Math.asin(m[1]) * onDeck;
    rig.x += m[4] * height * onDeck;
    rig.z += m[6] * height * onDeck;
    rig.pelvisY = lerp(rig.pelvisY, back(body, 0) + m[5] * height, 1 - smoothstep(t, 0, 0.38));
  }
  rig.solve();
  return body;
}
