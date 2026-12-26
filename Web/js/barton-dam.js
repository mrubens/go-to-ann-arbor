// Barton Dam at the south end of Barton Pond. The ten-bay outline
// comes from the water map. Proportions, colours and buoys estimated
// from the public view from the trail. https://aadl.org/steve_jensen_0983
import * as THREE from 'three/webgpu';
import { attribute, color, mix, positionLocal, smoothstep, texture, time, vec2, vec3 } from 'three/tsl';
import { parkModel, brick, stone, ink, windowPane } from './park-model.js';
import { REAL_BUILDINGS } from './building-geodata.js';
import { bridgeDecks, waterLevel } from './terrain.js';
import { SPAN, CREST, UX, UZ, RELEASE, bartonXZ, BOOMS, sections, boomPoint } from './barton-site.js';
import { buildTailwater } from './argo-dam.js';
import { gravel, bumpNormal } from './surface-tile.js';
import { MOBILE } from './device-tier.js';

const pitch = SPAN / RELEASE.length;
const iron = 0x293332,
  rail = 0x4a5452,
  edge = 0x7d8784;
const gate = 0x364440,
  moss = 0x656854,
  wet = 0x595950;
const cast = 0x918d81,
  cap = 0xbdb8a9,
  fascia = 0x625e53;
const sides = [-1, 1];

// The player's walking surface is the top of this exact ribbon. Trace
// all four edges through the dogleg around the generating station.
function crest(site, deck) {
  const { line, length } = deck.walk,
    w = deck.half,
    b = site.b;
  const edgeAt = (i, r, h) => {
    const p = line[i],
      a = line[Math.max(0, i - 1)],
      c = line[Math.min(line.length - 1, i + 1)];
    const dx = c.x - a.x,
      dz = c.z - a.z,
      s = r / Math.hypot(dx, dz);
    return [p.x - dz * s, p.y + h, p.z + dx * s];
  };
  const plate = (i, r, y, k, h, col) =>
    b.face(edgeAt(i - 1, r, y), edgeAt(i, r, y), edgeAt(i, k, h), edgeAt(i - 1, k, h), col, stone);
  for (let i = 1; i < line.length; i++) {
    plate(i, w, 0, -w, 0, 0xaca99d);
    plate(i, -w, -0.37, w, -0.37, cast);
    for (const s of sides) {
      plate(i, w * s, 0, w * s, -0.37, cast);
      plate(i, w * s, -0.26, (w + 0.045) * s, -0.21, fascia);
      plate(i, (w + 0.045) * s, -0.21, w * s, -0.16, cast);
      const o = (w - 0.071) * s;
      plate(i, o, 0.024, o, 0.13, iron);
      plate(i, o - 0.065 * s, 0.002, o + 0.038 * s, 0.002, fascia);
    }
  }
  // Share rings through every bend in the handrails. Individual
  // straight tubes leave crescent-shaped openings along the turns.
  for (const s of sides)
    for (const [h, d] of [
      [0.59, 0.02],
      [1.09, 0.033]
    ]) {
      const rings = line.map((_, i) =>
        Array.from({ length: 6 }, (_, k) => {
          const angle = (Math.PI * k) / 3;
          return edgeAt(i, (w - 0.071) * s - d * Math.cos(angle), h + d * Math.sin(angle));
        })
      );
      const tone = h > 1 ? edge : rail;
      b.skin(rings, tone);
      b.cap(rings[0], tone, undefined, true);
      b.cap(rings.at(-1), tone);
    }
  for (const i of [0, line.length - 1])
    b.face(edgeAt(i, -w, -0.37), edgeAt(i, w, -0.37), edgeAt(i, w, 0), edgeAt(i, -w, 0), cast, stone);
  const n = Math.ceil(length / 1.96);
  for (let j = 0; j <= n; j++) {
    const i = Math.round(((line.length - 1) * j) / n);
    for (const s of sides) {
      const p = (h) => edgeAt(i, (w - 0.071) * s, h);
      b.rod(p(0), p(1.105), 0.038, rail, undefined, 6);
      b.rod(p(0.004), p(0.055), 0.094, iron, undefined, 6);
      b.rod(p(0.055), p(0.202), 0.049, edge, undefined, 6);
    }
    if (j && j < n && j % 2 === 0) b.rod(edgeAt(i, -w, 0.001), edgeAt(i, w, 0.001), 0.009, fascia, stone, 4);
  }
}

function piers(r, site) {
  const { box, solid, rod, face } = r;
  // Solid body, side walls and discoloured high-water marks.
  box(SPAN, 5.11, 4.19, SPAN / 2, 8.2, -5.5, cast, stone);
  box(SPAN, 6.3, 2.42, SPAN / 2, 11.5, -6.34, wet, stone);
  box(SPAN, 0.48, 0.28, SPAN / 2, 14.37, -7.51, moss, stone);
  box(SPAN, 0.19, 1.2, SPAN / 2, 14.79, -6.91, edge);
  box(4.12, 10.3, 9.94, -1.83, 10.56, -3.33, cast, stone);
  box(2.64, 10.27, 12.7, 63.35, 10.56, -4.19, cast, stone);
  box(14.72, 8.52, 3.8, 69.05, 11.47, -8.53, cast, stone);
  for (const [u, width, depth, offset] of [
    [30.32, 68.4, 10.47, -2.94],
    [69.46, 13.88, 3.02, -8.86]
  ]) {
    solid(u, offset, width, depth, 5.43, CREST - 0.39, { keepsSurvey: true });
  }
  for (let k = 0; k <= RELEASE.length; k++) {
    const s = k * pitch;
    // Buttress, battered at the toe and rounded where it meets the pond.
    box(1.18, 9.32, 8.75, s, 10.8, -3.54, cast, stone);
    box(1.39, 1.31, 9.04, s, 7.62, -3.31, moss, stone);
    box(1.52, 0.31, 8.41, s, 15.57, -3.94, cap, stone);
    rod([s, 12.77, -7.89], [s, 15.43, -7.89], 0.59, cast, stone, 12);
    const profile = [
      [5.4, 2.5],
      [8.19, 2.5],
      [12.74, 1.08],
      [15.41, 0.22]
    ];
    for (let j = 1; j < profile.length; j++) {
      const [y, a] = profile[j - 1],
        [h, c] = profile[j];
      const hex = j === 1 ? wet : cast;
      face([s - 0.5, y, a], [s + 0.5, y, a], [s + 0.5, h, c], [s - 0.5, h, c], hex, stone);
      for (const ds of [-0.5, 0.5])
        face([s + ds, y, -0.06], [s + ds, y, a], [s + ds, h, c], [s + ds, h, -0.06], hex, stone);
    }
    for (const sign of sides) {
      box(0.13, 3.74, 0.38, s + 0.64 * sign, 13.79, -4.82, iron);
      box(0.12, 1, 0.6, s + 0.63 * sign, 13.08, -0.32, rail);
      rod([s + sign * 0.64, 13.08, -0.32], [s + sign * 0.76, 13.08, -0.32], 0.23, edge, undefined, 10);
    }
    // Muted housings on the downstream side of the walk.
    for (const d of [-0.35, 0.35]) box(0.09, 0.65, 0.16, s + d, 15.99, -4.45, iron);
    box(0.95, 0.7, 0.56, s, 16.61, -4.44, rail);
    box(1.04, 0.083, 0.64, s, 16.97, -4.44, edge);
    box(0.8, 0.53, 0.018, s, 16.61, -4.724, gate);
    for (let j = 0; j < 4; j++) box(0.37, 0.022, 0.024, s, 16.53 + j * 0.073, -4.74, iron);
    if (k === RELEASE.length) break;
    bay(r, s + pitch / 2, RELEASE[k]);
  }

  const warning = site.plaque('DANGER   DAM', 392, 86, '#90261c', '#fffcf2');
  for (const s of [10, 46])
    for (const side of sides) {
      box(2.04, 0.46, 0.055, s, CREST + 0.67, -6.15 + side * 1.24, rail);
      const p = (x, y) => [s + x * side, CREST + y, -6.15 + side * 1.276];
      face(p(-1, 0.46), p(1, 0.46), p(1, 0.88), p(-1, 0.88), 0xefece3, ink, warning);
    }
}

// Profile of the sill beneath the curved steel gates. Positive r is
// downstream. The wet face and the concrete share the same section.
function lip(t) {
  return [-5.02 + 7.23 * t, 11.37 - 0.62 * t - 3.55 * t * t];
}

function bay(r, s, volume) {
  const { box, rod, face } = r,
    w = (pitch - 1.15) / 2;
  const low = 11.19 + 1.14 * volume,
    h = 14.83;
  function section([v, y], [b, z], hex) {
    face([s - w, y, v], [s + w, y, v], [s + w, z, b], [s - w, z, b], hex, stone);
  }
  for (let j = 0; j < 9; j++) {
    const a = lip(j / 9),
      b = lip((j + 1) / 9);
    section(a, b, volume > 0 ? wet : j > 6 ? moss : cast);
  }
  box(w * 2, 4.52, 1.29, s, 8.82, -4.53, wet, stone);
  section([2.21, 6.98], [2.21, 5.66], wet);
  const curve = (y) => -4.86 + 0.116 * (y - 13.1) ** 2;
  for (let j = 0; j < 8; j++) {
    const y = low + ((h - low) * j) / 8,
      z = y + (h - low) / 8;
    section([curve(y), y], [curve(z), z], gate);
  }
  for (let j = 0; j < 4; j++) {
    const y = low + 0.113 + ((h - low - 0.226) * j) / 3;
    box(2 * w, 0.122, 0.32, s, y, curve(y) + 0.14, iron);
    box(2 * w, 0.046, 0.35, s, y + 0.082, curve(y) + 0.17, rail);
  }
  for (let j = 0; j < 8; j++) {
    const u = s + ((2 * j) / 7 - 1) * (w - 0.36);
    box(0.054, h - low, 0.34, u, (low + h) * 0.5, -4.53, rail);
    box(0.046, 0.95, 0.08, u, 15.2, -7.49, iron);
  }
  for (const d of sides) {
    const u = s + (w - 0.46) * d,
      pivot = [u, 13.08, -0.32];
    for (const y of [low + 0.15, h - 0.15]) {
      rod(pivot, [u, y, curve(y) + 0.17], 0.131, rail, undefined, 5);
      rod([s + d * 0.07, y, curve(y) + 0.17], pivot, 0.056, gate, undefined, 5);
    }
    rod(pivot, [s + w * d, 13.08, -0.32], 0.173, iron, undefined, 8);
  }
}

// Short aerated sheets. Space the cross sections by time on the
// accelerating stream so foam follows the slope into the tailwater.
function falls(r, mesh) {
  const pos = [],
    uv = [],
    indices = [];
  const across = MOBILE ? 12 : 33,
    down = MOBILE ? 11 : 22;
  for (let i = 0; i < RELEASE.length; i++) {
    const volume = RELEASE[i];
    if (!volume) continue;
    const mid = pitch * (i + 0.5);
    for (let j = 0; j <= down; j++) {
      const p = j / down,
        t = p * (0.55 + 0.45 * p);
      const [v, y] = lip(t),
        width = pitch - 1.62 + 0.32 * t;
      for (let k = 0; k <= across; k++) {
        const side = (k / across) * 2 - 1;
        const s = mid + side * (width / 2);
        const h = 0.043 + ((0.61 * volume) / (1 + 3.7 * t)) * (1 - side ** 8);
        const a = pos.length / 3;
        pos.push(...r.point(s, y + h, v));
        uv.push(s, p, volume);
        if (j && k) indices.push(a - across - 2, a - 1, a, a - across - 2, a, a - across - 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('ribbon', new THREE.Float32BufferAttribute(uv, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
  const sheet = attribute('ribbon', 'vec3'),
    along = sheet.x,
    t = sheet.y.mul(6.2).sub(time.mul(5.4));
  const profile = texture(gravel(), vec2(along.mul(0.47), t.mul(0.21)));
  const bubbles = texture(gravel(), vec2(along.add(profile.r.mul(0.18)), t.mul(0.39).add(profile.g.mul(0.19))));
  const run = profile.b.add(bubbles.g).sub(1);
  const white = smoothstep(-0.22, 0.59, run.add(sheet.y.mul(0.61)).sub(0.25).add(sheet.z.mul(0.14)));
  mat.positionNode = positionLocal.add(vec3(0, run.mul(0.081), 0));
  mat.colorNode = mix(color(0x416666), color(0xdce6dc), white);
  mat.roughnessNode = white.mul(0.49).add(0.3);
  mat.normalNode = bumpNormal(run.mul(0.094));
  mat.userData.snow = 0;
  mesh('BartonSpill', geometry, mat);
  buildTailwater(
    { face: { tx: UX, tz: UZ, at: r.point }, start: 0, pitch, release: RELEASE },
    waterLevel,
    mesh,
    'Barton'
  );
}

function powerhouse(r, site) {
  const { box, rod, solid, face, triangle } = r;
  const red = 0x984e39,
    dark = 0x743a2b,
    limestone = 0xc8bfa9,
    sash = 0x394c48,
    tile = 0x516d54;
  const building = REAL_BUILDINGS.find((b) => b.cx === -476.5 && b.cz === -3155.25);
  const u = 70.13,
    v = 2.87,
    w = 11.94,
    d = 20.7;
  // Include the projecting concrete cap and stone sills. A camera
  // skimming the side of the stairs needs to clear both.
  solid(u, v, w + 0.76, d + 0.76, 5.43, 23.35, {
    thin: false,
    underCanopy: false,
    keepsSurvey: true,
    replaces: building
  });
  box(w + 0.49, 8.4, d + 0.44, u, 10.51, v, cast, stone);
  box(w + 0.61, 1.08, d + 0.51, u, 7.56, v, moss, stone);
  box(w + 0.64, 0.34, d + 0.64, u, 14.8, v, cap, stone);
  box(w, 7.98, d, u, 18.94, v, red, brick);
  for (const [h, height, c] of [
    [15.4, 0.68, dark],
    [15.81, 0.17, limestone],
    [21.96, 0.21, dark],
    [22.32, 0.18, limestone],
    [22.67, 0.48, dark]
  ]) {
    box(w + 0.15, height, d + 0.15, u, h, v, c, c === limestone ? stone : brick);
  }
  // Recessed industrial sash. Each facade has its own tangent frame.
  for (const sign of sides)
    for (const across of [true, false]) {
      const count = across ? 3 : 5,
        span = across ? w : d;
      const outer = across ? d : w,
        a = across ? 0 : -Math.PI / 2;
      const [x, , z] = r.point(u + ((across ? 0 : sign) * outer) / 2, 0, v + ((across ? sign : 0) * outer) / 2);
      const wall = site.frame(x, z, r.a + a + (sign === 1 ? 0 : Math.PI), 0);
      for (let j = 0; j <= count; j++) {
        const s = (span - 0.68) * (j / count - 0.5);
        wall.box(0.48, 6.31, 0.24, s, 19.06, 0.104, dark, brick);
        wall.box(0.61, 0.26, 0.31, s, 22.06, 0.12, limestone, stone);
        wall.box(0.55, 0.64, 0.35, s, 16.1, 0.1, dark, brick);
        if (j === count) break;
        const mid = s + (span - 0.68) / count / 2;
        const door = across && sign === -1 && j === 1;
        const width = door ? 1.95 : 2.1,
          base = door ? 16.11 : 16.84,
          top = 21.36;
        wall.box(width + 0.42, top - base + 0.21, 0.105, mid, (base + top) / 2, 0.059, dark, brick);
        wall.box(width + 0.21, top - base + 0.07, 0.071, mid, (base + top) / 2, 0.118, iron);
        wall.box(width, top - base, 0.048, mid, (base + top) / 2, 0.152, 0x475d5c, windowPane);
        for (let l = 1; l < 7; l++)
          wall.box(width, l === 3 ? 0.088 : 0.034, 0.057, mid, base + ((top - base) * l) / 7, 0.19, sash);
        for (let l = 1; l < 4; l++)
          wall.box(
            l === 2 ? 0.084 : 0.038,
            top - base,
            0.064,
            mid + (l / 4 - 0.5) * width,
            (base + top) / 2,
            0.196,
            sash
          );
        wall.box(width + 0.48, 0.215, 0.36, mid, top + 0.1, 0.097, limestone, stone);
        wall.box(0.34, 0.344, 0.41, mid, top + 0.165, 0.098, limestone, stone);
        if (!door) {
          wall.box(width + 0.44, 0.2, 0.43, mid, base - 0.138, 0.16, limestone, stone);
        } else {
          wall.box(2.21, 2.69, 0.126, mid, base + 1.34, 0.182, sash);
          for (const side of sides) {
            wall.box(0.89, 1.55, 0.07, mid + side * 0.497, base + 1.66, 0.24, 0x35413b, windowPane);
            wall.box(0.72, 0.13, 0.08, mid + side * 0.497, base + 1.1, 0.29, edge);
            wall.box(0.87, 0.53, 0.068, mid + side * 0.497, base + 0.43, 0.23, iron);
          }
          const plate = site.plaque('BARTON', 332, 87, '#c3baa7', '#37352e');
          wall.face(
            [mid - 1, 21.54, 0.321],
            [mid + 1, 21.54, 0.321],
            [mid + 1, 22.02, 0.321],
            [mid - 1, 22.02, 0.321],
            limestone,
            ink,
            plate
          );
        }
      }
      for (const side of sides)
        wall.rod([side * (span / 2 - 0.72), 15.13, 0.34], [side * (span / 2 - 0.72), 23.08, 0.34], 0.077, rail);
    }
  // A locked access gate between the walkway and station doors.
  box(2.54, 0.23, 1.12, u, CREST - 0.124, -7.83, cast, stone);
  for (const side of sides) {
    const s = u + side * 1.09;
    rod([s, CREST, -8], [s, CREST + 1.16, -8], 0.061, rail);
    box(0.18, 0.067, 0.18, s, CREST + 0.034, -8, iron);
    for (const y of [0.31, 0.9]) box(0.24, 0.098, 0.093, s, CREST + y, -8.052, edge);
    for (let j = 0; j <= 5; j++) {
      const a = u + side * (0.047 + j * 0.176);
      rod([a, CREST + 0.13, -7.977], [a, CREST + 1.08, -7.977], j === 0 ? 0.035 : 0.016, sash, undefined, 5);
    }
    box(0.93, 0.074, 0.08, u + side * 0.54, CREST + 0.13, -7.977, rail);
  }
  box(0.33, 0.1, 0.086, u, CREST + 0.73, -8.011, rail);
  box(0.081, 0.12, 0.045, u + 0.053, CREST + 0.634, -8.067, 0x9d865a);
  // Stone arches at the waterline. Rings are relief on the wall.
  const front = v + d / 2 + 0.35;
  for (const s of [u - 2.61, u + 2.61]) {
    box(4.24, 2.93, 0.045, s, 8.23, front, 0x1f2425);
    for (let j = 0; j < 15; j++) {
      const p = (n, len) => [
        s + len * Math.cos((Math.PI * n) / 15),
        9.66 + len * Math.sin((Math.PI * n) / 15),
        front + 0.031
      ];
      triangle([s, 9.66, front + 0.031], p(j, 2.12), p(j + 1, 2.12), 0x1d2324);
      face(p(j, 2.12), p(j, 2.52), p(j + 1, 2.52), p(j + 1, 2.12), j % 4 ? cast : cap, stone);
    }
    for (const a of sides) box(0.39, 2.93, 0.53, s + a * 2.32, 8.21, front - 0.184, cast, stone);
    for (let k = -5; k <= 5; k++) box(0.053, 2.51, 0.08, s + k * 0.365, 8.37, front + 0.055, iron);
  }
  const pane = { rough: 0.61, metal: 0.13 };
  const width = w / 2 + 0.74,
    depth = d / 2 + 0.77,
    ridge = depth - width + 0.93;
  const y = 23.06,
    peak = 25.66;
  box(width * 2, 0.29, depth * 2, u, y - 0.16, v, 0x313e34);
  for (const sign of sides) {
    const left = [u, peak, v - ridge * sign],
      right = [u, peak, v + ridge * sign];
    const a = [u + width * sign, y, v - depth * sign],
      b = [u + width * sign, y, v + depth * sign];
    const c = [u - width * sign, y, v + depth * sign];
    face(a, b, right, left, tile, pane);
    triangle(b, c, right, tile, pane);
    rod(right, b, 0.117, 0x405244);
    rod(a, b, 0.092, rail);
    rod(b, c, 0.092, rail);
    for (let k = 1; k < 25; k++) {
      const t = k / 25,
        f = y + (peak - y) * t,
        h = width * (1 - t),
        l = depth * (1 - t) + ridge * t;
      rod([u + h * sign, f, v - l], [u + h * sign, f, v + l], 0.019, 0x405a48, undefined, 4);
      rod([u - h, f, v + l * sign], [u + h, f, v + l * sign], 0.019, 0x405a48, undefined, 4);
    }
  }
  rod([u, peak, v - ridge], [u, peak, v + ridge], 0.149, 0x425244);
}

function floats(r) {
  const { rod, point } = r;
  const at = (line, j) => {
    const [s, v] = boomPoint(line, j);
    const [x, , z] = point(s, 0, v);
    return [s, waterLevel(x, z) + 0.065, v];
  };
  for (const line of BOOMS)
    for (let j = 0; j < sections; j++) {
      const a = at(line, j),
        b = at(line, j + 1),
        position = (f) => a.map((x, k) => x + (b[k] - x) * f);
      rod(a, b, 0.019, rail, undefined, 4);
      rod(position(0.385), position(0.615), 0.203, 0xdb5e19, undefined, 9);
      for (const n of [-1, 1]) {
        rod(position(0.5 + n * 0.109), position(0.5 + n * 0.137), 0.159, 0xfe9d32, undefined, 9, 0.11);
        rod(position(0.5 + n * 0.043), position(0.5 + n * 0.066), 0.21, 0xc54b13, undefined, 9);
      }
    }
}

export function bartonDam(group, colliders) {
  const deck = bridgeDecks().find((d) => d.barton);
  if (!deck) return;
  const site = parkModel(group, colliders, 'Barton Dam', 128);
  const [x, z] = bartonXZ(0, 0);
  const frame = site.frame(x, z, Math.atan2(UZ, UX), 0);
  crest(site, deck);
  piers(frame, site);
  powerhouse(frame, site);
  floats(frame);
  site.flush('spillway and power house', 1230);
  falls(frame, (name, geometry, material) => {
    const m = new THREE.Mesh(geometry, material);
    m.name = name;
    m.userData.terrain = 'set';
    m.userData.cullDistance = name.endsWith('Spray') ? 115 : 555;
    m.receiveShadow = true;
    group.add(m);
  });
}
