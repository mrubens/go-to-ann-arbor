// A single near mesh for the foyer, stairs, castings and playing
// cabin. The carving and brass read by the light of the building,
// while the upper chamber opens to the sky on all four sides.
import * as THREE from 'three/webgpu';
import { attribute, texture, smoothstep, vec3, mix } from 'three/tsl';
import { cityUniforms } from './tsl-materials.js';
import { uploadOnce } from './device-tier.js';
import { metalwork } from './metalwork.js';
import { actionFor } from './burton-keys.js';
import { artwork } from './burton-lettering.js';
import { hangBells, playingCabin, farBells } from './burton-cage.js';
import { PORTS, SILL, PIER } from './burton-shell.js';
import {
  X,
  Z,
  FLOOR,
  WALL,
  ENTRY,
  WIDTH,
  HEAD,
  EIGHT,
  NINE,
  BELFRY,
  EAVES,
  FOOT,
  TURN,
  NORTH,
  DIVIDER,
  SOUTH,
  doors,
  stairs,
  platforms,
  UPPER,
  liftWall,
  RISE
} from './burton-site.js';

const brass = 0xd49d55,
  bronze = 0x84623c,
  dark = 0x382a1f,
  nickel = 0xb3b6b2,
  iron = 0x423d38;
const shade = { kind: 1 },
  bulb = { kind: 2 },
  patina = { kind: 5 };
function draw(m, art) {
  function box(x, z, w, d, a, b, c, f) {
    m.box(Math.abs(w - x), b - a, Math.abs(d - z), (x + w) / 2, (a + b) / 2, (z + d) / 2, c, f);
  }
  function plate(x, y, z, nx, nz, w, h, uv, c = 0xffffff, f = shade) {
    const p = (s, t) => [x + (s * nz * w) / 2, y + (t * h) / 2, z - (s * nx * w) / 2];
    m.face(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), c, f, uv);
  }
  function pole(x, z, a, b, r, c, f, n = 8) {
    m.rod([x, a, z], [x, b, z], r, c, f, n);
  }
  return { m, art, box, plate, pole, spans: [] };
}

function lobby({ m, box, plate, pole, art }) {
  // A compass inlay and bands of dark stone line the entry axis.
  const inlay = 0x95774e;
  box(-ENTRY, -ENTRY, ENTRY, ENTRY, -0.048, -0.014, 0x99846b);
  for (let i = -5; i < 5; i++)
    for (let k = -5; k < 5; k++) {
      const v = 1.15;
      box(
        i * v + 0.003,
        k * v + 0.003,
        (i + 1) * v - 0.003,
        (k + 1) * v - 0.003,
        -0.02,
        0,
        [0xcbbba3, 0xd3c3af, 0xc9b8a3, 0xd4c5b1][(i * i + 3 * k + i * k + 35) & 3]
      );
    }
  for (const p of [5.45, 5.39, 4.83]) {
    for (const s of [-1, 1]) {
      box(s * p - 0.015, -p, s * p + 0.015, p, 0, 0.005, inlay);
      box(-p, s * p - 0.015, p, s * p + 0.015, 0, 0.005, inlay);
    }
  }
  const x = 0.39;
  for (let i = 0; i < 64; i++) {
    const a = (i * Math.PI) / 32,
      b = a + Math.PI / 32;
    const P = (r, theta, y = 0.009) => [x + Math.cos(theta) * r, y, Math.sin(theta) * r];
    m.face(P(1.69, a), P(1.69, b), P(1.74, b), P(1.74, a), brass);
    m.face(P(1.47, a), P(1.47, b), P(1.68, b), P(1.68, a), 0x5a4739);
    m.triangle(P(0, 0), P(1.466, b), P(1.466, a), 0xe2d2b5);
    if (i % 4 === 0) {
      const r = i % 16 === 0 ? 1.424 : i % 8 === 0 ? 1.04 : 0.67;
      m.triangle(P(0.31, a - 0.26, 0.014), P(0.19, a, 0.014), P(r, a, 0.014), 0x987448);
      m.triangle(P(0.19, a, 0.014), P(0.31, a + 0.26, 0.014), P(r, a, 0.014), 0x48372c);
    }
  }
  pole(x, 0, 0.008, 0.019, 0.285, brass, shade, 20);
  pole(x, 0, 0.019, 0.027, 0.225, 0x39332c, shade, 20);

  // Golden travertine walls. Each trim stops at the door rather
  // than extending the baseboard or dado across the threshold.
  const sides = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0]
  ];
  for (const [i, [nx, nz]] of sides.entries()) {
    const spans =
      i < 2
        ? [
            [-WALL, -WIDTH / 2, 0],
            [WIDTH / 2, WALL, 0],
            [-WIDTH / 2, WIDTH / 2, HEAD]
          ]
        : [[-WALL, WALL, 0]];
    for (const [a, b, y] of spans) {
      const strip = (h, k, r, c) =>
        box(
          nx * (WALL + 0.006) + nz * a,
          nz * (WALL + 0.006) - nx * a,
          nx * (WALL - r) + nz * b,
          nz * (WALL - r) - nx * b,
          h,
          k,
          c
        );
      strip(y, 4.19, 0.022, 0xe0cdae);
      if (y === 0) {
        strip(0, 1.13, 0.038, 0xa08568);
        strip(0, 0.21, 0.071, 0x483429);
        strip(0.19, 0.232, 0.08, brass);
        strip(1.02, 1.1, 0.081, 0x675444);
        strip(1.105, 1.129, 0.08, brass);
      }
      strip(3.71, 3.86, 0.08, 0xb39571);
      strip(3.86, 3.92, 0.12, brass);
      strip(3.92, 4.16, 0.19, 0xe2ceb3);
    }
    for (const s of [-1, 1]) {
      const u = s * 3.46;
      const face = (r) => [nx * r + nz * u, nz * r - nx * u];
      if (i === 2 || i === 3) {
        const [a, b] = face(WALL - 0.079);
        m.box(nx ? 0.09 : 2.48, 1.55, nx ? 2.48 : 0.09, a, 2.151, b, bronze);
        const [x, z] = face(WALL - 0.13);
        plate(
          x,
          2.151,
          z,
          -nx,
          -nz,
          2.39,
          1.46,
          i === 3 ? (s > 0 ? art.gift : art.dedication) : s > 0 ? art.chamber : art.instrument
        );
      } else {
        // Paired sconces in stepped bronze shoes.
        const [x, z] = face(WALL - 0.22);
        pole(x, z, 1.53, 1.78, 0.183, bronze, patina);
        pole(x, z, 1.74, 1.812, 0.195, brass, patina);
        pole(x, z, 1.812, 2.77, 0.138, 0xffe2a9, bulb);
        pole(x, z, 2.77, 2.846, 0.182, brass, patina);
        pole(x, z, 2.846, 2.964, 0.129, bronze);
      }
    }
    if (i < 2) {
      plate(nx * (WALL - 0.033), 3.21, nz * (WALL - 0.033), -nx, -nz, 2.85, 0.551, art.front);
      plate(nx * (ENTRY + 0.026), 3.61, nz * (ENTRY + 0.026), nx, nz, 3.48, 0.637, art.front);
    }
  }
  // Suspended stepped glass fixture.
  box(-WALL, -WALL, WALL, WALL, 4.142, 4.27, 0xdcc5a1);
  for (const s of [-1, 1]) for (const t of [-1, 1]) pole(s * 0.737 + x, t * 0.737, 3.759, 4.154, 0.024, bronze);
  for (let i = 0; i < 3; i++) {
    const h = 3.78 - i * 0.12,
      w = 0.975 - i * 0.163;
    box(x - w, -w, x + w, w, h, h + 0.055, bronze);
    box(x - w + 0.05, -w + 0.05, x + w - 0.05, w - 0.05, h - 0.109, h, 0xffecc5, bulb);
  }
}

function elevator({ box, plate, m, art }, h, i) {
  const v = liftWall;
  const rect = (a, b, z, w, y, Y, c, f) => box(v + a, z, v + b, w, h + y, h + Y, c, f);
  rect(-0.22, 0, -1.71, 1.71, 0, 3.43, 0x3f3831);
  for (const s of [-1, 1]) {
    rect(-0.04, 0.103, s * 1.146, s * 1.53, 0, 3.13, bronze, patina);
    rect(0.103, 0.139, s * 1.153, s * 1.213, 0, 3.13, brass);
    rect(0.103, 0.139, s * 1.41, s * 1.494, 0, 3.13, dark);
    rect(0.001, 0.01, s * 0.012, s * 1.14, 0, 2.426, 0x85694c, patina);
    for (let k = 0; k < 3; k++) {
      const u = s * (0.062 + k * 0.079);
      rect(0.01, 0.019, u, u + 0.022, 0, 2.365, brass, patina);
    }
    rect(0.01, 0.025, s * 0.434, s * 0.477, 0.34, 2.012, brass);
  }
  rect(0, 0.102, -1.53, 1.53, 2.426, 3.119, bronze);
  rect(0, 0.161, -1.71, 1.71, 3.119, 3.204, brass);
  rect(0, 0.15, -1.62, 1.62, 3.204, 3.29, dark);
  rect(-0.1, 0.19, -1.51, 1.51, 0, 0.034, nickel);
  plate(v + 0.114, h + 2.765, 0, 1, 0, 2.065, 0.531, art.arrows[i ? 2 : 3]);
  plate(v + 0.14, h + 2.758, 1.337, 1, 0, 0.248, 0.321, art.digits[i]);
  rect(0.056, 0.145, -1.386, -1.23, 1.009, 1.293, dark);
  m.rod([v + 0.146, h + 1.151, -1.31], [v + 0.17, h + 1.151, -1.31], 0.046, 0xffce75, bulb, 14);
}

function access(t) {
  const { m, box, art, plate } = t;
  elevator(t, 0, 0);
  // Eighth-floor landing.
  box(-WALL, -WALL, WALL, WALL, EIGHT - 0.19, EIGHT, 0xb3a393);
  box(TURN, NORTH, WALL, SOUTH, NINE - 0.146, NINE, 0xb8ada1);
  box(FOOT, DIVIDER, TURN, SOUTH, EIGHT, NINE - 0.103, 0xc2b8aa);
  box(TURN, NORTH, WALL, SOUTH, EIGHT, NINE - 0.134, 0xc8b59d);
  box(-WALL + 0.047, -WALL + 0.017, WALL - 0.047, -WALL + 0.043, EIGHT, BELFRY - 0.21, 0xdccaba);
  elevator(t, EIGHT, 1);
  plate(WALL - 0.042, NINE + 1.84, 0, -1, 0, 0.626, 0.724, art.digits[2]);
  plate(WALL - 0.042, NINE + 1.075, 0, -1, 0, 1.94, 0.596, art.arrows[1]);
  plate(-WALL + 0.036, BELFRY + 1.507, 1.37, 1, 0, 0.352, 0.42, art.digits[3]);
  // The landing shares the Art Deco lighting of the lobby.
  for (const z of [-2.62, 2.62]) {
    box(liftWall - 0.28, z - 0.14, liftWall - 0.07, z + 0.14, EIGHT + 1.64, EIGHT + 2.715, bronze);
    box(liftWall - 0.068, z - 0.098, liftWall + 0.016, z + 0.098, EIGHT + 1.7, EIGHT + 2.65, 0xffdea4, bulb);
  }
  box(-0.06, -0.55, 1.3, 0.55, BELFRY - 0.281, BELFRY - 0.198, iron);
  box(-0.007, -0.504, 1.252, 0.504, BELFRY - 0.338, BELFRY - 0.281, 0xffdfb1, bulb);
  for (const { start, end, z, far, y, steps } of stairs) {
    const dir = Math.sign(end - start);
    for (const [a, , w, , top] of steps) {
      const front = dir > 0 ? a : w;
      box(a, z, w, far, y - 0.049, top, 0xb1a392);
      box(front - 0.042, z, front + 0.054, far, top - 0.035, top + 0.007, 0x615744);
      box(front - 0.014, z, front + 0.019, far, top + 0.007, top + 0.012, 0xdecba1);
    }
    for (const edge of [z + 0.052, far - 0.052]) {
      const rise = RISE * steps.length;
      const point = (i, l) => [start + (end - start) * i, y + RISE + rise * i + l, edge];
      for (let j = 0; j <= 8; j++) {
        m.rod(point(j / 8, -0.127), point(j / 8, 0.81), 0.028, iron, shade, 6);
      }
      m.rod(point(0, 0.81), point(1, 0.81), 0.049, bronze, patina, 9);
      m.rod(point(0, 0.35), point(1, 0.35), 0.016, iron, shade, 6);
    }
  }
  for (const [x, z, w, d] of platforms) box(x, z, w, d, BELFRY - 0.198, BELFRY, 0xb0a497);
  for (const [x, z, w, d] of UPPER) {
    const rail = (q, h) => [x + (w - x) * q, BELFRY + h, z + (d - z) * q];
    const n = Math.ceil(Math.hypot(w - x, d - z) / 0.34);
    for (let i = 0; i < n; i++) m.rod(rail(i / n, 0), rail(i / n, 1.024), 0.024, iron, shade, 6);
    m.rod(rail(0, 1.028), rail(1, 1.028), 0.042, nickel, patina);
    m.rod(rail(0, 0.39), rail(1, 0.39), 0.012, iron, shade, 5);
  }
}

function upper({ box, m, plate }) {
  box(-WALL, -WALL, WALL, WALL, EAVES - 0.14, EAVES, 0x6b665e);
  for (const [nx, nz] of [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0]
  ]) {
    // Between the stone uprights, keep the sightline at eye height
    // clear of the iron rail. Low bars stop small paws at the sill.
    const p = (u, h, r = WALL - 0.16) => [r * nx + nz * u, BELFRY + h, r * nz - nx * u];
    for (const u of PORTS) {
      const half = 1.37 - PIER / 2;
      for (let k = -6; k <= 6; k++) {
        const a = u + (half * k) / 6;
        m.rod(p(a, SILL + 0.091), p(a, 1.115), 0.019, iron, shade, 5, 0.019, false);
      }
      m.rod(p(u - half, 1.134), p(u + half, 1.134), 0.043, bronze, patina, 7);
      m.rod(p(u - half, 0.837), p(u + half, 0.837), 0.021, iron, shade, 6);
      // Inward-facing lamps for the belfry, in pressed housings.
      m.box(nx ? 0.141 : 0.71, 0.153, nz ? 0.141 : 0.71, ...p(u, 0.49, WALL - 0.076), iron);
      m.box(nx ? 0.13 : 0.615, 0.052, nz ? 0.13 : 0.615, ...p(u, 0.582, WALL - 0.092), 0xffce88, bulb);
    }
  }
  // Drained cast panels underfoot. Keep the seams continuous
  // wherever they meet at the corners of the stair opening.
  for (const [x, z, w, d] of platforms) {
    for (let k = -5; k <= 5; k++) {
      if (k > x + 0.01 && k < w - 0.01) box(k - 0.008, z, k + 0.008, d, BELFRY, BELFRY + 0.003, 0x655d55);
      if (k > z + 0.01 && k < d - 0.01) box(x, k - 0.008, w, k + 0.008, BELFRY, BELFRY + 0.003, 0x655d55);
    }
  }
}

function finish(g) {
  const { position, color, normal, finish } = g.attributes;
  const sky = new Uint8Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const code = finish.array[i * 4 + 2];
    const nx = normal.getX(i),
      ny = normal.getY(i),
      nz = normal.getZ(i);
    const y = position.getY(i),
      high = y > BELFRY - 0.08;
    const side = 0.31 * ny + 0.16 * nx + 0.095 * nz;
    const sun = Math.max(0, 0.46 * nx + 0.315 * ny - 0.83 * nz);
    const ring = Math.max(0, -0.81 * nx + 0.29 * ny + 0.502 * nz);
    // The cabin light runs across the back of the keyboard. Catch it
    // along the top-left edge and let the root fall into shade.
    const keyLight =
      code === 6
        ? (0.51 + 0.58 * ny - 0.24 * nx + 0.29 * nz + 1.08 * Math.pow(Math.max(0, -0.432 * nx + 0.883 * ny + 0.19 * nz), 28)) *
          (0.45 + 0.55 * Math.min(1, (position.getZ(i) + 3.516) * 3.8))
        : 0;
    const factor =
      code === 6
        ? Math.max(0.11, keyLight)
        : code === 2
          ? 2.64
          : code === 1
            ? 0.87
            : code === 5
              ? 0.697 + side + Math.pow(sun, 27) * 1.46 + Math.pow(ring, 20) * 1.17
              : 0.84 + side;
    color.setXYZ(i, color.getX(i) * factor, color.getY(i) * factor, color.getZ(i) * factor);
    sky[i] = code === 2 ? 0 : high ? 157 : 19;
  }
  g.deleteAttribute('normal');
  g.deleteAttribute('finish');
  g.setAttribute('daylight', new THREE.BufferAttribute(sky, 1, true));
  g.computeBoundingSphere();
}

export function* prepareTower() {
  const m = metalwork();
  const art = artwork();
  const t = draw(m, art);
  yield;
  lobby(t);
  access(t);
  yield;
  upper(t);
  playingCabin(t);
  yield;
  yield* hangBells(t);
  const geometry = m.geometry({ normals: false });
  yield;
  geometry.computeVertexNormals();
  yield;
  finish(geometry);
  return { geometry, map: uploadOnce(art.map), spans: t.spans };
}

export function furnishTower(group, { geometry, map, spans }) {
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  const dusk = smoothstep(0.38, 1.42, cityUniforms.uInteriorGlow);
  const dim = attribute('daylight', 'float').mul(dusk);
  const tint = mix(vec3(1), vec3(1, 0.892, 0.686), dusk);
  mat.colorNode = attribute('color', 'vec3').mul(texture(map).rgb).mul(tint).mul(dim.oneMinus());
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(X, FLOOR, Z);
  mesh.name = doors[0].name;
  mesh.userData.terrain = 'set';
  group.add(mesh);
  group.updateMatrixWorld(true);
  geometry.addEventListener('dispose', () => {
    map.dispose();
    mat.dispose();
  });
  return actionFor(geometry, spans);
}

export function distantTower(B) {
  B.box(X - WALL, X + WALL, FLOOR - 0.034, FLOOR, Z - WALL, Z + WALL, [0.72, 0.65, 0.56], B.room);
  B.box(X - 5.7, X - 5.3, FLOOR, FLOOR + 3.31, Z - 1.62, Z + 1.62, [0.36, 0.252, 0.18], B.room);
  farBells(B);
}
