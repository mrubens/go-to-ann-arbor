// The player's bowrider. Same lines as the rig on the road. Waterline
// is y = 0, +Z to the bow and the starboard helm on the -X side.
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { OUTBOARD, runaboutHullGeo } from './trailers.js';
import { coating, line, mesh, pad } from './watercraft.js';

const WHITE = 0xf6f4e9,
  PEARL = 0xd9d7cf,
  INK = 0x192630,
  CHARCOAL = 0x33444d,
  STEEL = 0xdae2e6,
  GRIP = 0x141a1f,
  RIM_BLACK = 0x63737b;
const clad = { rough: 0.46 };
const WOOD = 0xa9764e,
  RED = 0xed4626,
  TRIM = 0x274566;
const vinyl = { rough: 0.58 },
  chrome = { metal: 0.9, rough: 0.19 },
  rubber = { rough: 0.78 },
  satin = { rough: 0.32 };
const accent = { paint: 0.86, rough: 0.36 },
  S = [-1, 1];
const HELM = [-0.52, 0.776, 0.183],
  RIM = 0.17,
  TILT = 0.53;
const DASH_Y = 0.813,
  DASH_Z = 0.474,
  DASH_TILT = 0.34;
const width = (t) => 1.18 * Math.sqrt(Math.max(0, 1 - t ** 2.6));
const rimHeight = (t) => 0.605 + 0.24 * t * t;
const FLOOR = 0.1195;

function seat(b, x) {
  // Pedestal, bolster, piping and the moulded back of each helm seat.
  pad(b, 0.535, 0.064, 0.51, x, 0.27, -0.4, CHARCOAL, vinyl, 0.03);
  pad(b, 0.553, 0.117, 0.565, x, 0.347, -0.379, WHITE, vinyl, 0.053);
  pad(b, 0.382, 0.032, 0.492, x, 0.39, -0.348, PEARL, vinyl, 0.015);
  const back = (w, h, d, dx, y, z, c, coat = vinyl, r = 0.035) =>
    b.add(
      new RoundedBoxGeometry(w, h, d, 2, r).rotateX(-0.145).translate(x + dx, y, -0.61 - (y - 0.4) * 0.146 + z),
      c,
      coat
    );
  back(0.54, 0.58, 0.14, 0, 0.619, 0, WHITE, vinyl, 0.064);
  back(0.39, 0.421, 0.062, 0, 0.642, 0.06, PEARL, vinyl, 0.03);
  back(0.516, 0.097, 0.152, 0, 0.792, 0, 0xffffff, accent);
  back(0.391, 0.313, 0.046, 0, 0.59, -0.064, PEARL, vinyl, 0.022);
  back(0.326, 0.257, 0.026, 0, 0.585, -0.079, WHITE, vinyl, 0.013);
  for (const s of S) {
    back(0.079, 0.422, 0.139, s * 0.235, 0.6, 0.052, WHITE);
    pad(b, 0.084, 0.1, 0.448, x + s * 0.228, 0.4, -0.358, WHITE, vinyl, 0.04);
    line(
      b,
      [
        [x + s * 0.209, 0.413, -0.164],
        [x + s * 0.207, 0.43, -0.266],
        [x + s * 0.202, 0.455, -0.512],
        [x + s * 0.201, 0.702, -0.555],
        [x + s * 0.169, 0.829, -0.587]
      ],
      0.006,
      TRIM
    );
  }
  for (let j = 0; j < 3; j++) back(0.247, 0.014, 0.015, 0, 0.54 + j * 0.036, -0.096, RIM_BLACK, rubber, 0.005);
}
function stern(b) {
  pad(b, 1.805, 0.222, 0.57, 0, 0.221, -2.154, PEARL, vinyl, 0.064);
  pad(b, 1.8, 0.115, 0.627, 0, 0.393, -2.118, WHITE, vinyl, 0.053);
  for (const i of [-1, 0, 1]) {
    const x = i * 0.584;
    pad(b, 0.555, 0.047, 0.548, x, 0.44, -2.136, PEARL, vinyl, 0.023);
    pad(b, 0.58, 0.44, 0.164, x, 0.595, -2.416, WHITE, vinyl, 0.063);
    pad(b, 0.553, 0.097, 0.172, x, 0.68, -2.416, 0xffffff, accent, 0.043);
    b.box(0.55, 0.018, 0.175, x, 0.603, -2.414, PEARL, vinyl);
  }
  // Nonskid swim platforms, tie-downs and a folded boarding ladder.
  for (const s of S) {
    pad(b, 0.72, 0.034, 0.284, s * 0.708, 0.625, -2.806, TRIM, rubber, 0.015);
    for (let j = 0; j < 4; j++) pad(b, 0.665, 0.012, 0.045, s * 0.708, 0.643, -2.899 + j * 0.063, 0x64717a, rubber);
    line(
      b,
      [
        [s * 0.36, 0.626, -2.718],
        [s * 0.379, 0.7, -2.733],
        [s * 0.387, 0.71, -2.882],
        [s * 0.371, 0.634, -2.927]
      ],
      0.015,
      STEEL,
      chrome
    );
    b.tube([s * 0.11, 0.493, -2.98], [s * 0.11, 0.504, -3.159], 0.04, INK, satin);
  }
  for (const s of S)
    line(
      b,
      [
        [0.764 + s * 0.18, 0.647, -2.71],
        [0.764 + s * 0.18, 0.694, -2.784],
        [0.764 + s * 0.18, 0.689, -3.004],
        [0.764 + s * 0.18, 0.386, -3.052]
      ],
      0.018,
      STEEL,
      chrome
    );
  for (const y of [0.447, 0.604]) pad(b, 0.385, 0.032, 0.074, 0.764, y, -3.046, INK, rubber, 0.014);
}

function sides(b) {
  // Rounded moulding follows the same measured stations as the hull.
  for (const s of S) {
    const rail = (t, h = 0) => [s * (width(t) - 0.009), rimHeight(t) + h, t * 6 - 3];
    const points = Array.from({ length: 17 }, (_, i) => rail(i / 16, -0.009));
    line(b, points, 0.026, INK, rubber);
    line(
      b,
      points.map(([x, y, z]) => [x + s * 0.018, y + 0.011, z]),
      0.007,
      STEEL,
      chrome
    );
    const top = (t) => [s * (width(t) - 0.073), rimHeight(t), t * 6 - 3];
    for (const t of [0.107, 0.513, 0.754, 0.893]) {
      const [x, y, z] = top(t);
      pad(b, 0.079, 0.022, 0.206, x, y + 0.012, z, STEEL, chrome, 0.01);
      for (const off of [-0.04, 0.04]) b.tube([x, y + 0.024, z + off], [x, y + 0.068, z + off], 0.012, STEEL, chrome);
      b.tube([x, y + 0.066, z - 0.095], [x, y + 0.066, z + 0.095], 0.013, STEEL, chrome);
    }
    // Side pockets, padded arm rails and speaker grilles.
    for (const [t, d] of [
      [0.253, 1.7],
      [0.49, 0.79]
    ]) {
      const x = s * (width(t) - 0.2),
        y = rimHeight(t),
        z = 6 * t - 3;
      const angle = -s * (t < 0.39 ? 0.024 : 0.083);
      pad(b, 0.091, 0.119, d, x, y - 0.091, z, PEARL, vinyl, 0.042, angle);
      pad(b, 0.058, 0.054, d * 0.77, x - s * 0.036, y - 0.091, z, 0xffffff, accent, 0.02, angle);
      pad(b, 0.1, 0.063, d * 0.79, x - s * 0.049, 0.236, z, CHARCOAL, rubber, 0.024, angle);
    }
    for (const z of [-1.45, 0.015]) {
      const x = width((z + 3) / 6) - 0.26;
      for (const [rad, dx, c] of [
        [0.122, 0, STEEL],
        [0.106, 0.012, INK],
        [0.068, 0.014, CHARCOAL]
      ])
        b.add(
          new THREE.CylinderGeometry(rad, rad, 0.04, 22).rotateZ(Math.PI / 2).translate(s * (x - dx), 0.378, z),
          c,
          c === STEEL ? chrome : rubber
        );
      for (const k of [-2, -1, 0, 1, 2])
        b.box(0.012, 0.012, 0.179, s * (x - 0.035), 0.378 + 0.034 * k, z, RIM_BLACK, satin);
    }
  }
  // Teak strips sit just above the cockpit sole. Taper at both ends.
  for (let j = -10; j <= 10; j++) {
    const x = j * 0.081,
      end = Math.min(1.537, (1.09 - Math.abs(x)) * 3.85);
    b.box(0.074, 0.013, 2.475 + end, x, FLOOR - 0.0065, (end - 2.475) * 0.5, j % 2 ? 0x9c744e : 0xb28760, vinyl);
  }
  pad(b, 0.425, 0.021, 0.604, 0, 0.124, -0.911, CHARCOAL, satin);
  pad(b, 0.391, 0.016, 0.572, 0, 0.139, -0.911, WOOD, vinyl);
  for (const s of S) b.box(0.013, 0.006, 0.552, s * 0.09, 0.151, -0.912, INK, rubber);
}

function bow(b) {
  const rail = (x, t, dy) => [x, rimHeight(t) + dy, t * 6 - 3];
  const hand = [];
  for (const s of S) {
    const side = [];
    for (const t of [0.717, 0.783, 0.881, 0.951, 0.975]) {
      const x = s * (width(t) - 0.061),
        point = rail(x, t, 0.236);
      side.push(point);
      if (t === 0.783 || t === 0.951) {
        b.tube(rail(x, t, 0), point, 0.016, STEEL, chrome);
        b.add(
          new THREE.CylinderGeometry(0.036, 0.043, 0.022, 10).translate(x, rimHeight(t) + 0.008, t * 6 - 3),
          STEEL,
          chrome
        );
      }
    }
    side.unshift(rail(s * (width(0.698) - 0.061), 0.698, 0.157));
    side.unshift(rail(s * (width(0.674) - 0.061), 0.674, 0.012));
    if (s < 0) hand.push(...side);
    else hand.push(...side.reverse());
    pad(b, 0.106, 0.047, 0.139, s * 0.198, 0.871, 2.795, s < 0 ? 0x2d9775 : RED, satin, 0.022);
  }
  line(b, hand, 0.016, STEEL, chrome);
  const hatch = (w, h, l, t, dy, c) =>
    b.add(
      new RoundedBoxGeometry(w, h, l, 1, 0.018).rotateX(-0.073).translate(0, rimHeight(t) + dy, 6 * t - 3),
      c,
      satin
    );
  hatch(0.667, 0.049, 0.839, 0.852, 0.02, 0x52606a);
  hatch(0.641, 0.048, 0.813, 0.852, 0.039, WHITE);
  pad(b, 0.095, 0.017, 0.037, 0, 0.894, 2.38, STEEL, chrome);
  // Low forward coaming hides the join between the consoles and deck.
  pad(b, 1.35, 0.164, 0.196, 0, 0.7, 1.472, PEARL, vinyl, 0.048);
}

function consoles(b) {
  for (const s of S) {
    const x = s * 0.52;
    pad(b, 0.619, 0.666, 0.473, x, 0.46, 0.82, WHITE, clad, 0.067);
    pad(b, 0.642, 0.052, 0.526, x, 0.754, 0.814, 0xffffff, accent, 0.024);
    pad(b, 0.65, 0.198, 0.54, x, 0.807, 0.782, CHARCOAL, satin, 0.05);
    pad(b, 0.62, 0.063, 0.538, x, 0.907, 0.77, GRIP, rubber, 0.027);
    pad(b, 0.57, 0.044, 0.038, x, 0.695, 0.51, PEARL, vinyl, 0.017);
    if (s > 0) {
      pad(b, 0.553, 0.189, 0.047, x, 0.807, 0.507, PEARL, vinyl, 0.022);
      pad(b, 0.502, 0.137, 0.052, x, 0.807, 0.5, WHITE, vinyl, 0.022);
      pad(b, 0.113, 0.041, 0.026, x, 0.846, 0.465, STEEL, chrome, 0.012);
      line(
        b,
        [
          [x - 0.204, 0.59, 0.592],
          [x - 0.196, 0.557, 0.482],
          [x + 0.196, 0.557, 0.482],
          [x + 0.204, 0.59, 0.592]
        ],
        0.016,
        STEEL,
        chrome
      );
    } else {
      b.tube(HELM, [x, 0.673, 0.612], 0.048, GRIP, rubber);
      for (const i of [-1, 1])
        for (const j of [0, 1, 2]) {
          const y = 0.751 + j * 0.051;
          pad(b, 0.069, 0.044, 0.057, x + i * 0.239, y, 0.502, INK, rubber, 0.012);
          b.box(0.041, 0.013, 0.008, x + i * 0.239, y, 0.469, j === 0 ? RED : PEARL, satin);
        }
    }
    pad(b, 0.156, 0.165, 0.35, s * 0.852, 0.494, 0.267, INK, vinyl, 0.052);
    b.add(new THREE.CylinderGeometry(0.057, 0.05, 0.022, 20).translate(s * 0.852, 0.577, 0.188), GRIP, rubber);
    b.add(
      new THREE.TorusGeometry(0.058, 0.008, 6, 20).rotateX(Math.PI / 2).translate(s * 0.852, 0.586, 0.188),
      STEEL,
      chrome
    );
  }
  pad(b, 0.117, 0.28, 0.178, -0.854, 0.512, -0.045, GRIP, rubber, 0.029);
  b.tube([-0.854, 0.571, -0.045], [-0.854, 0.77, 0.002], 0.014, STEEL, chrome);
  pad(b, 0.076, 0.084, 0.133, -0.854, 0.749, 0, INK, rubber, 0.033);
}

// Matched stainless rails and clear panes. All four corners of each
// pane attach to the frame. The middle stays open to step into the bow.
function screen(rail, glass) {
  for (const s of S) {
    const a = [s * 0.183, 0.93, 0.939],
      b = [s * 0.888, 0.93, 0.939],
      c = [s * 0.179, 1.377, 0.726],
      d = [s * 0.877, 1.377, 0.726];
    const e = [s * 1.033, 0.671, 0.141],
      f = [s * 0.976, 0.997, 0.059];
    for (const pair of [
      [a, c],
      [a, b],
      [c, d],
      [b, d],
      [b, e],
      [d, f],
      [f, e]
    ]) {
      if (rail) rail.tube(...pair, 0.014, STEEL, chrome);
    }
    for (const x of [a, b]) if (rail) rail.tube([x[0], 0.663, x[2]], x, 0.015, INK, satin);
    if (glass)
      for (const [l, r, t, u] of [
        [a, b, c, d],
        [b, e, d, f]
      ]) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute([...l, ...r, ...t, ...r, ...u, ...t], 3));
        g.computeVertexNormals();
        glass.push(g);
      }
  }
}
function wheel(b) {
  b.add(new THREE.TorusGeometry(RIM, 0.019, 9, 48), GRIP, rubber);
  b.add(new THREE.TorusGeometry(RIM, 0.008, 7, 48).translate(0, 0, -0.013), INK, satin);
  for (const angle of [0, Math.PI, Math.PI * 1.5]) {
    b.add(
      new RoundedBoxGeometry(0.137, 0.033, 0.022, 1, 0.01).translate(0.093, 0, 0.004).rotateZ(angle),
      STEEL,
      chrome
    );
    b.add(new THREE.BoxGeometry(0.094, 0.015, 0.008).translate(0.08, 0, -0.006).rotateZ(angle), INK, satin);
  }
  for (const [r, d, z, c] of [
    [0.063, 0.049, 0, INK],
    [0.049, 0.031, -0.021, STEEL],
    [0.032, 0.013, -0.034, CHARCOAL]
  ]) {
    b.add(
      new THREE.CylinderGeometry(r, r, d, 24).rotateX(Math.PI / 2).translate(0, 0, z),
      c,
      c === STEEL ? chrome : satin
    );
  }
  for (let i = 0; i < 6; i++)
    b.blob(
      0.0045,
      0.0045,
      0.003,
      0.039 * Math.sin((i * Math.PI) / 3),
      0.039 * Math.cos((i * Math.PI) / 3),
      -0.037,
      INK,
      satin
    );
  pad(b, 0.018, 0.036, 0.034, 0, RIM, 0, 0xf6b030, satin, 0.007);
}
function engine(b) {
  pad(b, 0.532, 0.512, 0.733, 0, 0.853, -0.231, INK, satin, 0.134);
  pad(b, 0.538, 0.116, 0.735, 0, 0.792, -0.233, 0xffffff, accent, 0.047);
  pad(b, 0.535, 0.031, 0.722, 0, 0.738, -0.241, PEARL, satin, 0.013);
  pad(b, 0.421, 0.148, 0.537, 0, 1.052, -0.241, GRIP, satin, 0.064);
  for (const s of S) {
    for (let j = 0; j < 4; j++) b.box(0.011, 0.022, 0.269, s * 0.264, 0.875 + 0.031 * j, -0.217, GRIP, rubber);
    b.tube([s * 0.15, 0.52, 0.106], [s * 0.184, 0.674, -0.21], 0.031, STEEL, chrome);
    line(
      b,
      [
        [s * 0.204, 0.526, 0.12],
        [s * 0.261, 0.667, -0.036],
        [s * 0.215, 0.631, -0.218]
      ],
      0.016,
      GRIP,
      rubber
    );
  }
  for (let j = 0; j < 4; j++) pad(b, 0.216, 0.015, 0.02, 0, 0.868 + j * 0.029, -0.59, GRIP, rubber);
  pad(b, 0.32, 0.284, 0.584, 0, 0.525, -0.219, CHARCOAL, satin, 0.07);
  pad(b, 0.219, 0.798, 0.375, 0, 0.065, -0.181, INK, satin, 0.065);
  pad(b, 0.417, 0.035, 0.609, 0, -0.208, -0.24, CHARCOAL, satin, 0.016);
  pad(b, 0.059, 0.251, 0.303, 0, -0.512, -0.194, INK, satin, 0.03);
  b.add(
    new THREE.CylinderGeometry(0.069, 0.082, 0.535, 18).rotateX(Math.PI / 2).translate(0, -0.378, -0.23),
    INK,
    satin
  );
}
function screw(b) {
  for (let k = 0; k < 3; k++)
    b.add(
      new RoundedBoxGeometry(0.11, 0.196, 0.035, 1, 0.018)
        .rotateY(0.658)
        .translate(0.032, 0.109, 0)
        .rotateZ((k * 2 * Math.PI) / 3),
      STEEL,
      chrome
    );
  b.add(new THREE.CylinderGeometry(0.048, 0.046, 0.119, 14).rotateX(Math.PI / 2), STEEL, chrome);
}

function furnishings(b) {
  // The trailer renderer stores the stripe mask as a separate
  // attribute. Fold it into the same wet finish as the deck fittings.
  const hull = runaboutHullGeo(),
    a = hull.attributes;
  const part = new THREE.BufferAttribute(new Float32Array(a.position.count * 4), 4);
  for (let i = 0; i < part.count; i++) part.setXYZW(i, a.paint.getX(i), 0, 0.03, 0.39 - a.shine.getX(i) * 0.13);
  hull.setAttribute('motoPart', part);
  hull.deleteAttribute('shine');
  hull.deleteAttribute('paint');
  if (!hull.index) hull.setIndex(Array.from({ length: part.count }, (_, i) => i));
  b.parts.push(hull);
  sides(b);
  stern(b);
  bow(b);
  for (const s of S) {
    b.add(new THREE.CylinderGeometry(0.19, 0.216, 0.036, 20).translate(s * 0.52, 0.131, -0.385), INK, rubber);
  }
  b.add(new THREE.CylinderGeometry(0.076, 0.098, 0.146, 16).translate(0.52, 0.208, -0.385), STEEL, chrome);
  seat(b, 0.52);
  consoles(b);
  screen(b);
}

// One static atlas, with mechanical pointers so an update only moves
// two small objects. The right dial reads the same speed as the HUD.
const sweep = 4.57;
function instruments() {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 384;
  const c = canvas.getContext('2d');
  c.fillStyle = '#14232c';
  c.fillRect(0, 0, 768, 384);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const [x, label, div, scale] of [
    [192, 'RPM ×1000', 6, 1],
    [576, 'MPH', 5, 10]
  ]) {
    c.save();
    c.translate(x, 192);
    for (const [r, col] of [
      [181, '#63717b'],
      [174, '#d1dad8'],
      [164, '#14222d'],
      [158, '#203441']
    ]) {
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.fillStyle = col;
      c.fill();
    }
    c.font = 'bold 37px Arial';
    for (let i = 0; i <= div * 5; i++) {
      const a = (i / (div * 5) - 0.5) * sweep;
      const dx = Math.sin(a),
        dy = -Math.cos(a),
        major = i % 5 === 0,
        d = major ? 125 : 138;
      c.fillStyle = c.strokeStyle = scale === 1 && i > 25 ? '#ff8762' : '#e9f5ec';
      c.lineWidth = major ? 6 : 3;
      c.beginPath();
      c.moveTo(151 * dx, 151 * dy);
      c.lineTo(d * dx, d * dy);
      c.stroke();
      if (major) c.fillText(String((i / 5) * scale), 96 * dx, 96 * dy);
    }
    c.fillStyle = '#bbd7de';
    c.font = 'bold 23px Arial';
    c.fillText(label, 0, 58);
    c.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const group = new THREE.Group();
  group.position.set(HELM[0], DASH_Y, DASH_Z);
  group.rotation.x = DASH_TILT;
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.392, 0.196).rotateY(Math.PI),
    new THREE.MeshStandardNodeMaterial({ map, emissiveMap: map, emissive: 0x819a9c, roughness: 0.34 })
  );
  group.add(plate);
  const n = new THREE.BoxGeometry(0.005, 0.087, 0.004).translate(0, 0.029, 0);
  const m = new THREE.MeshBasicNodeMaterial({ color: 0xff693c });
  const pointers = S.map((s) => {
    const p = new THREE.Mesh(n, m);
    p.position.set(-s * 0.098, 0, -0.006);
    group.add(p);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, 0.01, 14).rotateX(Math.PI / 2),
      new THREE.MeshStandardNodeMaterial({ color: STEEL, metalness: 0.45, roughness: 0.26 })
    );
    cap.position.copy(p.position);
    cap.position.z -= 0.002;
    group.add(cap);
    return p;
  });
  function update(speed, rev) {
    pointers[0].rotation.z = sweep * (Math.min(1, (0.735 + rev * 3.52 + speed * 0.081) / 6) - 0.5);
    pointers[1].rotation.z = sweep * (Math.min(1, (speed * 2.23694) / 50) - 0.5);
  }
  return { group, update };
}

export function playerRunabout() {
  const group = new THREE.Group();
  group.name = 'PlayerMotorboat';
  const paint = uniform(new THREE.Color(0xffffff)),
    mat = coating(paint);
  const shell = mesh(furnishings, 'Marine upholstery and deck', mat);
  const panes = [];
  screen(null, panes);
  const glass = new THREE.Mesh(
    mergeGeometries(panes),
    new THREE.MeshStandardNodeMaterial({
      color: 0x92b6c9,
      roughness: 0.118,
      metalness: 0.06,
      transparent: true,
      opacity: 0.154,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  glass.name = 'Split windscreen';
  glass.material.forceSinglePass = true;
  const gauges = instruments();
  const helm = mesh(wheel, 'Helm', mat);
  helm.position.fromArray(HELM);
  const motor = mesh(engine, 'Outboard', mat);
  motor.position.fromArray(OUTBOARD);
  const prop = mesh(screw, 'Propeller', mat);
  prop.position.set(0, -0.378, -0.49);
  motor.add(prop);
  const chair = mesh((b) => seat(b, -0.52), 'Helm bolster', mat);
  const post = mesh(
    (b) => b.add(new THREE.CylinderGeometry(0.076, 0.087, 1, 16).translate(0, 0.5, 0), STEEL, chrome),
    'Adjustable pedestal',
    mat
  );
  post.position.set(-0.52, 0.14, -0.385);
  group.add(shell, glass, gauges.group, helm, motor, chair, post);
  function steer(k, dt) {
    const turn = k.steer ?? 0,
      rev = k.rev ?? 0;
    // Lift the bolster for short riders so the dashboard stays
    // below their sightline, including when the bow climbs a wave.
    const scale = k.paddlerRig?.s ?? 1;
    const lift = Math.max(0, 0.78 - 0.79 * scale);
    const slide = (1 - scale) * 0.65;
    post.scale.y = lift + 0.14;
    chair.position.set(0, lift, slide);
    k.seat.set(-0.52, 0.4 + lift, -0.36 + slide);
    motor.rotation.y = -turn * 0.5;
    prop.rotation.z += dt * (2 + 62 * rev) * Math.sign(k.speed);
    gauges.update(Math.abs(k.speed), rev);
    helm.rotation.set(TILT, 0, -turn * 1.1);
    for (let i = 0; i < 2; i++)
      k.hands[i]
        .set(i ? -RIM : RIM, 0, 0)
        .applyQuaternion(helm.quaternion)
        .add(helm.position);
    k.twist = turn * 0.12;
  }
  return {
    group,
    helm,
    motor,
    floor: FLOOR,
    steer,
    recolor(hex) {
      paint.value.setHex(hex);
    }
  };
}
