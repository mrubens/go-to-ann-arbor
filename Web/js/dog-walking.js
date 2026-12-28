// One pose buffer per silhouette and level of detail. A shared
// dynamic mesh carries the braided leads across the whole group.
import * as THREE from 'three/webgpu';
import {
  Fn, If, attribute, attributeArray, dot, float, instanceIndex, int, mix, normalLocal, normalViewGeometry,
  normalWorldGeometry, normalize, positionViewDirection, sin, texture, varying, vec2, vec3, vec4, vertexStage
} from 'three/tsl';
import { cityUniforms } from './tsl-materials.js';
import { goodbye } from './dog-greetings.js';
import { paintHair } from './animal-models.js';
import { bumpNormal } from './surface-tile.js';
import { dogModel, eyeX, eyeY } from './dog-model.js';
import { dogRig, stepDog, DOG_ROWS, PALETTE, COAT_WATER, EYES } from './dog-stride.js';

import { breeds, leadColor, DOG_EYE_SHAPES, DOG_EYES, BOOT_COLORS } from './dog-looks.js';
export { breeds };

const total = breeds.reduce((sum, b) => sum + b.w, 0);
const color = new THREE.Color();

function dress(d, pick) {
  let t = (pick % 1) * total;
  const breed = breeds.find(b => (t -= b.w) < 0) || breeds[0];
  return dressAs(d, breed.index, Math.floor(pick * 471));
}

export function dressAs(d, index, lead = index) {
  return dressDog(d,breeds[index],lead);
}

export function dressDog(d, b, lead = b.index) {
  const index = b.index;
  d.breed = b;
  const collar = leadColor(b,lead);
  d.lead = b.leashColor ?? collar;
  const k = PALETTE * 12;
  color.setHex(b.coat).toArray(d.pose, k);
  d.pose[k + 3] = index === 5 ? 1 : 0; // short glossy coat, small white chest patch
  color.setHex(b.bib).toArray(d.pose, k + 4);
  d.pose[k + 7] = b.short;
  color.setHex(b.back).toArray(d.pose, k + 8);
  d.pose[k + 11] = b.mask;
  color.setHex(collar).toArray(d.pose, k + 12);
  d.pose[k + 15] = b.blaze;
  d.pose[k + 16] = b.shag;
  d.pose[k + 17] = b.muzzle - 1;
  d.pose[k + 18] = b.miniPoodle || (index === 5 && b.markings && b.markings !== 'Original') ? 1 : 0;
  d.pose[k + 19] = ((b.boots ?? b.miniPoodle) ? 1 : 0) + ((b.clips ?? b.miniPoodle) ? 2 : 0)
    + (b.jacket && b.jacket !== 'none' ? 4 : 0);
  color.setHex(b.eyeColor ?? DOG_EYES[0][1]).toArray(d.pose,k+20);
  color.setHex(b.rightEyeColor ?? b.eyeColor ?? DOG_EYES[0][1]).toArray(d.pose,k+24);
  color.setHex(b.bootColor ?? BOOT_COLORS[0][1]).toArray(d.pose,k+28);
  color.setHex(b.clipColor ?? 0x128e85).toArray(d.pose,k+32);
  // Reuse the spare fourth components of the existing dye slots.
  const [,,height,tilt,width] = DOG_EYE_SHAPES.find(([key]) => key === b.eyeShape) ?? DOG_EYE_SHAPES[0];
  d.pose[k+23] = height;
  d.pose[k+27] = tilt;
  d.pose[k+31] = width;
  d.pose[COAT_WATER] = 0;
  goodbye(d);
  d.active = false;
  d.reply = d.answerIn = d.hello = d.again = 0;
  d.visitor = null;
  d.placed = false;
  return d;
}

function walkingCoat(pose, hair, family) {
  const curly = family === 'curly';
  const mat = new THREE.MeshStandardNodeMaterial();
  const base = int(instanceIndex).mul(DOG_ROWS);
  const skin = attribute('skin', 'vec4');
  const palette = base.add(PALETTE*3);
  const gloss = pose.element(palette).w;
  const shape = pose.element(palette.add(1)).w;
  const style = pose.element(palette.add(4));
  const cut = attribute('cut', 'vec4');
  const p = attribute('position', 'vec3');
  mat.positionNode = Fn(() => {
    // The hinged jaw, lips and nose shorten together. Tuft displacement
    // is baked once in bind space so a curl travels with its bone.
    const nose = p.z.smoothstep(.46,.55);
    // Abby's face is closely clipped below the eyes.
    let width = nose.mul(style.y).add(1);
    if (curly) {
      const trim = p.z.smoothstep(.431,.519).mul(p.y.smoothstep(.7,.733).oneMinus());
      width = width.mul(trim.mul(style.z).mul(-.18).add(1));
    }
    const muzzle = vec3(p.x.mul(width),p.y,p.z.sub(p.z.sub(.453).max(0).mul(shape)));
    // Optional pieces stay in this draw. The boots follow the ankles
    // and paws, the barrettes follow the ear roots. Keep the Lab harness
    // and the miniature poodle's forelock independent of those toggles.
    const accessory = p.y.lessThan(.3).select(style.w.mod(2),style.w.mod(4).greaterThan(1.5).select(1,0));
    const visible = cut.w.lessThan(-.98).select(accessory,cut.w.lessThan(-.8).select(curly ? style.z : style.w.lessThan(4).select(gloss,0),1));
    const trim = attribute('groom','vec4').xyz.mul(127/4000);
    const offset = style.x.lessThan(0).select(trim,cut.xyz.mul(127/1510));
    const point = vec4(muzzle.add(offset.mul(style.x)).mul(visible),1).toVar();
    // Only the eye rings have EYES as their second joint. Shape each
    // lid in its own plane before the shared gaze and blink.
    If(skin.y.greaterThan((EYES-.5)/255), () => {
      const across = p.x.abs().sub(eyeX(family));
      const dx = across.mul(pose.element(palette.add(7)).w);
      const dy = p.y.sub(eyeY).mul(pose.element(palette.add(5)).w).add(across.mul(pose.element(palette.add(6)).w));
      point.addAssign(vec4(dx.mul(p.x.sign()),dy,dx.mul(-.5).sub(dy.mul(.39)),0).mul(skin.z));
    });
    const n = attribute('normal', 'vec3');
    const transform = joint => {
      const off = base.add(int(joint.mul(255).add(.5)).mul(3));
      const x = pose.element(off), y = pose.element(off.add(1)), z = pose.element(off.add(2));
      return {
        p: vec3(dot(x, point), dot(y, point), dot(z, point)),
        n: vec3(dot(x.xyz, n), dot(y.xyz, n), dot(z.xyz, n))
      };
    };
    const a = transform(skin.x), b = transform(skin.y);
    normalLocal.assign(normalize(mix(a.n, b.n, skin.z)));
    return mix(a.p, b.p, skin.z);
  })();

  const mask = attribute('coat', 'vec4').mul(255 / 224), finish = attribute('surface', 'vec4');
  const hue = i => pose.element(palette.add(i)).rgb;
  // The last weight colours the collar. On the fur it describes
  // a dark muzzle and mask, independent of the collar colour.
  const fibre = skin.w.mul(255).min(1);
  const leather = mask.w.mul(fibre.oneMinus());
  const pigmentation = pose.element(palette.add(2)).w.mul(mask.w).mul(fibre);
  const baseCoat = hue(0).mul(mask.x).add(hue(1).mul(mask.y)).add(hue(2).mul(mask.z));
  const marked = mix(baseCoat,vec3(.011,.0085,.0083),pigmentation);
  const white = cut.w.max(0).mul(pose.element(palette.add(3)).w);
  const coat = mix(marked,vec3(.893,.854,.798),white);
  const blaze = p.x.abs().mul(16).add(p.y.sub(.472).abs().mul(10)).oneMinus().smoothstep(.01,.65)
    .mul(p.z.smoothstep(.287, .33)).mul(fibre).mul(gloss).mul(style.z.oneMinus());
  // A fourth signed byte on the groom attribute selects the dye. On
  // dyed vertices finish.rgb stores the local folds and iris shading.
  const dye = attribute('groom','vec4').w.mul(127);
  const fabric = dye.greaterThan(.5).select(finish.rgb.mul(hue(int(dye.add(4.5)))),finish.rgb);
  let tone = mix(coat,vec3(.79,.768,.715),blaze).add(fabric).add(hue(3).mul(leather));
  if (curly) {
    // The half-negative cut mark tints only the nose leather warm brown.
    const nose = cut.w.lessThan(0).and(cut.w.greaterThan(-.7));
    tone = tone.add(vec3(.029,.009,.003).mul(nose.select(style.z,0)));
  }
  const rough = finish.a.sub(mask.xyz.dot(vec3(.197)).mul(gloss));
  // Water on the fibres catches a tighter highlight. Leave the eyes,
  // collar, nose and accessories alone.
  const damp = pose.element(palette.add(8)).w.mul(fibre);
  const fur = varying(vertexStage(vec4(tone.mul(damp.mul(-.43).add(1)), mix(rough,.32,damp))), 'vCoat');
  mat.roughnessNode = fur.w;
  // At a grazing angle guard hairs pick up some of the sky, especially
  // over the dog's shoulders. Lose the soft sheen underneath and let
  // water on the coat take a tighter highlight. Accessories have no nap.
  const soft = skin.w.mul(255/160);
  const edge = dot(normalViewGeometry, positionViewDirection).abs().oneMinus();
  const nap = normalWorldGeometry.y.mul(.4).add(.6).mul(soft).mul(fur.w.mul(.48).add(.67));
  const sheen = cityUniforms.uSkyHorizonColor.mul(edge.mul(edge).mul(.048).add(.008)).mul(nap);
  // Lamps in a room reach the coat as they do the player's clothes
  // (PersonCrowd). Zero on every dog outside.
  const lamps = varying(vertexStage(pose.element(palette.add(9)).x), 'vDogRoom');
  const room = vec3(1, .875, .738).mul(normalWorldGeometry.y.mul(.32).add(.76)).mul(lamps);
  if (hair) {
    const strand = attribute('flow', 'vec2').mul(65535/8192);
    const warp = curly ? sin(strand.yx.mul(25.13274)).mul(.037) : vec2(0);
    const grain = texture(hair, strand.add(warp));
    const value = grain.r.sub(.54).mul(.741).add(grain.b.sub(.47).mul(.192));
    mat.colorNode = fur.xyz.mul(float(1).add(value.mul(soft))).add(grain.g.mul(.021).mul(soft));
    mat.emissiveNode = sheen.mul(value.mul(.68).add(1)).add(mat.colorNode.mul(room));
    mat.normalNode = bumpNormal(grain.b.mul(soft).mul(curly ? .000763 : .000311));
  } else {
    mat.colorNode = fur.xyz;
    mat.emissiveNode = sheen.add(mat.colorNode.mul(room));
  }
  return mat;
}

function batch(family, near, hair, max, geometry = dogModel(family, near)) {
  // As for PersonCrowd, WebGL needs the texture-backed buffer even
  // with just one animal in the draw, for arbitrary bone indices.
  const pose = attributeArray(max * DOG_ROWS, 'vec4').setPBO(true).toReadOnly();
  const mesh = new THREE.Mesh(geometry, walkingCoat(pose, near && hair, family));
  mesh.name = 'Dogs-' + family + (near ? '' : '-distant');
  mesh.frustumCulled = mesh.matrixAutoUpdate = mesh.visible = false;
  mesh.castShadow = near;
  mesh.receiveShadow = true;
  mesh.count = 0;
  return { mesh, attr: pose.value };
}

// A narrow tube around a hanging curve. Make each cross-section
// perpendicular to the tangent, with a contrasting edge on the webbing.
export function makeLeads(max) {
  const count = 16, ring = 6, size = (count + 1) * ring;
  const geo = new THREE.BufferGeometry(), index = [];
  const field = name => {
    const a = new THREE.BufferAttribute(new Float32Array(max * size * 3), 3);
    a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(name, a);
    return a;
  };
  const p = field('position'), normal = field('normal'), rgb = field('color');
  const radial = Array.from({ length: ring }, (_, k) => [Math.cos(k * Math.PI / 3), Math.sin(k * Math.PI / 3)]);
  for (let j = 0; j < max; j++) for (let i = 0; i < count; i++) for (let k = 0; k < ring; k++) {
    const base = j * size + i * ring, a = base + k, b = base + (k + 1) % ring;
    index.push(a, b, a + ring, b, b + ring, a + ring);
  }
  geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: .62 }));
  mesh.name = 'DogLeashes';
  mesh.frustumCulled = mesh.visible = false;
  mesh.receiveShadow = true;
  const fields = [p, normal, rgb];
  let num = 0;
  // A dog sees from in front of the collar. Bring just the clipped end
  // into the lower periphery and arc the strap round the cheek when
  // looking away. Keep the other end in the actual moving hand.
  const chin = new THREE.Vector3(), bend = new THREE.Vector3(), dir = new THREE.Vector3();
  function add(d, hand, camera, side) {
    if (num >= max) return;
    const snap = d.play?.end || d.snap;
    const dx = snap.x - hand.x, dy = snap.y - hand.y, dz = snap.z - hand.z;
    const h = Math.max(.0001, Math.hypot(dx, dz));
    const slack = Math.max(0, 1.135 - Math.hypot(h, dy));
    const sag = Math.min(slack * .57, Math.max(.022, -dy * .25 + .039));
    // Take in spare line in the hand. A catenary runs between the
    // unequal heights and straightens under load. Keep loops above turf.
    const play = d.play, bow = play ? Math.min(.44, h*.29) * (1 - play.tension) : 0;
    const a = bow > .006 ? h*h / (8 * bow) : 0;
    const m = a ? h*.5 - a * Math.asinh(dy / (2*a*Math.sinh(h/(2*a)))) : 0;
    const offset = a ? Math.cosh(m/a) : 0;
    const pov = camera && !play.end;
    if (pov) {
      const eye = camera.position, q = camera.quaternion, proj = camera.projectionMatrix.elements;
      dir.subVectors(hand,eye).normalize();
      const forward = bend.set(0,0,-1).applyQuaternion(q).dot(dir);
      const face = THREE.MathUtils.smoothstep(forward,.02,.74);
      const across = bend.set(1,0,0).applyQuaternion(q).dot(dir);
      const edge = side*(1-face) + face*across;
      chin.set(.24*.44*edge/proj[0],-.24*1.1/proj[5],-.24).applyQuaternion(q).add(eye);
      bend.set(.62*1.24*side/proj[0],-.62*(.05+.14*(1-play.tension))/proj[5],-.62).applyQuaternion(q).add(eye);
      dir.lerpVectors(chin,hand,.5);
      dir.y -= 2*bow;
      bend.lerp(dir,face);
    }
    for (let i = 0; i <= count; i++) {
      const t = i / count, u = 1-t;
      let x, y, z, tx, tz, slope;
      if (pov) {
        x = u*u*hand.x + 2*u*t*bend.x + t*t*chin.x;
        y = u*u*hand.y + 2*u*t*bend.y + t*t*chin.y;
        z = u*u*hand.z + 2*u*t*bend.z + t*t*chin.z;
        tx = u*(bend.x-hand.x) + t*(chin.x-bend.x);
        slope = u*(bend.y-hand.y) + t*(chin.y-bend.y);
        tz = u*(bend.z-hand.z) + t*(chin.z-bend.z);
      } else {
        x = hand.x + t * dx; z = hand.z + t * dz;
        y = hand.y + (a ? a * (Math.cosh((h*t-m)/a) - offset) : t*dy - (play ? 0 : t*(1-t)*4*sag));
        slope = a ? h * Math.sinh((h*t-m)/a) : dy - (play ? 0 : 4*sag*(1-2*t));
        tx = dx; tz = dz;
      }
      const flat = pov ? Math.max(.0001,Math.hypot(tx,tz)) : h, c = tz/flat, s = tx/flat;
      const len = Math.hypot(flat, slope);
      const end = i === count, width = (i < 2 ? .013 : end ? .01 : .0076) * (play ? 1.33 : 1) * (pov ? 1-.62*t*t : 1);
      color.setHex(end ? 0xb4aa8a : i < 2 ? 0x312727 : d.lead);
      for (let k = 0; k < ring; k++) {
        const u = radial[k][0], v = radial[k][1], j = num * size + i * ring + k;
        const a = u * c - v * s * slope / len, b = v * flat / len, e = -u * s - v * c * slope / len;
        p.setXYZ(j, x + a * width, y + b * width, z + e * width);
        normal.setXYZ(j, a, b, e);
        const edge = (k + (play ? i : 0)) % 3 === 0 ? .53 : 1;
        const fleck = play && edge < 1 && !end ? .09 : 0;
        rgb.setXYZ(j, color.r * edge + fleck, color.g * edge + fleck, color.b * edge + fleck*.74);
      }
    }
    num++;
  }
  return { mesh, add, begin() { num = 0; }, end() {
    mesh.visible = num > 0;
    if (!num) return;
    geo.setDrawRange(0, num * count * ring * 6);
    for (let i = 0; i < fields.length; i++) upload(fields[i], num * size * 3);
  } };
}

// The renderer clears updateRanges after uploading. Reuse each small
// range record (also when the game makes a second draw for the mirror).
function upload(a, count) {
  const range = a.dogSpan ??= { start: 0, count: 0 };
  range.start = 0;
  range.count = count;
  a.updateRanges[0] = range;
  a.needsUpdate = true;
}

export function createDogs(walkers, lean = false, reserve = 0, visits = false) {
  // Ordinary walkers can fill the whole phone pool before the shop
  // opens. Keep one place for the tether and the walk home afterwards.
  const max = walkers + reserve + Number(visits);
  const visitor = visits ? dogRig(walkers) : null;
  let visiting = false;
  const free = [], drawn = [], lines = makeLeads(max);
  for (let i = walkers - 1; i >= 0; i--) free.push(dogRig(i));
  const hair = lean ? null : paintHair({ size: 256, strands: 4500, len: [11, 27], seed: 3911, tips: .183 }).color;
  const families = ['hound', 'pointed', 'curly'];
  const byShape = near => Object.fromEntries(families.map(f => [f, batch(f, near, hair, max)]));
  const low = byShape(false), high = lean ? {} : byShape(true);
  const batches = [...Object.values(low), ...Object.values(high)];
  // Skip the extra vertices on ordinary street dogs. A studio preview
  // shares these geometries while the city is paused.
  function drawRange(batch) {
    const g = batch.mesh.geometry;
    g.setDrawRange(0,batch.extras ? g.index.count : g.userData.plainCount);
  }
  function submit(d, hand, distance = 0) {
    const b = (!lean && distance < 19 ? high : low)[d.breed.family];
    if (b.mesh.count >= max) return;
    b.extras ||= d.breed.miniPoodle || d.breed.boots || d.breed.clips;
    b.attr.array.set(d.pose, b.mesh.count++ * DOG_ROWS * 4);
    // The binoculars can see exactly these rigs, including the fetch
    // group, park dogs and a pet travelling with the player.
    drawn.push(d);
    if (hand) lines.add(d, hand);
  }
  return {
    meshes: [...batches.map(b => b.mesh), lines.mesh],
    // The studio and reflections share vertex/index buffers with the street
    // dogs. Give each its own draw range (boots, clips), even in dog POV
    // when the main batch may not contain the player's dog.
    preview(family) {
      const source = (lean ? low : high)[family].mesh.geometry;
      const geo = new THREE.BufferGeometry().setIndex(source.index);
      for (const [name, attr] of Object.entries(source.attributes)) geo.setAttribute(name, attr);
      geo.userData.plainCount = source.userData.plainCount;
      const b = batch(family, !lean, hair, 2, geo);
      b.mesh.count = 1;
      b.mesh.castShadow = b.mesh.receiveShadow = false;
      return { mesh: b.mesh, pose(d) {
        b.extras = d.breed.miniPoodle || d.breed.boots || d.breed.clips;
        drawRange(b);
        b.attr.array.set(d.pose);
        upload(b.attr,d.pose.length);
        if (b.attr.pbo) b.attr.pbo.needsUpdate = true;
      } };
    },
    get available() { return free.length; },
    take(pick) { return free.length ? dress(free.pop(), pick) : null; },
    takeVisitor(pick) {
      if (!visitor || visiting) return null;
      visiting = true;
      return dress(visitor,pick);
    },
    release(d) {
      if (!d) return;
      d.active = false;
      goodbye(d);
      if (d === visitor) visiting = false;
      else free.push(d);
    },
    begin() {
      drawn.length = 0;
      lines.begin();
      for (let i = 0; i < batches.length; i++) {
        batches[i].mesh.count = 0;
        batches[i].extras = false;
      }
    },
    step(d, dt, ox, oz, fx, fz, ground, draw, hand, side = 1, distance = 0) {
      const close = !lean && distance < 19;
      if (d.answerIn > 0 && (d.answerIn -= dt) <= 0) {
        this.play?.sound('bark', d, d.breed.scale, d.breed.index);
        d.reply = 1;
      } else if (d.reply > 0) d.reply = Math.max(0,d.reply-4*dt);
      stepDog(d, dt, ox, oz, fx, fz, ground, draw, side, close, this.play?.contacts);
      if (draw) submit(d, hand, distance);
    },
    drawn, submit, submitLead: lines.add, play: null,
    end() {
      this.play?.drawDogs(this);
      for (let i = 0; i < batches.length; i++) {
        const { mesh, attr } = batches[i];
        mesh.visible = mesh.count > 0;
        if (!mesh.visible) continue;
        drawRange(batches[i]);
        upload(attr, mesh.count * DOG_ROWS * 4);
        if (attr.pbo) attr.pbo.needsUpdate = true;
      }
      lines.end();
    }
  };
}
