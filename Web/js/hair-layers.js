// The smooth cap and the two sides of the drape provide coverage. Grow
// smaller locks out of their actual fitted surfaces, including over a hood
// or backpack. These share the skin, material and draw of the close avatar.
import { BufferGeometry, BufferAttribute, Vector3, MathUtils } from 'three/webgpu';

const tau = Math.PI * 2;
const sides = 5;
const cos = Array.from({ length: sides }, (_, i) => Math.cos(i * tau / sides));
const sin = cos.map((_, i) => Math.sin(i * tau / sides));

// The outer surface runs from one temple, around the nape, to the
// other temple. Return on the inside of the same locks. This leaves
// the face open even when the front strands fall over the shoulders.
export function crowdDrape(builder, part, headBone, chestBone, cap, crown, join, columns, rows) {
  const first = columns / 4;
  const span = columns * 1.5 - 2 * first;
  const count = span * 2;
  const seam = join * (columns + 1);
  const meridian = i => first + Math.min(i, count - i);
  const sections = [];
  for (let row = 0; row < rows; ++row) {
    const t = (row / (rows - 1)) ** 1.32;
    const fall = Math.sin(Math.PI / 2 * Math.min(1, t / .226));
    const weight = .8 * MathUtils.smoothstep(t, .22, .94);
    const pts = [], ptsL = [], ptsF = [];
    for (let i = 0; i < count; ++i) {
      const k = meridian(i) % columns, angle = k * tau / columns;
      // Comb from the part over the curve of the forehead, then fall
      // beside the cheek. Linear chords here would cut through the brow.
      const side = meridian(i) < columns * .75 ? -1 : 1;
      const turn = side * Math.max(0, Math.sin(angle)) ** 1.34;
      const sweep = -.911 * turn * Math.sin(Math.PI / 2 * Math.min(1, t / .19));
      const a = angle + sweep;
      const x = Math.cos(a), z = Math.sin(a);
      const front = Math.max(0, z);
      const wave = .0024 * Math.sin(9 * angle + 3 * t) + .0019 * Math.cos(14 * angle - 4 * t);
      const tip = .005 * Math.cos(13 * angle) + .005 * Math.sin(7 * angle);
      // Taper both faces to a common edge, including the very ends.
      const lining = i <= span ? 0 : .016 * (1 - t ** 6) * MathUtils.smoothstep(Math.min(count - i, i - span), 0, 3);
      const width = .105 + wave + .002 * front - lining;
      const depth = (z > 0 ? .107 : .117) + wave - lining;
      const top = crown.ptsH[k];
      const start = new Vector3(
        Math.cos(sweep) * top.x - Math.sin(sweep) * (top.z + .012), top.y,
        Math.sin(sweep) * top.x + Math.cos(sweep) * (top.z + .012) - .012
      );
      const end = new Vector3(
        x * width, 1.655 + tip * t ** 5, -.012 + z * depth
      );
      const strand = start.lerp(end, fall);
      const arc = Math.sin(fall * Math.PI);
      strand.y += .003 * front * arc;
      strand.x += x * .006 * arc;
      strand.z += z * (.006 + .003 * front) * arc;
      strand.y -= .294 * t;
      const folded = new Vector3(.016 * x, 1.64, -.018 + .016 * z);
      const narrow = crown.ptsF[k].clone().sub(crown.pts[k]).multiplyScalar(1 - fall);
      pts.push(folded);
      ptsF.push(folded.clone().add(narrow));
      ptsL.push(strand);
    }
    sections.push({ strand: t, pts, ptsL, ptsF, skin: [headBone, chestBone, weight] });
  }
  const drape = builder.loft(sections, part);
  const { extra, normal } = drape.attributes;
  // Unwrap through zero so texture coordinates and the curl phase
  // interpolate locally. The top row shares its normal with the cap.
  for (let i = 0; i <= count; ++i) {
    const k = meridian(i), root = seam + k % columns;
    for (let j = 0; j < rows; ++j) {
      const at = j * (count + 1) + i;
      extra.setX(at, k / columns);
      if (j === 0) extra.setY(at, cap.attributes.extra.getY(root));
    }
    if (i <= span) normal.copyAt(i, cap.attributes.normal, root);
  }
  return { drape, count, rows };
}

// On the shared near mesh, grow a few low ridges along the existing
// rings. Sample both shape deltas and the skinning data so the locks
// stay on the cut in every pose, even as the long rows fold away.
export function crowdLayers(cap, columns, crownRows, locks) {
  const result = new BufferGeometry(), triangles = [];
  const attrs = Object.keys(cap.attributes), data = {};
  for (const name of attrs) data[name] = [];
  for (const long of [false, true]) {
    const source = (long ? locks.drape : cap).attributes;
    const size = long ? locks.count : columns;
    for (let col = 1; col < (long ? size / 2 : size); col += 2) {
      const seed = col * 2.39996;
      const first = long ? 1 : 1 + col % 3;
      const last = long ? locks.rows - 1 : crownRows - (col % 4 === 1 ? 2 : 3);
      for (let row = first; row <= last; ++row) {
        const t = (row - first) / (last - first), w = Math.sin(t * Math.PI);
        const centre = col + .43 * Math.sin(t * 4 + seed) + .16 * w;
        const at = data.position.length / 3;
        for (let j = -1; j <= 1; ++j) {
          const u = centre + j * (.31 + .085 * Math.cos(seed)) * (1 - .96 * t ** 5);
          const i = row * (size + 1) + Math.floor(u), f = u - Math.floor(u);
          for (const name of attrs) {
            const { array, itemSize } = source[name];
            for (let k = 0; k < itemSize; ++k) {
              const idx = i * itemSize + k;
              data[name].push(array[idx] + (array[idx + itemSize] - array[idx]) * f);
            }
          }
          const p = data.position.length - 3;
          const lift = j ? -.001 : (.007 + .003 * Math.sin(seed)) * w - .002 * (1 - w);
          const a = data.extra[p] * tau;
          for (let k = 0; k < 3; ++k) {
            const normal = data.normal[p + k];
            data.position[p + k] -= normal * .0025;
            data.hairDelta[p + k] += normal * (.0025 + lift);
          }
          if (long) data.hairDelta[p + 1] -= (.004 + .004 * Math.cos(seed)) * t ** 5;
          data.normal[p] -= j * Math.sin(a) * .53;
          data.normal[p + 2] += j * Math.cos(a) * .53;
          const m = Math.hypot(data.normal[p], data.normal[p + 1], data.normal[p + 2]);
          for (let k = 0; k < 3; k++) data.normal[p + k] /= m;
        }
        if (row !== first) for (const v of [at, at + 1]) triangles.push(v - 3, v - 2, v, v - 2, v + 1, v);
      }
    }
  }
  for (const name of attrs) result.setAttribute(name, new BufferAttribute(new Float32Array(data[name]), cap.attributes[name].itemSize));
  result.setIndex(triangles);
  return result;
}

// Allocate once. The original hair meshes are regular rings, with the
// second half of each long ring returning on the inside of the hair.
export function hairLayers(crown, drape, headBone, chestBone) {
  const locks = [];
  const triangles = [];
  let count = 0;
  for (const surface of [crown, drape]) {
    const long = surface === drape;
    const pieces = long ? 58 : 84;
    for (let i = 0; i < pieces; ++i) {
      const a = i * 2.399963 + .6;
      const u = (i + .5 + .28 * Math.sin(5 * a)) / pieces * (long ? .5 : 1);
      const fine = i % 3 === 1;
      const rows = long ? 18 : 15;
      const from = (long ? .29 : .31) + .23 * Math.cos(3 * a);
      const to = long ? .9999 : .828 + .119 * Math.sin(4 * a);
      locks.push({ surface, long, a, u, fine, rows, from, to, start: count });
      for (let k = 1; k < rows; ++k) {
        const row = count + (k - 1) * sides;
        for (let j = 0; j < sides; ++j) {
          const l = row + j, r = row + (j + 1) % sides;
          triangles.push(l, r, l + sides, r, r + sides, l + sides);
        }
      }
      count += rows * sides;
    }
  }
  const geo = new BufferGeometry();
  geo.setIndex(triangles);
  for (const attr of ['position', 'normal', 'skin', 'extra', 'femaleDelta', 'hairDelta']) {
    const n = attr === 'skin' ? 4 : 3;
    geo.setAttribute(attr, new BufferAttribute(new Float32Array(count * n), n));
  }
  const { position, normal, skin, extra } = geo.attributes;
  for (const { long, u, rows, from, to, start, fine } of locks) {
    for (let k = 0; k < rows; ++k) {
      const t = k / (rows - 1);
      const v = from + t * (to - from);
      const weight = long ? .8 * MathUtils.smoothstep(v, .18, .91) : 0;
      for (let j = 0; j < sides; ++j) {
        const at = start + k * sides + j;
        // Fold inside the skull for a non-player instance in this draw.
        position.setXYZ(at, 0, 1.64, -.018);
        normal.setXYZ(at, 0, 1, 0);
        skin.setXYZW(at, headBone, chestBone, weight, long ? 7 : 6);
        extra.setXYZ(at, u + cos[j] * (fine ? .002 : .009) * (1 - t * t), 0, v);
      }
    }
  }
  return { geo, locks, crown, drape, count };
}

// Sample the fitted surface. Carry the frame around the scalp rather
// than following each little ripple in the underlying geometry.
const p = new Vector3(), q = new Vector3(), r = new Vector3(), s = new Vector3();
const width = new Vector3(), normal = new Vector3();
function frame(positions, surface, u, v) {
  const { start, columns, rows } = surface;
  const x = columns * (u - Math.floor(u)), y = v * (rows - 1);
  const left = Math.floor(x), top = Math.floor(y);
  const at = start + left + top * (columns + 1);
  p.fromBufferAttribute(positions, at);
  q.fromBufferAttribute(positions, at + 1);
  r.fromBufferAttribute(positions, at + columns + 1);
  s.fromBufferAttribute(positions, at + columns + 2);
  p.lerp(q, x - left).lerp(r.lerp(s, x - left), y - top);
  const a = (surface.long ? 5 / 12 + u * 4 / 3 : u) * tau;
  width.set(-Math.sin(a), 0, Math.cos(a));
  normal.set(width.z, surface.long ? 0 : 1.6 * (1 - v) ** 2, -width.x).normalize();
}

// Only runs when the wearer changes a cut, head shape or clothing.
export function fitHairLayers(positions, layers, look, drape, fit) {
  const id = look.look.hairStyle;
  const cropped = id === 'none' || id === 'buzz' || id === 'fade' || id === 'receding';
  const tight = id === 'coils' || id === 'curly' || id === 'puffs';
  const curls = tight || id === 'ringlets';
  const bob = id === 'bob' || id === 'lob';
  const tied = id === 'bun' || id === 'ponytail';
  const first = positions.count - layers.count;
  for (const { surface, long, u, a, from, to, fine, start, rows } of layers.locks) {
    const at = first + start;
    if (long ? !drape : cropped || tied || look.flat === 1 || look.headwear === 'headband') {
      for (let j = 0; j < rows * sides; ++j) positions.setXYZ(at + j, 0, 1.64, -.018);
      continue;
    }
    const curl = curls ? (tight ? .004 : .006) : 0;
    const turn = long ? 0 : id === 'part' ? .02 : id === 'sweep' ? -.029 : .007;
    const radius = (long ? .0078 : .0047) + .0016 * Math.sin(2 * a);
    const lift = (fine ? .0048 : .0006) + .0015 * Math.cos(a);
    const end = (bob ? .008 : .013) * (1 + .53 * Math.sin(3 * a) + .34 * Math.sin(7 * a));
    for (let k = 0; k < rows; ++k) {
      const t = k / (rows - 1);
      const v = from + t * (to - from);
      const arch = Math.sin(t * Math.PI);
      const wave = v * (long ? 17 : 19) + 2 * a;
      const ripple = .004 * Math.sin(5 * v + a) + curl * 1.2 * Math.cos(wave);
      const across = u + arch * (turn * Math.max(0, Math.sin(tau * u)) + ripple);
      frame(positions, surface, long ? MathUtils.clamp(across, .001, .499) : across, v);
      const rise = (lift + curl * (.69 + .94 * Math.sin(wave))) * arch;
      const loose = long ? t ** 5 : 0;
      const away = rise - .004 * (1 - arch) + loose * (.005 + .006 * Math.sin(a));
      p.addScaledVector(normal, fit * away);
      p.y -= fit * end * loose;
      p.addScaledVector(width, fit * .014 * Math.cos(2 * a) * loose);
      const w = fit * (fine ? .00086 : radius) * (.58 + .55 * arch - .565 * t ** 5);
      for (let j = 0; j < sides; ++j) {
        q.copy(p).addScaledVector(width, cos[j] * w).addScaledVector(normal, -sin[j] * w * (curls ? .73 : .36));
        positions.setXYZ(at + k * sides + j, q.x, q.y, q.z);
      }
    }
    // A lock bridges the small ridges on the cap. Smooth the paths
    // without pulling either the tips or the roots away from the cut.
    for (let j = 0; j < sides; ++j) {
      p.fromBufferAttribute(positions, at + j);
      for (let k = 1; k < rows - 1; ++k) {
        const i = at + k * sides + j;
        q.fromBufferAttribute(positions, i);
        p.lerp(r.fromBufferAttribute(positions, i + sides), .5).lerp(q, .5);
        positions.setXYZ(i, p.x, p.y, p.z);
        p.copy(q);
      }
    }
  }
}
