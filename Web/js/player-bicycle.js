// The blue bicycle you can take anywhere. The grips and moving
// cockpit share the frame of reference used by PersonRig.ride.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bikeParts, createMotoMaterial } from './motorcycles.js';

export const RADIUS = .35;
export const HALF_BASE = .58;
const PAINT = { paint: 1, rough: .21, metal: .21 };
const ALLOY = { metal: .81, rough: .26 };
const SATIN = { metal: .47, rough: .36 };
const SOFT = { rough: .82 };
const BLACK = 0x16191d, TIRE = 0x141416, SLATE = 0x414850;
const SILVER = 0xbcc2c5, COPPER = 0xc38841, IVORY = 0xe9e6da;
const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function mesh(b, name, material) {
  const part = new THREE.Mesh(mergeGeometries(b.parts), material);
  part.name = name;
  part.castShadow = part.receiveShadow = true;
  return part;
}

function hoop(b, radius, width, x, color, material, sections = 48) {
  const g = new THREE.TorusGeometry(radius, width, 6, sections);
  b.add(g.rotateY(Math.PI / 2).translate(x, 0, 0), color, material);
}

function cable(b, radius, color, ...points) {
  const line = new THREE.CatmullRomCurve3(points.map(p => V(...p)));
  b.add(new THREE.TubeGeometry(line, (points.length - 1) * 5, radius, 5), color, SOFT);
}

function wheel(material, front) {
  const b = bikeParts(true);
  const rim = RADIUS - .038;
  const spoke = (x, r, a) => [x, Math.cos(a) * r, Math.sin(a) * r];
  const tire = new THREE.TorusGeometry(RADIUS - .020, .020, 12, 64);
  b.add(tire.rotateY(Math.PI / 2), TIRE, SOFT);
  hoop(b, rim, .011, 0, BLACK, SATIN);
  // A tan sidewall and fine reflective stripe on each face.
  for (const x of [-1, 1]) {
    hoop(b, rim + .010, .0058, x * .0134, 0x896441, SOFT);
    hoop(b, rim + .004, .0019, x * .0146, IVORY, SATIN);
    hoop(b, rim - .008, .0036, x * .005, SLATE, ALLOY);
    b.disc(.027, .008, x * .035, 0, 0, BLACK, ALLOY, 16);
    b.disc(.011, .015, x * .059, 0, 0, SILVER, ALLOY, 10);
  }
  b.disc(.017, .074, 0, 0, 0, SLATE, ALLOY);
  // Crossed pairs alternating left and right flanges. At speed the
  // narrow shafts resolve to coverage through the game's multisampling.
  for (let j = 0; j < 28; j++) {
    const a = j * TAU / 28, x = j % 2 ? 1 : -1, t = a + (j & 2 ? 1 : -1) * 1.05;
    b.tube(spoke(x * .034, .024, t), spoke(0, rim - .008, a), .00105, 0x878d95, ALLOY);
    b.tube(spoke(0, rim - .024, a), spoke(0, rim - .008, a), .002, SILVER, ALLOY);
  }
  b.tube([0, -.28, 0], [0, -.311, 0], .0034, BLACK);
  b.box(.014, .055, .023, 0, .22, 0, 0xffb446, SATIN);
  // Disc brake with a spider on the left, cassette on the drive side.
  hoop(b, .075, .0074, .046, SILVER, ALLOY, 32);
  for (let i = 0; i < 6; i++) {
    const a = TAU * i / 6;
    b.tube(spoke(.046, .018, a), spoke(.046, .072, a + .48), .0046, SLATE, ALLOY);
  }
  if (!front) for (let i = 0; i < 6; i++) {
    b.disc(.078 - i * .009, .004, -.038 - i * .005, 0, 0, i === 1 ? COPPER : SILVER, ALLOY, 20);
  }
  const out = mesh(b, front ? 'Front wheel' : 'Rear wheel', material);
  out.position.set(0, RADIUS, front ? HALF_BASE : -HALF_BASE);
  return out;
}

function transmission(b, material, bracket, crankLength) {
  const x = -.071;
  // Chain around the driven cog and through the rear tensioner.
  const upper = [x, bracket.y + .092, bracket.z], lower = [x, bracket.y - .092, bracket.z];
  b.tube(upper, [-.052, RADIUS + .052, -HALF_BASE], .0045, SLATE, SATIN);
  b.tube(lower, [-.058, .218, -.488], .0045, SLATE, SATIN, [-.057, .281, -.604], [-.053, RADIUS, -.632]);
  b.tube([-.062, RADIUS, -HALF_BASE], [-.07, .277, -.598], .012, BLACK, SATIN, [-.071, .232, -.488]);
  b.disc(.022, .016, -.063, .23, -.488, BLACK, SATIN, 14);
  return crankSet(material, bracket, crankLength, x);
}

export function crankSet(material, bracket, crankLength, x = -.055) {
  const crank = bikeParts(true), pedal = bikeParts(true);
  crank.disc(.024, .165, 0, 0, 0, SLATE, SATIN);
  hoop(crank, .09, .0062, x, BLACK, SATIN, 36);
  hoop(crank, .087, .003, x - .005, SILVER, ALLOY, 36);
  for (let i = 0; i < 5; i++) {
    const a = TAU * i / 5;
    crank.tube([x, 0, 0], [x, Math.cos(a) * .088, Math.sin(a) * .088], .008, BLACK, SATIN);
  }
  // The near and far pedals stay level even as the crank rotates.
  pedal.box(.086, .015, .081, 0, 0, 0, BLACK, SOFT);
  for (const s of [-1, 1]) {
    pedal.box(.053, .010, .004, 0, 0, s * .041, 0xffad36, SATIN);
    crank.tube([s * .079, 0, 0], [s * .086, -s * crankLength, 0], .0125, SLATE, SATIN);
    crank.disc(.008, .028, s * .091, -s * crankLength, 0, SILVER, ALLOY, 10);
    crank.disc(.011, .013, s * .086, 0, 0, SILVER, ALLOY, 10);
  }
  const crankPivot = mesh(crank, 'Crank arms and chainring', material);
  crankPivot.position.copy(bracket);
  const left = mesh(pedal, 'Pedal', material), right = left.clone();
  left.position.set(.1, -crankLength, 0);
  right.position.set(-.1, crankLength, 0);
  crankPivot.add(left, right);
  return { crankPivot, pedals: [left, right] };
}

// Braze-ons, bottle cage and the paint bands on the down tube.
function bottle(b) {
  const base = V(0, .47, -.105), dir = V(0, .674, .739);
  const point = (d, offset = 0, x = 0) => [x, base.y + d * dir.y + offset * dir.z, base.z + d * dir.z - offset * dir.y];
  b.tube(point(.044), point(.210), .037, IVORY, SOFT);
  b.tube(point(.081), point(.138), .0377, 0x123252, SATIN);
  b.tube(point(.218), point(.245), .033, 0x255685, SATIN);
  b.tube(point(.243), point(.259), .011, 0x26292d, SOFT);
  b.blob(.036, .031, .036, ...point(.205), IVORY, SOFT);
  for (const side of [-1, 1]) {
    b.tube(point(.052, -.095, side * .006), point(.052, -.009, side * .036), .003, BLACK,
      SATIN, point(.142, .003, side * .037), point(.146, .035, side * .012));
  }
}

// Hardware shared by the touring bike and the two rack models. The
// fixed clamps follow the bar sweep. The fingers and moving parts use
// the same travel, in the space of the steering head.
function controls(b, material, steering, x = .156, y = .98, z = .4, sweep = 0, bent = true) {
  const stud = (x, y, z, r, h, color) =>
    b.add(new THREE.CylinderGeometry(r, r, h, 12).translate(x, y, z), color, SATIN);
  const lever = bikeParts(true);
  lever.tube([0, 0, 0], [.025, -.008, .014], .006, SLATE, ALLOY, [.065, -.014, .012], [.094, -.015, .018]);
  lever.blob(.007, .007, .008, .094, -.015, .018, SILVER, SATIN);
  const left = mesh(lever, 'Brake lever', material);
  steering.levers = [left, left.clone()];
  steering.sweep = sweep;
  for (const side of [-1, 1]) {
    const pivotZ = z + .048 + sweep * .064;
    b.tube([side * (x - .005), y, bent ? .413 : pivotZ - .048], [side * x, y - .019, pivotZ], .011, BLACK, SATIN);
    stud(side * x, y - .012, pivotZ, .005, .013, SILVER);
    const arm = steering.levers[side > 0 ? 0 : 1];
    arm.scale.x = side;
    arm.position.set(side * x, y - .019, pivotZ);
    steering.pivot.add(arm);
  }
  // Brass bell and ridged thumb paddle on the left.
  const bx = x - .049, bz = bent ? .448 : z + sweep * .113;
  stud(bx, y + .014, bz, .009, .034, BLACK);
  stud(bx, y + .023, bz, .022, .007, 0x473123);
  b.blob(.023, .016, .023, bx, y + .03, bz, COPPER, ALLOY);
  stud(bx, y + .046, bz, .004, .003, 0xf0c17c);
  const bell = bikeParts(true);
  bell.tube([0, 0, 0], [.018, -.004, -.034], .0045, 0x4e5255, SATIN, [.051, -.009, -.069]);
  bell.box(.022, .009, .016, .055, -.009, -.071, BLACK, SOFT);
  for (const x of [.049, .055, .061]) bell.box(.002, .002, .015, x, -.004, -.071, 0x54565b, SOFT);
  steering.striker = mesh(bell, 'Bell paddle', material);
  steering.striker.position.set(bx, y + .02, bz);
  steering.pivot.add(steering.striker);
}

export function commuterControls(frame, material) {
  const b = bikeParts(true);
  controls(b, material, frame.steering, frame.gripHalf - .064, frame.bars.y, frame.bars.z, -(frame.sweep || 0), false);
  return mesh(b, 'Brake clamps and bell', material);
}

function cockpit(b, material, steering) {
  const rubber = 0x242326;
  b.tube([0, .805, .4], [0, .946, .365], .021, BLACK, SATIN);
  b.tube([0, .946, .365], [0, .98, .477], .021, BLACK, SATIN);
  // A cap bolt in the steerer, then the split faceplate holding the bar.
  const stud = (x, y, z, r, h, color) =>
    b.add(new THREE.CylinderGeometry(r, r, h, 12).translate(x, y, z), color, SATIN);
  stud(0, .965, .365, .019, .013, 0x373d44);
  stud(0, .972, .365, .006, .003, SILVER);
  stud(0, .974, .365, .0035, .002, BLACK);
  b.disc(.019, .053, 0, .98, .477, 0x303741, SATIN, 16);
  b.tube([-.086, .98, .46], [0, .98, .477], .012, SLATE, SATIN, [.086, .98, .46]);
  for (const s of [-1, 1]) {
    stud(s * .022, .995, .466, .0035, .008, SILVER);
    b.tube([s * .165, .98, .4], [s * .276, .98, .4], .018, rubber, SOFT);
    b.tube([s * .086, .98, .46], [s * .172, .98, .4], .013, SLATE, SATIN);
    b.disc(.019, .009, s * .169, .98, .4, 0x485665, ALLOY, 12);
    b.disc(.019, .004, s * .275, .98, .4, SILVER, SATIN, 12);
    for (let i = 0; i < 12; i++) b.disc(.019, .0025, s * (.178 + i * .008), .98, .4, 0x363439, SOFT, 12);
    // Bowden housings arch under the levers and round the head tube.
    cable(b, .003, BLACK, [s * .156, .961, .444], [s * .13, .892, .564],
      [-s * .039, .741, .54], [-s * .034, .697, .403], [-s * .016, .74, .411]);
  }
  controls(b, material, steering);

  // Rounded headlight case, knurled shoulders and rubber power key.
  b.shell([[.435, .999, .018, .011], [.443, .999, .024, .018], [.511, 1, .028, .024],
    [.53, 1, .028, .024]], 0x3a424b, SATIN, { e: 3.6 });
  for (const z of [.502, .509, .516, .523])
    b.shell([[z, 1, .029, .025], [z + .003, 1, .029, .025]], BLACK, SATIN, { e: 3.6 });
  stud(0, 1.019, .469, .011, .006, BLACK);
  stud(0, 1.022, .469, .007, .003, 0x5b908c);
  b.shell([[.53, 1, .029, .025], [.536, 1, .03, .026], [.543, 1, .028, .024]],
    0x89929b, ALLOY, { e: 3.4 });
  b.shell([[.543, 1, .025, .021], [.548, 1, .023, .019]], 0xf0f6fb, { lamp: 1, rough: .13, metal: .35 });
}

const headset = V(0, .857, .388);
const steerAxis = V(0, .146, -.039).normalize();

// Turn around the sloping headset. The stem, beam, hands and rolling
// wheel stay in the same frame, including at rest and backing up.
export function steerBicycle(frame, input, speed, yawRate, dt = 0, braking = 0) {
  const steering = frame?.steering;
  if (!steering) return;
  const curve = Math.abs(speed) > 3.8 ? yawRate / speed : input * 2.15 / 3.8;
  const size = steering.pivot.parent.scale.x;
  turnHandlebars(frame, Math.atan(2 * HALF_BASE * size * curve), dt, braking);
}

export function turnHandlebars(frame, angle, dt = 0, braking = 0) {
  const { steering } = frame;
  if (dt === 0) {
    steering.bell = 0;
    frame.back = null;
    frame.support.wait = 0;
  }
  steering.bell = Math.max(0, steering.bell - dt);
  const t = .45 - steering.bell;
  steering.ring = THREE.MathUtils.smoothstep(t, 0, .065) * (1 - THREE.MathUtils.smoothstep(t, .11, .265));
  steering.striker.rotation.y = -.33 * steering.ring;
  steering.brake = dt === 0 ? 0 : THREE.MathUtils.damp(steering.brake, braking, 22, dt);
  steering.levers[0].rotation.y = steering.sweep + .42 * steering.brake;
  steering.levers[1].rotation.y = -steering.levers[0].rotation.y;
  setForkAngle(frame, angle);
}

export function setForkAngle(frame, angle) {
  const { pivot, across, grips, axis = steerAxis, head = headset } = frame.steering;
  frame.steering.angle = angle;
  const q = pivot.quaternion.setFromAxisAngle(axis, angle);
  pivot.position.copy(head).applyQuaternion(q).negate().add(head);
  across.set(1, 0, 0).applyQuaternion(q);
  for (let i = 0; i < 2; i++) {
    grips[i].copy(frame.bars).addScaledVector(_left, i ? -frame.gripHalf : frame.gripHalf - .019 * frame.steering.ring)
      .applyQuaternion(q).add(pivot.position);
  }
}
const _left = V(1, 0, 0);

// Shorter avatars need a smaller frame for the full pedal stroke.
// Size the complete assembly so tyres still meet the ground and the
// real fork, chainring and pedals stay together.
export function sizeTouringBike(bike) {
  if (!bike.bikeFrame?.steering) return 1;
  const size = Math.min(1, bike.riderRig.s / .92);
  bike.leanPivot.scale.setScalar(size);
  bike.contactShadow.scale.z = size;
  return size;
}

// Coast the freewheel back to a comfortable starting position. Leave
// one pedal high and forward for the first push, the other shoe down.
export const READY_CRANK = 1.08;
export function balanceBicycle(bike, dt, braking) {
  const frame = bike.bikeFrame;
  const support = frame?.support;
  if (!support) return;
  readyPedal(bike, dt, braking);
  bike.leanPivot.rotation.z = THREE.MathUtils.lerp(bike.leanAngle, standLean(frame), frame.rest);
}

export function standLean(frame) {
  return -.084 * frame.support.side * (1 - (frame.back?.weight || 0));
}

// Take the second shoe off its pedal to walk a bike backwards.
// Use distance travelled, so a pause interrupts the step rather than
// sending the rider marching on the spot.
function backing(bike, frame, dt) {
  const moving = bike.speed < -.035 && bike.speed > -2 && !bike.airborne && !bike.fall;
  if (!moving && !frame.back) return false;
  const back = frame.back ??= {
    feet: [1, -1].map(side => ({ side, at: V(), level: new THREE.Quaternion(), from: V(), start: new THREE.Quaternion(), down: false })),
    time: 0, weight: 0, phase: 0
  };
  if (!back.time) {
    back.phase = frame.support.side === 1 ? .21 : .71;
    back.shoulder = Math.sign(frame.steering.angle) || frame.support.side;
    back.elapsed = 0;
  }
  back.elapsed += dt;
  back.time = THREE.MathUtils.clamp(back.time + dt * (moving ? 3.55 : -3.85), 0, 1);
  back.weight = THREE.MathUtils.smoothstep(back.time, 0, 1);
  if (!back.time) for (const shoe of back.feet) shoe.down = shoe.started = false;
  if (moving) back.phase = (back.phase - bike.speed * dt / .74) % 1;
  return moving;
}

// Both the player and a rider waiting at a crossing take the lower foot
// off the crank and leave the higher one ready for the first downstroke.
export function readyPedal(bike, dt, braking) {
  const frame = bike.bikeFrame, support = frame.support;
  if (bike.airborne || bike.fall) frame.back = null;
  const reverse = backing(bike, frame, dt);
  const slow = reverse || (bike.speed >= -.12 && bike.speed <= (braking ? 1.68 : .09));
  if (bike.airborne || bike.fall) support.time = 0;
  else if (slow) {
    if (!support.time) {
      const turn = Math.floor((bike.pedalPhase - READY_CRANK + 1e-6) / Math.PI);
      support.side = turn % 2 ? -1 : 1;
      support.target = READY_CRANK + turn * Math.PI;
    }
    bike.pedalPhase = Math.max(support.target, bike.pedalPhase - 6.3 * dt);
    // A feathered brake may keep rolling. Hover the shoe clear until
    // the bike actually stops, especially on a slippery descent.
    const down = bike.speed > .16 ? .65 : 1;
    support.time = Math.min(Math.max(down, support.time), support.time + dt / .31);
  } else support.time = Math.max(0, support.time - dt / .34);
  frame.rest = THREE.MathUtils.smoothstep(support.time, 0, 1);
}

// Called after the wheel supports have fitted the mesh to the road.
// Target the sidewalk under the actual shoe, not the physics origin.
export function plantBicycleFoot(bike, cm) {
  if (!bike.bikeFrame.rest) return;
  plantFoot(bike.bikeFrame, bike.mesh, bike.leanPivot.scale.x, bike.riderRig.s,
    (x, z, y) => cm.getGroundHeight(x, z, 'person', y, true));
}

export function plantFoot(frame, mesh, size, s, groundAt) {
  const { support } = frame;
  const { foot, level, side } = support;
  const stride = frame.post ? Math.min(size, s) : size;
  foot.set(side * .31 * stride, 0, -.076 * stride + (frame.post?.position.z || 0)).applyQuaternion(mesh.quaternion).add(mesh.position);
  // The controller follows the terrain while the visible wheels can
  // be several treads higher. Query from the sole's actual height.
  const ground = groundAt(foot.x, foot.z, foot.y);
  support.step = THREE.MathUtils.clamp(ground - foot.y, -.1, .105);
  foot.y += support.step + .08 * s;
  level.copy(mesh.quaternion).multiply(_toe.setFromAxisAngle(_up, .15 * side));
  const back = frame.back;
  if (!back?.weight) return;
  for (const shoe of back.feet) {
    const phase = (back.phase + (shoe.side > 0 ? 0 : .5)) % 1;
    const swing = THREE.MathUtils.smoothstep(phase, .5, 1);
    const lift = Math.sin(Math.PI * swing);
    // From heel strike to toe off, keep the sole at the same world
    // point, including when turning the bars or backing down a grade.
    const down = phase <= .5;
    // Aim the swing at the next touchdown. Leave from the actual
    // footprint so turning in place never yanks the foot sideways.
    const leaving = !down && shoe.started;
    if (leaving && shoe.down) {
      shoe.from.copy(shoe.at);
      shoe.start.copy(shoe.level);
    }
    _sole.set(shoe.side * .294 * stride, 0, .74 * (phase - .25 - (leaving ? 1 : swing)) - .032 * stride)
      .applyQuaternion(mesh.quaternion).add(mesh.position);
    if (!down || !shoe.down || shoe.at.distanceToSquared(_sole) > .09) {
      const floor = groundAt(_sole.x, _sole.z, _sole.y);
      const step = THREE.MathUtils.clamp(floor - _sole.y, -.1, .105);
      shoe.at.copy(_sole);
      shoe.at.y += step + .08 * s;
      shoe.step = step;
      shoe.level.copy(mesh.quaternion).multiply(_toe.setFromAxisAngle(_up, .18 * shoe.side));
      if (leaving) {
        shoe.at.lerp(shoe.from, 1 - swing);
        shoe.level.slerp(shoe.start, 1 - swing);
      }
      if (!down) shoe.at.add(_sole.set(shoe.side * .034, .088 * s, 0).applyQuaternion(shoe.level).multiplyScalar(lift));
    }
    shoe.down = down;
    shoe.started ||= down;
    support.step = Math.min(support.step, shoe.step);
  }
}
const _sole = V(), _toe = new THREE.Quaternion(), _up = V(0, 1, 0);

export function playerBicycle(parent) {
  const material = createMotoMaterial(0x106ec2);
  const b = bikeParts(true), fork = bikeParts(true);
  const pivot = new THREE.Group();
  pivot.name = 'Headset';
  const bikeFrame = {
    rest: 0, support: { time: 0, side: 1, foot: V(), level: new THREE.Quaternion(), step: 0 },
    steering: { pivot, angle: 0, across: V(), grips: [V(), V()] },
    seat: V(0, .98, -.28), bars: V(0, .98, .4), gripHalf: .22,
    bracket: V(0, .34, -.145), crankLength: .17
  };
  const bb = bikeFrame.bracket.toArray(), seat = [0, .805, -.244], head = [0, .857, .388];
  b.tube(bb, seat, .020, 0, PAINT);
  b.tube([0, .756, -.233], head, .021, 0, PAINT);
  b.tube(bb, [0, .732, .421], .029, 0, PAINT);
  b.tube([0, .711, .427], head, .031, 0, PAINT);
  b.tube([0, .723, .424], [0, .737, .42], .032, SLATE, ALLOY);
  b.tube([0, .822, .399], [0, .837, .393], .032, IVORY, SATIN);
  b.disc(.033, .123, ...bb, 0, PAINT);
  const stripe = (from, to, lo, hi, r, hex) => {
    const at = t => from.map((u, i) => u + (to[i] - u) * t);
    b.tube(at(lo), at(hi), r, hex, SATIN);
  };
  for (const [lo, hi, ink] of [[.58, .602, IVORY], [.614, .635, COPPER], [.652, .813, 0x0a304d]]) {
    stripe(bb, [0, .732, .421], lo, hi, .0298, ink);
  }
  stripe([0, .756, -.233], head, .19, .32, .0218, IVORY);
  for (const side of [-1, 1]) {
    const rear = [side * .063, RADIUS, -HALF_BASE];
    b.tube(rear, [side * .04, .356, -.295], .012, 0, PAINT, [side * .025, .34, -.145]);
    b.tube(rear, [side * .04, .642, -.351], .01, 0, PAINT, [side * .009, .763, -.237]);
    fork.tube([side * .057, RADIUS, HALF_BASE], [side * .048, .433, .532], .013, BLACK, SATIN,
      [side * .04, .661, .441], [side * .019, .713, .427]);
    fork.box(.043, .021, .023, side * .062, RADIUS, HALF_BASE, 0x213142, SATIN);
  }
  fork.box(.027, .049, .028, .047, .421, .545, BLACK, SATIN);
  b.box(.031, .042, .029, .052, .411, -.527, BLACK, SATIN);
  // The rider's seat target is inside the hips. Fit the saddle to the
  // underside of the trousers without changing reach to bars or pedals.
  const y = bikeFrame.seat.y - .07;
  b.tube([0, .79, -.24], [0, y - .032, -.276], .014, SLATE, SATIN);
  b.tube([0, .797, -.242], [0, .817, -.247], .022, BLACK, SATIN);
  for (const x of [-.017, .017]) b.tube([x, y - .013, -.373], [x, y - .041, -.275], .0045, SILVER, ALLOY, [x, y - .029, -.21]);
  b.box(.05, .016, .036, 0, y - .04, -.276, BLACK, SATIN);
  b.shell([[-.117, y - .01, .012, .008], [-.152, y - .008, .021, .015], [-.245, y - .012, .031, .016],
    [-.315, y - .007, .066, .023], [-.364, y - .002, .076, .021], [-.399, y, .056, .016]], BLACK, SOFT);
  b.box(.037, .045, .049, 0, .84, -.282, BLACK, SATIN);
  b.box(.033, .041, .013, 0, .84, -.309, 0xcd0716, { lamp: 2, rough: .21 });
  bottle(b);
  cockpit(fork, material, bikeFrame.steering);
  const rearWheel = wheel(material, false), frontWheel = wheel(material, true);
  const drive = transmission(b, material, bikeFrame.bracket, bikeFrame.crankLength);
  pivot.add(mesh(fork, 'Fork and handlebars', material), frontWheel);
  parent.add(mesh(b, 'Touring frame', material), pivot, rearWheel, drive.crankPivot);
  steerBicycle(bikeFrame, 0, 0, 0);
  return { bikeFrame, frontWheel, rearWheel, ...drive };
}
