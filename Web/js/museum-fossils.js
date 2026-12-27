// The mounts are drawn in metres, +z towards the nose and y up.
// Sweep a changing section along each bone. Keep the same radial
// axis through each bend so a tusk can turn nearly back on itself.
import { Vector3 } from 'three/webgpu';

const umber = 0x76533f,
  ochre = 0x996e50,
  bone = 0xb78a66,
  worn = 0xd5ad84,
  hollow = 0x432e24;
const sides = [-1, 1];

export function mount(m, x, y, z, yaw, scale = 1) {
  const c = Math.cos(yaw) * scale,
    s = Math.sin(yaw) * scale;
  const at = ([a, b, d]) => [x + a * c + d * s, y + b * scale, z + d * c - a * s];
  function sweep(rows, colour, count = 6, closed = true) {
    let axis = new Vector3(1, 0, 0);
    const rings = rows.map(([u, v, w, width, depth = width], i) => {
      const dir = new Vector3()
        .fromArray(rows[Math.min(i + 1, rows.length - 1)])
        .sub(new Vector3().fromArray(rows[Math.max(0, i - 1)]))
        .normalize();
      if (i === 0 && Math.abs(dir.x) > 0.78) axis.set(0, 0, 1);
      const side = new Vector3().crossVectors(dir, axis).normalize();
      axis = new Vector3().crossVectors(side, dir);
      return Array.from({ length: count }, (_, j) => {
        const a = (j * 2 * Math.PI) / count,
          r = width * Math.cos(a),
          t = depth * Math.sin(a);
        return at([u + axis.x * r + side.x * t, v + axis.y * r + side.y * t, w + axis.z * r + side.z * t]);
      });
    });
    m.skin(rings, colour);
    if (closed) {
      m.cap(rings[0], Array.isArray(colour) ? colour[0] : colour, {}, true);
      m.cap(rings.at(-1), Array.isArray(colour) ? colour.at(-1) : colour);
    }
  }
  function bulge(a, b, d, rx, ry, rz, col = bone, n = 7) {
    sweep(
      [
        [a, b - ry, d, rx * 0.36, rz * 0.36],
        [a, b - 0.38 * ry, d, rx, rz],
        [a, b + 0.45 * ry, d, rx * 0.97, rz * 0.97],
        [a, b + ry, d, rx * 0.46, rz * 0.46]
      ],
      col,
      n
    );
  }
  function shaft(a, b, r, R = r, col = bone) {
    const p = (t) => a.map((v, i) => v + (b[i] - v) * t);
    sweep(
      [
        [...a, r * 0.86],
        [...p(0.09), r * 1.43],
        [...p(0.42), r * 0.87],
        [...p(0.77), R],
        [...p(0.94), R * 1.39],
        [...b, R * 0.93]
      ],
      [umber, col, ochre, col, col, umber],
      6
    );
  }
  const rod = (a, b, r, R = r, col = ochre, n = 5) => m.rod(at(a), at(b), r * scale, col, {}, n, R * scale, false);
  return { at, sweep, bulge, shaft, rod };
}

function skull({ bulge, sweep, rod }, bull) {
  // Leave the orbit, arch of the cheek and space below the tusk
  // sockets open. The paler cusps are the paired rows of molars.
  sweep(
    [
      [0, -0.28, -0.25, 0.2, 0.18],
      [0, -0.11, -0.29, 0.4, 0.34],
      [0, 0.2, -0.32, 0.47, 0.4],
      [0, 0.5, -0.36, 0.46, 0.375],
      [0, 0.63, -0.35, 0.33, 0.26],
      [0, 0.665, -0.33, 0.13, 0.14]
    ],
    [hollow, umber, ochre, bone, bone, ochre],
    10
  );
  sweep(
    [
      [0, 0.1, -0.32, 0.37, 0.31],
      [0, 0.26, 0.015, 0.39, 0.183],
      [0, 0.32, 0.14, 0.24, 0.094]
    ],
    [umber, bone, ochre],
    8
  );
  bulge(0, 0.14, 0.096, 0.26, 0.155, 0.062, hollow);
  bulge(0, -0.13, 0.035, 0.32, 0.106, 0.28, ochre);
  for (const side of sides) {
    const p = (x, h, z, ...r) => [side * x, h, z, ...r];
    sweep(
      [
        p(0.34, 0.34, -0.22, 0.14),
        p(0.415, 0.32, 0.01, 0.106),
        p(0.365, 0.23, 0.167, 0.074),
        p(0.32, -0.084, 0.15, 0.083),
        p(0.28, -0.159, 0.06, 0.103)
      ],
      [umber, bone, ochre, bone, ochre],
      6
    );
    sweep(
      [
        p(0.356, 0.038, -0.48, 0.084),
        p(0.51, -0.02, -0.33, 0.065),
        p(0.495, -0.071, -0.036, 0.055),
        p(0.32, -0.14, 0.165, 0.068)
      ],
      [umber, ochre, bone, ochre],
      6
    );
    sweep(
      [p(0.154, -0.085, -0.15, 0.176), p(0.19, -0.107, 0.21, 0.167), p(0.228, -0.144, 0.455, 0.124)],
      [umber, bone, ochre],
      9
    );
    sweep(
      [
        p(0.348, 0.002, -0.39, 0.071),
        p(0.337, -0.377, -0.275, 0.091, 0.144),
        p(0.21, -0.455, -0.026, 0.106, 0.094),
        p(0.091, -0.438, 0.287, 0.094, 0.072),
        p(0.009, -0.452, 0.39, 0.057)
      ],
      [hollow, ochre, bone, ochre, umber],
      7
    );
    for (let j = 0; j < 6; j++) {
      const q = 0.032 + j * 0.043;
      rod(p(0.19, -0.185, q - 0.16), p(0.19, -0.269, q - 0.16), 0.041, 0.028, worn);
      rod(p(0.178, -0.37, q - 0.152), p(0.178, -0.297, q - 0.152), 0.043, 0.031, bone);
    }
    const length = (bull ? 1 : 0.84) * (side > 0 ? 0.964 : 1);
    const tusk = Array.from({ length: 18 }, (_, i) => {
      const t = i / 17,
        a = t * 1.95 - 0.23;
      return p(
        0.222 + length * (0.409 * Math.sin(t * 2.36) + 0.048 * t),
        -0.144 + length * (1.37 * (0.9737 - Math.cos(a)) - 0.15 * t),
        0.42 + length * (1.46 * (Math.sin(a) + 0.228) + 0.21 * t),
        0.119 * Math.pow(1 - t, 0.55) + 0.007
      );
    });
    sweep(
      tusk,
      tusk.map((_, i) => (i < 2 ? umber : i < 6 ? 0xb27f53 : i < 14 ? 0xc19364 : 0xdcaf7f)),
      10
    );
  }
}

function mastodon(m, x, y, z, yaw, bull) {
  const k = bull ? 1.055 : 0.89;
  const { at, shaft, rod, sweep, bulge } = mount(m, x, y, z, yaw, k);
  const head = at([0, 2.636, 1.992]);
  skull(mount(m, ...head, yaw + (bull ? -0.382 : 0.428), k), bull);
  // Rib cage suspended beneath the high withers. Each rib sweeps
  // backwards from its own vertebra and tapers into the sternum.
  const back = (t) => [0, 2.55 + 0.21 * Math.sin(3.32 * t) - 0.146 * t, 1.24 - 2.49 * t];
  for (let j = 0; j < 24; j++) {
    const t = j / 23,
      [, h, d] = back(t);
    const rise = 0.095 + 0.35 * Math.exp(-((t - 0.14) ** 2) / 0.062);
    rod([0, h, d + 0.052], [0, h, d - 0.05], 0.119, 0.127, j % 3 ? ochre : bone, 7);
    rod([0, h + 0.073, d], [0, h + rise, d - 0.095], 0.05, 0.028, bone, 4);
    rod([-0.17, h, d], [0.17, h, d], 0.055, 0.055, umber);
    if (j >= 19) continue;
    const r = j / 18,
      width = 0.362 + 0.336 * Math.sin(2.84 * r),
      depth = 1.16 + 0.33 * Math.sin(3.5 * r) - 0.72 * r ** 3;
    for (const a of sides) {
      const v = (f, g, b, R) => [a * width * f, h - depth * g, d - b * (0.23 + 0.238 * r), R];
      sweep(
        [
          v(0.13, 0, 0, 0.052),
          v(0.52, 0.052, 0.11, 0.043),
          v(0.91, 0.268, 0.462, 0.035),
          v(1, 0.55, 0.77, 0.037),
          v(0.802, 0.838, 0.957, 0.028),
          v(0.12 + 0.64 * r, 1, 1, 0.017)
        ],
        [umber, ochre, bone, ochre, umber, ochre],
        5,
        false
      );
    }
  }
  shaft([0, 1.39, 1.075], [0, 1.214, 0.185], 0.078, 0.082, ochre);
  for (let j = 0; j < 6; j++) {
    const h = 2.5 + j * 0.033,
      d = 1.29 + j * 0.088;
    rod([0, h, d], [0, h + 0.03, d + 0.074], 0.147, 0.148, ochre, 8);
    rod([-0.174, h + 0.02, d], [0.174, h + 0.02, d], 0.062, 0.062, bone);
  }
  for (const a of sides) {
    const p = (u, v, w, ...r) => [a * u, v, w, ...r];
    // Broad triangular shoulder blade, with its spine on the outside.
    sweep(
      [
        p(0.425, 1.86, 1.193, 0.085, 0.139),
        p(0.56, 2.126, 0.963, 0.071, 0.165),
        p(0.602, 2.646, 0.548, 0.061, 0.418),
        p(0.527, 2.76, 0.46, 0.035, 0.332)
      ],
      [umber, bone, ochre, bone],
      8
    );
    shaft(p(0.62, 2.047, 1.023), p(0.664, 2.702, 0.518), 0.058, 0.028, ochre);
    // The pelvis is a pair of curved flared ilia with a large
    // fenestra between the pubis and the ischium.
    sweep(
      [
        p(0.103, 2.422, -0.93, 0.17),
        p(0.512, 2.489, -0.776, 0.245, 0.066),
        p(0.707, 2.332, -0.798, 0.183, 0.065),
        p(0.485, 2.046, -1.127, 0.144)
      ],
      [umber, bone, ochre, umber],
      7
    );
    sweep(
      [
        p(0.434, 2.053, -1.077, 0.119),
        p(0.417, 2.06, -1.5, 0.086),
        p(0.172, 1.76, -1.471, 0.071),
        p(0.038, 1.79, -1.091, 0.074),
        p(0.401, 2.036, -1.075, 0.066)
      ],
      ochre,
      6
    );
    for (const front of [true, false]) {
      const step = a * (bull ? 1 : -1) * (front ? 1 : -1);
      const foot = (front ? 1.057 : -1.258) + step * (front ? 0.396 : 0.355);
      const lift = step === 1 && front ? 0.128 : 0;
      const root = front ? p(0.41, 1.963, 1.182) : p(0.453, 2.081, -1.1);
      const joint = front ? p(0.455, 1.18, 0.74 + step * 0.168) : p(0.446, 1.064, -0.846 + step * 0.201);
      const ankle = p(0.439, 0.366 + lift, foot - 0.025);
      shaft(root, joint, front ? 0.141 : 0.157, front ? 0.122 : 0.129);
      shaft(joint, ankle, 0.107, 0.079);
      shaft(p(0.532, joint[1] + 0.094, joint[2] - 0.084), p(0.507, 0.41 + lift, foot - 0.086), 0.064, 0.034, ochre);
      bulge(...p(0.445, 0.305 + lift, foot), 0.15, 0.099, 0.141, ochre);
      for (let j = -2; j <= 2; j++) {
        const b = 0.434 + j * 0.066;
        shaft(p(b, 0.304 + lift, foot + 0.018), p(b + j * 0.021, 0.106 + lift, foot + 0.144 - j * j * 0.021), 0.033, 0.027);
        bulge(...p(b + j * 0.022, 0.061 + lift, foot + 0.194 - j * j * 0.023), 0.046, 0.064, 0.083, ochre, 5);
      }
    }
  }
  for (let j = 0; j < 15; j++) {
    const v = (t) => [0.103 * Math.sin(3 * t), 2.45 - 1.079 * t, -1.174 - 0.545 * Math.sin(t * 1.72)];
    rod(v(j / 15), v((j + 0.91) / 15), 0.084 - 0.004 * j, 0.079 - 0.004 * j);
  }
  // Black steel museum mount. Feet and midline are supported
  // separately to let the front toe lift away from the gravel.
  for (const d of [-1.107, 1.014]) rod([0, 0, d], [0, 2.516, d], 0.019, 0.019, 0x3c3431);
}

export function herd(m, y) {
  mastodon(m, 1145.78, y, 85.065, -0.167, true);
  mastodon(m, 1149.23, y, 85.714, 0.193, false);
}

// Basilosaurus has a very long lumbar region. The small, stouter
// Dorudon hangs higher, across the long animal's path. Both retain
// little hind legs partway along the backbone.
function whale(m, base, yaw, long, scale) {
  const { at, rod, shaft, sweep } = mount(m, ...base, yaw, scale);
  const length = long ? 12.18 : 7.45;
  const vertebrae = long ? 65 : 54;
  const spine = (t) => [
    0.63 * Math.sin(7 * t) + 0.49 * Math.sin(10 * t) * t,
    0.53 * Math.sin(6 * t) - 0.51 * Math.sin(11 * t) * t,
    -t * length
  ];
  for (let i = 0; i < vertebrae; i++) {
    const t = i / vertebrae,
      [x, y, z] = spine(t),
      r = 0.14 * (1 - 0.84 * t ** 3);
    const p = (u, v, d) => [x + u * r, y + v * r, z + d * r];
    rod([x, y, z], spine((i + 0.92) / vertebrae), r, r, i % 4 === 0 ? ochre : bone, 8);
    rod(p(0, 0.63, 0), p(0, 2.56 + Math.sin(t * 5), -0.78), r * 0.41, r * 0.26, ochre);
    if (i > vertebrae * 0.75) rod(p(0, -0.42, 0), p(0, -2.2, -0.55), r * 0.308, r * 0.18);
    if (t < 0.7) rod(p(-1.75, 0, 0), p(1.75, 0, 0), r * 0.36, r * 0.36, ochre);
    if (i >= 15) continue;
    const f = i / 15;
    for (const a of sides) {
      const w = a * (0.373 + 0.232 * Math.sin(f * 3.921)),
        h = 0.85 + 0.36 * Math.sin(f * 4.62);
      const q = (u, v, d, R) => [x + w * u, y - h * v, z - d * (0.23 + 0.4 * f), R];
      sweep(
        [
          q(0.12, 0, 0, 0.044),
          q(0.675, 0.02, 0.12, 0.041),
          q(0.978, 0.37, 0.45, 0.036),
          q(0.86, 0.81, 0.87, 0.026),
          q(0.074 + 0.63 * f, 1, 1, 0.018)
        ],
        [umber, ochre, bone, ochre, bone],
        5,
        false
      );
    }
  }
  sweep(
    [
      [0, 0, -0.055, 0.26, 0.18],
      [0, 0.069, 0.292, 0.352, 0.252],
      [0, 0.074, 0.548, 0.172, 0.168],
      [0, 0.005, 0.914, 0.14, 0.122],
      [0, -0.024, 1.526, 0.083, 0.071]
    ],
    [ochre, bone, ochre, bone, worn],
    8
  );
  for (const a of sides) {
    const p = (u, v, d, ...r) => [a * u, v, d, ...r];
    sweep([p(0.216, 0.102, 0.068, 0.139), p(0.363, -0.045, 0.235, 0.069), p(0.174, -0.09, 0.61, 0.055)], bone);
    sweep(
      [
        p(0.251, 0.042, 0.136, 0.089),
        p(0.246, -0.296, 0.41, 0.11),
        p(0.132, -0.421, 0.89, 0.082),
        p(0.016, -0.494, 1.52, 0.039)
      ],
      [umber, ochre, bone, bone]
    );
    for (let i = 0; i < 11; i++) {
      const v = 0.592 + 0.091 * i,
        h = 0.127 + 0.031 * (i % 3),
        u = 0.119 - 0.006 * i;
      rod(p(u, -0.07, v), p(u, -0.07 - h, v + 0.017), 0.036, 0.006, worn);
      rod(p(u - 0.019, -0.311 - 0.008 * i, v - 0.025), p(u - 0.019, -0.344 - 0.01 * i + 0.78 * h, v), 0.034, 0.006, worn);
    }
    const [x, y, z] = spine(0.08);
    const arm = (u, v, d, ...r) => [x + a * u, y - v, z + d, ...r];
    sweep(
      [arm(0.395, -0.12, 0.042, 0.041, 0.372), arm(0.513, 0.234, 0.063, 0.067, 0.27), arm(0.45, 0.605, 0.277, 0.069, 0.113)],
      [bone, ochre, umber],
      6
    );
    const elbow = arm(0.814, 1.02, 0.228),
      wrist = arm(1.234, 1.292, -0.178);
    shaft(arm(0.485, 0.612, 0.281), elbow, 0.093, 0.074);
    for (const b of sides)
      shaft([elbow[0], elbow[1], elbow[2] + b * 0.06], [wrist[0], wrist[1], wrist[2] + b * 0.08], 0.048, 0.043);
    for (let j = -2; j <= 2; j++) {
      const digit = (t) =>
        arm(1.23 + 0.583 * t - 0.04 * t * j * j, 1.292 + t * 0.276, -0.178 - 0.412 * t + j * (0.05 + 0.033 * t));
      for (let k = 0; k < 4; k++) rod(digit(k / 4), digit((k + 0.9) / 4), 0.029 - 0.0045 * k, 0.023 - 0.0045 * k, bone);
    }
    const [u, v, w] = spine(0.634);
    shaft([u + a * 0.18, v - 0.155, w], [u + a * 0.195, v - 0.477, w - 0.18], 0.033, 0.043);
    shaft([u + a * 0.19, v - 0.459, w - 0.184], [u + a * 0.35, v - 0.541, w - 0.46], 0.027, 0.019);
  }
  for (const t of [0.035, 0.465, 0.875]) {
    const v = at(spine(t));
    m.rod(v, [v[0], 73.7, v[2]], 0.005, 0x6d6e70, {}, 3, 0.005, false);
  }
}
export function whales(m, y) {
  whale(m, [1142.61, y + 9.45, 86.16], -1.093, true, 1);
  whale(m, [1151.33, y + 11.44, 87.35], 0.551, false, 0.649);
}

// Life-size reconstruction over the west atrium. A long wing
// finger carries the leading edge out past the three free claws.
export function quetzalcoatlus(m, F) {
  const { at, rod, bulge, sweep } = mount(m, 1101.35, F + 5.92, 80.51, 1.043);
  const cream = 0xe5dbbf,
    down = 0xc8bb9d,
    beak = 0x534a45,
    blue = 0x314652;
  sweep(
    [
      [0, 0, -0.973, 0.109],
      [0, 0.003, -0.523, 0.323, 0.237],
      [0, -0.032, 0.121, 0.463, 0.356],
      [0, 0.07, 0.413, 0.296],
      [0, 0.14, 0.63, 0.221],
      [0, 0.157, 1.17, 0.174],
      [0, 0.114, 1.864, 0.136],
      [0, 0.14, 2.53, 0.127]
    ],
    [down, down, cream, cream, cream, down, down, blue],
    11
  );
  sweep(
    [
      [0, 0.14, 2.26, 0.133],
      [0, 0.204, 2.571, 0.205, 0.19],
      [0, 0.172, 2.922, 0.166, 0.137],
      [0, 0.043, 3.656, 0.098, 0.075],
      [0, -0.227, 4.827, 0.009]
    ],
    [blue, blue, 0x574e46, 0x6d5b4f, 0x312827],
    9
  );
  sweep(
    [
      [0, 0.05, 2.624, 0.177, 0.098],
      [0, -0.018, 3.068, 0.129, 0.077],
      [0, -0.103, 3.732, 0.069, 0.042],
      [0, -0.229, 4.816, 0.006]
    ],
    [down, 0x876553, beak, beak],
    8
  );
  sweep(
    [
      [0, 0.228, 2.559, 0.089, 0.091],
      [0, 0.473, 2.438, 0.064, 0.27],
      [0, 0.693, 2.177, 0.033, 0.282],
      [0, 0.673, 2.028, 0.022, 0.041]
    ],
    [blue, 0x875449, 0xa05036, 0x72372d],
    7
  );
  for (const s of sides) {
    const p = (a, b, d, ...r) => [s * a, b + 0.204 * a * s, d, ...r];
    bulge(s * 0.179, 0.228, 2.653, 0.038, 0.06, 0.058, 0x182832);
    bulge(s * 0.205, 0.239, 2.677, 0.023, 0.041, 0.04, 0x94bfc4);
    bulge(s * 0.222, 0.239, 2.697, 0.01, 0.027, 0.02, 0x102127);
    rod([s * 0.207, 0.27, 2.731], [s * 0.172, 0.331, 2.481], 0.029, 0.049, blue);
    // Two trailing legs and spread webbed toes.
    sweep(
      [
        p(0.146, -0.08, -0.463, 0.193),
        p(0.478, -0.005, -0.986, 0.139),
        p(0.584, 0.123, -1.927, 0.066),
        p(0.441, 0.18, -2.319, 0.041)
      ],
      [down, down, cream, beak],
      8
    );
    for (let j = -1; j <= 1; j++) rod(p(0.448, 0.19, -2.3), p(0.443 + j * 0.091, 0.242, -2.524), 0.027, 0.008, beak);
    const arm = [
      p(0.235, 0.017, 0.23, 0.211),
      p(0.96, 0.142, -0.052, 0.146),
      p(1.897, 0.374, 0.612, 0.108),
      p(2.886, 0.429, 0.37, 0.066),
      p(4.081, 0.183, -0.379, 0.043),
      p(4.86, -0.061, -1.033, 0.027),
      p(5.32, -0.407, -1.717, 0.011)
    ];
    // The cloth is convex in the airflow, taut at the wrist,
    // and pale where it meets the body.
    const chords = [1.434, 1.12, 1.503, 1.116, 0.734, 0.498, 0.068];
    const web = arm.map(([u, v, w], i) =>
      Array.from({ length: 8 }, (_, j) => {
        const t = j / 7;
        return at([
          u + (i === 0 ? s * t * 0.312 : 0),
          v + 0.16 * chords[i] * Math.sin(t * 3.142) - 0.243 * t * chords[i],
          w - chords[i] * t
        ]);
      })
    );
    m.skin(web, [cream, 0xc6ada0, 0x9b8482, 0xb19a91, 0x907672, 0x685254, blue], {}, false, s < 0);
    sweep(arm, [cream, cream, down, down, 0xb8937b, 0x6d5250, blue], 8);
    for (let j = 0; j < 3; j++)
      sweep(
        [p(1.855, 0.372, 0.563, 0.033), p(1.93 + j * 0.089, 0.242, 0.775, 0.024), p(2.023 + j * 0.072, 0.175, 0.755, 0.007)],
        beak,
        5
      );
    const wrist = at(arm[2]);
    m.rod(wrist, [wrist[0], 73.7, wrist[2]], 0.005, 0x777777, {}, 3, 0.005, false);
  }
}
