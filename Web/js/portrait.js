// The detailed head is generated once. Keep the eyes, lips, nostrils and
// sockets in the same bind coordinates for the rig and for the paint below.
// Measurements here are in millimetres, +Z forward, Y from the ground.
import * as THREE from 'three/webgpu';
import { If, abs, diffuseColor, float, mix, normalView, sign, smoothstep, step, texture, vec2, vec3 } from 'three/tsl';
import { surfaceGrain, surfaceTile } from './surface-tile.js';

const g = (x) => Math.exp(-x * x);
function spot(x, y, w, h) {
  x /= w;
  y /= h;
  return Math.exp(-x * x - y * y);
}
const sat = (u) => Math.min(1, Math.max(0, u));

// Let some light wrap around the cheeks. Use the shadowed radiance of
// the lamp itself, so the effect follows the sun and dies in the shade.
class SkinLighting extends THREE.PhysicalLightingModel {
  direct(light, builder) {
    const skin = builder.material.skinMask;
    const facing = normalView.dot(light.lightDirection);
    const rim = smoothstep(0, .46, abs(facing)).oneMinus();
    const bright = smoothstep(1.35, 6, light.lightColor.g);
    const lit = light.lightColor.mul(skin.mul(bright.mul(.37).add(.09)).oneMinus());
    const scatter = diffuseColor.rgb.mul(vec3(.033, .023, .016)).mul(skin).mul(rim);
    light.reflectedLight.directDiffuse.addAssign(lit.mul(scatter));
    super.direct({ ...light, lightColor: lit }, builder);
  }

  indirectDiffuse(builder) {
    super.indirectDiffuse(builder);
    // The hemisphere supplies diffuse light but no reflection of the sky.
    // Restore a little of that broad response in shade. Bind it to sky
    // irradiance so there is no constant light at night or indoors.
    const { irradiance, reflectedLight } = builder.context;
    const coverage = builder.material.skinMask.mul(smoothstep(.06, .8, irradiance.g));
    const sheen = smoothstep(.006, .09, diffuseColor.r).mul(.009);
    const bounce = diffuseColor.rgb.mul(.056).add(sheen);
    reflectedLight.indirectDiffuse.addAssign(irradiance.mul(coverage).mul(bounce));
  }
}

export class PortraitMaterial extends THREE.MeshStandardNodeMaterial {
  static get type() { return 'PortraitMaterial'; }
  setupLightingModel() { return new SkinLighting(); }
}

// Rings are denser across the face. Follow the orbit round the eyeball,
// then in under the cheek and under the jaw to meet the neck.
const elevations = [1752, 1738, 1712, 1682, 1661, 1651, 1643, 1636, 1631, 1626, 1621,
  1614, 1605, 1595, 1587, 1582, 1578, 1574, 1569, 1561, 1556, 1551, 1547, 1543,
  1538, 1531, 1521, 1511, 1504, 1497];
const arc = [0, .066, .132, .20, .29, .405, .50, .60, .71, .83, .97, 1.17, 1.41,
  1.67, 1.94, 2.23, 2.53, 2.83];
const mirror = half => [...half, Math.PI, ...half.slice(1).reverse().map(a => -a)];
const full = mirror(arc);
const simple = mirror([0, .17, .38, .60, .83, 1.09, 1.45, 1.86, 2.30, 2.74]);
const middle = [1752, 1712, 1682, 1651, 1636, 1626, 1605, 1587, 1574, 1551, 1531, 1511, 1504, 1497];

function shape(profile, y, female, angles) {
  const [h, rx, rz, back, center] = profile;
  return angles.map(a => {
    const c = Math.cos(a), s = Math.sin(a);
    // A flatter plane across the mandible, the rami rising to the ears.
    const angle = spot(Math.abs(a) - 1.33, y - 1546, .42, 25);
    const X = -rx * s * 1000 - s * angle * (female ? 2.1 : 4.2);
    let Z = (center + c * (c > 0 ? rz : back)) * 1000;
    // Curve up behind the chin, down slightly at the angle of the jaw and
    // back up to the mastoid. A straight diagonal here reads as a seam.
    const lift = .055 + .45 * sat((1 - c) / 1.35) + .012 * g((Z - 40) / 18)
      - .055 * g((Z - 5) / 27) + .21 * g((Z + 50) / 39);
    const Y = h * 1000 + Math.max(0, 1558 - y) * lift * (female ? .89 : 1);
    if (c > 0) {
      const x = Math.abs(X) / (female ? .94 : 1);
      const scale = sat(c * 4);
      // Let the lower lid run into the malar pad. A deep narrow groove
      // below it looks painted black when walking across a patch of sun.
      const orbit = -7.4 * spot(x - 32, y - 1630, 22, 14)
        + 4.6 * spot(x - 33, y - 1627, 14, 8)
        + (female ? 3.1 : 4.6) * spot(x - 26, y - 1647, 24, 15)
        + 1.4 * spot(x, y - 1654, 15, 15);
      const cheek = 6.7 * spot(x - 48, y - 1605, 25, 26)
        - 2.5 * spot(x - 27, y - 1592, 19, 24)
        + 1.2 * spot(x - 34, y - 1574, 23, 24)
        - 1.7 * spot(x - 49, y - 1563, 17, 20);
      // Bridge, tip, wings and columella. Carry the wings down to the
      // shadows of the nostrils in both portrait textures.
      const nose = 10.4 * spot(x, y - 1604, 11.2, 27)
        - 2.2 * spot(x, y - 1632, 12.3, 11.4)
        + 10.6 * spot(x, y - 1589, 11.7, 11.8)
        + 8.3 * spot(x - 12, y - 1582, 6.4, 6.8)
        + 3.9 * spot(x, y - 1577, 4.6, 5.6)
        - 3 * spot(x - 7.9, y - 1577, 3.7, 3.6)
        - 1.1 * spot(x - 17, y - 1580, 3.9, 7.2);
      const line = 1551 + 2.3 * sat(x*x / 520);
      const lips = 4.3 * spot(x, y - 1555, 24, 18)
        + 1.3 * spot(x - 4.3, y - 1565, 3.2, 7.3)
        - .8 * spot(x, y - 1566, 3.2, 6)
        + 4.1 * spot(x - 5, y - line - 4, 15, 4.2)
        + 4.3 * spot(x, y - line + 4, 17, 4.2)
        - .95 * spot(x, y - line, 17, 1.8)
        - 3.7 * spot(x - 22, y - 1553, 8.1, 7.4)
        - .9 * spot(x, y - 1537, 18, 6.5);
      const chin = (female ? 4.7 : 7.4) * spot(x, y - 1518, 26, 16);
      Z += scale * (orbit + cheek + nose + lips + chin);
    }
    return new THREE.Vector3(X * .001, Y * .001, Z * .001);
  });
}

// A smile raises the cheek, compresses the lower eyelid and pulls each
// corner of the mouth out and back. Bake the displacement once on the
// neutral head so the paint travels with it, even under a moustache.
export function smileDelta(extra, i, x, y, z) {
  extra[i] = extra[i + 1] = extra[i + 2] = 0;
  if (z < .024 || y < 1.515 || y > 1.633) return;
  const side = Math.sign(x);
  x = Math.abs(x) * 1000;
  y *= 1000;
  const corner = spot(x - 23, y - 1553, 14, 16);
  // The middle of the upper lip follows the corners partway up.
  // Pinning it in place folds a broad smile into a point.
  const lip = spot(x, y - 1554, 17, 10);
  const pad = spot(x - 40, y - 1597, 22, 22);
  const lid = spot(x - 33, y - 1621, 13, 6.2);
  const weight = .001 * sat((z - .024) / .032);
  extra[i] = weight * side * (3.5 * corner + .85 * pad);
  extra[i + 1] = weight * ((4.45 + .2 * side) * corner + 2.45 * lip + 3.4 * pad + .87 * lid);
  extra[i + 2] = weight * (-2.4 * corner + 1.95 * pad + .35 * lid);
}

// Interpolate independently of the body shape. A rounder jaw, a shorter
// bridge, wider eye spacing and a slightly higher mouth move the ink as
// well, because material coordinates are taken before the morph.
function variant(p) {
  const y = p.y * 1000, x = Math.abs(p.x) * 1000;
  const front = sat((p.z - .015) * 20);
  const nose = front * spot(x, y - 1593, 15, 28);
  const jaw = g((y - 1543) / 52);
  const temple = sat((p.z + .014) / .055);
  const eye = spot(x - 32, y - 1628, 19, 17) * front;
  const smile = spot(x - 22, y - 1553, 11, 19) * front;
  const mouth = spot(x, y - 1552, 28, 18) * front;
  const cheek = spot(x - 45, y - 1600, 22, 25) * front;
  // This displacement is added on top of either head. Keep the tip
  // clear of the lips even on the shorter bridge of the narrow head.
  return new THREE.Vector3(p.x * (1 + temple * (.148 * jaw + .058 * g((y - 1628) / 17)) + .24 * nose - .132 * mouth),
    p.y + .0042 * g((y - 1516) / 40) + .0016 * nose + .0013 * smile
      + eye * ((y - 1627) * .00025 - (x - 32) * .00016) + mouth * (y - 1552) * .00027,
    p.z - .0034 * nose + front * (.0018 * g((y - 1567) / 19) - .0019 * g((y - 1544) / 26)) + .0014 * cheek);
}

// Vary individual landmarks independently of jaw width. Move the actual
// mesh so the ink, blink and speech stay together as a person turns.
export function varyFace(p, bind, eyes, brow, mouth) {
  const x = abs(bind.x), side = sign(bind.x);
  const front = smoothstep(.022, .065, bind.z);
  const orbit = smoothstep(.013, .024, x).mul(smoothstep(.046, .062, x).oneMinus())
    .mul(smoothstep(.006, .021, abs(bind.y.sub(1.627))).oneMinus());
  const ridge = smoothstep(.002, .014, x).mul(smoothstep(.043, .063, x).oneMinus())
    .mul(smoothstep(.003, .014, abs(bind.y.sub(1.645))).oneMinus());
  const lips = smoothstep(.023, .039, x).oneMinus().mul(smoothstep(.008, .021, abs(bind.y.sub(1.552))).oneMinus());
  const corner = lips.mul(smoothstep(.006, .024, x));
  const dx = side.mul(eyes.mul(.0019).mul(orbit).add(mouth.mul(.0028).add(.0022).mul(corner)));
  const lid = bind.y.sub(1.627).mul(eyes.mul(.13)).add(x.sub(.032).mul(brow).mul(.064));
  const dy = orbit.mul(lid).add(ridge.mul(brow.mul(.0021).add(side.mul(.00068))))
    .add(corner.mul(mouth.mul(.0012).add(.0009).add(side.mul(.0007))));
  const dz = ridge.mul(brow.mul(-.0012)).add(lips.mul(mouth.mul(.00085)));
  p.addAssign(vec3(dx, dy, dz).mul(front));
}

// The tragus and outer rim have real silhouettes even in profile.
// Turn each loft out from the side of the head. The canal at (+/-93,
// 1603, -16) is also where controllers.js seats the player's earbuds.
function ear(side, rx, ry, depth, inner, female, segments) {
  const out = [];
  for (let j = 0; j < segments; j++) {
    const a = -side * j * Math.PI * 2 / segments;
    const u = Math.cos(a), v = Math.sin(a);
    // Broader at the upper helix, folding down to a soft lobe at the bottom.
    const y = v * ry - inner * 2;
    const lobe = g((y + 24) / 9);
    const z = rx * u * (1 + .25 * v + .13 * lobe) - .21 * y + inner * 2;
    // Tilt into the temple above the ear canal and tuck the lobe
    // towards the jaw. Both curves are visible from straight ahead.
    const flare = y * .082 - y * y * .0086 - z * .36;
    const tragus = spot(z - 8, y + 4, 4.6, 6.4);
    const fold = spot(z + 4, y - 10, 6, 11);
    const x = depth - 5 + flare - (female ? 4 : 0) - lobe * (1 - inner * 3)
      + inner * (tragus * 6 + fold * 3.5 - 3.2 * spot(z - 1, y + 3, 6, 9));
    out.push(new THREE.Vector3(side * x, 1606 + y, -16 + z).multiplyScalar(.001));
  }
  return out;
}

const denser = rows => rows.flatMap((p, i) => i ? [(p + rows[i-1]) * .5, p] : [p]);
const playerArcs = mirror(denser(arc)), playerRows = [1752, 1750, 1748, ...denser(elevations).slice(1)];

// Soften the dome and brow under short hair. Only the closest walkers
// need the extra rings between the hairline and the top of the skull.
const closeRows = [1752, 1750, 1746, 1738, 1726, 1712, 1697, 1682, 1671, 1661, 1656, 1651, 1647,
  1643, 1636, 1631, 1626, 1621, 1614, 1605, 1598, 1594, 1591, 1587, 1585, 1582, 1578, 1574, 1569,
  1561, 1556, 1553, 1551, 1549, 1547, 1543, 1538, 1531, 1526, 1521, 1517, 1514, 1511, 1507, 1504, 1500, 1497];

// Interpolate the close silhouette through the profile samples so adding
// more rings at portrait distances also takes out the horizontal facets.
export function roundHead(table, y) {
  if (y >= table[0][0]) return table[0];
  const i = table.findLastIndex(row => row[0] >= y);
  if (i >= table.length - 1) return table[i];
  const a = table[Math.max(0, i-1)], b = table[i], c = table[i+1], d = table[Math.min(table.length-1, i+2)];
  const span = b[0] - c[0], t = (b[0] - y) / span;
  return b.map((v, k) => {
    // Near the pole of an oval the squared radius is approximately
    // linear in height. Interpolating radius there leaves a flat bevel.
    if (i === 0 && k > 0 && k < 4) {
      const end = (d[k] - v) * span / (b[0] - d[0]);
      return Math.sqrt(v * v + t * (c[k] * c[k] - v * v +
        (1 - t) * (c[k] * c[k] - v * v - 2 * end * c[k])));
    }
    const u = (c[k] - a[k]) * span / (a[0] - c[0]);
    const w = (d[k] - b[k]) * span / (b[0] - d[0]);
    return v + t * ((c[k] - v) * t * (3 - 2 * t) + (1 - t) * ((1 - t) * u - t * w));
  });
}

// The temple runs back from the brow before it turns down in front of
// the ear. Keep these landmarks in the same place on both hair meshes.
export function templeEdge(s) {
  return 1.612 + .077 * s + .021 * g((s - .01) / .237)
    - .021 * g((s - .274) / .128) + .007 * g((s - .51) / .118)
    + .009 * g((s - .825) / .125) - .006 * THREE.MathUtils.smoothstep(s, .9, 1);
}

// Match a strand root to the slope of the skull under it. Its sections
// are ellipses whose centre and radii vary from the brow to the crown.
export function scalpNormal(p, skull, fit = 1) {
  const y = 1.52 + (p.y - 1.52) / fit;
  const hi = roundHead(skull, y + .002), lo = roundHead(skull, y - .002);
  const h = hi[0] - lo[0];
  if (h < .0001) return p.set(0, 1, 0);
  const centre = (hi[4] + lo[4]) * .5;
  const z = -.012 + (p.z + .012) / fit - centre, k = z > 0 ? 2 : 3;
  const rx = .5 * (hi[1] + lo[1]), rz = .5 * (hi[k] + lo[k]);
  const u = p.x / (fit * rx), v = z / rz;
  const slope = u * u * (hi[1] - lo[1]) / rx + v * (v * (hi[k] - lo[k]) + hi[4] - lo[4]) / rz;
  return p.set(u / rx, -slope / h, v / rz).normalize();
}

export function sculptHead(builder, part, bone, head, section, close, personal = false) {
  const skin = [bone, bone, 0];
  const angles = personal ? playerArcs : close ? full : simple;
  const profile = close ? roundHead : section;
  const rows = (personal ? playerRows : close ? closeRows : middle).map(y => {
    const m = profile(head.m, y / 1000);
    const i = Math.min(head.m.length - 2, head.m.findLastIndex(s => s[0] >= y / 1000));
    const t = (head.m[i][0] - m[0]) / (head.m[i][0] - head.m[i + 1][0]);
    const f = profile(head.f, head.f[i][0] * (1 - t) + head.f[i + 1][0] * t);
    const pts = shape(m, y, false, angles);
    const ptsF = shape(f, y, true, angles);
    if (!personal && y < 1550) {
      // The editable mesh gets its jaw from facePoint. Give the shared
      // heads a similarly rounded underside before deriving their morphs.
      const lower = sat((1550 - y) / 53);
      for (const p of [...pts, ...ptsF]) {
        const corner = spot(Math.abs(p.x) - .041, p.z - .024, .029, .045);
        p.y += lower * (.0105 - .012 * corner);
        p.x *= 1 + .082 * lower;
      }
      for (const p of ptsF) {
        p.y -= .0058 * lower;
        p.z += .0012 * spot(p.x, p.y - 1.529, .023, .016) * sat(p.z * 25);
      }
    }
    return { pts, ptsF, ptsH: pts.map(variant), skin };
  });
  // Round the underside of the chin into the jaw on the neutral mesh
  // and its targets. Preserve each eye, lip and nose landmark.
  for (const key of personal ? ['pts'] : ['pts', 'ptsF', 'ptsH']) {
    for (let pass = 0; pass < (personal ? 4 : 2); ++pass) {
      const original = rows.map(r => r[key]);
      for (let j = 1; j < rows.length; j++) {
        const pts = original[j], n = pts.length;
        rows[j][key] = pts.map((p, i) => {
          const t = sat((1.573 - p.y) * 36) * (.74 - sat((p.z - .05) * 36) * .54);
          if (!t) return p;
          const mean = new THREE.Vector3().add(pts[(i+n-1)%n]).add(pts[(i+1)%n]).add(original[j-1][i])
            .add((original[j+1] || pts)[i]).multiplyScalar(.25);
          return p.clone().lerp(mean, t);
        });
      }
    }
  }
  if (!personal) {
    // Roll the underside of the jaw into the neck. Closing the mesh at
    // the chin itself leaves a visible, straight bevel at this angle.
    const last = rows[rows.length - 1];
    const under = points => points.map(p => new THREE.Vector3(
      p.x * .6, p.y + .0042, p.z * .6 + .006
    ));
    rows.push({ pts: under(last.pts), ptsF: under(last.ptsF), ptsH: under(last.ptsH), skin });
  }
  builder.loft(rows, part, { capStart: true, capEnd: true });
  if (!close) return;
  for (const side of [-1, 1]) {
    const segments = personal ? 24 : 16;
    const earRows = [[9, 19, 69, 0], [15, 30, 85, 0], [14, 29, 91, 0], [11, 25, 93, .16],
      [9, 21, 89, .42], [7, 17, 92, .74], [4, 10, 89, 1]].map(([r, h, d, inner]) => ({
      pts: ear(side, r, h, d, inner, false, segments), ptsF: ear(side, r, h, d, inner, true, segments), skin
    }));
    builder.loft(earRows, part, { capEnd: true });
  }
}

// One atlas for the whole crowd. R shades the skin, G adds warmth,
// B grows brow and beard hair, A exposes the eye. A strip above the
// forehead holds the lowered lids and two irises in the outer margins.
// All patches have the same texel density and share their mip levels.
const faceSize = 512, lidStart = 1714, lidBase = 1611, irisX = 79;
let atlas;
function features() {
  if (atlas) return atlas;
  const size = faceSize;
  const bytes = new Uint8ClampedArray(size * size * 4);
  const { rand, noise } = surfaceGrain(1171);
  const edge = (t, w) => sat(.5 - t / w);
  for (let j = 0; j < size; j++) {
    const row = 1490 + (j + .5) * 256 / size;
    const open = row < lidStart;
    const y = open ? row : row - lidStart + lidBase;
    for (let i = size / 2; i < size; i++) {
      const x = (i + .5) * 256 / size - 128, u = x - 31.5;
      const p = 4 * (j * size + i), reflected = 4 * (j * size + size - i - 1);
      if (x > 90 || y > 1708) {
        bytes[p] = bytes[reflected] = 185;
        continue;
      }
      const fleck = rand() - .5;
      if (!open && x > 60) {
        // Separate the moving iris from the lid so looking to the side
        // doesn't stretch the corners of the eye. The highlights share
        // one light direction, including while the head is turning.
        const a = x - irisX, b = y - 1627;
        const d = Math.hypot(a, b);
        const strands = Math.sin(29 * Math.atan2(b, a) + d * .55) * .005 + fleck * .032;
        const iris = (.054 + strands - .038 * g((d - 5.4) / .65)) * edge(d - 5.3, 1.2);
        const pupil = edge(2.7 - d, .65);
        const depth = (.009 + iris * pupil) * (1 - .36 * g((b - 3.7) / 2.5));
        const catchlight = sign => .69 * spot(a + 1.84 * sign, b - 1.76, .83, .78)
          + .115 * spot(a - 2.5 * sign, b + .7, .55, .54);
        bytes[p] = bytes[reflected] = depth * 680;
        bytes[p + 1] = catchlight(1) * 255;
        bytes[reflected + 1] = catchlight(-1) * 255;
        bytes[p + 3] = bytes[reflected + 3] = edge(d - 5.95, .6) * 255;
        continue;
      }
      const grain = noise(x / 128, (y - 1490) / 256, 32, 64) - .5;
      const near = (cx, cy, w, h) => spot(x - cx, y - cy, w, h);
      let r = .986 + fleck * .063 + grain * .085;
      let red = .4 * near(45, 1596, 23, 22) + .32 * near(5, 1584, 14, 12);
      let hair = 0, eye = 0;
      // Temples, hollow below the zygomatic arch, nasolabial fold.
      r -= .24 * near(66, 1636, 16, 42) + .155 * near(46, 1560, 19, 27)
        + .124 * near(18 + (1573 - y) * .48, 1563, 3.4, 15);
      // A broad highlight on the frontal bone, fading around the
      // temples and under the hairline. No sharp stripe at the roots.
      r += .09 * near(40, 1608, 21, 10) + .075 * near(20, 1663, 28, 18)
        - .082 * near(36, 1684, 39, 14) - .105 * near(53, 1666, 26, 26);
      if (x < 64 && y > 1598 && y < 1668) {
        const v = y - 1627 - u * .065;
        const arch = 1 - u * u / 204;
        const top = arch * (4.8 - u * .065);
        const bot = -arch * (3.95 + u * .07);
        const lid = open ? top : bot;
        r -= .36 * near(30, 1632, 24, 12) + .235 * near(30, 1619, 19, 5.1)
          + .13 * near(16, 1626, 5.6, 8) + .09 * near(44, 1626, 6, 7);
        red += .16 * near(31, 1621, 18, 8);
        r += .09 * near(28, 1640, 16, 4) + .095 * near(32, 1616, 14, 2.1);
        if (arch > -.34) {
          const end = sat(1 + arch * 3);
          eye = open ? edge(Math.max(v - top, bot - v), .69) * sat(arch * 12) : 0;
          r *= 1 - eye;
          // Crease above the eye, waterline and lashes.
          r *= 1 - (open ? .36 : .17) * end * g((v - top - 3.1) / .93);
          r += .15 * end * g((v - bot + .57) / .6);
          r *= 1 - .4 * end * g((v - bot + 1) / .73);
          // Lashes shade the lid and the top of the iris. Keep them
          // out of the hair dye mask, especially on gray-haired faces.
          const lashes = .91 * end * g((v - lid - .16) / .98);
          eye *= 1 - lashes;
          r *= 1 - lashes;
        }
        if (y > 1633 && y < 1657 && Math.abs(u) < 24) {
          const brow = 1644.6 + 1.72 * g((u - 7) / 11) - .0083 * (u - 1) ** 2 - .008 * u;
          const width = Math.max(1.1, 3.21 - .048 * u + fleck * 1.1);
          const line = g((y + grain * 1.35 - brow) / width) * sat((23.6 - Math.abs(u - .3)) * .18);
          const strokes = Math.sin(u * 4.4 - (y - brow) * (3.4 + u * .16) + 2.1 * grain);
          hair = line * (.755 + fleck * .42 + .23 * strokes);
          r *= 1 - .34 * line;
        }
      }
      let lip = 0;
      if (x < 37 && y > 1522 && y < 1612) {
        // Nose shadow with separated alae, columella and nostrils.
        r -= .34 * near(7, 1576, 12, 4) + .235 * near(13, 1594, 6.5, 18)
          + .27 * near(16.2 - .1 * (y - 1581) ** 2, 1581, 1.65, 4.45);
        r += .16 * near(0, 1587, 7, 5) + .15 * near(0, 1578, 3, 4)
          + .15 * near(12, 1583, 4, 4) + .11 * near(2, 1600, 6, 16);
        r *= 1 - .89 * near(8, 1577 + (x - 8) * .27, 3.8, 1.85);
        r -= .12 * near(0, 1567, 2.3, 5);
        // Cupid's bow and a subtle turn at the corners of the mouth.
        const a = sat(1 - (x / 25) ** 2);
        const line = 1550.8 + .86 * g((x - 6.5) / 5.5) + 2.47 * (1 - a);
        const lower = (line - y) / (a * 8.2 + .1);
        const upper = (y - line) / (a * (5.3 + 1.46 * g((x - 5) / 4)) + .1);
        lip = sat((1.35 - Math.max(upper, lower)) * 1.56) * sat(a * 5);
        red += lip * .87;
        r *= 1 - lip * (.12 + .28 * sat(upper * 4));
        r *= 1 - .76 * g((y - line) / 1.06) * sat(a * 4);
        r += .23 * near(6, 1547, 10, 1.54) + .084 * near(4, 1526, 20, 9);
        r -= .3 * near(2, 1539, 15, 4) + .23 * near(22, 1553, 3.2, 2.3);
      }
      if (y < 1608) {
        const stubble = sat((1542 + .74 * x - y + grain * 3) * .06)
          + .89 * near(11, 1563 - x * .12, 14, 5) + .6 * near(1, 1537, 10, 6);
        const grainline = g(Math.sin(2.45 * x - .73 * y + 1.8 * grain) / .43);
        hair = sat(stubble) * (1 - lip) * (.37 + fleck * .3 + grainline * .21);
      }
      bytes[p] = r * 185;
      bytes[reflected] = r * (185 + (rand() - .5) * 9);
      bytes[p + 1] = bytes[reflected + 1] = red * 255;
      bytes[p + 2] = bytes[reflected + 2] = hair * 255;
      bytes[p + 3] = bytes[reflected + 3] = eye * 255;
    }
  }
  atlas = surfaceTile('Eyes, lips and skin', new Uint8Array(bytes.buffer), size);
  atlas.wrapS = atlas.wrapT = THREE.ClampToEdgeWrapping;
  return atlas;
}

// Both atlases use stationary eyelids with a movable iris. The closing
// lid reveals its matching patch of skin without sliding either texture.
export function eyeMotion(q, turn, blink, fit = null) {
  // Measure the closing lid in its own frame. The avatar editor can
  // independently change its width, height, tilt and upper arch.
  const x = fit ? abs(q.x).sub(.0323).div(fit.x) : abs(q.x).sub(.0315);
  const y = fit ? q.y.sub(1.627).div(fit.y).sub(x.mul(fit.z)) : q.y.sub(1.627).sub(x.mul(.065));
  const arch = x.mul(x).mul(fit ? -5280 : -4902).add(1).max(0);
  const top = arch.mul(fit ? fit.w.mul(.001) : .0048).add(.00128);
  const lid = mix(top, arch.mul(-.00415).sub(.00176), blink);
  const cover = smoothstep(-.00088, .00088, y.sub(lid)).mul(smoothstep(0, .23, blink))
    .mul(smoothstep(.015, .019, abs(x)).oneMinus()).mul(smoothstep(.0065, .0081, abs(y)).oneMinus());
  // The dark upper lash travels with the lid, joining the lower one
  // already painted on the shut eye.
  const moving = smoothstep(.09, .23, blink).mul(smoothstep(.70, .94, blink).oneMinus());
  const lash = smoothstep(.00015, .00116, abs(y.sub(lid))).oneMinus()
    .mul(smoothstep(.011, .014, abs(x)).oneMinus()).mul(moving).mul(.63);
  return vec3(turn.mul(.0032), cover, lash.oneMinus()).toVar();
}

// Soften the edge over a pixel at conversation distance. Keep the
// opening just inside the vermilion of both face textures. Only the
// upper teeth catch light and only when the lips are well apart.
export function partLips(q, expression, albedo, px) {
  If(expression.lessThan(-.02), () => {
    const open = expression.negate();
    const x = abs(q.x).div(.020);
    const arch = x.mul(x).oneMinus().max(0);
    const y = q.y.sub(1.5514).sub(x.mul(x).mul(.0015));
    const gap = arch.mul(open);
    const edge = px.mul(.56).clamp(.00042, .002);
    const upper = gap.mul(.00165).sub(y);
    const lower = gap.mul(.00255).add(y);
    const cover = smoothstep(edge.negate(), edge, upper.min(lower))
      .mul(smoothstep(0, .18, gap)).mul(smoothstep(.047, .068, q.z));
    const teeth = smoothstep(.22, .86, gap).mul(smoothstep(-.0005, .0007, y));
    const inside = mix(vec3(.026, .006, .008), vec3(.31, .235, .18), teeth);
    albedo.assign(mix(albedo, inside, cover));
  });
}

export function readEyes(tile, uv, dx, dy, eye, closedUV) {
  const ink = texture(tile, uv).grad(dx, dy).toVar();
  If(eye.y.greaterThan(0), () => {
    const shut = texture(tile, closedUV).grad(dx, dy);
    ink.assign(mix(ink, shut, eye.y));
  });
  return ink;
}

export function portrait(q, skin, hair, traits, dx, dy, eye) {
  const tile = features();
  const uv = vec2(q.x.add(.128), q.y.sub(1.49).min(.222)).div(.256);
  const blinkUV = uv.add(vec2(0, (lidStart - lidBase) / 256));
  const gx = dx.div(.256), gy = dy.div(.256);
  const ink = readEyes(tile, uv, gx, gy, eye, blinkUV);
  const front = smoothstep(.02, .057, q.z);
  const beard = mix(traits.x, float(1), step(1.613, q.y));
  const warm = vec3(.09, -.44, -.32).mul(ink.g).add(1);
  const lit = skin.mul(warm).mul(ink.r.mul(255 / 185)).toVar();
  If(ink.a.greaterThan(0), () => {
    const side = sign(q.x);
    const center = vec2(side.mul(irisX / 256).add(.5), (lidStart - 1490 + 16) / 256);
    const pupil = vec2(q.x.sub(side.mul(.03115)).sub(eye.x), q.y.sub(1.6278)).clamp(-.009, .009);
    const iris = texture(tile, center.add(pupil.div(.256))).grad(gx, gy);
    const tint = mix(vec3(1.16, .51, .26), vec3(.55, .95, 1.16), traits.y.mul(traits.y));
    const colour = tint.mul(iris.r.mul(255 / 680)).add(iris.g);
    const shadow = smoothstep(1.627, 1.632, q.y).mul(.49).oneMinus();
    const corner = smoothstep(.005, .014, abs(abs(q.x).sub(.0315)));
    const white = vec3(.214, .195, .183).mul(shadow).mul(corner.mul(-.47).add(1));
    const light = mix(white, colour, iris.a);
    lit.addAssign(light.mul(ink.a).mul(smoothstep(.045, .4, skin.r).mul(.32).add(.68)));
  });
  const pigment = hair.mul(.46).min(skin.mul(.3));
  const face = mix(lit, pigment, ink.b.mul(beard).min(1));
  const ear = smoothstep(.079, .086, abs(q.x)).mul(smoothstep(1.636, 1.65, q.y).oneMinus());
  const concha = smoothstep(.081, .09, abs(q.x)).mul(.36).add(.58);
  const neck = mix(skin, skin.mul(vec3(1, .71, .64)).mul(concha), ear);
  return mix(neck, face.mul(eye.z), front);
}
