// One atlas for both lighting zones. Stagger geometry and
// texture creation on approach. Nothing here runs at town startup.
import * as THREE from 'three/webgpu';
import { metalwork } from './metalwork.js';
import { createProjector } from './rackham-slides.js';
import { rackhamArt } from './rackham-art.js';
import {
  CENTRE,
  FLOOR,
  FRONT,
  LOBBY,
  ORIGIN,
  HALF,
  WING,
  LAND,
  LEVEL,
  HIGH,
  SIDES,
  BAYS,
  DOOR,
  HEAD,
  ARCHES,
  PORTAL,
  APRON,
  BASE,
  STAGE,
  ARCADE,
  RADIUS,
  CEILING,
  at,
  height,
  round,
  piers,
  angle,
  reach,
  stairWidth,
  stagePoint,
  stageTread,
  lectern,
  divider,
  stairs,
  count,
  tread,
  rise,
  banks,
  seatAngle,
  reading
} from './rackham-site.js';

const brass = 0xd4984b,
  gilt = 0xffc77c,
  bronze = 0x513129,
  metal = 0x292225,
  oak = 0x753e25,
  dark = 0x45201a,
  plaster = 0xffdda3,
  teal = 0x295254,
  orange = 0xc75b32,
  tangerine = 0xde7543,
  stone = 0xe9cfac;
const tint = { kind: 1 },
  warm = { kind: 2 },
  lamp = { kind: 3 };
const PI = Math.PI;
const arc = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
const ring = (x, y, z, r, n) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i * PI * 2) / n;
    return [x + Math.sin(a) * r, y, z + Math.cos(a) * r];
  });
function turn(m, x, z, rings, colors, f, n = 12) {
  const profile = rings.map(([y, r]) => ring(x, y, z, r, n));
  m.skin(profile, colors, f);
  m.cap(profile[0], Array.isArray(colors) ? colors[0] : colors, f, true);
  m.cap(profile.at(-1), Array.isArray(colors) ? colors.at(-1) : colors, f);
}
function globe(m, x, y, z, r) {
  turn(
    m,
    x,
    z,
    [
      [-0.99, 0.14],
      [-0.72, 0.7],
      [0, 1],
      [0.72, 0.7],
      [0.99, 0.14]
    ].map(([h, w]) => [y + r * h, w * r]),
    [0xffd298, 0xffe1b2, 0xffecbf, 0xfff8ce, 0xffdbad],
    lamp,
    10
  );
}
function finish(geo) {
  const { position: p, normal: n, color: c, finish: f } = geo.attributes;
  for (let i = 0; i < p.count; ++i) {
    const kind = f.array[4 * i + 2],
      x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const sun = 0.26 * n.getY(i) + 0.15 * n.getX(i) + 0.09 * n.getZ(i);
    const r = Math.hypot(x, z - ORIGIN);
    const room = z >= LOBBY - 0.2;
    const front = room ? 1.03 + 0.13 * Math.max(0, 1 - (FRONT - z) / 4) : r > ARCADE ? 1.03 : 1.08 - 0.32 * Math.min(1, r / ARCADE);
    const foot = room ? (y >= LEVEL - 0.01 ? LEVEL : 0) : height(r);
    const falloff = 0.76 + 0.24 * Math.max(0, Math.min(1, (y - foot) * 1.3));
    const factor = kind === 3 ? 3.4 : kind === 2 ? 1.65 : kind === 1 ? front : (0.83 + sun) * falloff * front;
    c.setXYZ(i, c.getX(i) * factor, c.getY(i) * factor, c.getZ(i) * factor);
  }
  geo.deleteAttribute('normal');
  geo.deleteAttribute('finish');
  geo.computeBoundingSphere();
  return geo;
}

// The spoon-shaped backs and rolls wrapped over the top of the red
// seats catch the lights differently on the way in and the way out.
function seats() {
  const m = metalwork();
  const contour = [
    [-0.457, 0.093],
    [-0.448, 0.033],
    [-0.39, 0.006],
    [0.39, 0.006],
    [0.448, 0.033],
    [0.457, 0.093]
  ];
  const edge = (h, d, s) => contour.map(([x, t]) => [x, h - t * s, d - 0.032 * x * x]);
  m.skin(
    [
      edge(0.27, 0.16, 0),
      edge(0.88, 0.227, 1),
      edge(0.935, 0.249, 1),
      edge(0.95, 0.298, 1),
      edge(0.89, 0.336, 1),
      edge(0.31, 0.234, 0)
    ],
    [0x360e1a, 0x851a21, 0xbb473d, 0x922220, 0x73121d, 0x320e1c],
    tint,
    false
  );
  m.box(0.85, 0.104, 0.461, 0, 0.408, -0.079, 0x871824, tint);
  for (const s of SIDES) {
    const x = s * 0.46;
    m.face([x, 0.27, 0.15], [x, 0.31, 0.23], [x, 0.799, 0.32], [x, 0.794, 0.217], 0x5c1b25);
    m.box(0.07, 0.64, 0.294, x, 0.279, 0.024, metal);
    m.box(0.09, 0.057, 0.47, x, 0.623, -0.004, 0x49281d);
  }
  const geo = finish(m.geometry());
  // Shading is specified in room space, while the chair above was built
  // at the origin. Add the stage falloff to the instance colours here.
  const places = [];
  for (const bank of banks())
    for (let i = 0; i < bank.n; i++) {
      const yaw = seatAngle(bank, i);
      const [x, z] = at(yaw, bank.r);
      places.push({ x, y: bank.y, z, yaw, width: bank.width, shade: 1.02 - (0.35 * bank.r) / 26 });
    }
  return { geo, places };
}
function addSeats(group, mat, { geo, places }) {
  const mesh = new THREE.InstancedMesh(geo, mat, places.length);
  const matrix = new THREE.Matrix4(),
    v = new THREE.Vector3(),
    color = new THREE.Color();
  places.forEach(({ x, y, z, yaw, width, shade }, i) => {
    mesh.setMatrixAt(
      i,
      matrix
        .makeRotationY(yaw)
        .scale(v.set(width, 1, 1))
        .setPosition(x, y, z)
    );
    mesh.setColorAt(i, color.setScalar(shade + 0.068 * Math.sin(i * 2.72)));
  });
  mesh.name = 'Rackham auditorium seats';
  mesh.userData.terrain = 'set';
  mesh.position.set(CENTRE, FLOOR, 0);
  group.add(mesh);
  return mesh;
}

// Carry one polar coordinate system from the ceiling across the
// gilded mouldings, so a painted ray never jumps a step in relief.
function ceiling({ m, art }) {
  const max = 8.16;
  const [u, v, w, h] = art.rose;
  const uv = ([x, , z]) => [u + w * (0.5 + x / (2 * max)), v + (h * (z - ORIGIN)) / max];
  const sweep = (r, y, n = 108) => round(r, -PI / 2, PI / 2, n).map(([x, z]) => [x, y, z]);
  const trim = (r, y, c, thick = 0.051) =>
    m.skin([sweep(r, y), sweep(r + thick, y - 0.075), sweep(r + 2 * thick, y)], c, tint, false);
  const steps = [
    [0.01, 8.64],
    [1.5, 8.64],
    [1.66, 8.52],
    [3.71, 8.52],
    [3.77, 8.41],
    [4.6, 8.41],
    [4.68, 8.33],
    [6.16, 8.33],
    [6.24, 8.18],
    [7.15, 8.18],
    [7.23, 8.09],
    [max, 8.09]
  ];
  m.skin(
    steps.map(([r, y]) => sweep(r, y)),
    0xffffff,
    tint,
    false,
    false,
    uv
  );
  for (const [r, y] of [
    [1.48, 8.52],
    [3.7, 8.41],
    [4.64, 8.33],
    [6.15, 8.18],
    [7.14, 8.09],
    [8, 8.08]
  ])
    trim(r, y, gilt);
  for (let i = 0; i < 32; i++) {
    const a = (i / 32 - 0.5) * PI,
      b = a + PI / 32;
    m.skin(
      [max - 0.1, 13.3, 21, ARCADE].map((r) => round(r, a, b, 3).map(([x, z]) => [x, CEILING, z])),
      0xffffff,
      tint,
      false,
      false,
      ([x, , z]) => {
        const [s, t, w, h] = art.vault;
        return [
          s + (w * (Math.atan2(x, z - ORIGIN) - a)) / (b - a),
          t + (h * (Math.hypot(x, z - ORIGIN) - max + 0.1)) / (ARCADE - max + 0.1)
        ];
      }
    );
  }
  for (const r of [13.5, 22.96, 27.98]) trim(r, CEILING, [bronze, brass, gilt], 0.066);
  for (const [r, y, n] of [
    [2.89, 8.51, 12],
    [4.34, 8.4, 16],
    [7, 8.17, 20],
    [10.84, CEILING, 20],
    [17.6, CEILING, 28],
    [23.57, CEILING, 32],
    [26.7, CEILING, 36]
  ]) {
    for (let i = 0; i < n; i++) {
      const [x, z] = at(PI * ((i + 0.5) / n - 0.5), r);
      const p = [x, y - 0.066, z];
      m.rod([x, y + 0.025, z], p, 0.136, bronze, tint, 8, 0.106);
      m.cap(ring(x, y - 0.071, z, 0.079, 8), 0xfff1cc, lamp);
    }
  }
}

// Sloped floor, the radial aisle lights and the low arcade at the back.
function auditorium({ m, art, box, face }) {
  const fan = (r, y, n = 128) => round(r, -PI / 2, PI / 2, n).map(([x, z]) => [x, y, z]);
  // Keep the carpet flat at both landings and under the stage.
  m.skin(
    [0, 7.72, 13.78, 14.67, 16.14, 26.74, ARCADE].map((r) => fan(r, height(r))),
    [0x342435, 0x452b3c, 0x282337, 0x3b2a3d, 0x302136, 0x231f34, 0x361f2d],
    tint,
    false
  );
  const stripe = (r, a, w, y) =>
    arc(9, (t) => {
      const q = r + t * y,
        [x, z] = at(a + w / q, q);
      return [x, height(q) + 0.012, z];
    });
  for (const s of SIDES) {
    for (const [r, lo] of [
      [7.72, 7.15],
      [14.87, 11.87]
    ]) {
      for (const k of r < 9 ? [2] : [1, 3, 5]) {
        const a = (s * k * 3 * PI) / 32;
        for (const side of SIDES) {
          const v = side * 0.9;
          m.skin([stripe(r, a, v, lo), stripe(r, a, v + 0.023, lo)], 0x8d5142, tint, false);
        }
      }
    }
  }
  for (const r of [7.84, 14.19, 15.77, 26.43, 27.38]) {
    m.skin([fan(r, height(r) + 0.009), fan(r + 0.035, height(r + 0.035) + 0.009)], 0x986551, tint, false);
  }
  for (const p of piers) {
    const corner = (u, d, h) => {
      const [x, z] = at(p + u / ARCADE, ARCADE + d);
      return [x, h, z];
    };
    for (const [w, y, h, c] of [
      [0.52, 0, 4.21, tangerine],
      [0.57, 0, 0.46, 0x241e24],
      [0.58, 0.46, 0.49, brass],
      [0.55, 4.06, 4.28, bronze]
    ]) {
      const rim = (v) => [corner(-w, -w, v), corner(w, -w, v), corner(w, w, v), corner(-w, w, v)];
      m.skin([rim(y), rim(h)], [c, c]);
    }
  }
  m.skin(
    [
      fan(ARCADE - 0.45, CEILING),
      fan(ARCADE - 0.45, 6.65),
      fan(ARCADE - 0.45, 4.41),
      fan(ARCADE - 0.45, 4.08),
      fan(ARCADE + 0.45, 4.08)
    ],
    [0x552531, 0x9b3f31, orange, tangerine, 0x873b2a],
    tint,
    false
  );
  for (const [r, Y, c] of [
    [27.82, 7.45, bronze],
    [27.85, 7.37, brass],
    [27.88, 4.22, gilt]
  ]) {
    m.skin([fan(r, Y), fan(r, Y + 0.086)], c, tint, false);
  }
  for (let j = 0; j < 27; j++) {
    const points = [-0.031, 0.031].map((b) => at(((j + 0.5) * PI) / 27 - PI / 2 + b, 27.8));
    face(...points[0], ...points[1], 6.69, 7.29, art.grille);
  }
  // Outer ring. Here the sunburst gives way to a procession of
  // pendant globes and dark doors under a much lower ceiling.
  for (let i = 0; i < 96; i++) {
    const a = (i * PI) / 96 - PI / 2,
      b = a + PI / 96;
    const line = (t, r, y) => {
      const [x, z] = at(t, r);
      return [x, y, z];
    };
    for (let k = 0; k < 3; k++) {
      const r = ARCADE + ((RADIUS - ARCADE) * k) / 3;
      const R = r + (RADIUS - ARCADE) / 3;
      m.face(line(a, R, 0), line(b, R, 0), line(b, r, 0), line(a, r, 0), 0xffffff, tint, art.carpet);
    }
    m.face(line(a, RADIUS, 4.22), line(b, RADIUS, 4.22), line(b, ARCADE, 4.22), line(a, ARCADE, 4.22), 0xeacba5, tint);
  }
  const join = Math.asin(10.8 / RADIUS);
  for (const s of SIDES) {
    const wall = round(RADIUS, s * join, (s * PI) / 2, 18);
    for (let j = 0; j < 18; ++j) {
      const [x, z] = wall[j],
        [X, Z] = wall[j + 1];
      face(x, z, X, Z, 0, 4.25, art.lamp);
      face(x * 0.999, z - (z - ORIGIN) * 0.001, X * 0.999, Z - (Z - ORIGIN) * 0.001, 0, 0.69, null, metal);
    }
    box(Math.min(s * 10.8, s * 10.91), -118.57, Math.max(s * 10.8, s * 10.91), LOBBY, 0, 4.32, tangerine);
    for (const [x, X] of [
      [0, 1.47],
      [6.096, 9.02]
    ]) {
      const end = s * X;
      const left = s > 0 ? end : -10.8,
        right = s > 0 ? 10.8 : end;
      // The next portal trims the first strip.
      const a = x === 0 ? (s > 0 ? X : -6.11) : left,
        b = x === 0 ? (s > 0 ? 6.11 : -X) : right;
      box(a, LOBBY - 0.21, b, LOBBY, 0, 4.26, orange);
      box(a, LOBBY - 0.24, b, LOBBY, 0, 0.58, metal);
    }
  }
  box(-10.82, LOBBY - 0.21, 10.82, LOBBY, 3.31, 4.27, orange);
  // A flat return at the three openings. Cut each patch to the
  // circular seam, keeping the texture scale of the curved corridor.
  for (let i = 0; i < 20; i++) {
    const x = -10.8 + 1.08 * i,
      X = x + 1.08;
    const rear = (u) => ORIGIN + Math.sqrt(RADIUS * RADIUS - u * u) - 0.024;
    m.face([X, 0.004, LOBBY], [x, 0.004, LOBBY], [x, 0.004, rear(x)], [X, 0.004, rear(X)], 0xffffff, tint, art.carpet);
  }
  box(-10.84, -118.62, 10.84, LOBBY, 4.23, 4.42, plaster);
  for (let i = -13; i <= 13; i++) {
    const [x, z] = at((i * PI) / 28, 30.05);
    if (i === 0) {
      // A ceiling-mounted slide projector just over the central entrance.
      m.rod([x, 3.68, z], [x, 4.26, z], 0.046, bronze);
      box(-0.32, z - 0.31, 0.32, z + 0.31, 3.36, 3.71, metal);
      box(-0.34, z - 0.33, 0.34, z + 0.33, 3.32, 3.37, bronze);
      for (const s of SIDES)
        for (let j = 0; j < 5; j++)
          box(s * 0.321 - 0.006, z - 0.18, s * 0.321 + 0.006, z + 0.16, 3.43 + j * 0.04, 3.45 + j * 0.04, brass);
      m.rod([0, 3.52, z - 0.3], [0, 3.52, z - 0.48], 0.119, dark, tint, 14);
      m.rod([0, 3.52, z - 0.44], [0, 3.52, z - 0.5], 0.109, brass, tint, 14);
      m.rod([0, 3.52, z - 0.49], [0, 3.52, z - 0.505], 0.092, teal, warm, 14);
      continue;
    }
    m.rod([x, 3.08, z], [x, 4.26, z], 0.023, bronze);
    m.rod([x, 4.15, z], [x, 4.24, z], 0.21, brass);
    globe(m, x, 2.93, z, 0.164);
  }
}

function stage({ m, art, box, face, top }) {
  const lip = round(APRON, -PI / 2, PI / 2, 96);
  const [u, v, w, h] = art.boards;
  const rim = (y) => lip.map(([x, z]) => [x, y, z]);
  // The curtain has a real, deeply folded silhouette above the stage.
  for (const s of SIDES) {
    const a = s < 0 ? -RADIUS : 5.24;
    const b = s < 0 ? -5.24 : RADIUS;
    box(a, ORIGIN - 0.32, b, ORIGIN + 0.17, BASE, CEILING, orange);
    const pitch = (b - a) / 6;
    for (let i = 0; i < 6; i++) {
      const x = a + pitch * (i + 0.5);
      face(x - pitch / 2, ORIGIN + 0.18, x + pitch / 2, ORIGIN + 0.18, BASE, 7.44, art.lamp, 0xb69eac);
      box(x - 0.08, ORIGIN + 0.18, x + 0.08, ORIGIN + 0.32, BASE, 7.62, 0x853526);
    }
    box(a, ORIGIN + 0.18, b, ORIGIN + 0.32, 7.49, 7.68, bronze);
    box(a, ORIGIN + 0.18, b, ORIGIN + 0.31, 7.46, 7.51, gilt);
    const x = s * 5.12,
      z = ORIGIN + 0.36;
    turn(
      m,
      x,
      z,
      [
        [BASE, 0.64],
        [0.02, 0.64],
        [0.2, 0.53],
        [6.18, 0.58],
        [6.31, 0.66],
        [7.86, 0.66],
        [7.97, 0.78]
      ],
      0x8c3627,
      tint,
      24
    );
    for (let j = 0; j < 16; j++) {
      const p = x + 0.58 * Math.sin((j * PI) / 8),
        q = z + 0.58 * Math.cos((j * PI) / 8);
      m.rod([p, 0, q], [p, 6.32, q], 0.062, gilt, tint, 6);
      m.rod([p, 6.32, q], [p, 7.76, q], 0.095, metal, tint, 6);
    }
    for (const y of [0, 6.19, 6.36, 7.72, 7.93])
      turn(
        m,
        x,
        z,
        [
          [y, 0.74],
          [y + 0.072, 0.74]
        ],
        brass,
        tint,
        24
      );
  }
  box(-5.4, ORIGIN - 0.44, 5.4, ORIGIN + 0.17, BASE, 8.75, 0x3d1722);
  const fold = (x) => ORIGIN + 0.34 + 0.092 * Math.cos(8 * PI * x);
  const curtain = (y) => arc(240, (t) => [10 * t - 5, y, fold(10 * t - 5)]);
  const [cu, cv, cw, ch] = art.cloth;
  const pleats = curtain(-0.29);
  for (let i = 0; i < 5; i++) {
    const edge = pleats.slice(i * 48, i * 48 + 49);
    m.skin([edge, edge.map(([x, , z]) => [x, 6.82, z])], 0xffffff, tint, false, false, ([x, y]) => [
      cu + cw * ((x + 5) / 2 - i),
      cv + (ch * (6.82 - y)) / 7.11
    ]);
  }
  box(-5.18, ORIGIN + 0.175, 5.18, ORIGIN + 0.52, 6.7, 8.72, 0xa42a27);
  box(-5.21, ORIGIN + 0.176, 5.21, ORIGIN + 0.58, 6.71, 6.86, gilt);
  face(-4.64, ORIGIN + 0.54, 4.64, ORIGIN + 0.54, 7.04, 7.99, art.grille);
  m.skin([lip.map(() => [0, STAGE, ORIGIN]), rim(STAGE)], 0xffffff, tint, false, false, ([x, , z]) => [
    u + w * (0.5 + x / (2 * APRON)),
    v + (h * (z - ORIGIN)) / APRON
  ]);
  const gap = Math.asin(stairWidth / (2 * APRON));
  for (const [a, b] of [
    [-PI / 2, -angle - gap],
    [gap - angle, angle - gap],
    [angle + gap, PI / 2]
  ]) {
    m.skin(
      [BASE, STAGE - 0.13, STAGE - 0.032, STAGE].map((y) => round(APRON, a, b, 26).map(([x, z]) => [x, y, z])),
      [dark, oak, brass, gilt],
      tint,
      false
    );
  }
  for (const s of SIDES) {
    const point = (r, y, k) => {
      const [x, z] = stagePoint(s, r, (k * stairWidth) / 2);
      return [x, y, z];
    };
    for (let i = 0; i < 6; i++) {
      const r = reach + i * stageTread,
        R = r + stageTread,
        y = STAGE - 0.17 * i;
      const p = point(R, y, -1),
        q = point(R, y, 1);
      m.face(p, q, point(r, y, 1), point(r, y, -1), 0xb9734a, tint);
      m.face(p, q, point(R, y - 0.17, 1), point(R, y - 0.17, -1), 0x5f2d1c, tint);
      m.rod(p, q, 0.019, gilt);
      for (const u of SIDES) {
        m.face(point(r, y, u), point(R, y, u), point(R, BASE, u), point(r, BASE, u), bronze);
        if (!i || i === 5) m.rod(point(r, y, u), point(r, y + 0.87, u), 0.026, metal);
      }
    }
    for (const u of SIDES) m.rod(point(reach - 0.23, STAGE + 0.98, u), point(reach + 1.59, BASE + 0.87, u), 0.033, metal);
  }
  const { x, z } = lectern;
  box(x - 0.37, z - 0.29, x + 0.37, z + 0.29, STAGE, STAGE + 0.09, dark);
  box(x - 0.31, z - 0.22, x + 0.31, z + 0.22, STAGE + 0.09, STAGE + 1.08, oak);
  box(x - 0.39, z - 0.31, x + 0.39, z + 0.31, STAGE + 1.07, STAGE + 1.14, dark);
  face(x - 0.26, z + 0.226, x + 0.26, z + 0.226, STAGE + 0.69, STAGE + 0.875, art.cover);
  top(x - 0.2, z - 0.18, x + 0.04, z + 0.14, STAGE + 1.145, null, 0xffdfac);
  m.rod([x + 0.24, STAGE + 1.13, z + 0.2], [x + 0.24, STAGE + 1.34, z + 0.17], 0.014, metal);
  m.rod([x + 0.24, STAGE + 1.34, z + 0.17], [x + 0.1, STAGE + 1.47, z - 0.19], 0.014, metal);
  m.rod([x + 0.1, STAGE + 1.47, z - 0.19], [x + 0.085, STAGE + 1.48, z - 0.247], 0.034, metal);
}
export function* prepareRackham() {
  const m = metalwork();
  const art = yield* rackhamArt();
  const hall = {
    m,
    art,
    box: (x, z, X, Z, y, Y, c, f) => m.box(X - x, Y - y, Z - z, (x + X) / 2, (y + Y) / 2, (z + Z) / 2, c, f),
    face: (x, z, X, Z, y, Y, tile, c = 0xffffff, f = tint) => m.face([x, y, z], [X, y, Z], [X, Y, Z], [x, Y, z], c, f, tile),
    top: (x, z, X, Z, y, tile, c = 0xffffff, f = tint) => m.face([x, y, Z], [X, y, Z], [X, y, z], [x, y, z], c, f, tile)
  };
  let end;
  for (const part of [ceiling, auditorium, stage, foyer, stairways, study]) {
    if (part === foyer) end = m.count;
    yield;
    part(hall);
  }
  yield;
  const chairs = seats();
  yield;
  const geometry = m.geometry({ normals: false });
  yield;
  geometry.computeVertexNormals();
  yield;
  finish(geometry);
  // Only dim the hall when the projector runs. The aisle behind
  // the doors and the study tables upstairs keep their own light.
  const split = geometry.index.array.findIndex((i) => i >= end);
  geometry.addGroup(0, split, 0);
  geometry.addGroup(split, geometry.index.count - split, 1);
  return { geometry, map: art.map, chairs };
}

export function furnishRackham(group, { geometry, map, chairs }) {
  const mat = new THREE.MeshBasicMaterial({ map, vertexColors: true, side: THREE.DoubleSide });
  const house = mat.clone();
  const mesh = new THREE.Mesh(geometry, [house, mat]);
  mesh.name = 'Rackham Building';
  mesh.userData.terrain = 'set';
  mesh.position.set(CENTRE, FLOOR, 0);
  group.add(mesh);
  const seats = addSeats(group, house, chairs);
  group.updateMatrixWorld(true);
  geometry.addEventListener('dispose', () => {
    map.dispose();
    mat.dispose();
    house.dispose();
    seats.dispose();
  });
  return createProjector(group, house);
}

// Polychrome ceiling beams over the slate floor. The portals line up
// with the cross-aisle rather than being centred on the three doors.
function foyer({ m, art, box, face, top }) {
  const P = LOBBY + 0.042,
    F = FRONT - 0.28;
  top(-HALF, LOBBY, HALF, FRONT + 0.04, 0, art.slate);
  box(-HALF, LOBBY, HALF, FRONT, LEVEL - 0.32, LEVEL - 0.06, teal);
  for (let i = -9; i <= 9; i++) {
    const x = i * 1.73;
    box(x - 0.17, LOBBY, x + 0.17, F, 4.68, LEVEL - 0.309, 0x3d6960, tint);
    box(x - 0.205, LOBBY, x + 0.205, F, 4.66, 4.734, 0x68a18a);
    for (const z of [divider - 3, divider, divider + 3]) {
      top(x - 0.204, z - 0.53, x + 0.204, z + 0.53, 4.655, art.beam);
      face(x - 0.212, z - 0.57, x - 0.212, z + 0.57, 4.68, 4.948, art.beam);
      face(x + 0.212, z - 0.57, x + 0.212, z + 0.57, 4.68, 4.948, art.beam);
    }
  }
  const paint = 0xe5a944;
  for (const z of [P, F]) {
    const f = z === F ? -1 : 1;
    const tz = z - f * 0.024;
    const pane = (a, b, y, Y, h, col) => {
      const z0 = z + h * f;
      box(a, z0 - 0.023, b, z0 + 0.023, y, Y, col, tint);
    };
    const gaps = z === F ? BAYS : ARCHES;
    const w = (z === F ? DOOR : PORTAL) / 2;
    let from = -HALF;
    function partition(x, X) {
      pane(x, X, 0, 4.967, 0, paint);
      pane(x, X, 0, 0.82, 0.044, metal);
      pane(x, X, 0.826, 0.863, 0.048, brass);
    }
    for (const x of [...gaps].sort((a, b) => a - b)) {
      partition(from, x - w);
      from = x + w;
      const head = z === F ? HEAD : 3.31;
      pane(x - w, x + w, head, 4.97, 0, paint);
      for (const s of SIDES) {
        const a = x + s * (w + 0.106);
        pane(a - 0.117, a + 0.117, 0, head + 0.16, 0.053, metal);
        pane(a - 0.07, a + 0.07, 0.06, head + 0.11, 0.082, bronze);
        pane(a - 0.045, a + 0.045, 0.12, head + 0.04, 0.111, 0x2b2123);
        if (z !== F) {
          const dx = x + s * (w - 0.061);
          box(dx - 0.055, LOBBY - 1.39, dx + 0.055, LOBBY, 0.018, 3.28, bronze);
          for (const t of SIDES) face(dx + t * 0.056, LOBBY - 1.38, dx + t * 0.056, LOBBY, 0.048, 3.26, art.leaf);
          m.rod([dx, 1.07, LOBBY - 1.21], [dx, 1.47, LOBBY - 1.21], 0.068, gilt);
        }
      }
      pane(x - w - 0.22, x + w + 0.22, head, head + 0.3, 0.068, metal);
      pane(x - w - 0.276, x + w + 0.276, head + 0.29, head + 0.38, 0.096, bronze);
      pane(x - w - 0.255, x + w + 0.255, head + 0.315, head + 0.337, 0.125, brass);
      if (z === F) {
        face(x + 0.28, tz - 0.128, x - 0.28, tz - 0.128, head + 0.405, head + 0.696, art.exit, 0xffffff, warm);
      } else {
        face(x - 0.914, tz + 0.12, x + 0.914, tz + 0.12, head + 0.44, head + 0.984, art.hall);
        face(x + 0.302, tz - 0.268, x - 0.302, tz - 0.268, head + 0.11, head + 0.452, art.exit, 0xffffff, warm);
      }
    }
    partition(from, HALF);
    pane(-HALF, HALF, 4.47, 4.61, 0.039, 0x863f24);
    pane(-HALF, HALF, 4.62, 4.69, 0.057, brass);
  }

  for (const s of SIDES) {
    for (const a of [3.81, 11.72]) {
      const x = s * a;
      face(x - 0.94, P + 0.039, x + 0.94, P + 0.039, 1.01, 4.4, art.lamp, 0xffeea6);
      box(x - 1.22, P + 0.13, x + 1.22, P + 0.684, 0, 0.415, dark);
      box(x - 1.215, P + 0.095, x + 1.215, P + 0.712, 0.414, 0.46, 0x2b4548);
      box(x - 1.25, P + 0.1, x + 1.25, P + 0.732, 0.342, 0.386, bronze);
      for (const k of [-1, 1]) {
        const w = x + 0.14 * k;
        turn(
          m,
          w,
          P + 0.35,
          [
            [2.35, 0.12],
            [2.46, 0.11],
            [3.17, 0.105],
            [3.29, 0.08]
          ],
          0xffdf95,
          lamp,
          10
        );
        for (const y of [2.36, 3.21]) m.rod([w, y, P + 0.09], [w, y, P + 0.366], 0.057, bronze);
      }
    }
    const x = s * 3.65;
    turn(
      m,
      x,
      divider,
      [
        [0, 0.93],
        [0.085, 0.96],
        [0.14, 0.86],
        [0.19, 0.82],
        [0.715, 0.856],
        [0.795, 0.966],
        [0.891, 0.997],
        [0.92, 0.978]
      ],
      [dark, oak, brass, dark, dark, oak, bronze, oak],
      undefined,
      8
    );
    turn(
      m,
      x,
      divider,
      [
        [0.92, 0.86],
        [0.96, 0.862]
      ],
      0x322a2a,
      tint,
      8
    );
    top(x - 0.42, divider - 0.19, x - 0.1, divider + 0.16, 0.967, art.cover);
    top(x + 0.07, divider - 0.2, x + 0.3, divider + 0.18, 0.965, null, 0xefe2b9);
    for (let i = 0; i < 13; i++)
      box(x + 0.102, divider - 0.14 + i * 0.019, x + 0.235 + (i % 3) * 0.014, divider - 0.136 + i * 0.019, 0.966, 0.968, bronze);
  }
}

function stairways({ m, art, box, face, top }) {
  // Travertine treads, a dark bronze rail and a much taller window
  // slot over the turn. Keep both flights open to the landing.
  const turquoise = 0x579887;
  for (const s of SIDES) {
    const a = s < 0 ? -WING : HALF,
      b = s < 0 ? -HALF : WING;
    const lo = s < 0 ? -WING : LAND,
      hi = s < 0 ? -LAND : WING;
    box(a, LOBBY, b, LOBBY + 0.225, 0, 11.53, turquoise, tint);
    box(a, FRONT - 0.27, b, FRONT - 0.19, 0, 11.53, turquoise, tint);
    box(a, LOBBY, b, FRONT - 0.19, 11.42, 11.55, 0xf8dfa8);
    for (const z of [divider - 2.6, divider + 2.6]) top(lo + 0.3, z - 1.4, hi - 0.3, z + 1.4, 11.393, art.coffer);
    box(lo, LOBBY, hi, FRONT - 0.19, 0, LEVEL / 2, stone);
    const outer = s * WING;
    box(outer - 0.14, LOBBY, outer + 0.14, FRONT - 0.19, 0, 11.49, turquoise, tint);
    const panel = (z0, z1, y, Y, w, c, f) => box(Math.min(outer, outer - s * w), z0, Math.max(outer, outer - s * w), z1, y, Y, c, f);
    panel(LOBBY, FRONT - 0.19, 0, LEVEL / 2 + 0.96, 0.18, stone);
    panel(divider - 1.62, divider + 1.62, LEVEL / 2 + 0.71, 10.02, 0.287, stone);
    panel(divider - 1.39, divider + 1.39, LEVEL / 2 + 0.95, 9.8, 0.306, bronze);
    panel(divider - 1.29, divider + 1.29, LEVEL / 2 + 1.04, 9.67, 0.328, 0xf8ce90, warm);
    for (let j = -3; j <= 3; j++) {
      const z = divider + j * 0.43;
      panel(z - 0.036, z + 0.036, LEVEL / 2 + 0.96, 9.8, 0.384, metal);
    }
    for (let i = 1; i <= 6; i++) {
      const h = LEVEL / 2 + 1 + 0.863 * i;
      panel(divider - 1.35, divider + 1.35, h, h + 0.078, 0.39, metal);
    }
    const x = s * HALF;
    box(x - 0.12, LOBBY, x + 0.12, divider, LEVEL - 0.32, 11.46, stone);
    box(x - 0.12, divider, x + 0.12, FRONT, 0, LEVEL - 0.24, 0xce8c36);
    box(x - 0.12, divider, x + 0.12, FRONT, LEVEL + 4.45, 11.46, turquoise);
    box(x - 0.129, LOBBY, x + 0.129, divider, 4.24, LEVEL - 0.26, teal);
    face(x - 0.145 * s, -114.98, x - 0.145 * s, -112.47, 4.265, 4.897, art.up);
    face(x + 0.141 * s, -107.34, x + 0.141 * s, -109.82, LEVEL + 4.47, LEVEL + 5.08, art.up);
    for (let i = 0; i < 2; i++) {
      const u = i ? x + 0.14 * s : x - 0.14 * s,
        z = i ? -113.85 : -108.55;
      face(u, z - 1.55, u, z + 1.55, i ? 6.56 : 1.38, i ? 9.66 : 3.66, art.seal);
    }
    // A narrow dividing wall follows the upper flight down.
    for (let i = 0; i < count; i++) {
      const u = HALF + ((LAND - HALF) * i) / count;
      const v = u + (LAND - HALF) / count;
      const h = LEVEL - (i * LEVEL) / (2 * count);
      box(s > 0 ? u : -v, divider - 0.126, s > 0 ? v : -u, divider + 0.126, 0, h, stone);
      box(s > 0 ? u : -v, divider - 0.153, s > 0 ? v : -u, divider + 0.153, h, h + 0.095, 0xa58256);
    }
  }
  for (const f of stairs) {
    const z = f.z + 0.08,
      Z = f.far - 0.08;
    for (let i = 0; i < count; i++) {
      const h = rise(f, i + 1),
        a = tread(f, i),
        b = tread(f, i + 1);
      box(Math.min(a, b), z, Math.max(a, b), Z, h - 0.57, h, stone);
      box(a - 0.025, z, a + 0.025, Z, h - 0.041, h + 0.005, 0xcbad8c);
      box(a - 0.009, z + 0.05, a + 0.009, Z - 0.05, h + 0.004, h + 0.007, 0x7f6449);
    }
    for (const u of [z + 0.29, Z - 0.29]) {
      const p = (i, h) => [tread(f, i), rise(f, i) + h, u];
      m.rod(p(0, 0.959), p(count, 0.959), 0.044, bronze);
      for (let j = 0; j <= count; j += 3) m.rod(p(j, -0.073), p(j, 0.961), 0.024, metal);
    }
  }
}

function chandelier(m, x, z) {
  const y = 10.51;
  m.rod([x, y, z], [x, HIGH, z], 0.046, bronze);
  turn(
    m,
    x,
    z,
    [
      [y - 0.29, 0.067],
      [y - 0.16, 0.22],
      [y + 0.08, 0.16],
      [y + 0.29, 0.07]
    ],
    brass,
    tint
  );
  turn(
    m,
    x,
    z,
    [
      [y, 0.29],
      [y + 0.13, 0.57],
      [y + 0.27, 0.74],
      [y + 0.42, 0.78]
    ],
    0xffe6a1,
    lamp,
    22
  );
  turn(
    m,
    x,
    z,
    [
      [y + 0.363, 0.754],
      [y + 0.436, 0.816],
      [y + 0.48, 0.82]
    ],
    brass,
    tint,
    22
  );
  for (let j = 0; j < 8; j++) {
    const p = (r, h) => [x + r * Math.sin((PI * j) / 4), y + h, z + r * Math.cos((PI * j) / 4)];
    const [a, , b] = p(0.926, 0.83);
    m.rod(p(0.38, 0.031), p(0.952, 0.34), 0.023, teal);
    m.rod(p(0.952, 0.34), p(0.926, 0.72), 0.018, brass);
    m.rod(p(0.044, 4.1), p(0.926, 0.42), 0.012, brass);
    turn(
      m,
      a,
      b,
      [
        [y + 0.61, 0.09],
        [y + 0.69, 0.166],
        [y + 0.95, 0.121]
      ],
      0xffdf99,
      lamp,
      8
    );
    m.rod(p(0.926, 0.642), p(0.926, 0.691), 0.154, brass, tint, 8);
  }
}

function desk({ m, art, box, top }, { x, z, style, lamp: lampOn, reader }) {
  const h = LEVEL,
    d = h + 0.776,
    cloth = [0x2e5274, 0xa5323e, 0x24635b][style];
  turn(
    m,
    x,
    z,
    [
      [h, 0.55],
      [h + 0.087, 0.61],
      [h + 0.13, 0.37],
      [h + 0.22, 0.169],
      [d - 0.145, 0.15],
      [d - 0.119, 0.73],
      [d - 0.06, 0.86],
      [d - 0.047, 0.87],
      [d, 0.86]
    ],
    [dark, oak, dark, oak, oak, dark, oak, brass, 0xb86c32],
    undefined,
    8
  );
  for (const s of SIDES) {
    const a = x + s * 1.32;
    for (const v of SIDES) {
      const b = z + 0.31 * v;
      for (const u of SIDES) box(a + u * 0.264 - 0.04, b - 0.036, a + u * 0.264 + 0.04, b + 0.036, h, h + 0.364, dark);
      box(a - 0.33, b - 0.052, a + 0.33, b + 0.052, h + 0.31, h + 0.612, cloth);
      box(a - 0.348, b - 0.055, a + 0.348, b + 0.055, h + 0.61, h + 0.668, oak);
    }
    box(a - 0.31, z - 0.32, a + 0.31, z + 0.32, h + 0.26, h + 0.38, dark);
    box(a - 0.356, z - 0.305, a + 0.356, z + 0.305, h + 0.367, h + 0.46, cloth);
    // The leather back is rolled toward the occupant at both sides.
    const curve = (width, y, dx, round) =>
      arc(5, (t) => {
        const u = t * 2 - 1;
        return [a + (dx - 0.045 * u * u) * s, h + y - round * u * u, z + u * width];
      });
    m.skin(
      [
        curve(0.32, 0.383, 0.22, 0),
        curve(0.286, 1.009, 0.294, 0.061),
        curve(0.27, 1.041, 0.337, 0.053),
        curve(0.259, 1.028, 0.403, 0.042),
        curve(0.296, 0.387, 0.349, 0)
      ],
      [cloth, cloth, 0xc98c59, cloth, cloth],
      tint,
      false
    );
    for (const v of SIDES) {
      const p = (w, y, dx) => [a + (dx - 0.045) * s, h + y, z + v * w];
      m.face(p(0.32, 0.383, 0.22), p(0.286, 0.948, 0.294), p(0.259, 0.986, 0.403), p(0.296, 0.387, 0.349), cloth, tint);
    }
    if ((s === 1 && reader) || (s === -1 && style === 1)) {
      const c = x + s * 0.626;
      for (const t of SIDES) {
        const start = z + (t > 0 ? 0 : -0.216);
        box(c - 0.139, start, c + 0.139, start + 0.214, d, d + 0.034, teal);
        top(c - 0.125, start + 0.008, c + 0.125, start + 0.203, d + 0.036, null, 0xffe6be);
        for (let j = 0; j < 14; j++) {
          const X = c - 0.105 + j * 0.015;
          top(X, start + 0.02, X + 0.003, start + 0.176 - (j % 3) * 0.008, d + 0.038, null, bronze);
        }
      }
    } else if (s === 1) {
      box(x + 0.29, z - 0.16, x + 0.54, z + 0.18, d, d + 0.043, dark);
      top(x + 0.291, z - 0.159, x + 0.539, z + 0.179, d + 0.046, art.cover);
    }
  }
  const shade = (lampOn ? [0xe89350, 0xeda26b, 0xe79e5d] : [0xe57748, 0xcf5242, 0xdb8752])[style];
  turn(
    m,
    x,
    z,
    [
      [d, 0.157],
      [d + 0.034, 0.179],
      [d + 0.066, 0.069],
      [d + 0.142, 0.032],
      [d + 0.469, 0.027]
    ],
    brass,
    tint,
    10
  );
  turn(
    m,
    x,
    z,
    [
      [d + 0.401, 0.221],
      [d + 0.669, 0.153]
    ],
    shade,
    warm,
    14
  );
  m.rod([x, d + 0.395, z], [x, d + 0.407, z], 0.225, gilt, tint, 14);
  m.rod([x, d + 0.658, z], [x, d + 0.68, z], 0.159, gilt, tint, 14);
  globe(m, x, d + 0.68, z, 0.025);
}

function study(hall) {
  const { m, box, top, face, art } = hall,
    H = LEVEL;
  const P = LOBBY + 0.062,
    F = FRONT - 0.289;
  for (let i = -8; i < 8; i++)
    for (let j = 0; j < 5; j++) {
      const q = LOBBY + (j * (FRONT - LOBBY)) / 5;
      top((i * HALF) / 8, q, ((i + 1) * HALF) / 8, q + (FRONT - LOBBY) / 5, H, art.rug);
    }
  box(-HALF, P, HALF, P + 0.14, H, HIGH, plaster, tint);
  box(-HALF, P, HALF, F, HIGH, HIGH + 0.2, 0xffdda6, tint);
  // Wainscot and a pair of recessed bays for the book collections.
  for (let i = -10; i < 10; i++) {
    const a = (i * HALF) / 10,
      b = a + HALF / 10;
    face(a, P + 0.16, b, P + 0.16, H, H + 3.52, art.panel);
    if (i % 2 === 0) {
      face(a + 0.43, P + 0.153, a + 1.22, P + 0.153, H + 8.44, H + 9.23, art.seal);
    }
    if (i === -9 || i === -8 || i === 7 || i === 8) {
      face(a + 0.01, P + 0.191, b - 0.01, P + 0.191, H + 0.62, H + 3.14, art.books);
      box(a, P + 0.13, a + 0.076, P + 0.252, H, H + 3.42, oak);
    }
  }
  for (const z of [P, F]) {
    const a = z === P ? z : z - 0.28;
    if (z === P) {
      box(-HALF, a, HALF, a + 0.28, H + 3.49, H + 3.57, oak);
      box(-HALF, a, HALF, a + 0.269, H + 3.56, H + 3.62, brass);
    }
    box(-HALF, a, HALF, a + 0.266, H + 0.007, H + 0.22, dark);
    box(-HALF, a, HALF, a + 0.269, H + 9.41, H + 9.58, brass);
    box(-HALF, a, HALF, a + 0.32, H + 9.61, H + 9.84, plaster);
  }
  // Window wells face Ingalls Mall. The lower mouldings stop at
  // each reveal so there is a clear view over the sill.
  const gap = 1.38;
  let prev = -HALF;
  function returnWall(x, X) {
    box(x, F - 0.037, X, F, H, HIGH, plaster, tint);
    face(X, F - 0.041, x, F - 0.041, H, H + 3.54, art.panel);
    box(x, F - 0.21, X, F, H + 3.49, H + 3.57, oak);
    box(x, F - 0.195, X, F, H + 3.56, H + 3.62, brass);
  }
  for (let i = -2; i <= 2; i++) {
    const x = i * 5.55;
    returnWall(prev, x - gap);
    prev = x + gap;
    box(x - gap, F - 0.051, x + gap, F, H, H + 0.86, dark);
    box(x - gap - 0.12, F - 0.19, x + gap + 0.12, F + 0.015, H + 0.86, H + 1.02, oak);
    box(x - gap, F - 0.05, x + gap, F, 13.84, HIGH, plaster);
    for (const s of SIDES) {
      const dx = x + s * 1.577;
      for (let j = -1; j <= 1; j++) {
        const xx = dx + 0.134 * j;
        turn(
          m,
          xx,
          F - 0.164,
          [
            [H + 0.23, 0.124],
            [H + 1.14, 0.103],
            [H + 7.77, 0.114],
            [14.23, 0.125]
          ],
          [0x76292c, 0x74252d, 0x903332, 0xa84333],
          tint,
          7
        );
      }
    }
    box(x - 1.94, F - 0.247, x + 1.94, F, 14.03, 14.21, brass);
    const z = divider;
    box(x - 2.22, z - 2.19, x + 2.22, z + 2.19, HIGH - 0.19, HIGH - 0.01, brass);
    top(x - 2.23, z - 2.2, x + 2.23, z + 2.2, HIGH - 0.202, art.coffer);
    if (i % 2 === 0) chandelier(m, x, z);
  }
  returnWall(prev, HALF);
  for (const s of SIDES) {
    const x = s * (HALF - 0.165);
    face(x, LOBBY, x, divider, H, H + 3.57, art.panel);
    face(x - 0.016 * s, LOBBY + 0.67, x - 0.016 * s, divider - 0.5, H + 0.62, H + 3.11, art.books);
    face(x, LOBBY, x, divider, H + 3.57, HIGH, null, plaster);
    face(x, divider, x, FRONT, H + 4.41, HIGH, null, plaster);
    for (const z of [divider + 0.12, FRONT - 0.32]) box(x - 0.11, z - 0.09, x + 0.11, z + 0.09, H, H + 4.44, oak);
    box(x - 0.178, divider, x + 0.178, FRONT, H + 4.39, H + 4.63, dark);
  }
  for (const t of reading) desk(hall, t);
}
