// Small flowering patches in the same survey polygons as the grass.
// Michigan State Extension, Smart lawn care to protect pollinators
// https://www.canr.msu.edu/resources/smart_lawn_care_to_protect_pollinators
import * as THREE from 'three/webgpu';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { onSeason } from './seasons.js';

let day;
onSeason((d) => {
  day = d;
});
const noise = new ImprovedNoise(),
  tau = Math.PI * 2;
const { smoothstep: ease } = THREE.MathUtils;

// Approximate flowering windows. Each plant has a fixed threshold so
// changing the date thins a patch without moving a single stem.
export function bloomAmount(day) {
  const window = (a, b, c, d) => ease(day, a, b) * (1 - ease(day, c, d));
  const spring = window(95, 119, 137, 165);
  const repeat = 0.18 * window(121, 160, 232, 296);
  return [window(127, 157, 219, 290), Math.max(spring, repeat, 0.32 * window(239, 254, 269, 297))];
}

export function lawnSprigs(roots, n, rows) {
  const out = [[], []];
  // Use the same mean density on both detail settings. Clusters span
  // mesh boundaries. Their centres are in world space, independent of view.
  const thin = (28 / rows) ** 2;
  for (let i = 0; i < 4 * n; i += 4) {
    const x = roots[i],
      z = roots[i + 2];
    const k = x * 43.162 + z * 5.5137;
    const seed = k - Math.floor(k);
    if (seed > 0.47 * thin) continue;
    const patch = noise.noise(x * 0.42, z * 0.42, 0.27);
    const type = patch < 0 ? 0 : 1;
    const threshold = seed / (thin * (type ? 0.29 : 0.47));
    if (threshold >= ease(Math.abs(patch), 0.16, 0.42)) continue;
    const h = Math.min(1.23, 0.58 + roots[i + 3] * 0.44);
    out[type].push(x, roots[i + 1], z, h, threshold);
  }
  return out;
}

// Both rosettes are solid two-sided geometry. The same shader bends the
// thin stalk, leaves and head as the lawn moves underfoot.
function sprig(gold) {
  const vertices = [],
    colors = [],
    faces = [],
    normals = [];
  const tint = new THREE.Color();
  const vertex = (x, y, z, code, light = 1) => {
    vertices.push(x, y, z);
    const d = Math.hypot(x, 0.12, z);
    normals.push(x / d, 0.12 / d, z / d);
    tint.setHex(code).multiplyScalar(light);
    colors.push(tint.r, tint.g, tint.b);
    return vertices.length / 3 - 1;
  };
  const stalk = (x, y, z, r) => {
    const k = vertices.length / 3;
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3;
      const u = r * Math.cos(a),
        v = r * Math.sin(a);
      vertex(u, 0, v, 0x465f25, 0.51);
      vertex(u + x, y, v + z, 0x77974b);
      const s = k + i * 2,
        t = k + ((i + 1) % 3) * 2;
      faces.push(s, s + 1, t, t, s + 1, t + 1);
    }
  };
  const leaf = (x, y, z, a, h, l, w) => {
    const c = Math.cos(a),
      s = Math.sin(a);
    const point = (u, v, b, green, light = 1) =>
      vertex(x + c * u - s * v, y + (h * u) / l + b, z + s * u + c * v, green, light);
    const root = point(0, 0, 0, 0x405221);
    const rib = point(l * 0.6, 0, -0.001, 0x8aa651);
    const tip = point(l, 0, 0, 0x546f2f);
    for (const side of [-1, 1]) {
      const edge = point(l * 0.5, w * side, 0.003, 0x506c2c);
      const end = point(l * 0.86, w * 0.77 * side, 0.003, 0x63813b);
      faces.push(root, edge, rib, rib, edge, end, rib, end, tip);
    }
  };
  const h = gold ? 0.152 : 0.122;
  stalk(0.015, h, 0, gold ? 0.0023 : 0.0016);
  if (gold) {
    for (let i = 0; i < 7; i++) leaf(0, 0.007, 0, i * 2.4, 0.046 + 0.023 * Math.cos(i * 4), 0.087, 0.014);
    const mid = vertex(0.015, h + 0.006, 0, 0xffbf11);
    const crown = vertex(0.015, h - 0.01, 0, 0x89a237);
    for (let i = 0; i < 20; i++) {
      const a = (i * tau) / 20,
        r = 0.021 + 0.005 * Math.cos(i * 7);
      const k = vertex(0.015 + 0.016 * Math.cos(a), h + 0.002, 0.016 * Math.sin(a), 0xff9612);
      const p = vertex(
        0.015 + r * Math.cos(a + 0.11),
        h + 0.013 + 0.003 * Math.sin(i * 4),
        r * Math.sin(a + 0.11),
        0xffe321
      );
      const next = i === 19 ? crown + 1 : k + 2;
      faces.push(mid, k, next, k, p, next, crown, next, k);
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const x = 0.043 * Math.cos(i * 2.3),
        z = 0.043 * Math.sin(i * 2.3),
        y = 0.067 + i * 0.007;
      stalk(x, y, z, 0.0011);
      for (let j = -1; j <= 1; j++) leaf(x, y, z, i * 2.3 + j * 1.85, 0.009, 0.024, 0.011);
    }
    const top = vertex(0.015, h + 0.017, 0, 0xfff8e9);
    const base = vertex(0.015, h - 0.013, 0, 0x8d8c65);
    for (let i = 0; i < 9; i++) {
      const a = (i * tau) / 9,
        x = Math.cos(a),
        z = Math.sin(a);
      const b = vertex(0.015 + x * 0.014, h - 0.004, z * 0.014, 0xe5cfbf, 0.93);
      const p = vertex(
        0.015 + x * 0.015,
        h + 0.008 + 0.002 * Math.sin(i * 5),
        z * 0.015,
        0xfff4e3,
        1 + 0.12 * Math.cos(i * 4)
      );
      const next = i === 8 ? base + 1 : b + 2;
      faces.push(base, b, next, b, p, next, next, p, next + 1, p, top, next + 1);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('petalTone', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(faces);
  return g;
}

export function lawnFlowers(group, material) {
  const meshes = ['White clover', 'Dandelions'].map((name, kind) => {
    const g = sprig(kind);
    g.setAttribute(
      'grassRoot',
      new THREE.InstancedBufferAttribute(new Float32Array(4 * 2048), 4).setUsage(THREE.DynamicDrawUsage)
    );
    const mesh = new THREE.Mesh(g, material);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  });
  let last;
  return {
    update(tiles, changed) {
      if (!changed && last === day) return;
      last = day;
      const amount = bloomAmount(day);
      meshes.forEach(({ geometry: g }, kind) => {
        const attr = g.attributes.grassRoot;
        let n = 0;
        if (amount[kind])
          for (const tile of tiles.values()) {
            if (!tile.mesh) continue;
            const list = tile.sprigs[kind];
            for (let i = 0; i < list.length && n < attr.count; i += 5) {
              if (list[i + 4] < amount[kind]) attr.setXYZW(n++, list[i], list[i + 1], list[i + 2], list[i + 3]);
            }
          }
        meshes[kind].visible = n > 0;
        g.instanceCount = n;
        if (!n) return;
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, n * 4);
        attr.needsUpdate = true;
      });
    }
  };
}
