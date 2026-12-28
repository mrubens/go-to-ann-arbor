import * as THREE from 'three/webgpu';
import {
  attribute,
  clamp,
  color,
  float,
  fract,
  fwidth,
  length,
  mix,
  normalViewGeometry,
  positionLocal,
  positionWorld,
  texture,
  smoothstep,
  time,
  uniform,
  varying,
  vec3
} from 'three/tsl';
import { cityUniforms, treeWind, waterDisturb } from './tsl-materials.js';
import { bumpNormal, gravel } from './surface-tile.js';
import { TIER } from './device-tier.js';
import { detailRange, fixedDetailRange } from './scene-culling.js';
import { onSeason } from './seasons.js';
import { wetlandSites } from './wetland-sites.js';
import { wetlandMesh, flowerTip } from './wetland-mesh.js';

const season = uniform(new THREE.Vector4());
const ramp = (t, l, h) => THREE.MathUtils.smoothstep(t, l, h);
export function wetlandSeason(day, out = new THREE.Vector4()) {
  // The leaves come first, and stay on the pond into early fall.
  return out.set(
    ramp(day, 117, 150) * (1 - ramp(day, 255, 293)),
    ramp(day, 146, 170) * (1 - ramp(day, 226, 252)),
    ramp(day, 157, 186) * (1 - ramp(day, 217, 243)),
    ramp(day, 187, 210) * (1 - ramp(day, 241, 271))
  );
}
onSeason((day) => wetlandSeason(day, season.value));

const names = {
  stone: 'Glacial cobbles',
  sedge: 'Huron sedges',
  milkweed: 'Swamp milkweed',
  joePye: 'Joe Pye weed',
  lily: 'Argo water lilies'
};

function material(kind) {
  const floating = kind === 'lily',
    stone = kind === 'stone';
  const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: floating ? 0.46 : 0.89 });
  const root = attribute('root', 'vec4'),
    blade = attribute('blade', 'vec2');
  const base = attribute('tone', 'vec3');
  const tone = base.mul(root.w.mul(0.5).add(0.72));
  const seed = root.w.mul(6.283);
  const offset = positionLocal.sub(root.xyz);
  const winter = cityUniforms.uLawnDormant;
  const snow = cityUniforms.uSnow;
  const wind = treeWind.dir;
  const gust = time.mul(1.74).sub(root.xz.dot(wind).mul(0.65)).add(seed.mul(0.41)).sin();
  if (floating) {
    const growth = smoothstep(0.04, 0.87, season.x.sub(root.w.mul(0.19))).mul(
      float(1).sub(smoothstep(0.03, 0.2, snow))
    );
    const light = smoothstep(0.045, 0.31, cityUniforms.uSkySunDir.y).mul(
      smoothstep(0.4, 1.1, cityUniforms.uInteriorGlow).oneMinus()
    );
    const bloom = smoothstep(root.w.mul(2.7), root.w.mul(2.7).add(0.31), season.y);
    // Petals fold in at dusk. Keep the leaves horizontal. A kayak's
    // bow and wake move all the leaves of a rosette as a unit.
    const wide = mix(float(1), bloom.mul(light.mul(0.72).add(0.28)), blade.y);
    const high = mix(float(1), bloom.mul(float(1.23).sub(light.mul(0.23))), blade.y);
    const bow = waterDisturb.bow;
    const delta = root.xz.sub(bow.xy);
    const back = clamp(delta.dot(bow.zw), -5, 0);
    const side = delta.sub(bow.zw.mul(back));
    const d = length(side);
    const wake = smoothstep(0.3, 1.9, d).oneMinus().mul(waterDisturb.wake.x).mul(back.mul(0.13).add(1));
    const drift = side.div(d.max(0.26)).mul(wake).mul(0.37);
    const wave = time.mul(2.9).add(seed).add(back.mul(4.5)).sin();
    const rise = wave.mul(wake.mul(0.031).add(0.004)).add(wake.mul(0.024));
    const vein = attribute('veins', 'vec3');
    const seedPad = fract(root.w.mul(67.3).add(vein.z.mul(0.341)));
    const scale = mix(float(1), smoothstep(0.06, 0.44, seedPad).mul(0.98).add(0.087), smoothstep(1, 2, vein.z));
    mat.positionNode = root.xyz
      .add(
        offset
          .mul(vec3(wide, high, wide))
          .mul(growth)
          .mul(scale)
      )
      .add(vec3(drift.x, rise, drift.y));
    // Filter the fine rays as the paddler pulls away.
    const ray = vein.y.sub(vein.x.mul(0.5)).abs();
    const fine = smoothstep(0.004, 0.016, ray)
      .oneMinus()
      .mul(smoothstep(0.009, 0.07, fwidth(ray)).oneMinus());
    const stripe = vein.x.sub(vein.y).negate().add(vein.y.mul(1.23)).abs();
    const veinLight = fine.mul(0.22).add(smoothstep(0, 0.033, stripe).oneMinus().mul(0.14));
    const shade = mix(tone.mul(seedPad.mul(0.34).add(0.73)), base.mul(0.64), blade.y);
    mat.colorNode = varying(shade).mul(
      veinLight
        .mul(smoothstep(0.44, 0.91, vein.x).oneMinus())
        .mul(blade.y.oneMinus())
        .add(1)
    );
  } else if (stone) {
    const grit = texture(gravel(), positionWorld.xz.add(positionWorld.y.mul(0.44)).mul(1.2));
    // Wet stone darkens towards the soil. Keep the sunlit crown
    // distinct without a white outline where it meets the water.
    const granite = mix(tone, color(0x5e6367).mul(base.g.mul(3.2)), root.w);
    const damp = smoothstep(0.48, 1.08, blade.x).mul(0.36).add(0.43);
    const flecks = grit.r.mul(0.55).add(grit.b.mul(0.74)).add(0.39);
    const cap = smoothstep(0.022, 0.139, blade.x).mul(smoothstep(0.3, 0.86, snow));
    mat.colorNode = mix(varying(granite.mul(damp)).mul(flecks), color(0xdfe7ee), cap);
    mat.normalNode = bumpNormal(grit.b.mul(0.002).add(grit.r.mul(0.001)));
    mat.roughnessNode = clamp(blade.x.mul(4).add(0.32).add(grit.b.mul(0.14)), 0.29, 0.89);
  } else {
    const flower = kind === 'joePye' ? season.w : season.z;
    const summer = smoothstep(0.05, 0.69, flower.sub(root.w.mul(0.36)));
    const stalk = blade.x;
    const sway = gust.mul(0.8).add(0.52).mul(stalk).mul(stalk).mul(treeWind.strength).mul(0.056);
    const bend = wind.mul(sway);
    // Summer flowers become dry seed heads. The basal leaves stay
    // green longer than the flowers, then turn to straw with the lawns.
    const seedHead = color(0x836537).mul(0.9).add(base.mul(0.085));
    const tint = mix(tone, seedHead, blade.y.mul(summer.oneMinus()));
    const straw = color(0xbfa061).mul(stalk.mul(0.52).add(0.26)).mul(root.w.mul(0.48).add(0.72));
    const dry = mix(tint, straw, winter);
    const frost = smoothstep(0.14, 0.71, snow)
      .mul(smoothstep(0.55, 0.94, stalk))
      .mul(0.73);
    const height = float(1).sub(winter.mul(0.29)).sub(snow.mul(0.14));
    mat.positionNode = root.xyz.add(offset.mul(vec3(1, height, 1))).add(vec3(bend.x, 0, bend.y));
    mat.colorNode = varying(mix(dry, color(0xd6d7cf), frost));
  }
  if (!stone) mat.normalNode = normalViewGeometry;
  return mat;
}

export function plantWetlands(group, data) {
  const sparse = TIER.name === 'phone' || TIER.name === 'slow';
  const sites = wetlandSites(data, sparse);
  const plant = new THREE.Object3D();
  for (const [kind, spots] of Object.entries(sites)) {
    if (!spots.length) continue;
    const geometry = wetlandMesh[kind](),
      roots = new Float32Array(spots.length * 4);
    const mesh = new THREE.InstancedMesh(geometry, material(kind), spots.length);
    mesh.name = names[kind];
    mesh.userData.terrain = 'set';
    mesh.userData.cullDistance = kind === 'stone' ? 68 : kind === 'lily' ? 95 : 118;
    mesh.castShadow = !sparse && kind !== 'lily';
    mesh.receiveShadow = true;
    for (const [i, p] of spots.entries()) {
      const { x, y, z, r, yaw, phase } = p;
      roots[i * 4] = x;
      roots[i * 4 + 1] = y;
      roots[i * 4 + 2] = z;
      roots[i * 4 + 3] = phase;
      plant.position.set(x, y, z);
      plant.rotation.y = yaw;
      const span = kind === 'sedge' ? 1.21 : 1;
      const height = kind === 'stone' ? 0.65 + 0.59 * phase : kind === 'sedge' ? 0.62 + 0.73 * phase : 1;
      plant.scale.set(r * span, r * height, r * span);
      plant.updateMatrix();
      mesh.setMatrixAt(i, plant.matrix);
    }
    geometry.setAttribute('root', new THREE.InstancedBufferAttribute(roots, 4));
    const flower = kind === 'joePye' || kind === 'milkweed';
    detailRange(
      mesh,
      kind === 'stone' ? null : wetlandMesh[kind](true),
      flower ? (sparse ? 14 : 22) : sparse ? 25 : 38
    );
    fixedDetailRange(mesh);
    group.add(mesh);
  }
  return blossoms(sites);
}

// Keep only the flowers after uploading all the plant instances. Their
// transforms and wind phase let a visiting insect ride a moving stalk.
function blossoms(sites) {
  const tips = [];
  for (const key of ['milkweed', 'joePye']) {
    const tall = key === 'joePye',
      [x, y, z] = flowerTip(tall);
    for (const p of sites[key]) {
      const c = Math.cos(p.yaw),
        s = Math.sin(p.yaw);
      tips.push({
        x: p.x + (x * c + z * s) * p.r,
        y: p.y + y * p.r,
        z: p.z + (z * c - x * s) * p.r,
        stalk: y,
        plant: p,
        tall
      });
    }
  }
  return tips;
}

export function flowerOpen(bud) {
  return (bud.tall ? season.value.w : season.value.z) - bud.plant.phase * 0.36 > 0.43;
}

export function flowerPosition(bud, out, seconds = time.value) {
  const wind = treeWind.dir.value;
  const { x, z, phase } = bud.plant;
  const gust = Math.sin(seconds * 1.74 - (x * wind.x + z * wind.y) * 0.65 + phase * 6.283 * 0.41);
  const shift = (gust * 0.8 + 0.52) * bud.stalk ** 2 * treeWind.strength.value * 0.056;
  return out.set(bud.x + wind.x * shift, bud.y, bud.z + wind.y * shift);
}
