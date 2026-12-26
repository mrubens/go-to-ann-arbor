import * as THREE from 'three/webgpu';
import { Fn, If, Loop, time, vec2, vec3, vec4, uniform, float, texture, texture3D, cameraPosition, normalize, smoothstep, max, exp, mix } from 'three/tsl';
import { hot } from '../lamp-game.js';
import { TIER } from './device-tier.js';

// Periodic cloud heights and fine erosion in RG, the slopes of the cloud
// tops in BA. Computed once so a changing sun can light the same banks of
// cumulus without tracing a volume for every pixel of a reflection.
function cloudField() {
  const n = 512, data = new Uint8Array(n * n * 4);
  let seed = 4171;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const values = Float32Array.from({ length: 256 * 256 }, () => rand() * 2 - 1);
  const noise = (u, v, size) => {
    const x = u * size, y = v * size, ix = Math.floor(x), iy = Math.floor(y);
    const a = ix & (size - 1), b = (ix + 1) & (size - 1);
    const p = (iy & (size - 1)) * 256, q = ((iy + 1) & (size - 1)) * 256;
    const dx = x - ix, dy = y - iy;
    const s = dx * dx * (3 - 2 * dx), t = dy * dy * (3 - 2 * dy);
    return (values[p + a] * (1 - s) + values[p + b] * s) * (1 - t)
      + (values[q + a] * (1 - s) + values[q + b] * s) * t;
  };
  const byte = (x) => Math.min(255, Math.max(0, Math.round(x * 255)));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = (j * n + i) * 4, u = i / n, v = j / n;
    const x = u + noise(u, v, 8) * 0.017, z = v + noise(v, u, 16) * 0.008;
    // Rounded billows with a scalloped outline, in clusters of different sizes.
    let d = 2;
    const cx = Math.floor(x * 24), cz = Math.floor(z * 24);
    for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) {
      const h = ((a + 24) % 24 + ((b + 24) % 24) * 24) * 2;
      const dx = x * 24 - a - 0.5 - 0.43 * values[h], dz = z * 24 - b - 0.5 - 0.43 * values[h + 1];
      d = Math.min(d, dx * dx + dz * dz);
    }
    const patch = noise(x, z, 4) * 0.21 + noise(x, z, 8) * 0.19 + noise(x, z, 16) * 0.12;
    const ripple = noise(x, z, 32) * 0.52 + noise(u, v, 64) * 0.3 + noise(u, v, 128) * 0.18;
    data[k] = byte(0.5 + patch + (0.21 - d) * 0.34 + ripple * 0.082);
    data[k + 1] = byte(0.5 + ripple * 0.58);
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = (j * n + i) * 4;
    const dx = data[(j * n + (i + 2) % n) * 4] - data[(j * n + (i + n - 2) % n) * 4];
    const dz = data[(((j + 2) % n) * n + i) * 4] - data[(((j + n - 2) % n) * n + i) * 4];
    data[k + 2] = byte(0.5 - dx / 110);
    data[k + 3] = byte(0.5 - dz / 110);
  }
  const map = new THREE.DataTexture(data, n, n);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// A tile of rounded, eroded lobes about 1.3 km across. Splat each seed only
// inside its radius of influence. This avoids searching 27 cells per voxel
// on startup. R is density, GBA its outward gradient for sunlight.
function cloudVolume(n) {
  let seed = 140533;
  const jitter = () => 0.05 + 0.9 * ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const count = n ** 3, mask = n - 1;
  const layer = new Float32Array(count), shape = new Float32Array(count);
  function billows(cells, gain) {
    const cell = n / cells, radius = cell * 0.92, scale = 1 / (radius * radius);
    layer.fill(0);
    for (let k = 0; k < cells; k++) for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
      const x = (i + jitter()) * cell, y = (j + jitter()) * cell, z = (k + jitter()) * cell;
      for (let c = Math.ceil(z - radius); c < z + radius; c++) {
        const slice = (c & mask) * n * n;
        const zz = 1 - (c - z) ** 2 * scale;
        for (let b = Math.ceil(y - radius); b < y + radius; b++) {
          const row = slice + (b & mask) * n;
          const circle = zz - (b - y) ** 2 * scale;
          if (circle <= 0) continue;
          for (let a = Math.ceil(x - radius); a < x + radius; a++) {
            const idx = row + (a & mask);
            layer[idx] = Math.max(layer[idx], circle - (a - x) ** 2 * scale);
          }
        }
      }
    }
    for (let i = 0; i < count; i++) shape[i] += layer[i] * gain;
  }
  billows(7, 0.56);
  billows(15, 0.29);
  billows(29, 0.15);
  const data = new Uint8Array(count * 4);
  const byte = v => Math.min(255, Math.max(0, Math.round(v * 255)));
  const strength = n / 58;
  for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const base = k * n * n, row = base + j * n, idx = row + i;
    const dx = shape[row + ((i - 1) & mask)] - shape[row + ((i + 1) & mask)];
    const dy = shape[base + ((j - 1) & mask) * n + i] - shape[base + ((j + 1) & mask) * n + i];
    const dz = shape[((k - 1) & mask) * n * n + j * n + i] - shape[((k + 1) & mask) * n * n + j * n + i];
    data[idx * 4] = byte(shape[idx] * 1.32 - 0.38);
    data[idx * 4 + 1] = byte(0.5 + dx * strength);
    data[idx * 4 + 2] = byte(0.5 + dy * strength);
    data[idx * 4 + 3] = byte(0.5 + dz * strength);
  }
  const map = new THREE.Data3DTexture(data, n, n, n);
  map.wrapS = map.wrapT = map.wrapR = THREE.RepeatWrapping;
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// The visible clouds and their shade share a deck 1 km above the city.
// Sample in world coordinates so a patch of sun travels across entire blocks
// and the clouds shift overhead on a long drive.
const CLOUD_SCALE = 0.115;
const cloudDrift = time.mul(vec2(0.00053, 0.00019));
const cloudUV = (xz, ray) => xz.mul(CLOUD_SCALE / 1000).add(ray).add(cloudDrift).add(vec2(0.147, 0.235));
// Sunlight, the sky mesh and glossy paint all see the same weather, even
// when Lamp keeps part of the city across an edit.
// Smaller devices use three slices of the same field, without the
// volume texture, cloud shadows on the streets or reflections.
const skyCloud = hot(import.meta).keep('skyCloud', () => ({ field: cloudField(), cover: uniform(0.36) }));
const cloudLayer = TIER.name === 'full' || TIER.name === 'light' ? skyCloud : null;

if (cloudLayer) cloudLayer.volume ??= cloudVolume(TIER.name === 'full' ? 64 : 32);

// Trace the same column for the sky, the small objects behind it and the
// binoculars. Only the sky needs the scattering and shadow calculations.
export function cloudLight(field, ray, sun, cover, density, sky, bright, eye = cameraPosition) {
  const steps = TIER.name === 'full' ? 14 : cloudLayer ? 8 : 3;
  // Slight curvature compresses the most distant sliver of the deck.
  // Keep the sun's exact projection in sync with cloudTransmission.
  const towards = max(ray.dot(sun), 0).toVar();
  const bend = smoothstep(0.06, 0.59, ray.y).oneMinus().mul(0.058).mul(towards.pow(5).oneMinus());
  const plane = ray.xz.mul(CLOUD_SCALE).div(ray.y.max(0.022).add(bend)).toVar();
  const u = cloudUV(eye.xz, plane.mul(eye.y.clamp(-100, 700).mul(-0.001).add(1))).toVar();
  const haze = smoothstep(0.02, 0.32, ray.y);
  const aerial = haze.mul(0.66).add(0.34).mul(smoothstep(0.026, 0.125, ray.y)).mul(smoothstep(0, 0.1, cover));
  const storm = smoothstep(0.58, 0.96, cover);
  const threshold = float(0.99).sub(cover.mul(0.94)).sub(storm.mul(0.09)).toVar();
  const noon = smoothstep(0.08, 0.77, sun.y);
  const sunlight = mix(vec3(2.83, 1.17, 0.46), vec3(1.95, 1.86, 1.76), noon)
    .mul(smoothstep(-0.07, 0.18, sun.y)).mul(storm.mul(-0.94).add(1)).toVar();
  const fill = mix(vec3(0.31, 0.25, 0.36), vec3(0.29, 0.42, 0.61), noon)
    .mul(smoothstep(-0.18, 0.2, sun.y).mul(0.97).add(0.03)).toVar();
  const silver = towards.pow(9).mul(0.62).add(towards.pow(95).mul(2.25)).toVar();
  const lightStep = sun.xz.mul(0.022).div(sun.y.max(0.26)).toVar();
  // The silhouette follows the field projected onto the city. Sample a
  // shallower, coarser slab at grazing angles to avoid separated slices
  // near the horizon. All texture LODs inside the march are explicit.
  const sweep = plane.mul(ray.y.mul(0.49).clamp(0.045, 0.26)).toVar();
  const roll = texture(field, u.mul(3.9).sub(cloudDrift.mul(0.62))).toVar();
  const grain = roll.g.sub(0.5).toVar();
  const lod = ray.y.max(0.04).log2().negate().sub(2.3).max(0).toVar();
  const attenuation = density.mul(-8.2 / steps).mul(ray.y.mul(-0.75).add(1.75)).toVar();
  const through = float(1).toVar(), scatter = vec3(0).toVar();
  If(aerial.greaterThan(0), () => {
    Loop(steps, ({ i }) => {
      const h = float(i).add(0.5).div(steps).toVar();
      const pos = u.add(sweep.mul(h.sub(0.5))).toVar();
      const shape = texture(field, pos).level(lod).toVar();
      const detail = pos.mul(5.7).add(vec2(grain.mul(0.071), roll.r.mul(0.075)));
      const puff = cloudLayer ? texture3D(cloudLayer.volume,
        vec3(detail.x, h.mul(0.242).add(cloudDrift.x.mul(0.92)), detail.y)).level(0).toVar()
        : texture(field, detail.add(h.mul(vec2(0.030, -0.022)))).level(lod.add(0.9)).toVar();
      // A low condensation level, a rounded top, and smaller lobes
      // breaking through the surface of the main body.
      const depth = shape.r.sub(threshold).add(puff.r.sub(0.48).mul(0.31)).add(grain.mul(0.118))
        .sub(h.sub(0.42).pow2().mul(0.83)).toVar();
      const amount = smoothstep(-0.075, 0.13, depth).mul(smoothstep(0, 0.18, h)).mul(smoothstep(0.82, 1, h).oneMinus());
      const optical = exp(amount.mul(attenuation)).oneMinus().toVar();
      if (sky) {
        const normal = cloudLayer ? puff.gba : vec3(puff.b, h.mul(0.7).add(0.28), puff.a);
        const litSide = normal.sub(0.5).dot(sun).mul(0.85).add(shape.ba.sub(0.5).dot(sun.xz).mul(1.25))
          .add(h.mul(1.13)).sub(0.07).clamp();
        const ahead = texture(field, pos.add(lightStep.mul(h.oneMinus()))).level(lod.add(0.9)).r.sub(threshold);
        const shadow = smoothstep(-0.05, 0.18, ahead.mul(0.74).add(depth.mul(0.55)).sub(h.mul(0.16)));
        const edge = exp(depth.max(0).mul(-6.8));
        const beam = litSide.mul(shadow.mul(-0.91).add(1)).add(silver.mul(edge));
        const light = fill.mul(depth.mul(-2.25).add(1).max(0.36)).add(sunlight.mul(beam));
        scatter.addAssign(light.mul(through.mul(optical)));
      }
      through.mulAssign(optical.oneMinus());
    });
  });
  if (!sky) return through;
  // Cirrus forms long, bent wisps in the high-altitude wind.
  const high = plane.mul(1.3).add(cloudDrift.mul(0.48)).add(eye.xz.mul(0.000012));
  const warp = texture(field, high.mul(0.8));
  const strand = vec2(high.x.add(high.y.mul(0.47)), high.y.sub(high.x.mul(0.47))).mul(vec2(0.69, 3.6))
    .add(warp.rg.sub(0.5).mul(vec2(0.012, 0.048)));
  const veil = texture(field, strand);
  const ice = smoothstep(0.43, 0.91, veil.r.add(veil.g.sub(0.5).mul(0.32)))
    .mul(warp.r).mul(aerial).mul(storm.oneMinus()).mul(0.22);
  const upper = mix(mix(sky, fill.mul(bright), storm.mul(0.81)), fill.add(sunlight.mul(0.54)).mul(bright), ice);
  const clarity = through.oneMinus().mul(aerial).oneMinus();
  return vec4(upper.mul(clarity).add(scatter.mul(aerial).mul(bright)), through.mul(ice.oneMinus()));
}

export function cloudOpening(ray, eye = cameraPosition) {
  return Fn(() => cloudLight(skyCloud.field, ray, normalize(skyCloud.sun), skyCloud.cover,
    skyCloud.density, null, null, eye))();
}

export { cloudLayer, skyCloud, cloudDrift, cloudUV, CLOUD_SCALE };
