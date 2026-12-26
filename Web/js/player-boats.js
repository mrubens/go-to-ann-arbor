// The player's boat as a canoe or a rowboat taken off a dock (boat-docks.js), or a river tube taken over from a tuber
// (river-people.js), worn in place of the kayak (controllers.js dressBoat). Each hull is shaped as the ones tied up at
// the docks are, finer, with its gunwale and seats; the canoe has a single-bladed paddle, the rowboat a pair of oars in
// their oarlocks, and the tube nothing but the rider's hands.
//
// `stroke` moves each one's blades (or hands) for a moment of paddling, rowing or hand-paddling: it poses what's held,
// sets the paddler's hands (k.hands, in `root`'s space) and says how much of it is in the water (wet), how far the boat
// rolls with it, and where a blade went in or came out, for the ripples (updateKayak in controllers.js does the rest).
// FEEL says how each one goes against the kayak's: its push and drag, how it turns and rolls, and its length.
import * as THREE from 'three/webgpu';
import { BOATS, FLOOR } from './boat-docks.js';
import { mesh } from './watercraft.js';
import { openHull, cross, upright } from './open-hulls.js';
import { riverTube, TUBE_SEAT } from './river-tube.js';

const TAU = Math.PI * 2;
const ease = (t) => t * t * (3 - 2 * t);
const frac = (a) => ((a / TAU) % 1 + 1) % 1;

// How each goes, against the kayak's own (controllers.js updateKayak): `pull` a blade's push, `drag2`/`drag1` the
// hull's drag with the square of its speed and with it, `turn` how quickly it comes round, `half` how far its ends
// reach from its middle (for the water under them), `roll` how far the stroke rocks it and `wobble` how far it rocks
// by itself, `lean` into a turn, `rate` its strokes a second
export const FEEL = {
  // longer and finer than the kayak: a little quicker on, slower to turn, and tippier
  canoe: { pull: 7.6, drag2: 0.085, drag1: 0.08, turn: 0.78, half: 2.2, roll: 0.07, wobble: 0.022, lean: 0.1, rate: 0.6 },
  // broad and heavy, rowed: slower, steady, and it turns on the spot with one oar pulling and the other backing
  rowboat: { pull: 3.5, drag2: 0.2, drag1: 0.16, turn: 0.72, half: 1.75, roll: 0.012, wobble: 0.006, lean: 0.03, rate: 0.45 },
  // a float: the current takes it, the hands hardly move it, and it turns about as it goes
  tube: { pull: 1.1, drag2: 0.9, drag1: 0.7, turn: 0.5, half: 0.45, roll: 0.02, wobble: 0.012, lean: 0, rate: 0.8 }
};
export const OPEN_BOATS = Object.keys(FEEL);

// the canoe's paddle: its T-grip at the origin, the shaft down -y and the blade at its foot, flat across z
function canoePaddleGeometry(b) {
  const blade = new THREE.Shape();
  blade.moveTo(-0.018, -0.95);
  blade.bezierCurveTo(-0.07, -1.0, -0.095, -1.06, -0.095, -1.16);
  blade.lineTo(-0.095, -1.38);
  blade.bezierCurveTo(-0.095, -1.46, -0.05, -1.5, 0, -1.5);
  blade.bezierCurveTo(0.05, -1.5, 0.095, -1.46, 0.095, -1.38);
  blade.lineTo(0.095, -1.16);
  blade.bezierCurveTo(0.095, -1.06, 0.07, -1.0, 0.018, -0.95);
  blade.closePath();
  b.add(new THREE.CylinderGeometry(0.016, 0.018, 0.992, 12).translate(0, -0.496, 0), 0xc99857, upright);
  b.add(new THREE.CapsuleGeometry(0.02, 0.088, 4, 10).rotateZ(Math.PI / 2), 0x814726, cross);
  b.add(
    new THREE.ExtrudeGeometry(blade, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.004,
      bevelSegments: 2,
      curveSegments: 10
    }).translate(0, 0, -0.004),
    0xbf854c,
    upright
  );
  for (const d of [-1, 1]) {
    b.box(0.017, 0.477, 0.002, 0, -1.219, d * 0.008, 0x8b4e27, upright);
    for (const s of [-1, 1]) b.box(0.004, 0.432, 0.002, s * 0.038, -1.239, d * 0.008, 0xdcae77, upright);
  }
  b.add(new THREE.CylinderGeometry(0.021, 0.025, 0.027, 12).translate(0, -0.949, 0), 0x7c4429, upright);
}

// an oar from its oarlock: the shaft out along +x, its handle inboard (-x) and its blade outboard, square across z
const OAR_IN = 0.53,
  OAR_BLADE = 1.72; // the handle's grip, the blade's middle, from the oarlock
function oarGeometry(b) {
  const blade = new THREE.Shape();
  blade.moveTo(1.305, -0.022);
  blade.bezierCurveTo(1.45, -0.075, 1.55, -0.085, 1.7, -0.085);
  blade.lineTo(1.98, -0.08);
  blade.bezierCurveTo(2.02, -0.08, 2.03, -0.05, 2.03, 0);
  blade.bezierCurveTo(2.03, 0.05, 2.02, 0.08, 1.98, 0.08);
  blade.lineTo(1.7, 0.085);
  blade.bezierCurveTo(1.55, 0.085, 1.45, 0.075, 1.305, 0.022);
  blade.closePath();
  const shaft = (a, b0, r, s, hex, finish = cross) =>
    b.add(
      new THREE.CylinderGeometry(r, s, b0 - a, 12).rotateZ(Math.PI / 2).translate((a + b0) * 0.5, 0, 0),
      hex,
      finish
    );
  shaft(-OAR_IN + 0.079, 1.345, 0.023, 0.019, 0xd4a15f);
  shaft(-OAR_IN - 0.1, -OAR_IN + 0.08, 0.018, 0.018, 0x97602f);
  // The leather sleeve turns in the rowlock when the oar is feathered.
  shaft(-0.087, 0.124, 0.028, 0.028, 0x673d2c, { rough: 0.72 });
  for (const x of [-0.081, -0.068, 0.092, 0.105]) shaft(x, x + 0.006, 0.03, 0.03, 0xb99264, { rough: 0.64 });
  shaft(-0.085, -0.071, 0.042, 0.042, 0x39281f);
  b.add(
    new THREE.ExtrudeGeometry(blade, {
      depth: 0.01,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.004,
      bevelSegments: 2,
      curveSegments: 8
    }).translate(0, 0, -0.005),
    0xb78149,
    cross
  );
  for (const d of [-1, 1]) {
    b.box(0.56, 0.014, 0.002, 1.64, 0, d * 0.009, 0x835434, cross);
    b.box(0.024, 0.16, 0.002, 1.927, 0, d * 0.01, 0x17364a);
    b.box(0.009, 0.16, 0.002, 1.895, 0, d * 0.01, 0xeed6ac);
  }
}

function oarlockGeometry(b) {
  const metal = { rough: 0.26, metal: 0.78 };
  b.add(new THREE.CylinderGeometry(0.014, 0.019, 0.169, 10).translate(0, 0.064, 0), 0x919392, metal);
  b.add(new THREE.CylinderGeometry(0.026, 0.031, 0.046, 10).translate(0, 0.019, 0), 0xc3c5c4, metal);
  b.add(
    new THREE.TorusGeometry(0.036, 0.008, 6, 16, Math.PI)
      .rotateZ(Math.PI)
      .rotateY(Math.PI / 2)
      .translate(0, 0.18, 0),
    0xc9cacc,
    metal
  );
  for (const d of [-1, 1]) b.tube([0, 0.18, d * 0.036], [0, 0.216, d * 0.039], 0.008, 0xc9cacc, metal);
}

// Builds the player's `kind` of open boat: its group (to add under the kayak's tilt pivot), what the paddler is posed
// on (`root`, with `seat` in its space), and its stroke
export function buildOpenBoat(kind) {
  const group = new THREE.Group();
  group.name = `Player${kind[0].toUpperCase()}${kind.slice(1)}`;
  const shadowed = () =>
    group.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true;
    });
  if (kind === 'tube') return buildTube(group, shadowed);
  const b = BOATS[kind];
  // (its waterline as the docks' boats float, a little up its sides)
  group.position.y = -0.04;
  const { hull, mat, recolor } = openHull(kind, b);
  group.add(hull);
  const seatY = b.H * 0.4 + 0.02;
  const boat = {
    group,
    hull,
    kind,
    floor: FLOOR,
    grips: [new THREE.Vector3(1, 0, 0), new THREE.Vector3(1, 0, 0)],
    release: [0, 0],
    recolor
  };
  if (kind === 'canoe') {
    // the paddler on the stern seat, the paddle in both hands
    const paddle = mesh(canoePaddleGeometry, 'Canoe paddle', mat);
    group.add(paddle);
    boat.blades = [{ object: paddle, tip: new THREE.Vector3(0, -1.465, 0) }];
    Object.assign(boat, { root: group, seat: new THREE.Vector3(0, seatY, -b.L * 0.55 + 0.04), paddle });
    boat.stroke = (k, dt, throttle, turn, effort, sprint, ripple) =>
      canoeStroke(boat, k, dt, throttle, turn, effort, sprint, ripple);
  } else {
    // the rower on the middle bench facing the stern, the oars in their locks just aft of them
    const rower = new THREE.Object3D();
    rower.rotation.y = Math.PI;
    group.add(rower);
    const lockZ = 0.398,
      t = lockZ / b.L;
    const lockX = b.B * Math.sqrt(1 - t * t) * (1 - 0.6 * t * t),
      lockY = b.H * 0.55 + 0.08 * t ** 3;
    const oars = [],
      locks = [],
      pins = [];
    for (const s of [1, -1]) {
      const lock = mesh(oarlockGeometry, 'Rowlock', mat);
      lock.position.set(s * lockX, lockY, lockZ);
      rower.add(lock);
      pins.push(lock);
      const oar = mesh(oarGeometry, 'Rowing oar', mat);
      oar.position.set(s * lockX, lockY + 0.183, lockZ);
      rower.add(oar);
      oars.push(oar);
      locks.push(oar.position);
    }
    boat.blades = oars.map((object) => ({ object, tip: new THREE.Vector3(1.96, 0, 0) }));
    Object.assign(boat, { root: rower, seat: new THREE.Vector3(0, seatY, 0.04), oars, locks, pins });
    boat.stroke = (k, dt, throttle, turn, effort, sprint, ripple) =>
      rowStroke(boat, k, dt, throttle, turn, effort, sprint, ripple);
  }
  shadowed();
  return boat;
}

// a river tube: a fat black ring with its valve, the rider down in the hole with their legs over the front
function buildTube(group, shadowed) {
  const { ring, recolor } = riverTube();
  group.add(ring);
  shadowed();
  const boat = { group, hull: ring, kind: 'tube', root: group, seat: TUBE_SEAT, recolor };
  boat.stroke = (k, dt, throttle, turn, effort, sprint, ripple) => tubeStroke(k, dt, throttle, turn, ripple);
  return boat;
}

// The canoe's stroke: on one side at a time, the blade put in up by the paddler's knees, drawn back to the hip and
// out, then carried forward again just over the water, turned flat. Going straight they change sides every few
// strokes; turning, they paddle on the side that brings the bow round. A stroke on one side swings the bow a little
// the other way (`yawKick`), most of it held by the J at the end of each stroke.
const DOWN = new THREE.Vector3(0, -1, 0),
  qa = new THREE.Quaternion(),
  qb = new THREE.Quaternion();
const Y = new THREE.Vector3(0, 1, 0),
  dir = new THREE.Vector3();
const clamp = (n) => Math.max(0, Math.min(1, n));
const bar = new THREE.Vector3();

// At the end of a run of strokes, carry the blade forward over the
// bow. Take the T with the shaft hand while the free hand reaches
// around to the other side. Keep one hand on the wood throughout.
function changeHands(boat, k, phase, scale) {
  const high = k.side > 0 ? 1 : 0;
  const low = 1 - high;
  const slide = 1 - ease(clamp((phase - 0.19) / 0.42));
  const take = ease(clamp((phase - 0.38) / 0.51));
  const lift = phase >= 0.87 ? 0 : Math.sin(Math.PI * clamp((phase - 0.17) / 0.7));
  const spread = scale * (0.447 - 0.15 * Math.sin(Math.PI * phase));
  k.hands[high].copy(boat.paddle.position).addScaledVector(dir, slide * spread);
  k.hands[low].copy(boat.paddle.position).addScaledVector(dir, take * spread);
  k.hands[low].x += k.side * 0.185 * lift * scale;
  k.hands[low].y -= 0.122 * lift * scale;
  bar.set(1, 0, 0).applyQuaternion(boat.paddle.quaternion);
  boat.grips[high]
    .copy(bar)
    .multiplyScalar(1 - slide)
    .addScaledVector(dir, -k.side * slide);
  boat.grips[low]
    .copy(bar)
    .multiplyScalar(1 - take)
    .addScaledVector(dir, k.side * take);
  boat.release[high] = 0;
  boat.release[low] = lift;
}

function canoeStroke(boat, k, dt, throttle, turn, effort, sprint, ripple) {
  const seat = boat.seat,
    scale = k.paddlerRig?.s ?? 1;
  k.side ??= -1;
  k.sideBlend ??= k.side;
  k.onSide ??= 0;
  k.strokeAmp += ((effort > 0.05 ? 1 : 0) - k.strokeAmp) * Math.min(1, dt * 4);
  const was = frac(k.stroke);
  const rate = FEEL.canoe.rate * (0.6 + 0.4 * effort) * (1 + 0.3 * sprint);
  if (effort > 0.05) k.stroke += dt * TAU * rate * (throttle < 0 ? -1 : 1);
  const u = frac(k.stroke);
  const want = turn > 0.3 ? -1 : turn < -0.3 ? 1 : k.onSide >= 6 ? -k.side : k.side;
  const recovery = throttle < 0 ? u > 0.9 : u >= 0.5 && u < 0.6;
  if (k.side === k.sideBlend && want !== k.side && recovery && effort > 0.05) {
    k.side = want;
    k.onSide = 0;
  }
  const side = k.side;
  const step = dt * Math.max(3, 4.8 * rate);
  k.sideBlend += Math.sign(side - k.sideBlend) * Math.min(Math.abs(side - k.sideBlend), step);
  const phase = (1 + k.sideBlend * side) * 0.5;
  const sweep = side * (2 * ease(phase) - 1);
  const pass = 1 - sweep * sweep;
  const amp = k.strokeAmp;
  const along = Math.cos(TAU * u) * amp;
  const beat = Math.sin(TAU * u);
  const wet = clamp(beat * 2.4) * amp * (1 - pass);
  const lift = Math.max(0, -beat) * amp;

  // Solve from the top hand to a fixed-length blade. Raise the edge
  // on the recovery and keep it above the gunwales when changing sides.
  const t = boat.paddle.position;
  const rest = 1 - amp;
  t.set(
    (0.076 + 0.044 * rest) * sweep * scale,
    seat.y + (0.76 - 0.073 * wet + 0.014 * lift - 0.146 * pass - 0.27 * rest) * scale,
    seat.z + (0.422 + 0.044 * along - 0.028 * pass) * scale
  );
  const tip = 0.074 - 0.408 * wet + 0.215 * lift + 0.146 * rest + 0.191 * pass;
  const down = THREE.MathUtils.clamp((t.y - tip) / 1.5, -0.9, 0.9);
  const flat = Math.sqrt(1 - down * down);
  const yaw = Math.acos((0.23 * along - 0.035) / flat) * sweep;
  dir.set(Math.sin(yaw) * flat, -down, Math.cos(yaw) * flat);
  qa.setFromUnitVectors(DOWN, dir);
  boat.paddle.quaternion.copy(qa.multiply(qb.setFromAxisAngle(Y, lift * 1.23 * sweep)));
  changeHands(boat, k, phase, scale);
  k.twist = sweep * (0.09 - 0.205 * along) * amp;
  boat.pitch = 0.165 + 0.073 * along + 0.17 * pass;

  const into = throttle >= 0 ? was > 0.9 && u < 0.1 : was >= 0.5 && u < 0.5;
  const outOf = throttle >= 0 ? was < 0.5 && u >= 0.5 : was < 0.1 && u > 0.9;
  if (effort > 0.05 && (into || outOf)) {
    if (into) {
      k.strokes++;
      k.onSide++;
      k.strokeSide = side;
    }
    ripple(t.x + dir.x * 1.45, t.z + dir.z * 1.45, into ? 1 : 0.6);
  }
  k.yawKick = -side * wet * 0.32 * Math.sign(throttle || 1);
  return { wet, roll: side * wet * 0.84 };
}

const basisX = new THREE.Vector3(),
  basisY = new THREE.Vector3(),
  basisZ = new THREE.Vector3(),
  m4 = new THREE.Matrix4(),
  UP = new THREE.Vector3(0, 1, 0),
  AX = new THREE.Vector3(1, 0, 0);
function rowStroke(boat, k, dt, throttle, turn, effort, sprint, ripple) {
  k.oar ??= [0, 0];
  k.oarAmp ??= [0, 0];
  let wet = 0;
  // (side 0 the oar on the rower's left, the boat's starboard: it pulls the bow round to the left)
  const drive = [1, -1].map((s) => Math.max(-1, Math.min(1, throttle + s * turn * 0.85)));
  k.strokeAmp += ((effort > 0.05 ? 1 : 0) - k.strokeAmp) * Math.min(1, dt * 3);
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1,
      d = drive[i],
      was = frac(k.oar[i]);
    k.oarAmp[i] += ((Math.abs(d) > 0.05 ? 1 : 0) - k.oarAmp[i]) * Math.min(1, dt * 3);
    if (Math.abs(d) > 0.05)
      k.oar[i] += dt * TAU * FEEL.rowboat.rate * (0.6 + 0.4 * Math.abs(d)) * (1 + 0.25 * sprint) * Math.sign(d);
    const u = frac(k.oar[i]),
      amp = k.oarAmp[i];
    let a,
      w = 0,
      lift;
    if (u < 0.5) {
      const f = u / 0.5;
      a = 0.52 - 0.87 * ease(f);
      w = Math.min(1, Math.sin(Math.PI * f) * 2.6) * amp;
      lift = 0;
    } else {
      const f = (u - 0.5) / 0.5;
      a = -0.35 + 0.87 * ease(f);
      lift = Math.sin(Math.PI * f);
    }
    // at rest the oars lie out level, blades just off the water
    a = a * amp + 0.15 * (1 - amp);
    const pitch = -0.158 - 0.168 * w + 0.028 * lift * amp;
    const feather =
      (Math.PI / 2) * (1 - w) * (u < 0.5 ? 1 - Math.min(1, Math.sin((Math.PI * u) / 0.5) * 4) : 1) * (0.4 + 0.6 * amp);
    // the oar's way out from its lock, in the rower's space (their faces to +z: a blade at the catch is toward the bow)
    basisX.set(s * Math.cos(a) * Math.cos(pitch), Math.sin(pitch), -Math.sin(a) * Math.cos(pitch));
    basisY.copy(UP).addScaledVector(basisX, -basisX.dot(UP)).normalize();
    basisZ.crossVectors(basisX, basisY);
    const oar = boat.oars[i];
    oar.quaternion
      .setFromRotationMatrix(m4.makeBasis(basisX, basisY, basisZ))
      .multiply(qb.setFromAxisAngle(AX, feather));
    boat.pins[i].rotation.y = s * a;
    boat.grips[i].copy(basisX).multiplyScalar(s);
    k.hands[i].copy(boat.locks[i]).addScaledVector(basisX, -OAR_IN);
    wet += w / 2;
    // the blade in and out (the boat's own space is the rower's turned round)
    const bx = -(boat.locks[i].x + basisX.x * OAR_BLADE),
      bz = -(boat.locks[i].z + basisX.z * OAR_BLADE);
    const into = Math.abs(d) > 0.05 && (d > 0 ? was > 0.9 && u < 0.1 : was >= 0.5 && u < 0.5);
    const outOf = Math.abs(d) > 0.05 && (d > 0 ? was < 0.5 && u >= 0.5 : was < 0.1 && u > 0.9);
    if (into) {
      ripple(bx, bz, 0.9);
      if (i === 0 || Math.abs(drive[0]) <= 0.05) {
        k.strokes++;
        k.strokeSide = 0;
      }
    } else if (outOf) ripple(bx, bz, 0.5);
  }
  // pulling together, the oars keep time
  if (Math.sign(drive[0]) === Math.sign(drive[1]) && Math.abs(drive[0] - drive[1]) < 0.2) {
    const gap = Math.atan2(Math.sin(k.oar[0] - k.oar[1]), Math.cos(k.oar[0] - k.oar[1]));
    k.oar[1] += gap * Math.min(1, dt * 3);
  }
  // Hinge from the hips as the handles go out, then lean back into the pull.
  const scale = k.paddlerRig?.s ?? 1;
  boat.pitch = 0.12 + ((k.hands[0].z + k.hands[1].z) * 0.5 - 0.445) * 1.05 + (1 - scale) * 0.55;
  k.twist = (k.hands[1].z - k.hands[0].z) * 0.53;
  k.yawKick = 0;
  return { wet, roll: 0 };
}

// Paddling a tube by hand: a scoop with each hand by turns, out to the side and back under the water, then lifted
// clear; turning, one hand works harder. Left alone the rider leans back, hands on the tube, one trailing now and then.
function tubeStroke(k, dt, throttle, turn, ripple) {
  k.hand ??= [0, Math.PI];
  let wet = 0;
  k.strokeAmp += ((Math.abs(throttle) + Math.abs(turn) > 0.05 ? 1 : 0) - k.strokeAmp) * Math.min(1, dt * 3);
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1, d = Math.max(-1, Math.min(1, throttle - s * turn * 0.9)), was = frac(k.hand[i]);
    if (Math.abs(d) > 0.05) k.hand[i] += dt * TAU * FEEL.tube.rate * Math.sign(d);
    const u = frac(k.hand[i]), amp = Math.abs(d) > 0.05 ? k.strokeAmp : 0;
    let z, y, w = 0;
    if (u < 0.5) {
      const f = u / 0.5;
      z = 0.15 - 0.5 * ease(f);
      w = Math.min(1, Math.sin(Math.PI * f) * 2.5);
      y = 0.12 - 0.2 * w;
    } else {
      const f = (u - 0.5) / 0.5;
      z = -0.35 + 0.5 * ease(f);
      y = 0.12 + 0.12 * Math.sin(Math.PI * f);
    }
    // resting on the tube
    k.hands[i].set(s * (.48 + .25 * amp), .27 + (y - .27) * amp, -.15 + (z + .15) * amp);
    wet += w * amp / 2;
    if (amp > 0.5 && (d > 0 ? was > 0.9 && u < 0.1 : was >= 0.5 && u < 0.5)) { ripple(s * 0.62, 0.15, 0.45); k.strokes++; k.strokeSide = s; }
  }
  k.twist = 0.15 * Math.sin(k.hand[0] * 0.5) * k.strokeAmp;
  k.yawKick = 0;
  return { wet, roll: 0 };
}
