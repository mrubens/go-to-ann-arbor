// Canoes and rowing boats for the player. Keep the dimensions and
// waterline of the tied boats so boarding doesn't move the gunwales.
import * as THREE from 'three/webgpu';
import { attribute, mix, positionGeometry, step, texture, uniform, vec2 } from 'three/tsl';
import { gunwaleGeometry, FLOOR, openProfile } from './boat-docks.js';
import { surfaceGrain, surfaceTile } from './surface-tile.js';
import { coating, line, mesh, pad, grid } from './watercraft.js';

const OAK = 0xbb8550,
  ASH = 0xdfb87c,
  WALNUT = 0x6a3c25,
  METAL = 0xb1b6b9,
  BOLT = 0xd2bc80;
const paint = { paint: 1, rough: 0.33 },
  metal = { rough: 0.25, metal: 0.73 };
// The lamp channel of the shared geometry is free here. It marks
// the long axis of varnished parts in local space (x, y or z).
export const cross = { lamp: 1, rough: 0.39 },
  upright = { lamp: 2, rough: 0.35 };
const along = { lamp: 3, rough: 0.46 };
const signs = [-1, 1];
let tile;
function ash() {
  if (tile) return tile;
  const { noise, rand } = surfaceGrain(5921);
  const size = 256,
    pixels = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = i / size,
        y = j / size;
      const bend = y + 0.017 * noise(x, y, 4, 8) + 0.002 * noise(x, y, 8, 16);
      const fiber = noise(x, bend, 4, 64);
      const g =
        122 +
        51 * (fiber - 0.5) +
        36 * (noise(x, bend, 8, 128) - 0.5) +
        11 * Math.cos(bend * 32 * 2 * Math.PI) +
        12 * (rand() - 0.5);
      pixels.set([g, g, g, 255], (j * size + i) * 4);
    }
  return (tile = surfaceTile('Ash grain', pixels, size, 4));
}

export function varnish(paint) {
  const m = coating(paint),
    p = positionGeometry,
    a = attribute('motoPart', 'vec4').y;
  const uv = mix(
    mix(vec2(p.x, p.y.add(p.z)), vec2(p.y, p.x.add(p.z)), step(1.5, a)),
    vec2(p.z, p.x.add(p.y)),
    step(2.5, a)
  );
  const streak = texture(ash(), uv.mul(vec2(0.94, 3.1))).r;
  m.colorNode = m.colorNode.mul(streak.sub(0.48).mul(step(0.5, a)).mul(1.23).add(1));
  return m;
}

// The cross-section at z of boat-docks' deformed half sphere. The
// cross benches and the removable floorboards stop at the inside skin.
function fit(b, boat, canoe) {
  const { L, B, H } = boat;
  const { rim, width, depth, span, halfLength } = openProfile(L, B, H);
  const stud = (x, y, z, tint = BOLT) => b.blob(0.007, 0.004, 0.007, x, y, z, tint, metal);
  const section = (t, a) => [width(t) * Math.cos(a), rim(t) - depth(t) * Math.sin(a), L * t];
  b.add(
    grid(64, 24, (u, v) => section(-Math.cos(u * Math.PI), v * Math.PI), true),
    0xffffff,
    paint
  );
  b.add(gunwaleGeometry(L, B, H, 0.018), canoe ? OAK : WALNUT, along);
  for (const side of signs) {
    // A thin contrasting rub strip and a narrow inwale.
    const pts = Array.from({ length: 41 }, (_, i) => {
      const t = -Math.cos((Math.PI * (i + 2)) / 44);
      return [side * width(t), rim(t), t * L];
    });
    line(
      b,
      pts.map(([x, y, z]) => [x * 0.992, y - 0.037, z]),
      0.008,
      canoe ? 0xffedbc : 0x17364a,
      { rough: 0.34 }
    );
    line(
      b,
      pts.map(([x, y, z]) => [x - side * 0.021, y - 0.01, z]),
      0.011,
      ASH,
      along
    );
    pts.forEach(([x, y, z], i) => {
      if (!(i % 3)) stud(x, y + 0.017, z);
    });
  }
  const count = canoe ? 9 : 13;
  const step = (span(0, FLOOR) * 2) / count;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * step;
    const plank = new THREE.BoxGeometry(step - 0.004, 0.012, 2, 12, 1, 1);
    const p = plank.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const u = x + p.getX(j);
      p.setXYZ(j, u, p.getY(j) + FLOOR - 0.006, p.getZ(j) * halfLength(u));
    }
    b.add(plank, [0xbb8755, 0xb77b43, 0xb58050, 0xc6915c][i % 4], along);
    for (const s of signs) {
      for (const at of [0.285, 0.575]) if (halfLength(x) > at * L + 0.03) stud(x, FLOOR, s * at * L);
    }
  }
  // Ribs bent up the sides. Stop at the floor so the shoes sit flat.
  for (let j = -5; j <= 5; j++) {
    const t = 0.139 * j;
    for (const side of signs) {
      const angle = Math.asin(Math.min(1, (rim(t) - FLOOR) / depth(t)));
      const pts = Array.from({ length: 7 }, (_, i) => {
        const [x, y, z] = section(t, (angle * i) / 6);
        return [(x - 0.007) * side, y, z];
      });
      line(b, pts, 0.0085, canoe ? 0xb88452 : 0xccc3aa, canoe ? cross : { rough: 0.62 });
    }
  }

  const y = H * 0.4 + 0.0175;
  for (const s of [-1, 0, 1]) {
    const z = s * L * 0.55;
    if (canoe && s === 0) {
      // Carrying yoke, with a shallow cutout for the neck.
      const p = new THREE.BoxGeometry(2 * span(0, y), 0.029, 0.082, 38);
      const pos = p.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        pos.setZ(i, pos.getZ(i) + Math.max(0, 1 - (x / 0.16) ** 2) ** 2 * 0.061);
      }
      p.computeVertexNormals();
      b.add(p.translate(0, y - 0.014, 0), ASH, cross);
      for (const side of signs) stud(side * B * 0.88, y, 0);
      continue;
    }
    const seat = y + (!canoe && s === -1 ? 0.053 : 0);
    if (canoe) {
      for (const side of signs) {
        const edge = z + side * 0.107;
        const r = span(edge, seat) - 0.009;
        pad(b, 2 * r, 0.036, 0.038, 0, seat - 0.018, edge, ASH, cross);
        for (const d of signs) {
          const x = d * (r - 0.012);
          b.tube([x, seat - 0.024, edge], [x, rim(edge / L) - 0.009, edge], 0.005, METAL, metal);
          stud(x, seat, edge);
        }
        pad(b, 0.031, 0.032, 0.181, side * 0.18, seat - 0.017, z, OAK, along);
      }
      for (let i = -5; i <= 5; i++) b.box(0.026, 0.005, 0.181, 0.03 * i, seat - 0.003, z, 0x363533, { rough: 0.84 });
      for (let j = -2; j <= 2; j++)
        b.box(0.34, 0.005, 0.025, 0, seat - 0.006, z + 0.033 * j, 0x544d3c, { rough: 0.82 });
    } else {
      // A raised stern bench leaves room to brace the feet below.
      for (let i = -1; i <= 1; i++) {
        const row = z + i * 0.088;
        const r = Math.min(span(row - 0.044, seat - 0.03), span(row + 0.044, seat - 0.03)) - 0.005;
        pad(b, 2 * r, 0.032, 0.086, 0, seat - 0.016, row, i ? OAK : 0xb87944, cross, 0.004);
        for (const d of signs) stud(d * (r - 0.039), seat, row);
      }
      for (const d of signs) {
        const x = d * (span(z, seat) - 0.127);
        b.box(0.039, 0.041, 0.275, x, seat - 0.052, z, WALNUT, along);
        b.tube([x, seat - 0.06, z], [d * span(z, seat - 0.098), seat - 0.098, z], 0.013, METAL, metal);
      }
    }
  }
  // Grab handles in the stems and the painter coiled on the bow.
  for (const s of signs) {
    const z = 0.767 * s * L,
      top = rim(z / L) - 0.009;
    const r = width(z / L) - 0.012;
    pad(b, r * 2, 0.029, 0.045, 0, top - 0.012, z, ASH, cross);
    for (const d of signs) stud(d * (r - 0.028), top + 0.003, z);
    const cap = grid(12, 3, (u, v) => {
      const t = s * (0.796 + 0.204 * u);
      return [width(t) * (2 * v - 1), rim(t) - 0.005, L * t];
    });
    b.add(cap, canoe ? WALNUT : OAK, along);
  }
  const mount = 0.814 * L,
    y0 = rim(0.814);
  line(
    b,
    [
      [-0.046, y0, mount],
      [0, y0 + 0.025, mount],
      [0.046, y0, mount]
    ],
    0.007,
    METAL,
    metal
  );
  const cord = 0xd3ab72;
  for (let i = 0; i < 4; i++) {
    const t = 0.847 + i * 0.007;
    b.add(
      new THREE.TorusGeometry(0.058 + i * 0.008, 0.005, 5, 28)
        .rotateX(-Math.PI / 2)
        .rotateX(-0.09)
        .translate(0, rim(t) + 0.006 + 0.003 * i, t * L),
      cord,
      { rough: 0.83 }
    );
  }
  line(
    b,
    [
      [0.08, rim(0.87) + 0.02, 0.87 * L],
      [0.047, y0 + 0.016, mount],
      [-0.023, y0 + 0.006, mount - 0.022],
      [-0.03, y0 + 0.026, mount],
      [0, y0 + 0.016, mount + 0.083]
    ],
    0.005,
    cord
  );
}

export function openHull(kind, spec) {
  const canoe = kind === 'canoe',
    color = canoe ? 0x2f9e55 : 0xe8e2d4;
  const tint = uniform(new THREE.Color(color));
  const mat = varnish(tint);
  const hull = mesh((b) => fit(b, spec, canoe), 'Fitted ' + kind, mat);
  return { hull, mat, recolor: (hex) => tint.value.setHex(hex ?? color) };
}
