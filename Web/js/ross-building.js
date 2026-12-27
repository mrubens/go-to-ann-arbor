// A short walk from Tappan to the mall beside Kresge. The overhanging
// wings, public atrium and roof all share one set of city coordinates.
import * as THREE from 'three/webgpu';
import { attribute, float, mix, normalWorld, positionLocal, smoothstep, texture, vec2, vec3 } from 'three/tsl';
import { cityUniforms } from './tsl-materials.js';
import { metalwork } from './metalwork.js';
import { wallBox, wallSections } from './room-walls.js';
import { FLOOR, MALL, TAPPAN, heights, garden, rect } from './ross-site.js';
import { rossExterior } from './ross-exterior.js';
import { winterGarden } from './winter-garden.js';
import { rossLettering } from './ross-art.js';

const trim = [0.36, 0.39, 0.41],
  pull = [0.76, 0.74, 0.69];

// Both entrance leaves fold away from the centre. Keep the threshold
// and head aligned with the cut in the wall, including the glass.
function doorLeaves(site, width, head) {
  const { x, z, nx, nz } = site;
  return [-1, 1].map((s) => {
    const tx = s * nz,
      tz = -s * nx,
      e = { ax: x - (tx * width) / 2, az: z - (tz * width) / 2, tx, tz, nx, nz };
    const end = width / 2 - 0.012;
    return {
      e,
      opening: { x, z, halfWidth: width / 2 },
      silent: s > 0,
      u0: 0,
      u1: end,
      y0: FLOOR,
      d: 0,
      leaf(B, T) {
        const bar = (a, b, lo, hi) => T.ebox(e, a, b, FLOOR + lo, FLOOR + hi, -0.042, 0.042, trim);
        bar(0, 0.066, 0, head);
        bar(end - 0.065, end, 0, head);
        bar(0.066, end - 0.065, 0, 0.18);
        bar(0.066, end - 0.065, head - 0.085, head);
        const at = (u, h) => [e.ax + tx * u, FLOOR + h, e.az + tz * u];
        B.quad(B.see, at(0.066, 0.18), at(end - 0.065, 0.18), at(end - 0.065, head - 0.085), at(0.066, head - 0.085), trim);
        T.ebox(e, end - 0.18, end - 0.145, FLOOR + 0.83, FLOOR + 1.41, 0.11, 0.145, pull);
        for (const v of [0.86, 1.36]) T.ebox(e, end - 0.18, end - 0.145, FLOOR + v, FLOOR + v + 0.035, 0.014, 0.11, pull);
        T.ebox(e, 0.09, end - 0.09, FLOOR + 0.93, FLOOR + 1.01, -0.12, -0.05, pull);
      }
    };
  });
}

// Bake the soft contact shadows of the fixtures once. Top-down,
// single channel. No lights, extra draws or ray tests as people move.
function floorLight(walls) {
  const w = 512,
    h = 832,
    samples = new Uint8Array(w * h);
  samples.fill(255);
  function shade(x0, z0, x1, z1, r, amount) {
    const fromX = Math.max(0, Math.floor((x0 - 864 - r) * 10)),
      toX = Math.min(w, Math.ceil((x1 - 864 + r) * 10));
    const fromZ = Math.max(0, Math.floor((z0 - 712 - r) * 10)),
      toZ = Math.min(h, Math.ceil((z1 - 712 + r) * 10));
    for (let j = fromZ; j < toZ; j++)
      for (let i = fromX; i < toX; i++) {
        const x = 864 + (i + 0.5) / 10,
          z = 712 + (j + 0.5) / 10;
        const dx = Math.max(0, x - x1, x0 - x),
          dz = Math.max(0, z - z1, z0 - z);
        const t = Math.max(0, 1 - (dx * dx + dz * dz) / (r * r));
        const k = i + j * w;
        samples[k] = Math.max(45, Math.round(samples[k] * (1 - amount * t * t)));
      }
  }
  shade(885.6, 742.5, 889.7, 793, 3.1, 0.38);
  shade(871, 735, 900, 742.5, 2.4, 0.38);
  shade(903, 715, 913, 735, 1.1, 0.19);
  for (const c of walls) {
    if (c.minY > FLOOR + 0.02 || c.maxY < FLOOR + 0.1) continue;
    const { minX: x0, maxX: x1, minZ: z0, maxZ: z1 } = c;
    const tall = c.maxY > FLOOR + 2.3;
    shade(x0, z0, x1, z1, tall ? 1.38 : 0.69, tall ? 0.259 : 0.255);
    shade(x0, z0, x1, z1, tall ? 0.306 : 0.268, 0.454);
  }
  const map = new THREE.DataTexture(samples, w, h, THREE.RedFormat);
  map.name = 'Winter Garden · floor shade';
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  const p = positionLocal.xz.sub(vec2(864, 712)).mul(vec2(10 / w, 10 / h));
  return mix(texture(map, p).r, float(1), smoothstep(0.04, 0.52, positionLocal.y));
}

function winterGardenKit(group, B) {
  const inside = metalwork(),
    glass = metalwork();
  const art = rossLettering(),
    tallFittings = [],
    walls = [],
    doors = [],
    people = [],
    decks = [];
  const box = (x0, z0, x1, z1, h, H, col, f) =>
    inside.box(x1 - x0, H - h, z1 - z0, (x0 + x1) * 0.5, (h + H) * 0.5, (z0 + z1) * 0.5, col, f);
  const solid = (x0, z0, x1, z1, h, H) => {
    const dx = x1 - x0,
      dz = z1 - z0;
    const c =
      dx >= dz
        ? wallBox(x0, (z0 + z1) / 2, x1, (z0 + z1) / 2, dz, FLOOR + h, FLOOR + H)
        : wallBox((x0 + x1) / 2, z0, (x0 + x1) / 2, z1, dx, FLOOR + h, FLOOR + H);
    c.solid = true;
    walls.push(c);
    return c;
  };
  function sign(x, y, z, nx, nz, w, h, tile) {
    const at = (u, v) => [x + nz * u, y + v, z - nx * u];
    inside.face(at(-w / 2, -h / 2), at(w / 2, -h / 2), at(w / 2, h / 2), at(-w / 2, h / 2), 0xffffff, { kind: 1 }, tile);
  }
  // One collision surface for each glazed bank, including the opaque
  // panels overhead. A pane above the doorway spans only the opening.
  function entrance(site, a, b, roof, level) {
    const { x, z, nx } = site,
      mid = nx ? z : x,
      width = 2.84,
      head = 2.65;
    const cell = (u, v, d = 0) => [nx ? x + d : u, FLOOR + v, nx ? u : z + d];
    function member(u, v, h, H, d0 = -0.065, d1 = 0.065) {
      const [X, Y, Z] = cell(u, h, d0),
        [xx, yy, zz] = cell(v, H, d1);
      B.box(X, xx, Y, yy, Z, zz, trim);
    }
    const cut = { start: mid - a - width / 2, end: mid - a + width / 2, head };
    for (const [left, right, lo] of wallSections(b - a, 0, [cut])) {
      const u = left + a,
        v = right + a;
      const [X, , Z] = cell(u, 0, -0.09),
        [xx, , zz] = cell(v, 0, 0.09);
      solid(X, Z, xx, zz, lo || -4.6, roof);
      B.quad(B.see, cell(u, lo), cell(v, lo), cell(v, roof), cell(u, roof), trim);
      member(u, v, lo, lo + 0.096);
      member(u - 0.057, u + 0.057, lo, roof);
      member(v - 0.057, v + 0.057, lo, roof);
      const n = Math.max(1, Math.round((v - u) / 1.53));
      for (let i = 1; i < n; i++) {
        const t = u + ((v - u) * i) / n;
        member(t - 0.029, t + 0.029, lo, roof, -0.09, 0.085);
      }
      for (let h = level; h < roof; h += level) {
        member(u, v, h - 0.09, h + 0.08);
        member(u, v, h - 0.86, h - 0.806);
      }
    }
    doors.push(...doorLeaves(site, width, head));
  }
  function add(buffer, mat, name) {
    mat.userData.snow = 0;
    const mesh = new THREE.Mesh(buffer.geometry(), mat);
    mesh.position.y = FLOOR;
    mesh.userData.terrain = 'set';
    mesh.userData.cullDistance = 170;
    mesh.name = 'Ross ' + name;
    group.add(mesh);
    return mesh;
  }
  function finish() {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.78, side: THREE.DoubleSide });
    const code = attribute('finish', 'vec4').z.mul(255).round();
    const ink = texture(art.map).rgb;
    const paint = attribute('color', 'vec3');
    const colour = mix(paint, ink, float(code.equal(1))).mul(floorLight(walls));
    const night = smoothstep(0.38, 1.4, cityUniforms.uInteriorGlow);
    const wash = mix(vec3(0.335, 0.317, 0.3), vec3(0.57, 0.475, 0.376), night);
    m.colorNode = colour.mul(0.33);
    const bounce = wash.mul(colour).mul(normalWorld.y.mul(0.28).add(0.85));
    m.emissiveNode = mix(bounce, colour.mul(3), float(code.equal(2)));
    const room = add(inside, m, 'Winter Garden');
    room.castShadow = room.receiveShadow = true;
    add(
      glass,
      new THREE.MeshBasicMaterial({
        color: 0x92bac4,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        opacity: 0.19,
        forceSinglePass: true
      }),
      'balustrades'
    );
  }
  return { B, inside, glass, art, box, sign, solid, tallFittings, entrance, doors, people, decks, walls, finish };
}

export function buildRoss(B, group, { surveyAt, seatAt, inShop }) {
  const low = surveyAt(873, 723),
    high = surveyAt(910, 752),
    end = surveyAt(878, 825);
  if (!low || !high || !end) return;
  const r = winterGardenKit(group, B);
  rossExterior(r, seatAt);
  winterGarden(r, seatAt, inShop);
  r.finish();
  B.walkIns.push({
    name: 'Ross School of Business',
    key: 'Ross',
    arrive: { x: 846, z: TAPPAN.z },
    doors: r.doors,
    rooms: [{ ring: garden, floor: FLOOR, ceil: FLOOR + heights.garden - 0.4 }],
    awnings: [
      { ring: rect(862, 715, 913, 793), floor: FLOOR, ceil: FLOOR + heights.garden },
      { ring: rect(857, 751, 866, 761), floor: FLOOR, ceil: FLOOR + 5 }
    ],
    decks: [
      { ring: garden, top: FLOOR },
      { ring: rect(856.9, 752.5, 865.5, 760), top: FLOOR - 0.033 },
      { ring: rect(864, 753.9, 866, 758.1), top: FLOOR },
      { ring: rect(906, 713.8, 910, 715.2), top: FLOOR },
      ...r.decks
    ],
    tallFittings: r.tallFittings,
    people: r.people,
    studyHall: { x: 882, y: FLOOR + 1.24, z: 763 },
    open: ({ hour }) => hour >= 7 && hour < 22,
    // The interior is one distance-culled mesh, shared by both views.
    furnish() {}
  });
  return { s: low, colliders: r.walls, replaces: [low.b, high.b, end.b] };
}
