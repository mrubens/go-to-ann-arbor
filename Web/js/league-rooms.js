// Near detail for the League. The same five thresholds, partition
// cuts, treads, furniture footprints and seat centres drive play.
import * as THREE from 'three/webgpu';
import { flames } from './fire-ring.js';
import { metalwork } from './metalwork.js';
import { coffeeMachine } from './umma-cafe.js';
import { leagueMaterial, leagueLight, finish } from './league-light.js';
import { leagueArt } from './league-art.js';
import {
  X,
  Z,
  F,
  ANGLE,
  C,
  S,
  LEVEL,
  CEIL,
  HIGH,
  WEST,
  AXIS,
  EAST,
  GARDEN,
  entrances,
  LOBBY,
  GALLERY,
  WAY,
  FAR,
  CONCOURSE,
  LANDING,
  STAIR,
  MID,
  SIDE,
  TURN,
  END,
  STAIR_TOP,
  TREADS,
  RUN,
  STEP,
  BALL,
  BACK,
  EAST_END,
  LOUNGE_ENTRY,
  LOUNGE_HALF,
  ENTRY,
  OPEN,
  RAIL,
  spaces,
  partitions,
  fixtures,
  chairs,
  tables
} from './league-site.js';

const wood = 0x67351f,
  stain = 0x43251c,
  edge = 0x301b18,
  shine = 0xad6230,
  brass = 0xbd8548,
  bronze = 0x7d5428,
  gilt = 0xffc973,
  ivory = 0xfff1c8,
  stone = 0xe8d3ab,
  plaster = 0xf6dfb9,
  wax = 0xffe6aa,
  ankle = 0x715539,
  dark = 0x211919,
  teal = 0x2e5553,
  pine = 0x19443c,
  red = 0x7c2820,
  hue = 0xffffff,
  paper = 0xf6e6ca;
const light = { kind: 2 },
  lit = { kind: 3 },
  paint = { kind: 1 },
  floor = { kind: 4 },
  glass = { kind: 7 };
const both = [-1, 1];
const tau = 2 * Math.PI;

// Keep a warm strip behind the big garden windows until the interior
// is resident. It belongs to the far shop mesh and swaps out with it.
export function backdrop(B, T) {
  const e = { ax: X, az: Z, tx: C, tz: -S, nx: S, nz: C };
  const panel = (x, u, z, v, y, Y, c) => T.ebox(e, x, u, F + y, F + Y, z, v, c);
  panel(GALLERY, GALLERY + 0.25, -25.15, -1, 0, CEIL, [0.52, 0.36, 0.21]);
  panel(GALLERY, EAST, -25.15, -1, -0.11, 0, [0.31, 0.26, 0.19]);
  panel(GALLERY, EAST, -25.15, -1, CEIL, CEIL + 0.13, [0.46, 0.37, 0.26]);
  for (let z = -24.9; z < 0; z += 4) {
    panel(WAY, WAY + 0.27, z, z + 0.24, 0, CEIL, [0.254, 0.138, 0.084]);
    panel(WAY, WAY + 0.16, z + 0.36, z + 3.83, 0, 1.22, [0.32, 0.19, 0.14]);
  }
  for (const { x, z, nx, nz, width } of entrances) {
    const d = width * 0.62;
    if (nx < 0) panel(6, 6.2, -6.67, 6.67, 0, CEIL, [0.31, 0.2, 0.11]);
    if (nz) panel(x - d - 1, x + d + 1, z - nz * 5 - 0.16, z - nz * 5 + 0.16, 0, CEIL, [0.38, 0.25, 0.16]);
  }
}

function hall(m, art) {
  const box = (x, z, u, v, y, Y, c, f) => m.box(u - x, Y - y, v - z, (x + u) / 2, (y + Y) / 2, (z + v) / 2, c, f);
  const face = (x, z, u, v, y, Y, tile, c = hue, f = paint) => m.face([x, y, z], [u, y, v], [u, Y, v], [x, Y, z], c, f, tile);
  const top = (x, z, u, v, y, tile, c = hue, f = paint) => m.face([x, y, v], [u, y, v], [u, y, z], [x, y, z], c, f, tile);
  const post = (x, z, y, Y, r, col, R = r, n = 8, f) => m.rod([x, y, z], [x, Y, z], r, col, f, n, R);
  return { m, art, box, face, top, post, light };
}

// Lay the baked light on a smaller grid than the stone flags. Sample
// the same section of the sheet across a whole bay to keep seams aligned.
function flags({ top }, x, z, u, v, y, tile, d) {
  const nx = Math.max(1, Math.round((u - x) / d)),
    nz = Math.max(1, Math.round((v - z) / d));
  const dx = (u - x) / nx,
    dz = (v - z) / nz;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const l = x + dx * i,
        t = z + dz * j;
      top(l, t, l + dx, t + dz, y, tile, hue, floor);
    }
}
function surface(room, cell) {
  const { art, box, top } = room;
  const [start, z, u, v, y, Y] = cell;
  const x = Math.max(start, 0.096);
  if (start === WEST.x) box(start, -WEST.width / 2, x, WEST.width / 2, -0.159, 0.002, stone);
  const dancing = Y === HIGH,
    stair = x === STAIR && z === LANDING;
  if (!stair) {
    box(x, z, u, v, y - 0.13, y - 0.019, ankle);
    flags(room, x, z, u, v, y, dancing || z === FAR ? art.parquet : art.slate, dancing ? 2.92 : 3.05);
  }
  const nx = Math.max(1, Math.round((u - x) / 3.96)),
    nz = Math.max(1, Math.round((v - z) / 4.05));
  box(x, z, u, v, Y + 0.019, Y + 0.13, stain);
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const a = (u - x) / nx,
        b = (v - z) / nz;
      top(x + a * i, z + b * j, x + a * (i + 1), z + b * (j + 1), Y, art.ceiling, dancing ? hue : 0xede3ce);
    }
  for (let i = 0; i <= nx; i++) {
    const a = x + ((u - x) * i) / nx;
    box(a - 0.076, z, a + 0.076, v, Y - 0.173, Y + 0.014, wood);
    box(a - 0.044, z, a + 0.044, v, Y - 0.186, Y - 0.171, brass);
  }
  for (let i = 0; i <= nz; i++) {
    const b = z + ((v - z) * i) / nz;
    box(x, b - 0.107, u, b + 0.107, Y - 0.256, Y + 0.012, stain);
    box(x, b - 0.068, u, b + 0.068, Y - 0.273, Y - 0.252, brass);
    box(x, b - 0.036, u, b + 0.036, Y - 0.281, Y - 0.272, red);
  }
}

// Local frames for wainscot, transoms and jambs, facing into a room.
// Increasing u runs from left to right as seen by the player.
function front({ face, box }, x, z, dx, dz) {
  const wall = (a, b, y, Y, depth, tile, c, f) =>
    face(x + dx * a - dz * depth, z + dz * a + dx * depth, x + dx * b - dz * depth, z + dz * b + dx * depth, y, Y, tile, c, f);
  function slab(a, b, y, Y, depth, p, c, f) {
    const i = x + dx * a - dz * depth,
      j = z + dz * a + dx * depth;
    const u = x + dx * b - dz * p,
      v = z + dz * b + dx * p;
    box(Math.min(i, u), Math.min(j, v), Math.max(i, u), Math.max(j, v), y, Y, c, f);
  }
  function pane(a, b, y, Y, k, tile, d = 0.036, c = stain, f = paint) {
    slab(a - 0.06, b + 0.06, y - 0.06, Y + 0.06, k, k + d, c);
    wall(a, b, y, Y, k + d + 0.006, tile, hue, f);
  }
  return { wall, slab, pane };
}
function panelling(room, wall, x, z, u, v, y, Y) {
  const { art } = room;
  const { slab } = wall;
  const w = Math.hypot(u - x, v - z),
    rows = Math.ceil(w / 0.97);
  const h = y + (y ? 1.42 : 1.17);
  slab(0, w, y, y + 0.16, 0, 0.049, edge);
  for (let j = 0; j < rows; j++) wall.wall((w * j) / rows, (w * (j + 1)) / rows, y + 0.143, h, 0.011, art.oak);
  slab(0, w, h - 0.013, h + 0.075, 0, 0.046, wood);
  slab(0, w, h + 0.05, h + 0.097, 0, 0.081, shine);
  slab(0, w, Y - 0.451, Y - 0.136, 0, 0.061, wood);
  slab(0, w, Y - 0.467, Y - 0.392, 0, 0.078, brass);
}
function shell(room) {
  const { art, box } = room;
  const trim = (x, z, u, v, y, Y) => {
    const dx = Math.sign(u - x),
      dz = Math.sign(v - z);
    panelling(room, front(room, x, z, dx, dz), x, z, u, v, y, Y);
  };
  partitions((x, z, u, v, y, Y) => {
    const along = v - z > u - x;
    box(x, z, u, v, y, Y, plaster, { kind: y >= LEVEL ? 6 : 5 });
    if (y !== 0 && y !== LEVEL) return;
    // Apply mouldings only to the faces that back onto a playable room.
    const inside = (i, j) => spaces.some(([l, d, r, b, base, roof]) => i > l && i < r && j > d && j < b && y >= base && y < roof);
    if (along) {
      if (inside(x - 0.13, (z + v) / 2)) trim(x, z, x, v, y, Y);
      if (inside(u + 0.13, (z + v) / 2)) trim(u, v, u, z, y, Y);
    } else {
      if (inside((x + u) / 2, z - 0.13)) trim(u, z, x, z, y, Y);
      if (inside((x + u) / 2, v + 0.13)) trim(x, v, u, v, y, Y);
    }
  });
  const a = WEST.width / 2;
  // Inside the projecting arch, below the existing oriel.
  const reveal = 0.244;
  const west = front(room, reveal, 0, 0, -1);
  for (const s of both) {
    const z = s < 0 ? -LOBBY : a,
      v = s < 0 ? -a : LOBBY;
    box(0.109, z, reveal, v, 0, CEIL, plaster);
    box(WEST.x + 0.021, s * a - 0.03, reveal + 0.06, s * a + 0.03, 0, WEST.head + 0.058, wood);
    trim(reveal, v, reveal, z, 0, CEIL);
    west.pane(3.66 * s - 1.08, 3.66 * s + 1.08, 1.49, 3.94, 0.012, art.lattice, 0.143, wood, glass);
    west.slab(3.66 * s - 0.056, 3.66 * s + 0.056, 1.452, 3.971, 0.154, 0.19, bronze);
  }
  box(0.109, -a, reveal, a, WEST.head, CEIL, plaster);
  box(WEST.x + 0.022, -a, reveal + 0.06, a, WEST.head, WEST.head + 0.073, wood);
  west.pane(-1.48, 1.48, 2.775, 3.49, 0.029, art.mall);
  for (const d of entrances.slice(1, 3)) {
    const { head, width, nz, z } = d;
    const l = AXIS - width / 2,
      r = AXIS + width / 2;
    const inner = z - nz * 0.253,
      outer = z - nz * 0.11;
    const cut = (x, u, y) => box(x, Math.min(inner, outer), u, Math.max(inner, outer), y, CEIL, plaster);
    cut(GALLERY, l, 0);
    cut(r, WAY, 0);
    cut(l, r, head);
    if (nz < 0) {
      trim(GALLERY, inner, l, inner, 0, CEIL);
      trim(r, inner, WAY, inner, 0, CEIL);
    } else {
      trim(l, inner, GALLERY, inner, 0, CEIL);
      trim(WAY, inner, r, inner, 0, CEIL);
    }
    const end = front(room, AXIS, inner, -nz, 0);
    end.pane(-1.34, 1.34, head + 0.24, head + 0.89, 0.024, nz > 0 ? art.north : art.washington);
  }
  const view = front(room, EAST - 0.208, 0, 0, 1);
  view.slab(-25.15, -1.04, 3.62, CEIL, -0.12, 0.001, wood);
  for (const d of GARDEN) {
    view.pane(d.z - 1.285, d.z + 1.285, d.head + 0.34, d.head + 0.92, 0.034, art.garden);
  }
  // Trim the wall opposite the Ingalls Mall entry.
  const end = front(room, WAY - 0.104, 0.76, 0, 1);
  end.pane(-0.996, 0.996, 1.45, 4.021, 0.016, art.glass, 0.126, wood, glass);
  for (const s of both) end.slab(s * 1.22 - 0.081, s * 1.22 + 0.081, 0, 4.39, 0, 0.173, wood);
}

// Three bands of oak break up the long corridors. Interrupted at
// both the lounge passages, the flights and the café entrances.
function doorway(room, x, z, dx, dz, y, half, tile) {
  const a = front(room, x, z, dx, dz);
  for (const s of both) {
    const u = s * (half + 0.114);
    a.slab(u - 0.114, u + 0.114, y, y + 3.34, -0.31, 0.008, wood);
    for (const k of [0, 2.97, 3.11]) a.slab(u - 0.157, u + 0.157, y + k, y + k + 0.117, -0.34, 0.034, k === 0 ? stain : brass);
  }
  a.slab(-half - 0.29, half + 0.29, y + 3.266, y + 3.44, -0.316, 0.038, stain);
  if (tile) a.pane(-1.293, 1.293, y + 3.455, y + 4.09, -0.05, tile, 0.13, wood);
}
function column(room, x, z, y, Y) {
  const { m } = room;
  const block = (w, a, b, k) => m.box(w, b - a, w, x, (a + b) / 2, z, k);
  block(0.423, y, Y, stain);
  block(0.59, y, y + 0.29, edge);
  block(0.467, y + 0.29, y + 1.25, wood);
  block(0.505, y + 1.18, y + 1.285, shine);
  block(0.494, Y - 0.99, Y - 0.42, wood);
  block(0.593, Y - 0.72, Y - 0.569, brass);
  block(0.691, Y - 0.569, Y - 0.35, stain);
  block(0.883, Y - 0.35, Y - 0.146, wood);
}

// A faceted milk-glass lantern with a shallow, pierced brass skirt.
function lantern({ m, post }, x, z, y, Y, size = 1) {
  const h = 0.49 * size,
    b = y - h,
    r = 0.175 * size;
  post(x, z, y, Y, 0.018, bronze, 0.018, 5);
  post(x, z, y - 0.119 * size, y, r * 1.41, bronze, r * 0.32);
  post(x, z, b, y - 0.114 * size, r, wax, r * 1.19, 8, lit);
  post(x, z, b - 0.06 * size, b + 0.024 * size, r * 0.964, bronze, r * 1.079);
  post(x, z, b - 0.155 * size, b - 0.032 * size, r * 0.26, brass, r * 0.924);
  for (const s of both)
    for (const a of both) {
      const u = s * r * 0.696,
        v = a * r * 0.696;
      m.rod([x + u, y - h, z + v], [x + u * 1.2, y - 0.12 * size, z + v * 1.2], 0.013, brass, {}, 4, 0.013, false);
    }
}
function sconces(room, wall, x, z, dx, dz, a, y) {
  const { slab } = wall;
  slab(a - 0.097, a + 0.097, y - 0.22, y + 0.205, 0, 0.047, bronze);
  slab(a - 0.038, a + 0.038, y - 0.18, y - 0.129, 0.047, 0.325, brass);
  const k = x + dx * a - dz * 0.287,
    d = z + dz * a + dx * 0.287;
  room.post(k, d, y - 0.167, y - 0.067, 0.056, brass, 0.143);
  room.post(k, d, y - 0.072, y + 0.225, 0.124, wax, 0.149, 7, lit);
  room.post(k, d, y + 0.214, y + 0.246, 0.163, brass);
}
function landings(room) {
  const { art, box, m, top, post } = room;
  const centre = (x, z, y, Y, depth = SIDE) => {
    box(x, z, x + RUN, z + depth, -0.143, Y - 0.052, 0xb39e7e);
    box(x - 0.023, z, x + RUN + 0.012, z + depth, Y - 0.057, Y, stone);
    box(x - 0.024, z + 0.18, x + RUN + 0.012, z + depth - 0.18, Y - 0.023, Y + 0.002, pine);
    box(x - 0.026, z + 0.18, x + 0.015, z + depth - 0.18, Y - 0.048, Y + 0.003, brass);
    for (const s of both) {
      const v = z + depth / 2 + s * (depth / 2 - 0.41);
      box(x, v - 0.022, x + RUN, v + 0.022, Y - 0.01, Y + 0.005, brass);
    }
  };
  // Both flights share the landing, with the runner continuing up
  // and turning into the concourse at the top.
  for (let i = 0; i < TREADS; i++) {
    const x = STAIR + i * RUN;
    centre(x, LANDING, 0, STEP * (i + 1));
    const h = LEVEL - STEP * i,
      z = MID;
    box(x, z, x + RUN, STAIR_TOP, -0.143, h - 0.052, 0xb39e7e);
    box(x - 0.011, z, x + RUN + 0.023, STAIR_TOP, h - 0.057, h, stone);
    box(x - 0.011, z + 0.18, x + RUN + 0.024, STAIR_TOP - 0.18, h - 0.023, h + 0.002, pine);
    box(x + RUN - 0.015, z + 0.18, x + RUN + 0.026, STAIR_TOP - 0.18, h - 0.048, h + 0.003, brass);
    for (const s of both) {
      const v = z + SIDE / 2 + s * (SIDE / 2 - 0.41);
      box(x, v - 0.022, x + RUN, v + 0.022, h - 0.01, h + 0.005, brass);
    }
  }
  box(TURN, LANDING, END, STAIR_TOP, -0.11, LEVEL / 2 - 0.011, ankle);
  flags(room, TURN, LANDING, END, STAIR_TOP, LEVEL / 2, art.slate, 3.31);
  top(TURN + 0.012, LANDING + 0.177, END - 0.231, STAIR_TOP - 0.177, LEVEL / 2 + 0.016, art.rug, hue, floor);
  for (const [z, y, Y] of [
    [LANDING + 0.194, 0, LEVEL / 2],
    [MID - 0.092, 0, LEVEL / 2],
    [MID + 0.092, LEVEL, LEVEL / 2],
    [STAIR_TOP - 0.194, LEVEL, LEVEL / 2]
  ]) {
    m.rod([STAIR, y + 0.965, z], [TURN, Y + 0.965, z], 0.056, wood, {}, 8);
    m.rod([STAIR, y + 0.825, z], [TURN, Y + 0.825, z], 0.026, brass, {}, 6);
    const inner = Math.abs(z - MID) < 1;
    for (let j = 0; j <= TREADS; j += inner ? 1 : 3) {
      const x = STAIR + RUN * j,
        h = y + ((Y - y) * j) / TREADS;
      post(x, z, h - 0.07, h + 0.92, 0.027, bronze);
      post(x, z, h + 0.782, h + 0.859, 0.052, brass, 0.043, 5);
      post(x, z, h + 0.26, h + 0.425, 0.039, bronze, 0.061, 5);
    }
  }
  // Cap off the difference in level between the two inside rails.
  const join = (z) => m.face([STAIR, 0, z], [TURN, LEVEL / 2, z], [TURN, LEVEL / 2 + 0.173, z], [STAIR, LEVEL + 0.055, z], wood);
  join(MID + 0.086);
  join(MID - 0.086);
  m.face(
    [STAIR, LEVEL + 0.055, MID + 0.086],
    [TURN, LEVEL / 2 + 0.173, MID + 0.086],
    [TURN, LEVEL / 2 + 0.173, MID - 0.086],
    [STAIR, LEVEL + 0.055, MID - 0.086],
    shine
  );
  for (const [x, z, y] of [
    [STAIR, MID - 0.09, 0],
    [STAIR, MID + 0.09, LEVEL],
    [TURN, MID, LEVEL / 2]
  ]) {
    box(x - 0.16, z - 0.14, x + 0.16, z + 0.14, y, y + 1.14, stain);
    post(x, z, y + 1, y + 1.19, 0.239, wood, 0.201);
    post(x, z, y + 1.18, y + 1.35, 0.072, brass, 0.128);
    post(x, z, y + 1.35, y + 1.412, 0.128, gilt, 0.055);
  }
  // The two side lights sit below the taller river roundel.
  const back = front(room, END - 0.12, MID, 0, 1);
  for (const s of [-1, 0, 1]) {
    const a = s * 2.687;
    const w = s ? 0.936 : 1.412;
    const head = s ? 8.86 : 9.74;
    back.slab(a - w - 0.15, a + w + 0.15, 3.34, head + 0.17, 0, 0.13, stain);
    back.pane(a - w, a + w, 3.7, head, 0.143, s ? art.lattice : art.glass, 0.035, brass, s ? paint : glass);
    back.slab(a - w - 0.179, a + w + 0.179, 3.48, 3.68, 0, 0.297, stone);
    back.slab(a - w - 0.167, a + w + 0.167, head + 0.12, head + 0.24, 0, 0.19, brass);
    if (s)
      for (let j = 1; j < 4; j++) {
        const v = 3.7 + (j * (head - 3.7)) / 4;
        back.slab(a - w, a + w, v - 0.036, v + 0.036, 0.169, 0.221, bronze);
      }
  }
  for (const s of both) {
    const z = MID + s * (SIDE - 0.105),
      dx = -s;
    const side = front(room, 26.66, z, dx, 0);
    side.pane(-1.77, 1.77, 6.03, 8.79, 0.083, art.tower, 0.139, stain);
    for (const a of [-3.11, 3.11]) sconces(room, side, 26.66, z, dx, 0, a, 5.61);
    lantern(room, 24.53, MID + s * 2.1, 8.7, 11.49, 1.56);
  }
  front(room, WAY - 0.104, (LANDING + MID) / 2, 0, 1).pane(-1.496, 1.496, 5.06, 5.785, 0.018, art.up);
  front(room, CONCOURSE + 0.106, 9.34, 0, -1).pane(-1.485, 1.485, 7.041, 7.775, 0.04, art.mezz);
}
function chandelier(room, x, z, y, Y, r, n) {
  const { m, post } = room;
  post(x, z, y + 0.02, Y, 0.035, bronze);
  post(x, z, y + 0.3, y + 0.73, 0.139, brass, 0.04);
  post(x, z, y - 0.335, y + 0.319, 0.107, bronze, 0.213);
  post(x, z, y - 0.42, y - 0.278, 0.04, gilt, 0.162);
  let last;
  for (let i = 0; i <= n; i++) {
    const a = (tau * i) / n,
      dx = Math.sin(a) * r,
      dz = Math.cos(a) * r;
    const t = [x + dx, y, z + dz];
    if (last) {
      m.rod(last, t, 0.057, brass, {}, 5, 0.057, false);
      m.rod([last[0], y - 0.148, last[2]], [t[0], y - 0.148, t[2]], 0.021, bronze, {}, 5, 0.021, false);
    }
    last = t;
    if (i === n) break;
    const u = t[0],
      v = t[2];
    post(u, v, y - 0.264, y + 0.136, 0.02, bronze, 0.04, 5);
    post(u, v, y + 0.109, y + 0.208, 0.047, brass, 0.115, 6);
    post(u, v, y + 0.189, y + 0.54, 0.095, wax, 0.077, 7, lit);
    post(u, v, y - 0.344, y - 0.246, 0.039, gilt, 0.073, 5);
    if (i % 2 === 0) {
      m.rod([x, y + 0.74, z], t, 0.019, bronze, {}, 4, 0.019, false);
      m.rod([x, y - 0.08, z], t, 0.031, brass, {}, 4, 0.031, false);
    }
  }
}

// Low seats with rolled arms in the lounge, bench seats in the garden
// aisle, bent backs on the dining and ballroom chairs.
function chair({ m, post }, { x, z, y, yaw, style }) {
  const s = Math.round(Math.sin(yaw)),
    c = Math.round(Math.cos(yaw));
  const at = (i, j, k) => [x + i * c + k * s, y + j, z + k * c - i * s];
  const box = (w, h, d, i, j, k, col) => m.box(c ? w : d, h, c ? d : w, ...at(i, j, k), col);
  const club = style === 'club',
    window = style === 'window';
  const seat = club || window ? 0.445 : 0.46;
  const w = club ? 0.819 : window ? 1.316 : 0.531,
    d = club ? 0.798 : window ? 0.644 : 0.527;
  const fabric = club ? 0x8e3827 : window ? 0x33645a : style === 'cafe' ? 0x41616a : 0x842d24;
  box(w, 0.091, d, 0, seat - 0.128, 0, stain);
  box(w, 0.112, d, 0, seat - 0.056, 0.012, fabric);
  if (window) {
    box(w - 0.068, 0.293, d - 0.047, 0, 0.16, 0, wood);
    box(w, 0.081, d, 0, 0.052, 0, stain);
    for (const sign of both) box(0.464, 0.168, 0.012, 0.319 * sign, 0.179, d / 2, shine);
    return;
  }
  for (const sign of both) {
    const left = (w * 0.5 - 0.054) * sign;
    for (const k of both) {
      const [u, , v] = at(left, 0, k * (d / 2 - 0.066));
      post(u, v, y, y + 0.326, 0.024, wood, 0.044, 5);
    }
    if (club) {
      box(0.136, 0.346, 0.71, left, 0.477, -0.041, red);
      m.rod(at(left, 0.652, 0.293), at(left, 0.652, -0.282), 0.079, fabric, {}, 7);
      box(0.137, 0.53, 0.12, left, 0.658, -0.271, red);
      m.rod(at(left, 0.63, 0.331), at(left, 0.63, 0.361), 0.017, brass, {}, 6);
    } else {
      const u = at(left, 0.295, -0.202),
        v = at(left, 0.921, -0.312);
      m.rod(u, v, 0.027, wood, {}, 5);
    }
  }
  if (club) {
    box(0.59, 0.593, 0.149, 0, 0.685, -0.313, fabric);
    m.rod(at(-0.326, 0.971, -0.327), at(0.326, 0.971, -0.327), 0.058, red, {}, 8);
    for (const value of [-0.156, 0, 0.156]) m.rod(at(value, 0.81, -0.245), at(value, 0.81, -0.23), 0.017, stain, {}, 5);
  } else {
    box(w - 0.036, 0.206, 0.035, 0, 0.784, -0.293, fabric);
    box(w - 0.014, 0.053, 0.044, 0, 0.905, -0.314, wood);
    for (const a of [-0.154, 0.154]) box(0.029, 0.237, 0.028, a, 0.58, -0.253, wood);
  }
}
function reading({ m }, x, z, h, i = 0) {
  const cover = [0x75322a, teal, wood, 0x38547a][i % 4];
  m.box(0.216, 0.012, 0.29, x, h + 0.006, z, cover);
  m.box(0.208, 0.026, 0.28, x, h + 0.02, z, paper);
  m.box(0.216, 0.009, 0.29, x, h + 0.037, z, cover);
  m.box(0.152, 0.002, 0.02, x, h + 0.043, z - 0.064, gilt);
}
function tableLamp({ post }, x, z, y) {
  post(x, z, y, y + 0.061, 0.114, bronze, 0.079);
  post(x, z, y + 0.06, y + 0.389, 0.021, brass);
  post(x, z, y + 0.289, y + 0.49, 0.193, wax, 0.116, 10, light);
  post(x, z, y + 0.284, y + 0.308, 0.2, bronze, 0.186);
  post(x, z, y + 0.49, y + 0.541, 0.03, brass, 0.012);
}
function fittings(room) {
  const { m, art, box, top, post } = room;
  for (const [x, z, u, v, y, Y, type] of fixtures) {
    const cx = (x + u) / 2,
      cz = (z + v) / 2;
    if (type === 'case') {
      box(x, z, u, v, y, Y, wood);
      box(x, z - 0.06, u + 0.057, v + 0.06, Y - 0.073, Y + 0.019, shine);
      const side = front(room, u, cz, 0, -1);
      for (let i = 0, n = Math.ceil((v - z) / 2.45); i < n; i++) {
        const a = (z - v) / 2 + ((v - z) * i) / n;
        side.pane(a + 0.067, a + (v - z) / n - 0.067, y + 0.211, Y - 0.156, 0.012, art.books);
      }
    }
    if (type === 'low') {
      box(x, z, u, v, Y - 0.094, Y, wood);
      box(x + 0.038, z + 0.035, u - 0.038, v - 0.035, Y - 0.136, Y - 0.094, stain);
      for (const l of [x + 0.077, u - 0.077]) for (const d of [z + 0.078, v - 0.078]) post(l, d, 0, Y - 0.114, 0.027, wood, 0.049, 5);
      if (u - x > 2) for (let i = 0; i < 3; i++) reading(room, x + 0.82 + i * 1.3, cz, Y, 3 - i);
      else {
        reading(room, cx - 0.076, cz + 0.176, Y, 1);
        tableLamp(room, cx + 0.139, cz - 0.207, Y);
      }
    }
    if (type === 'sofa') {
      box(x, z, u, v, 0, 0.327, wood);
      box(x, z + 0.759, u, v, 0.31, 0.872, red);
      for (let i = 0; i < 6; i++) {
        const a = x + ((u - x) * i) / 6,
          b = a + (u - x) / 6;
        box(a + 0.007, z, b - 0.007, z + 0.838, 0.291, 0.442, 0x983b2b);
        box(a + 0.007, z + 0.778, b - 0.007, v + 0.014, 0.44, 0.964, 0x923a2f);
      }
      for (const d of [x + 0.075, u - 0.075]) m.rod([d, 0.589, z], [d, 0.589, v], 0.136, red, {}, 7);
    }
    if (type === 'ticket' || type === 'info') {
      const ticket = type === 'ticket',
        panel = front(room, ticket ? u : cx, ticket ? cz : v, ticket ? 0 : 1, ticket ? -1 : 0);
      const w = (ticket ? v - z : u - x) / 2;
      box(x, z, u, v, 0, Y - 0.061, stain);
      box(x - 0.061, z - 0.048, u + 0.052, v + 0.051, Y - 0.088, Y, shine);
      panel.slab(-w, w, 0.062, 0.152, 0, 0.034, brass);
      for (let i = 0; i < 6; i++) {
        const a = w * (i / 3 - 1);
        panel.wall(a, a + w / 3, 0.149, Y - 0.117, 0.012, art.oak);
      }
      panel.pane(-1.173, 1.173, 0.318, 0.85, 0.026, ticket ? art.tickets : art.info);
      const side = front(room, ticket ? GALLERY + 0.111 : cx, ticket ? cz : -LOBBY + 0.112, ticket ? 0 : 1, ticket ? -1 : 0);
      side.pane(-1.964, 1.965, 2.57, 3.48, 0.019, ticket ? art.theatre : art.name, 0.092, wood);
      for (const s of both) {
        const a = ticket ? cx : cx + s * 2.028,
          b = ticket ? cz + s * 2.31 : cz;
        tableLamp(room, a, b, Y);
        reading(room, a + 0.177, b + 0.21, Y, ticket ? 2 : 3);
      }
      if (ticket) {
        for (const s of both) {
          const d = cz + s * 1.706;
          box(x - 0.318, d - 0.154, u + 0.068, d + 0.154, Y, 3.637, wood);
          for (let j = 0; j < 5; j++) post(u - 0.045, d + s * (0.231 + 0.276 * j), Y, 3.512, 0.021, brass);
        }
        panel.slab(-w, w, 3.55, 3.88, -1.36, 0.15, wood);
        panel.slab(-w, w, 3.69, 3.76, 0.141, 0.185, brass);
      } else {
        box(cx - 1.352, cz - 0.05, cx - 0.972, cz + 0.032, 1.181, 1.437, dark);
        box(cx - 1.204, cz - 0.032, cx - 1.12, cz + 0.042, Y, 1.182, bronze);
        for (let i = 0; i < 4; i++) {
          m.box(0.186, 0.19, 0.039, cx + 0.47 + i * 0.186, Y + 0.119, cz, [teal, red, pine, brass][i]);
        }
        m.box(0.83, 0.09, 0.273, cx + 0.75, Y + 0.041, cz, stain);
      }
    }
  }
  const mantel = front(room, 5.32, -14.885, 0, -1);
  mantel.slab(-2.34, 2.34, 0, 3.72, -0.89, -0.031, 0x9a6b4d);
  mantel.slab(-2.423, 2.423, 0, 0.217, -0.9, 0.125, stain);
  mantel.wall(-2.314, 2.314, 0.216, 2.446, -0.022, art.tiles);
  mantel.slab(-1.383, 1.383, 0.208, 1.815, -0.018, 0.034, edge);
  mantel.slab(-1.146, 1.146, 0.208, 1.644, 0.032, 0.04, 0x140f0e);
  for (const s of both) mantel.slab(1.326 * s - 0.109, 1.326 * s + 0.109, 0.234, 1.855, 0.032, 0.165, bronze);
  mantel.slab(-2.462, 2.462, 2.318, 2.444, -0.861, 0.224, wood);
  mantel.slab(-2.362, 2.362, 2.297, 2.335, -0.859, 0.136, shine);
  mantel.pane(-0.945, 0.945, 2.524, 3.616, 0.01, art.tower, 0.033, brass);
  mantel.slab(-2.421, 2.421, 3.674, 3.785, -0.88, 0.125, stain);
  for (const d of [-1.769, 1.769]) sconces(room, mantel, 5.32, -14.885, 0, -1, d, 2.984);
  for (let i = 0; i < 3; i++) {
    const y = 0.289 + i * 0.137;
    m.rod([5.495, y, -15.72 + i * 0.088], [5.495, y + 0.037, -14.11 - i * 0.091], 0.095, 0x522c20, {}, 7);
  }
  for (let i = 0; i < 9; i++) {
    const z = -15.645 + i * 0.19;
    m.rod([5.604, 0.204, z], [5.657, 0.634, z], 0.021, dark, {}, 5);
  }
  m.rod([5.646, 0.613, -15.73], [5.646, 0.613, -14.03], 0.028, dark);
  top(5.834, -12.285, 10.062, -8.36, 0.013, art.rug, hue, floor);
  top(5.834, -24.051, 10.062, -18.162, 0.013, art.rug, hue, floor);
  top(5.341, 3.045, 11.371, 6.212, 0.012, art.rug, hue, floor);
  for (const y of [-22.6, -18.31, -10.706]) {
    front(room, GALLERY - 0.107, y, 0, 1).pane(-1.1, 1.1, 1.47, 3.671, 0.019, art.lattice, 0.143, stain, glass);
  }
  for (const s of both)
    front(room, 9.68 + s * 2.527, FAR + 0.107, 1, 0).pane(-1.38, 1.38, 1.427, 3.989, 0.02, art.lattice, 0.113, wood, glass);
  front(room, 8.36, LOBBY - 0.107, -1, 0).pane(-1.52, 1.52, 1.37, 3.767, 0.019, art.tower, 0.09, stain);
}

function cafe(room) {
  const { art, post, box, m } = room;
  for (const [x, z] of tables) {
    box(x - 0.67, z - 0.58, x + 0.67, z + 0.58, 0.716, 0.79, shine);
    box(x - 0.583, z - 0.467, x + 0.583, z + 0.467, 0.645, 0.718, stain);
    for (const s of both) {
      post(x + s * 0.464, z, 0.064, 0.677, 0.055, teal, 0.065, 6);
      m.box(0.084, 0.067, 0.838, x + s * 0.464, 0.051, z, teal);
    }
    const k = Math.round(z + x) % 4;
    if (k === 0 || k === 2) reading(room, x - 0.21, z, 0.79, k);
    else {
      post(x + 0.224, z, 0.79, 0.813, 0.161, paper, 0.176);
      post(x + 0.224, z, 0.813, 0.892, 0.083, 0xbc7333, 0.043);
    }
    box(x + 0.422, z - 0.093, x + 0.497, z + 0.106, 0.79, 0.923, pine);
    box(x + 0.421, z - 0.065, x + 0.485, z + 0.064, 0.856, 0.955, ivory);
  }
  const back = front(room, (EAST_END + WAY) / 2, BACK - 0.108, -1, 0);
  // Maizie's. Leave the server and both hand-off points, including
  // the space occupied by a moving cup, clear at the coffee machine.
  for (const [x, z, u, v, y, Y, key] of fixtures) {
    if (key === 'fridge') {
      box(x, z, u, v, y, Y, teal);
      for (let j = 0; j < 3; j++) {
        const a = x + 0.081 + j * 1.46;
        box(a, z + 0.89, a + 1.39, z + 0.94, 0.21, Y - 0.121, 0x2b4041);
        for (let k = 0; k < 4; k++) {
          const h = 0.27 + k * 0.414;
          box(a, z + 0.91, a + 1.39, z + 1.039, h, h + 0.033, paper);
          for (let i = 0; i < 6; i++) {
            const d = a + 0.128 + i * 0.197;
            box(d, z + 0.922, d + 0.11, z + 1.01, h + 0.031, h + 0.261, [red, paper, brass, teal][(i + j + k) % 4]);
          }
        }
      }
    }
    if (key === 'shelf') {
      box(x, z, u, v, 0, 0.862, teal);
      box(x, z, u, v, 0.851, 0.926, shine);
      for (let j = 0; j < 7; j++) {
        const a = x + 0.24 + j * 1.432;
        box(a, z + 0.182, a + 1.033, v - 0.136, 0.912, 1.043, wood);
        for (let i = 0; i < 4; i++) {
          box(a + i * 0.262, z + 0.19, a + i * 0.262 + 0.246, v - 0.192, 1.028, 1.074, (i + j) % 2 ? 0xb98241 : 0x799148);
        }
        box(a + 0.449, v - 0.136, a + 0.615, v - 0.093, 0.929, 1.026, paper);
        for (const b of [a, a + 1.041]) post(b, z + 0.394, 0.923, 1.486, 0.026, dark);
        box(a - 0.029, z + 0.148, a + 1.091, v - 0.127, 1.452, 1.524, dark);
        box(a, z + 0.154, a + 1.061, v - 0.148, 1.42, 1.456, ivory, light);
      }
    }
    if (key === 'counter') {
      const face = front(room, RAIL[0], z, -1, 0);
      box(x, z, u, v, 0, 0.94, teal);
      box(x - 0.013, z - 0.027, u, v + 0.047, 0.939, 1, shine);
      face.slab(-7.86, 7.2, 0.018, 0.129, 0.006, 0.054, stain);
      for (let i = 0; i < 34; i++) {
        const a = -7.67 + 0.439 * i;
        face.slab(a, a + 0.065, 0.128, 0.931, 0, 0.043, 0x33554a);
      }
      face.pane(-1.026, 1.026, 0.294, 0.759, 0.055, art.coffee);
      for (const d of [27.94, 37.52, 39.61]) {
        box(d - 0.379, z + 0.19, d + 0.253, z + 0.568, 1, 1.042, dark);
        post(d, z + 0.357, 1.031, 1.437, 0.134, 0xc1bcac, 0.138);
        post(d, z + 0.357, 1.427, 1.516, 0.148, pine, 0.126);
        box(d - 0.046, z + 0.169, d + 0.048, z + 0.281, 1.13, 1.242, dark);
      }
      for (let i = 0; i < 5; i++) {
        box(28.847 + 0.26 * i, z + 0.288, 29.07 + 0.26 * i, z + 0.511, 1, 1.27 + i * 0.015, [brass, red, wood, teal, stain][i]);
      }
    }
    if (key === 'pastry') {
      box(x, z, u, v, 0, 0.893, wood);
      for (const a of [x, x + 1.371, u]) for (const d of [z + 0.033, v - 0.026]) post(a, d, 0.884, Y, 0.029, dark);
      box(x - 0.03, z, u, v, Y - 0.044, Y, dark);
      for (let j = 0; j < 2; j++) {
        const h = 0.903 + j * 0.268;
        box(x, z, u, v, h - 0.02, h + 0.019, ivory);
        for (let i = 0; i < 10; i++) {
          const a = x + 0.167 + 0.263 * i,
            d = z + 0.288;
          post(a, d, h + 0.021, h + 0.103, 0.071, 0x935e31, 0.111, 6);
          post(a, d, h + 0.102, h + 0.165, 0.108, (i + j) % 3 ? 0xd29443 : 0x67372b, 0.062, 6);
        }
      }
    }
    if (key === 'display') {
      box(x, z, u, v, 0, 0.927, pine);
      box(x, z, u, v, 0.927, 1, paper);
      for (let i = 0; i < 5; i++) {
        const a = RAIL[0] + 3.029 * i - 6.01;
        const panel = front(room, a, v - 0.133, -1, 0);
        if (i === 2) panel.pane(-2, 2, 1.679, 4.133, 0.044, art.cafe, 0.2, dark);
        else {
          panel.pane(-1.146, 1.146, 1.112, 2.469, 0.031, art.tiles);
          for (let j = 0; j < 2; j++) {
            const h = 1.4 + 0.38 * j;
            panel.slab(-1.114, 1.114, h, h + 0.035, 0.061, 0.39, wood);
            for (let k = 0; k < 7; k++) {
              const t = k * 0.273 - 0.821;
              panel.slab(t - 0.079, t + 0.079, h + 0.034, h + 0.26, 0.201, 0.338, [paper, brass, teal, red][(i + k) % 4]);
            }
          }
        }
      }
    }
  }
  const serving = front(room, 33.46, BALL + 0.108, 1, 0);
  serving.pane(-2.23, 2.23, 2.374, 3.49, 0.022, art.kitchen, 0.072, teal);
  for (const a of [-9, -6, -3, 3, 6, 9]) {
    back.pane(a - 0.96, a + 0.96, 3.1, 3.816, 0.023, art.border, 0.042, wood);
  }
  coffeeMachine(room, ...RAIL);
  for (const z of [17.23, 22.5, 27.86, 33.23]) {
    const side = front(room, EAST_END - 0.11, z, 0, 1);
    side.pane(-1.494, 1.494, 1.465, 4.054, 0.013, art.lattice, 0.086, wood, glass);
    side.slab(-0.046, 0.046, 1.43, 4.1, 0.094, 0.139, bronze);
    side.slab(-1.503, 1.503, 3.303, 3.363, 0.094, 0.139, bronze);
  }
  for (const z of [21, 26.45]) for (const x of [26.35, 30.82, 35.29, 39.26]) lantern(room, x, z, 3.437, CEIL, 1.218);
  for (const x of [25.43, 29.62, 33.52, 37.32]) lantern(room, x, 33, 3.961, CEIL, 1.1);
}

function ballroom(room) {
  const { art, box, m, top } = room;
  const floor = LEVEL,
    centre = (WAY + EAST_END) / 2,
    mid = (BALL + BACK) / 2;
  // A sprung maple floor, crossed ribbons of brass and walnut,
  // a low platform and a fan of organ-fold curtains on the north end.
  for (const s of both) {
    for (const [d, w, k] of [
      [0.723, 0.216, stain],
      [0.882, 0.069, brass],
      [1.011, 0.084, wood]
    ]) {
      const a = centre + s * ((EAST_END - WAY) / 2 - d),
        b = mid + s * ((BACK - BALL) / 2 - d);
      box(a - w / 2, BALL + d, a + w / 2, BACK - d, floor - 0.025, floor + 0.008, k);
      box(WAY + d, b - w / 2, EAST_END - d, b + w / 2, floor - 0.028, floor + 0.012, k);
    }
  }
  const north = front(room, centre, BALL + 0.111, 1, 0);
  const south = front(room, centre, BACK - 0.121, -1, 0);
  const stage = fixtures.find((r) => r[6] === 'dais');
  box(...stage.slice(0, 6), wood);
  top(stage[0], stage[1], stage[2], stage[3], stage[5] + 0.008, art.parquet);
  box(stage[0] - 0.025, stage[3] - 0.09, stage[2] + 0.025, stage[3] + 0.027, stage[5] - 0.067, stage[5], shine);
  north.slab(-4.84, 4.84, LEVEL + 0.616, 11.75, 0, 0.036, red);
  for (let j = 0; j < 38; j++) {
    const a = -4.825 + j * 0.253;
    north.slab(a, a + 0.198, LEVEL + 0.61, 11.72, 0.02, 0.187, j % 2 ? 0x892821 : 0x73251d);
    north.slab(a + 0.06, a + 0.112, LEVEL + 0.61, 11.72, 0.182, 0.204, 0x962e21);
  }
  north.slab(-4.94, 4.94, 11.29, 11.696, 0, 0.246, stain);
  north.slab(-4.891, 4.891, 11.19, 11.33, 0.03, 0.295, brass);
  north.pane(-2.016, 2.016, 8.811, 9.812, 0.228, art.name, 0.073, wood);
  for (const s of both)
    for (const wall of [north, south]) {
      const u = 6.911 * s;
      wall.pane(u - 1.262, u + 1.262, LEVEL + 1.743, HIGH - 1.234, 0.014, art.lattice, 0.127, wood, glass);
      wall.slab(u - 0.05, u + 0.05, LEVEL + 1.726, HIGH - 1.212, 0.14, 0.212, bronze);
      wall.slab(u - 1.294, u + 1.294, HIGH - 2.735, HIGH - 2.652, 0.14, 0.212, bronze);
    }
  for (const u of [-3.137, 0, 3.137])
    south.pane(u - 1.34, u + 1.34, LEVEL + 1.736, HIGH - 1.244, 0.034, art.glass, 0.127, brass, glass);
  for (const s of both) {
    const x = centre + s * ((EAST_END - WAY) / 2 - 0.127);
    const wall = front(room, x, mid, 0, s);
    for (const d of [-9.652, -4.832, 0, 4.832, 9.652]) {
      if (s > 0) {
        wall.pane(d - 1.437, d + 1.437, LEVEL + 1.76, HIGH - 1.08, 0.012, art.lattice, 0.131, wood, glass);
        for (const u of [-0.48, 0.48]) wall.slab(d + u - 0.035, d + u + 0.035, LEVEL + 1.732, HIGH - 1.08, 0.136, 0.178, wood);
        wall.slab(d - 1.437, d + 1.437, HIGH - 2.648, HIGH - 2.575, 0.134, 0.176, wood);
      } else wall.pane(d - 1.121, d + 1.121, HIGH - 2.919, HIGH - 1.185, 0.014, art.border, 0.085, wood);
    }
  }
  for (let j = 0; j < 7; j++) {
    const z = BALL + (j * (BACK - BALL)) / 6;
    if (j !== 0 && j !== 6) {
      box(WAY, z - 0.193, EAST_END, z + 0.193, HIGH - 0.572, HIGH - 0.234, wood);
      box(WAY, z - 0.146, EAST_END, z + 0.146, HIGH - 0.659, HIGH - 0.569, brass);
      for (const s of both) {
        const x = centre + s * ((EAST_END - WAY) / 2 - 0.311);
        const d = x - 1.911 * s;
        m.rod([x, HIGH - 2.24, z], [d, HIGH - 0.456, z], 0.194, wood, {}, 6);
        box(x - 0.124, z - 0.242, x + 0.124, z + 0.242, HIGH - 2.385, HIGH - 0.535, stain);
      }
    }
  }
  for (const x of [27.3, 35.79]) for (const z of [19.44, 25.647, 31.953]) chandelier(room, x, z, 10.157, HIGH, 1.13, 12);
}

function corridors(room) {
  const { art, top } = room;
  for (const y of [0, LEVEL])
    for (const z of ENTRY) {
      doorway(room, WAY - 0.157, z, 0, 1, y, OPEN, y ? art.ball : art.kitchen);
    }
  doorway(room, LOUNGE_ENTRY, -LOBBY + 0.164, 1, 0, 0, LOUNGE_HALF, art.lounge);
  doorway(room, GALLERY + 0.161, -14.52, 0, -1, 0, 1.68, art.lounge);
  // These posts are set against existing piers on either side of the
  // gallery, leaving the windows and the routes past them unobstructed.
  for (const z of [-25.032, -1.195, 2.398, 11.789]) column(room, WAY, z, 0, CEIL);
  for (const z of [-42.4, -36.437, -30.1, -24.18, -18, -12, -6, 0, 6, 12, 18, 24, 30, 36]) {
    lantern(room, 18.358, z, 3.919, CEIL, 1.386);
  }
  for (const z of [-22.01, -19.1, -9.6, 9.638, 15.186, 20.737, 26.293, 31.849]) {
    const x = GALLERY + 0.109;
    const wall = front(room, x, z, 0, -1);
    wall.pane(-1.433, 1.433, 1.488, 3.827, 0.034, art.lattice, 0.098, wood, glass);
    wall.slab(-0.057, 0.057, 1.486, 3.858, 0.13, 0.164, bronze);
    wall.slab(-1.464, 1.464, 3.095, 3.168, 0.137, 0.169, bronze);
  }
  const near = front(room, WAY - 0.113, -34.84, 0, 1);
  for (let i = -1; i <= 1; i++) {
    const a = i * 3.099;
    near.slab(a - 1.206, a + 1.206, 0, 3.497, 0.016, 0.073, stain);
    for (const s of both) {
      const u = a + s * 0.559;
      near.pane(u - 0.461, u + 0.461, 0.222, 1.181, 0.077, art.oak);
      near.pane(u - 0.454, u + 0.454, 1.352, 2.821, 0.078, art.lattice, 0.039, wood, paint);
      near.slab(a + s * 0.082 - 0.021, a + s * 0.082 + 0.021, 0.9, 1.382, 0.103, 0.197, brass);
    }
    near.slab(a - 1.231, a + 1.231, 3.06, 3.19, 0.016, 0.142, brass);
  }
  near.pane(-2.048, 2.048, 3.263, 4.216, 0.084, art.theatre, 0.084);
  for (const a of [-8, -5.381, 5.381, 8]) sconces(room, near, WAY - 0.113, -34.84, 0, 1, a, 2.51);
  top(16.446, -39.28, 20.969, -29.36, 0.012, art.rug, hue, floor);
  top(16.301, 17.096, 20.59, 30.383, 0.012, art.rug, hue, floor);
  for (const y of [-21.84, -15.6, -9.84]) lantern(room, 10.253, y, 3.97, CEIL, 1.298);
  for (const x of [4.293, 11.86]) chandelier(room, x, 0, 3.387, CEIL, 0.767, 8);
  for (const z of [7.075, 14.619, 22.167, 29.725, 35.416]) lantern(room, 16.862, z, 9.85, 11.478, 2.17);
  for (const z of [5.89, 12.416, 16.809, 25.816, 30.498, 35.14]) {
    const west = front(room, CONCOURSE + 0.108, z, 0, -1);
    west.pane(-1.479, 1.479, 6.956, 10.33, 0.028, art.lattice, 0.13, wood, glass);
    west.slab(-0.053, 0.053, 6.944, 10.34, 0.148, 0.211, bronze);
  }
  for (const z of [25.991, 35.814]) {
    const east = front(room, WAY - 0.108, z, 0, 1);
    east.pane(-1.381, 1.381, 7.05, 9.221, 0.037, art.tower, 0.093);
  }
  top(14.58, 13.271, 19.816, 22.343, LEVEL + 0.011, art.rug, hue, floor);
  top(14.58, 24.269, 19.816, 33.336, LEVEL + 0.011, art.rug, hue, floor);
}

export function* prepareLeague() {
  const m = metalwork();
  const art = yield* leagueArt();
  const room = hall(m, art);
  for (const cell of spaces) {
    yield;
    surface(room, cell);
  }
  for (const make of [shell, landings, corridors, fittings, cafe, ballroom]) {
    yield;
    make(room);
  }
  yield;
  for (const seat of chairs) chair(room, seat);
  yield;
  const geometry = m.geometry({ normals: false });
  yield;
  geometry.computeVertexNormals();
  yield;
  finish(geometry);
  yield;
  const bounce = yield* leagueLight();
  return { geometry, map: art.map, bounce };
}
export function furnishLeague(group, { geometry, map, bounce }) {
  const mat = leagueMaterial(map, bounce);
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.name = 'Michigan League';
  mesh.userData.terrain = 'set';
  mesh.rotation.y = ANGLE;
  mesh.position.set(X, F, Z);
  // Reuse the hearth noise and flame shader from the backyard
  // fires. Constrain the depth and height to the opening in the tile.
  const fire = flames(mesh, 5);
  fire.mesh.name = 'League hearth';
  fire.mesh.position.set(5.52, 0.414, -14.885);
  fire.mesh.scale.set(0.285, 0.767, 0.965);
  fire.set([-2, -1, 0, 1, 2].map((i) => ({ x: 0, y: 0.04 * Math.sin(i * 5), z: i * 0.298, phase: i * 3.3 })));
  group.add(mesh);
  group.updateMatrixWorld(true);
  geometry.addEventListener('dispose', () => {
    map.dispose();
    bounce.dispose();
    mat.dispose();
  });
  return fire.mesh;
}
