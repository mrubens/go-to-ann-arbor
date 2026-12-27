// One editable bind shape for the player, shared between the standing, riding and paddling rigs.
// Keep the original coordinates for the texture. Moving a nose moves both its surface and its nostrils.
// All distances below are metres unless the name ends in MM.
import * as THREE from 'three/webgpu';
import { fitHairLayers } from './hair-layers.js';
import { scalpNormal, templeEdge } from './portrait.js';

// The rear two thirds of the scalp feed both faces of the drape.
export const HAIR_SLICES = 96;
export const DRAPE_SLICES = HAIR_SLICES * 4 / 3;
const tau = Math.PI * 2;
const gauss = x => Math.exp(-x * x);
function smooth(a, b, x) {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

export const headFit = r => (1 + .115 * r.young) * (r.look.shape === 'narrow' ? .963 : 1);

// Width change at the jaw, shared by the face and its removable beard.
export const jawWidthMM = r => r.face.jaw * .65 + r.look.jaw * .142 - (r.look.shape === 'narrow' ? 4 : 0) + 1.4 * r.young + 2 * r.age;

function facePoint(dst, i, x, y, z, r, fit) {
  const { face, look, young, age } = r;
  const ax = Math.abs(x);
  const front = smooth(.015, .062, z);
  const chin = smooth(1.563, 1.511, y);
  const lower = smooth(1.624, 1.502, y);
  const jaw = gauss((y - 1.546) / .048);
  const cheek = gauss((y - 1.597) / .043);
  const cheekSide = gauss((ax - .044) / .023);
  const eye = gauss((y - 1.627) / .017) * front;
  const nose = gauss(ax / .018) * gauss((y - 1.59) / .026) * front;
  const mouth = gauss((y - 1.552) / .015) * gauss(ax / .023) * front;
  const feminine = look.shape === 'narrow' ? 1 : 0;
  const broad = face.id === 'square' ? 1 : 0;
  const angular = face.id === 'angular' ? 1 : 0;
  const side = smooth(.016, .066, ax);
  // The contour should read as one curve from cheek to chin. Move the rami less
  // than the front of the chin so the jaw always runs up to the ear.
  const jawMM = jawWidthMM(r);
  const cheekMM = face.cheek * .6 + look.cheeks * .126 + 1.4 * young - 1.6 * age;
  const width = jawMM * jaw + cheekMM * cheek + 4 * broad * chin
    - 4.8 * young * gauss((y - 1.553) / .025);
  const ear = smooth(.003, -.008, z) * smooth(.080, .09, ax) * smooth(1.657, 1.63, y);
  // Carry cheek and jaw width around the front of the head only. Without
  // the taper a round cheek can pass through the folded centre of the ear.
  const temple = smooth(1.535, 1.614, y) * smooth(.052, -.008, z);
  const throat = smooth(.084, .034, z) * smooth(1.559, 1.503, y);
  const nape = smooth(-.015, -.081, z) * smooth(1.617, 1.55, y);
  const contour = gauss((ax - .045) / .031) * gauss((y - 1.525) / .028) * smooth(-.036, .022, z);
  const older = Math.max(0, (age - .24) / .76);
  const orbit = smooth(.004, .022, ax) * smooth(.062, .042, ax);
  const space = look.eyeSpacing * .000104 * eye * smooth(.004, .022, ax) * smooth(.072, .042, ax);
  const square = smooth(.006, .036, ax) * chin * front * broad;
  const brow = smooth(1.634, 1.644, y) * smooth(1.67, 1.646, y) * gauss((ax - .031) / .032) * front;
  const tip = smooth(1.554, 1.579, y) * smooth(1.628, 1.593, y) * smooth(.035, .011, ax) * front;
  const lipWing = gauss((ax - .021) / .016) * gauss((y - 1.552) / .014) * front;
  let dx = Math.sign(x) * (width * .001 * side * (1 - temple) * (1 - ear) - ear * .0016 + space + .004 * square +
    .000092 * look.mouth * lipWing * smooth(.0, .016, ax)) + x * nose * look.nose * .008;
  const dy = .001 * (8 - face.chin * .58 + 5.6 * young + 2.1 * feminine) * lower
    + Math.sign(x) * (.00064 * lipWing + .00045 * eye) + .00088 * lipWing
    - .00017 * look.chin * chin * smooth(-.005, .05, z) * smooth(1.55, 1.518, y)
    + .000104 * look.browHeight * brow - .000125 * look.noseLength * tip
    + .005 * throat + .008 * nape + .003 * chin * smooth(.082, .059, z)
    - (.007 + .002 * broad - .0018 * young - .0016 * feminine) * contour
    + .0016 * nose * (young - age) - .003 * age * cheek * cheekSide
    - .0013 * older * lipWing - .0036 * young * eye * orbit
    - .004 * broad * chin * side + .0014 * gauss(ax / .022) * chin - ear * (.001 + (y - 1.603) * .11);
  let dz = -.002 * throat + front * (.004 * cheekSide * gauss((y - 1.633) / .034)
    - .0022 * orbit * gauss((y - 1.604) / .023)
    + .001 * cheekSide * cheek * (cheekMM * .25 + angular * .84)
    + .001 * (1.5 * angular - 3.7 * young - 2.8 * feminine) * chin
    - .002 * gauss((y - 1.513) / .015) * gauss(ax / .027)
    + .002 * age * jaw - .003 * age * gauss((y - 1.57) / .026) * cheekSide
    + .004 * young * gauss((y - 1.578) / .028) * cheekSide);
  dz += nose * (.00018 * look.bridge + .001 + .002 * age - .0045 * young - feminine * .002);
  dz += mouth * (.0024 + .000052 * look.lips);
  // The painted iris spans the face mesh. Give it a shallow dome centred
  // on the pupil, with the outer corner curving back toward the temple.
  // Blend into the brow and cheek outside the lids so changes to age or
  // cheek fullness cannot tip the eye down the slope of the cheekbone.
  const socket = front * orbit * smooth(1.590, 1.620, y) * smooth(1.649, 1.635, y);
  if (socket > 0) {
    const u = (ax - .0316) / .014, v = (y - 1.6275) / .008;
    const depth = .0824 + .0006 * young - .0013 * older - .0007 * feminine + .00016 * cheekMM - .21 * space;
    const dome = depth - (u > 0 ? .00545 : .0023) * u * u - .0015 * (1 - gauss(v)) + .00014 * v;
    // Roll the lower lid into the cheek. Keep the inner corner shallower
    // than the outer corner so there is no sharply lit hollow by the nose.
    const inner = smooth(.034, .011, ax) * smooth(1.624, 1.6, y);
    const rim = gauss(u / 1.07);
    const liner = gauss((v + .87 - .29 * u * u) / .38);
    const upper = gauss((v - .75 + .36 * u * u) / .33);
    const crease = gauss((v - 1.15 + .3 * u * u) / .33);
    const lids = (.00093 * liner + .00101 * upper - .00064 * crease) * rim;
    const wrap = 1 - .65 * inner;
    dz += socket * wrap * (dome + lids - z - dz);
  }
  if (look.facial === 'beard' || look.facial === 'goatee') {
    const beard = smooth(1.548, 1.514, y) * smooth(-.022, .048, z);
    dx += x * beard * .06;
    dz += .006 * beard;
    y -= .009 * beard;
  }
  dst.setXYZ(i, (x + dx) * fit, 1.52 + (y + dy - 1.52) * fit, -.012 + (z + dz + .012) * fit);
}

// Match one strand per slice of the scalp. For longer cuts the rear two thirds
// continue to the shoulders, returning along the lining of the same lock. Both
// the outer edge and the UVs meet the crown exactly, including when turning.
// Hair swept back from the brow. The temple root stays on the skull
// as the outer strands lift to either side of the part.
const openCuts = {
  center: { part:0, wave:.07, length:.305, sweep:.834 },
  sidewaves: { part:.49, wave:1.11, length:.265, sweep:.79 },
  lob: { part:-.24, wave:.18, length:.177, sweep:.73 },
  straight: { part:-.38, wave:0, length:.282, sweep:.79 },
  wavy: { part:.2, wave:1, length:.282, sweep:.87 },
  bob: { part:-.33, wave:.12, length:.137, sweep:.88 },
  ringlets: { part:.13, wave:1.22, length:.211, sweep:.68 }
};
const drapes = new Set([...Object.keys(openCuts), 'fringe']);

// Bring the first lock on each side toward the part above the brow.
// Use the same angles at the bottom of the crown and at the top of
// the longer locks so the two surfaces join even on a deep side part.
function rootAngle(a, cut) {
  const distance = Math.acos(Math.sin(a));
  const border = Math.PI / 3;
  const weight = Math.min(distance / border, (Math.PI - distance) / (Math.PI - border));
  const side = Math.asin(cut.part) * smooth(Math.PI, .56, distance);
  return a + Math.sign(Math.cos(a)) * weight * cut.sweep - side;
}

function haircut(dst, i, u, v, long, r, fit, skull, section) {
  const id = r.look.hairStyle;
  const open = openCuts[id], covered = r.flat, drape = drapes.has(id);
  if (long && !drape) {
    dst.setXYZ(i, 0, 1.63, -.022);
    return;
  }
  const along = long ? 1 : v, fall = long ? v : 0;
  const band = long ? .75 - (Math.abs(u - .5) - .25) * 4 / 3 : u;
  const strand = band * tau;
  const a = open && !covered ? rootAngle(strand, open) : strand;
  let c = Math.cos(a), s = Math.sin(a);
  const front = smooth(.26, .97, s);
  const side = gauss((s - .09) / .27);
  const ringlets = id === 'ringlets', pixie = id === 'pixie';
  const curls = id === 'coils' || id === 'curly' || ringlets;
  const buzz = id === 'buzz' || id === 'fade';
  const swept = id === 'part' || id === 'sweep';
  const raised = id === 'receding';
  const part = open ? open.part : id === 'part' ? .425 : id === 'sweep' ? -.49 : .065;
  const groove = gauss((c - part) * (swept ? 8.6 : 10.4)) * front;
  const ripple = Math.sin(15 * a - 3 * along + .84 * Math.cos(6 * a + along))
    + .41 * Math.sin(25 * a + 3 * along) + .27 * Math.cos(8 * a - 5 * along);
  const lock = smooth(.62, .34, s) * (drape ? 1 : 0);
  const wave = open ? open.wave : id === 'fringe' ? .42 : 0;
  const bend = along + fall * 2.25;
  const curl = Math.sin(6 * bend + 4 * a) * wave;
  const streak = .0015 * Math.sin(17 * a - 1.8 * bend + curl) + .001 * Math.cos(23 * a + bend);
  // Turn the hair back in over the nape before it reaches the underside
  // of the skull. The shorter heads have more space between neck and crown.
  const nape = smooth(-.12, -.92, s);
  let edge = templeEdge(s) + .0011 * ripple + .0012 * Math.cos(6 * a)
    + (.044 + .013 * r.young) * nape;
  if (id === 'fringe') edge -= (.034 + .004 * Math.sin(7 * c) + .002 * ripple) * front;
  if (pixie) edge -= .036 * gauss((c + .42) / .52) * front + .012 * side + .003 * ripple;
  if (id === 'short') edge -= front * (.003 + .002 * ripple + .005 * gauss((c + .4) * 4));
  if (id === 'curly') edge -= front * (.014 + .004 * ripple);
  if (id === 'coils') edge -= .007 * front + .006 * side;
  if (open) {
    const hairline = 1.698 - .015 * c * c + .00046 * ripple;
    edge += (hairline - edge) * smooth(.34, .7, s);
  }
  if (raised) edge += .033 * front + .026 * gauss((s - .66) / .25);
  if (swept) edge += .003 * groove - .006 * front * gauss((c + part) / .53);
  if (buzz) edge += .011 * side + .002 * front;
  const tied = id === 'bun' || id === 'ponytail';
  if (tied) edge += .003 * front - .009 * nape - .004 * side;
  // Keep the nape and the parting behind the ear anchored while raising the forehead.
  const adjustment = r.look.hairline * (pixie || id === 'fringe' ? .00021 : .00033);
  edge = Math.min(1.739, edge + front * adjustment);
  // Keep long locks tucked until they clear the lower edge of the hat.
  const tuck = lock * (r.flat === 1 && r.headwear !== 'cap' ? .015 - .022 * s : r.headwear === 'cap' ? Math.max(0, .004 - .013 * s) : 0);
  if (drape) edge = edge * (1 - lock) + 1.653 * lock + (open ? .002 : .006) * groove - tuck;
  const crown = smooth(0, .39, along);
  let y = 1.752 + (edge - 1.752) * Math.pow(along, 1.52);
  const [, rx, rz, back, center] = section(skull, y);
  let volume = .011 + .0014 * ripple;
  if (tied) {
    const tie = id === 'bun' ? 1.722 : 1.644;
    const arc = Math.atan2(c * rx, y - tie);
    volume = .0065 + .0013 * Math.sin(23 * arc + .8 * s) + .003 * nape;
  }
  if (buzz || raised) volume = id === 'fade' ? .019 * smooth(.95, .63, along) * smooth(1.657, 1.704, y) : .0009;
  if (pixie) volume = .004 + .0027 * ripple + .022 * gauss((c - .07) * 1.6) * front;
  if (id === 'short') volume = .005 + .009 * front + .002 * ripple + front * .003 * Math.cos(a * 11 + 4 * along);
  if (swept) volume = .006 + front * (.014 - .012 * groove + .0035 * Math.sin(8 * a - 4 * along))
    + .0011 * ripple + .0009 * Math.cos(9 * a - 7 * along);
  if (drape) volume = .008 + .005 * wave + streak + .003 * curl - .012 * groove;
  if (open) {
    const sweep = id === 'sidewaves' ? .008 * gauss((c + .26) / .39) : 0;
    // Seat the part against the scalp even at the trough of a wave.
    volume = Math.max(.001, volume + front * (sweep - .002) - .001 * curl);
  }
  if (id === 'fringe') volume += front * .013;
  if (curls) {
    // Broad overlapping lobes. Fine curl comes from the fibers, so a single
    // triangle does not have to carry the whole height of a ringlet.
    const span = id === 'coils' ? 19 : 13;
    const rings = Math.cos(span * a + 1.27 * Math.cos(along * 10 + 3 * a)) * Math.cos(21 * along + a * 2);
    volume = (id === 'coils' ? .029 : ringlets ? .012 : .016) + .0035 * rings + .0014 * ripple
      + .0029 * Math.cos(7 * a + 9 * along) + .0013 * Math.sin(a * 21 + 16 * along);
  }
  const hairline = open && !covered
    ? Math.max(smooth(.18, .5, Math.sin(strand)), .67 * smooth(.58, .98, s))
    : 1 - lock;
  const roots = smooth(curls ? .8 : .824, 1, along) * hairline;
  const tuft = id === 'fade' ? .017 : buzz || raised ? 0 : id === 'coils' ? .038 : curls ? .021 : swept ? .015 : .009;
  let lift = .003 + (.002 + (tuft + (volume - tuft) * crown) * (1 - covered)) * (.8 + .2 * crown) * (1 - roots)
    - roots ** 4 * (.0056 + .009 * nape);
  // A few small neighbouring locks break up the silhouette along the temples.
  if (!buzz && !raised && !tied) lift += (1 - covered) * (1 - roots) * crown *
    (.00083 * Math.sin(33 * a + 2 * bend) + .00064 * Math.sin(17 * a - 5 * bend));
  if (covered === 1) lift -= .004 * smooth(1.648, 1.68, y);
  if (r.headwear === 'headband') {
    const distance = Math.abs(center + s * (s > 0 ? rz : back) - (y - 1.699) * .2);
    lift = Math.min(lift, .004 + .021 * smooth(.009, .028, distance));
  }
  const pole = smooth(0, .094, along);
  let x = c * (rx * pole + lift * crown), z = center + s * ((s > 0 ? rz : back) * pole + lift * crown);
  y += lift * (1 - along);
  if (open) x += .007 * Math.tanh((c - part) * 4) * front * Math.sin(Math.PI * along) * (1 - covered);
  if (pixie) x += .023 * front * Math.sin(along * Math.PI) * (1 - covered);
  if (swept) x -= Math.sign(part) * .017 * front * Math.sin(along * Math.PI) * (1 - covered);
  if (curls) {
    y += .0025 * ripple * along ** 4 * (1 - covered);
    y += ((id === 'coils' ? .008 : .001) + .004 * Math.sin(14 * a + 15 * along)) * (1 - covered) * Math.sin(Math.PI * along);
  }
  if (long) {
    const bob = id === 'bob';
    const end = open ? open.length : .242;
    const lining = u > .5 ? .021 * smooth(0, .032 + .048 * smooth(0, .24, v), Math.min(1 - u, u - .5)) * (1 - v ** 7) : 0;
    c = Math.cos(strand);
    s = Math.sin(strand);
    // Let the lower locks follow the bend of the neck and spread at the shoulders.
    const t = smooth(0, .21, v), behind = smooth(.31, -.71, s), tip = v ** 5;
    const light = Math.sin(a * 11 + 4 * v);
    const twist = Math.sin(14 * a + 1.7 * Math.sin(v * 13 + a));
    const bendOut = .006 * Math.sin(v * 8 + a * 6) * wave + streak + .0017 * light
      + (ringlets ? .004 * twist + .002 * Math.cos(v * 16 + a * 5) + .008 * (1 - tip) : 0);
    const length = end - tip * (.006 * light + (ringlets ? .005 * twist : 0) + streak * 2.7
      + (bob ? .005 : .035) * (1 - behind) + .012 * smooth(.32, .5, s));
    // The drape splits over each shoulder. Fan the front locks down the chest
    // and let the back curve over the outside of a hood or a loaded backpack.
    const drop = v * end;
    const shoulder = bob ? 0 : smooth(.09, .226, drop);
    const parting = smooth(.02, .53, s);
    const width = bob ? .105 - .011 * tip : .108 - .021 * v ** 3 - .034 * shoulder * parting;
    x += t * (c * (width + bendOut) - x);
    z += t * (s * (.114 + bendOut) - .017 + (bob ? .002 : .009) * curl - z)
      - (bob ? .004 : .028) * v * behind + (bob ? .013 * v : .017 * v + .02 * v * v) * (1 - behind)
      + shoulder * (.026 * parting - .012 * (1 - parting));
    if (open && !covered) {
      // Turn around the temples before descending beside the jaw.
      y += t * (1.653 - y);
    }
    if (!bob) {
      const fullness = (r.build.girth - 1) * .09 + r.look.shoulders * .00012;
      const chest = (.085 + .021 * smooth(.184, .27, drop) + fullness + .016 * r.hasPack) / fit;
      const outer = chest + .02 * (s - .34) + .55 * bendOut + .006 * curl;
      z += shoulder * smooth(.04, .34, s) * (outer - z);
      if (r.hasPack || r.hood) {
        const layer = r.hasPack ? .265 - .033 * c ** 2 + (r.build.girth - 1) * .205
          : .21 - .079 * c ** 2 + fullness;
        const spread = smooth(.078, .222, drop) * smooth(.045, -.48, s);
        z += spread * Math.min(0, -.012 - (layer - .012) / fit - bendOut - z);
      }
    }
    if (id === 'lob') {
      // A shorter layer curves behind the ear before turning under.
      const ear = gauss((s - .28) / .39) * smooth(0, .34, v);
      z -= ear * .033;
      x -= c * (ear * .009 + .008 * tip);
    }
    // Leave a rounded saddle where the hair actually rests on the shoulder.
    y += tuck * v - v * (length - (bob ? 0 : gauss((s + .047) / .248) * (end - .183)));
    const sweep = bob ? .36 : id === 'lob' ? .333 : .27;
    const roll = open && !covered ? smooth(0, .04, v) * smooth(sweep, sweep * .57, v) * front : 0;
    const path = strand + (a - strand) * Math.max(0, 1 - v / sweep) ** 2.5;
    if (roll) {
      const [, width, depth, , offset] = section(skull, y);
      const thickness = .006 + .012 * t + bendOut * .35;
      x += roll * (Math.cos(path) * (width + thickness) - x);
      z += roll * (offset + Math.sin(path) * (depth + thickness) - z);
    }
    // The lining follows the same bend as the outer surface. At the
    // part it closes against the scalp, even on the far side of a wave.
    x -= Math.cos(path) * lining;
    z -= Math.sin(path) * lining;
  }
  dst.setXYZ(i, x * fit, 1.52 + (y - 1.52) * fit, -.012 + (z + .012) * fit);
}

function waistFit(width, girth) {
  const room = width > 0 ? .24 - .47 * (girth - 1) : .22;
  return Math.tanh(width / room) * room;
}

function bodyPoint(dst, i, x, y, z, part, r, extra) {
  // Shape the garment and its trim together. Taper sleeves back to the elbows,
  // and trouser legs to the knee so grips, feet and the step solver stay exact.
  const { build, look } = r;
  const shoulder = (look.shoulders * .0023 + (build.shoulders || 0) - .06 * r.young) * smooth(1.18, 1.42, y);
  const waist = (look.waist * .0031 + (build.waist || 0)) * gauss((y - 1.108) / .166);
  const hip = (look.hips * .0026 + (build.hips || 0)) * gauss((y - .925) / .13);
  if (part === 3) {
    const dx = Math.sign(x) * (.18 * shoulder + (build.girth - 1) * .127 * smooth(1.05, 1.37, y));
    // The sleeve's last rings are ribbing on an everyday jacket. Let the
    // heavier cuff stand proud of the wrist on both the lean and full frames.
    const u = extra.getZ(i);
    // Pull the forearm in beneath the sleeve edge, keeping the wrist
    // wide enough to meet the hand as it turns round the grip.
    let arm = 0;
    if (r.shortSleeves && u > .325) {
      // Smooth out the jacket folds and ribbed cuff, even on the denser
      // wrist rings of the driving mesh. Keep some of the elbow section.
      const radius = Math.max(.02, Math.hypot(extra.getX(i), extra.getY(i)));
      const target = .042 - .006 * smooth(.39, .55, u) + .004 * gauss((u - .672) / .083)
        - .01 * smooth(.68, .93, u);
      arm = smooth(.325, .43, u) * (.82 * (1 - target / radius) + .035);
    }
    const cuff = (r.coatTrim ? .28 * smooth(.81, .91, u) : 0) - arm;
    dst.setXYZ(i, dx + extra.getX(i) * cuff, 0, extra.getY(i) * cuff);
  } else if (part === 1) {
    const flare = r.bootTrim ? .21 * gauss((y - (r.bootTrim === 2 ? .245 : .335)) / .064) : 0;
    const taper = r.stripes ? .1 * smooth(.94, .69, y) * smooth(.2, .37, y) : 0;
    const tuck = r.coatTrim ? .13 * smooth(.842, .94, y) : 0;
    const hem = r.shorts ? .09 * smooth(.59, .67, y) * smooth(.86, .7, y) : 0;
    const calf = r.shorts ? smooth(.65, .54, y) * (.16 + .21 * smooth(.33, .17, y)) * smooth(.073, .12, y) : 0;
    const ease = flare - taper - tuck + hem - calf;
    // Blend from the thigh fit to the same waist envelope as the jacket.
    const band = smooth(.83, .943, y);
    const width = waist * smooth(.91, 1.084, y) + hip;
    const fit = waistFit(width, build.girth);
    const dx = x * (.65 * hip * (1 - band) + fit * band) + (x - Math.sign(x) * .09) * ease;
    dst.setXYZ(i, dx, 0, z * (hip + ease) + (z + .01) * waist * 1.6 * band);
  } else if (part === 2) {
    // Keep the heel and ball planted. Turn up just the last few toe rings.
    const toe = r.bootTrim === 2 ? Math.max(0, (z - .128) / .08) : 0;
    const shaft = r.bootTrim ? smooth(.04, .11, y) * .025 : 0;
    dst.setXYZ(i, -(x - Math.sign(x) * .09) * toe * .49, shaft + .047 * toe ** 3, .04 * toe);
  } else if (part === 0 || part === 10 || part === 9) {
    const neck = part === 0 ? smooth(1.47, 1.516, y) * (.115 + .045 * r.young) : 0;
    const taper = smooth(1.512, 1.46, y);
    // The low hem has to clear the thigh even on a narrow waist. Ease back
    // to the wearer's shape before the belt, keeping the bag straps in place.
    const skirt = r.coatTrim && part === 0 ? gauss((y - .948) / .078) : 0;
    const width = shoulder + waist * smooth(.91, 1.084, y) + hip + .13 * skirt;
    const fit = waistFit(width, build.girth);
    const depth = waist * 1.6 * (1 - skirt) + hip + shoulder * .44 + .174 * skirt;
    dst.setXYZ(i, x * (fit * taper - neck), 0, (z + .01) * (depth * taper - neck));
  }
}

const shapes = new Map();
let current;

// Additional attributes only on the player's close mesh. The officer sometimes
// in the same draw and the warm-up pose never read them as their seed is positive.
export function prepareShape(geo, skull, section, layers) {
  const { position, skin, extra } = geo.attributes;
  const count = position.count;
  const sculpt = new THREE.BufferAttribute(new Float32Array(3 * count), 3);
  const normals = new THREE.BufferAttribute(new Float32Array(3 * count), 3);
  geo.setAttribute('avatarShape', sculpt);
  geo.setAttribute('avatarNormal', normals);
  // Recompute only the head and hair normals when an edit changes the silhouette.
  const surface = new THREE.BufferGeometry();
  surface.setAttribute('position', sculpt);
  surface.setAttribute('normal', normals);
  const triangles = [];
  const seam = [], locks = [], pole = [], roots = [], byVertex = new Map(), hairline = [];
  for (let i = 0; i < geo.index.count; i += 3) {
    const part = skin.getW(geo.index.getX(i));
    if (part >= 5 && part <= 7) triangles.push(geo.index.getX(i), geo.index.getX(i+1), geo.index.getX(i+2));
  }
  surface.setIndex(triangles);
  const baseCount = count - layers.count;
  for (let i = 0; i < baseCount; ++i) {
    const part = skin.getW(i);
    if (part < 5 || part > 7) continue;
    if (part === 6) layers.crown.start ??= i;
    if (part === 7) layers.drape.start ??= i;
    if (part === 6 && extra.getZ(i) === 0) pole.push(i);
    if (part === 6 && extra.getZ(i) > .85) roots.push(i);
    if (part === 6 && extra.getZ(i) === 1) hairline[Math.round(extra.getX(i) * HAIR_SLICES)] = i;
    if (part === 7 && extra.getZ(i) === 0 && extra.getX(i) <= .5) {
      locks.push(i, hairline[(5 * HAIR_SLICES / 12 + Math.round(extra.getX(i) * DRAPE_SLICES)) % HAIR_SLICES]);
    }
    if (part !== 5 && extra.getX(i) !== 0 && extra.getX(i) !== 1) continue;
    const key = part === 5 ? [position.getX(i).toFixed(5), position.getY(i), position.getZ(i)].join()
      : part + ':' + extra.getZ(i);
    if (byVertex.has(key)) seam.push(i, byVertex.get(key));
    else byVertex.set(key, i);
  }
  const shape = { position, skin, extra, sculpt, normals, surface, seam, locks, pole, roots, skull, section, layers, baseCount };
  shapes.set(geo, shape);
  if (current) updateShape(shape, current);
}

function updateShape(shape, r) {
  const { position, skin, extra, sculpt, normals, surface, seam, locks, pole, roots, skull, section } = shape;
  const n = r.look;
  const fit = headFit(r);
  const faceKey = [n.face, n.shape, r.young, r.age, n.cheeks, n.jaw, n.chin, n.mouth, n.eyeSpacing,
    n.browHeight, n.nose, n.bridge, n.noseLength, n.lips, n.facial].join();
  const drape = drapes.has(n.hairStyle);
  const hairKey = [fit, n.hairStyle, n.hairline, r.headwear, drape && r.hood, drape && r.hasPack,
    drape && r.build.girth, drape && n.shoulders].join();
  const bodyKey = [r.young, n.build, n.shoulders, n.waist, n.hips, r.coatTrim, r.stripes, r.bootTrim, r.shortSleeves, r.shorts].join();
  const face = faceKey !== shape.faceKey, hair = hairKey !== shape.hairKey, body = bodyKey !== shape.bodyKey;
  if (!face && !hair && !body) return;
  for (let i = 0; i < shape.baseCount; ++i) {
    const part = skin.getW(i);
    if (part === 5) {
      if (face) facePoint(sculpt, i, position.getX(i), position.getY(i), position.getZ(i), r, fit);
    } else if (part === 6 || part === 7) {
      if (hair) haircut(sculpt, i, extra.getX(i), extra.getZ(i), part === 7, r, fit, skull, section);
    } else if (body) bodyPoint(sculpt, i, position.getX(i), position.getY(i), position.getZ(i), part, r, extra);
  }
  if (hair) fitHairLayers(sculpt, shape.layers, r, drape, fit);
  if (face || hair) {
    surface.computeVertexNormals();
    // All meridians meet at the same vertex here, so the top triangle
    // fans can have zero area. Give the entire pole one stable normal.
    for (const i of pole) normals.setXYZ(i, 0, 1, 0);
    // The last few rings curl back into the scalp. Keep them in the
    // same light as the forehead, even below a tall sweep of hair.
    const normal = new THREE.Vector3(), scalp = new THREE.Vector3();
    for (const i of roots) {
      const front = Math.sin(tau * extra.getX(i));
      const edge = smooth(.855, .965, extra.getZ(i)) * (drape ? smooth(.5, .715, front) : 1);
      if (!edge) continue;
      scalp.fromBufferAttribute(sculpt, i);
      normal.fromBufferAttribute(normals, i).lerp(scalpNormal(scalp, skull, fit), edge).normalize();
      normals.setXYZ(i, normal.x, normal.y, normal.z);
    }
    weld(normals, seam);
    if (drape) weld(normals, locks);
    normals.needsUpdate = true;
  }
  sculpt.needsUpdate = true;
  shape.faceKey = faceKey;
  shape.hairKey = hairKey;
  shape.bodyKey = bodyKey;
}

function weld(normals, seam) {
  for (let i = 0; i < seam.length; i += 2) {
    const a = seam[i], b = seam[i+1];
    const x = normals.getX(a) + normals.getX(b), y = normals.getY(a) + normals.getY(b), z = normals.getZ(a) + normals.getZ(b);
    const inv = 1 / (Math.hypot(x, y, z) || 1);
    normals.setXYZ(a, x * inv, y * inv, z * inv);
    normals.setXYZ(b, x * inv, y * inv, z * inv);
  }
}

export function sculptAvatar(r) {
  current = r;
  for (const shape of shapes.values()) updateShape(shape, r);
}
