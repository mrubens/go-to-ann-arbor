// Original brick and cut stone surfaces for the hand-built campus walls.
// Colour selection is explicit, so a door or a painted sign never gets
// mortar joints just because it happens to be the same shade of red.
import * as THREE from 'three/webgpu';
import {
  attribute,
  cameraPosition,
  float,
  floor,
  fract,
  fwidth,
  mix,
  positionWorld,
  smoothstep,
  step,
  texture,
  vec2,
  vec3
} from 'three/tsl';
import { TIER, XBOX } from './device-tier.js';
import { surfaceGrain, surfaceTile, bumpNormal } from './surface-tile.js';
import { groundHeight } from './terrain.js';
import { cityUniforms, filteredPulse } from './tsl-materials.js';

export function masonryPalette(brick, stone) {
  const palette = new Map();
  for (const c of brick) palette.set(c, 1);
  for (const c of stone) palette.set(c, 2);
  return palette;
}

// Replace three float channels with four normalized shorts. The fourth
// carries the type of finish and the level of the ground at its foot.
// The stock fits higher and lower courses on the same sloping block.
export function masonryColors(geo, data) {
  const { pos, finish } = data,
    out = new Uint16Array((pos.length / 3) * 4);
  const ground = new Map();
  const encode = (c) => Math.round(Math.min(1, Math.max(0, c)) * 65535);
  for (let i = 0, j = 0; i < pos.length; i += 9) {
    const tint = finish[i / 9];
    const red = encode(tint.r), green = encode(tint.g), blue = encode(tint.b);
    let kind = tint.kind;
    if (kind === 2) {
      // Small carved pieces, sills and caps are each one piece of stone.
      const height = Math.max(pos[i + 1], pos[i + 4], pos[i + 7]) - Math.min(pos[i + 1], pos[i + 4], pos[i + 7]);
      const dx = Math.max(pos[i], pos[i + 3], pos[i + 6]) - Math.min(pos[i], pos[i + 3], pos[i + 6]);
      const dz = Math.max(pos[i + 2], pos[i + 5], pos[i + 8]) - Math.min(pos[i + 2], pos[i + 5], pos[i + 8]);
      if (height < 0.56 || dx * dx + dz * dz < 0.46) kind = 3;
    }
    for (let k = i; k < i + 9; k += 3) {
      let extra = 0;
      if (kind) {
        const x = Math.round(pos[k]),
          z = Math.round(pos[k + 2]),
          key = x * 32768 + z;
        let g = ground.get(key);
        if (g === undefined) {
          g = groundHeight(x, z);
          ground.set(key, g);
        }
        extra = kind * 0.25 + THREE.MathUtils.clamp(g + 64, 1, 249) * 0.001;
      }
      out[j++] = red;
      out[j++] = green;
      out[j++] = blue;
      out[j++] = encode(extra);
    }
  }
  data.finish = null;
  geo.setAttribute('masonry', new THREE.BufferAttribute(out, 4, true));
}

let tile;
function firing() {
  if (tile) return tile;
  // Six brick lengths by eighteen courses, 203 x 68 mm. The mortar,
  // rounded arris, clay grain, firing and relief share one set of mipmaps.
  const size = 512,
    pixels = new Uint8Array(size * size * 4);
  const { rand, noise } = surfaceGrain(1919);
  const stock = Float32Array.from({ length: 6 * 18 }, () => rand() - 0.5);
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  const ramp = THREE.MathUtils.smoothstep;
  for (let y = 0, i = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size,
        v = (y + 0.5) / size;
      const speck = rand() - 0.5,
        grit = noise(u, v, 128) - 0.5,
        streak = noise(u, v, 8, 32) - 0.5;
      const row = v * 18,
        r = Math.floor(row),
        sx = u * 6 + (r % 2) * 0.5,
        col = Math.floor(sx);
      const clay = stock[r * 6 + (col % 6)];
      const edge = Math.min((0.5 - Math.abs(sx - col - 0.5)) * 203, (0.5 - Math.abs(row - r - 0.5)) * 68);
      const d = edge + grit * 2.4 + speck * 1.2 + streak * 1.7;
      const joint = 1 - ramp(d, 3.1, 5.9),
        bevel = ramp(d, 3.6, 9.4);
      const pores = rand() < 0.027 ? rand() : 0;
      pixels[i++] = byte(0.5 + clay * 0.46 + grit * 0.31 + speck * 0.12 + streak * 0.16 - pores * 0.19);
      pixels[i++] = byte(joint);
      pixels[i++] = byte(0.16 + bevel * 0.63 + clay * 0.07 + grit * 0.16 + speck * 0.08 - pores * 0.26);
      pixels[i++] = byte(
        0.5 + noise(u, v, 4, 8) * 0.24 - 0.12 + streak * 0.33 + grit * 0.26 + speck * 0.18 - pores * 0.39
      );
    }
  return (tile = surfaceTile('Campus clay and stone', pixels, size, 4));
}

export function masonryMaterial(side = THREE.DoubleSide) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, side, flatShading: true });
  const c = attribute('masonry', 'vec4'),
    type = floor(c.a.mul(4));
  const brick = step(0.5, type).mul(step(type, 1.5)),
    stone = step(1.5, type);
  // Static, non-indexed surfaces. Use the unperturbed face direction,
  // so an oblique wall still has true metre spacing as the camera turns.
  const n = attribute('normal', 'vec3'),
    p = positionWorld;
  const along = p.x.mul(n.z).sub(p.z.mul(n.x));
  const face = vec2(along, p.y);
  const upright = step(n.y.abs(), 0.65);
  const point = mix(p.xz, face, upright);
  const near = float(1).sub(smoothstep(23, 68, p.distance(cameraPosition)));
  const sample = texture(firing(), point.div(1.22));
  const stain = texture(firing(), point.mul(vec2(0.41, 0.24)).add(0.217)).a.sub(0.5);
  const g = fract(c.a.mul(4)).mul(250).sub(64);
  const base = float(1).sub(smoothstep(0.13, 1.41, p.y.sub(g).add(stain.mul(0.64))));
  const joint = sample.g.mul(near).mul(upright);
  const clay = sample.r.sub(0.5).mul(0.92).add(0.89).add(stain.mul(0.29));
  const lime = sample.a.sub(0.5).mul(0.49).add(0.935).add(stain.mul(0.33));
  // Align the long beds across neighbouring blocks, including returns.
  const y = p.y.div(0.405),
    x = along.div(0.846).add(floor(y).mul(0.5));
  const seam = filteredPulse(fract(y), 0, 0.021, fwidth(y)).max(
    filteredPulse(fract(x), 0, 0.01, fwidth(along).div(0.846))
  );
  const cut = seam.mul(upright).mul(step(type, 2.5)).mul(near);
  const mortar = vec3(0.188, 0.157, 0.116).add(stain.mul(0.14));
  const clayColor = mix(c.rgb.mul(clay), mortar, joint.mul(0.69));
  const stoneColor = c.rgb.mul(lime).mul(float(1).sub(cut.mul(0.42)));
  const color = mix(clayColor, stoneColor, stone);
  const wet = cityUniforms.uRoadWetness;
  const feet = base.mul(0.18).add(wet.mul(base.mul(0.22).add(0.075)));
  const work = brick.add(stone);
  m.colorNode = mix(c.rgb, color.mul(float(1).sub(feet)), work);
  m.roughnessNode = float(0.85).sub(work.mul(wet).mul(base.mul(0.14).add(0.08)));
  if (TIER.name !== 'phone' && !XBOX) {
    const relief = sample.b
      .mul(0.0055)
      .mul(brick)
      .mul(upright)
      .add(sample.a.mul(0.0018).sub(cut.mul(0.0028)).mul(stone));
    m.normalNode = bumpNormal(relief.mul(near));
  }
  return m;
}
