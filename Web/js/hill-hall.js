// The walk-in drawing, made only inside Hill's approach radius.
// Layout: U-M SMTD's Hill Auditorium sections and UMS's seating chart.
// The arched sound shell, light bands and lobby finishes are based on
// Albert Kahn Associates' restoration photographs.
import * as THREE from 'three/webgpu';
import { metalwork } from './metalwork.js';
import { hillArt } from './hill-art.js';
import { drawPiano } from './hill-piano.js';
import { pianoAction } from './piano-keys.js';
import {
  CENTRE,
  FLOOR,
  FRONT,
  BAYS,
  DOOR,
  HEAD,
  MEZZ,
  BALCONY,
  STAGE,
  WALL,
  WING,
  LOBBY,
  RETURN,
  LANDING,
  SIDES,
  fan,
  lip,
  bend,
  stageWidth,
  caseWidth,
  caseFront,
  wallEnd,
  tiers,
  sections,
  frontHeight,
  rowHeight,
  rowZ,
  chairAt,
  flights,
  stepHeight,
  stepZ
} from './hill-site.js';

const ivory = 0xe6cda5,
  bronze = 0x715037,
  brass = 0xd9a355,
  ebony = 0x211b1d,
  plaster = 0xc8ac85;
const ink = { kind: 1 },
  light = { kind: 2 },
  glow = { kind: 3 };
const arc = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
const slice = ([u, v, w, h], lo, hi) => [u + lo * w, v, w * (hi - lo), h];
const around = (n, fn) => Array.from({ length: n }, (_, i) => fn((i * Math.PI * 2) / n));

// The room is lit from within, even at noon. Bake the highlights into
// the stone and pipework independently of the sun and the sky outside.
function finish(geo) {
  const { position, color, normal, finish } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    const code = finish.array[i * 4 + 2];
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const r = normal.getY(i) * 0.37 + normal.getX(i) * 0.16 - normal.getZ(i) * 0.08;
    const edge = Math.min(1, Math.abs(x) / 22);
    const t = Math.max(0, Math.min(1, (z - 38) / 28));
    const shade = z > 70 ? 0.93 : 1.12 - 0.33 * t - edge * edge * 0.26;
    const falloff = y > 1 ? 1 : 0.79 + Math.max(0, y) * 0.21;
    const factor = code === 3 ? 3.8 : code === 2 ? 2.35 : code === 1 ? shade : (0.82 + r) * shade * falloff;
    color.setXYZ(i, color.getX(i) * factor, color.getY(i) * factor, color.getZ(i) * factor);
  }
  geo.deleteAttribute('finish');
  geo.deleteAttribute('normal');
  geo.computeBoundingSphere();
  return geo;
}

function chairs(group, material) {
  const m = metalwork();
  // Build a single bentwood chair. The back leans gently away from
  // the cushion, with a raised centre and separate piping at its rim.
  const edge = [
    [-0.45, 0.82],
    [-0.41, 0.92],
    [-0.29, 0.965],
    [0, 0.991],
    [0.29, 0.965],
    [0.41, 0.92],
    [0.45, 0.82]
  ];
  const rim = (dy, dz) => edge.map(([x, y]) => [x, y + dy, dz + (1 - 4 * x * x) * 0.036]);
  const foot = (z) => edge.map(([x]) => [x, 0.36, z]);
  m.skin(
    [foot(0.14), rim(-0.05, 0.194), rim(-0.015, 0.21), rim(0, 0.24), rim(-0.015, 0.284), foot(0.235)],
    [0x4f1421, 0x9d2d3a, 0xb65456, 0x8c2b38, 0x823f2e, 0x341b19],
    ink,
    false
  );
  for (const s of SIDES) {
    const x = s * 0.452;
    m.face([x, 0.36, 0.14], [x, 0.36, 0.235], [x, 0.813, 0.293], [x, 0.816, 0.194], 0x491621);
    m.box(0.052, 0.6, 0.23, x, 0.3, 0.07, 0x342322);
    m.box(0.089, 0.061, 0.45, x, 0.62, -0.022, 0x9f6136);
  }
  m.box(0.83, 0.099, 0.444, 0, 0.409, -0.067, 0x962238);
  const places = [];
  for (const t of tiers)
    for (let i = 0; i < t.count; i++) {
      for (const [a, b] of sections(t, i)) {
        const { n } = chairAt(a, b, 0);
        for (let j = 0; j < n; j++) places.push([chairAt(a, b, j), rowHeight(t, i), rowZ(t, i)]);
      }
    }
  const mesh = new THREE.InstancedMesh(finish(m.geometry()), material, places.length);
  const mat = new THREE.Matrix4(),
    scale = new THREE.Vector3(),
    hue = new THREE.Color();
  places.forEach(([{ x, yaw, width }, y, z], i) => {
    mat
      .makeRotationY(yaw)
      .scale(scale.set(width, 1, 1))
      .setPosition(x, y, z - bend(x));
    mesh.setMatrixAt(i, mat);
    const variation = 0.93 + 0.083 * Math.sin(1.542 * i) - (0.26 * (z - 44)) / 26;
    mesh.setColorAt(i, hue.setRGB(variation, variation, variation));
  });
  mesh.name = 'Hill Auditorium seats';
  mesh.position.set(CENTRE, FLOOR, 0);
  mesh.userData.terrain = 'set';
  group.add(mesh);
  return mesh;
}

function bowl(m, x, y, z, top, r) {
  const ring = (h, k) => around(16, (a) => [x + r * k * Math.sin(a), y + h * r, z + r * k * Math.cos(a)]);
  m.skin([ring(-0.79, 0.13), ring(-0.68, 0.53), ring(-0.43, 0.85), ring(-0.1, 1)], 0xffedc9, glow);
  m.skin([ring(-0.1, 1.04), ring(0.01, 1.04), ring(0.08, 0.91)], [bronze, brass, bronze]);
  m.cap(ring(0.03, 0.96), 0xffe7b0, light);
  m.rod([x, y - 0.91 * r, z], [x, y - 0.72 * r, z], r * 0.14, bronze);
  for (const a of [0, 2.094, 4.189])
    m.rod([x + Math.sin(a) * r * 0.94, y, z + Math.cos(a) * r * 0.94], [x, y + 0.86 * r, z], 0.011, bronze, ink, 4);
  m.rod([x, y + 0.86 * r, z], [x, top, z], 0.018, bronze);
}

// Pipes of the Frieze Memorial Organ. A pair of tall towers rise
// above the centre bank, with polished lips catching the stage wash.
function organ({ m, art, box, face }) {
  const Y = 3.56,
    z = caseFront,
    w = caseWidth;
  // Return the lattice into the wings as the arch flares. A flat infill
  // here would slice the sides off the arch from the centre balconies.
  const end = wallEnd;
  const wing = (x) => (Math.max(0, Math.abs(x) - w) * (end - z)) / (fan(end) - w);
  const arch = (a, d) => {
    const x = (w + d) * Math.sin(a);
    return [x, Y + (6.62 + d) * Math.cos(a), z + wing(x)];
  };
  box(-w, 31.44, w, 32.64, STAGE, Y, 0x4c241a);
  for (let j = 0; j < 12; j++) {
    const x = -w + j * ((2 * w) / 12);
    face(x, STAGE, x + (2 * w) / 12, Y, 32.76, art.panel);
  }
  m.cap(
    arc(52, (t) => arch((t - 0.5) * Math.PI, 0)),
    0x241819
  );
  for (let i = -24; i <= 24; ++i) {
    const u = Math.abs(i),
      x = i * 0.239,
      r = 0.112;
    const high = Math.min(
      Y + 6.62 * Math.sqrt(1 - ((x + r) / w) ** 2) - 0.19,
      7.36 + 1.33 * Math.exp(-(((u - 9) / 3.95) ** 2)) + 0.42 * Math.exp(-(((u - 19) / 2.7) ** 2)) - 0.0018 * u * u
    );
    const y = Y + 0.51 + 0.02 * Math.sin(u * 0.55);
    const key = (a, h) => [x + r * Math.sin(a), h, 32.918 + r * Math.cos(a)];
    m.skin(
      [arc(6, (t) => key((t - 0.5) * Math.PI, y + 0.09)), arc(6, (t) => key((t - 0.5) * Math.PI, high))],
      0xffffff,
      ink,
      false,
      false,
      ([X, h]) => [art.pipe[0] + (0.5 + (X - x) / (2 * r)) * art.pipe[2], art.pipe[1] + ((high - h) / (high - y)) * art.pipe[3]]
    );
    m.rod([x, Y + 0.06, 32.91], [x, y, 32.91], 0.052, 0xd7a156, ink, 7, r, false);
    box(x - 0.092, 32.93, x + 0.092, 32.994, y - 0.01, y + 0.124, 0x37221b);
    box(x - 0.095, 32.985, x + 0.095, 33.04, y + 0.112, y + 0.147, 0xffebaa);
    box(x - 0.094, 32.985, x + 0.094, 33.036, y - 0.015, y + 0.023, 0xe7b35c);
  }
  box(-w - 0.1, 32.64, w + 0.1, 33.06, Y - 0.2, Y, 0xbc8550);
  box(-w - 0.1, 32.69, w + 0.1, 33.11, Y, Y + 0.08, 0xf5ce89);
  // Diamond fretwork and inlaid bands around the organ.
  let last = 0;
  for (const [d, col] of [
    [0.13, brass],
    [0.27, ivory],
    [0.48, 0x9f7448],
    [0.66, ivory],
    [1.72, 0xffffff],
    [1.86, ivory],
    [2, brass],
    [2.36, 0x7e5740],
    [2.48, ivory],
    [2.8, 0xc09560]
  ]) {
    for (let j = 0; j < 32; j++) {
      const a = (j / 32 - 0.5) * Math.PI,
        b = ((j + 1) / 32 - 0.5) * Math.PI;
      m.face(arch(a, last), arch(b, last), arch(b, d), arch(a, d), col, ink, d === 1.72 ? art.lattice : null);
    }
    last = d;
  }
  const curve = arc(52, (t) => (t - 0.5) * Math.PI);
  const outer = (a) => [fan(end) * Math.sin(a), Y + 10.09 * Math.cos(a), end];
  m.skin([curve.map((a) => arch(a, last)), curve.map(outer)], [0xc6a16b, 0xd2ab7a], ink, false);
  for (const s of SIDES) {
    const p = (t, y) => [s * (w + (fan(end) - w) * t), y, z + (end - z) * t];
    for (let k = 0; k < 6; k++) {
      const a = k / 6,
        b = (k + 1) / 6;
      m.face(p(a, STAGE), p(b, STAGE), p(b, Y), p(a, Y), 0xffffff, ink, art.panel);
    }
    for (const h of [Y - 0.32, Y - 0.17, Y]) m.rod(p(0, h), p(1, h), 0.052, brass);
  }
}

// A vault that flares with the seating fan and then rolls down to
// meet the low roof over the lobby. Keep the lamp bands concentric
// when viewed from the floor, even over the raked rear rows.
function vault({ m, art, box, face }) {
  const base = 3.54;
  const high = (z) => (z < 53 ? 12.9 + (z - 31) * 0.17 : Math.max(14.15, 16.64 - (z - 53) * 0.158));
  const profile = (z, a, offset = 0) => {
    const u = Math.sin(a),
      v = Math.cos(a);
    // The spring line climbs clear of both tiers as the roof flattens.
    const spring = Math.min(13.96, base + Math.max(0, z - 42) * 0.63);
    return [(fan(z) - offset) * u, spring + (high(z) - spring - offset) * v, z];
  };
  const section = (z, d = 0, n = 60) => arc(n, (t) => profile(z, (t - 0.5) * Math.PI, d));
  m.cap(section(31.54), 0x96694b);
  box(-12, 31.44, 12, 31.55, 0, base, 0x582e20);
  const stops = [31.48, 33, 36, 38.5, 41, 43.6, 46.2, 48.8, 51, 53, 55.6, 58, 61, 64, 67, 69.22, 70.85];
  m.skin(
    stops.map((z) => section(z)),
    [
      0x835938, 0xdba971, 0xefd098, 0xe3bb84, 0xeac391, 0xd6ae7d, 0xe6bd87, 0xc59f74, 0xe6c391, 0xb89777, 0xc29b6b, 0xb0926e,
      0xb3916e, 0xa3896e, 0x937863, 0x997b5e, 0x917462
    ],
    ink,
    false
  );
  for (const s of SIDES) {
    const side = stops.map((z) => profile(z, (s * Math.PI) / 2));
    m.skin([side, side.map(([x, , z]) => [x, base - 0.01, z])], [0xb59470, 0x746459], ink, false);
  }
  for (const z of [36, 41, 46.2, 51.6, 57, 62.4, 67.8]) {
    const n = Math.round((fan(z) + high(z) - base) * 2.33);
    for (const s of SIDES) {
      // Pale green scotia between the brass and cream mouldings.
      const a = z + s * 0.335;
      const path = [
        [0, 0.112],
        [0.063, 0.167],
        [0.11, 0.186],
        [0.23, 0.096],
        [0.39, 0.075],
        [0.43, 0.103],
        [0.56, 0.08],
        [0.61, 0.012]
      ];
      m.skin(
        path.map(([dx, d]) => section(a + s * dx, d, n)),
        [bronze, brass, ivory, 0xbdad86, 0x80938b, 0xc59f66, 0x8e734f, 0x61503e],
        ink,
        false
      );
    }
    for (let j = 0; j < n; j++) {
      const a = Math.PI * (j / n - 0.5),
        b = Math.PI * ((j + 1) / n - 0.5);
      const P = (d, t) => profile(z + d, t, 0.116);
      m.face(P(-0.34, a), P(0.34, a), P(0.34, b), P(-0.34, b), 0xfff4dd, light, art.light);
    }
  }
  // Slate wainscot on both sides and the inset panels at the spring line.
  for (const s of SIDES) {
    for (const [a, b] of [
      [31, 51],
      [51, 69.6]
    ]) {
      const P = (z, y, d = 0) => [s * (fan(z) - d), y, z];
      m.face(P(a, 0), P(b, 0), P(b, base + 0.02), P(a, base + 0.02), 0x333c40, ink);
      const count = Math.round((b - a) / 1.78);
      for (let j = 0; j < count; j++) {
        const u = a + ((b - a) * j) / count,
          v = a + ((b - a) * (j + 1)) / count;
        m.face(P(u, 0.55, 0.022), P(v, 0.55, 0.022), P(v, 3.27, 0.022), P(u, 3.27, 0.022), 0xffffff, ink, art.slate);
      }
      for (const [y, h, col] of [
        [0.03, 0.24, 0x302623],
        [0.43, 0.55, 0x745038],
        [3.27, 3.39, bronze],
        [3.39, base + 0.08, 0xac9f81]
      ]) {
        m.face(P(a, y, 0.04), P(b, y, 0.04), P(b, h, 0.04), P(a, h, 0.04), col, ink);
      }
    }
    for (const z of [38.5, 43.6, 48.86, 54.3, 59.7, 65.1]) {
      const P = (d, h) => profile(z + d, s * (Math.PI / 2 - h), 0.075);
      m.face(P(-1.46, 0.027), P(1.46, 0.027), P(1.46, 0.136), P(-1.46, 0.136), 0xffe2ad, ink, art.trim);
    }
    for (const z of [39, 47.8, 53, 65]) {
      const P = (d, h, depth = 0.092) => [s * (fan(z + d) - depth), h, z + d];
      m.face(P(-1, 0), P(1, 0), P(1, 2.65), P(-1, 2.65), 0xffffff, ink, art.service);
      for (const side of SIDES) {
        m.rod(P(side, 0), P(side, 2.65), 0.061, 0x633525);
        m.rod(P(0.13 * side, 1.06, 0.136), P(0.87 * side, 1.06, 0.136), 0.033, brass);
      }
      m.rod(P(-1.1, 2.65), P(1.1, 2.65), 0.073, bronze);
      m.rod(P(-0.31, 2.94), P(0.31, 2.94), 0.118, bronze, ink, 4);
      m.rod(P(-0.23, 2.94, 0.169), P(0.23, 2.94, 0.169), 0.08, 0xffd092, light, 4);
    }
    // Shafts at the spring of each arch, in the recess behind the
    // side aisle. At the rear they meet the ends of both gallery rails.
    for (const z of [41, 46.2, 51.6, 57, 62.4, 67.8]) {
      const x = s * (fan(z) - 0.095);
      const top = profile(z, (s * Math.PI) / 2)[1];
      for (const [y, h, w, col] of [
        [0, 0.46, 0.42, bronze],
        [0.46, top - 0.31, 0.246, 0xb2956a],
        [3.27, 3.47, 0.38, brass],
        [top - 0.31, top, 0.42, plaster]
      ]) {
        const d = w * 0.39;
        box(x - d, z - w / 2, x + d, z + w / 2, y, h, col);
      }
    }
  }
  // The laylight is inset between rounded corners. Side trims return
  // vertically to the vault so there is no slit of sky above the rear seats.
  const roof = 14.06,
    W = 8.1,
    z0 = 49.38,
    z1 = 64.13;
  const rim = (pad, y) => {
    const r = 2.05 + pad;
    return [
      [1, z1 - 2.05, 0],
      [-1, z1 - 2.05, 1],
      [-1, z0 + 2.05, 2],
      [1, z0 + 2.05, 3]
    ].flatMap(([s, z, start]) =>
      arc(9, (t) => [
        s * (W - 2.05) + r * Math.cos(((start + t) * Math.PI) / 2),
        y,
        z + r * Math.sin(((start + t) * Math.PI) / 2)
      ])
    );
  };
  m.skin(
    [
      rim(0, roof + 0.11),
      rim(0.12, roof - 0.08),
      rim(0.34, roof - 0.11),
      rim(0.66, roof + 0.09),
      rim(0.71, roof + 0.15),
      rim(0.77, roof + 2.68)
    ],
    [0x352623, brass, 0x835432, ivory, 0x79644d, 0x746453],
    ink
  );
  const edge = rim(0.28, roof - 0.112);
  for (let i = 0; i < edge.length; i++) {
    const [x, y, z] = edge[i],
      [X, , Z] = edge[(i + 1) % edge.length];
    const n = Math.round(Math.hypot(x - X, z - Z) / 0.35);
    for (let k = 0; k < n; k++) {
      const a = x + ((X - x) * k) / n,
        b = z + ((Z - z) * k) / n;
      m.rod([a, y - 0.08, b], [a, y + 0.028, b], 0.104, 0xfff5cd, glow, 7, 0.129);
    }
  }
  const baseShape = rim(0, roof + 0.058);
  m.cap(baseShape, 0x8b9b99);
  const dx = (2 * W) / 6,
    dz = (z1 - z0) / 8;
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 6; i++) {
      const x = -W + i * dx,
        z = z0 + j * dz;
      const y = roof + 0.038;
      // Clip the four extreme panes to the curve.
      if ((j === 0 || j === 7) && (i === 0 || i === 5)) continue;
      m.face([x, y, z], [x + dx, y, z], [x + dx, y, z + dz], [x, y, z + dz], j % 3 === 1 ? 0xeddfb9 : 0xc0dcf0, ink, art.glass);
      if (i < 5) box(x + dx - 0.043, z, x + dx + 0.043, z + dz, roof - 0.075, roof + 0.05, 0x362823);
      if (j < 7) box(x, z + dz - 0.044, x + dx, z + dz + 0.044, roof - 0.06, roof + 0.05, 0x392e27);
    }
  face(-0.68, 13.52, 0.68, 14.88, 48.46, art.seal);
  // Above the high rear rows, ease out of the arch into a flatter lid.
  box(-WALL, 69.67, WALL, 69.96, 13.98, 15, 0x836248);
}

function stage(hall) {
  const { m, art, box } = hall;
  const n = 32,
    w = stageWidth;
  for (let i = 0; i < n; i++) {
    const x = w * ((2 * i) / n - 1),
      X = x + (2 * w) / n;
    m.face(
      [x, STAGE, lip(x)],
      [X, STAGE, lip(X)],
      [X, STAGE, 31.5],
      [x, STAGE, 31.5],
      0xffffff,
      ink,
      slice(art.parquet, i / n, (i + 1) / n)
    );
    const wall = (a, b, col) => m.face([x, a, lip(x)], [X, a, lip(X)], [X, b, lip(X)], [x, b, lip(x)], col, ink);
    wall(0, 0.12, 0x36201b);
    wall(0.12, 0.97, 0x784331);
    wall(0.97, 1.03, brass);
    wall(1.03, STAGE, 0x64351a);
    m.rod([x, 0.17, lip(x)], [x, 0.94, lip(x)], 0.023, bronze, ink, 4);
  }
  for (const s of SIDES) box(s * w - 0.022, 31.5, s * w + 0.022, lip(w), 0, STAGE, 0x643626);
  // Grand piano. The lid and prop open toward the house. Ivory naturals
  // and groups of two and three black keys along the curved rim.
  const y = STAGE;
  const outline = [
    [-4.52, 35.55],
    [-2.56, 35.55],
    [-2.24, 35.61],
    [-2.06, 35.77],
    [-2.01, 36],
    [-2.07, 36.24],
    [-2.26, 36.43],
    [-2.65, 36.52],
    [-2.91, 36.54],
    [-3.29, 36.71],
    [-3.64, 37.01],
    [-3.97, 37.09],
    [-4.52, 37.09]
  ];
  const shape = (h, rake = 0) => outline.map(([x, z]) => [x, y + h + (z - 35.55) * rake, z]);
  m.skin([shape(0.65), shape(0.68), shape(0.959), shape(0.986)], [0x423731, 0x0c090a, 0x1a1414, 0x54433a], ink);
  m.cap(shape(0.956), 0xbe8048, ink);
  m.skin([shape(0.984, 0.484), shape(1.03, 0.484)], [0x080606, 0x756252], ink);
  m.cap(shape(1.03, 0.484), 0x1b1819, ink);
  m.cap(shape(0.984, 0.484), 0x251e1c, ink);
  for (let i = 0; i < 9; i++)
    m.rod([-4.32, y + 0.96, 35.71 + i * 0.138], [-2.22 - 0.17 * i, y + 0.96, 35.75 + i * 0.093], 0.014, brass);
  m.rod([-3.77, y + 0.91, 36.71], [-4.1, y + 1.62, 36.85], 0.024, ebony);
  for (const [x, z] of [
    [-4.39, 35.7],
    [-4.39, 36.97],
    [-2.32, 36]
  ]) {
    m.rod([x, y, z], [x, y + 0.7, z], 0.054, ebony, ink, 6, 0.086);
    m.rod([x, y, z], [x, y + 0.068, z], 0.081, brass);
  }
  drawPiano(hall);
  box(-5.51, 35.88, -5.08, 36.82, y + 0.345, y + 0.445, ebony);
  for (const x of [-5.45, -5.14])
    for (const z of [35.95, 36.75]) box(x - 0.032, z - 0.032, x + 0.032, z + 0.032, y, y + 0.4, ebony);
}

function seating({ m, art, box, face }) {
  // Dark out the floor under the chairs and leave patterned carpet at
  // the aisles. The front rail and the seat rows share the same bow.
  const N = 32;
  const xs = arc(N, (t) => (2 * t - 1) * WALL);
  const line = (z, h) => xs.map((x) => [x, h, z - bend(x)]);
  function band(z, y, Z, Y, colour, tile) {
    const low = line(z, y),
      high = line(Z, Y);
    for (let i = 0; i < N; i++) m.face(low[i], low[i + 1], high[i + 1], high[i], colour, ink, tile);
  }
  for (let j = 0; j < 14; j++)
    for (let i = 0; i < 16; i++) {
      const x = i * 2.7 - WALL,
        z = 31.15 + 2.7 * j,
        end = Math.min(LANDING, z + 2.7);
      m.face([x, 0, z], [x + 2.7, 0, z], [x + 2.7, 0, end], [x, 0, end], 0xe4d7b7, ink, art.carpet);
    }
  for (const t of tiers) {
    if (t.rise) {
      const y = frontHeight(t);
      // Cantilever, curved fascia, brass cap and slim tubular rail.
      m.skin(
        [
          line(t.front + 0.54, y - 0.48),
          line(t.front, y - 0.41),
          line(t.front - 0.064, y - 0.21),
          line(t.front - 0.082, y + 0.15),
          line(t.front, y + 0.264),
          line(t.front + 0.23, y + 0.264),
          line(t.front + 0.23, y)
        ],
        [0x452520, bronze, ivory, 0xb4865c, ivory, 0x655452, 0x34221f],
        ink,
        false
      );
      for (let i = 0; i < N; i++) {
        const x = xs[i],
          X = xs[i + 1];
        const p = (a, h) => [a, y + h, t.front - bend(a) + 0.085];
        m.rod(p(x, 0.26), p(x, 0.93), 0.03, 0x53463d);
        m.rod(p(x, 0.93), p(X, 0.93), 0.033, 0x957957);
        m.rod(p(x, 0.58), p(X, 0.58), 0.016, bronze);
        m.rod(p(x, -0.36), p(X, -0.36), 0.044, brass);
      }
      const steps = t.rise > 0.25 ? 2 : 1;
      const pitch = t.pitch / steps;
      let h = y,
        a = t.front + 0.165;
      for (let j = 0; j < (t.count - 1) * steps; j++) {
        const z = t.first + (j + 0.5) * pitch,
          H = y + ((j + 1) * t.rise) / steps;
        band(a, h, z, h, 0xd5c0bd, art.carpet);
        band(z, h, z, H, 0x542127);
        band(z, H, z + 0.038, H, 0xad8259);
        a = z + 0.038;
        h = H;
      }
      const last = line(a, h);
      const ceiling = t.back === MEZZ ? LANDING : 70.66;
      for (let i = 0; i < N; i++) {
        const x = xs[i],
          X = xs[i + 1];
        m.face(last[i], last[i + 1], [X, h, ceiling], [x, h, ceiling], 0xa58482, ink, art.carpet);
      }
      const start = t.first + pitch * 0.25;
      m.skin(
        [line(t.front + 0.32, y - 0.48), line(start, y - 0.48), line(a, h - 0.48), xs.map((x) => [x, h - 0.48, ceiling])],
        [0x624336, 0xc3a87e, 0xaf8769, 0x674438],
        ink,
        false
      );
      // Recessed coffers on the soffit. The red carpet above stays
      // clear of the underside even over the level front promenade.
      for (const z of [t.front + 0.7, start, start + 2.4, start + 4.8]) {
        const H = y - 0.48 + (Math.max(0, z - start) * (h - y)) / (a - start);
        band(z - 0.08, H - 0.02, z + 0.08, H - 0.077, 0x835338);
        band(z + 0.08, H - 0.077, z + 0.1, H + 0.079, 0xb48854);
      }
      for (const x of [-16, -10.6, -5.42, 0, 5.42, 10.6, 16]) {
        const z = t.front - bend(x) + 1.22;
        bowl(m, x, y - 0.66, z, y - 0.1, 0.25);
      }
    }
    // Inset shadows help the chair feet read on the carpet without
    // adding a thousand shadow casters to the outdoor sun pass.
    for (let i = 0; i < t.count; i++)
      for (const [a, b] of sections(t, i)) {
        const y = rowHeight(t, i) + 0.009,
          z = rowZ(t, i);
        const p = (x, d) => [x, y, z - bend(x) + d];
        for (let j = 0; j < 4; j++) {
          const x = a + ((b - a) * j) / 4,
            X = x + (b - a) / 4;
          m.face(p(x, -0.23), p(X, -0.23), p(X, 0.224), p(x, 0.224), 0x311a22, ink);
        }
        for (const x of [a, b]) {
          const X = x + (x === a ? 0.014 : -0.014);
          box(Math.min(x, X), z - bend(x) - 0.094, Math.max(x, X), z - bend(x) + 0.018, y + 0.156, y + 0.202, 0xffbc62, glow);
        }
      }
  }
  // Mezzanine and upper landing close off behind the audience.
  box(-11, LANDING, 11, LANDING + 0.16, MEZZ - 0.48, BALCONY - 0.44, 0x724331);
  for (const x of [-8, -4, 0, 4, 8]) {
    face(x - 1.8, MEZZ + 0.21, x + 1.8, BALCONY - 1.12, LANDING - 0.013, art.panel);
    bowl(m, x, BALCONY - 1.52, 66.16, BALCONY - 0.16, 0.315);
  }
  for (const s of SIDES) {
    const x = s * WING,
      X = s * WALL;
    m.face([x, 0, LANDING], [X, 0, LANDING], [X, 14, LANDING], [x, 14, LANDING], 0x74604f);
    m.face(
      [s * 11, BALCONY - 0.52, LANDING],
      [x, BALCONY - 0.52, LANDING],
      [x, BALCONY + 0.57, LANDING],
      [s * 11, BALCONY + 0.57, LANDING],
      0x815d42
    );
    m.rod([s * 11, BALCONY + 0.87, LANDING], [x, BALCONY + 0.87, LANDING], 0.04, brass);
    for (const a of [11, 13, 15, 17]) m.rod([s * a, BALCONY, LANDING], [s * a, BALCONY + 0.87, LANDING], 0.034, bronze);
  }
}

function stairs({ m, box }) {
  for (const f of flights) {
    const stage = f.top === STAGE,
      w = f.width / 2;
    for (let i = 0; i < f.count; i++) {
      const a = stepZ(f, i),
        b = stepZ(f, i + 1),
        h = stepHeight(f, i);
      const z = Math.min(a, b),
        Z = Math.max(a, b);
      box(f.x - w, z, f.x + w, Z, stage ? 0 : h - 0.49, h - 0.025, stage ? 0x794225 : 0x906f59);
      box(f.x - w, z, f.x + w, Z, h - 0.025, h, stage ? 0xe2b274 : 0xd2ba99);
      if (!stage) {
        box(f.x - 1, z, f.x + 1, Z, h, h + 0.009, 0x822c39);
        box(f.x - 1, a - 0.018, f.x + 1, a + 0.018, h - 0.044, h + 0.02, brass);
      }
    }
    if (stage) continue;
    for (const s of SIDES) {
      const p = (d, h) => [f.x + s * (w - 0.074), f.y + (f.top - f.y) * d + h, f.from + (f.to - f.from) * d];
      m.rod(p(0, 1.02), p(1, 1.02), 0.063, 0x854426);
      m.rod(p(0, 0.78), p(1, 0.78), 0.028, brass);
      for (let i = 0; i <= f.count; i += 2) m.rod(p(i / f.count, 0), p(i / f.count, 0.99), 0.034, bronze, ink, 5);
    }
  }
  for (const s of SIDES) {
    const x = 14.12 * s;
    box(x - 0.067, LANDING, x + 0.067, RETURN, 0, BALCONY + 1.06, 0xb18c6a);
    const t = 11.08 * s;
    box(t - 0.073, LANDING, t + 0.073, RETURN, MEZZ - 0.48, BALCONY + 0.37, 0xab886a);
    // Continue the brass gallery rail around the stairwell. The stair
    // handrail below slopes away from this level edge.
    m.rod([t, BALCONY + 0.94, LANDING], [t, BALCONY + 0.94, RETURN], 0.044, brass);
    m.rod([t, BALCONY + 0.61, LANDING], [t, BALCONY + 0.61, RETURN], 0.025, bronze);
    for (let i = 0; i <= 10; i++) {
      const z = LANDING + (i * (RETURN - LANDING)) / 10;
      m.rod([t, BALCONY + 0.37, z], [t, BALCONY + 0.94, z], 0.036, bronze, ink, 6);
    }
    box(Math.min(x, s * WING), LANDING, Math.max(x, s * WING), LANDING + 0.1, 0, MEZZ - 0.1, 0xaa8964);
  }
}

function lobby({ m, art, box, face }) {
  const exit = art.label('EXIT', 152),
    mezz = art.label('MEZZANINE'),
    up = art.label('BALCONY');
  const house = art.label('HILL  AUDITORIUM', 470, 88);
  function plaque(x, y, z, width, tile, side = 1) {
    width *= side;
    face(x - width / 2, y - 0.215, x + width / 2, y + 0.215, z, tile);
  }
  const panel = (x, z, X, Z, y, Y, col) => m.face([x, y, z], [X, y, Z], [X, Y, Z], [x, Y, z], col, ink);
  const centres = [-12.44, -5.43, 0, 5.43, 12.44];
  function wall(z, bays, w, width, head, h, inside) {
    let last = -w;
    const d = inside ? 1 : -1;
    for (const [i, x] of [...bays].sort((a, b) => a - b).entries()) {
      const a = x - width / 2,
        b = x + width / 2;
      const fill = (u, v) => {
        if (v <= u) return;
        box(u, z - 0.228, v, z, 0, h, ivory);
        box(u, z - 0.26, v, z + 0.026, 0, 0.32, 0x978877);
        box(u, z - 0.24, v, z + 0.015, 0.32, 0.403, bronze);
      };
      fill(last, a);
      last = b;
      box(a, z - 0.23, b, z, head, h, ivory);
      for (const s of SIDES) {
        const u = x + s * (width / 2 + 0.094);
        box(u - 0.094, z - 0.35, u + 0.094, z + 0.084, 0, head + 0.2, 0x693821);
        const t = u + s * 0.61;
        if (Math.abs(t) < w - 0.16) {
          box(t - 0.235, z - 0.267, t + 0.235, z + 0.046, 0.58, 3.67, 0x995138);
          const az = inside ? z + 0.088 : z - 0.292;
          bowl(m, t, 2.09, az, 2.22, 0.192);
        }
        // Paired inner leaves stand open toward the auditorium. Their
        // round windows distinguish the lobby from the public entrance.
        if (inside) {
          const p = (u, h) => [x + s * 1.213, h, z - 0.02 - u * 1.19];
          m.face(p(0, 0), p(1, 0), p(1, 2.93), p(0, 2.93), 0xffffff, ink, art.door);
          m.rod(p(0.07, 1), p(0.93, 1), 0.042, brass);
          m.rod(p(1, 0), p(1, 2.93), 0.041, bronze);
        }
      }
      box(a - 0.18, z - 0.34, b + 0.18, z + 0.088, head, head + 0.214, 0x663624);
      box(a, z - 0.262, b, z + 0.066, head + 0.214, head + 0.876, 0x884c39);
      const label = inside ? (i === 2 ? house : art.label('DOOR  ' + (i + 1), 272)) : exit;
      plaque(x, head + 0.525, z + (d > 0 ? 0.074 : -0.274), inside ? (i === 2 ? 2.36 : 1.48) : 0.764, label, d);
      if (inside) plaque(x, head + 0.52, z - 0.28, 0.8, exit, -1);
    }
    if (last < w) box(last, z - 0.23, w, z, 0, h, ivory);
    box(-w, z - 0.34, w, z + 0.057, h - 0.12, h, 0xac8f6a);
  }
  wall(LOBBY, centres, 14.1, 2.45, 3.05, 4.03, true);
  wall(FRONT - 0.69, BAYS, WING, DOOR, HEAD, 4.03, false);
  for (const x of BAYS) {
    for (const s of SIDES) {
      const a = x + (s * DOOR) / 2;
      box(a - 0.018, FRONT - 0.71, a + 0.018, FRONT - 0.03, 0, HEAD, 0x6c381f);
    }
    box(x - DOOR / 2, FRONT - 0.74, x + DOOR / 2, FRONT, HEAD, HEAD + 0.13, 0x562e21);
  }
  m.face([-WING, 0, FRONT], [WING, 0, FRONT], [WING, 0, LANDING], [-WING, 0, LANDING], 0xffffff, ink, art.terrazzo);
  box(-14.04, LANDING, 14.04, LOBBY, 3.96, 5.21, 0x947760);
  panel(-WING, LANDING, WING, LANDING, 4.82, 5.22, 0x906141);
  for (const s of SIDES) {
    const a = s * WING;
    panel(a - s * 0.11, LANDING, a - s * 0.11, FRONT, 0, 14.23, 0xc9ae89);
    const x = s * 10.15;
    box(x - 0.85, 72.04, x + 0.85, 72.6, 0.36, 0.44, 0x8a4b28);
    for (const dx of [-0.61, 0.61]) box(x + dx - 0.062, 72.1, x + dx + 0.062, 72.55, 0, 0.372, 0x512f1e);
    const landing = s * 12.62, z = RETURN - 0.46;
    box(landing - 1.12, z - 0.06, landing + 1.12, z + 0.06, BALCONY + 2.25, BALCONY + 2.75, 0x63341e);
    plaque(landing, BALCONY + 2.5, z + 0.071, 2.12, mezz);
    plaque(landing, BALCONY + 2.5, z - 0.071, 2.12, up, -1);
    for (const dx of [-0.83, 0.83]) m.rod([landing + dx, BALCONY + 2.75, z], [landing + dx, 14.03, z], 0.021, bronze);
    plaque(15.56 * s, 3.3, RETURN + 0.06, 2.12, mezz);
    box(15.56 * s - 1.22, RETURN - 0.1, 15.56 * s + 1.22, RETURN, 3.03, 3.58, 0x63341e);
    plaque(12.6 * s, MEZZ + 2.91, LANDING + 0.63, 1.94, up, -1);
    box(12.6 * s - 1.09, LANDING + 0.64, 12.6 * s + 1.09, LANDING + 0.76, MEZZ + 2.65, MEZZ + 3.14, 0x63341e);
    plaque(15.56 * s, MEZZ + 2.91, LANDING + 0.63, 2.16, art.label('MAIN FLOOR'), -1);
    box(15.56 * s - 1.16, LANDING + 0.64, 15.56 * s + 1.16, LANDING + 0.76, MEZZ + 2.65, MEZZ + 3.14, 0x63341e);
    plaque(15.56 * s, MEZZ + 2.91, LANDING + 0.77, 2.16, mezz);
    for (const t of [12.6, 15.56])
      for (const dx of [-0.86, 0.86]) {
        const u = t * s + dx;
        m.rod([u, MEZZ + 3.14, LANDING + 0.69], [u, BALCONY - 0.36, LANDING + 0.69], 0.018, bronze);
      }
    panel(14 * s, LOBBY, 14 * s, RETURN, 0, 4.21, 0xc19877);
    panel(11 * s, LOBBY, 11 * s, RETURN, 5.14, BALCONY + 0.36, 0x996754);
    panel(14.1 * s, RETURN, a, RETURN, MEZZ, BALCONY + 0.43, 0xb9986d);
    m.rod([14.1 * s, BALCONY + 0.95, RETURN], [a, BALCONY + 0.95, RETURN], 0.055, bronze);
    for (const j of [14.21, 15.14, 16.07, 16.98])
      m.rod([s * j, BALCONY + 0.42, RETURN], [s * j, BALCONY + 0.95, RETURN], 0.03, brass);
  }
  const arch = (x, h) => arc(22, (t) => [x, 3.97 + h + 1.115 * (1 - (2 * t - 1) ** 2), LOBBY + t * (FRONT - LOBBY)]);
  m.skin(
    arc(12, (t) => arch(-14.03 + t * 28.06, 0)),
    0xe1ceb3,
    ink,
    false
  );
  for (let i = -2; i <= 2; i++) {
    const x = 6.22 * i;
    bowl(m, x, 3.56, 76.14, 5.17, 0.492);
  }
  for (const x of [-14, -9.33, -3.11, 3.11, 9.33, 14]) {
    const profile = [
      [-0.297, 0],
      [-0.263, -0.15],
      [-0.192, -0.177],
      [-0.15, -0.176],
      [0.15, -0.176],
      [0.192, -0.177],
      [0.263, -0.15],
      [0.297, 0]
    ];
    m.skin(
      profile.map(([u, d]) => arch(x + u, d)),
      [bronze, plaster, brass, 0x82533d, 0x845440, brass, plaster, bronze],
      ink,
      false
    );
  }
  // Balcony promenade, over the entrance hall.
  box(-WING, LANDING, WING, 80.93, 14.03, 14.22, 0xc8af8a);
  box(-WING, 80.49, WING, 80.84, 12.68, 14.09, 0xb6916a);
  box(-WING, 80.41, WING, 80.95, BALCONY - 0.45, 14.11, 0x8c604c);
  for (const [w, z, Z] of [
    [11, LANDING, RETURN],
    [WING, RETURN, 80.79]
  ]) {
    box(-w, z, w, Z, BALCONY - 0.46, BALCONY - 0.012, 0xa98564);
    const nx = Math.ceil(w),
      nz = Math.ceil((Z - z) / 2);
    for (let i = 0; i < nx; ++i)
      for (let j = 0; j < nz; ++j) {
        const x = -w + (i * 2 * w) / nx,
          X = x + (2 * w) / nx,
          a = z + (j * (Z - z)) / nz,
          b = a + (Z - z) / nz;
        m.face([x, BALCONY, b], [X, BALCONY, b], [X, BALCONY, a], [x, BALCONY, a], 0xb49782, ink, art.carpet);
      }
  }
  for (const x of BAYS) {
    face(x + 1.71, BALCONY + 0.29, x - 1.71, BALCONY + 2.69, 80.39, art.panel);
    if (Math.abs(x) < 10) bowl(m, x, BALCONY + 2.68, 75, 14.08, 0.3);
  }
}

// Yield between batches as someone crosses the plaza. Nothing is
// attached to the scene until the last batch, so the hall never fills
// in piecemeal through the glass in an open door.
export function* prepareHill() {
  const m = metalwork(),
    art = hillArt();
  const hall = {
    spans: [],
    m,
    art,
    box: (x, z, X, Z, y, Y, col) => m.box(X - x, Y - y, Z - z, (x + X) / 2, (y + Y) / 2, (z + Z) / 2, col),
    face: (x, y, X, Y, z, tile) => m.face([x, y, z], [X, y, z], [X, Y, z], [x, Y, z], 0xffffff, ink, tile)
  };
  for (const part of [vault, organ, stage, seating, lobby, stairs]) {
    yield;
    part(hall);
  }
  yield;
  // Spread the large typed-array copies, normals, and baked light
  // across separate approach frames. Seats are a small shared mesh.
  const geometry = m.geometry({ normals: false });
  yield;
  geometry.computeVertexNormals();
  yield;
  finish(geometry);
  yield;
  return { geometry, map: art.map, spans: hall.spans };
}

export function furnishHill(group, { geometry, map, spans }) {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, map, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(CENTRE, FLOOR, 0);
  mesh.name = 'Hill Auditorium';
  mesh.userData.terrain = 'set';
  group.add(mesh);
  const seats = chairs(group, mat);
  group.updateMatrixWorld(true);
  // buildWalkIns drops a near group by disposing its geometries. The
  // two draws share these resources, all private to this visit.
  mesh.geometry.addEventListener('dispose', () => {
    mat.map.dispose();
    mat.dispose();
    seats.dispose();
  });
  return pianoAction(geometry, spans);
}
