// The detailed head is generated once. Keep the eyes, lips, nostrils and
// sockets in the same bind coordinates for the rig and for the paint below.
// Measurements here are in millimetres, +Z forward, Y from the ground.
import * as THREE from 'three/webgpu';
import { If, abs, float, mix, sign, smoothstep, step, texture, vec2, vec3 } from 'three/tsl';
import { surfaceGrain, surfaceTile } from './surface-tile.js';

const g = (x) => Math.exp(-x * x);
function spot(x, y, w, h) {
  x /= w;
  y /= h;
  return Math.exp(-x * x - y * y);
}
const sat = (u) => Math.min(1, Math.max(0, u));

// Rings are denser across the face. Follow the orbit round the eyeball,
// then in under the cheek and under the jaw to meet the neck.
const elevations = [1752, 1738, 1712, 1682, 1661, 1651, 1643, 1636, 1631, 1626, 1621,
  1614, 1605, 1595, 1587, 1582, 1578, 1574, 1569, 1561, 1556, 1551, 1547, 1543,
  1538, 1531, 1521, 1511, 1504, 1497];
const arc = [0, .066, .132, .20, .28, .38, .47, .57, .68, .81, .97, 1.17, 1.41,
  1.67, 1.94, 2.23, 2.53, 2.83];
const mirror = half => [...half, Math.PI, ...half.slice(1).reverse().map(a => -a)];
const full = mirror(arc);
const simple = mirror([0, .17, .38, .60, .83, 1.09, 1.45, 1.86, 2.30, 2.74]);
const middle = [1752, 1712, 1682, 1651, 1636, 1626, 1605, 1587, 1574, 1551, 1531, 1511, 1497];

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
    const lift = .055 + .45 * sat((1 - c) / 1.35) + .13 * g((Z - 40) / 18)
      - .16 * g((Z - 5) / 27) + .21 * g((Z + 50) / 39);
    const Y = h * 1000 + Math.max(0, 1558 - y) * lift * (female ? .89 : 1);
    if (c > 0) {
      const x = Math.abs(X) / (female ? .94 : 1);
      const scale = sat(c * 4);
      // Let the lower lid run into the malar pad. A deep narrow groove
      // below it looks painted black when walking across a patch of sun.
      const orbit = -5.5 * spot(x - 32, y - 1630, 24, 14)
        + 4.8 * spot(x - 33, y - 1627, 14, 8)
        + (female ? 3.1 : 4.7) * spot(x - 30, y - 1645, 28, 11);
      const cheek = 5.2 * spot(x - 48, y - 1605, 25, 26)
        - 2.5 * spot(x - 27, y - 1592, 19, 24)
        + 1.2 * spot(x - 34, y - 1574, 23, 24)
        - 1.7 * spot(x - 49, y - 1563, 17, 20);
      // Bridge, tip, wings and columella. Carry the wings down to the
      // shadows of the nostrils in both portrait textures.
      const nose = 10.8 * spot(x, y - 1604, 10.7, 26)
        - 1.8 * spot(x, y - 1631, 10, 10)
        + 13.7 * spot(x, y - 1587, 10.4, 10.1)
        + 8.6 * spot(x - 12, y - 1582, 6.1, 6.8)
        + 3.9 * spot(x, y - 1577, 4.6, 5.6)
        - 3 * spot(x - 7.9, y - 1577, 3.7, 3.6)
        - 1.1 * spot(x - 17, y - 1580, 3.9, 7.2);
      const line = 1551 + 2.3 * sat(x*x / 520);
      const lips = 4.3 * spot(x, y - 1555, 30, 18)
        + 1.3 * spot(x - 4.3, y - 1565, 3.2, 7.3)
        - .8 * spot(x, y - 1566, 3.2, 6)
        + 3.3 * spot(x - 5, y - line - 4, 15, 4.7)
        + 3.9 * spot(x, y - line + 4, 17, 4.5)
        - 1.9 * spot(x - 22, y - 1553, 5.6, 5.4)
        - 1.8 * spot(x, y - 1537, 18, 6.5);
      const chin = (female ? 5.5 : 8.4) * spot(x, y - 1518, 26, 15);
      Z += scale * (orbit + cheek + nose * (female ? .84 : 1) + lips + chin);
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
  const pad = spot(x - 40, y - 1597, 22, 22);
  const lid = spot(x - 33, y - 1621, 13, 6.2);
  const weight = .001 * sat((z - .024) / .032);
  extra[i] = weight * side * (2.8 * corner + .85 * pad);
  extra[i + 1] = weight * ((4.7 + .31 * side) * corner + 3.4 * pad + .87 * lid);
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
  return new THREE.Vector3(p.x * (1 + .12 * jaw + temple * .066 * g((y - 1628) / 19) + .32 * nose),
    p.y + .006 * g((y - 1516) / 48) + .003 * nose + .0013 * smile
      + eye * ((y - 1627) * .00013 - (x - 32) * .000095),
    p.z - .008 * nose + front * (.004 * g((y - 1567) / 19) - .004 * jaw));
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
    const lobe = g((v + .89) / .32);
    const z = rx * u * (1 + .21 * v + .13 * lobe) - ry * .18 * v + inner * 2;
    const tragus = spot(z - 8, v * ry + 4, 4.6, 6.4);
    const fold = spot(z + 3, v * ry - 10, 6, 11);
    const x = depth - z * .28 - (female ? 4 : 0) - lobe * (3 - inner * 4)
      + inner * (tragus * 6 + fold * 3.5 - 3.2 * spot(z - 1, v * ry + 3, 6, 9));
    out.push(new THREE.Vector3(side * x, 1606 + v * ry - inner * 2, -16 + z).multiplyScalar(.001));
  }
  return out;
}

const denser = rows => rows.flatMap((p, i) => i ? [(p + rows[i-1]) * .5, p] : [p]);
const playerArcs = mirror(denser(arc)), playerRows = denser(elevations);

// Two extra rings around the crown of close pedestrians, visible under
// short hair or on a bare head. Keep the other crowd meshes as light.
const closeRows = [1752, 1746, 1738, 1726, ...elevations.slice(2)];

// Interpolate the close silhouette through the profile samples so adding
// more rings at portrait distances also takes out the horizontal facets.
export function roundHead(table, y) {
  if (y >= table[0][0]) return table[0];
  const i = table.findLastIndex(row => row[0] >= y);
  if (i >= table.length - 1) return table[i];
  const a = table[Math.max(0, i-1)], b = table[i], c = table[i+1], d = table[Math.min(table.length-1, i+2)];
  const span = b[0] - c[0], t = (b[0] - y) / span;
  return b.map((v, k) => {
    const u = (c[k] - a[k]) * span / (a[0] - c[0]);
    const w = (d[k] - b[k]) * span / (b[0] - d[0]);
    return v + t * ((c[k] - v) * t * (3 - 2 * t) + (1 - t) * ((1 - t) * u - t * w));
  });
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
  builder.loft(rows, part, { capStart: true, capEnd: true });
  if (!close) return;
  for (const side of [-1, 1]) {
    const segments = personal ? 24 : 12;
    const earRows = [[9, 19, 69, 0], [15, 30, 85, 0], [14, 29, 92, 0], [11, 25, 94, .16],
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
      if (x > 90 || y > 1680) {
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
      let r = .993 + fleck * .048 + grain * .065;
      let red = .29 * near(45, 1596, 23, 22) + .27 * near(5, 1584, 14, 12);
      let hair = 0, eye = 0;
      // Temples, hollow below the zygomatic arch, nasolabial fold.
      r -= .10 * near(69, 1636, 13, 41) + .09 * near(46, 1560, 19, 27)
        + .105 * near(18 + (1573 - y) * .48, 1563, 2.7, 15);
      r += .09 * near(40, 1608, 21, 9) + .055 * near(14, 1661, 27, 13);
      if (x < 64 && y > 1598 && y < 1668) {
        const v = y - 1627 - u * .065;
        const arch = 1 - u * u / 185;
        const top = arch * (4.55 - u * .07);
        const bot = -3.72 * arch;
        const lid = open ? top : bot;
        r -= .35 * near(30, 1633, 23, 11) + .19 * near(30, 1619, 19, 5.4);
        r += .12 * near(28, 1640, 15, 4);
        if (arch > -.34) {
          const end = sat(1 + arch * 3);
          eye = open ? edge(Math.max(v - top, bot - v), .69) * sat(arch * 12) : 0;
          r *= 1 - eye;
          // Crease above the eye, waterline and lashes.
          r *= 1 - (open ? .42 : .17) * end * g((v - top - 3.1) / .76);
          r += .15 * end * g((v - bot + .57) / .6);
          r *= 1 - .4 * end * g((v - bot + 1) / .73);
          // Lashes shade the lid and the top of the iris. Keep them
          // out of the hair dye mask, especially on gray-haired faces.
          const lashes = .91 * end * g((v - lid - .16) / .98);
          eye *= 1 - lashes;
          r *= 1 - lashes;
        }
        if (y > 1633 && y < 1657 && Math.abs(u) < 24) {
          const brow = 1644.2 + 1.4 * g((u - 7) / 13) - .0119 * (u - 1) ** 2;
          const width = Math.max(1, 2.32 - .052 * u + fleck * .73);
          const line = g((y + grain * .81 - brow) / width) * sat((22.7 - Math.abs(u - .3)) * .21);
          const strokes = Math.sin(u * 4.4 - (y - brow) * (4.3 + u * .165) + grain);
          hair = line * (.87 + fleck * .29 + .155 * strokes);
          r *= 1 - .43 * line;
        }
      }
      let lip = 0;
      if (x < 37 && y > 1522 && y < 1612) {
        // Nose shadow with separated alae, columella and nostrils.
        r -= .29 * near(7, 1576, 12, 4) + .14 * near(13, 1594, 6, 18);
        r += .16 * near(0, 1587, 7, 5) + .15 * near(0, 1578, 3, 4);
        r *= 1 - .89 * near(8, 1577 + (x - 8) * .27, 3.8, 1.85);
        r -= .12 * near(0, 1567, 2.3, 5);
        // Cupid's bow and a subtle turn at the corners of the mouth.
        const a = sat(1 - (x / 24) ** 2);
        const line = 1550.8 + .56 * g((x - 6.5) / 6) + 2.3 * (1 - a);
        const lower = (line - y) / (a * 7.4 + .1);
        const upper = (y - line) / (a * (4.5 + 1.7 * g((x - 5) / 4)) + .1);
        lip = sat((1.2 - Math.max(upper, lower)) * 2.7) * sat(a * 8);
        red += lip * .71;
        r *= 1 - lip * (.11 + .26 * sat(upper * 6));
        r *= 1 - .81 * g((y - line) / .85) * sat(a * 5);
        r += .18 * near(6, 1547, 10, 1.25);
        r -= .25 * near(2, 1539, 15, 4) + .23 * near(22, 1553, 3.2, 2.3);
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
  const arch = x.mul(x).mul(-5280).add(1).max(0);
  const top = arch.mul(fit ? fit.w.mul(.001) : .00455).add(.00128);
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
    const tint = mix(vec3(1.04, .5, .23), vec3(.5, .92, 1.18), traits.y);
    const colour = tint.mul(iris.r.mul(255 / 680)).add(iris.g);
    const shadow = smoothstep(1.627, 1.632, q.y).mul(.49).oneMinus();
    const corner = smoothstep(.005, .014, abs(abs(q.x).sub(.0315)));
    const white = vec3(.214, .195, .183).mul(shadow).mul(corner.mul(-.47).add(1));
    const light = mix(white, colour, iris.a);
    lit.addAssign(light.mul(ink.a).mul(smoothstep(.045, .4, skin.r).mul(.32).add(.68)));
  });
  const face = mix(lit, hair.mul(.48), ink.b.mul(beard).min(1));
  const ear = smoothstep(.082, .09, abs(q.x)).mul(smoothstep(1.633, 1.647, q.y).oneMinus());
  const concha = smoothstep(.085, .094, abs(q.x)).mul(.36).add(.58);
  const neck = mix(skin, skin.mul(vec3(1, .71, .64)).mul(concha), ear);
  return mix(neck, face.mul(eye.z), front);
}
