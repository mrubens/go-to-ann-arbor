// Use the shop seating and poses so students and players share chairs.
import { FLOOR } from './ross-site.js';

const silver = 0x909494,
  oak = 0xb78155,
  black = 0x292d30,
  ivory = 0xece4d6;
// Two original welded steel sketches. The horses are a useful
// landmark for the turn from the entry hall toward Kresge.
function horses({ inside, box, solid, tallFittings }, x, z, angle, grazing) {
  const ux = Math.sin(angle),
    uz = Math.cos(angle);
  const patina = 0x4d4236,
    russet = 0x76422c,
    bronze = 0x875839,
    iron = 0x433c32;
  const at = ([d, h, v = 0]) => [x + d * ux + v * uz, h + 0.074, z + d * uz - v * ux];
  const weld = (a, b, r, c = patina, t = r) => inside.rod(at(a), at(b), r, c, {}, 5, t);
  box(x - 0.694, z - 1.73, x + 0.694, z + 1.73, 0, 0.075, 0x635a51);
  const pad = solid(x - 0.665, z - 1.71, x + 0.665, z + 1.71, 0, 1.69);
  tallFittings.push({ x0: pad.minX, x1: pad.maxX, z0: pad.minZ, z1: pad.maxZ });

  for (const s of [-1, 1]) {
    const w = s * 0.19;
    const haunch = [-0.851, 1.34, w],
      rump = [-1.065, 1.48, w];
    const knee = [-0.648, 1, w],
      hock = [-0.945 - s * 0.12, 0.575, w * 1.18];
    const ankle = [-0.896 + s * 0.23, 0.143, w * 1.08];
    const breast = [0.515, 1.3, w],
      elbow = [0.321, 0.984, w],
      joint = [0.483 - s * 0.14, 0.621, w * 1.17];
    const front = [0.508 - s * 0.22, 0.124, w * 1.2];
    weld(rump, haunch, 0.109, bronze, 0.156);
    weld(haunch, knee, 0.159, patina, 0.092);
    weld(knee, hock, 0.093, russet, 0.044);
    weld(hock, ankle, 0.05, iron, 0.032);
    weld([-0.944, 1.3, w], hock, 0.049, patina, 0.031);
    weld(breast, elbow, 0.135, bronze, 0.089);
    weld(elbow, joint, 0.079, russet, 0.047);
    weld(joint, front, 0.048, iron, 0.039);
    for (const p of [ankle, front]) weld(p, [p[0] + 0.064, 0.025, p[2]], 0.047, patina, 0.089);
    const crest = [-0.149, 1.43, w * 1.05],
      belly = [-0.125, 0.946, w * 1.142];
    weld(rump, crest, 0.09, bronze, 0.051);
    weld(crest, [0.51, 1.57, w], 0.059, patina, 0.082);
    weld(knee, belly, 0.047, iron, 0.066);
    weld(belly, elbow, 0.075, russet, 0.079);
    for (let j = 0; j < 7; j++) {
      const d = -0.696 + j * 0.163;
      weld([d, 1.486 + Math.sin(j) * 0.048, w], [d + 0.15, 0.987, w * 1.2], 0.048, j % 2 ? iron : bronze, 0.032);
    }
    const poll = grazing ? [1.041, 0.978, w * 0.45] : [0.83, 2.094, w * 0.47];
    const nose = grazing ? [1.303, 0.376, w * 0.34] : [1.356, 1.771, w * 0.36];
    weld([0.363, 1.52, w], poll, 0.149, patina, 0.09);
    weld(breast, [poll[0], poll[1] - 0.125, poll[2]], 0.106, russet, 0.082);
    weld(poll, nose, 0.148, bronze, 0.069);
    weld([poll[0] + 0.048, poll[1] - 0.163, poll[2]], nose, 0.074, iron, 0.052);
    weld(poll, [poll[0] + (grazing ? 0.184 : 0.042), poll[1] + 0.169, w * 0.639], 0.052, iron, 0.008);
    weld([-0.99, 1.424, w * 0.53], [-1.27, 0.883, w * 0.418], 0.052, patina, 0.066);
    weld([-1.27, 0.883, w * 0.418], [-1.394, 0.323, w * 0.614], 0.072, iron, 0.014);
  }
  for (const a of [-0.774, -0.303, 0.112, 0.447]) weld([a, 1.445, -0.19], [a, 1.45, 0.19], 0.066, russet);
}

export function studyAreas(r, seatAt, inShop) {
  const { B, inside, box, solid, people, art, sign } = r;
  const rod = inside.rod;
  const fixture = (x, z, X, Z, h) => {
    solid(x, z, X, Z, 0, h).thin = true;
  };
  function chair(x, z, s, activity) {
    const grab = (w, h, d, y, v, col) => inside.box(w, h, d, x, y, z + v * s, col);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        rod([x + a * 0.211, 0.013, z + b * 0.219], [x + a * 0.174, 0.48, z + b * 0.18], 0.018, black);
      }
    grab(0.458, 0.056, 0.45, 0.442, 0, ivory);
    grab(0.456, 0.285, 0.054, 0.716, -0.214, ivory);
    for (const a of [-1, 1]) rod([x + a * 0.17, 0.45, z - s * 0.186], [x + a * 0.17, 0.62, z - s * 0.222], 0.021, black);
    const seat = seatAt(B, x, FLOOR + 0.47, z, 0, s, 'chair');
    seat.baseY = FLOOR;
    seat.tableView = { tx: x, tz: z + 0.2 * s, x: x + 2.4, z: z - 0.61 * s };
    fixture(x - 0.21, z - 0.218, x + 0.21, z + 0.218, 0.83);
    if (!activity) return;
    const p = inShop(x, z, seat.yaw, activity, { seat, h: 0.47, table: true });
    p.y = FLOOR;
    people.push(p);
    if (activity === 'type') {
      grab(0.371, 0.024, 0.255, 0.773, 0.412, silver);
      grab(0.338, 0.009, 0.121, 0.79, 0.431, black);
      grab(0.373, 0.25, 0.021, 0.904, 0.53, black);
      sign(x, 0.91, z + 0.518 * s, 0, -s, 0.349, 0.216, art.screen);
    } else if (activity === 'read') {
      grab(0.41, 0.026, 0.25, 0.773, 0.36, 0x41648d);
      for (const a of [-1, 1]) inside.box(0.192, 0.013, 0.242, x + a * 0.101, 0.791, z + 0.36 * s, ivory);
    }
    const cup = x + 0.312 * s;
    rod([cup, 0.761, z + s * 0.427], [cup, 0.887, z + s * 0.427], 0.034, 0xe3cfa6, {}, 8, 0.044);
    rod([cup, 0.887, z + s * 0.427], [cup, 0.901, z + s * 0.427], 0.047, black, {}, 8);
  }
  function table(x, z, tasks) {
    box(x - 1.03, z - 0.49, x + 1.03, z + 0.49, 0.68, 0.76, 0x885332);
    box(x - 1, z - 0.459, x + 1, z + 0.459, 0.756, 0.761, oak);
    for (const a of [-1, 1]) {
      box(x + a * 0.83 - 0.05, z - 0.39, x + a * 0.83 + 0.05, z + 0.39, 0.022, 0.68, black);
      for (const b of [-1, 1]) chair(x + a * 0.505, z + b * 0.7, -b, tasks.shift());
    }
    fixture(x - 1.03, z - 0.49, x + 1.03, z + 0.49, 0.76);
  }

  function bench(x, z, n) {
    const a = x - n * 0.34,
      b = x + n * 0.34;
    for (let i = 0; i < 7; i++) box(a, z - 0.28 + 0.081 * i, b, z - 0.209 + 0.081 * i, 0.398, 0.468, i % 2 ? oak : 0xc6905d);
    for (const u of [a + 0.2, b - 0.2]) {
      box(u - 0.048, z - 0.247, u + 0.048, z + 0.247, 0.02, 0.398, black);
    }
    fixture(a, z - 0.24, b, z + 0.24, 0.46);
    for (let i = 0; i < n; i++) {
      const seat = seatAt(B, a + 0.34 + 0.68 * i, FLOOR + 0.47, z, 0, -1, 'bench');
      seat.baseY = FLOOR;
      seat.indoor = true;
    }
  }
  function tree(x, z, s) {
    rod([x, 0, z], [x, 0.69, z], 0.291, 0x5e4435, {}, 10, 0.41);
    rod([x, 0.67, z], [x, 0.73, z], 0.431, 0x856455, {}, 10);
    rod([x, 0.724, z], [x, 0.731, z], 0.381, 0x352820, {}, 10);
    rod([x, 0.73, z], [x, 1.69 * s, z], 0.071, 0x574427, {}, 6, 0.035);
    for (let i = 0; i < 23; i++) {
      const a = i * 2.41 + z,
        dx = Math.sin(a),
        dz = Math.cos(a);
      const h = s * (1.13 + i * 0.043),
        radius = (0.61 + 0.154 * Math.sin(a * 1.8)) * s * (1 - i * 0.023);
      const X = x + dx * radius,
        Z = z + dz * radius;
      rod([x, h - 0.27, z], [X, h + 0.18, Z], 0.018, 0x554429, {}, 4, 0.012, false);
      for (let j = 0; j < 8; j++) {
        const angle = a + j * 2.37,
          w = 0.085 + 0.023 * (j % 3),
          xx = X + Math.cos(angle) * 0.197,
          zz = Z + Math.sin(angle) * 0.197;
        inside.face(
          [X, h + 0.18, Z],
          [xx + dz * w, h + 0.28, zz - dx * w],
          [xx + Math.cos(angle) * 0.19, h + 0.19 + j * 0.029, zz + Math.sin(angle) * 0.19],
          [xx - dz * w, h + 0.28, zz + dx * w],
          [0x3b6a36, 0x608a41, 0x52783a, 0x879446][(i + j) % 4]
        );
      }
    }
    fixture(x - 0.36, z - 0.36, x + 0.36, z + 0.36, 0.8);
  }
  function study(x, z, tasks) {
    box(x - 2.1, z - 2, x + 2.1, z + 2, 0.013, 0.023, 0x506173);
    for (let i = 0; i < 6; i++) box(x - 1.98 + i * 0.067, z - 2, x - 1.95 + i * 0.067, z + 2, 0.023, 0.024, 0x76818b);
    table(x, z, tasks);
  }

  horses(r, 896, 753.07, Math.PI - 0.19, false);
  horses(r, 895.95, 758.95, -0.17, true);
  study(869, 762, ['type', null, null, 'read']);
  study(869, 771, ['type', null, 'sit', null]);
  study(869, 780, [null, 'read']);
  study(894.5, 748, ['read', null, null, 'type']);
  study(893.9, 764, [null, 'type', 'sit']);
  study(893.9, 773, ['read']);
  study(893.9, 782, [null, null, 'type']);
  bench(879.8, 760.6, 5);
  bench(879.8, 766.4, 5);
  bench(878.1, 779.3, 4);
  bench(907.7, 743.6, 6);
  for (const [x, z, s] of [
    [867, 753.15, 1.09],
    [867, 759.23, 0.93],
    [882.72, 760.52, 1.23],
    [882.71, 766.47, 0.95],
    [871.7, 775.7, 1.11],
    [878.6, 773, 1.39],
    [898, 759.66, 1.1],
    [898, 752.2, 1.03],
    [892.68, 743.6, 1.32],
    [904.1, 718.35, 1.14],
    [911.94, 718.35, 0.98],
    [912, 742.6, 1.043],
    [892.5, 788.51, 0.93]
  ])
    tree(x, z, s);
  for (const z of [771, 786.7]) {
    const x = 879;
    box(x - 3, z - 2.4, x + 3, z + 2.4, 0.015, 0.029, 0x5c5450);
    for (const s of [-1, 1]) {
      const a = z + 1.66 * s,
        col = z > 781 ? 0xbb6432 : 0x984433;
      box(x - 1.395, a - 0.414, x + 1.395, a + 0.414, 0.104, 0.388, col);
      box(x - 1.395, a + 0.318 * s - 0.102, x + 1.395, a + 0.318 * s + 0.102, 0.32, 0.827, col);
      for (const t of [-1, 1]) {
        const u = x + t * 1.342;
        box(u - 0.1, a - 0.41, u + 0.1, a + 0.41, 0.183, 0.653, col);
        box(x + t * 0.61 - 0.6, a - 0.319, x + t * 0.61 + 0.6, a + 0.319, 0.386, 0.468, col);
        const seat = seatAt(B, x + t * 0.61, FLOOR + 0.47, a, 0, -s, 'chair');
        seat.baseY = FLOOR;
      }
      fixture(x - 1.395, a - 0.41, x + 1.395, a + 0.41, 0.81);
    }
    rod([x, 0.03, z], [x, 0.36, z], 0.15, black);
    rod([x, 0.363, z], [x, 0.416, z], 0.736, oak, {}, 16);
    fixture(x - 0.53, z - 0.53, x + 0.53, z + 0.53, 0.41);
  }
}
