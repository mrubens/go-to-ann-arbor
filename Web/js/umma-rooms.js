// Interior kit built and disposed as a single visit. The two storeys
// share the geometry used for collision, including the apse cutouts.
import * as THREE from 'three/webgpu';
import { attribute, mix, smoothstep, texture, vec3 } from 'three/tsl';
import { cityUniforms } from './tsl-materials.js';
import { metalwork } from './metalwork.js';
import { uploadOnce } from './device-tier.js';
import {
  FLOOR,
  HALL,
  UPPER,
  wings,
  decks,
  gallery,
  corners,
  rails,
  stairs,
  threshold,
  partitions,
  entries,
  benches,
  tables,
  desk,
  bar
} from './umma-site.js';
import { collection, frameWorks, installPrints } from './umma-art.js';
import { figures } from './umma-marble.js';
import { visitorServices } from './umma-cafe.js';
import { ceramics } from './umma-ceramics.js';
import { finishes } from './umma-surfaces.js';

const ink = { kind: 1 },
  light = { kind: 2 },
  sky = { kind: 3 };
const chalk = 0xfff8eb,
  white = 0xf9f4ec,
  shadow = 0xbcb5a6,
  bronze = 0x594735,
  brass = 0xb78c45;
const oak = 0xb37e4e,
  wood = 0x754426,
  iron = 0x282a2d,
  green = 0x345047;

function pavement({ m, art, box }) {
  function tile(x, z, X, Z, y, up) {
    const [u, v] = art.uv(x, z, up),
      [U, V] = art.uv(X, Z, up);
    m.face([x, y, Z], [X, y, Z], [X, y, z], [x, y, z], 0xffffff, ink, [u, v, U - u, V - v]);
  }
  for (const [x, z, X, Z, y, Y] of wings) {
    tile(x, z, X, Z, y, false);
    box(x, z, X, Z, Y, Y + 0.025, white, ink);
  }
  for (const [x, z, X, Z] of decks) {
    tile(x, z, X, Z, UPPER, true);
    box(x, z, X, Z, UPPER - 0.36, UPPER - 0.015, white, ink);
  }
  for (const [x, z, X, , , Z] of corners) {
    m.triangle(
      [x, UPPER, z],
      [X, UPPER, z],
      [x, UPPER, Z],
      0xffffff,
      ink,
      art.uv(x, z, true),
      art.uv(X, z, true),
      art.uv(x, Z, true)
    );
    const y = UPPER - 0.36;
    m.triangle([x, y, z], [X, y, z], [x, y, Z], white, ink);
    m.face([X, y, z], [x, y, Z], [x, UPPER, Z], [X, UPPER, z], white);
  }
}

function walls({ m, art, linings, box }) {
  // Turn the plaster back around each jamb. The sides of the same
  // partition can carry entirely different spot lighting.
  function panel({ x, z, nx, nz, w, y, Y }) {
    const old = z > 454.85;
    const at = (u, h, d) => [x + nz * u + nx * d, h, z - nx * u + nz * d];
    function trim(a, b, lo, hi, d, c) {
      const [p, , q] = at(a, lo, -0.009),
        [P, , Q] = at(b, hi, d);
      box(p, q, P, Q, lo, hi, c);
    }
    for (const level of [old ? HALL : 0, UPPER]) {
      const lo = Math.max(y, level),
        hi = Math.min(Y, level === UPPER ? (old ? 11.82 : 13.52) : UPPER);
      if (hi <= lo) continue;
      const lights = [];
      for (const p of collection) {
        if (p.level !== level || p.nx !== nx || p.nz !== nz || Math.abs(nx * (p.x - x) + nz * (p.z - z)) > 0.025) continue;
        const u = (p.x - x) * nz - (p.z - z) * nx;
        if (Math.abs(u) < w / 2) lights.push({ u, r: Math.max(p.w * 0.88, 2.31) });
      }
      lights.sort((a, b) => a.u - b.u);
      // Give the two end works their own painted return. The frames and
      // mounts stay in relief, so these colours never tint the art.
      const end = nx === -1 && x > 725 && z > 464;
      const col = end ? (level === UPPER ? 0x9ba7ae : 0xbdb6a0) : z > 488 ? 0x98a7a4 : 0xffffff;
      const paint = (a, b, rect) => {
        if (b - a <= 0.0001) return;
        m.face(at(a, lo, 0), at(b, lo, 0), at(b, hi, 0), at(a, hi, 0), col, ink, rect);
      };
      let last = -w / 2;
      for (const [i, { u, r }] of lights.entries()) {
        const next = lights[i + 1];
        const a = Math.max(last, u - r),
          b = Math.min(u + r, next ? (u + next.u) / 2 : w / 2);
        paint(last, a, art.plaster);
        const [s, t, ds, dt] = art.lit;
        paint(a, b, [s + (ds * (a - u + r)) / (2 * r), t, ((b - a) * ds) / (2 * r), dt]);
        last = b;
      }
      paint(last, w / 2, art.plaster);
      if (lo === level) {
        trim(-w / 2, w / 2, lo, lo + (old ? 0.187 : 0.098), 0.031, old ? green : shadow);
        if (old) trim(-w / 2, w / 2, lo + 0.185, lo + 0.23, 0.049, white);
      }
      if (old && hi - lo > 1) {
        trim(-w / 2, w / 2, hi - 0.355, hi - 0.311, 0.082, shadow);
        trim(-w / 2, w / 2, hi - 0.314, hi - 0.267, 0.14, white);
        trim(-w / 2, w / 2, hi - 0.272, hi - 0.218, 0.19, chalk);
      }
    }
  }
  for (const lining of linings) panel(lining);
  // Short returns where the walls turn out around the ends of the apse.
  // Carry the dark marble skirting around the corner, too.
  for (const [x, z, dx, dz] of [
    [719.5, 466, -1, 1],
    [719.5, 478, -1, -1],
    [684.5, 481.5, 1, -1],
    [696.5, 433, 1, -1],
    [713, 431.5, -1, -1]
  ]) {
    const w = 0.302,
      Y = z > 454 ? 11.8 : 13.5,
      y = z > 454 ? HALL : 0;
    panel({ x: x + dx * w, z: z + dz * w * 0.5, nx: dx, nz: 0, w, y, Y });
    panel({ x: x + dx * w * 0.5, z: z + dz * w, nx: 0, nz: dz, w, y, Y });
  }
  for (const [x, z, X, Z] of partitions) {
    for (const dir of [-1, 1]) {
      panel({ x: (x + X) / 2, z: dir > 0 ? Z : z, nx: 0, nz: dir, w: X - x, y: 0, Y: 11.8 });
      panel({ x: dir > 0 ? X : x, z: (z + Z) / 2, nx: dir, nz: 0, w: Z - z, y: 0, Y: 11.8 });
    }
  }
  for (const y of [HALL, UPPER]) {
    box(692.6, 469.35, 693, 474.65, y + 4.15, y + 5.61, white, ink);
    for (const z of [461.65, 481.86]) box(702.5, z, 708, z + 0.35, y + 4.15, y + 5.61, white, ink);
  }
}

function staircase({ m, box }) {
  for (const s of [threshold, ...stairs]) {
    const old = s.y === HALL,
      wide = s === threshold;
    const { x, z, X, Z, y, Y, steps, stride } = s;
    for (const [a, b, A, B, h] of steps) {
      box(a, b, A, B, y - 0.18, h - 0.04, old ? wood : shadow);
      box(a, b, A, B, h - 0.04, h, old ? oak : 0xe4dbcc);
      const d = 0.042;
      box(a, b, stride.ux ? a + d : A, stride.uz ? b + d : B, h - 0.003, h + 0.002, old ? 0x775734 : 0xb2ac9e);
    }
    for (const k of [-1, 1]) {
      const u = stride.ux ? 0 : k * ((X - x) / 2 - 0.085),
        v = stride.uz ? 0 : k * ((Z - z) / 2 - 0.085);
      const point = (t, h) => [x + u + (X - x) * (u ? 0.5 : t), y + (Y - y) * t + h, z + v + (Z - z) * (v ? 0.5 : t)];
      // Solid stringer and a cap on the open side. The upper level's
      // guard passes above it, running all the way to the landing.
      const end = (t, f) => {
        const [a, h, b] = point(t, 0.21),
          xu = a + (v ? 0 : f * 0.081),
          zv = b + (u ? 0 : f * 0.081);
        return [
          [xu, y - 0.012, zv],
          [xu, h, zv]
        ];
      };
      const [[a, b], [c, d], [e, f], [g, h]] = [end(0, -1), end(1, -1), end(1, 1), end(0, 1)];
      const panel = old ? wood : white;
      const cover = (a, b, c, d, col) => (stride.ux ? m.face(a, b, c, d, col) : m.face(d, c, b, a, col));
      cover(c, a, b, d, panel);
      cover(g, e, f, h, panel);
      cover(e, c, d, f, panel);
      cover(a, g, h, b, panel);
      cover(h, f, d, b, old ? oak : chalk);
      for (const h of [0.59, 1.04]) m.rod(point(0, h), point(1, h), h > 1 ? 0.047 : 0.023, old ? wood : bronze);
      const count = wide ? 1 : Math.ceil(steps.length / 4);
      for (let i = 0; i <= count; i++) m.rod(point(i / count, 0.15), point(i / count, 1.025), 0.031, old ? bronze : iron);
    }
  }
  for (const [x, z, X, Z, detail] of rails) {
    const ornate = detail === 'bronze',
      col = ornate ? bronze : iron;
    const n = Math.ceil(Math.hypot(X - x, Z - z) / (ornate ? 0.24 : 1.28));
    const pt = (t, h) => [x + t * (X - x), UPPER + h, z + t * (Z - z)];
    m.rod(pt(0, 1.099), pt(1, 1.099), 0.056, ornate ? brass : wood, {}, 8);
    if (ornate) {
      for (const h of [0.09, 0.78, 1.016]) m.rod(pt(0, h), pt(1, h), 0.031, bronze);
      for (const h of [-0.28, -0.13, -0.028, 0.018])
        m.rod(pt(0, h), pt(1, h), h === -0.28 ? 0.12 : 0.086, h >= -0.03 ? green : chalk, {}, 6);
    } else {
      m.face(pt(0, -0.21), pt(1, -0.21), pt(1, 0.91), pt(0, 0.91), white);
      m.rod(pt(0, 0.91), pt(1, 0.91), 0.052, white);
    }
    for (let i = 0; i <= n; i++) {
      m.rod(pt(i / n, 0), pt(i / n, 1.082), 0.021, col);
      if (ornate && i < n) {
        const t = i / n;
        m.rod(pt(t, 0.83), pt(t + 0.5 / n, 0.96), 0.014, brass, {}, 4);
        m.rod(pt(t + 0.5 / n, 0.96), pt(t + 1 / n, 0.83), 0.014, brass, {}, 4);
      }
    }
  }
}

// The upper Ionic capitals sit above plainer columns on the apse
// floor. The green marble plinth continues as a narrow balcony edge.
function apse({ m, box }) {
  for (const [x, z] of gallery)
    for (const h of [HALL, UPPER]) {
      const upper = h === UPPER;
      const p = (y) => [x, h + y, z];
      const drum = (lo, hi, r, R, c) => m.rod(p(lo), p(hi), r, c, {}, 16, R, false);
      const square = (y, Y, r, c) => box(x - r, z - r, x + r, z + r, h + y, h + Y, c);
      square(0, 0.275, 0.4, green);
      square(0.275, 0.355, 0.385, 0x53675b);
      drum(0.35, 0.446, 0.374, 0.323, shadow);
      drum(0.446, 0.518, 0.32, 0.285, chalk);
      drum(0.518, 4.76, 0.285, 0.246, white);
      drum(4.76, 4.9, 0.249, 0.3, shadow);
      drum(4.9, 5.024, 0.307, 0.385, white);
      square(5.024, 5.119, 0.396, chalk);
      square(5.119, 5.27, 0.453, white);
      if (upper) {
        for (const sign of [-1, 1]) {
          const u = x + 0.292 * sign;
          m.rod([u, h + 4.958, z - 0.32], [u, h + 4.958, z + 0.32], 0.13, 0xe4dacd, {}, 10);
          for (const dir of [-1, 1])
            m.rod([u, h + 4.958, z + 0.31 * dir], [u, h + 4.958, z + 0.344 * dir], 0.081, shadow, {}, 9, 0.043);
        }
        square(5.27, 5.52, 0.49, chalk);
      }
    }
  // The apse has eight faces. Mitre each horizontal moulding at its
  // neighbours so the diagonal returns meet the straight runs exactly.
  const normals = gallery.map(([x, z], i) => {
    const [X, Z] = gallery[(i + 1) % gallery.length],
      d = Math.hypot(X - x, Z - z);
    return [(z - Z) / d, (X - x) / d];
  });
  const mitres = gallery.map(([x, z], i) => {
    const [a, b] = normals[i],
      [c, d] = normals[(i + normals.length - 1) % normals.length];
    const cosine = 1 + a * c + b * d;
    return (w, y) => [x + ((a + c) * w) / cosine, y, z + ((b + d) * w) / cosine];
  });
  for (const [i, from] of mitres.entries()) {
    const to = mitres[(i + 1) % mitres.length];
    for (const y of [UPPER, 11.825]) {
      for (const [rise, w, d, col] of [
        [-0.247, 0.52, 0.49, white],
        [-0.443, 0.65, 0.066, shadow],
        [-0.52, 0.77, 0.089, chalk],
        [-0.117, 0.8, 0.075, chalk]
      ]) {
        const lo = y + rise - d / 2,
          hi = lo + d,
          r = w / 2;
        m.face(from(r, lo), to(r, lo), to(r, hi), from(r, hi), col);
        m.face(to(-r, lo), from(-r, lo), from(-r, hi), to(-r, hi), col);
        m.face(from(r, hi), to(r, hi), to(-r, hi), from(-r, hi), col);
        m.face(to(r, lo), from(r, lo), from(-r, lo), to(-r, lo), col);
      }
    }
  }
}

// Laylights, tracks and pin spots. Only the laylights and the band
// beside the north windows follow the light of the sky outside.
function ceilings({ m, box }) {
  function well(x, z, X, Z, h, n, k) {
    box(x - 0.24, z - 0.24, X + 0.24, Z + 0.24, h - 0.21, h - 0.035, shadow);
    box(x, z, X, Z, h - 0.224, h - 0.21, 0xf2f9ff, sky);
    for (let i = 0; i <= n; i++) {
      const a = x + ((X - x) * i) / n;
      box(a - 0.04, z, a + 0.04, Z, h - 0.284, h - 0.222, 0xe5dfd3);
    }
    for (let i = 0; i <= k; i++) {
      const b = z + ((Z - z) * i) / k;
      box(x, b - 0.041, X, b + 0.041, h - 0.282, h - 0.221, white);
    }
  }
  well(697.1, 467.3, 714.52, 476.7, 11.8, 12, 7);
  well(700.43, 421, 708.57, 450.39, 13.5, 5, 17);
  for (const [x, z, X, Z, y, Y] of wings)
    for (const h of [UPPER - 0.36, Y]) {
      if (Z - z < 3) continue;
      for (let u = x + 2.1; u < X; u += 4.22)
        for (let v = z + 2; v < Z; v += 4.12) {
          if ((u > 694 && u < 717 && v > 465 && v < 479) || (u > 699 && u < 710 && v < 452)) continue;
          if (h === UPPER - 0.36 && !decks.some(([a, b, A, B]) => u > a && u < A && v > b && v < B)) continue;
          m.rod([u, h - 0.055, v], [u, h, v], 0.145, 0x968f7e, {}, 8);
          m.rod([u, h - 0.066, v], [u, h - 0.054, v], 0.109, 0xfff2d4, light, 8);
        }
    }
}

function furniture({ m, box, sign, art }) {
  for (const [x, z, h, fx, fz] of benches) {
    const a = fx ? 0.34 : 1.226,
      b = fz ? 0.34 : 1.226;
    for (const side of [-1, 1]) {
      const u = x + side * fz * 0.92,
        v = z - side * fx * 0.92;
      m.box(fx ? 0.58 : 0.085, 0.345, fz ? 0.58 : 0.085, u, h + 0.169, v, wood);
    }
    box(x - a, z - b, x + a, z + b, h + 0.31, h + 0.375, oak);
    box(x - a + 0.027, z - b + 0.027, x + a - 0.027, z + b - 0.027, h + 0.376, h + 0.458, z > 455 ? 0x583325 : 0x5b5b55);
  }
  for (const [x, z] of tables) {
    m.rod([x, 0, z], [x, 0.042, z], 0.286, iron, {}, 14);
    m.rod([x, 0, z], [x, 0.719, z], 0.048, iron);
    m.rod([x, 0.717, z], [x, 0.76, z], 0.573, oak, {}, 20);
    for (const d of [-1, 1]) {
      const X = x + d * 0.86;
      for (const dx of [-0.16, 0.16])
        for (const dz of [-0.16, 0.16]) m.rod([X + dx * 1.22, 0, z + dz * 1.22], [X + dx, 0.43, z + dz], 0.025, iron);
      m.box(0.45, 0.062, 0.468, X, 0.432, z, wood);
      for (const u of [-0.183, 0.183]) m.rod([X + d * 0.17, 0.42, z + u], [X + d * 0.228, 0.81, z + u], 0.024, iron);
      m.box(0.051, 0.186, 0.455, X + d * 0.217, 0.756, z, oak);
    }
  }
  for (const counter of [desk, bar]) {
    const [x, z, X, Z] = counter,
      h = counter === desk ? 1.084 : 0.99;
    box(x + 0.04, z + 0.04, X - 0.04, Z - 0.04, 0.04, h - 0.054, wood);
    box(x, z, X, Z, h - 0.054, h, white);
    box(x + 0.082, z + 0.082, X - 0.082, Z - 0.082, 0, 0.06, iron);
  }
  sign(709.275, 0.56, 439.64, -1, 0, 1.89, 0.616, art.signs.desk);
  box(723.35, 430.56, 736, 431.3, 0, 1.06, wood);
  box(723.31, 430.43, 736.04, 431.32, 1.06, 1.13, white);
  for (const y of [1.64, 2.05]) box(724, 430.81, 735, 431.29, y, y + 0.058, oak);
  for (let i = 0; i < 7; i++) {
    const x = 724.34 + i * 1.74;
    m.rod([x, 2.321, 427.62], [x, UPPER - 0.36, 427.62], 0.012, iron);
    m.rod([x, 2.283, 427.62], [x, 2.59, 427.62], 0.27, bronze, {}, 12, 0.075);
    m.rod([x, 2.259, 427.62], [x, 2.288, 427.62], 0.22, 0xffedc2, light, 12);
  }
  for (const e of entries.slice(0, 2))
    sign(e.x - e.nx * 0.144, 3.491, e.z, -e.nx, 0, 2.84, 0.75, e.nx < 0 ? art.signs.state : art.signs.east);
  sign(698.793, 2.16, 454.637, 0, -1, 3.46, 1.051, art.signs.apse);
  sign(682.324, 1.84, 427.32, 1, 0, 2.18, 0.7, art.signs.stairs);
  sign(686.13, HALL + 1.93, 489.17, 0, -1, 2.18, 0.7, art.signs.stairs);
}

// Bake a broad overhead light and a small side fill into the relief.
// Keep a single byte of daylight per vertex for sunset in the two wells.
function finish(geo) {
  const { position, color, finish, normal } = geo.attributes;
  const daylight = new Uint8Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const type = finish.array[4 * i + 2];
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const h = y - (y >= UPPER ? UPPER : z >= 455 ? HALL : 0);
    const diffuse = 0.82 + normal.getY(i) * 0.275 + normal.getX(i) * 0.123 - normal.getZ(i) * 0.117;
    const k =
      type === 5
        ? 0.64 +
          0.25 * normal.getY(i) +
          0.38 * Math.max(0, -0.67 * normal.getZ(i) + 0.46 * normal.getX(i)) +
          0.55 * Math.pow(Math.max(0, 0.35 * normal.getX(i) + 0.29 * normal.getY(i) - 0.891 * normal.getZ(i)), 32)
        : type === 4
          ? 0.305 +
            0.14 * normal.getY(i) +
            0.727 * Math.max(0, -0.68 * normal.getX(i) + 0.63 * normal.getY(i) - 0.376 * normal.getZ(i))
          : type === 3
            ? 1.62
            : type === 2
              ? 3.4
              : type === 1
                ? 1
                : diffuse * (0.78 + 0.22 * Math.min(Math.max(0, h * 1.6), 1));
    color.setXYZ(i, color.getX(i) * k, color.getY(i) * k, color.getZ(i) * k);
    const window = z < 433 ? Math.max(0, 1 - (z - 417.5) / 9, 1 - (x - 678.5) / 8) : 0;
    daylight[i] = Math.round(255 * (type === 3 ? 0.926 : type === 2 ? 0 : 0.12 + Math.min(1, window) * 0.53));
  }
  geo.deleteAttribute('finish');
  geo.deleteAttribute('normal');
  geo.setAttribute('daylight', new THREE.BufferAttribute(daylight, 1, true));
  geo.computeBoundingSphere();
}

export function* prepareMuseum(linings) {
  const m = metalwork(),
    art = yield* finishes();
  const room = {
    m,
    art,
    linings,
    light,
    box(x, z, X, Z, y, Y, c, f) {
      m.box(Math.abs(X - x), Math.abs(Y - y), Math.abs(Z - z), (x + X) / 2, (y + Y) / 2, (z + Z) / 2, c, f);
    },
    sign(x, y, z, nx, nz, w, h, tile) {
      const p = (u, v) => [x + nz * u, y + v, z - nx * u];
      m.face(p(-w / 2, -h / 2), p(w / 2, -h / 2), p(w / 2, h / 2), p(-w / 2, h / 2), 0xffffff, ink, tile);
    }
  };
  for (const draw of [pavement, walls, staircase, apse, ceilings, frameWorks, furniture, visitorServices, ceramics, figures]) {
    yield;
    draw(room);
  }
  yield;
  const geometry = m.geometry({ normals: false });
  yield;
  geometry.computeVertexNormals();
  yield;
  finish(geometry);
  return { geometry, map: uploadOnce(art.map) };
}

export function furnishMuseum(group, { geometry, map }) {
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  const dusk = smoothstep(0.38, 1.42, cityUniforms.uInteriorGlow);
  const dim = attribute('daylight', 'float').mul(dusk);
  const tint = mix(vec3(1), vec3(1, 0.944, 0.867), dusk);
  mat.colorNode = attribute('color', 'vec3').mul(texture(map).rgb).mul(tint).mul(dim.oneMinus());
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.y = FLOOR;
  mesh.name = entries[0].name;
  mesh.userData.terrain = 'set';
  group.add(mesh);
  installPrints(group);
  group.updateMatrixWorld(true);
  geometry.addEventListener('dispose', () => {
    map.dispose();
    mat.dispose();
  });
}

export function distantMuseum(b) {
  // Floor edges and the stair behind the fins remain visible on a drive
  // along State. Drop these stand-ins together when the gallery is ready.
  const light = [0.76, 0.72, 0.65],
    dark = [0.47, 0.39, 0.32];
  const box = (x, z, X, Z, y, Y, c) => b.box(x, X, y + FLOOR, Y + FLOOR, z, Z, c, b.room);
  for (const [x, z, X, Z, h] of wings) box(x, z, X, Z, h - 0.2, h, light);
  for (const [x, z, X, Z] of decks) box(x, z, X, Z, UPPER - 0.38, UPPER, light);
  for (const [x, z, X, Z, y] of stairs[0].steps) box(x, z, X, Z, 0, y, dark);
  for (const [x, z, X, Z] of [desk, bar]) box(x, z, X, Z, 0, 1.06, dark);
}
