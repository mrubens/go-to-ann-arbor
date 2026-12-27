import * as THREE from 'three/webgpu';
import { attribute, normalWorld } from 'three/tsl';
import { metalwork } from './metalwork.js';
import { YOST, CRISLER } from './arena-sites.js';

const navy = 0x032852,
  maize = 0xffcb08,
  white = 0xeaeae6,
  steel = 0x394655;
const tau = 2 * Math.PI;

// Each section has two rays from floor to last row. Leave the portals
// open on the lower level. The balcony bridges over the drive at Crisler.
function sections(ice, upper, add) {
  for (const k of [-1, 1]) {
    const end = ice ? 32 : 14,
      side = ice ? 14.6 : 20,
      w = ice ? 14.6 : 12;
    const lane = ice ? YOST.gate - YOST.x : (k < 0 ? CRISLER.north : CRISLER.south) - CRISLER.x;
    const half = ice ? YOST.half : CRISLER.half;
    const point = (x, t) => [x, k * (end + t)];
    const runs = upper
      ? [
          [-w, 0],
          [0, w]
        ]
      : [
          [-w, lane - half],
          [lane + half, w]
        ];
    for (const [a, b] of runs)
      add(
        (t) => point(a, t),
        (t) => point(b, t)
      );
    const gate = YOST.state - YOST.z;
    const spans = ice
      ? k > 0
        ? [
            [-32, -19],
            [-19, gate - YOST.stateHalf],
            [gate + YOST.stateHalf, 17],
            [17, 32]
          ]
        : [
            [-32, -19],
            [-19, -6],
            [-6, 6],
            [6, 19],
            [19, 32]
          ]
      : [[-6, 6]];
    for (const [a, b] of spans)
      add(
        (t) => [k * (side + t), a],
        (t) => [k * (side + t), b]
      );
    if (ice) continue;
    for (const s of [-1, 1]) {
      const arc = (i) => (t) => [k * (12 + (8 + t) * Math.cos((i * Math.PI) / 12)), s * (6 + (8 + t) * Math.sin((i * Math.PI) / 12))];
      for (let i = 0; i < 6; i++) add(arc(i), arc(i + 1), i % 3 === 0);
    }
  }
}

function rake(ice, upper) {
  const bottom = upper ? 8 : ice ? 1.38 : 0.69,
    rise = upper ? 0.48 : ice ? 0.47 : 0.41;
  const rows = upper ? 14 : ice ? 12 : 13,
    pitch = ice ? 0.793 : 0.824,
    start = upper ? 11.74 : 0;
  return { bottom, rise, rows, pitch, start };
}

// The folding seats and the game-day crowd use the same row centres.
// Recompute them only when a match needs them, without storing a
// second copy of either arena's seating chart.
export function arenaSeats(ice, visit) {
  function section(A, B, aisle = true, upper = false) {
    const { bottom, rise, rows, pitch, start } = rake(ice, upper);
    for (let i = 0; i < rows; i++) {
      const t = start + pitch * i,
        y = bottom + rise * i;
      const [x, z] = A(t + pitch * 0.56),
        [u, v] = B(t + pitch * 0.56);
      const dx = u - x,
        dz = v - z,
        len = Math.hypot(dx, dz);
      const normal = dz * x - dx * z > 0 ? -1 : 1,
        yaw = Math.atan2(normal * dz, -normal * dx);
      const trim = aisle ? 0.66 : 0.06;
      const n = Math.max(1, Math.floor((len - 2 * trim) / 0.55));
      for (let k = 0; k < n; k++) {
        const f = (trim + ((len - 2 * trim) * (k + 0.5)) / n) / len;
        visit(x + dx * f, y, z + dz * f, yaw, upper);
      }
    }
  }
  sections(ice, false, section);
  if (!ice) sections(false, true, (a, b, aisle) => section(a, b, aisle, true));
}

function chairGeometry() {
  // A raked back, turned lip and folding seat. Local +Z faces the court.
  const g = metalwork();
  g.face([-0.238, 0.34, -0.15], [0.238, 0.34, -0.15], [0.236, 0.78, -0.232], [-0.236, 0.78, -0.232], 0x174272);
  g.face([-0.236, 0.78, -0.232], [0.236, 0.78, -0.232], [0.211, 0.85, -0.211], [-0.211, 0.85, -0.211], 0x345b82);
  g.face([-0.238, 0.405, 0.245], [0.238, 0.405, 0.245], [0.238, 0.41, -0.15], [-0.238, 0.41, -0.15], 0x0d335f);
  g.face([-0.238, 0.348, 0.248], [0.238, 0.348, 0.248], [0.238, 0.405, 0.245], [-0.238, 0.405, 0.245], 0x072646);
  return g.geometry();
}

export function seating(r, seats) {
  const { hockey: ice, face, solid, art, box, rod, panel } = r;
  let panelIndex = 0;
  function section(A, B, aisle = true, upper = false) {
    const { bottom, rise, rows, pitch, start } = rake(ice, upper);
    const p = (ray, t, h) => {
      const [x, z] = ray(t);
      return [x, h, z];
    };
    const front = (t, h, H, col) => face(p(A, t, h), p(B, t, h), p(B, t, H), p(A, t, H), col);
    const deck = (a, b, h, col) => face(p(A, a, h), p(B, a, h), p(B, b, h), p(A, b, h), col);
    const [ax, az] = A(start),
      [bx, bz] = B(start);
    if (!upper) {
      front(0, -1, bottom, navy);
      front(-0.009, bottom - 0.12, bottom - 0.035, maize);
      solid(ax, az, bx, bz, 0.34, -1, ice ? 7.5 : 6.3);
    } else {
      deck(10.63, start, 6.23, steel);
      front(start, 6.22, 8, navy);
      front(start - 0.04, 6.29, 6.4, maize);
      front(start - 0.04, 7.82, 7.95, white);
      const dx = bx - ax,
        dz = bz - az,
        len = Math.hypot(dx, dz),
        sign = dz * ax - dx * az > 0 ? -1 : 1;
      const k = panelIndex++ % 9;
      if (len > 4 && (k === 2 || k === 6 || len > 10)) {
        const logo = len < 10,
          tile = logo ? art.emblem : art.michigan;
        panel(
          (ax + bx) / 2 + ((sign * dz) / len) * 0.055,
          7.11,
          (az + bz) / 2 - ((sign * dx) / len) * 0.055,
          (sign * dz) / len,
          (-sign * dx) / len,
          logo ? 1.51 : 8,
          1.14,
          tile
        );
      }
    }
    for (let i = 0; i < rows; i++) {
      const t = start + pitch * i,
        y = bottom + rise * i;
      if (i) front(t, y - rise, y, i % 2 ? 0x59606a : 0x535960);
      deck(t, t + pitch, y, i % 2 ? 0x97999b : 0x8a8f93);
      if (ice) {
        // Silvery folding bleachers, interrupted by concrete stairs.
        deck(t + 0.154, t + 0.544, y + 0.414, 0xbec5c8);
        front(t + 0.154, y + 0.305, y + 0.416, 0x8e989e);
      }
      if (aisle && i % 4 === 0) {
        for (const side of [A, B]) {
          const lo = p(side, t, y + 0.05),
            hi = p(side, t, y + 1.03);
          rod(lo, hi, 0.031, lineColor, {}, 4);
          const run = Math.min(4, rows - i - 0.12);
          rod(hi, p(side, t + pitch * run, y + 1.03 + rise * run), 0.036, lineColor, {}, 4);
        }
      }
    }
    front(start + rows * pitch, bottom + rows * rise - rise, bottom + rows * rise + 0.57, steel);
  }
  const lineColor = 0xa4a6a8;
  sections(ice, false, section);
  if (!ice) {
    sections(false, true, (a, b, aisle) => section(a, b, aisle, true));
    const chairs = [];
    arenaSeats(false, (x, y, z, yaw) => chairs.push([x, y, z, yaw]));
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
    mat.colorNode = attribute('color', 'vec3').mul(normalWorld.y.mul(0.14).add(0.8));
    const bank = new THREE.InstancedMesh(chairGeometry(), mat, chairs.length);
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < chairs.length; i++) {
      const [x, y, z, a] = chairs[i];
      bank.setMatrixAt(i, matrix.makeRotationY(a).setPosition(x, y, z));
    }
    bank.computeBoundingSphere();
    r.mount(bank, 'seats', 125);
  }
  // Courtside and rinkside benches remain accessible on foot.
  for (const k of [-1, 1]) {
    const x = ice ? 11.94 : k * 10.4,
      z = ice ? k * 10.9 : 10.66;
    const half = ice ? 2.15 : 3.23;
    const b = solid(ice ? x : x - half, ice ? z - half : z, ice ? x : x + half, ice ? z + half : z, 0.48, 0, 0.5);
    box(ice ? 0.46 : 2 * half, 0.105, ice ? 2 * half : 0.46, x, 0.433, z, ice ? 0xc9af85 : navy);
    for (const t of [-0.9, 0, 0.9])
      box(ice ? 0.39 : 0.09, 0.39, ice ? 0.09 : 0.39, x + (ice ? 0 : t * half), 0.196, z + (ice ? t * half : 0), steel);
    for (let i = -2; i <= 2; i++)
      seats.push({
        x: r.x + x + (ice ? 0 : i * 0.99),
        y: r.y + 0.49,
        z: r.z + z + (ice ? i * 0.79 : 0),
        yaw: ice ? -Math.PI / 2 : Math.PI,
        kind: 'bench',
        box: b
      });
  }
}

// White roof decking between Yost's dark steel arches.
export function rafters(r) {
  const { box, face, rod, panel, art, bulb } = r;
  const top = (i, z, drop = 0) => {
    const a = (i * Math.PI) / 16;
    return [24.8 * Math.cos(a), 11 + 10.75 * Math.sin(a) - drop, z];
  };
  for (let i = 0; i < 16; i++) face(top(i, -48.4), top(i, 48.4), top(i + 1, 48.4), top(i + 1, -48.4), i % 2 ? 0xcbd0d0 : 0xe3e3df);
  const truss = 0x223344;
  for (let z = -42; z <= 42; z += 10.5) {
    for (let i = 0; i < 16; i++) {
      rod(top(i, z), top(i + 1, z), 0.18, truss, {}, 5);
      rod(top(i, z, 1.31), top(i + 1, z, 1.31), 0.117, truss, {}, 5);
      rod(top(i, z, i % 2 ? 1.31 : 0), top(i + 1, z, i % 2 ? 0 : 1.31), 0.084, truss, {}, 4);
      rod(top(i, z), top(i, z, 1.31), 0.052, truss, {}, 4);
    }
    for (const k of [-1, 1]) {
      if (k < 0 || Math.abs(z + YOST.z - YOST.state) > YOST.stateHalf) box(0.44, 9.95, 0.44, k * 24.65, 5, z, truss);
      rod([k * 24.65, 7.8, z], [k * 22.6, 14.6, z], 0.134, truss);
    }
  }
  for (const k of [-1, 1]) {
    box(0.16, 0.16, 95, k * 15, 17.93, 0, truss);
    panel(0, 12.58, k * 48.055, 0, -k, 16.38, 14.5, art.arch);
    for (let i = 0; i < 12; i++) {
      const z = -38.5 + 7 * i;
      panel(k * 24.76, 8.44, z, -k, 0, 3.71, 4.47, art.arch);
      box(0.3, 0.18, 3.94, k * 24.6, 6.17, z, 0xbcb7a9);
    }
    for (let i = 0; i < 8; i++) {
      const z = (i - 3.5) * 6;
      rod([k * 16.7, 17.4, z], [k * 16.7, 13.52, z], 0.023, steel, {}, 4);
      panel(k * 16.7, 11.39, z, -k, 0, 2.65, 4.8, art.banners[k < 0 ? 7 - i : i]);
    }
    box(0.24, 0.36, 81, k * 9.6, 14.35, 0, steel);
    for (let z = -36; z <= 36; z += 6) {
      rod([k * 9.6, 14.3, z], [k * 9.6, 20.38, z], 0.028, steel, {}, 4);
      box(0.86, 0.22, 2.65, k * 9.6, 14.22, z, steel);
      box(0.77, 0.091, 2.49, k * 9.6, 14.068, z, white, bulb);
    }
    const gate = YOST.gate - r.x;
    box(YOST.half * 2 + 0.34, 2.24, 0.3, gate, 5.18, k * 32, navy);
    panel(gate, 5.11, k * 31.83, 0, -k, YOST.half * 2, 1.52, art.name);
  }
  box(0.31, 2.4, YOST.stateHalf * 2, 14.6, 5.54, YOST.state - r.z, navy);
  panel(14.43, 5.43, YOST.state - r.z, -1, 0, 8.9, 1.61, art.cheer);
}

export function bowlRoof(r) {
  const { face, box, rod, art, panel, bulb } = r;
  const radial = (i, x, z, h) => [x * Math.cos((tau * i) / 48), h, z * Math.sin((tau * i) / 48)];
  for (let i = 0; i < 48; i++) {
    const a = (x, z, y) => radial(i, x, z, y),
      b = (x, z, y) => radial(i + 1, x, z, y);
    face(a(44, 48, 5), b(44, 48, 5), b(44, 48, 16), a(44, 48, 16), 0x101827);
    face(a(44, 48, 16), b(44, 48, 16), b(7, 7, 20.9), a(7, 7, 20.9), i % 2 ? 0x242d3d : 0x293140);
    rod(a(44, 48, 15.9), a(7, 7, 20.85), 0.12, steel, {}, 4);
    for (const [u, v, h] of [
      [35, 39, 16.2],
      [23, 25, 17.42],
      [11, 12, 18.79]
    ]) {
      rod(a(u, v, h), b(u, v, h), 0.18, steel, {}, 5);
      if (i % 2 === 0) rod(a(u, v, h), a(u, v, h + 0.95), 0.076, steel, {}, 4);
      if (i % 2 || u > 24) rod(a(u, v, h - 0.18), radial(i + 0.66, u, v, h - 0.18), 0.124, white, bulb, 5);
    }
  }
  box(14, 0.3, 14, 0, 21, 0, steel);
  for (const k of [-1, 1]) {
    const gate = (k < 0 ? CRISLER.north : CRISLER.south) - r.x;
    const span = CRISLER.half * 2;
    box(span + 0.36, 2.02, 0.46, gate, 5.54, k * 14, navy);
    box(span + 0.36, 0.087, 0.49, gate, 4.58, k * 14, maize);
    box(span + 0.36, 0.087, 0.49, gate, 6.49, k * 14, maize);
    panel(gate, 5.52, k * 13.74, 0, -k, 2.1, 1.58, art.emblem);
    // Close the ends of both banks of chairs beside the opening.
    for (const side of [-1, 1]) {
      box(0.14, 6.33, 11.9, gate + side * (CRISLER.half + 0.079), 3.14, k * 19.93, navy);
      box(4.08, 0.059, 0.048, gate + side * 3.17, 5.52, k * 13.75, maize);
    }
    box(span, 1.78, 11.72, gate, 5.48, k * 19.87, 0x1d2a3b);
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * 4.77;
      rod([x, 17.7, k * 21.6], [x, 15.98, k * 21.6], 0.037, steel, {}, 4);
      panel(x, 13.95, k * 21.6, 0, -k, 2.35, 4.32, art.banners[k < 0 ? i : 7 - i]);
    }
  }
  box(42, 0.23, 31, 0, -0.121, 0, 0x273850);
  box(10, 0.95, 1.07, 10, 0.49, -10.59, steel);
  r.solid(5, -10.59, 15, -10.59, 1.07, 0, 1.03);
  panel(10, 0.54, -10.048, 0, 1, 9.93, 0.84, art.michigan);
  for (const k of [-1, 1]) box(0.73, 0.396, 0.095, 10 + 2.24 * k, 1.18, -10.46, 0x1c2231);
}
