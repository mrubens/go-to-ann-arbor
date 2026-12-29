// A drafted house written as a .facade text, Open Facades' newer format, made ready for drafted-houses.js. That
// project's own compiler (drafted/facade/, copied as it is: it has no dependencies) turns the text into a dozen or so
// surfaces and fits the walls, porches and steps to the ground. Here they become one mesh for the city merge, the
// panes get what the lit-window shader wants (drafted-glass.js), the doors their panels, handle and lamp
// (drafted-door.js), and the solid parts their boxes and roof shapes.
import * as THREE from 'three/webgpu';
import { attribute, texture, uv } from 'three/tsl';
import { compile } from './drafted/facade/compile.js';
import { look, average } from './drafted/facade/look.js';
import { inside } from './drafted/facade/geometry.js';
import { dressEntry } from './drafted-joinery.js';
import { porchMaterial } from './drafted-glass.js';

const linear = (v) => { const c = v / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; };

// The game's pictures go through a film curve (ACES, post-processing.js) that makes dark paint darker and redder. These
// houses' colours were read off photographs, which have been through a camera's curve already: each is opened up by what
// the game's will take from it in the sun, so black trim stays charcoal and a brown window frame brown. Pale paint is
// left alone: what the curve bleaches from a cream wall, the warm sun gives back.
const INTO = new THREE.Matrix3().set(.59719, .35458, .04823, .076, .90834, .01566, .0284, .13383, .83777), INTO_BACK = INTO.clone().invert();
const OUT_BACK = new THREE.Matrix3().set(1.60475, -.53108, -.07367, -.10208, 1.10813, -.00605, -.00327, -.07276, 1.07602).invert();
const film = (v) => (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .432951) + .238081);
const unfilm = (y) => { const a = 1 - .983729 * y, b = .432951 * y - .0245786; return (b + Math.sqrt(b * b + 4 * a * (.000090537 + .238081 * y))) / (2 * a); };
const SUN = 1.2, WHITE = film(SUN * .8) / .8; // a sunlit white wall, which keeps its brightness
function opened(rgb) {
  const v = new THREE.Vector3(...rgb).multiplyScalar(WHITE).applyMatrix3(OUT_BACK), light = .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
  v.set(unfilm(v.x), unfilm(v.y), unfilm(v.z)).applyMatrix3(INTO_BACK).divideScalar(SUN);
  return new THREE.Vector3(...rgb).lerp(v, 1 - THREE.MathUtils.smoothstep(light, .12, .5)).toArray().map((c) => Math.max(0, c));
}

const PANE = '#4f6272'; // the compiler's glass for windows and doors; anything else of glass (a garage door's lights, solar panels) is solid
const FINISH = { glass: [.15, .1], metal: [.5, .4], seam: [.6, 0], roof: [.95, 0], panels: [.6, 0] };
const SIZE = 128; // (pixels across a layer; every picture of look.js divides it)

/**
 * The one material every .facade house wears: siding, shingles, bricks and roofs are layers of one texture, and each
 * vertex says which layer it is of, how rough and how metallic (`look`), so all the houses of a block are one draw.
 * @param {boolean} porch  lit by the porch lamps (drafted-glass.js porchMaterial)
 * @returns {{material: THREE.Material, picture: Function, seal: Function}}  seal: once every house has its pictures
 */
export function facadeSkin(porch) {
  const layers = [new Uint8Array(SIZE * SIZE * 4).fill(255)], known = new Map(), masonry = [];
  const sheet = new THREE.DataArrayTexture(new Uint8Array(4).fill(255), 1, 1, 1);
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.wrapS = sheet.wrapT = THREE.RepeatWrapping;
  sheet.magFilter = THREE.LinearFilter; sheet.minFilter = THREE.LinearMipmapLinearFilter;
  sheet.generateMipmaps = true; sheet.anisotropy = 8;
  const material = porch ? porchMaterial({ side: THREE.FrontSide, map: null, flatShading: false }) : new THREE.MeshStandardNodeMaterial();
  const code = attribute('look', 'vec4');
  material.vertexColors = true;
  material.colorNode = texture(sheet, uv()).depth(code.x.mul(255).add(.5).toInt());
  material.roughnessNode = code.y; material.metalnessNode = code.z;

  // Small pictures are laid side by side to fill a layer, one drawn once over its surface (a garage door) is enlarged
  function layer(l) {
    const px = new Uint8Array(SIZE * SIZE * 4).fill(255), once = !l.metres;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const i = once ? Math.floor(y * l.height / SIZE) * l.width + Math.floor(x * l.width / SIZE) : (y % l.height) * l.width + x % l.width;
      for (let k = 0; k < 3; k++) px[(y * SIZE + x) * 4 + k] = l.pixels[i * 3 + k];
    }
    layers.push(px);
    return { layer: layers.length - 1, metres: once ? null : [l.metres[0] * SIZE / l.width, l.metres[1] * SIZE / l.height] };
  }

  // The layer a surface is drawn with, the metres it covers and the colour to multiply it by. Siding and shingles share
  // one grey picture per kind. Brick and stone have one for each colour of piece and joint: every picture of a kind is
  // laid alike, so where one made before differs from this only in its overall colour, that one is used, tinted.
  function picture(s) {
    const found = pictured(s), mean = average(s);
    if (s.kind === 'glass') return found;
    return { ...found, tint: opened(mean).map((c, k) => found.tint[k] * (mean[k] > 0 ? c / mean[k] : 1)) };
  }
  function pictured(s) {
    const l = look(s);
    if (!l) return { layer: 0, metres: null, tint: new THREE.Color(s.color).toArray() };
    if (known.has(l.key)) return { ...known.get(l.key), ...(l.mean ? {} : { tint: l.color }) };
    let out;
    if (l.mean) {
      const own = [];
      for (let i = 0; i < l.pixels.length; i += 21) for (let k = 0; k < 3; k++) own.push(linear(l.pixels[i + k]) * l.color[k] / l.mean[k]);
      const like = masonry.find((m) => m.kind === s.kind && m.own.reduce((a, v, i) => a + Math.abs(v - own[i]), 0) / own.length < .07);
      if (like) out = { ...like.at, tint: like.color.map((c, k) => c * l.mean[k] / like.mean[k]) };
      else {
        const at = layer(l);
        masonry.push({ kind: s.kind, own, at, color: l.color, mean: l.mean });
        out = { ...at, tint: l.color };
      }
    } else out = { ...layer(l), tint: l.color };
    known.set(l.key, out);
    return out;
  }

  function seal() {
    const data = new Uint8Array(layers.length * SIZE * SIZE * 4);
    layers.forEach((px, i) => data.set(px, i * px.length));
    sheet.image = { data, width: SIZE, height: SIZE, depth: layers.length };
    sheet.needsUpdate = true;
    sheet.onUpdate = (t) => { t.image.data = null; };
    return layers.length;
  }
  return { material, picture, seal };
}

// The triangles of one or more surfaces as an indexed geometry: the two triangles of a flat face share their corners
function collector(extra) {
  const pos = [], nor = [], tex = [], rgb = [], more = [], index = [];
  let recent = [];
  function add(s, { keep = null, tint, metres = null, data = null }) {
    const { position: p, normal: n, uv: t2 } = s;
    recent = [];
    for (let t = 0; t * 9 < p.length; t++) {
      const k = keep ? keep(t) : true;
      if (!k) continue;
      for (let v = t * 3; v < t * 3 + 3; v++) {
        let u = t2[v * 2], w = t2[v * 2 + 1];
        if (k.uv) [u, w] = k.uv(u, w); else if (metres) { u /= metres[0]; w /= metres[1]; }
        const c = [p[v * 3], p[v * 3 + 1], p[v * 3 + 2], n[v * 3], n[v * 3 + 1], n[v * 3 + 2], u, w];
        let i = recent.find((r) => r.c.every((x, j) => Math.abs(x - c[j]) < 1e-6))?.i;
        if (i === undefined) {
          i = pos.length / 3;
          pos.push(c[0], c[1], c[2]); nor.push(c[3], c[4], c[5]); tex.push(u, w); rgb.push(...tint); more.push(...(k.data || data));
          recent.push({ c, i }); if (recent.length > 8) recent.shift();
        }
        index.push(i);
      }
    }
  }
  function geometry() {
    if (!index.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
    g.setAttribute(extra, extra === 'look' ? new THREE.Uint8BufferAttribute(more, 4, true) : new THREE.Float32BufferAttribute(more, 4));
    g.setIndex(index);
    return g;
  }
  return { add, geometry };
}

// What the lit-window shader wants of each triangle of glass: the size of its pane, from how fast the picture runs over
// it, a number of the pane's own and the height of its foot. Null for a skylight or the pane's thin rim.
function panes(s, h, doors) {
  const { position: p, normal: n, uv } = s;
  let last = null;
  return (t) => {
    if (Math.abs(n[t * 9 + 1]) > .05) return null;
    const P = [0, 1, 2].map((j) => p.slice(t * 9 + j * 3, t * 9 + j * 3 + 3)), U = [0, 1, 2].map((j) => [uv[t * 6 + j * 2], uv[t * 6 + j * 2 + 1]]);
    const e1 = P[1].map((v, i) => v - P[0][i]), e2 = P[2].map((v, i) => v - P[0][i]);
    const [a, b] = [U[1][0] - U[0][0], U[1][1] - U[0][1]], [c, d] = [U[2][0] - U[0][0], U[2][1] - U[0][1]], det = a * d - b * c;
    if (Math.abs(det) < 1e-9) return null;
    const du = e1.map((v, i) => (v * d - e2[i] * b) / det), dv = e1.map((v, i) => (e2[i] * a - v * c) / det);
    const w = Math.hypot(...du), tall = Math.hypot(...dv);
    if (w < .12 || tall < .12) return null;
    const foot = P[0].map((v, i) => v + du[i] * (.5 - U[0][0]) - dv[i] * U[0][1]);
    if (!last || foot.some((v, i) => Math.abs(v - last.foot[i]) > .01)) {
      const key = Math.sin((h.x + foot[0]) * 8.331 + foot[1] * 4.11 + (h.z + foot[2]) * 1.37) * 35843.7, r = key - Math.floor(key);
      const door = doors.some((o) => Math.hypot(foot[0] - o.x, foot[2] - o.z) < o.w * .5 && foot[1] > o.y && foot[1] < o.y + o.h);
      // (its picture runs left to right as seen from outside: along up x normal)
      const turned = du[0] * n[t * 9 + 2] - du[2] * n[t * 9] < 0;
      last = { foot, data: [w, tall, door ? .66 + .32 * r : r, foot[1]], uv: turned ? (u, v) => [1 - u, v] : (u, v) => [u, v] };
    }
    return last;
  };
}

// A part's roof in the shape houses.js gives its own (controllers.js roofHeightAt): `a` along the ridge, `b` across it
function roofOf(part, [x0, z0, x1, z1], y, toGame, ux, uz) {
  const w = x1 - x0, d = z1 - z0, midX = (x0 + x1) / 2, midZ = (z0 + z1) / 2, X = [ux, uz], Z = [uz, -ux];
  const { eave, top, type, height } = part, rise = Math.max(0, top - eave);
  const make = (x, z, alongX, ha, hb, kind, high = 0) => {
    const [cx, cz] = toGame(x, z), a = alongX ? X : Z, b = alongX ? Z : X;
    // Keep the ridge for perches. For landings, follow the actual slopes and valleys on either side of it.
    function heightAt(wx, wz) {
      const dx = wx - cx, dz = wz - cz;
      const sx = Math.max(x0, Math.min(x1, x + dx * ux + dz * uz));
      const sz = Math.max(z0, Math.min(z1, z + dx * uz - dz * ux));
      return y + height(sx, sz);
    }
    return { cx, cz, ax: a[0], az: a[1], bx: b[0], bz: b[1], ha, hb, top: y + eave, rh: rise, type: kind, high, heightAt };
  };
  if (type === 'flat' || rise < .05) return make(midX, midZ, true, w / 2, d / 2, 'flat');
  if (type === 'hip') return w >= d ? make(midX, midZ, true, w / 2, d / 2, 'hip') : make(midX, midZ, false, d / 2, w / 2, 'hip');
  if (type === 'shed') {
    const e = .05, h = (x, z) => part.height(x, z);
    const across = Math.abs(h(midX, z1 - e) - h(midX, z0 + e)) > Math.abs(h(x1 - e, midZ) - h(x0 + e, midZ));
    return across ? make(midX, midZ, true, w / 2, d / 2, 'shed', h(midX, z1 - e) > h(midX, z0 + e) ? 1 : -1)
      : make(midX, midZ, false, d / 2, w / 2, 'shed', h(x1 - e, midZ) > h(x0 + e, midZ) ? 1 : -1);
  }
  // a ridge along x or z, wherever across the part it lies
  const alongX = part.axis === 0, span = alongX ? d : w;
  let best = .5, most = -Infinity;
  for (let i = 1; i < 40; i++) {
    const t = i / 40, v = alongX ? part.height(midX, z0 + d * t) : part.height(x0 + w * t, midZ);
    if (v > most + 1e-4) { most = v; best = t; }
  }
  const hb = Math.max(best, 1 - best) * span;
  return alongX ? make(midX, z0 + best * d, true, w / 2, hb, type === 'gambrel' ? 'gambrel' : 'gable') : make(x0 + best * w, midZ, false, d / 2, hb, type === 'gambrel' ? 'gambrel' : 'gable');
}

// The rectangle around a plan: [x0, z0, x1, z1]
function around(plan) {
  const xs = plan.map((q) => q[0]), zs = plan.map((q) => q[1]);
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
}

// A plan of right angles cut into rectangles, in strips from front to back; any other plan as the rectangle around it
function rectangles(plan) {
  const square = plan.every(([a, b], i) => { const [c, d] = plan[(i + 1) % plan.length]; return Math.abs(a - c) < .02 || Math.abs(b - d) < .02; });
  if (plan.length <= 4 || !square) return [around(plan)];
  const cuts = (k) => [...new Set(plan.map((q) => Math.round(q[k] * 100) / 100))].sort((a, b) => a - b);
  const xs = cuts(0), zs = cuts(1), out = [];
  for (let j = 0; j + 1 < zs.length; j++) {
    let from = null;
    for (let i = 0; i < xs.length; i++) {
      const on = i + 1 < xs.length && inside(plan, (xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2);
      if (on && from === null) from = xs[i];
      if (!on && from !== null) {
        const above = out.find((r) => r[0] === from && r[2] === xs[i] && r[3] === zs[j]);
        if (above) above[3] = zs[j + 1]; else out.push([from, zs[j], xs[i], zs[j + 1]]);
        from = null;
      }
    }
  }
  return out;
}

// The doors and what is beside them, as drafted-door.js reads a description: each straight wall a thin mass, each
// opening measured along it
function walls(built) {
  const masses = [], openings = [];
  built.parts.forEach((part, k) => {
    if (part.open) return;
    part.plan.forEach(([ax, az], i) => {
      const [bx, bz] = part.plan[(i + 1) % part.plan.length], id = `${k}.${i}`;
      const alongX = Math.abs(az - bz) < .02, alongZ = Math.abs(ax - bx) < .02;
      if (alongX === alongZ) return;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, out = alongX ? (inside(part.plan, mx, mz + .05) ? -1 : 1) : (inside(part.plan, mx + .05, mz) ? -1 : 1);
      const face = alongX ? (out < 0 ? 'front' : 'back') : (out < 0 ? 'left' : 'right');
      masses.push({ id, face, name: part.name, open: false, base_h: part.base, wall_h: part.eave, x: alongX ? Math.min(ax, bx) : ax - (out > 0 ? .05 : 0), z: alongX ? az - (out > 0 ? .05 : 0) : Math.min(az, bz),
        w: alongX ? Math.abs(ax - bx) : .05, d: alongX ? .05 : Math.abs(az - bz) });
    });
  });
  for (const o of built.openings) {
    const alongX = Math.abs(o.n[1]) > .99, face = alongX ? (o.n[1] < 0 ? 'front' : 'back') : Math.abs(o.n[0]) > .99 ? (o.n[0] < 0 ? 'left' : 'right') : null;
    const m = masses.find((q) => q.face === face && q.name === o.part && (alongX ? Math.abs(o.z - q.z) < .1 && o.x > q.x && o.x < q.x + q.w : Math.abs(o.x - q.x) < .1 && o.z > q.z && o.z < q.z + q.d));
    if (!m) continue;
    const glass = o.glass === 'full' ? .12 : o.glass === 'half' ? .45 : o.glass ? .72 : 1;
    openings.push({ ...o, kind: o.kind === 'door' && o.shaped ? 'arch' : o.kind, mass: m.id, face, x: (alongX ? o.x - m.x : o.z - m.z) - o.w / 2, lights: glass });
  }
  return { masses, openings, boxes: [], lamps: built.lamps, number: null };
}

// The house's edges, for the binoculars to trace: the foot of its walls, their corners and every slope's outline
function trace(built, outline) {
  const { x: cx, z: cz } = built.center, P = (x, y, z) => new THREE.Vector3(x - cx, y, cz - z), seen = new Set();
  const line = (a, b) => {
    const k = [a, b].map((q) => q.map((v) => Math.round(v * 50)).join()).sort().join('|');
    if (seen.has(k)) return;
    seen.add(k); outline.push(P(...a), P(...b));
  };
  for (const p of built.parts) {
    if (p.open) continue;
    p.plan.forEach(([ax, az], i) => {
      const [bx, bz] = p.plan[(i + 1) % p.plan.length];
      if (p.base < .05) line([ax, 0, az], [bx, 0, bz]);
      line([ax, p.base, az], [ax, Math.max(p.base, Math.min(p.height(ax, az), p.top)), az]);
    });
    for (const q of p.planes) q.forEach((a, i) => line(a, q[(i + 1) % q.length]));
  }
}

/**
 * @param {object} h        an entry of data/drafted-houses.json with its `facade` text
 * @param {(x:number, z:number) => number} ground  the yard's height at a place in the plan, from the house's own zero
 * @param {object} skin     facadeSkin()'s, shared by all the houses
 * @returns {{model: THREE.Group, plan: object, parts: object[], number: string|null}}  plan: what draftEntries reads;
 *   parts: the solid rectangles { line, x, z, w, d, base, top, roof(y, toGame, ux, uz) }; solid, porches: outlines
 */
export function facadeHouse(h, ground, skin, { full = true, outline = null } = {}) {
  const built = compile(h.facade, { yard: false, detail: full ? 'full' : 'low', ground, lamps: false });
  if (!built.triangles) throw new Error('its .facade text draws nothing');
  const model = new THREE.Group(), { x: cx, z: cz } = built.center;
  model.userData = { ...built.size, center: built.center, lotSeed: Math.floor(h.x * 5.3 + h.z * 17.1) };
  const doors = built.openings.filter((o) => o.kind === 'door').map((o) => ({ x: o.x - cx, z: cz - o.z, w: o.w, y: o.y, h: o.h }));
  const solids = collector('look'), sashes = collector('sash');
  for (const s of built.surfaces) {
    const { layer, tint, metres } = skin.picture(s), data = [layer, ...(FINISH[s.kind] || [.85, 0]).map((v) => Math.round(v * 255)), 0];
    if (s.kind !== 'glass' || s.color !== PANE) { solids.add(s, { tint, metres, data }); continue; }
    sashes.add(s, { tint, keep: panes(s, h, doors) });
    solids.add(s, { tint, data, keep: (t) => Math.abs(s.normal[t * 9 + 1]) > .05 }); // (skylights)
  }
  for (const [what, tag] of [[solids, 'facade'], [sashes, 'sash']]) {
    const g = what.geometry();
    if (!g) continue;
    const o = new THREE.Mesh(g, skin.material);
    o.castShadow = tag === 'facade'; o.receiveShadow = true; o.userData[tag] = true;
    model.add(o);
  }
  dressEntry(model, { stone: [], flights: [], spec: walls(built) }, full);
  if (outline) trace(built, outline);
  const flights = built.flights.map((f) => {
    const length = (f.steps - 1) * f.tread, [nx, nz] = f.n, w = Math.abs(nx) > .5 ? length : f.width, d = Math.abs(nx) > .5 ? f.width : length;
    return { x: f.x, z: f.z, nx, nz, width: f.width, top: f.top, n: f.steps, riser: f.riser, tread: f.tread, base: f.base - .15, extent: { x: f.x + nx * length / 2 - w / 2, z: f.z + nz * length / 2 - d / 2, w, d } };
  });
  const parts = [];
  for (const p of built.parts) {
    if (p.open) continue;
    const all = around(p.plan);
    for (const [x0, z0, x1, z1] of rectangles(p.plan)) if (x1 - x0 > .05 && z1 - z0 > .05) parts.push({ line: p.line, x: x0, z: z0, w: x1 - x0, d: z1 - z0, base: p.base, top: p.top, roof: (...at) => roofOf(p, all, ...at) });
  }
  return { model, plan: { parts: built.floors.map((f) => ({ ...f, stair: false })), flights }, parts,
    solid: built.parts.filter((p) => !p.open && p.base < 1.5).map((p) => p.plan), porches: built.parts.filter((p) => p.open && p.kind === 'porch').map((p) => p.plan), number: built.number };
}

/** Whether a place in the plan is under one of these outlines. */
export const under = (plans, x, z) => plans.some((p) => inside(p, x, z));
