// Soft contact under the tables and chairs, pools under the pendant
// lights, and indirect light on the plaster. The two floor plans fit
// side by side on one small map. No real-time lights or shadow passes.
import * as THREE from 'three/webgpu';
import { attribute, mix, smoothstep, texture, vec3, vertexColor } from 'three/tsl';
import { cityUniforms } from './tsl-materials.js';
import { MOBILE } from './device-tier.js';
import {
  LEVEL,
  CEIL,
  HIGH,
  BALL,
  BACK,
  WAY,
  EAST_END,
  STAIR,
  MID,
  SIDE,
  partitions,
  fixtures,
  tables,
  chairs
} from './league-site.js';

const size = 88,
  neutral = 85;
const base = (y) => (y >= LEVEL - 0.04 ? [36, 1] : [1, 47]);

export function* leagueLight() {
  const page = document.createElement('canvas');
  page.width = page.height = MOBILE ? 512 : 1024;
  const c = page.getContext('2d'),
    scale = page.width / size;
  c.scale(scale, scale);
  c.fillStyle = '#fff';
  c.fillRect(0, 0, size, size);
  // Fade the grain, following the same coordinates as the tilted
  // building. The map is sampled in linear space.
  function pool(x, z, w, h, ink, opacity, hard = 0.08) {
    c.save();
    c.translate(x, z);
    c.scale(w, h);
    const g = c.createRadialGradient(0, 0, hard, 0, 0, 1);
    g.addColorStop(0, ink);
    g.addColorStop(1, ink + '00');
    c.fillStyle = g;
    c.globalAlpha = opacity;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  function shade(x, z, w, d, depth = 0.8) {
    pool(x + 0.089, z + 0.086, w + 0.72, d + 0.72, '#211510', depth * 0.61, 0.18);
    pool(x, z, w + 0.194, d + 0.194, '#110e0d', depth, 0.52);
  }
  for (const y of [0, LEVEL]) {
    const [a, b] = base(y);
    c.save();
    c.translate(a, b);
    c.beginPath();
    if (y) c.rect(11, 1, 33, 39);
    else c.rect(-1, -46.8, 45, 86.8);
    c.clip();
    c.fillStyle = '#aba495';
    c.fillRect(-1, -47, 46, 88);
    const lamp = (x, z, w, d) => pool(x, z, w, d, '#ffecb8', 0.88);
    if (y) {
      for (const z of [7.075, 14.619, 22.167, 29.725, 35.416]) lamp(16.862, z, 4.58, 4.93);
      for (const x of [27.3, 35.79]) for (const z of [19.44, 25.647, 31.953]) lamp(x, z, 5.9, 5.67);
      for (const z of [15.91, 20.82, 25.66, 30.48, 35.31]) pool(39.22, z, 4, 1.91, '#fffde7', 0.8);
    } else {
      for (const z of [-42.4, -36.437, -30.1, -24.18, -18, -12, -6, 0, 6, 12, 18, 24, 30, 36]) lamp(18.358, z, 3.943, 4.276);
      for (const x of [4.293, 11.86]) lamp(x, 0, 5.84, 6.619);
      for (const z of [-21.84, -15.6, -9.84]) lamp(10.253, z, 6.329, 4.598);
      for (const [x, z] of tables) lamp(x, z, 3.6, 3.5);
      for (const x of [25.43, 29.62, 33.52, 37.32]) lamp(x, 33, 2.935, 3.394);
      for (let i = 0; i < 5; i++) pool(23.21, -18.063 + i * 3.124, 4.54, 1.942, '#f2fdff', 0.965);
      pool(6.28, -14.85, 3.84, 3.458, '#ffa351', 0.98);
      pool(1.19, 0, 3.912, 2.036, '#e5edfc', 0.85);
    }
    // Gradient strips along wall edges. Avoid a shadow across a lintel.
    partitions((x, z, u, v, h, H) => {
      if (y < h || y >= H) return;
      const vertical = v - z > u - x;
      const i = (x + u) / 2,
        j = (z + v) / 2;
      const band = vertical ? c.createLinearGradient(i - 0.836, 0, i + 0.836, 0) : c.createLinearGradient(0, j - 0.836, 0, j + 0.836);
      band.addColorStop(0, '#180b0800');
      band.addColorStop(0.5, '#180b08bc');
      band.addColorStop(1, '#180b0800');
      c.fillStyle = band;
      if (vertical) c.fillRect(i - 0.836, z, 1.672, v - z);
      else c.fillRect(x, j - 0.836, u - x, 1.672);
    });
    for (const [x, z, u, v, h] of fixtures) if (h === y) shade((x + u) / 2, (z + v) / 2, (u - x) * 0.57, (v - z) * 0.57);
    for (const s of chairs)
      if (s.y === y) {
        const w = s.style === 'club' ? 0.424 : 0.304;
        shade(s.x, s.z, w, s.style === 'window' ? 0.716 : w);
      }
    if (!y)
      for (const [x, z] of tables) {
        shade(x, z, 0.797, 0.52, 0.69);
        for (const i of [-0.464, 0.464]) shade(x + i, z, 0.043, 0.37);
      }
    c.restore();
    yield;
  }
  const wash = c.createLinearGradient(0, 50, 0, 75);
  for (const [t, k] of [
    [0, '#534839'],
    [0.262, '#776250'],
    [0.435, '#cdb997'],
    [0.614, '#ffedd6'],
    [0.811, '#eddbc5'],
    [1, '#664429']
  ])
    wash.addColorStop(t, k);
  c.fillStyle = wash;
  c.fillRect(48, 50, 31, 25);
  const map = new THREE.CanvasTexture(page);
  map.name = 'Michigan League · light';
  map.flipY = false;
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  return map;
}
export function finish(g) {
  const { position: p, normal: n, color: c, finish: f } = g.attributes;
  const layer = new Uint16Array(p.count * 4);
  const lower = base(0),
    upper = base(LEVEL);
  for (let i = 0; i < p.count; i++) {
    const kind = f.array[4 * i + 2],
      x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    let u = neutral,
      v = neutral,
      mult = 1;
    if (kind === 4) {
      const [a, b] = y >= LEVEL - 0.04 ? upper : lower;
      u = x + a;
      v = z + b;
      mult = 1.041;
    } else if (kind === 5 || kind === 6) {
      const stair = x >= STAIR - 0.12 && Math.abs(z - MID) < SIDE + 0.14 && z < BALL;
      const ballroom = x >= WAY - 0.11 && x <= EAST_END + 0.11 && z >= BALL - 0.11 && z <= BACK + 0.11;
      const base = kind === 6 ? LEVEL : 0,
        top = stair ? 11.48 : base ? (ballroom ? HIGH : 11.48) : CEIL;
      u = 56;
      v = 50.25 + 24.5 * Math.min(1, Math.max(0, (y - base) / (top - base)));
    } else if (kind === 0) {
      const foot = 0.676 + 0.324 * Math.min(1, Math.max(0, y >= LEVEL ? y - LEVEL : y));
      mult = (0.826 + 0.258 * n.getY(i) + 0.144 * n.getX(i) + 0.091 * n.getZ(i)) * foot;
    } else if (kind === 2 || kind === 7) mult = 1.62;
    else if (kind === 3) mult = 3.28;
    else mult = 0.96;
    c.setXYZ(i, c.getX(i) * mult, c.getY(i) * mult * 0.978, c.getZ(i) * mult * 0.947);
    layer[i * 4] = Math.round((u / size) * 65535);
    layer[i * 4 + 1] = Math.round((v / size) * 65535);
    layer[i * 4 + 2] = kind === 7 ? 65535 : 0;
    layer[i * 4 + 3] = kind === 3 || kind === 2 ? 65535 : 0;
  }
  g.setAttribute('bounce', new THREE.BufferAttribute(layer, 4, true));
  g.deleteAttribute('normal');
  g.deleteAttribute('finish');
  g.computeBoundingSphere();
}

export function leagueMaterial(map, bounce) {
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  const a = attribute('bounce', 'vec4');
  const dusk = smoothstep(0.49, 1.42, cityUniforms.uInteriorGlow);
  const night = mix(mix(vec3(0.627, 0.504, 0.442), vec3(0.053, 0.106, 0.226), a.z), vec3(1.09, 1, 0.949), a.w);
  mat.colorNode = vertexColor()
    .rgb.mul(texture(map).rgb)
    .mul(texture(bounce, a.xy).rgb)
    .mul(mix(vec3(1), night, dusk));
  return mat;
}
