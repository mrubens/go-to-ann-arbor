// Small, fully draped studies of Wyatt's Flora and Rogers's Nydia,
// facing up the Tisch Apse. Build the folds and the poses into the same
// static mesh as the colonnade. No people rigs or lights in this batch.
import { Vector3 } from 'three/webgpu';
import { HALL, statues } from './umma-site.js';

const ivory = 0xfffaef,
  shade = 0xd8cab5,
  warm = 0xf6eede,
  marble = { kind: 4 };
const tau = 2 * Math.PI;

function plinth(m, x, z) {
  const drum = (y, Y, r, R, c) => m.rod([x, HALL + y, z], [x, HALL + Y, z], r, c, {}, 32, R);
  // Turned mahogany pedestal, with a narrow bronze dedication plate.
  drum(0, 0.055, 0.568, 0.568, 0x482620);
  drum(0.055, 0.111, 0.567, 0.51, 0x8d5034);
  drum(0.111, 0.143, 0.51, 0.51, 0x4e281a);
  drum(0.143, 0.814, 0.495, 0.465, 0x814630);
  drum(0.814, 0.846, 0.47, 0.47, 0x613622);
  drum(0.846, 0.889, 0.504, 0.542, 0xaa6339);
  drum(0.889, 0.93, 0.542, 0.542, 0x49291d);
  drum(0.93, 0.984, 0.478, 0.478, shade);
  drum(0.984, 1.008, 0.482, 0.45, ivory);
  m.box(0.025, 0.134, 0.253, x - 0.486, HALL + 0.623, z, 0xb89357);
}

function carve(m, x, z, lean) {
  const cs = Math.cos(lean),
    sn = Math.sin(lean);
  // Long axis points along the apse, turn each figure slightly inwards.
  const p = ([u, y, v]) => [x + sn * u - cs * v, HALL + 1 + y, z + cs * u + sn * v];
  function sweep(rows, c) {
    m.cap(rows[0], c, marble, true);
    m.skin(rows, c, marble);
    m.cap(rows[rows.length - 1], c, marble);
  }
  // A section describes a horizontal ellipse and the depth and phase of
  // the pleats. A shifting phase lets a fold run over a hip or wind back
  // around the trailing leg.
  function dress(sections, n = 44, c = ivory, frame = p) {
    sweep(
      sections.map(([y, u, v, a, b, depth = 0, phase = 0]) =>
        Array.from({ length: n }, (_, i) => {
          const t = (tau * i) / n;
          const fold = t * 10 + phase + 0.96 * Math.sin(3 * t + phase * 0.3);
          const r = depth * (0.74 * Math.cos(fold) + 0.3 * Math.cos(fold * 1.5) + 0.31 * Math.cos(5 * t + phase));
          return frame([u + (a + r) * Math.sin(t), y, v + (b + r) * Math.cos(t)]);
        })
      ),
      c
    );
  }
  // Sweep circular sections along a curved line, rotating the normal
  // with its tangent so a bent elbow never pinches flat.
  function line(nodes, c = ivory, sides = 7, frame = p) {
    // Round the transitions of a shoulder, lock or ribbon. Keep sharp
    // cuts in the chipped stone, fingers and other three-knot details.
    if (nodes.length >= 4) {
      const smooth = [nodes[0]];
      for (let i = 1; i < nodes.length; i++) {
        const a = nodes[Math.max(0, i - 2)],
          b = nodes[i - 1],
          c = nodes[i],
          d = nodes[Math.min(nodes.length - 1, i + 1)];
        smooth.push(
          b.map((v, k) => (9 * (v + c[k]) - a[k] - d[k]) / 16),
          c
        );
      }
      nodes = smooth;
    }
    let axis;
    const path = nodes.map((pt) => new Vector3(...pt));
    sweep(
      nodes.map(([u, y, v, r], i) => {
        const tangent = path[Math.min(i + 1, path.length - 1)]
          .clone()
          .sub(path[Math.max(i - 1, 0)])
          .normalize();
        if (!axis) axis = Math.abs(tangent.y) < 0.88 ? new Vector3(0, 1, 0) : new Vector3(0, 0, 1);
        const b = new Vector3().crossVectors(tangent, axis).normalize();
        axis = new Vector3().crossVectors(b, tangent);
        return Array.from({ length: sides }, (_, k) => {
          const theta = (k * tau) / sides,
            a = r * Math.cos(theta),
            d = r * Math.sin(theta);
          return frame([u + a * axis.x + d * b.x, y + a * axis.y + d * b.y, v + a * axis.z + d * b.z]);
        });
      }),
      c
    );
  }
  function egg(u, y, v, a, b, d, c = ivory, frame = p, n = 7) {
    dress(
      [
        [-1, 0.31],
        [-0.53, 0.85],
        [0.13, 1],
        [0.72, 0.74],
        [1, 0.29]
      ].map(([h, r]) => [y + h * b, u, v, a * r, d * r]),
      n,
      c,
      frame
    );
  }

  function head(x, y, z, turn, pitch, roll, nydia) {
    const ct = Math.cos(turn),
      st = Math.sin(turn),
      cp = Math.cos(pitch),
      sp = Math.sin(pitch),
      cr = Math.cos(roll),
      sr = Math.sin(roll);
    function loc([u, h, v]) {
      const a = cr * u - sr * h,
        b = cp * (sr * u + cr * h) - sp * v,
        d = sp * (sr * u + cr * h) + cp * v;
      return [x + ct * a + st * d, y + b, z - st * a + ct * d];
    }
    const f = (pt) => p(loc(pt));
    const ribbon = (points, c = ivory, n = 6) => line(points, c, n, f);
    dress(
      [
        [-0.104, 0, 0.051, 0.026, 0.03],
        [-0.094, 0, 0.038, 0.037, 0.056],
        [-0.07, 0, 0.023, 0.051, 0.069],
        [-0.046, 0, 0.01, 0.063, 0.079],
        [-0.021, 0, 0.006, 0.073, 0.085],
        [0.002, 0, 0.003, 0.076, 0.079],
        [0.023, 0, 0.005, 0.077, 0.088],
        [0.056, 0, 0.003, 0.076, 0.085],
        [0.086, 0, 0, 0.067, 0.073],
        [0.113, 0, -0.008, 0.041, 0.047]
      ],
      16,
      ivory,
      f
    );
    dress(
      [
        [-0.041, 0, 0.085, 0.013, 0.011],
        [-0.03, 0, 0.094, 0.015, 0.02],
        [-0.017, 0, 0.094, 0.011, 0.017],
        [0.022, 0, 0.084, 0.011, 0.01]
      ],
      8,
      warm,
      f
    );
    for (const d of [-1, 1]) {
      ribbon(
        [
          [0.009 * d, 0.011, 0.089, 0.005],
          [0.034 * d, 0.016, 0.082, 0.006],
          [0.057 * d, 0.01, 0.061, 0.002]
        ],
        warm
      );
      ribbon(
        [
          [0.013 * d, -0.003, 0.082, 0.002],
          [0.024 * d, -0.007, 0.081, 0.0026],
          [0.038 * d, -0.008, 0.075, 0.003],
          [0.052 * d, -0.004, 0.061, 0.0015]
        ],
        shade
      );
      egg(0.074 * d, -0.013, -0.005, 0.012, 0.023, 0.016, warm, f);
    }
    ribbon(
      [
        [-0.021, -0.058, 0.084, 0.001],
        [0, -0.056, 0.091, 0.005],
        [0.021, -0.058, 0.084, 0.001]
      ],
      shade
    );
    ribbon(
      [
        [-0.021, -0.058, 0.084, 0.001],
        [0, -0.063, 0.091, 0.005],
        [0.021, -0.058, 0.084, 0.001]
      ],
      ivory
    );
    egg(0, 0.029, -0.032, 0.089, 0.101, 0.088, warm, f, 12);
    egg(0, nydia ? 0.028 : 0.109, -0.106, 0.062, 0.053, 0.059, shade, f, 9);
    for (const d of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const k = i * 0.011;
        ribbon(
          [
            [0, 0.061 + k * 0.77, 0.083 - k * 0.82, 0.01],
            [0.045 * d, 0.054 + k, 0.068 - k * 0.7, 0.014],
            [0.073 * d, 0.034 + k, 0.037 - k, 0.016],
            [0.078 * d, 0.008 + k, 0.002 - k, 0.015],
            [0.071 * d, -0.013 + k, -0.046 - k * 0.69, 0.02],
            [0.027 * d, -0.033 + k, -0.101, 0.014]
          ],
          i % 2 ? warm : shade,
          7
        );
      }
    return loc;
  }

  function foot(u, v, y) {
    dress(
      [
        [y, u, v + 0.029, 0.049, 0.116],
        [y + 0.023, u, v + 0.03, 0.053, 0.119],
        [y + 0.047, u, v + 0.007, 0.046, 0.085],
        [y + 0.083, u, v - 0.018, 0.035, 0.042],
        [y + 0.158, u, v - 0.031, 0.043, 0.052],
        [y + 0.242, u, v - 0.049, 0.059, 0.073],
        [y + 0.337, u, v - 0.054, 0.053, 0.063]
      ],
      10,
      warm
    );
    for (let i = -2; i <= 2; i++) egg(u + i * 0.017, y + 0.021, v + 0.136 - i * i * 0.003, 0.01, 0.013, 0.021, warm, p, 5);
  }
  return { line, head, dress, egg, foot, p };
}

// Listening at full stride, weight on the near foot, left hand at the ear.
function nydia({ line, head, dress, egg, foot }) {
  foot(0.085, 0.117, 0.004);
  foot(-0.117, -0.262, 0.006);
  dress([
    [0.01, -0.06, -0.19, 0.226, 0.24, 0.026, -0.7],
    [0.094, -0.035, -0.136, 0.233, 0.247, 0.037, -0.3],
    [0.164, -0.034, -0.107, 0.218, 0.258, 0.038, 0.29],
    [0.276, -0.029, -0.096, 0.224, 0.251, 0.042, 0.71],
    [0.397, -0.002, -0.064, 0.209, 0.247, 0.03, 1.2],
    [0.503, 0.017, -0.022, 0.19, 0.214, 0.019, 1.77],
    [0.63, 0.016, -0.044, 0.18, 0.174, 0.021, 2.45],
    [0.736, 0.016, -0.057, 0.18, 0.151, 0.023, 3.02],
    [0.815, 0.021, -0.063, 0.162, 0.155, 0.022, 3.75],
    [0.89, 0.017, -0.014, 0.144, 0.135, 0.018, 4.35],
    [0.96, 0.004, 0.034, 0.125, 0.126, 0.012, 5.04]
  ]);
  // Gathered over the belt, wind catching the other edge behind her.
  dress(
    [
      [0.871, 0.016, -0.008, 0.144, 0.139, 0.014, 4.08],
      [0.945, 0.003, 0.036, 0.156, 0.14, 0.031, 2.82],
      [1.011, -0.014, 0.094, 0.154, 0.138, 0.022, 2.1],
      [1.096, -0.043, 0.15, 0.18, 0.151, 0.013, 1.38],
      [1.146, -0.048, 0.179, 0.189, 0.129, 0.017, 1],
      [1.186, -0.05, 0.19, 0.14, 0.108, 0.015, 0.25],
      [1.217, -0.058, 0.214, 0.087, 0.076, 0.01, 0]
    ],
    38,
    warm
  );
  dress(
    [
      [0.859, 0.021, -0.017, 0.162, 0.149],
      [0.892, 0.017, -0.01, 0.162, 0.149]
    ],
    20,
    shade
  );
  line(
    [
      [-0.161, 1.159, 0.174, 0.046],
      [-0.172, 0.976, 0.028, 0.105],
      [-0.214, 0.756, -0.122, 0.104],
      [-0.205, 0.469, -0.243, 0.135],
      [-0.201, 0.336, -0.279, 0.119],
      [-0.119, 0.067, -0.349, 0.079]
    ],
    warm,
    11
  );
  for (let i = 0; i < 5; i++) {
    const k = 0.026 * i;
    line(
      [
        [-0.173 + k * 0.5, 1.18, 0.202, 0.014],
        [-0.18 - k * 0.45, 0.97, 0.08 - k, 0.026],
        [-0.21 - k * 0.26, 0.76, -0.028 - k, 0.023],
        [-0.245 - k * 0.49, 0.47, -0.141 - k, 0.03],
        [-0.18 - k, 0.323, -0.284 - k * 0.4, 0.028],
        [-0.17, 0.073, -0.376, 0.016]
      ],
      i % 2 ? shade : ivory,
      6
    );
  }
  line(
    [
      [-0.044, 1.148, 0.193, 0.094],
      [-0.055, 1.243, 0.256, 0.06],
      [-0.064, 1.322, 0.283, 0.076]
    ],
    warm,
    10
  );
  const at = head(-0.065, 1.345, 0.318, -0.29, 0.195, -0.176, true);
  // Fly-away strands from the low knot.
  for (let i = 0; i < 6; i++) {
    const k = 0.014 * i,
      t = Math.sin(i * 2.3);
    line(
      [
        [-0.063, 1.389, 0.226, 0.022],
        [-0.138, 1.395 - k, 0.182, 0.026],
        [-0.21, 1.404 - k, 0.16 + t * 0.02, 0.027],
        [-0.266, 1.38 - k * 1.35 + 0.026 * t, 0.093, 0.016],
        [-0.266 + t * 0.03, 1.31 - k, 0.079, 0.014],
        [-0.249 + t * 0.061, 1.266 - k, 0.055, 0.004]
      ],
      i % 2 ? shade : warm
    );
  }
  egg(-0.184, 1.13, 0.159, 0.065, 0.068, 0.068, warm);
  egg(0.112, 1.128, 0.179, 0.066, 0.064, 0.068, warm);
  line(
    [
      [-0.156, 1.149, 0.166, 0.073],
      [-0.229, 1.114, 0.151, 0.059],
      [-0.274, 0.976, 0.122, 0.045],
      [-0.303, 0.931, 0.176, 0.044],
      [-0.326, 0.887, 0.304, 0.027],
      [-0.317, 0.898, 0.345, 0.035]
    ],
    ivory,
    10
  );
  line(
    [
      [-0.292, 0.008, 0.326, 0.017],
      [-0.326, 0.969, 0.35, 0.014]
    ],
    shade,
    8
  );
  egg(-0.319, 0.896, 0.341, 0.039, 0.048, 0.046);
  for (let i = 0; i < 4; i++) {
    const y = 0.863 + i * 0.017;
    line(
      [
        [-0.342, y, 0.339, 0.012],
        [-0.334, y, 0.377, 0.011],
        [-0.31, y, 0.375, 0.009]
      ],
      warm,
      5
    );
  }
  const [a, b, c] = at([0.097, -0.028, 0.016]);
  line(
    [
      [0.09, 1.141, 0.174, 0.071],
      [0.185, 1.081, 0.204, 0.055],
      [0.276, 1.03, 0.278, 0.044],
      [0.3, 1.045, 0.313, 0.038],
      [0.268, 1.109, 0.339, 0.043],
      [a + 0.063, b - 0.097, c + 0.02, 0.031],
      [a + 0.022, b - 0.056, c + 0.012, 0.025],
      [a, b, c, 0.032]
    ],
    ivory,
    10
  );
  for (let i = 0; i < 4; i++) {
    const k = 0.017 * i;
    line(
      [
        [a + 0.007, b - 0.016, c - 0.025 + k, 0.014],
        [a + 0.002, b + 0.037, c - 0.037 + k, 0.011],
        [a - 0.011, b + 0.077, c - 0.041 + k, 0.008]
      ],
      warm,
      6
    );
  }
  // A broken capital at her feet.
  line(
    [
      [-0.192, 0.083, 0.077, 0.119],
      [-0.12, 0.091, 0.123, 0.13],
      [-0.104, 0.093, 0.135, 0.16]
    ],
    shade,
    10
  );
  for (let i = 0; i < 5; i++)
    line(
      [
        [-0.224, 0.143, 0.124 + i * 0.013, 0.02],
        [-0.121, 0.184, 0.169 + i * 0.012, 0.027]
      ],
      warm,
      5
    );
}

// A flower held up in one hand, more gathered in a fold of the mantle.
function flora({ line, head, dress, egg, foot }) {
  foot(0.067, -0.013, 0.006);
  foot(-0.109, 0.114, 0.006);
  dress([
    [0.007, 0.022, -0.066, 0.217, 0.222, 0.027, -1.1],
    [0.058, 0.011, -0.051, 0.212, 0.201, 0.031, -0.9],
    [0.152, -0.017, -0.011, 0.193, 0.179, 0.037, -0.57],
    [0.284, -0.014, 0.027, 0.175, 0.176, 0.026, -0.14],
    [0.45, -0.018, 0.036, 0.163, 0.185, 0.019, 0.49],
    [0.602, -0.008, 0.027, 0.169, 0.173, 0.026, 1.23],
    [0.702, 0.018, 0.005, 0.173, 0.159, 0.021, 2.08],
    [0.811, 0.025, -0.006, 0.183, 0.146, 0.026, 2.52],
    [0.883, 0.024, -0.007, 0.158, 0.14, 0.012, 3.32],
    [0.955, 0.01, -0.007, 0.117, 0.099, 0.01, 3.65],
    [1.066, -0.005, -0.005, 0.134, 0.113, 0.013, 4.74],
    [1.13, -0.018, 0.008, 0.153, 0.12, 0.011, 5.04],
    [1.183, -0.018, 0.003, 0.166, 0.091, 0.01, 5.58],
    [1.212, -0.014, 0, 0.149, 0.083, 0.012, 5.78],
    [1.24, -0.014, -0.008, 0.092, 0.069, 0.009, 6.14]
  ]);
  for (let i = 0; i < 4; i++) {
    const v = i * 0.034;
    line(
      [
        [-0.128, 1.097 - v, -0.071, 0.018],
        [-0.155, 1.01 - v, 0.041, 0.02],
        [-0.103, 0.954 - v, 0.125, 0.024],
        [0.042, 0.912 - v, 0.156, 0.025],
        [0.171, 0.954 - v, 0.135, 0.024],
        [0.232, 1.032 - v, 0.106, 0.023]
      ],
      warm
    );
  }
  dress(
    [
      [0.018, 0.177, -0.077, 0.089, 0.124, 0.015, 0],
      [0.312, 0.16, -0.03, 0.075, 0.109, 0.014, 1.9],
      [0.565, 0.155, 0.022, 0.082, 0.128, 0.022, 2.56],
      [0.846, 0.159, 0.064, 0.072, 0.117, 0.019, 3.17],
      [0.975, 0.157, 0.075, 0.069, 0.112, 0.022, 4.08]
    ],
    28,
    warm
  );
  line(
    [
      [-0.014, 1.195, 0.004, 0.077],
      [-0.014, 1.26, 0.005, 0.05],
      [-0.024, 1.347, 0.027, 0.065]
    ],
    warm,
    10
  );
  const at = head(-0.025, 1.371, 0.029, 0.314, 0.184, 0.146, false);
  for (let i = -3; i <= 3; i++) egg(...at([i * 0.021, 0.09 - i * i * 0.003, 0.034]), 0.018, 0.019, 0.026, warm);
  egg(-0.152, 1.176, 0, 0.056, 0.061, 0.062, warm);
  egg(0.133, 1.173, 0.006, 0.054, 0.059, 0.058, warm);
  line(
    [
      [-0.154, 1.19, -0.001, 0.059],
      [-0.191, 1.105, 0.003, 0.058],
      [-0.232, 0.943, 0.068, 0.044],
      [-0.203, 0.968, 0.127, 0.042],
      [-0.141, 1.028, 0.172, 0.034],
      [-0.114, 1.086, 0.165, 0.024],
      [-0.099, 1.136, 0.177, 0.029]
    ],
    ivory,
    10
  );
  line(
    [
      [0.127, 1.19, 0.008, 0.058],
      [0.177, 1.127, 0.029, 0.054],
      [0.253, 0.941, 0.034, 0.044],
      [0.26, 0.899, 0.098, 0.038],
      [0.229, 0.893, 0.18, 0.036],
      [0.171, 0.899, 0.232, 0.028],
      [0.126, 0.913, 0.241, 0.032]
    ],
    ivory,
    10
  );
  for (let i = 0; i < 4; i++) {
    const k = 0.012 * i;
    line(
      [
        [-0.117 + k, 1.124, 0.186, 0.011],
        [-0.106 + k, 1.162, 0.18, 0.009],
        [-0.093 + k, 1.178, 0.169, 0.006]
      ],
      warm,
      5
    );
    line(
      [
        [0.137, 0.896 + k, 0.236, 0.011],
        [0.096, 0.901 + k, 0.226, 0.01],
        [0.077, 0.903 + k, 0.199, 0.007]
      ],
      warm,
      5
    );
  }
  function rose(x, y, z, r) {
    egg(x, y, z, r, r * 0.84, r, warm);
    for (let i = 0; i < 5; i++) {
      const t = (i * tau) / 5;
      egg(x + Math.sin(t) * r * 0.84, y + Math.cos(t) * r * 0.84, z, r * 0.49, r * 0.51, r * 0.68, ivory, undefined, 5);
    }
  }
  line(
    [
      [-0.091, 1.097, 0.169, 0.004],
      [-0.069, 1.211, 0.169, 0.006]
    ],
    shade
  );
  rose(-0.064, 1.217, 0.166, 0.027);
  for (let i = 0; i < 7; i++)
    rose(0.14 + 0.057 * Math.sin(i * 2.32), 0.969 + i * 0.014, 0.191 + 0.055 * Math.cos(i * 2.32), 0.027);
}

export function figures({ m, sign, art }) {
  for (const { x, z, name } of statues) {
    plinth(m, x, z);
    sign(x - 0.5, HALL + 0.623, z, -1, 0, 0.25, 0.129, art.signs[name]);
    const listener = name === 'Nydia';
    const sculpt = carve(m, x, z, listener ? -0.31 : 0.32);
    if (listener) nydia(sculpt);
    else flora(sculpt);
  }
}
