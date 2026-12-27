// The avatar creator's hats, hair pieces, glasses and costume beard (avatar-looks.js). Each is built in
// code the first time it's worn (no textures), in the head bone's space (+Y up the head, +Z the face, its origin the
// head joint at 1.52 m: pedestrians.js), coloured per vertex. They share two plain vertex-coloured standard
// materials (cloth and gloss), whose program the town's other vertex-coloured standard materials already use, so
// none adds a shader. Changing the look only rewrites the colours of the pieces worn (setTints), never per frame.
// controllers.js gives each of the player's rigs one set and places it on the head every frame (place).
import * as THREE from 'three/webgpu';
import { buildHelmetGeometry } from './motorcycles.js';
import { headFit, jawWidthMM } from './avatar-shape.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const HEAD_Y = 1.52, HEAD_Z = -0.012; // the head joint in the bind pose
const CLOTH = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.82 });
const GLOSS = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.55 });
CLOTH.name = 'AvatarCloth';
GLOSS.name = 'AvatarGloss';
export const ACCESSORY_MATERIALS = [CLOTH, GLOSS];

// Fixed trim and the independently editable dyes.
const SLOT = { ACCENT: 0, HAIR: 1, FIXED: 2, FRAME: 3, HELMET: 4 };
const tints = [new THREE.Color(0x2a8a8a),new THREE.Color(0x3a2a1a),null,new THREE.Color(0x18191b),new THREE.Color(0xe6ecee)];
const _c = new THREE.Color();

// One part of a piece: a geometry in the bind pose's metres (moved to the head joint's space here), its colour slot,
// its fixed colour and a per-vertex shade (ribs, strands) as a function of the vertex
function part(geo, slot, hex = 0xffffff, shade = null) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  g.translate(0, -HEAD_Y, -HEAD_Z);
  const n = g.attributes.position.count;
  const shades = new Float32Array(n).fill(1);
  if (shade) {
    const p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < n; i++) shades[i] = shade(v.fromBufferAttribute(p, i).add({ x: 0, y: HEAD_Y, z: HEAD_Z }));
  }
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.userData = { slots: new Uint8Array(n).fill(slot), fixed: new THREE.Color(hex), shades };
  return g;
}

// Parts into one geometry, keeping each vertex's slot, fixed colour and shade for setTints
function piece(parts) {
  const geo = mergeGeometries(parts);
  const n = geo.attributes.position.count;
  const slots = new Uint8Array(n), shades = new Float32Array(n), fixed = new Float32Array(n * 3);
  let at = 0;
  for (const p of parts) {
    const k = p.attributes.position.count;
    slots.set(p.userData.slots, at);
    shades.set(p.userData.shades, at);
    for (let i = 0; i < k; i++) p.userData.fixed.toArray(fixed, (at + i) * 3);
    at += k;
  }
  geo.userData = { slots, shades, fixed };
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  paint(geo);
  return geo;
}

function paint(geo, dyes = tints) {
  const { slots, shades, fixed } = geo.userData, col = geo.attributes.color;
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (s === SLOT.FIXED) _c.fromArray(fixed, i * 3);
    else _c.copy(dyes[s]);
    col.setXYZ(i, _c.r * shades[i], _c.g * shades[i], _c.b * shades[i]);
  }
  col.needsUpdate = true;
}

// A tube through `points` (bind metres), `radius(t, angle)` thick along it, flattened across by `flat` (1 round)
function loft(points, radius, { segments = 24, radial = 10, flat = 1, closed = false, capped = true } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed);
  const frames = curve.computeFrenetFrames(segments, closed);
  const pos = [], index = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, c = curve.getPointAt(t);
    const N = frames.normals[i], B = frames.binormals[i];
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2, r = radius(t, a);
      pos.push(c.x + r * (Math.cos(a) * N.x + flat * Math.sin(a) * B.x),
        c.y + r * (Math.cos(a) * N.y + flat * Math.sin(a) * B.y),
        c.z + r * (Math.cos(a) * N.z + flat * Math.sin(a) * B.z));
    }
  }
  for (let i = 0; i < segments; i++) for (let j = 0; j < radial; j++) {
    const a = i * radial + j, b = i * radial + (j + 1) % radial;
    // The increasing angle points along the binormal at zero. Cross it with
    // the tangent in that order to get the outward normal.
    index.push(a, b, a + radial, b, b + radial, a + radial);
  }
  if (capped && !closed) for (const [ring, flip] of [[0, true], [segments, false]]) {
    const c = curve.getPointAt(ring / segments), at = pos.length / 3;
    pos.push(c.x, c.y, c.z);
    for (let j = 0; j < radial; j++) {
      const a = ring * radial + j, b = ring * radial + (j + 1) % radial;
      if (flip) index.push(at, b, a); else index.push(at, a, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// Around the head over the top, ear to ear: an arc of radius r about (0, cy, cz), tipped `tip` towards the face
function arc(r, cy, cz, from, to, tip = 0, n = 20, ry = 1) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = from + (to - from) * (i / n);
    out.push([Math.sin(a) * r, cy + Math.cos(a) * r * ry, cz + Math.cos(a) * r * Math.sin(tip)]);
  }
  return out;
}

// Sew the bottom edge back into the scalp, then follow the skull up to the crown.
// Each row is [height, half width, half depth, centre Z, rise at the forehead, shade]
// in bind millimetres. Keeping the folded edge and outside in one surface closes
// the silhouette even when looking up under the hat or wearing it over a bald head.
// Optional columns continue a soft crown sideways, turn the section as it
// folds, or cut points into the cuff. The band and the crown share the same fit.
function hatShell(rows, { knit = false, fur = false, fixed, n = knit ? 144 : 96 } = {}) {
  const pos = [], index = [], tones = [];
  for (const [y, w, d, z, rise, shade = 1, offset = 0, degrees = 0, points = 0] of rows) {
    const bend = degrees * Math.PI / 180;
    const start = pos.length / 3;
    for (let j = 0; j < n; ++j) {
      const a = 2 * Math.PI * j / n, front = Math.cos(a);
      // Fine ribs for wool, six pressed seams for woven fabric. Fade the
      // grooves where the panels draw together under the button.
      const groove = knit ? (j % 2) : (j % (n / 6) === 0 ? 1 : 0);
      const indent = groove * Math.min(1, w / 42);
      const nap = fur ? Math.sin(17 * a + y * .19) + .65 * Math.cos(37 * a - y * .27) : 0;
      const radius = 1 + (fur ? nap * .012 : -indent * (knit ? .006 : .009));
      const x = w * Math.sin(a) * radius;
      const edge = points * Math.abs((j % (n / 8)) * 16 / n - 1);
      pos.push(.001 * (offset + x * Math.cos(bend)), .001 * (y + rise * front + edge - x * Math.sin(bend) + nap),
        .001 * (z + d * front * radius));
      tones.push(shade * (fur ? 1 + nap * .072 : 1 - indent * (knit ? .23 : .31)));
      if (start) {
        const i = start + j, next = start + (j + 1) % n;
        index.push(i - n, next - n, i, i, next - n, next);
      }
    }
  }
  const last = pos.length / 3 - n;
  for (let i = 2; i < n; i++) index.push(last, last + i - 1, last + i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const shell = part(g, fixed === undefined ? SLOT.ACCENT : SLOT.FIXED, fixed);
  for (let i = 0; i < index.length; ++i) shell.userData.shades[i] = tones[index[i]];
  return shell;
}

// A short curved baseball bill. Width and length are independent so the tip
// can round off without the sides flaring past the temples. The back edge
// sinks into the crown. Bevel the exposed edge and darken the underside.
function capBill() {
  const pos = [], index = [], n = 40;
  const rows = [[0, 0], [.6, 0], [.96, 0], [.995, -.3], [1, -1], [1, -3.1], [.992, -4], [.96, -4.2], [.6, -4.2], [0, -4.2]];
  for (const [t, drop] of rows) {
    const start = pos.length / 3;
    for (let j = 0; j <= n; ++j) {
      const a = Math.PI * (j / n - .5), u = Math.sin(a);
      const rear = 77 - 45 * u ** 2, tip = 97 + 60 * Math.cos(a);
      const z = rear + t * (tip - rear);
      const x = u * (77 + 2.5 * Math.sin(Math.PI * t));
      const y = 1666 - 10 * u ** 2 - .125 * (z - 83) + drop;
      pos.push(x * .001, y * .001, z * .001);
      if (start && j) {
        const b = start + j, a = b - n - 1;
        index.push(a - 1, b - 1, a, a, b - 1, b);
      }
    }
  }
  // Separate side edges keep the flat top and bottom normals intact.
  for (const side of [0, n]) {
    const start = pos.length / 3;
    for (let i = 0; i < rows.length; ++i) {
      const k = 3 * (side + i * (n + 1));
      pos.push(pos[k], pos[k + 1], pos[k + 2]);
    }
    for (let i = 0; i < rows.length / 2 - 1; ++i) {
      const a = start + i, b = start + rows.length - 1 - i;
      if (side) index.push(a, a + 1, b, b, a + 1, b - 1);
      else index.push(a, b, a + 1, b, b - 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return part(g, SLOT.ACCENT, 0, v => v.y < 1.664 - .010 * (v.x / .078) ** 2 - .125 * (v.z - .083) ? .55 : .94);
}

const BUILD = {
  catEars() {
    // above the hair's shell at its fullest (2 cm out from the head), so long full hair doesn't bury them
    const band = loft(arc(0.114, 1.64, -0.012, -1.42, 1.42, 0.12, 20, 1.12), () => 0.0052, { segments: 36, radial: 8, flat: 0.55 });
    const parts = [part(band, SLOT.FIXED, 0x262224)];
    for (const side of [-1, 1]) {
      const a = side * 0.62, x = Math.sin(a) * 0.118, y = 1.64 + Math.cos(a) * 0.118 * 1.12;
      // a flattened three-sided pyramid, tipped out from the head, and its pink inner wedge just in front
      const ear = new THREE.ConeGeometry(0.036, 0.07, 3, 1);
      ear.rotateY(Math.PI / 6);
      ear.scale(1, 1, 0.42);
      ear.rotateZ(-a * 0.95);
      ear.translate(x * 1.02, y + 0.02, 0.0);
      const inner = new THREE.ConeGeometry(0.023, 0.046, 3, 1);
      inner.rotateY(Math.PI / 6);
      inner.scale(1, 1, 0.3);
      inner.rotateZ(-a * 0.95);
      inner.translate(x * 1.02 - Math.sin(a) * 0.004, y + 0.015, 0.0095);
      parts.push(part(ear, SLOT.FIXED, 0x262224), part(inner, SLOT.FIXED, 0xeda3b5));
    }
    return { geo: piece(parts), mat: CLOTH };
  },
  helmet() {
    // The actual vented riding shell, with the strap and liner left dark.
    const geo = buildHelmetGeometry('bike'), parts = geo.attributes.motoPart;
    const slots = new Uint8Array(parts.count);
    for (let i=0; i<parts.count; i++) slots[i] = parts.getX(i) ? SLOT.HELMET : SLOT.FIXED;
    geo.userData = { slots, fixed:geo.attributes.color.array.slice(), shades:new Float32Array(parts.count).fill(1) };
    geo.computeBoundingBox();
    paint(geo);
    return {geo,mat:CLOTH};
  },
  cap() {
    const crown = hatShell([
      [1649, 76, 85, -12, 12, .34], [1647, 92, 104, -14, 13, .48],
      [1648, 95, 107, -14, 13, .72], [1650, 95.5, 107.5, -14, 13, 1.05],
      [1654, 95.5, 108, -14, 13, .94], [1655, 95, 107.5, -14, 13, .68],
      [1657, 95.4, 108, -14, 13], [1681, 95, 109, -14, 12],
      [1704, 92, 108, -15, 8], [1722, 84, 100, -15, 5],
      [1737, 73, 86, -15, 3], [1749, 56, 65, -15, 1],
      [1758, 37, 43, -15, 0], [1763, 17, 19, -14, 0], [1764, 6, 7, -14, 0]
    ]);
    const button = new THREE.SphereGeometry(.008, 16, 8).scale(1, .51, 1).translate(0, 1.764, -.014);
    return { geo: piece([crown, capBill(), part(button, SLOT.ACCENT)]), mat: CLOTH };
  },
  beanie() {
    // The rolled cuff dips behind the ears. A softer crown gathers toward
    // the back, with a narrow shadow just above the fold.
    const wool = hatShell([
      [1638, 73, 80, -11, 20, .34], [1634, 93, 103, -13, 22, .55],
      [1635, 98, 108, -13, 22, .84], [1639, 100, 111, -13, 22, 1.05],
      [1651, 101, 114, -14, 21, 1.06], [1668, 101, 115, -14, 19, 1.07],
      [1672, 100, 114, -14, 19, 1.1], [1674, 97, 111, -14, 19, .98],
      [1673, 95, 109, -14, 19, .48], [1678, 95, 109, -14, 18, .88],
      [1696, 94, 107, -15, 15], [1717, 86, 99, -16, 10],
      [1735, 75, 85, -19, 8], [1749, 63, 69, -21, 6],
      [1760, 48, 51, -24, 4], [1768, 31, 34, -28, 3],
      [1772, 16, 17, -31, 1], [1773, 3, 3, -32, 0]
    ], { knit: true });
    return { geo: piece([wool]), mat: CLOTH };
  },
  santaHat(crowd = false) {
    const n = crowd ? 24 : 96;
    // Drape to the right, clear of the driver's window. Keeping the same
    // cut on foot and seated avoids a side swap halfway through the door.
    const crown = hatShell([
      [1657, 96, 107, -14, 19, .5], [1678, 99, 111, -14, 18, .68],
      [1691, 98, 112, -15, 16, .88], [1706, 99, 110, -16, 14, 1, -2, -4],
      [1725, 95, 105, -18, 11, .97, -7, -8], [1746, 89, 95, -19, 8, 1, -15, -15],
      [1770, 81, 84, -20, 6, 1, -27, -24], [1794, 68, 70, -22, 4, .98, -46, -40],
      [1810, 56, 59, -23, 2, 1, -66, -61], [1816, 46, 48, -23, 0, 1, -88, -86],
      [1810, 37, 39, -22, 0, 1, -110, -109], [1793, 28, 31, -21, 0, 1, -130, -134],
      [1770, 19, 22, -19, 0, 1, -143, -154], [1740, 9, 11, -17, 0, .8, -151, -170]
    ], { n });
    const band = hatShell([
      [1639, 73, 80, -11, 20, .48], [1633, 94, 105, -13, 22, .71], [1635, 101, 112, -13, 22, .91],
      [1642, 106, 117, -14, 22], [1652, 108, 120, -14, 21], [1665, 108, 120, -14, 20],
      [1676, 106, 118, -14, 19], [1682, 102, 115, -14, 18], [1684, 95, 107, -14, 18, .73]
    ], { fixed: 0xfff7e9, fur: true, n });
    const pom = new THREE.SphereGeometry(.038, crowd ? 10 : 36, crowd ? 7 : 22);
    const p = pom.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const tuft = 1 + .031 * Math.sin(x * 380 + z * 115) * Math.cos(y * 415) + .027 * Math.cos(z * 377 + y * 231);
      p.setXYZ(i, -.154 + x * tuft, 1.721 + y * tuft * 1.08, -.016 + z * tuft);
    }
    pom.computeVertexNormals();
    return { geo: piece([crown, band, part(pom, SLOT.FIXED, 0xfff7e9)]), mat: CLOTH };
  },
  elfHat(crowd = false) {
    const n = crowd ? 24 : 96;
    const crown = hatShell([
      [1643, 96, 107, -14, 20, .56], [1676, 98, 111, -14, 18, .82],
      [1700, 97, 111, -15, 13], [1720, 91, 104, -17, 11, 1, -3, -6],
      [1746, 83, 90, -19, 8, 1, -8, -10], [1774, 72, 77, -21, 4, 1, -14, -15],
      [1805, 58, 62, -22, 2, 1, -24, -23], [1834, 44, 46, -23, 0, 1, -39, -32],
      [1858, 31, 32, -24, 0, 1, -58, -49], [1874, 20, 21, -24, 0, 1, -80, -72],
      [1877, 12, 12, -24, 0, 1, -104, -94], [1869, 6, 6, -24, 0, .89, -124, -127]
    ], { n });
    const band = hatShell([
      [1640, 73, 80, -11, 20, .45], [1635, 96, 106, -13, 22, .77],
      [1639, 102, 113, -13, 22], [1658, 104, 116, -14, 21],
      [1662, 104, 117, -14, 18, 1, 0, 0, 41], [1666, 101, 114, -14, 18, 1, 0, 0, 41],
      [1665, 90, 100, -14, 18, .55, 0, 0, 41]
    ], { fixed: 0xcd2736, n });
    const ball = new THREE.SphereGeometry(.018, crowd ? 8 : 20, crowd ? 6 : 14).translate(-.135, 1.853, -.024);
    const rim = new THREE.TorusGeometry(.0175, .0016, crowd ? 3 : 6, crowd ? 8 : 22).rotateX(Math.PI / 2).rotateZ(-.46).translate(-.135, 1.853, -.024);
    const bell = part(ball, SLOT.FIXED, 0xffba33, v => .86 + .3 * Math.sin((v.y - 1.853) * 107));
    return { geo: piece([crown, band, bell, part(rim, SLOT.FIXED, 0xffdb72)]), mat: CLOTH };
  },
  santaBeard(crowd = false) {
    // Curl in under the chin, rise along the cheeks and fan out onto the chest.
    // The swept ridges and their shadows follow the same locks around the jaw.
    const beard = new THREE.SphereGeometry(1, crowd ? 24 : 96, crowd ? 12 : 40);
    const p = beard.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), t = (p.getY(i) + 1) * .5;
      const a = Math.atan2(x, z), side = x * x, sweep = Math.sin(8 * t + 3 * a);
      const wave = Math.sin(12 * a + 1.28 * sweep) + .44 * Math.sin(27 * a - t * 9);
      const w = (.082 + .024 * t) * (1 + .042 * wave);
      const y = 1.386 + .162 * t + .15 * side * t + .006 * wave * (1 - t) * Math.hypot(x, z);
      p.setXYZ(i, x * w, y, .078 + .05 * (1 - t) ** 2 + z * (.052 + .005 * wave) - .097 * side * t);
    }
    beard.computeVertexNormals();
    const fall = part(beard, SLOT.FIXED, 0xfff6e6, v => {
      const t = (v.y - 1.386) / .162;
      const a = Math.atan2(v.x, v.z - .078 - .05 * (1 - t) ** 2);
      const flow = Math.sin(t * 11 + a * 3);
      return .91 + .077 * Math.sin(a * 15 + flow) + .072 * Math.cos(60 * a + flow * 5);
    });
    const half = [[.014, 1.566, .102], [.033, 1.558, .1], [.05, 1.545, .093], [.064, 1.54, .082], [.076, 1.546, .069]];
    const curl = loft([...half.slice().reverse().map(([x, y, z]) => [-x, y, z]), [0, 1.565, .099], ...half],
      (t, a) => {
        const u = 2 * Math.abs(t - .5);
        const r = .001 + (.015 - .008 * Math.exp(-72 * u * u)) * (1 - u ** 2.8);
        return r * (1 + .065 * Math.sin(a * 6 + t * 3));
      }, { radial: crowd ? 6 : 20, segments: crowd ? 12 : 44 });
    const moustache = part(curl, SLOT.FIXED, 0xfff9ed, v => .96 + .079 * Math.cos(v.y * 701 + Math.abs(v.x) * 301));
    return { geo: piece([fall, moustache]), mat: CLOTH };
  },
  headband() {
    // Follow the skull from behind one ear to the other, turning both ends inward.
    const half = [[0, 1.758, .011], [.031, 1.753, .01], [.061, 1.737, .007], [.083, 1.709, .003],
      [.093, 1.677, -.004], [.093, 1.646, -.01], [.087, 1.626, -.018]];
    const band = loft([...half.slice(1).reverse().map(([x, y, z]) => [-x, y, z]), ...half],
      t => .0085 - .003 * (2 * t - 1) ** 6, { segments: 48, radial: 12, flat: .55 });
    // a bow at the top of the head, centred: two loops and the knot between
    const top = [0, 1.763, .011];
    const loops = [-1, 1].map((side) => loft([
      top, [side * 0.022, top[1] + 0.014, top[2] + 0.004], [side * 0.042, top[1] + 0.006, top[2] + 0.002],
      [side * 0.036, top[1] - 0.008, top[2]], [side * 0.012, top[1] - 0.002, top[2] + 0.002], top
    ], (t) => 0.006 + 0.004 * Math.sin(t * Math.PI), { segments: 20, radial: 8, flat: 0.45, capped: false }));
    const knot = new THREE.SphereGeometry(0.0085, 10, 8);
    knot.scale(1, 0.85, 0.7);
    knot.translate(...top);
    return { geo: piece([part(band, SLOT.ACCENT), ...loops.map((l) => part(l, SLOT.ACCENT, 0, () => 0.95)), part(knot, SLOT.ACCENT, 0, () => 0.8)]), mat: CLOTH };
  },
  crown() {
    // a small gold band set on the crown of the head, three points, a stone at the front in the accent
    const tilt = (g) => { g.rotateX(-0.12); g.translate(0, 1.752, -0.022); return g; };
    const band = tilt(new THREE.CylinderGeometry(0.052, 0.049, 0.022, 32, 1, true));
    const inner = tilt(new THREE.CylinderGeometry(0.0495, 0.0465, 0.022, 32, 1, true).scale(-1, 1, 1));
    const parts = [part(band, SLOT.FIXED, 0xd4a93c), part(inner, SLOT.FIXED, 0xa07a22)];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const spike = new THREE.ConeGeometry(0.014, 0.028, 4, 1);
      spike.scale(1, 1, 0.45);
      spike.rotateY(-a);
      spike.translate(Math.sin(a) * 0.051, 0.025, Math.cos(a) * 0.051);
      const ball = new THREE.SphereGeometry(0.004, 8, 6).translate(Math.sin(a) * 0.051, 0.04, Math.cos(a) * 0.051);
      parts.push(part(tilt(spike), SLOT.FIXED, 0xe0b748), part(tilt(ball), SLOT.FIXED, 0xf0d070));
    }
    const stone = new THREE.SphereGeometry(0.0055, 10, 6).scale(1, 1, 0.5).translate(0, 0, 0.052);
    parts.push(part(tilt(stone), SLOT.ACCENT));
    return { geo: piece(parts), mat: GLOSS };
  },
  round() {
    return { geo: piece(glasses(false)), mat: GLOSS };
  },
  frames() {
    return { geo: piece(glasses(false, true)), mat: CLOTH };
  },
  bun() {
    // Wind the hair around a shallow hollow, hiding the tie under the
    // lowest turn. Let the ridges and the strand shading turn together.
    const coil = new THREE.SphereGeometry(.044, 64, 40);
    const pos = coil.attributes.position;
    const curl = (a, z) => a * 9 + z * 138 + .42 * Math.cos(4 * a - z * 49);
    for (let i = 0; i < pos.count; ++i) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const radius = Math.hypot(x, y) / .044;
      const a = Math.atan2(y, x);
      const d = .98 + radius * (.049 * Math.sin(curl(a, z)) + .026 * Math.cos(5 * a + z * 87));
      const tuck = .018 * (1 - radius) ** 3;
      pos.setXYZ(i, x * d * 1.16, 1.749 + y * d, -.082 + z * d + tuck);
    }
    coil.computeVertexNormals();
    const tie = new THREE.TorusGeometry(.027, .004, 6, 22).rotateX(.65).translate(0, 1.722, -.071);
    return { geo: piece([part(coil, SLOT.HAIR, 0, v => {
      const x = v.x / 1.16, y = v.y - 1.749, z = v.z + .082;
      const a = Math.atan2(y, x), wave = curl(a, z);
      const light = .52 + .49 * Math.min(1, Math.hypot(x, y) / .021);
      return light * (1.04 + .36 * Math.sin(wave) + .22 * Math.sin(wave * 3 + z * 79));
    }), part(tie, SLOT.FIXED, 0x211d21)]), mat: CLOTH };
  },
  shades() {
    return { geo: piece(glasses(true)), mat: GLOSS };
  },
  ponytail() {
    // The gathered centre tapers inside the longer locks. Each lock
    // leaves the same tie, then takes its own path to a finer end.
    const segments = 23, radial = 56;
    const wave = (a, t) => a - .49 * t + .14 * Math.sin(5 * t + a);
    const tail = loft([[0, 1.658, -.105], [0, 1.641, -.133], [.004, 1.586, -.164],
      [-.003, 1.52, -.168], [-.001, 1.474, -.157]], (t, a) => {
      const r = .016 + .014 * Math.sin(Math.PI * t) - .014 * t ** 3;
      const phi = wave(a, t);
      const gather = 1 - .15 * Math.exp(-(((t - .122) / .041) ** 2));
      return r * gather * (1 + .065 * Math.sin(phi * 6 + 3 * t) + .05 * Math.sin(phi * 11)
        + .018 * Math.cos(phi * 24 + 4 * t));
    }, { segments, radial });
    const pos = tail.attributes.position;
    const shades = new Float32Array(pos.count).fill(.74);
    for (let i = 0; i <= segments; ++i) {
      const t = i / segments;
      for (let j = 0; j < radial; ++j) {
        const k = i * radial + j, a = j * Math.PI * 2 / radial, phi = wave(a, t);
        const cut = .008 * Math.sin(a * 8) + .004 * Math.sin(21 * a) + .003 * Math.cos(6 * a);
        pos.setY(k, pos.getY(k) + cut * t ** 7);
        shades[k] = .92 + .17 * Math.sin(6 * phi + 3 * t) + .18 * Math.sin(11 * phi)
          + .12 * Math.cos(22 * phi - 2 * t);
      }
    }
    tail.computeVertexNormals();
    const locks = part(tail, SLOT.HAIR);
    for (let i = 0; i < tail.index.count; ++i) locks.userData.shades[i] = shades[tail.index.getX(i)];
    const parts = [locks];
    for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8;
      const fine = k % 4 === 1;
      const dx = Math.cos(a), dz = Math.sin(a);
      const s = Math.sin(11 * a + .2), d = Math.cos(7 * a);
      const r = fine ? .0021 : .0073 + .0012 * d;
      const strand = loft([
        [dx * .009, 1.646, -.127 + dz * .006],
        [dx * .022, 1.615, -.154 + dz * .016],
        [.004 + dx * (fine ? .034 : .027), 1.567, -.167 + dz * .025],
        [-.004 + dx * .024 + .004 * s, 1.505, -.168 + dz * .019],
        [dx * .013 + .009 * s, 1.46 + .015 * d + .009 * s, -.158 + dz * .012 + .009 * d]
      ], (t, phi) => r * (.5 + .54 * Math.sin(t * 3.7) - .22 * t ** 4)
          * (1 + .13 * Math.sin(3 * phi + t * 4)), { segments:16, radial:6, flat:.69 });
      parts.push(part(strand, SLOT.HAIR, 0, v =>
        1.06 + .15 * s + .16 * Math.sin(v.x * 694 + v.z * 329 + a) + .12 * d));
    }
    const tie = new THREE.TorusGeometry(.0215, .0045, 8, 26);
    tie.rotateX(-.72);
    tie.translate(0, 1.644, -.128);
    parts.push(part(tie, SLOT.FIXED, 0x1e1c1c));
    return { geo: piece(parts), mat: CLOTH };
  },
  puffs() {
    // Smaller coils on the two outer silhouettes catch rim light.
    const parts = [];
    for (const side of [-1, 1]) {
      const puff = new THREE.SphereGeometry(.047, 52, 34);
      const p = puff.attributes.position;
      function wave(x, y, z) {
        return Math.sin(x * 260 + side) * Math.sin(y * 233 + .4) * Math.sin(z * 255 + 2)
          + .45 * Math.sin(x * 525 + y * 320) * Math.cos(y * 453 - z * 324);
      }
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const k = 1 + .092 * wave(x, y, z)
          + .038 * Math.sin(x * 749 + z * 296) * Math.cos(y * 676 + z * 501);
        p.setXYZ(i, side * .074 + x * k, 1.72 + y * k * .94, -.025 + z * k);
      }
      puff.computeVertexNormals();
      parts.push(part(puff, SLOT.HAIR, 0, v => {
        const x = v.x - side * .074, y = (v.y - 1.72) / .94, z = v.z + .025;
        const ring = Math.sin(x * 894 + y * 556) * Math.cos(z * 850 - y * 623);
        return 1.13 + .43 * wave(x, y, z) + .41 * ring;
      }));
    }
    return { geo: piece(parts), mat: CLOTH };
  }
};

// Glasses at the eyes (portrait.js: their line at about 1.627 m, the bridge of the nose about 95 mm ahead of the
// head's axis): round wire frames, or shades with dark lenses, and their arms back to the ears
function glasses(shades, square = false) {
  const y = 1.627, z = 0.097, ex = 0.032;
  const parts = [];
  for (const side of [-1, 1]) {
    const cx = side * ex, rim = square ? .024 : shades ? 0.024 : 0.021;
    const curve = v => Math.sign(v) * Math.pow(Math.abs(v), .54);
    const ring = square ? loft(Array.from({length: 32}, (_, i) => {
      const a = Math.PI * i / 16;
      return [rim * curve(Math.cos(a)), .016 * curve(Math.sin(a)), 0];
    }), t => .002 + .00065 * Math.sin(t * Math.PI * 2), { closed: true, capped: false, segments: 36, radial: 7 })
      : new THREE.TorusGeometry(rim, shades ? .0028 : .00135, 6, 36);
    if (shades) ring.scale(1.1, 0.86, 1);
    ring.rotateY(side * 0.12);
    ring.translate(cx, y, z - 0.002);
    parts.push(part(ring, SLOT.FRAME));
    if (shades) {
      const lens = new THREE.CircleGeometry(rim, 24);
      lens.scale(1.1, 0.86, 1);
      lens.rotateY(side * 0.12);
      lens.translate(cx, y, z - 0.0015);
      const back = lens.clone().scale(-1, 1, 1);
      back.translate(2 * cx, 0, -0.001);
      parts.push(part(lens, SLOT.FIXED, 0x0e1114), part(back, SLOT.FIXED, 0x0e1114));
    }
    // the arm, from the frame's outer edge back over the ear
    const arm = loft([[side * (ex + rim * (shades ? 1.08 : 1)), y + 0.002, z - 0.006], [side * 0.08, y + 0.004, 0.06],
      [side * .088, y + .004, -.002], [side * .083, y - .008, -.027]], () => .0016, { segments: 16, radial: 7 });
    parts.push(part(arm, SLOT.FRAME));
  }
  // Join the two inner rims at their actual width, leaving the lenses clear.
  const inner = square ? .0084 : shades ? .0063 : .0116;
  const bridge = loft([[-inner, y + .004, z + .001], [0, y + .008, z + .004], [inner, y + .004, z + .001]],
    t => (shades ? .0022 : square ? .0019 : .00135) * (1 - .22 * Math.sin(t * Math.PI)), { segments: 12, radial: 8 });
  parts.push(part(bridge, SLOT.FRAME));
  return parts;
}

// One instanced draw per kind of hat or beard. These lighter meshes never
// enter the player's dye cache, even when they wear the same costume.
export function festiveAccessory(id, accent, capacity) {
  const { geo, mat } = BUILD[id](true);
  paint(geo, [new THREE.Color(accent)]);
  geo.userData = {};
  const m = new THREE.InstancedMesh(geo, mat, capacity);
  m.name = id;
  m.count = 0;
  m.frustumCulled = false;
  m.receiveShadow = true;
  return m;
}

const cache = new Map();
function pieceOf(id) {
  if (!id || id === 'none' || !BUILD[id]) return null;
  if (!cache.has(id)) cache.set(id, BUILD[id]());
  return cache.get(id);
}

// The colours the worn pieces take (a resolved look's accent and hair), rewritten into the pieces already built
const silver = new THREE.Color(0xcecbc4);
let latestAccent, latestHair, latestGray, latestFrame, latestHelmet;
export function setTints(accent, hair, gray = 0, frame = 0x18191b, helmet = 0xe6ecee) {
  if (latestAccent === accent && latestHair === hair && latestGray === gray && latestFrame === frame && latestHelmet === helmet) return;
  latestAccent = accent;
  latestHair = hair;
  latestGray = gray;
  latestFrame = frame;
  latestHelmet = helmet;
  tints[SLOT.FRAME].setHex(frame);
  tints[SLOT.HELMET].setHex(helmet);
  tints[SLOT.ACCENT].setHex(accent);
  tints[SLOT.HAIR].setHex(hair).lerp(silver, (gray * .01) ** 1.6);
  for (const { geo } of cache.values()) paint(geo);
}

const KINDS = ['headwear', 'hair', 'eyes', 'costume'];
// One rig's set of hats, hair, glasses and costume pieces. Each piece gets a mesh of its own the
// first time it's worn, kept after: a mesh drawn once stays tied to the geometry it was first drawn with, so swapping
// one mesh's geometry would leave the new piece undrawn. Nothing worn is a bare stand-in, never drawn.
export function makeAccessories(scene, who, run) {
  for (const old of scene.children.filter((c) => c.name.startsWith(`PlayerAvatar-${who}-`) && c.userData.run !== run)) scene.remove(old);
  const set = { scene, who, run, meshes: {}, worn: { headwear: null, hair: null, eyes: null, costume: null }, flat: 0 };
  for (const kind of KINDS) set[kind] = set.none = set.none || new THREE.Object3D();
  set.none.visible = false;
  return set;
}

// Bend about the elastic. The middle of the tail sits farther back
// than the tips, so a shear along its arc lets the ends follow later.
// Fold this into each wearer's matrix. All views can share the mesh.
const tie = new THREE.Vector3(0, 1.644 - HEAD_Y, -.128 - HEAD_Z);
const hanging = new THREE.Vector3(0, -.19, -.031).normalize();
const tip = new THREE.Vector3(), rotation = new THREE.Quaternion();
const swing = new THREE.Matrix4(), pivot = new THREE.Vector3();
function swingTail(mesh, bend) {
  const { x, y, z, w } = bend;
  const flex = THREE.MathUtils.clamp(17 * (w - x), -.45, .45);
  tip.set(w + .031 * flex, -.19 + y, -.031 + z).normalize();
  swing.makeRotationFromQuaternion(rotation.setFromUnitVectors(hanging, tip));
  swing.elements[8] += flex;
  swing.elements[5] -= 1.4 * y;
  pivot.copy(tie).applyMatrix4(swing).negate().add(tie);
  mesh.matrix.multiply(swing.setPosition(pivot));
}

function meshOf(set, kind, id) {
  let m = set.meshes[id];
  if (m) return m;
  const p = pieceOf(id);
  m = set.meshes[id] = new THREE.Mesh(p.geo, p.mat);
  m.name = `PlayerAvatar-${set.who}-${id}`;
  m.userData.run = set.run;
  m.visible = false;
  m.castShadow = kind !== 'eyes';
  m.matrixAutoUpdate = false;
  m.frustumCulled = false;
  set.scene.add(m);
  return m;
}

// Dress a set in the pieces returned by resolveLook in avatar-looks.js.
export function wear(set, look) {
  set.fit = look.look ? headFit(look) : 1;
  set.beardWidth = look.look && look.costume === 'santaBeard' ? 1 + jawWidthMM(look) * .007 : 1;
  set.flat = look.flat || 0; // the hair under the headwear is pressed down this much (pedestrians.js style.w)
  for (const [kind, id] of [['headwear', look.headwear], ['hair', look.hairAddOn], ['eyes', look.eyewear], ['costume', look.costume]]) {
    const m = pieceOf(id) ? meshOf(set, kind, id) : set.none;
    if (set[kind] !== m) set[kind].visible = false;
    set[kind] = m;
    set.worn[kind] = m === set.none ? null : id;
  }
}

const _q = new THREE.Quaternion();
const _t = new THREE.Vector3();
const HEAD = 2 * 8; // the head bone's place in a rig's pose (pedestrians.js BONE.HEAD)
// Place a set on the rig's head as it was last posed, or hide it. `hat` false hides the headwear and the hair's
// add-on (under a helmet), `on` false all of it (the rig hidden, or the view from inside the head).
export function place(set, rig, on, hat = true) {
  const a = rig.pose, shown = Boolean(on && a && a[HEAD + 7] > 0);
  let posed = false;
  for (const kind of KINDS) {
    const m = set[kind];
    const tucked = kind === 'hair' && set.flat === 1 && (set.worn.hair !== 'ponytail' || set.worn.headwear !== 'cap');
    m.visible = shown && !!set.worn[kind] && !tucked && (kind === 'eyes' || kind === 'costume' || hat);
    if (!m.visible) continue;
    if (!posed) {
      posed = true;
      _q.set(a[HEAD], a[HEAD + 1], a[HEAD + 2], a[HEAD + 3]);
    }
    const s = a[HEAD + 7];
    // Use the very same transform as the editable skull, including age and frame.
    m.quaternion.copy(_q);
    m.position.copy(rig.bind[2]).applyQuaternion(_q).multiplyScalar(s).add(_t.set(a[HEAD + 4], a[HEAD + 5], a[HEAD + 6]));
    m.scale.setScalar(s * set.fit);
    if (kind === 'costume') m.scale.x *= set.beardWidth;
    if (rig.perched && Number.isFinite(rig.headroom) && (kind === 'headwear' || kind === 'hair')) {
      // Fold down from the band only as far as the sloping roof requires.
      const peak = m.geometry.boundingBox.max.y, band = .14;
      const room = (rig.headroom - .024) / m.scale.y;
      if (peak > room && peak > band) {
        const fold = Math.max(.45, (room - band) / (peak - band));
        m.position.addScaledVector(_t.set(0, 1, 0).applyQuaternion(_q), band * (1 - fold) * m.scale.y);
        m.scale.y *= fold;
      }
    }
    m.updateMatrix();
    if (kind === 'hair' && set.worn.hair === 'ponytail' && Number.isFinite(rig.hairMotion?.time))
      swingTail(m, rig.hairMotion.bend);
    m.updateMatrixWorld(true);
  }
}

export function hideAccessories(set) {
  for (const kind of KINDS) set[kind].visible = false;
}
