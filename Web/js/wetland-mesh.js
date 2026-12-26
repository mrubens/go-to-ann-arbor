import * as THREE from 'three/webgpu';

const tau = Math.PI * 2;
const radial = (a, r, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r];
const move = (p, q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2]];

// Folded leaves, stems and flower heads in one indexed mesh per plant.
// The bend values are distances up the stalk. The bottom stays rooted
// even on the bank of a fast bend.
function specimen(far = false) {
  const xyz = [],
    tones = [],
    bend = [],
    index = [],
    tone = new THREE.Color();
  const vertex = (p, hex, light = 1, bloom = 0) => {
    xyz.push(...p);
    tone.setHex(hex);
    tones.push(tone.r * light, tone.g * light, tone.b * light);
    bend.push(Math.max(0, p[1]), bloom);
    return xyz.length / 3 - 1;
  };
  const tri = (a, b, c) => index.push(a, b, c);
  const quad = (a, b, c, d) => {
    tri(a, b, c);
    tri(a, c, d);
  };
  function rod(a, b, r, hex, tip = r * 0.73) {
    let start;
    for (let i = 0; i < 3; i++) {
      const k = (i * tau) / 3;
      const root = vertex(move(a, radial(k, r)), hex, 0.64 + i * 0.09);
      vertex(move(b, radial(k, tip)), hex, 1 + i * 0.03);
      if (!i) start = root;
      else quad(root - 2, root, root + 1, root - 1);
    }
    quad(start + 4, start, start + 1, start + 5);
  }
  // A ridged leaf. Left half catches the light at a different angle.
  function leaf(root, a, reach, up, lift, width, hex, bloom = 0) {
    const v = (d, h, w, l) =>
      vertex(move(move(root, radial(a, d * reach, up * d + h)), radial(a + Math.PI / 2, width * w)), hex, l, bloom);
    const start = v(0, 0, 0, 0.59);
    if (far) {
      v(0.45, lift, -1.16, 0.92);
      v(0.45, lift, 1.16, 0.98);
      v(1, 0, 0, 1.12);
      tri(start, start + 1, start + 2);
      tri(start + 1, start + 3, start + 2);
      return;
    }
    v(0.4, lift, -1, 0.94);
    v(0.4, lift + width * 0.42, 0, 1.14);
    v(0.4, lift, 1, 0.77);
    v(0.76, lift * 0.68, -0.6, 1.05);
    v(0.76, lift * 0.68 + width * 0.21, 0, 1.18);
    v(0.76, lift * 0.68, 0.6, 0.95);
    v(1, 0, 0, 1.08);
    tri(start, start + 1, start + 2);
    tri(start, start + 2, start + 3);
    quad(start + 1, start + 4, start + 5, start + 2);
    quad(start + 2, start + 5, start + 6, start + 3);
    tri(start + 4, start + 7, start + 5);
    tri(start + 5, start + 7, start + 6);
  }
  function finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
    g.setAttribute('tone', new THREE.Float32BufferAttribute(tones, 3));
    g.setAttribute('blade', new THREE.Float32BufferAttribute(bend, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }
  return { vertex, tri, quad, leaf, rod, finish };
}

function sedge(far = false) {
  const { vertex, tri, quad, rod, finish } = specimen();
  for (let i = 0; i < 19; i++) {
    if (far && i % 3 === 2) continue;
    const a = i * 2.399,
      age = i / 18,
      lean = 0.11 + 0.36 * age;
    const h = (0.89 - 0.56 * age) * (0.88 + 0.15 * Math.sin(i * 19));
    const shade = [0x778638, 0x54662d, 0xa1a142, 0x788e43, 0x778c38, 0xb29552][i % 6];
    const base = 0.122 * age;
    const v = (dx, y, w, l) => vertex(move(radial(a, base + lean * dx, y), radial(a + Math.PI / 2, w)), shade, l);
    if (far) {
      // A little more width preserves the amount of green in a clump.
      const k = v(0, -0.09, -0.018, 0.3);
      v(0, -0.09, 0.018, 0.37);
      v(0.29, h * 0.67, -0.014, 0.93);
      v(0.29, h * 0.67, 0.014, 0.96);
      v(1, h * (1 - 0.4 * age * age), 0, 1.18);
      quad(k, k + 1, k + 3, k + 2);
      tri(k + 2, k + 3, k + 4);
      continue;
    }
    const k = v(0, -0.09, -0.013, 0.28);
    v(0, -0.09, 0.013, 0.38);
    v(0.13, h * 0.47, -0.012, 0.72);
    v(0.14, h * 0.47, 0.012, 0.81);
    v(0.51, h * (0.85 + 0.12 * age), -0.008, 1.06);
    v(0.5, h * (0.85 + 0.12 * age), 0.008, 1.11);
    v(1, h * (1 - 0.45 * age * age), 0, 1.21);
    quad(k, k + 1, k + 3, k + 2);
    quad(k + 2, k + 3, k + 5, k + 4);
    tri(k + 4, k + 5, k + 6);
  }
  // The broad lower skirt hides the clipped bank edge between stems.
  for (let i = 0; i < 11; i++) {
    const a = i * 2.399 + 0.7,
      r = 0.22 + 0.074 * Math.sin(i * 11);
    const base = radial(a, 0.058, -0.08);
    const hue = [0x5a721e, 0x758334, 0x455a22, 0x617733][i % 4];
    const k = vertex(base, hue, 0.29);
    for (const side of [-1, 1]) {
      vertex(
        move(radial(a, r, 0.28 + 0.052 * Math.cos(i)), radial(a + Math.PI / 2, side * 0.053)),
        hue,
        0.91 + side * 0.13
      );
    }
    vertex(radial(a, r * 1.85, 0.136 + 0.114 * Math.sin(i * 7)), hue, 1.13);
    tri(k, k + 1, k + 2);
    tri(k + 1, k + 3, k + 2);
  }
  if (far) return finish();
  for (let i = 0; i < 2; i++) {
    const a = 0.3 + 3.5 * i,
      top = radial(a, 0.092, 0.9 + i * 0.12);
    rod([0, 0, 0], top, 0.006, 0x99934a);
    for (let j = 0; j < 3; j++) {
      const p = top.map((v) => v * (0.926 + 0.035 * j));
      rod(p, move(p, radial(a + j * 2, 0.019, 0.051)), 0.011, 0x85642c, 0.004);
    }
  }
  return finish();
}

// Several small umbels on opposite pairs of tapering leaves. Joe Pye
// has taller stems, broad whorled leaves and a more open, flatter head.
function flowerAt(tall, k) {
  const t = 0.942 + k * 0.018;
  const stem = [t * 0.085, (tall ? 1.28 : 0.97) * t, t * 0.036];
  return move(stem, radial(k * 2.4, (k === 4 ? 0.012 : 0.116) * (tall ? 1.4 : 1)));
}
// The centre floret on the highest head, including its raised tip.
export function flowerTip(tall) {
  return move(flowerAt(tall, 4), [0, 0.06, 0]);
}
function meadow(tall, far) {
  const { vertex, tri, rod, leaf, finish } = specimen(far);
  const up = tall ? 1.28 : 0.97,
    green = tall ? 0x526728 : 0x557631;
  const at = (t) => [t * 0.085, up * t, t * 0.036];
  rod(at(-0.08), at(0.93), 0.008, tall ? 0x925747 : 0x647329);
  const n = tall ? 4 : 2;
  for (let i = 0; i < (tall ? 5 : 8); i++)
    for (let j = 0; j < n; j++) {
      const factor = 1 - i * (tall ? 0.094 : 0.056);
      leaf(
        at(0.23 + i * (tall ? 0.135 : 0.083)),
        i * 1.53 + (j * tau) / n,
        0.205 * factor,
        0.028 + Math.sin(i * 3.8) * 0.057,
        0.032,
        0.028 * factor,
        green
      );
    }
  for (let k = 0; k < 5; k++) {
    const a = k * 2.4,
      root = at(0.79 + 0.025 * k);
    const top = flowerAt(tall, k);
    rod(root, top, 0.004, green);
    const blush = tall ? [0xd991a7, 0xe6b7c0, 0xb7778b] : [0xd44376, 0xe277a2, 0xbb346d];
    // At a distance a whole head is only a couple of pixels across.
    if (far) {
      const crown = vertex(move(top, [0, 0.057, 0]), blush[1], 1.1, 1);
      const stem = vertex(top, 0x7d493c, 0.78, 1);
      for (let j = 0; j < 6; j++) {
        const v = vertex(
          move(top, radial(a + (j * tau) / 6, tall ? 0.093 : 0.068, tall ? 0.035 : 0.024)),
          blush[j % 3],
          0.96,
          1
        );
        const next = j === 5 ? stem + 1 : v + 1;
        tri(crown, v, next);
        tri(stem, next, v);
      }
      continue;
    }
    for (let i = 0; i < 12; i++) {
      const r = Math.sqrt(i / 11),
        b = i * 2.399 + k;
      const p = move(top, radial(b, r * (tall ? 0.074 : 0.051), 0.047 - r * r * (tall ? 0.015 : 0.031)));
      // Each milkweed flower has a pale crown and five pink petals
      // turning back below it. Joe Pye has a finer, upright tuft.
      // https://www.canr.msu.edu/nativeplants/uploads/files/Swamp_milkweed_PF.pdf
      const crown = vertex(move(p, [0, 0.013, 0]), tall ? 0xe5b5ba : 0xffe3cc, 0.95, 1);
      const stem = vertex(top, 0x7d493c, 0.78, 1);
      const span = 0.86 + 0.19 * Math.cos(13 * i + 2 * k);
      for (let j = 0; j < 5; j++) {
        const theta = b + (j * tau) / 5;
        const strand = vertex(
          move(p, radial(theta, 0.007 * span, 0.009 + 0.003 * Math.sin(3 * theta))),
          tall ? 0xd498a9 : 0xf79ec4,
          0.98,
          1
        );
        const side = vertex(move(p, radial(theta, 0.014 * span, 0.002)), blush[(j + i) % 3], 0.94, 1);
        const tip = vertex(
          move(p, radial(theta + tau / 10, span * (tall ? 0.021 : 0.018), tall ? 0.019 : -0.009)),
          tall ? 0xfacacc : blush[(i + 2 * j) % 3],
          tall ? 1.12 : 0.76,
          1
        );
        const next = j === 4 ? stem + 1 : strand + 3;
        tri(crown, strand, next);
        tri(strand, side, next);
        tri(next, side, next + 1);
        tri(side, tip, next + 1);
        tri(stem, next + 1, side);
      }
    }
  }
  return finish();
}

function lily(far = false) {
  const { vertex, tri, quad, leaf, finish } = specimen(far);
  const veins = [];
  // The V-shaped notch points to the leaf stalk, just off centre.
  // Lift the rim slightly so it glints in the light.
  function pad(x, y, z, r, angle, hex, id) {
    const n = far ? 10 : 26,
      p = [x, y, z];
    const start = vertex(p, hex, 0.39);
    veins.push(0, 0, id);
    for (let j = 0; j <= n; j++) {
      const a = angle + 0.16 + ((tau - 0.32) * j) / n;
      const curl = 0.006 + 0.004 * Math.sin(3 * a);
      const edge = r * (0.975 + 0.034 * Math.sin(5 * a) + 0.022 * Math.sin(9 * a));
      // Interpolating two alternating values from the centre produces
      // fine veins that fork partway out and stop short of the rim.
      const f = j % 2;
      veins.push(0.58, 0.58 * f, id, 1, f, id);
      const k = vertex(move(p, radial(a, edge * 0.63, curl * 0.25)), hex, j % 2 ? 0.9 : 1.08);
      vertex(move(p, radial(a, edge, curl)), hex, 1.16);
      if (j) {
        tri(start, k - 2, k);
        quad(k - 2, k - 1, k + 1, k);
      }
    }
  }
  pad(-0.122, 0, 0.04, 0.154, 1.7, 0x31582c, 1);
  pad(0.126, 0.012, -0.069, 0.128, -0.9, 0x466130, 2);
  pad(0.116, 0.003, 0.133, 0.091, 3.14, 0x535e27, 3);
  // Bloom on the water in two rings of pointed petals.
  const p = [0.007, 0.035, 0.066];
  for (let i = 0; i < (far ? 11 : 19); i++) {
    const inner = i > 10;
    leaf(
      p,
      i * 2.399,
      inner ? 0.046 : 0.079,
      inner ? 0.058 : 0.029,
      0.003,
      inner ? 0.013 : 0.016,
      i % 3 ? 0xfffcec : 0xf6e8dd,
      1
    );
  }
  const heart = vertex(move(p, [0, 0.04, 0]), 0xffe469, 1, 1);
  for (let i = 0; i <= 10; i++) {
    const k = vertex(move(p, radial((i * tau) / 10, 0.024, 0.025)), 0xe0a30f, 0.9, 1);
    if (i) tri(heart, k - 1, k);
  }
  if (!far)
    for (let i = 0; i < 13; i++) {
      const a = (tau * i) / 13;
      const t = vertex(move(p, radial(a, 0.021, 0.021)), 0xc28809, 0.98, 1);
      vertex(move(p, radial(a + 0.28, 0.021, 0.021)), 0xe19b15, 0.96, 1);
      vertex(move(p, radial(a + 0.12, 0.018, 0.049)), 0xffda54, 1, 1);
      tri(t, t + 1, t + 2);
    }
  const g = finish();
  const data = new Float32Array(g.attributes.position.count * 3);
  data.set(veins);
  g.setAttribute('veins', new THREE.BufferAttribute(data, 3));
  return g;
}

function cobble() {
  const { vertex, tri, quad, finish } = specimen();
  const n = 8;
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n + 0.09 * j;
      const r = [0.16, 0.24, 0.205, 0.12][j] * (0.91 + 0.14 * Math.sin(14 * a));
      const y = [-0.157, -0.014, 0.079, 0.127][j] + 0.021 * Math.cos(i * 1.76 + j * 0.45);
      const k = vertex([r * Math.sin(a), y, r * Math.cos(a) * 0.78], 0x907e6d, [0.34, 0.53, 0.91, 1.14][j]);
      if (j) {
        const next = i === n - 1 ? k - n + 1 : k + 1;
        quad(k - n, next - n, next, k);
      }
    }
  const top = vertex([0.035, 0.13, 0], 0x948a7d, 1.04);
  for (let i = 0; i < n; i++) tri(top, 3 * n + i, 3 * n + ((i + 1) % n));
  return finish();
}

export const wetlandMesh = {
  stone: cobble,
  sedge,
  lily,
  milkweed: (far) => meadow(false, far),
  joePye: (far) => meadow(true, far)
};
