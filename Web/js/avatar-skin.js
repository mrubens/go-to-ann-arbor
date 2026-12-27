// One mipmapped portrait for the player. Both eyes share the same light
// direction but the brows, freckles and iris detail differ left to right.
// A narrow strip under the face stores the matching closed lids for blinks.
// All coordinates are in millimetres on the head before any slider edits.
import * as THREE from 'three/webgpu';
import { If, abs, mix, sign, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl';
import { readEyes } from './portrait.js';

const W = 256, H = 512, PX = W / 100, PY = H / 256;
const TOP = 1758, LID_TOP = 1643, LID_HEIGHT = 32 * PY, TOTAL = H + LID_HEIGHT;
const IRIS_X = 80, IRIS_Y = H + LID_HEIGHT / 2;
export const eyeFit = uniform(new THREE.Vector4(1, 1, .026, 4.24)).setName('avatar_eyes');
let paint, tile, signature;
const css = n => '#' + n.toString(16).padStart(6, '0');
const tint = (hex, r, g = r, b = r) => 'rgb(' + [(hex >> 16) * r, ((hex >> 8) & 255) * g, (hex & 255) * b].join(',') + ')';

function faceTexture() {
  if (!tile) {
    const canvas = document.createElement('canvas');
    canvas.width = 2 * W;
    canvas.height = TOTAL;
    paint = canvas.getContext('2d', { willReadFrequently: true });
    tile = new THREE.CanvasTexture(canvas);
    tile.name = 'Player portrait';
    tile.colorSpace = THREE.SRGBColorSpace;
    tile.flipY = false;
    tile.anisotropy = 2;
  }
  return tile;
}

const sat = x => Math.max(0, Math.min(1, x));
const gauss = x => Math.exp(-x*x);

// Keep grain in a small repeating canvas pattern. A colour or age edit never
// has to read the full portrait back to the CPU to reapply the same pores.
let grain;
function skinDetail(c, r) {
  if (!grain) {
    let seed = 14377;
    const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
    const source = document.createElement('canvas');
    source.width = source.height = 128;
    const ctx = source.getContext('2d');
    const pixels = ctx.getImageData(0, 0, 128, 128);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const n = 127.5 + (rand() + rand() - 1) * 12;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = n;
      pixels.data[i + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    grain = c.createPattern(source, 'repeat');
  }
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'overlay';
  c.globalAlpha = 1;
  c.fillStyle = grain;
  c.fillRect(0, 0, W * 2, H);
  c.restore();

  if (r.look.facial === 'none') return;
  if (!whiskers) {
    whiskers = document.createElement('canvas');
    whiskers.width = W * 2;
    whiskers.height = 242;
  }
  const key = [r.look.facial, r.hair, r.look.gray].join();
  if (key !== whiskerKey) {
    paintBeard(whiskers, r);
    whiskerKey = key;
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.drawImage(whiskers, 0, H - whiskers.height);
}

// The sideburns, moustache and chin follow different growth directions.
// Their mask is independent of the skin tone, head shape and expression.
let whiskers, whiskerKey;
function paintBeard(canvas, r) {
  const { facial, gray } = r.look, stubble = facial === 'stubble';
  const grayMix = gray * .008;
  const rgb = [r.hair >> 16, (r.hair >> 8) & 255, r.hair & 255];
  const tone = rgb.map((n, i) => n * .77 * (1 - grayMix) + (157 - i * 4) * grayMix);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height), data = image.data;
  let seed = 441;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const cut = facial === 'mustache' ? 0 : facial === 'goatee' ? 24 : 86;
  for (let k = 0; k < W * 2; ++k) {
    const x = Math.abs(k + .5 - W) / PX;
    const top = 1571 - .13 * x - .023 * (x - 6) ** 2 - 4.1 * gauss(x / 2.6);
    const lip = 1559.3 - .014 * x * x + 1.2 * gauss((x - 7) / 3.1);
    const jaw = 1536 + 6 * gauss(x / 7) + Math.max(0, (x - 11) * .71)
      + (facial === 'goatee' ? 9 * gauss((x - 23) / 3) : 33 * gauss((x - 80) / 10));
    for (let j = 0, i = k * 4; j < canvas.height; ++j, i += 8 * W) {
      const y = TOP - (H - canvas.height + j + .5) / PY;
      const upper = Math.min(top - y, y - lip, 25 - x);
      const lower = cut ? Math.min(jaw - y, cut - x - (facial === 'goatee' ? .13 * (1540 - y) : 0)) : -100;
      const d = Math.max(upper, lower);
      data[i + 3] = 0;
      if (d < -6) continue;
      const flow = x + (y - 1550) * (upper > lower ? .28 : -.0036 * x) + .31 * Math.sin(x * .56 + y * .4);
      const fiber = .57 * Math.sin(flow * 4.25) + .41 * Math.cos(flow * 2.5) + .48 * (rand() - .5);
      const grain = rand() - .5, offset = fiber * 2.9 + grain * 3.6;
      const edge = sat((d + offset + 2) / (upper > lower ? 4.4 : 6.9));
      const light = (grayMix * 24 + 14) * fiber + (grayMix * 19 + 23) * grain;
      data[i] = tone[0] + light;
      data[i + 1] = tone[1] + light;
      data[i + 2] = tone[2] + light;
      data[i + 3] = edge * (stubble ? (grain > .17 ? 106 : 37) : 214 + fiber * 20);
    }
  }
  ctx.putImageData(image, 0, 0);
}

export function paintPortrait(r, still = false) {
  const n = r.look;
  const key = [r.skin, r.iris, r.hair, n.age, n.shape, n.eyes, n.eyeSize, n.brows,
    n.hairColor, n.gray, n.facial, n.freckles, n.lips, still].join();
  if (signature === key) return tile;
  const tex = faceTexture(), c = paint;
  const { skin, age, young } = r;
  let seed = 7127;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const dark = tint(skin, .48, .36, .39), light = tint(skin, 1.29, 1.25, 1.26);
  const flush = tint(skin, 1.11, .62, .7);
  const feminine = n.shape === 'narrow' ? 1 : 0;
  const hair = tint(r.hair, .72, .69, .65);
  const brow = ['silver', 'white', 'blonde'].includes(n.hairColor) ? '#624b39'
    : ['mint', 'rose', 'sky', 'lavender'].includes(n.hairColor) ? '#48322b' : hair;
  const begin = () => c.beginPath();
  function spot(x, y, w, h, color, opacity) {
    c.save();
    c.translate(x, y);
    c.scale(w, h);
    const gradient = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, color);
    // Keep the pigment through the fade. Interpolating to transparent
    // black leaves a grey ring around light glazes on deep skin tones.
    gradient.addColorStop(1, color[0] === '#' ? color + '00' : color.replace(')', ',0)'));
    c.fillStyle = gradient;
    c.globalAlpha = opacity;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  function disk(x, y, w, h, color, a = 1) {
    c.fillStyle = color;
    c.globalAlpha = a;
    begin();
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    c.fill();
  }
  function stroke(color, width, a) {
    c.globalAlpha = a;
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  function arc(color, w, a, x, y, cx, cy, tx, ty) {
    begin();
    c.moveTo(x, y);
    c.quadraticCurveTo(cx, cy, tx, ty);
    stroke(color, w, a);
  }

  c.setTransform(PX, 0, 0, -PY, W, PY * TOP);
  c.lineCap = 'round';
  c.globalAlpha = 1;
  c.fillStyle = css(skin);
  c.fillRect(-100, 1502, 200, 256);
  // Translucent warm areas above the cheekbones and at the tip of the nose.
  spot(65, 1597, 16, 54, dark, .19);
  spot(60, 1661, 31, 30, dark, .21);
  spot(32, 1684, 48, 16, dark, .1);
  spot(21, 1668, 34, 18, light, .11);
  spot(20, 1512, 46, 24, dark, .29);
  spot(41, 1595, 31, 23, flush, .192 + .08 * young);
  spot(53, 1598, 16, 22, flush, .074);
  spot(48, 1608, 22, 10, light, .11);
  spot(19, 1589, 13, 20, dark, .09);
  spot(49, 1562, 26, 29, dark, .17 + age * .13);
  spot(68, 1630, 17, 46, dark, .24);
  spot(0, 1653, 36, 23, light, .075);
  spot(2, 1585, 17, 14, flush, .22);
  spot(1, 1588, 8, 5, light, .19);
  spot(1, 1608, 6.5, 21, light, .16);
  spot(11, 1597, 7, 17, dark, .17);
  spot(13, 1583, 5, 5, light, .15);
  spot(6, 1576, 15, 6.2, dark, .38);
  spot(8, 1577.5, 4.7, 2.5, '#29141a', .75);
  arc('#2f191d', 1.2, .65, 5.2, 1576.7, 8, 1579.5, 10.9, 1577.9);
  arc(dark, 1.23, .33, 12, 1576.3, 19, 1579, 15.7, 1584);
  spot(0, 1566, 3.4, 6.8, dark, .19);
  spot(3, 1567, 2.6, 6.8, light, .13);
  spot(2, 1539, 18, 6.6, dark, .29);
  spot(1, 1523, 20, 8, light, .1);
  spot(23, 1553, 4, 3, dark, .34);
  // Fine creases catch the key along one edge. Their positions stay fixed with age.
  for (let j = 0; j < 4; j++) {
    const y = 1657 + 4.4 * j + rand() * 2.9;
    const end = 24 + 15 * rand(), slope = -3.4 + rand() * 4;
    spot(end * .42, y, end * .65, 1.45, dark, .13 * age);
    arc(dark, .46, .25 * age, -1, y, 16, y + slope, end, y + 1.5);
    arc(light, .61, .19 * age, -1, y - .8, 16, y + slope - .8, end, y + .7);
  }
  for (let j = -1; j <= 1; j++) {
    arc(dark, .62, .45 * age, 44, 1626 + j * 2, 49, 1626 + j * 3, 56, 1626 + j * 6.5);
  }
  spot(22, 1570, 5.7, 6.5, dark, .09 + age * .18);
  spot(27, 1559, 5, 12, dark, .12 + age * .23);
  arc(dark, 1.1, .1 + .24 * age, 16, 1577, 29, 1568, 30, 1545);
  arc(light, 1.2, .12 * age, 18, 1577, 31, 1568, 32, 1545);
  arc(dark, .8, .39 * age, 25, 1553, 29, 1547, 28, 1539);
  // Lip vermilion: the upper plane turns away from the light, the lower one catches it.
  const lip = 1.15 + n.lips * .011 - .16 * age;
  spot(1, 1550, 25, 11 * lip, flush, .38);
  c.save();
  c.translate(0, 1551);
  c.scale(1, lip + .1 * feminine);
  begin();
  c.moveTo(-1, 4.3);
  c.bezierCurveTo(5, 4.4, 5, 6.7, 11, 5.1);
  c.quadraticCurveTo(18, 3.3, 23, 2.6);
  c.bezierCurveTo(14, -6, 6, -7.4, -1, -6.8);
  const lips = c.createLinearGradient(0, 6.5, 0, -7);
  lips.addColorStop(0, tint(skin, .91, .74, .86));
  lips.addColorStop(.43, tint(skin, .72, .53, .69));
  lips.addColorStop(.62, tint(skin, .96, .73, .9));
  lips.addColorStop(1, tint(skin, .91, .72, .86));
  c.fillStyle = lips;
  c.globalAlpha = .86;
  c.fill();
  spot(6, -3.7, 11, 2, light, .31);
  spot(20, 1.5, 5.6, 2, '#6a2c2b', .37);
  begin();
  c.moveTo(-1, .16);
  c.bezierCurveTo(5, -.92, 4, 1.42, 11, .66);
  c.quadraticCurveTo(17, .38, 23.3, 2.6);
  stroke('#592126', 1.89, .39);
  stroke('#321517', .78, .62);
  for (let i = 0; i < 42; ++i) {
    const x = rand() * 19;
    arc(i % 2 ? dark : light, .44, .12, x, -.8, x - .4, -2.2, x * .9, -5.8 + .2 * x);
  }
  c.restore();

  spot(29, 1630, 31, 16, dark, .32 - .06 * young + .09 * age);
  spot(27, 1635, 21, 10, dark, .17);
  spot(17, 1627, 6.5, 16.2, dark, .16);
  spot(45, 1627, 8.5, 8, dark, .14);
  spot(31, 1621, 12, 2.4, light, .25);
  spot(32, 1616, 18, 5.3, dark, .21 * age);
  spot(29, 1614.5, 16, 3.1, light, .23 * age);
  spot(19, 1656, 7, 8, dark, .14 * age);
  arc(dark, .86, .28 * age, 5, 1640, 6, 1648, 3, 1655);
  spot(32, 1633, 13, 4.5, light, .15);
  spot(30, 1619, 21, 6.8, dark, .14 + .18 * age);
  spot(31, 1639, 17, 4.5, light, .19);
  arc(dark, .83, .45 * age, 19, 1618, 28, 1611, 43, 1618);
  arc(light, .7, .28 * age, 19, 1617, 28, 1610, 43, 1617);

  // Reflect the large washes only. Paint each cheek separately before
  // copying the eye band so a blink never swaps sides or changes freckles.
  c.setTransform(-1, 0, 0, 1, W, 0);
  c.globalAlpha = 1;
  c.drawImage(c.canvas, W, 0, W, H, 0, 0, W, H);
  for (const side of [-1, 1]) {
    c.setTransform(PX * side, 0, 0, -PY, W, PY * TOP);
    seed = side < 0 ? 7129 : 4032;
    const freckle = tint(skin, .53, .38, .31);
    for (let j = 0; j < Math.round(n.freckles * 2.1); j++) {
      const x = rand() * 59, y = 1607 - .15 * x + (rand() + rand() + rand() - 1.5) * 11;
      disk(x, y, .18 + .64 * rand(), .24 + .46 * rand(), freckle, .25 + .37 * rand());
    }
    const arch = n.brows === 'arched' ? 7.1 : n.brows === 'straight' ? 1.4 : 4.18;
    const width = n.brows === 'thick' ? 8.5 : n.brows === 'soft' ? 5.8 : 6.3;
    // Diffuse pigment under finer individual hairs, fading at the ends.
    c.translate(0, side * .83 + .89);
    for (let i = 0; i < 8; ++i) {
      const t = (i+.5)/8;
      const y = 1641.2 + feminine*2.4 + (arch+feminine*.71)*Math.sin(t**1.5*3.11) - t**5*2;
      spot(11+42*t, y, 8, width*(1.1-.42*t), brow, (.26 - .0013*n.gray) * (1-t*t*.48));
    }
    for (let j = 0; j < 212; ++j) {
      const t = rand(), x = 11 + 41 * t + (rand() - .5) * 3;
      const y = 1639.6 + feminine * 2.4 + (arch + feminine * .71) * Math.sin(t ** 1.5 * 3.11)
        - t ** 5 * 2 + (rand() - .45) * width * (1 - .6 * t) * (1 - .25 * feminine - .25 * young);
      arc(rand() * 140 < n.gray ? '#b6a799' : brow, .19 + .29 * rand(), .26 + .33 * rand(),
        x, y, x + 1.7, y + 1.8, x + 2.5 + t * 4, y + 2.3 + rand() * 2 - 6.5 * t);
    }
  }
  skinDetail(c, r);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  if (!still) c.drawImage(c.canvas, 0, (TOP - LID_TOP) * PY, W * 2, LID_HEIGHT, 0, H, W * 2, LID_HEIGHT);
  const size = 1.035 + .004 * n.eyeSize + .036 * young + .02 * feminine;
  const height = size + .055 * young + .02 * feminine - .095 * age;
  const slope = n.eyes === 'upturned' ? .15 : .047;
  const arch = (n.eyes === 'round' ? 5.33 : n.eyes === 'hooded' ? 3.72 : 4.9) + .12 * young;
  eyeFit.value.set(size, height, slope, arch);
  for (const open of still ? [true] : [true, false]) for (const side of [-1, 1]) {
    seed = side < 0 ? 9823 : 2531;
    c.setTransform(PX * side, 0, 0, -PY, W, open ? PY * TOP : H + PY * LID_TOP);
    c.translate(32.3, 1627);
    c.scale(size, height);
    c.rotate(slope + side * .009);
    const upper = arch + side * .13;
    const lower = n.eyes === 'round' ? 4.06 : 3.63;
    const lid = () => {
      begin();
      c.moveTo(-13.7, -.65);
      c.bezierCurveTo(-8.8, upper * 1.68, 4.3, upper * 1.2, 13.7, .35);
    };
    const lash = () => {
      begin();
      c.moveTo(-13.7, -.65);
      c.bezierCurveTo(-7, -lower * 1.24, 5, -lower * 1.46, 13.7, .35);
    };
    lash();
    stroke(flush, 2.15, .32);
    stroke('#382525', open ? .74 : 1.22, open ? .49 : .76);
    arc(light, .73, .42, -10, -lower + .24, 2, -lower - 2.35, 11, -lower + 1.4);
    if (open) {
      c.save();
      lid();
      c.bezierCurveTo(5, -lower * 1.46, -7, -lower * 1.24, -13.7, -.65);
      c.clip();
      const sclera = c.createLinearGradient(0, upper, 0, -lower);
      sclera.addColorStop(0, '#433b41');
      sclera.addColorStop(.61, '#b7aeaa');
      sclera.addColorStop(1, '#9a8580');
      c.fillStyle = sclera;
      c.globalAlpha = 1;
      c.fillRect(-15, -8, 30, 16);
      spot(-13, -.7, 6.7, 5, '#904944', .82);
      spot(13, 0, 8.3, 7, dark, .69);
      // Half alpha marks the exposed sclera. The matching closed eye is
      // opaque, so the moving lid masks the iris as it comes down.
      c.globalCompositeOperation = 'destination-out';
      c.globalAlpha = .5;
      c.fillRect(-15, -8, 30, 16);
      c.restore();

      // Keep each iris out at the unused end of the blink strip. Sampling
      // it independently lets the pupil move under a stationary eyelid.
      c.save();
      c.setTransform(PX * side, 0, 0, -PY, W + side * IRIS_X * PX, IRIS_Y);
      c.clearRect(-14, -14, 28, 28);
      begin();
      c.ellipse(0, 0, 6.04, 6.04, 0, 0, Math.PI * 2);
      c.clip();
      // A dark limbal ring, irregular radial fibres and a brighter lower iris.
      const iris = c.createLinearGradient(0, 4.5, 0, -5);
      iris.addColorStop(0, tint(r.iris, .56));
      iris.addColorStop(.52, css(r.iris));
      iris.addColorStop(1, tint(r.iris, 1.28));
      disk(0, 0, 6.04, 6.04, tint(r.iris, .36, .39, .44));
      disk(0, 0, 5.37, 5.37, iris);
      for (let j = 0; j < 94; ++j) {
        const a = (j + rand()) * Math.PI * 2 / 94, x = Math.cos(a), y = Math.sin(a);
        const end = 4.57 + rand() * 1.1;
        arc(j % 2 ? '#291916' : '#f3d197', .23 + .32 * rand(), .13 + .18 * rand(),
          2.6 * x, 2.6 * y, x * 4 - y * .28, y * 4 + x * .28, end * x, end * y);
      }
      const pupil = 3.01 + young * .36;
      disk(0, 0, pupil, pupil, '#100f14');
      spot(0, 5.1, 14, 6.1, '#190e0b', .59);
      // The catchlight falls on the same side of both pupils even though
      // the canvas for the left eyelid is drawn in the opposite direction.
      spot(-side * 2, 1.79, 2.6, 1.81, '#d4e8fd', .59);
      disk(-side * 1.85, 1.77, .68, .82, '#fffaf2', .94);
      disk(side * 2.78, -.7, .38, .31, '#d5e2ff', .6);
      c.restore();
      lid();
      stroke('#301e1b', 1.76, .44);
      stroke('#211414', .84, .79);
      arc(light, 1.1, .21, -11, 2.3, -2, upper * 2.03, 12.1, 2.24);
      arc(dark, 2.12, .3, -12, 2, -2, upper * 2.59, 13.5, 2.3);
      arc(dark, .67, .51, -12, 2.2, -2, upper * 2.59, 13, 2.5);
    }
    for (let i = 0; i < 29; ++i) {
      const x = (i / 28 - .5) * 26;
      const y = (open ? upper : -lower) * (1 - (x / 13.3) ** 2);
      arc('#1d1718', .28, .66, x, y, x + .45, y + .7, x + 1, y + (open ? 1 : -1) * (1 + rand()));
    }
  }
  tex.needsUpdate = true;
  signature = key;
  return tex;
}

export function avatarPortrait(q, skin, eye, dx, dy, turn) {
  const x = q.x, u = abs(x);
  const scale = vec2(5, -1000 * PY / TOTAL);
  // Keep the underside of the chin above the copy of the closed eyelids.
  const y = q.y.sub(TOP * .001).max((2 - H) / (1000 * PY));
  const uv = vec2(x, y).mul(scale).add(vec2(.5, 0));
  const blinkUV = uv.add(vec2(0, (H - (TOP - LID_TOP) * PY) / TOTAL));
  const atlas = faceTexture();
  const pigment = readEyes(atlas, uv, dx.mul(scale), dy.mul(scale), eye, blinkUV);
  const ink = pigment.rgb.toVar();
  If(pigment.a.lessThan(.999), () => {
    const side = sign(x);
    const origin = vec2(side.mul(IRIS_X / 200).add(.5), IRIS_Y / TOTAL);
    const pupil = vec2(x.sub(side.mul(.0312)), q.y.sub(1.62793)).div(eyeFit.x);
    const center = pupil.sub(vec2(turn.mul(.00312), 0)).clamp(-.009, .009);
    const iris = texture(atlas, origin.add(center.mul(scale))).grad(dx.mul(scale), dy.mul(scale));
    const exposed = pigment.a.oneMinus().mul(2).min(1);
    ink.assign(mix(ink, iris.rgb, iris.a.mul(exposed)));
    // Keep the exposed eye in the same light as its socket.
    const shadow = smoothstep(1.627, 1.632, q.y).mul(.32).oneMinus();
    const bounce = smoothstep(.05, .42, skin.r).mul(.36).add(.64);
    ink.mulAssign(mix(1, shadow.mul(bounce), exposed));
  });
  // Carry the warmth of the cheek into the ear. Shade the folds in profile.
  const rim = smoothstep(.079, .086, u).mul(smoothstep(1.636, 1.65, q.y).oneMinus());
  const concha = smoothstep(.081, .09, u).mul(.36).add(.58);
  const ear = skin.mul(vec3(1, .71, .64)).mul(concha);
  return mix(mix(skin, ear, rim), ink.mul(eye.z), smoothstep(-.002, .035, q.z));
}
