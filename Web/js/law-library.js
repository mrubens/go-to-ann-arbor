// The William W. Cook Legal Research Building. North is the Quad,
// east is the Smith skylight. Heights follow the local lidar section.
import { metalwork } from './metalwork.js';
import { campusRooms } from './campus-rooms.js';
import { lawArt } from './law-art.js';
import { lawGate } from './law-gate.js';
import { lime, trim, dark, slate, facade, masonry, gable } from './law-stone.js';
import { readingRoom } from './law-reading.js';
import { LAW_FLOOR as F } from './campus-sites.js';

function lanterns(m, x, z) {
  const patina = 0x45483c;
  const p = [x, F + 1.8, z - 0.31];
  m.rod([x, F + 1.8, z + 0.08], p, 0.069, patina);
  for (const i of [-1, 0, 1]) {
    const a = [x + i * 0.23, F + 2.4 - 0.22 * Math.abs(i), p[2] - (i ? 0.04 : 0.22)];
    m.rod(p, a, 0.035, patina);
    const top = [a[0], a[1] + 0.49, a[2]];
    m.rod(a, top, 0.103, 0xffedc6, { kind: 3 }, 6, 0.141);
    m.rod(top, [a[0], a[1] + 0.71, a[2]], 0.181, patina, {}, 6, 0.023);
    for (let j = 0; j < 4; j++) {
      const at = (q, r) => [q[0] + Math.cos(j * 1.571) * r, q[1], q[2] + Math.sin(j * 1.571) * r];
      m.rod(at(a, 0.098), at(top, 0.134), 0.013, patina, {}, 4, 0.013, false);
    }
  }
}
function portal(r, m, art) {
  const front = 629.26,
    head = F + 2.86;
  // The mapped path stops just short of the steps. Continue the flags
  // to a level landing instead of climbing straight from the lawn.
  r.deck(738.77, 621.65, 745.23, 624.98, 39.4);
  m.box(6.46, 0.34, 3.33, 742, 39.23, 623.315, trim);
  r.stairs(742, 624.98, 742, 627.32, 6.46, 39.4, F, 6, trim, lime, 0x523b2d);
  r.deck(738.77, 627.32, 745.23, front, F);
  m.box(6.46, 1.49, front - 627.32, 742, F - 0.745, (627.32 + front) / 2, lime);
  const e = facade(m, 742, front, 0, -1);
  const trimDoor = [0.187, 0.113, 0.07],
    brass = [0.769, 0.602, 0.302];
  for (const side of [-1, 1]) {
    const x = 742 + side * 1.35;
    r.door({ x, z: front, nx: 0, nz: -1 }, 2.18, head - F, F, trimDoor, brass);
    const u = 742 + side * 3.62;
    masonry(m, art.stone, u - 0.88, front - 0.09, u + 0.88, 631.66, 38, 47.06);
    r.solid(u - 0.88, front - 0.09, u + 0.88, 631.66, 38, 47.06);
    m.box(1.81, 0.29, 2.93, u, F + 0.14, 630.08, trim);
    m.box(1.87, 0.21, 2.97, u, 46.77, 630.08, lime);
    m.box(1.25, 6.77, 0.57, u, 43.19, front - 0.44, lime);
    m.box(1.21, 2.38, 0.65, u, 45.51, front - 0.49, trim);
    m.rod([u, 46.68, front - 0.5], [u, 47.25, front - 0.5], 0.757, lime, {}, 4, 0.06);
    lanterns(m, u, front - 0.76);
    const v = 742 + side * 2.603;
    r.wall(v - 0.163, front - 0.08, v + 0.163, front + 0.31, 38, head, lime);
  }
  r.wall(741.74, front - 0.08, 742.26, front + 0.31, 38, head, lime);
  r.solid(739.26, front, 744.74, front + 0.28, head, 47.37);
  m.box(5.48, 0.37, 0.65, 742, head + 0.185, front + 0.019, lime);
  masonry(m, art.stone, 738.79, front + 0.126, 745.21, 631.75, head + 0.36, 47.46);
  e.arch(5.41, head + 0.37, head + 1.52, 1.26, 0.45, art.transom);
  e.block(-3.28, 3.28, 47.29, 47.5, -2.42, 0.18, lime);
  const roof = [738.77, 47.44, front - 0.09],
    peak = [742, 48.64, front - 0.09];
  m.triangle(roof, [745.23, roof[1], roof[2]], peak, trim);
  for (const s of [-1, 1]) {
    const end = [742 + 3.32 * s, 47.47, front - 0.1];
    m.face(peak, end, [end[0], end[1], 635.67], [742, 48.64, 635.67], slate);
    m.rod(end, peak, 0.136, lime);
  }
  e.panel(-1.739, 1.739, 46.64, 47.6, 0.242, lime, art.name);
  // Room and floor extend to the inside edge of both pairs of doors.
  r.room(739.26, front, 744.74, 636.43, F, 45.31);
  r.floor(739.26, front, 744.74, 636.41, F, '#b39775', 0.84);
  for (const x of [739.26, 744.74]) {
    r.wall(x - 0.166, front + 0.28, x + 0.166, 636.4, F, 45.43, 0x8c694d);
    const s = x < 742 ? 1 : -1;
    r.box(x - 0.21, front + 0.28, x + 0.21, 636.42, F, F + 0.41, 0x503321);
    const wall = facade(r.m, x + s * 0.18, 633.29, s, 0);
    wall.panel(-3, 3, F + 0.36, 45.26, 0.01, trim, art.ashlar);
    for (const h of [F + 0.39, F + 2.42, F + 4.29]) wall.block(-3, 3, h, h + 0.073, -0.075, 0.087, 0x643720);
    if (s > 0) r.sign(x + s * 0.205, F + 1.84, 633.52, s, 0, 2.07, 0.38, r.label('Reading Room', '#483220', '#edd69a'));
    else r.sign(x + s * 0.205, F + 1.81, 633.52, s, 0, 2.38, 0.39, r.label('←  Law Quadrangle', '#483220', '#edd69a'));
  }
  r.box(739.11, front + 0.3, 744.89, 636.42, 45.2, 45.35, 0x573722);
  for (const z of [631.47, 634.27]) {
    r.m.rod([742, 44.65, z], [742, 45.3, z], 0.047, 0x503425);
    r.m.rod([742, 44.4, z], [742, 44.73, z], 0.335, 0xf2d18e, r.glow, 10);
  }
}
function towers(r, m, art) {
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const x = 742 + s * 36.18,
        z = 644 + t * 9.47;
      const side = 2.88;
      masonry(m, art.stone, x - side, z - side, x + side, z + side, 36, 65.28);
      r.solid(x - side, z - side, x + side, z + side, 36, 65.28);
      for (const y of [40.09, 46.33, 57.77, 59.03, 64.87]) m.box(6.04, 0.29, 6.04, x, y, z, lime);
      for (const [dx, dz] of [
        [s, 0],
        [0, t],
        [-s, 0],
        [0, -t]
      ]) {
        const f = facade(m, x + dx * side, z + dz * side, dx, dz);
        if (dx === s || dz === t) {
          for (const y of [41.05, 47.92, 53.4]) f.lights(0, 1.04, y, y + 2.8, art.casement);
        }
        f.panel(-1.34, 1.34, 59.39, 63.29, 0.06, 0x2b2320);
        for (let i = 0; i < 10; i++) f.panel(-1.33, 1.33, 59.52 + i * 0.36, 59.64 + i * 0.36, 0.1, 0x997f61);
        f.arch(2.82, 59.3, 63.02, 1.02, 0.34);
        for (const u of [-0.53, 0.53]) f.block(u - 0.07, u + 0.07, 59.3, 63.64, 0.12, 0.25, lime);
      }
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          const X = x + 2.68 * a,
            Z = z + 2.68 * b;
          m.box(0.76, 8.62, 0.76, X, 61.73, Z, lime);
          m.box(0.91, 0.36, 0.91, X, 65.83, Z, trim);
          m.rod([X, 66, Z], [X, 67.73, Z], 0.525, lime, {}, 4, 0.036);
        }
    }
}

function hall(r, m, art) {
  // Low offices flank the big hall. The south stacks rise behind it.
  const mass = (x, z, X, Z, y, Y) => {
    r.solid(x, z, X, Z, y, Y);
    masonry(m, art.stone, x, z, X, Z, y, Y);
  };
  mass(703.26, 631.63, 739.1, 636.36, 36, 45.76);
  mass(744.9, 631.63, 780.74, 636.36, 36, 45.76);
  mass(703.26, 651.64, 780.74, 655.91, 36, 45.76);
  mass(728.6, 653.32, 757, 671.46, 35, 62.05);
  m.box(29.06, 0.42, 18.73, 742.8, 62.1, 662.4, lime);
  for (const side of [-1, 1]) {
    const e = facade(m, side < 0 ? 728.6 : 757, 663.84, side, 0);
    for (let i = -2; i <= 2; i++)
      for (let j = 0; j < 6; j++) e.lights(2.89 * i, 1.93, 40 + 3.59 * j, 42.37 + 3.59 * j, art.casement);
  }
  const south = facade(m, 742.8, 671.46, 0, 1);
  for (let i = -4; i <= 4; i++)
    for (let j = 0; j < 6; j++) south.lights(2.91 * i, 1.96, 40 + 3.59 * j, 42.39 + 3.59 * j, art.casement);
  for (const s of [-1, 1]) {
    const x = 742 + s * 39,
      z = 644 + s * 8.21;
    mass(Math.min(x, x - s * 0.64), 635.59, Math.max(x, x - s * 0.64), 652.41, 36, 58.44);
    mass(703.59, Math.min(z, z - s * 0.26), 780.41, Math.max(z, z - s * 0.26), 45.74, 58.32);
    // East and west lights look down the long aisle.
    const end = facade(m, x, 644, s, 0);
    end.arch(9.68, 44.82, 55.24, 2.39, 0.43, art.end);
    for (let i = -2; i <= 2; i++) end.lights(1.91 * i, 1.16, 41.01, 43.31, art.casement);
    end.block(-6.5, 6.5, 44.21, 44.56, -0.12, 0.58, lime);
    // The little lights in the gable sit above the clerestory.
    const roof = facade(m, x + s * 0.31, 644, s, 0);
    for (let i = -2; i <= 2; i++) roof.lights(i * 1.472, 0.721, 58.94, 60.4 - 0.211 * Math.abs(i), art.casement);
    roof.block(-6.24, 6.24, 58.4, 58.6, -0.42, 0.28, lime);
    for (const a of [-1, 1]) m.rod(roof.at(a * 7.93, 58.88, 0.08), roof.at(0, 63.94, 0.08), 0.174, lime, {}, 5);
    const upper = facade(m, 742, z, 0, s),
      lower = facade(m, 742, s === -1 ? 631.63 : 655.91, 0, s);
    for (let i = -4; i <= 4; i++) {
      const u = i * 7;
      if (s === 1 && Math.abs(i) < 2) continue;
      facade(m, 742 + u, z, 0, s).arch(5.44, 46.84, 55.07, 1.93, 0.36, art.side);
      for (const d of [-0.71, 0.71]) upper.block(u + d - 0.066, u + d + 0.066, 46.94, 55.94, 0.035, 0.14, lime);
      if (i === 0) continue;
      for (const d of [-1.54, 1.54]) lower.lights(u + d, 2.36, 41.36, 44.02, art.casement);
    }
    upper.block(-33, 33, 57.92, 58.51, -0.12, 0.43, lime);
    for (let j = -4; j < 4; j++) {
      const u = (j + 0.5) * 7;
      upper.block(u - 0.45, u + 0.45, 45.98, 58.68, -0.06, 0.61, trim);
      upper.block(u - 0.54, u + 0.54, 57.19, 57.49, 0, 0.79, lime);
      upper.block(u - 0.32, u + 0.32, 46.16, 56.68, 0.48, 0.92, lime);
      upper.block(u - 0.42, u + 0.42, 56.64, 56.82, 0.43, 1.03, trim);
    }
    for (const h of [40.57, 44.52, 45.54])
      for (const q of [-1, 1]) {
        const u = q * 18.66;
        lower.block(u - 14.24, u + 14.24, h, h + 0.23, -0.15, 0.32, lime);
      }
    for (const q of [-1, 1]) upper.block(q * 17.82 - 14.94, q * 17.82 + 14.94, 45.67, 46.03, 0, 4.36, slate);
  }
  gable(m, 702.71, 635.28, 781.29, 652.72, 58.48, 63.94, 0x435255, trim);
  r.solid(703, 635.57, 781, 652.43, 58.32, 63.96);
  towers(r, m, art);
  portal(r, m, art);
}
export function buildLaw(B, group, api) {
  const sites = [
    [742, 642],
    [740, 547],
    [785, 644]
  ].map((p) => api.surveyAt(...p));
  if (!sites.every(Boolean)) return;
  const r = campusRooms(B, group, api, 'Law', 'Law Library', 1152);
  const outside = metalwork(),
    art = lawArt(r.art);
  lawGate(r, outside, art);
  hall(r, outside, art);
  readingRoom(r, art, F);
  r.finish(
    {
      arrive: { x: 740.65, z: 616.7 },
      studyHall: { x: 742, y: F + 1.51, z: 644 },
      open: ({ hour }) => hour >= 8 && hour < 24
    },
    outside
  );
  return { s: sites[0], colliders: r.walls, replaces: sites.map((site) => site.b) };
}
