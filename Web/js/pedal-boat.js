// Two seats over a common crank, +Z to the bow. The rental fleet and
// the player's boat use the same mould, colours and pedal positions.
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { line, pad, ringPoints, shape, coating } from './watercraft.js';

export const PEDAL_WHEEL = { blades: 8, radius: 0.329, halfWidth: 0.365 };
export const PEDAL_GRIP = { x: 0.647, y: 0.42, z: -0.072 };
const IVORY = 0xece9da,
  RIM = 0xb0b7b5,
  INK = 0x202c34,
  GRIP = 0x273037;
const STEEL = 0xc9d2d2,
  NAVY = 0x205372,
  STRIPE = 0xf6ad27;
const clad = { rough: 0.38 },
  rubber = { rough: 0.76 },
  metal = { metal: 0.76, rough: 0.25 };
const gel = { paint: 1, rough: 0.31 };
const BOTH = [-1, 1];
const AXLE_Y = 0.47,
  AXLE_Z = 0.52,
  RADIUS = 0.097,
  TRACK = 0.128;
const TILT = -0.61,
  LEVER = 0.406;
export const PEDAL_SEAT = [0.32, 0.35, -0.205];

const signed = (v, e) => Math.sign(v) * Math.abs(v) ** e;
const edge = (x, z, y) => [0.8 * x * (1 - 0.22 * Math.max(0, z) ** 2), y + 0.05 * Math.max(0, z) ** 3, 1.35 * z];

function shell(b, around = 64, rows = 10) {
  for (const top of [false, true]) {
    const g = new THREE.SphereGeometry(1, around, rows, 0, Math.PI * 2, top ? 0 : Math.PI / 2, Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = signed(p.getX(i), 0.45),
        z = signed(p.getZ(i), 0.55),
        y = signed(p.getY(i), top ? 0.6 : 0.75);
      p.setXYZ(i, ...edge(x, z, 0.1 + y * (top ? 0.12 : 0.3)));
    }
    g.computeVertexNormals();
    b.add(g, top ? 0xffffff : 0xe4e7e8, gel);
  }
}
function gunwale(a, y) {
  return edge(signed(Math.sin(a), 0.45), signed(Math.cos(a), 0.55), y);
}
function outfit(b) {
  const rail = (y) => ringPoints(72, (a) => gunwale(a, y));
  line(b, rail(0.106), 0.024, INK, rubber, true, 94);
  line(b, rail(0.144), 0.016, IVORY, clad, true, 94);
  // Foot wells, coaming and a ribbed landing to step onto at the bow.
  pad(b, 1.22, 0.105, 1.53, 0, 0.18, 0.045, IVORY, clad, 0.052);
  pad(b, 0.93, 0.067, 0.355, 0, 0.227, 0.944, IVORY, clad, 0.03);
  for (let j = 0; j < 5; j++) pad(b, 0.74 - 0.032 * j, 0.018, 0.021, 0, 0.262, 0.837 + j * 0.052, RIM, rubber, 0.008);
  for (const s of BOTH) {
    const x = s * PEDAL_SEAT[0];
    pad(b, 0.522, 0.032, 0.764, x, 0.235, 0.36, 0x425767, rubber, 0.014);
    for (let j = -2; j <= 2; j++) b.box(0.012, 0.007, 0.62, x + j * 0.083, 0.252, 0.37, 0x607788, rubber);
    pad(b, 0.483, 0.044, 0.528, x, 0.257, -0.265, NAVY, clad, 0.02);
    pad(b, 0.497, 0.105, 0.486, x, 0.298, -0.256, IVORY, clad, 0.048);
    // Sloped back, reinforced outer rim and slotted carrying handle.
    const back = (w, h, d, y, z, c, r = 0.025) =>
      b.add(
        new RoundedBoxGeometry(w, h, d, 1, r).rotateX(-0.2).translate(x, y, -0.471 - (y - 0.36) * 0.203 + z),
        c,
        clad
      );
    back(0.508, 0.42, 0.103, 0.527, 0, IVORY, 0.048);
    back(0.434, 0.32, 0.044, 0.555, -0.051, RIM, 0.022);
    back(0.4, 0.293, 0.044, 0.555, -0.057, IVORY, 0.022);
    back(0.488, 0.1, 0.113, 0.379, 0, RIM);
    for (const o of BOTH) {
      backPost(b, x + o * 0.19);
      b.box(0.022, 0.208, 0.01, x + o * 0.118, 0.548, -0.579, RIM, clad, -0.2);
    }
    back(0.493, 0.086, 0.105, 0.84, 0.001, IVORY, 0.04);
    back(0.32, 0.031, 0.016, 0.651, -0.08, NAVY, 0.008);
    back(0.32, 0.012, 0.014, 0.626, -0.08, STRIPE, 0.005);
    // Raised grip on the outer edge, and crank bearing between the shoes.
    const grip = s * PEDAL_GRIP.x;
    for (const z of [-0.24, 0.054]) {
      pad(b, 0.094, 0.071, 0.135, grip, 0.24, z, IVORY, clad, 0.03);
      b.tube([grip, 0.267, z], [grip, 0.416, z], 0.018, STEEL, metal);
    }
    line(
      b,
      [
        [grip, 0.344, -0.24],
        [grip, 0.415, -0.231],
        [grip, PEDAL_GRIP.y, PEDAL_GRIP.z],
        [grip, 0.415, 0.052],
        [grip, 0.344, 0.054]
      ],
      0.022,
      GRIP,
      rubber
    );
    pad(b, 0.085, 0.249, 0.24, x, 0.355, AXLE_Z, IVORY, clad, 0.042);
    b.add(
      new THREE.CylinderGeometry(0.076, 0.076, 0.1, 16).rotateZ(Math.PI / 2).translate(x, AXLE_Y, AXLE_Z),
      RIM,
      clad
    );
    // Recessed cup holders in a raised collar either side of the wheel.
    pad(b, 0.218, 0.137, 0.325, s * 0.587, 0.213, -0.795, IVORY, clad, 0.057);
    b.add(new THREE.CylinderGeometry(0.064, 0.052, 0.012, 16).translate(s * 0.587, 0.284, -0.79), INK, rubber);
    b.add(
      new THREE.TorusGeometry(0.067, 0.008, 6, 18).rotateX(-Math.PI / 2).translate(s * 0.587, 0.292, -0.79),
      RIM,
      clad
    );
    line(
      b,
      [
        [s * 0.143, 0.234, 1.15],
        [s * 0.128, 0.293, 1.186],
        [0, 0.3, 1.2]
      ],
      0.014,
      STEEL,
      metal
    );
  }
  // The half drum clears the tips of the rotating blades. Ribs and
  // bright moulded bands curve around the lid and down to its flange.
  const arch = (r, x, w, c) =>
    b.add(
      new THREE.CylinderGeometry(r, r, w, 30, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).translate(x, 0.14, -1),
      c,
      clad
    );
  arch(0.36, 0, 0.89, 0x344b58);
  for (const s of BOTH) {
    b.add(
      new THREE.CircleGeometry(0.36, 28, 0, Math.PI).rotateY((s * Math.PI) / 2).translate(s * 0.445, 0.14, -1),
      INK,
      rubber
    );
    arch(0.37, s * 0.438, 0.023, INK);
    arch(0.367, s * 0.289, 0.049, IVORY);
    arch(0.366, s * 0.249, 0.019, STRIPE);
    for (let j = 0; j < 3; j++) arch(0.368, s * (0.027 + j * 0.068), 0.019, 0x425b67);
    pad(b, 0.073, 0.024, 0.677, s * 0.457, 0.237, -0.946, INK, rubber, 0.011);
    for (const z of [-0.68, -1.19]) b.blob(0.014, 0.006, 0.014, s * 0.47, 0.253, z, STEEL, metal);
  }
  pad(b, 0.098, 0.075, 0.135, 0, 0.256, 0.133, INK, rubber, 0.032);
}
function backPost(b, x) {
  pad(b, 0.092, 0.127, 0.085, x, 0.76, -0.553, IVORY, clad, 0.037);
}
function wheel(b) {
  b.tube([-0.41, 0, 0], [0.41, 0, 0], 0.041, STEEL, metal);
  const { blades, radius, halfWidth } = PEDAL_WHEEL;
  const hub = 0.037;
  for (let k = 0; k < blades; k++)
    b.add(new THREE.BoxGeometry(2 * halfWidth, radius - hub, 0.023)
      .translate(0, (radius + hub) / 2, 0).rotateX((k * 2 * Math.PI) / blades), IVORY, clad);
}
function crank(b) {
  for (const s of BOTH) {
    const x = s * PEDAL_SEAT[0];
    b.tube([x - 0.069, 0, 0], [x + 0.069, 0, 0], 0.024, STEEL, metal);
    for (const o of BOTH) {
      const near = x + o * 0.065;
      b.tube([near, 0, 0], [near, 0, o * RADIUS], 0.014, STEEL, metal);
      b.tube([near, 0, o * RADIUS], [x + o * 0.19, 0, o * RADIUS], 0.012, STEEL, metal);
    }
  }
}
function shoes(b) {
  for (const s of BOTH) {
    const x = s * PEDAL_SEAT[0];
    pad(b, 0.124, 0.031, 0.122, x, 0, 0, GRIP, rubber, 0.014);
    for (const o of [-1, 0, 1]) b.box(0.114, 0.006, 0.012, x, 0.018, 0.035 * o, RIM, rubber);
    b.box(0.076, 0.014, 0.006, x, 0, 0.062, STRIPE, clad);
  }
}
function tiller(b) {
  b.tube([0, 0, 0], [0, LEVER, 0], 0.014, STEEL, metal);
  b.tube([0, 0.292, 0], [0, LEVER, 0], 0.025, GRIP, rubber);
  b.add(new THREE.SphereGeometry(0.043, 12, 8).translate(0, LEVER, 0), INK, rubber);
  b.tube([0, 0.34, 0], [0, 0.357, 0], 0.026, STRIPE, clad);
}

// The entire rental boat casts together. Keep both raised seat backs,
// the crank bearings and the curved wheel cover in the sun silhouette
// without processing every rib, bolt and bevel in both cascades.
export function pedalBoatShadow() {
  return shape((b) => {
    shell(b, 24, 4);
    b.box(1.22, 0.105, 1.53, 0, 0.18, 0.045, IVORY);
    for (const side of BOTH) {
      const x = side * PEDAL_SEAT[0];
      b.box(0.497, 0.105, 0.486, x, 0.298, -0.256, IVORY);
      b.box(0.508, 0.55, 0.103, x, 0.609, -0.522, IVORY, clad, -0.2);
      b.box(0.09, 0.29, 0.24, x, 0.38, AXLE_Z, IVORY);
      b.box(0.38, 0.035, 0.04, x, AXLE_Y, AXLE_Z, STEEL);
    }
    b.add(new THREE.CylinderGeometry(0.36, 0.36, 0.89, 12).rotateZ(Math.PI / 2).translate(0, 0.14, -1), INK);
  }, 'Pedal boat shadow');
}

export function pedalBoatGeometry() {
  return {
    hull: shape(shell, 'Pedal boat hull'),
    outfit: shape(outfit, 'Pedal boat fittings'),
    wheel: shape(wheel, 'Stern wheel'),
    shaft: shape(crank, 'Pedal axle'),
    plate: shape(shoes, 'Tread blocks'),
    tiller: shape(tiller, 'Pedal boat tiller')
  };
}

export function pedalMotion() {
  const wheel = new THREE.Matrix4(),
    shaft = new THREE.Matrix4(),
    tiller = new THREE.Matrix4();
  const plates = [new THREE.Matrix4(), new THREE.Matrix4()];
  function step(phase, turn) {
    wheel.makeRotationX(phase).setPosition(0, 0.14, -1);
    shaft.makeRotationX(phase).setPosition(0, AXLE_Y, AXLE_Z);
    tiller
      .makeRotationZ(turn * 0.146)
      .multiply(tilt)
      .setPosition(0, 0.252, 0.133);
    for (let i = 0; i < 2; i++) {
      const o = i ? -1 : 1;
      plates[i]
        .makeRotationX(TILT)
        .setPosition(o * TRACK, AXLE_Y - Math.sin(phase) * o * RADIUS, AXLE_Z + Math.cos(phase) * o * RADIUS);
    }
  }
  function handsAt(hands, passenger = false) {
    if (passenger) {
      hands[0].set(-0.128, 0.565, -0.108);
      hands[1].set(-0.647, 0.42, -0.08);
    } else {
      hands[0].set(0.647, 0.42, -0.08);
      hands[1].set(0, LEVER, 0).applyMatrix4(tiller);
    }
  }
  const tilt = new THREE.Matrix4().makeRotationX(0.223);
  step(0, 0);
  return { wheel, shaft, tiller, plates, step, handsAt };
}

export function playerPedalBoat() {
  const paint = uniform(new THREE.Color(0x2f7fd0));
  const mat = coating(paint),
    group = new THREE.Group(),
    move = pedalMotion(),
    g = pedalBoatGeometry();
  group.name = 'PlayerPedalBoat';
  function add(geom, transform) {
    const m = new THREE.Mesh(geom, mat);
    m.castShadow = m.receiveShadow = true;
    if (transform) {
      m.matrixAutoUpdate = false;
      m.matrix = transform;
    }
    group.add(m);
  }
  add(g.hull);
  add(g.outfit);
  add(g.tiller, move.tiller);
  add(g.wheel, move.wheel);
  add(g.shaft, move.shaft);
  for (const plate of move.plates) add(g.plate, plate);
  return {
    group,
    move,
    recolor(hex) {
      paint.value.setHex(hex);
    }
  };
}
