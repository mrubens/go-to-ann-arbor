// Golf on the city's courses: walk up to a tee on foot and press get-in ("Play golf") to tee off. The player stands
// at the ball (controllers.js holds them there in `p.golf`'s pose), aims down the hole, holds swing to fill the power
// meter, lets go to lock the distance, then taps to stop the needle. The ball bounces and rolls according to the lie (fairways, greens,
// tees and bunkers, the rough everywhere else on the course), runs down the ground's slope and drops in the cup when it
// reaches it slowly enough. Water and out of bounds cost a stroke and are played again from where the shot was hit.
// After each hole the player goes on to the next number on that course (round to 1 after the last), and the round
// ends with the score once every hole there is played (and, for a full round, the best one there). The round in play
// is saved at each tee and each stop of the ball (`golfRound`), so closing the app keeps it: the next start takes it up
// with the player at the ball (`resume`, main.js). Best rounds by course are `golfBest`.
// Holes: Huron Hills' from golf-holes.js, every other course's from golf-courses.js (OpenStreetMap's numbered holes,
// each tee to its green as mapped), the tee and pin snapped to the mapped tee box and green nearest each end.
import * as THREE from 'three/webgpu';
import { length, smoothstep, uv, vec4 } from 'three/tsl';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { phoneCanvas, uploadOnce } from './device-tier.js';
import { ShotMeter, SWING, powerAt, swingAt, turn, lift, change, relative, tapIn } from './shot-meter.js';
import { hot, log, random, rumble, sound, save, load } from '../lamp-game.js';
import { setupSceneCulling } from './scene-culling.js';
import { GOLF_HEIGHT, layOutHoles } from './golf.js';
import { GOLF_HOLES } from './golf-holes.js';
import { GOLF_COURSES } from './golf-courses.js';
import { GEO } from './city-geodata.js';
import { groundHeight, groundSlope, waterLevel, riverDepth } from './terrain.js';

const TEE_MARKS_V = 3; // raised when the tee markers and boards change, so the open game builds them again
// Leave clearance for markers and camera targets. The ball itself sits
// directly on the corresponding cut of grass.
const turf = (x, z, lie) => groundHeight(x, z) + (lie ? GOLF_HEIGHT[lie] : .205);

const YD = 1.0936;
const BALL_R = 0.0214, CUP_R = 0.108;
// carry in metres at full power, launch angle in degrees and backspin in rpm (a good amateur's, as a launch monitor
// reads them), and how far a full shot runs on after landing on a fairway (its roll-out, set from these rather than
// from how the ball meets the turf). The ball flies through the air (flight): drag, the lift its backspin gives and
// the wind, so it climbs, hangs and drops steeply as a real one does
const CLUBS = [
  { name: 'Driver', carry: 205, launch: 12.5, spin: 2800, run: 24, tee: true },
  { name: '3 Wood', carry: 185, launch: 11.5, spin: 3600, run: 16 },
  { name: '5 Iron', carry: 155, launch: 15, spin: 5300, run: 9 },
  { name: '7 Iron', carry: 135, launch: 18.5, spin: 6800, run: 6 },
  { name: '9 Iron', carry: 112, launch: 24, spin: 8400, run: 4 },
  { name: 'Wedge', carry: 85, launch: 29, spin: 9300, run: 2.5 },
  { name: 'Sand Wedge', carry: 55, launch: 35, spin: 9800, run: 1.5 },
  { name: 'Chip', carry: 32, launch: 28, spin: 3000, run: 3 },
  { name: 'Putter', carry: 24, launch: 0, putt: true }
];
const PUTTER = CLUBS.length - 1, CHIP = CLUBS.length - 2, SAND = CLUBS.length - 3;
// how a ball takes each surface: bounce, how much of a club's fairway run it gets on landing there, and how hard it
// slows rolling (m/s²): the greens about 10 on the Stimpmeter (a ball let go at 1.83 m/s rolls 3 m), the fairways
// and tees about 6, the rough far slower
const SURFACE = {
  green: { bounce: 0.15, run: 0.7, roll: 0.55, name: 'Green' },
  fairway: { bounce: 0.32, run: 1, roll: 0.9, name: 'Fairway' },
  tee: { bounce: 0.3, run: 1, roll: 1.0, name: 'Tee' },
  rough: { bounce: 0.1, run: 0.2, roll: 4, name: 'Rough' },
  bunker: { bounce: 0, run: 0, roll: 99, name: 'Sand' }
};

// --- the ball in the air -------------------------------------------------------------------------------------------
// A golf ball (45.9 g, 42.7 mm): drag and the lift of its backspin from the air going by it (Smits & Smith's fit for a
// dimpled ball: CD = 0.24 + 0.18 S, CL = 0.54 S^0.4, S the spin's speed at its surface over the air's), and gravity
const AIR_K = 0.5 * 1.2 * Math.PI * 0.02135 ** 2 / 0.04593; // ½ρA/m, per metre
const SPIN_DECAY = 25; // s: the spin's time to fall to a third
const _acc = { x: 0, y: 0, z: 0 };
// the acceleration of a ball going (vx, vy, vz) with backspin w (rad/s) in a wind (wx, wz)
function airAccel(vx, vy, vz, w, wx, wz) {
  const rx = vx - wx, rz = vz - wz, v = Math.hypot(rx, vy, rz) || 1e-6, h = Math.hypot(rx, rz);
  const S = Math.min(0.4, BALL_R * w / v), cd = 0.24 + 0.18 * S, cl = S > 0 ? 0.54 * S ** 0.4 : 0;
  const drag = AIR_K * cd * v, lift = AIR_K * cl * v * v;
  _acc.x = -drag * rx; _acc.y = -drag * vy - 9.8; _acc.z = -drag * rz;
  // backspin lifts square to the way it goes, up and back in the plane it travels in
  if (h > 1e-4) { const k = lift / (v * h); _acc.x -= k * rx * vy; _acc.y += k * h * h; _acc.z -= k * rz * vy; }
  return _acc;
}
// How far along the ground a ball struck at speed v (launch angle th, spin w) carries in still air before it comes down
// to dh above where it was hit
function carryOf(v, th, w, dh) {
  let x = 0, y = 0, vx = v * Math.cos(th), vy = v * Math.sin(th);
  const dt = 1 / 120;
  for (let t = 0; t < 14; t += dt) {
    const a = airAccel(vx, vy, 0, w, 0, 0);
    vx += a.x * dt; vy += a.y * dt;
    const px = x, py = y;
    x += vx * dt; y += vy * dt;
    w *= 1 - dt / SPIN_DECAY;
    if (vy < 0 && y <= dh) return px + (x - px) * (py - dh) / Math.max(1e-6, py - y);
  }
  return x;
}
// the speed a club sends the ball at to come down d along the ground, dh above (still air)
function launchSpeed(d, th, w, dh) {
  let lo = 1, hi = 110;
  for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (carryOf(m, th, w, dh) < d) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
// The trees on the course (their trunks the city's colliders, knockdowns.js): a trunk is solid up to where the crown
// begins, the crown a round mass of branches the ball may clip and drop out of
const TRUNK_TOP = 0.45, CROWN_Y = 0.62, CROWN_RY = 0.36, CROWN_RX = 0.3;
const ZERO_WIND = { x: 0, z: 0 };
const RESULT = { '-3': 'Albatross', '-2': 'Eagle', '-1': 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double bogey', 3: 'Triple bogey' };

const hash01 = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
function inFlat(f, x, z) {
  let inside = false;
  for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) {
    const xi = f[i], zi = f[i + 1], xj = f[j], zj = f[j + 1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
const centre = (f) => { let x = 0, z = 0; for (let i = 0; i < f.length; i += 2) { x += f[i]; z += f[i + 1]; } return [x / (f.length / 2), z / (f.length / 2)]; };
const lineLength = (L) => { let s = 0; for (let i = 2; i < L.length; i += 2) s += Math.hypot(L[i] - L[i - 2], L[i + 1] - L[i - 1]); return s; };
const parFor = (m) => (m < 215 ? 3 : m < 420 ? 4 : 5);
function distToLine(L, x, z) {
  let best = Infinity;
  for (let i = 2; i < L.length; i += 2) {
    const ax = L[i - 2], az = L[i - 1], dx = L[i] - ax, dz = L[i + 1] - az, l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    best = Math.min(best, Math.hypot(ax + dx * t - x, az + dz * t - z));
  }
  return best;
}

// The holes and the surfaces they're played on, worked out once from the course data
let COURSE = null;
function course() {
  if (COURSE?.v === 4) return COURSE;
  const golf = GEO.golf ? layOutHoles(GEO.golf) : { greens: [], tees: [], bunkers: [], fairways: [], pins: [] };
  const holes = [];
  // Huron Hills, as mapped: the tee 4 m along each hole's line, the pin as golf.js places it on the green
  let hx0 = Infinity, hx1 = -Infinity, hz0 = Infinity, hz1 = -Infinity;
  for (const h of GOLF_HOLES) {
    const L = h.line, n = L.length;
    for (let i = 0; i < n; i += 2) { hx0 = Math.min(hx0, L[i]); hx1 = Math.max(hx1, L[i]); hz0 = Math.min(hz0, L[i + 1]); hz1 = Math.max(hz1, L[i + 1]); }
    const ta = Math.atan2(L[3] - L[1], L[2] - L[0]), gx = L[n - 2], gz = L[n - 1], r = hash01(gx, gz);
    const tee = [L[0] + Math.cos(ta) * 4, L[1] + Math.sin(ta) * 4], pin = [gx + (r - 0.5) * 5, gz + (hash01(gz, gx) - 0.5) * 4];
    holes.push({ ref: Number(h.ref) || holes.length + 1, course: 'hh', tee, pin, line: [tee[0], tee[1], ...L.slice(2, -2), pin[0], pin[1]], par: h.par || parFor(lineLength(L)) });
  }
  // every other course's numbered holes, as mapped: the tee on the mapped tee box nearest the hole's start,
  // the pin on the green nearest its end (the line's own ends where the map has none there)
  const teeAt = golf.tees.map((r) => centre(r[0]));
  const nearest = (pts, x, z, r) => { let best = null, bd = r; for (const q of pts) { const d = Math.hypot(q[0] - x, q[1] - z); if (d < bd) { bd = d; best = q; } } return best; };
  const pinAt = [];
  for (let i = 0; i < golf.pins.length; i += 2) pinAt.push([golf.pins[i], golf.pins[i + 1]]);
  const sizes = {};
  for (const c of GOLF_COURSES) {
    for (const h of c.holes) {
      const L = h.line, n = L.length;
      const tee = [...(nearest(teeAt, L[0], L[1], 35) || [L[0], L[1]])], pin = [...(nearest(pinAt, L[n - 2], L[n - 1], 40) || [L[n - 2], L[n - 1]])];
      holes.push({ ref: Number(h.ref) || c.holes.indexOf(h) + 1, course: c.name, tee, pin, line: [tee[0], tee[1], ...L.slice(2, -2), pin[0], pin[1]], par: h.par || parFor(lineLength(L)) });
    }
    sizes[c.name] = c.holes.length;
  }
  const ring = (rings) => rings.map((r) => {
    const f = r[0];
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < f.length; i += 2) { x0 = Math.min(x0, f[i]); x1 = Math.max(x1, f[i]); z0 = Math.min(z0, f[i + 1]); z1 = Math.max(z1, f[i + 1]); }
    return { f, x0, x1, z0, z1 };
  });
  COURSE = { v: 4, holes, greens: ring(golf.greens), bunkers: ring(golf.bunkers), tees: ring(golf.tees), fairways: ring(golf.fairways) };
  log(`[golf] ${holes.length} holes to play: Huron Hills ${GOLF_HOLES.length}, ${Object.entries(sizes).map(([k, v]) => `${k.replace(/ (Golf|Country) .*/, '')} ${v}`).join(', ')}`);
  return COURSE;
}
function surfaceAt(x, z) {
  const c = course();
  const hit = (list) => list.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && inFlat(r.f, x, z));
  if (hit(c.greens)) return 'green';
  if (hit(c.bunkers)) return 'bunker';
  if (hit(c.tees)) return 'tee';
  if (hit(c.fairways)) return 'fairway';
  return 'rough';
}
function inWater(x, z) {
  const level = waterLevel(x, z);
  return level != null && riverDepth(x, z) > 0.08 && groundHeight(x, z) < level;
}

// a club's sound: a sharp click over a short burst of air for a full shot, a soft tock for a putt; and the ball rattling
// into the cup
// a club meeting the ball: a hard click as the face hits, a short bright metallic ring from the clubhead (a few
// partials that don't share a root, as struck steel and titanium don't), a dry crack under it, then the air
// tearing as the ball leaves; a putt is a soft, low, wooden "tock" with almost no ring and no air
function strikeSound(putt) {
  const R = 48000, n = Math.round(R * (putt ? 0.12 : 0.42)), out = new Float32Array(n);
  let s = 0x1234567, lo = 0, bp = 0, hp = 0;
  const ring = putt ? [[1180, 120, 0.5], [2650, 220, 0.18]] : [[1720, 46, 0.32], [3140, 62, 0.26], [4630, 85, 0.2], [6900, 130, 0.12]];
  for (let i = 0; i < n; i++) {
    const t = i / R;
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    const noise = ((s >>> 0) / 4294967296) * 2 - 1;
    // the click: a few hundredths of a millisecond of bright noise
    const click = noise * Math.exp(-t * (putt ? 900 : 1400)) * (putt ? 0.5 : 0.9);
    let v = 0;
    for (const [hz, k, a] of ring) v += Math.sin(2 * Math.PI * hz * t) * Math.exp(-t * k) * a;
    // the crack: low-passed noise, quick
    lo += (noise - lo) * (putt ? 0.08 : 0.25);
    const crack = lo * Math.exp(-t * (putt ? 140 : 60)) * (putt ? 0.9 : 1.2);
    // the air: noise band-passed round 1.5-3 kHz, swelling just after the hit and dying away
    hp = noise - bp; bp += hp * 0.32;
    const air = putt ? 0 : (noise - bp) * 0.5 * (1 - Math.exp(-t * 60)) * Math.exp(-t * 9) * 0.22;
    out[i] = Math.tanh((click + v + crack + air) * 1.4) * 0.75;
  }
  return sound.samples(out, R, putt ? 'putt' : 'club');
}
function cupSound() {
  const n = Math.round(48000 * 0.45), out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / 48000;
    let v = 0;
    for (const [at, hz, k] of [[0, 520, 1], [0.11, 610, 0.7], [0.19, 470, 0.5], [0.25, 560, 0.35]]) {
      if (t >= at) v += Math.sin(2 * Math.PI * hz * (t - at)) * Math.exp(-(t - at) * 38) * k;
    }
    out[i] = v * 0.5;
  }
  return sound.samples(out, 48000, 'cup');
}

// two indexed shapes with the same attributes as one
function mergeTwo(a, b) {
  const out = new THREE.BufferGeometry(), na = a.attributes.position.count;
  for (const k of ['position', 'normal', 'uv']) {
    const A = a.attributes[k].array, B = b.attributes[k].array, C = new Float32Array(A.length + B.length);
    C.set(A); C.set(B, A.length);
    out.setAttribute(k, new THREE.BufferAttribute(C, a.attributes[k].itemSize));
  }
  const ia = a.index.array, ib = b.index.array, idx = new Uint32Array(ia.length + ib.length);
  idx.set(ia); for (let i = 0; i < ib.length; i++) idx[ia.length + i] = ib[i] + na;
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  a.dispose(); b.dispose();
  return out;
}

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);

// A right-handed swing, sampled by the same signed angle as the power
// meter. The hands describe a shallower arc than the head. Lead with
// the left arm going back and let the right extend through the ball.
//   angle   left palm x/y/z (m)    shaft arc, roll, chest turn, bend, tilt (rad)
const SWING_KEYS = [
  [-2.10,  .389, 1.679, .084, -3.669,  2.49,  1.237, .244, -.025],
  [-1.68,  .411, 1.471, .149, -2.862,  2.11,  1.119, .311,  .065],
  [-1.20,  .367, 1.222, .205, -1.959,  1.61,   .965, .385,  .123],
  [ -.77,  .256, 1.028, .237, -1.174,  1.08,   .756, .451,  .132],
  [ -.36,  .111,  .910, .285,  -.499,   .51,   .448, .500,  .123],
  [    0, -.057,  .870, .318,      0,     0,   .173, .527,  .114],
  [  .36, -.218,  .900, .308,   .489,  -.49,  -.156, .525,  .105],
  [  .77, -.362,  .993, .276,  1.124, -1.03,  -.474, .510,  .085],
  [ 1.20, -.462, 1.146, .252,  1.839, -1.52,  -.716, .492,  .055],
  [ 1.67, -.490, 1.352, .210,  2.650, -1.96,  -.944, .475,  .032],
  [ 2.05, -.451, 1.523, .160,  3.317, -2.28, -1.117, .459,  .029],
  [ 2.35, -.383, 1.648, .112,  3.848, -2.53, -1.259, .443,  .041]
];
const swing = new THREE.CubicInterpolant(SWING_KEYS.map(k => k[0]), SWING_KEYS.flatMap(k => k.slice(1)), 8);
const DOWN = new THREE.Vector3(0, -1, 0);
const KNEE_FLEX = .035, GRIP_GAP = .079, FACE = .009, TOE = .038;

// The driver's lofted metal face and rounded graphite crown. Sweep
// oval sections from the centre of the face toward the back of the head.
function woodHead() {
  const rings = [[0,0], [.51,.0004], [.78,.0014], [.84,.0024], [.9,.004], [.96,.01], [1,.024],
    [1,.037], [.96,.054], [.89,.07], [.74,.084], [.51,.096], [.28,.102], [0,.105]];
  const head = new THREE.LatheGeometry(rings.map(([r, d]) => new THREE.Vector2(r, d)), 24);
  const { position } = head.attributes;
  const color = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
  const crown = new THREE.Color(0x293344), face = new THREE.Color(0xd5d8dc);
  for (let i = 0; i < position.count; i++) {
    const d = position.getY(i), back = d / .105, h = position.getX(i);
    const y = .003 + h * (h < 0 ? .023 : .027) * (1 - back * .24);
    position.setXYZ(i, FACE - d - y * .15, y, TOE + position.getZ(i) * .058 + back * .008);
    (d < .003 ? face : crown).toArray(color.array, i * 3);
  }
  head.computeVertexNormals();
  return head.setAttribute('color', color);
}

export class GolfPlay {
  constructor({ scene, cm, cameraSystem, notice, soundOn, onChange }) {
    this.scene = scene;
    this.cm = cm;
    this.cameraSystem = cameraSystem;
    this.notice = notice;
    this.soundOn = soundOn;
    this.onChange = onChange;
    this.on = null; // the round being played
    this.sounds = { v: 2, club: strikeSound(false), putt: strikeSound(true), cup: cupSound() };
    this.build();
  }

  build() {
    const g = this.group = new THREE.Group();
    g.name = 'GolfPlay';
    g.visible = false;
    const white = new THREE.MeshStandardNodeMaterial({ color: 0xffffff, roughness: 0.35, emissive: 0x9a9a9a });
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 16, 12), white);
    this.ball.castShadow = true;
    // A soft, depth-tested sighting dot for distant shots. The ball itself stays
    // the size of the physics sphere and casts its own shadow throughout.
    const dot = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false });
    const r = length(uv().sub(.5)).mul(2);
    const light = smoothstep(.48, .72, r).oneMinus();
    dot.colorNode = vec4(light, light, light, smoothstep(.62, 1, r).oneMinus());
    this.tracker = new THREE.Sprite(dot);
    this.tracker.visible = false;
    this.ball.add(this.tracker);
    // At this scale a shadow-map texel can cover the whole ball.
    const shade = new THREE.MeshBasicNodeMaterial({ color: 0x151a10, transparent: true, depthWrite: false });
    shade.opacityNode = smoothstep(.04, 1, r).oneMinus().mul(.48);
    this.contact = new THREE.Mesh(new THREE.PlaneGeometry(.088, .088).rotateX(-Math.PI / 2), shade);
    this.contact.position.y = .0015 - BALL_R;
    this.ball.add(this.contact);
    // the club: a steel shaft with a black grip and a head
    const club = this.club = new THREE.Group();
    const steel = new THREE.MeshStandardNodeMaterial({ color: 0xc9ccd0, metalness: 0.9, roughness: 0.3 });
    const black = new THREE.MeshStandardNodeMaterial({ color: 0x1b1b1d, roughness: 0.7 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.007, .005, 1, 10).translate(0, -.5, 0), steel);
    // The handle extends past both fists. Its origin is the lead palm.
    this.grip = new THREE.Mesh(new THREE.CylinderGeometry(.016, .0135, .257, 16).translate(0, -.0575, 0), black);
    this.iron = new RoundedBoxGeometry(.018, .042, .099, 1, .004).rotateZ(.19).translate(0, 0, TOE);
    this.putter = new RoundedBoxGeometry(.034, .03, .11, 1, .004).translate(FACE - .017, -.005, TOE);
    this.wood = woodHead();
    this.crown = new THREE.MeshStandardNodeMaterial({ vertexColors: true, metalness: .52, roughness: .28 });
    this.head = new THREE.Mesh(this.wood, this.crown);
    shaft.castShadow = this.grip.castShadow = this.head.castShadow = true;
    club.add(shaft, this.grip, this.head);
    this.shaft = shaft;
    g.add(this.ball, club);
    this.scene.add(g);
    this.buildTeeMarks();
    this.meter = new ShotMeter();
    this.hud = document.getElementById('club-hud');
    this.number = this.hud.querySelector('strong');
    this.par = this.hud.querySelector('.club-par');
    this.stroke = this.hud.querySelector('.club-stroke');
    this.totalScore = this.hud.querySelector('.club-total');
    this.wind = this.hud.querySelector('.club-wind');
    this.arrow = this.wind.querySelector('svg');
    this.mph = this.wind.querySelector('span');
    this.listening = new AbortController();
    this.hud.querySelector('.club-exit').addEventListener('click', () => this.quit(), { signal: this.listening.signal });
  }

  // Every hole's tee shows where to play from: a pair of blue tee markers either side of where the ball goes down, and
  // a post at the back with a dark green board facing back up the way players come. Two instanced draws for every course.
  buildTeeMarks() {
    const holes = course().holes, n = holes.length;
    const g = this.teeMarks = new THREE.Group();
    g.name = 'GolfTeeMarks';
    if (!n) { this.scene.add(g); return; }
    const marker = new THREE.SphereGeometry(0.16, 20, 14).translate(0, 0.13, 0);
    const markers = new THREE.InstancedMesh(marker, new THREE.MeshStandardNodeMaterial({ color: 0x1f5fd0, roughness: 0.35 }), n * 2);
    // the post and its board as one shape: a white post 1.3 m tall, the board across its top
    const post = new THREE.CylinderGeometry(0.035, 0.04, 1.3, 10).translate(0, 0.65, 0);
    const board = new THREE.BoxGeometry(0.84, 0.56, 0.04, 2, 2, 1).translate(0, 1.22, -0.045);
    const sign = mergeTwo(post, board);
    const signs = new THREE.InstancedMesh(sign, new THREE.MeshStandardNodeMaterial({ roughness: 0.6 }), n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    const white = new THREE.Color(0xf2f2ee), green = new THREE.Color(0x1d4d2b);
    holes.forEach((h, i) => {
      const [tx, tz] = h.tee, dx = h.line[2] - tx, dz = h.line[3] - tz, L = Math.hypot(dx, dz) || 1;
      const fx = dx / L, fz = dz / L, ax = -fz, az = fx; // down the hole, and across it
      q.setFromAxisAngle(_up, Math.atan2(fx, fz));
      for (const side of [-1, 1]) {
        const x = tx + ax * side * 2.6 + fx * 0.6, z = tz + az * side * 2.6 + fz * 0.6;
        markers.setMatrixAt(i * 2 + (side > 0), m.compose(p.set(x, turf(x, z) - 0.02, z), q, s));
      }
      const x = tx - fx * 3.5 - ax * 3.2, z = tz - fz * 3.5 - az * 3.2;
      signs.setMatrixAt(i, m.compose(p.set(x, turf(x, z), z), q, s));
    });
    // the post white, its board green: the colour goes by height in the shape
    const col = new Float32Array(sign.attributes.position.count * 3), pos = sign.attributes.position;
    for (let v = 0; v < pos.count; v++) (pos.getY(v) > 0.9 && pos.getZ(v) < -0.02 ? green : white).toArray(col, v * 3);
    sign.setAttribute('color', new THREE.BufferAttribute(col, 3));
    signs.material.vertexColors = true;
    markers.castShadow = signs.castShadow = true;
    for (const im of [markers, signs]) { im.computeBoundingSphere(); g.add(im); }
    g.add(this.teeFaces(holes));
    // hidden once the player is well away from the course, as the town's small things are (scene-culling.js), rather
    // than drawn whenever any of it is in view: cut into squares where a course's tees spread wide
    for (const o of g.children) o.userData.cullDistance = 400;
    setupSceneCulling(g, [g]);
    this.teeMarksV = TEE_MARKS_V;
    this.scene.add(g);
  }

  // What each tee's board says, painted into one sheet: the hole's number, its par (the course's scorecard) and its
  // length as played. All the boards' faces are one draw.
  teeFaces(holes) {
    const n = holes.length, COLS = 10, CW = 204, CH = 136, rows = Math.ceil(n / COLS);
    const canvas = document.createElement('canvas');
    canvas.width = COLS * CW; canvas.height = rows * CH;
    const c = canvas.getContext('2d');
    c.textAlign = 'center'; c.textBaseline = 'middle';
    holes.forEach((h, i) => {
      const x0 = (i % COLS) * CW, y0 = Math.floor(i / COLS) * CH;
      c.fillStyle = '#1d4d2b'; c.fillRect(x0, y0, CW, CH);
      c.strokeStyle = '#f2f2ee'; c.lineWidth = 4; c.strokeRect(x0 + 8, y0 + 8, CW - 16, CH - 16);
      c.fillStyle = '#f2f2ee';
      const yd = Math.round(lineLength(h.line) * YD);
      const big = `HOLE ${h.ref}`, small = `PAR ${h.par} · ${yd} YDS`;
      c.font = '700 44px system-ui, sans-serif'; c.fillText(big, x0 + CW / 2, y0 + 56, CW - 30);
      c.font = '600 24px system-ui, sans-serif'; c.fillText(small, x0 + CW / 2, y0 + 100, CW - 30);
    });
    const tex = uploadOnce(new THREE.CanvasTexture(phoneCanvas(canvas))); // (half its size on a phone)
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    // a face on the back of each board, toward the way players come up to the tee
    const pos = [], uv = [], idx = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    const W = 0.78, H = 0.52, Y = 1.22, Z = -0.066;
    holes.forEach((h, i) => {
      const [tx, tz] = h.tee, dx = h.line[2] - tx, dz = h.line[3] - tz, L = Math.hypot(dx, dz) || 1;
      const fx = dx / L, fz = dz / L, ax = -fz, az = fx;
      const x = tx - fx * 3.5 - ax * 3.2, z = tz - fz * 3.5 - az * 3.2;
      q.setFromAxisAngle(_up, Math.atan2(fx, fz));
      m.compose(v.set(x, turf(x, z), z), q, one);
      const u0 = (i % COLS) / COLS, u1 = u0 + 1 / COLS, v1 = 1 - Math.floor(i / COLS) / rows, v0 = v1 - 1 / rows;
      const base = pos.length / 3;
      // looking at it from behind the tee (toward +Z), local +X is on the left: the text starts there
      for (const [lx, ly, uu, vv] of [[W / 2, Y - H / 2, u0, v0], [-W / 2, Y - H / 2, u1, v0], [-W / 2, Y + H / 2, u1, v1], [W / 2, Y + H / 2, u0, v1]]) {
        v.set(lx, ly, Z).applyMatrix4(m);
        pos.push(v.x, v.y, v.z); uv.push(uu, vv);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const faces = new THREE.Mesh(geo, new THREE.MeshStandardNodeMaterial({ map: tex, roughness: 0.7, side: THREE.DoubleSide }));
    faces.name = 'GolfTeeBoards';
    return faces;
  }

  dispose() {
    this.teeMarks?.removeFromParent();
    this.teeMarks?.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
    this.group.removeFromParent();
    const materials = new Set([this.crown]);
    this.group.traverse((o) => {
      if (o.isMesh && o !== this.head) o.geometry.dispose();
      if (o.material) materials.add(o.material);
    });
    for (const geo of [this.iron, this.wood, this.putter]) geo.dispose();
    for (const mat of materials) mat.dispose();
    if (this.on) {
      this.hud.hidden = true;
      this.meter.hideMeter();
    }
    this.on = null;
    this.listening?.abort();
    this.listening = null;
    if (this.cameraSystem.override === this.camHook) this.cameraSystem.override = null;
    const p = this.cm.entities.person;
    if (p.golf) p.golf = null;
  }

  get active() { return !!this.on; }

  // the hole whose tee is under or beside the player
  teeNear(x, z) {
    const holes = course().holes;
    let best = -1, bd = 9;
    for (let i = 0; i < holes.length; i++) {
      const d = Math.hypot(holes[i].tee[0] - x, holes[i].tee[1] - z);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  start(i) {
    const holes = course().holes, h = holes[i];
    if (!h) return;
    this.on = { course: h.course, played: [], card: [], hole: i, strokes: 0, phase: 'address', power: 0, t: 0,
      ball: { x: h.tee[0], y: 0, z: h.tee[1], vx: 0, vy: 0, vz: 0 }, from: { x: h.tee[0], z: h.tee[1] }, aim: 0, club: 0, wait: 0 };
    this.beginHole(i);
    this.group.visible = true;
    this.camHook = this.camHook || ((dt, pos, look) => this.camera(dt, pos, look));
    this.cameraSystem.override = this.camHook;
    log(`[golf] teed off at ${h.course === 'hh' ? 'Huron Hills' : h.course}, hole ${h.ref} (par ${h.par}, ${Math.round(lineLength(h.line) * YD)} yd)`);
  }

  quit(words) {
    if (!this.on) return;
    const p = this.cm.entities.person;
    if (p.golf) {
      p.golf = null;
      // a step back from the ball, facing down the hole
      const a = this.on.aim;
      p.heading = Math.atan2(Math.cos(a) * 1, Math.sin(a));
      if (p.rig) p.rig.placed = false;
    }
    this.on = null;
    this.keep();
    this.group.visible = false;
    this.hud.hidden = true;
    this.meter.hideMeter();
    if (this.cameraSystem.override === this.camHook) { this.cameraSystem.override = null; this.cameraSystem.followEntity = null; }
    if (words) this.notice(words, 3);
    log('[golf] stopped playing');
    this.onChange?.();
  }

  hole() { return course().holes[this.on.hole]; }
  holeNumber() {
    const h = this.hole();
    return h.ref || this.on.played.length + 1;
  }

  beginHole(i) {
    const o = this.on, h = course().holes[i];
    o.hole = i;
    o.strokes = 0;
    o.ball.x = h.tee[0]; o.ball.z = h.tee[1];
    o.ball.vx = o.ball.vy = o.ball.vz = 0;
    this.address();
    this.keep();
  }

  // the round as it stands, kept for the next time the app opens (cleared when it ends)
  keep() { save('golfRound', this.on ? this.snapshot() : null); }
  // the round saved when the app was last closed, taken up again with the player back at its ball (a round that was
  // stopped, or left by teleporting or getting into something, was cleared then, so one still saved was in play)
  resume() {
    if (this.on) return;
    const s = load('golfRound');
    if (!s || this.cm.activeMode !== 'person' || !Number.isFinite(s.ball?.x) || !Number.isFinite(s.ball?.z)) return;
    // taken there as a teleport is (its last steps and its fall reset), then stood at the ball
    this.cm.teleportActiveTo(s.ball.x, s.ball.z, this.cm.entities.person.heading);
    this.restore(s);
    if (!this.on) return;
    log(`[golf] took up the saved round: hole ${this.holeNumber()}, ${this.on.card.length} played`);
  }

  // the ball at rest: the player steps up to it with the club for the distance and lie, aimed down the hole
  address() {
    const o = this.on, h = this.hole(), b = o.ball;
    o.phase = 'address';
    o.phi = 0;
    o.planted = null;
    o.cut = true;
    o.power = 0;
    o.t = 0;
    o.from.x = b.x; o.from.z = b.z;
    const toPin = Math.hypot(h.pin[0] - b.x, h.pin[1] - b.z);
    const lie = o.strokes === 0 || (b.x === h.tee[0] && b.z === h.tee[1]) ? 'tee' : surfaceAt(b.x, b.z); // (teed again after a penalty too)
    o.lie = lie;
    b.y = turf(b.x, b.z, lie) + BALL_R;
    o.putt = lie === 'green' || (toPin < 16 && lie !== 'bunker' && lie !== 'rough');
    o.distance = toPin;
    o.close = o.putt && toPin <= tapIn;
    o.max = o.putt ? 30 : lie === 'tee' ? 205 : lie === 'fairway' ? 185 : lie === 'bunker' ? 90 : 155;
    o.aim = this.aimFor(Math.min(o.max, toPin));
    o.target = null;
    o.mouse = null;
    o.pressed = !!this.cm.keys.up;
    this.cm.entities.person.pullPressed = false;
    o.selector = change(this.cm.keys);
    this.chooseClub(this.clubFor(Math.min(o.max, toPin)));
    this.onChange?.();
  }

  chooseClub(index) {
    const o = this.on, club = CLUBS[index];
    o.club = index;
    // Short putts get a smaller scale so a frame on the meter is
    // only a few inches. Sand and rough still limit a full swing.
    o.range = o.putt ? Math.min(o.max, Math.max(5, o.distance * 1.45)) : Math.min(o.max, club.carry);
    o.profile = o.putt || o.range <= 55 ? 0 : o.range <= 155 ? 1 : 2;
    o.off = o.power = 0;
    o.dist = o.range;
    o.planted = null;
    this.place();
    this.show();
  }

  cycleClub(dir) {
    const o = this.on;
    let i = o.club;
    do {
      i = (i - dir + PUTTER) % PUTTER;
      if (i === SAND && o.lie !== 'bunker') continue;
      if (CLUBS[i].tee && o.lie !== 'tee') continue;
      if (CLUBS[i].carry > o.max && i !== this.clubFor(o.max)) continue;
      this.chooseClub(i);
      return;
    } while (i !== o.club);
  }

  // straight at the pin when it's within reach, else at the hole's line where this club comes down (a dogleg's corner)
  aimFor(carry) {
    const o = this.on, h = this.hole(), b = o.ball, L = h.line;
    if (Math.hypot(h.pin[0] - b.x, h.pin[1] - b.z) <= carry * 1.1 || L.length <= 4) return Math.atan2(h.pin[1] - b.z, h.pin[0] - b.x);
    // the first point along the line that far from the ball
    for (let i = 2; i < L.length; i += 2) {
      const ax = L[i - 2], az = L[i - 1], bx = L[i], bz = L[i + 1];
      for (let t = 0; t <= 1; t += 0.05) {
        const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        if (Math.hypot(x - b.x, z - b.z) >= carry) {
          // only points past the ball along the hole
          if ((x - b.x) * (h.pin[0] - b.x) + (z - b.z) * (h.pin[1] - b.z) > 0) return Math.atan2(z - b.z, x - b.x);
        }
      }
    }
    return Math.atan2(h.pin[1] - b.z, h.pin[0] - b.x);
  }

  // the club for a shot this far: the shortest that reaches it (the sand wedge only out of a bunker, the driver only
  // off the tee)
  clubFor(d) {
    const o = this.on;
    if (o.putt) return PUTTER;
    for (let k = CHIP; k >= 0; k--) {
      if (k === SAND && o.lie !== 'bunker') continue;
      if (CLUBS[k].tee && o.lie !== 'tee') continue;
      if (CLUBS[k].carry >= d) return k;
    }
    return o.lie === 'tee' ? 0 : 1;
  }

  get hints() {
    const o = this.on;
    if (o.phase === 'line') return 'golfLine';
    if (o.phase !== 'address' && o.phase !== 'back') return 'golfWatch';
    if (o.close) return 'golfTap';
    return o.putt ? 'golfPutt' : 'golf';
  }

  distance(m) {
    return this.on.putt || m < 5 ? Math.round(m * 3.281) + ' ft' : Math.round(m * YD) + ' yd';
  }

  show(message = '') {
    const o = this.on, h = this.hole();
    const lining = o.phase === 'line', active = lining || o.phase === 'address' || o.phase === 'back';
    this.hud.hidden = false;
    this.number.textContent = 'Hole ' + this.holeNumber();
    this.par.textContent = 'Par ' + h.par;
    this.stroke.textContent = 'Stroke ' + (o.strokes + (active || o.phase === 'down' ? 1 : 0));
    this.totalScore.textContent = o.card.length ? relative(o.card.reduce((s,c) => s + c.strokes - c.par, 0)) : '';
    const lie = o.lie === 'bunker' || o.lie === 'rough' ? SURFACE[o.lie].name : '';
    this.meter.showMeter({
      words: message || (active ? lie : ''), active, close:o.close, lining, clubs:true,
      label:o.close ? 'Tap to putt' : this.clubLabel(), help:(o.putt ? '' : '↕ Club  ·  ') + 'Hold for power, then release',
      distance:o.distance, range:o.range, off:o.off, power:o.power
    });
    this.breeze();
  }

  clubLabel() {
    return CLUBS[this.on.club].name + ' · ' + this.distance(this.on.dist);
  }

  breeze() {
    const w = this.cm.golfWind, o = this.on;
    o.windX = w?.x; o.windZ = w?.z;
    const speed = w && !o.putt ? Math.hypot(w.x,w.z) : 0;
    this.wind.hidden = speed < .9;
    if (this.wind.hidden) return;
    // Shot bearings increase clockwise, with the pin ahead on screen.
    const angle = Math.atan2(w.z,w.x) - o.aim;
    this.arrow.style.transform = 'rotate(' + angle + 'rad)';
    const mph = Math.round(speed * 2.237) + ' mph';
    const way = Math.cos(angle) > .7 ? 'tailwind' : Math.cos(angle) < -.7 ? 'headwind' :
      Math.sin(angle) > 0 ? 'wind to the right' : 'wind to the left';
    this.mph.textContent = mph;
    this.wind.setAttribute('aria-label', mph + ' ' + way);
    this.wind.title = mph + ' ' + way;
  }

  swingFrame(phi) {
    const o = this.on, s = this.cm.entities.person.rig?.s ?? 1;
    // The putter rocks with the shoulders, keeping the face square.
    const [x, y, z, arc, roll, twist, bend, tilt] = o.putt
      ? [-.055 - .23 * phi, .865 + .09 * phi * phi, .291, .57 * phi, 0, .175 - .47 * phi, .55, .125 - .185 * phi]
      : swing.evaluate(phi);
    // A planted player's shoe soles and the ball can be on different
    // levels. Fit the shaft once to the lie and keep its length in flight.
    const reach = (o.putt ? .35 : .54) * s;
    const drop = ((o.putt ? .865 : .87) - KNEE_FLEX) * s - BALL_R - (o.planted?.rise ?? 0);
    const hands = [x * s, (y - KNEE_FLEX) * s, z * s];
    return { hands, arc, roll, twist, bend, tilt, reach, angle: Math.atan2(reach, drop), len: Math.hypot(reach, drop) };
  }

  // Pivot about the ball on a change of aim, +X toward the pin, +Z ahead.
  place() {
    const o = this.on, p = this.cm.entities.person, b = o.ball;
    const h = -o.aim, sn = Math.sin(h), cs = Math.cos(h);
    if (!o.planted || o.at?.h !== h) {
      const rest = this.swingFrame(0);
      const x = rest.hands[0] + FACE + BALL_R, z = rest.hands[2] + rest.reach + TOE;
      const fx = b.x - (x * cs + z * sn), fz = b.z - (-x * sn + z * cs);
      const y = turf(fx, fz, surfaceAt(fx, fz));
      o.planted = { x: fx, z: fz, y, rise: b.y - BALL_R - y };
    }
    const { x, y, z } = o.planted;
    p.position.set(x, y, z);
    p.heading = h;
    p.speed = p.verticalVel = 0;
    o.at = { x, z, h };
    this.pose(o.phi || 0);
  }

  pose(phi) {
    const o = this.on, p = this.cm.entities.person, f = this.swingFrame(phi);
    const g = p.golf ??= { pose: { hip: [0, .95, 0], shoulder: [0, 1.45, 0], foot: [0, .07, .02],
      standing: true, hands: [[], []], clubRotation: new THREE.Quaternion(),
      footTurns: [0, 0], heelLifts: [0, 0], knees: [[.2, 0, 1], [0, 0, 1]] } };
    const pose = g.pose, s = p.rig?.s ?? 1;
    pose.foot[0] = (o.putt ? .17 : .22) * s;
    pose.foot[1] = .08 * s - .01;
    pose.hipDrop = KNEE_FLEX * s;
    pose.hip[2] = -.096 * s;
    pose.shoulder[2] = pose.hip[2] + .5 * Math.tan(f.bend);
    pose.twist = f.twist;
    pose.lean = f.tilt;
    const finish = o.putt ? 0 : Math.max(0, -phi / 2.1);
    pose.head = [finish * 1.3, .58 - finish * .65];
    // Turn through the shot over the left leg, letting the right heel
    // rise as the club comes around. Keep a quiet stance on the green.
    pose.hipTurn = o.putt ? 0 : f.twist * (.42 + finish * .26);
    const pivot = THREE.MathUtils.smoothstep(finish, 0, 1);
    pose.footTurns[0] = o.putt ? .06 : .24;
    pose.footTurns[1] = .66 * pivot;
    pose.heelLifts[1] = .78 * pivot;
    pose.knees[1][0] = 1.65 * pivot;

    // Leave the ball in view just ahead of the face at address. Close
    // that small gap on the takeaway so the downswing meets it exactly.
    const takeaway = o.phase === 'address' || o.phase === 'back' || (o.close && o.phase === 'down' && o.t < .128);
    const gap = takeaway ? .057 * (1 - THREE.MathUtils.smoothstep(phi, 0, .17)) : 0;
    this.club.rotation.set(-f.angle, f.roll, -f.arc - gap, 'XZY');
    pose.clubRotation.copy(this.club.quaternion);
    _v.fromArray(f.hands).toArray(pose.hands[0]);
    this.club.position.copy(_v);
    _v.copy(DOWN).applyQuaternion(pose.clubRotation).multiplyScalar(GRIP_GAP * s).add(this.club.position).toArray(pose.hands[1]);

    // The rendered shaft and both grips use exactly the same moving frame.
    _q.setFromAxisAngle(_up, p.heading);
    this.club.position.applyQuaternion(_q).add(p.position);
    this.club.quaternion.premultiply(_q);
    this.grip.scale.setScalar(s);
    this.shaft.scale.y = f.len;
    this.head.geometry = o.putt ? this.putter : o.club <= 1 ? this.wood : this.iron;
    this.head.material = this.head.geometry === this.wood ? this.crown : this.shaft.material;
    this.head.position.y = -f.len;
    this.head.rotation.x = f.angle;
    this.club.updateMatrixWorld(true);
  }

  // Project after the camera has moved. The ring and the needle show
  // the same line the ball will actually leave on, before wind and roll.
  mark(camera) {
    const o = this.on, m = this.meter;
    const ball = this.ball, dot = this.tracker;
    dot.visible = false;
    // Fade the marker in only after launch, when the projected ball is
    // getting too small to follow. No change at impact or on putts.
    if (o.phase === 'flight' && !o.putt) {
      const depth = -_v.copy(ball.position).applyMatrix4(camera.matrixWorldInverse).z;
      if (depth > 8) {
        const perPixel = 2 * depth / (camera.projectionMatrix.elements[5] * window.innerHeight);
        const fade = THREE.MathUtils.smoothstep;
        const opacity = fade(depth, 8, 14) * (1 - fade(2 * BALL_R / perPixel, 1.5, 3.6))
          * fade(o.hangTime, .03, .2) * fade(Math.hypot(o.ball.vx, o.ball.vz), .5, 5);
        dot.visible = opacity > .01;
        dot.material.opacity = opacity;
        dot.scale.setScalar(THREE.MathUtils.clamp(window.innerHeight * .007, 3.5, 5.5) * perPixel);
      }
    }
    // The scene only updates registered dynamic roots. The golf ball moves independently.
    ball.updateMatrixWorld(true);
    if (o.phase !== 'address' && o.phase !== 'back' && o.phase !== 'line') {
      m.aim.hidden = m.tag.hidden = true;
      return;
    }
    const [x,z] = this.hole().pin;
    m.project(m.tag,camera,x,turf(x,z)+(o.putt ? .36 : 2.6),z);
    const label = this.distance(o.distance);
    if (m.tag.textContent !== label) m.tag.textContent = label;
    if (o.close) { m.aim.hidden = true; return; }
    const a = this.lineAngle(), r = Math.min(o.distance,o.range);
    const ax = o.ball.x + r*Math.cos(a), az = o.ball.z + r*Math.sin(a);
    m.project(m.aim,camera,ax,turf(ax,az)+.06,az);
  }

  lineAngle() {
    const o = this.on;
    return o.aim - o.off * SWING[o.profile].spread;
  }

  // A primary press over the canvas works like the swing button.
  // Horizontal drag still lets a mouse player adjust the starting line.
  bindMouse() {
    this.mouseBound = true;
    const opts = { capture:true, signal:this.listening.signal };
    window.addEventListener('pointerdown', e => {
      const o = this.on;
      if (!o || e.button !== 0 || this.cm.keysSuspended || e.target !== this.cameraSystem.domElement ||
          o.mouse?.down || (o.phase !== 'address' && o.phase !== 'line')) return;
      e.stopPropagation();
      e.preventDefault();
      o.mouse = { id:e.pointerId, down:true, tap:true, start:e.clientX, aim:o.aim };
    }, opts);
    window.addEventListener('pointermove', e => {
      const o = this.on, m = o?.mouse;
      if (!m?.down || m.id !== e.pointerId || o.phase === 'line' || o.close) return;
      e.stopPropagation();
      o.aim = m.aim + (e.clientX-m.start) * (o.putt ? .00065 : .00155);
      this.place();
      this.breeze();
    }, opts);
    window.addEventListener('pointerup', e => {
      const m = this.on?.mouse;
      if (!m?.down || m.id !== e.pointerId) return;
      e.stopPropagation();
      m.down = false;
    }, opts);
    window.addEventListener('pointercancel', e => {
      if (this.on?.mouse?.id === e.pointerId) this.cancelSwing();
    }, opts);
    window.addEventListener('blur', () => this.cancelSwing(), opts);
    window.addEventListener('keydown', e => {
      if (e.code !== 'Escape' || !this.cancelSwing()) return;
      e.stopImmediatePropagation();
      e.preventDefault();
    }, opts);
  }

  cancelSwing() {
    const o = this.on;
    if (!o || (o.phase !== 'back' && o.phase !== 'line' && !o.mouse)) return false;
    if (o.mouse) o.aim = o.mouse.aim;
    o.mouse = null;
    o.pressed = true;
    o.t = o.phi = o.power = o.off = 0;
    o.dist = o.range;
    o.phase = 'address';
    this.cm.entities.person.pullPressed = false;
    this.place();
    this.show();
    this.onChange?.();
    return true;
  }

  aim(dt, p, k) {
    const o = this.on, button = !!k.up || !!o.mouse?.down;
    const pressed = (button && !o.pressed) || p.pullPressed || o.mouse?.tap;
    if (o.mouse) {
      o.mouse.tap = false;
      if (!o.mouse.down) o.mouse = null;
    }
    if (o.phase === 'line') {
      o.t += dt;
      o.off = swingAt(o.t, o.profile);
      this.meter.swing(o.off);
      if (pressed) this.release();
    } else if (o.close) {
      if (pressed) {
        o.dist = o.distance;
        o.power = Math.min(1, o.dist / o.range);
        this.release();
      }
    } else {
      const dir = change(k);
      if (dir && !o.selector && o.phase === 'address' && !o.putt) this.cycleClub(dir);
      if (dir || Math.abs(lift(k)) < .35) o.selector = dir;
      const steer = turn(k);
      if (steer) {
        o.aim -= steer * dt * (o.phase === 'back' ? .22 : o.putt ? .3 : .38);
        this.place();
        this.breeze();
      }
      if (button && (!o.pressed || o.phase === 'back')) {
        o.phase = 'back';
        o.t += dt;
        o.power = powerAt(o.t);
        o.dist = Math.max(o.putt ? .15 : 1.4, o.power * o.range);
        const top = o.putt ? .15 + .4 * Math.sqrt(o.power) : .9 + 1.45 * o.power;
        o.phi += (top - o.phi) * (1 - Math.exp(-dt * 12));
        this.pose(o.phi);
        this.meter.charge(o.power);
        const label = this.clubLabel();
        if (this.meter.choice.textContent !== label) this.meter.choice.textContent = label;
      } else if (!button && o.phase === 'back') {
        o.phase = 'line';
        o.t = 0;
        o.off = swingAt(0, o.profile);
        this.show();
        this.onChange?.();
      }
    }
    o.pressed = button;
  }

  release() {
    const o = this.on, a = this.lineAngle();
    o.target = { x:o.ball.x + Math.cos(a) * o.dist, z:o.ball.z + Math.sin(a) * o.dist };
    o.top = o.close ? .21 : o.phi;
    o.phase = 'down';
    o.t = 0;
    o.mouse = null;
    this.show();
    this.onChange?.();
  }

  update(dt) {
    if (this.teeMarksV !== TEE_MARKS_V) {
      this.teeMarks?.removeFromParent();
      this.teeMarks?.traverse((x) => { x.geometry?.dispose(); x.material?.map?.dispose(); x.material?.dispose?.(); });
      this.buildTeeMarks();
    }
    const o = this.on;
    if (!o) return;
    const cm = this.cm, p = cm.entities.person, k = cm.keys;
    // another way of getting about, a teleport or a fall ends the round
    if (cm.activeMode !== 'person' || p.fallen || p.onBus || p.chute) return this.quit();
    // a teleport ends the round; a nudge (a car going by, a bump from something near the tee) only puts them back
    if (o.at) {
      const off = Math.hypot(p.position.x - o.at.x, p.position.z - o.at.z);
      if (off > 6) return this.quit();
      if (off > 0.05 && o.planted) { p.position.set(o.planted.x, o.planted.y, o.planted.z); p.heading = o.at.h; p.speed = p.verticalVel = 0; }
    }
    if (!this.mouseBound) this.bindMouse();
    if (cm.keysSuspended) {
      this.cancelSwing();
      o.pressed = !!k.up;
      p.pullPressed = false;
      return;
    }
    const b = o.ball, club = CLUBS[o.club];
    if (o.phase === 'address' || o.phase === 'back' || o.phase === 'line') {
      if (this.cm.golfWind?.x !== o.windX || this.cm.golfWind?.z !== o.windZ) this.breeze();
      this.aim(dt, p, k);
    } else if (o.phase === 'down') {
      o.t += dt;
      // Land exactly on contact at 30/60 Hz despite fractional frame times.
      const T = club.putt ? 0.32 : 0.2, u = o.t >= T - 1e-9 ? 1 : o.t / T;
      // A tap-in skips the power meter. Give the hands time to draw
      // the putter back within the same stroke, then swing through.
      const down = o.close ? (u - .4) / .6 : u;
      o.phi = o.top * (down < 0 ? THREE.MathUtils.smoothstep(u, 0, .4) : 1 - down * down);
      this.pose(o.phi);
      if (u >= 1) this.strike();
    } else if (o.phase === 'flight' || o.phase === 'rest' || o.phase === 'holed') {
      // Carry the wrists through contact and ease to a stop. A short
      // chip finishes lower than a drive, a putt mirrors its takeaway.
      if (o.t < .32) {
        o.t = Math.min(.32, o.t + dt);
        const finish = club.putt ? o.top : Math.min(2.1, o.top);
        o.phi = -finish * (1 - (1 - o.t / .32) ** (club.putt ? 2 : 3));
        this.pose(o.phi);
      }
      if (o.phase === 'flight') this.fly(dt);
      else if ((o.wait -= dt) <= 0) { this.next(); if (this.on !== o) return; }
    }
    this.contact.visible = o.phase !== 'flight' || o.rolling;
    if (this.contact.visible && (this.ball.position.x !== b.x || this.ball.position.z !== b.z)) {
      const [gx, gz] = groundSlope(b.x, b.z, .06);
      this.contact.quaternion.setFromUnitVectors(_up, _v.set(-gx, 1, -gz).normalize());
    }
    this.ball.position.set(b.x, b.y, b.z);
    this.ball.visible = o.phase !== 'holed';
  }

  strike() {
    const o = this.on, club = CLUBS[o.club], b = o.ball, p = o.power;
    o.strokes++;
    o.phase = 'flight';
    o.t = 0;
    o.rolled = 0;
    o.landed = false;
    const t = o.target || { x: b.x + Math.cos(o.aim) * o.dist, z: b.z + Math.sin(o.aim) * o.dist };
    const dx = t.x - b.x, dz = t.z - b.z, d = Math.max(0.05, Math.hypot(dx, dz)), cx = dx / d, cz = dz / d;
    if (club.putt) {
      // a putt rolls to the spot: the speed the grass (here and there) takes off over that far
      const roll = o.close ? SURFACE.green.roll : (SURFACE[surfaceAt(b.x, b.z)].roll + SURFACE[surfaceAt(t.x, t.z)].roll) / 2;
      const v = Math.sqrt(2 * roll * d);
      b.vx = cx * v; b.vz = cz * v; b.vy = 0;
      b.spin = 0;
      o.treeHit = false;
      o.rolling = true;
    } else {
      // through the air at the club's angle and spin, struck to come down on the spot in still air (higher or lower
      // ground there allowed for); the wind then carries it where it will
      const th = club.launch * Math.PI / 180, cs = Math.cos(th), w = (club.spin || 0) * Math.PI / 30;
      const dh = turf(t.x, t.z, surfaceAt(t.x, t.z)) + BALL_R - b.y;
      const v = launchSpeed(d, th, w, Math.min(dh, d * Math.tan(th) * 0.5));
      b.vx = cx * cs * v; b.vz = cz * cs * v; b.vy = Math.sin(th) * v;
      b.spin = w;
      o.treeHit = false;
      log(`[golf] ${Math.round(v * 2.237)} mph off the face, ${club.launch}° up, ${club.spin} rpm`);
      o.rolling = false;
    }
    if (this.sounds.v !== 2) this.sounds = { v: 2, club: strikeSound(false), putt: strikeSound(true), cup: this.sounds.cup };
    if (this.soundOn()) sound.play(club.putt ? this.sounds.putt : this.sounds.club, { volume: club.putt ? 0.35 + 0.4 * p : 0.55 + 0.4 * p, pitch: 0.95 + random() * 0.1 });
    if (!club.putt) rumble(0, 0.25 + 0.4 * p, 0.5 * p, 0.12);
    o.hangTime = 0;
    log(`[golf] stroke ${o.strokes} with the ${club.name}, ${Math.round(d * YD)} yd of ${Math.round(o.dist * YD)} aimed, from ${o.lie}`);
    this.show();
  }

  // the ball through the air, bouncing and rolling, in small steps
  fly(dt) {
    const o = this.on, b = o.ball, h = this.hole();
    const steps = Math.ceil(dt / (1 / 240));
    const step = dt / steps;
    o.hangTime += dt;
    // the wind (outdoors.js, the airport's, a little less down at a ball's height) and the trees it might meet
    const wind = this.cm.golfWind || ZERO_WIND, trees = this.treesNear(b.x, b.z, 25);
    for (let s = 0; s < steps; s++) {
      if (!o.rolling) {
        const a = airAccel(b.vx, b.vy, b.vz, b.spin || 0, wind.x, wind.z);
        b.vx += a.x * step; b.vy += a.y * step; b.vz += a.z * step;
        b.spin = (b.spin || 0) * (1 - step / SPIN_DECAY);
        b.x += b.vx * step; b.y += b.vy * step; b.z += b.vz * step;
        if (trees.length) this.throughTrees(b, trees, step);
        const base = groundHeight(b.x, b.z) + BALL_R;
        if (b.y > base + GOLF_HEIGHT.green) continue; // Skip the lie lookup until we reach the highest surface.
        const lie = surfaceAt(b.x, b.z), g = base + GOLF_HEIGHT[lie];
        if (b.y > g) continue;
        b.y = g;
        if (inWater(b.x, b.z)) return this.penalty('In the water');
        const surf = SURFACE[lie];
        // straight in the cup on the fly, or close enough to drop off the bounce
        if (Math.hypot(b.x - h.pin[0], b.z - h.pin[1]) < CUP_R + 0.03 && Math.hypot(b.vx, b.vz) < 9) return this.holed();
        // backspin takes some of the hop out of a landing (a wedge sits down where a driver bounds on)
        b.vy = -b.vy * surf.bounce * (o.landed ? 1 : 1 - Math.min(0.5, (b.spin || 0) / 2000));
        // (a ball dropping out of a tree, its run long gone, only bounces and stops)
        if (o.treeHit) { b.vx *= 0.5; b.vz *= 0.5; }
        if (!o.landed) {
          // the first landing takes most of the speed off, as a real ball's spin and the drag it has slowed by do: what's
          // left carries it the club's run for this surface (less for a shorter swing), the hop and the roll together
          o.landed = true;
          const club = CLUBS[o.club], run = (club.run || 0) * surf.run * Math.max(0.3, Math.min(1, o.dist / club.carry));
          let hop = 0, a = surf.roll;
          for (let up = b.vy; up >= 1.2; up *= surf.bounce) hop += 2 * up / 9.8; // the time in the air, every hop
          const v = run > 0 ? a * (Math.sqrt(hop * hop + 2 * run / a) - hop) : 0, sp = Math.hypot(b.vx, b.vz) || 1;
          b.vx *= v / sp; b.vz *= v / sp;
        }
        if (b.vy < 1.2) { b.vy = 0; o.rolling = true; }
      } else {
        const sp = Math.hypot(b.vx, b.vz);
        const lie = o.close ? 'green' : surfaceAt(b.x, b.z);
        const surf = SURFACE[lie];
        // down the slope (a rolling ball takes 5/7 of it), and slowed by the grass
        const e = 0.25, gx = (turf(b.x + e, b.z) - turf(b.x - e, b.z)) / (2 * e), gz = (turf(b.x, b.z + e) - turf(b.x, b.z - e)) / (2 * e);
        if (!o.close) { b.vx -= 7 * gx * step; b.vz -= 7 * gz * step; }
        const slow = surf.roll * step;
        const sp2 = Math.hypot(b.vx, b.vz);
        if (sp2 <= slow) { b.vx = b.vz = 0; } else { b.vx *= 1 - slow / sp2; b.vz *= 1 - slow / sp2; }
        b.x += b.vx * step; b.z += b.vz * step;
        b.y = turf(b.x, b.z, lie) + BALL_R;
        if (trees.length) this.throughTrees(b, trees, step);
        o.rolled += sp * step;
        const toCup = Math.hypot(b.x - h.pin[0], b.z - h.pin[1]);
        // in: over the cup slowly enough to drop (a real one lips out above about 1.3 m/s, less off-centre)
        if (toCup < CUP_R && sp < 1.4 * Math.sqrt(1 - (toCup / CUP_R) ** 2 * 0.6)) return this.holed();
        if (inWater(b.x, b.z)) return this.penalty('In the water');
        // at rest: still, and not on a slope steep enough to move it
        // (still where the grass holds it against the slope: on a green up to about 8%, the fairway about 13%)
        if (Math.hypot(b.vx, b.vz) < 0.04 && Math.hypot(gx, gz) * 7 < surf.roll) return this.stopped();
        if (o.hangTime > 25) return this.stopped();
      }
    }
  }

  // the trees within r of (x, z): { x, z, g (the ground at its foot), trunk, h }
  treesNear(x, z, r) {
    const out = this._trees || (this._trees = []);
    out.length = 0;
    for (const c of this.cm.nearColliders?.(x, z, r) || []) {
      const k = c.knock;
      if (!k || k.kind !== 'tree' || k.down || (k.x - x) ** 2 + (k.z - z) ** 2 > r * r) continue;
      const h = k.height || 8;
      out.push({ x: k.x, z: k.z, g: groundHeight(k.x, k.z), trunk: k.trunk || 0.2, h });
    }
    return out;
  }
  // A ball among the trees: off a trunk it glances away, and in a crown each metre it goes through has a chance of
  // clipping a branch, which takes most of its speed and turns it, mostly down; the leaves slow it a little as it goes
  throughTrees(b, trees, step) {
    const o = this.on;
    for (const t of trees) {
      const dx = b.x - t.x, dz = b.z - t.z, d = Math.hypot(dx, dz), up = b.y - t.g;
      if (up < 0 || up > t.h) continue;
      const tr = t.trunk * (up < 0.5 ? 1.4 : 1) + BALL_R;
      if (up < t.h * TRUNK_TOP && d < tr) {
        const nx = dx / (d || 1), nz = dz / (d || 1), into = b.vx * nx + b.vz * nz;
        b.x = t.x + nx * tr; b.z = t.z + nz * tr;
        if (into < 0) {
          // back off the bark at about half the speed it hit with, sliding on along it a little slower
          const tx = b.vx - into * nx, tz = b.vz - into * nz;
          b.vx = tx * 0.75 - into * 0.45 * nx; b.vz = tz * 0.75 - into * 0.45 * nz;
          this.treeKnock(Math.abs(into), b);
        }
        continue;
      }
      if (o.rolling) continue;
      const rx = Math.max(1.6, t.h * CROWN_RX), ry = t.h * CROWN_RY, cy = t.h * CROWN_Y;
      const e = (d / rx) ** 2 + ((up - cy) / ry) ** 2;
      if (e > 1) continue;
      const sp = Math.hypot(b.vx, b.vy, b.vz);
      // the leaves and twigs
      const keep = 1 - Math.min(0.5, 0.6 * step);
      b.vx *= keep; b.vy *= keep; b.vz *= keep;
      // a branch, more likely deeper in
      if (random() < sp * step * 0.3 * (1.3 - e)) {
        const k = 0.2 + random() * 0.35, a = random() * Math.PI * 2, spread = sp * k * 0.8;
        b.vx = b.vx * k * 0.5 + Math.cos(a) * spread * 0.6;
        b.vz = b.vz * k * 0.5 + Math.sin(a) * spread * 0.6;
        b.vy = Math.min(b.vy * k * 0.3, 0) - random() * spread * 0.4;
        b.spin = (b.spin || 0) * 0.3;
        this.treeKnock(sp * 0.4, b);
      }
    }
  }
  // the ball's knock on wood: its run on landing is gone, and a tock
  treeKnock(speed, b) {
    const o = this.on;
    if (!o.treeHit) log(`[golf] into a tree at ${Math.round(speed * 2.237)} mph`);
    o.treeHit = true;
    o.landed = true;
    if (speed > 2 && this.soundOn()) sound.play(this.sounds.putt, { volume: Math.min(0.5, 0.15 + speed * 0.02), pitch: 1.5 + random() * 0.4 });
  }

  stopped() {
    const o = this.on, b = o.ball, h = this.hole();
    b.vx = b.vy = b.vz = 0;
    // out of bounds: well off the hole, and not on any of the course's greens or fairways
    const off = distToLine(h.line, b.x, b.z);
    const lie = surfaceAt(b.x, b.z);
    if (off > 85 && (lie === 'rough' || off > 160)) return this.penalty('Out of bounds');
    o.phase = 'rest';
    o.wait = 1.4;
    o.lie = lie;
    const yd = Math.round(Math.hypot(h.pin[0] - b.x, h.pin[1] - b.z) * YD);
    log(`[golf] at rest on ${lie}, ${yd} yd from the pin`);
    // a hole that's got away: picked up at five over par, counted as one more, and on to the next
    if (o.strokes >= h.par + 5) this.pickUp();
    else {
      this.show(this.distance(Math.hypot(b.x - o.from.x, b.z - o.from.z)) + ' · ' + SURFACE[lie].name);
      this.keep();
    }
  }

  pickUp() {
    const o = this.on, h = this.hole();
    o.strokes++;
    o.phase = 'holed';
    o.wait = 2.6;
    // (its number before it's counted played: off Huron Hills the number is how many are played)
    const n = this.holeNumber();
    o.card.push({ ref: n, par: h.par, strokes: o.strokes });
    o.played.push(o.hole);
    log(`[golf] picked up on ${n} at ${o.strokes} (par ${h.par})`);
    this.show('Picked up · ' + this.total());
  }

  penalty(words) {
    const o = this.on, b = o.ball;
    o.strokes++;
    b.x = o.from.x; b.z = o.from.z;
    b.y = turf(b.x, b.z, o.lie) + BALL_R;
    b.vx = b.vy = b.vz = 0;
    o.phase = 'rest';
    o.wait = 1.6;
    o.again = true;
    this.show(words + ' · one stroke penalty');
    this.keep();
    log(`[golf] ${words.toLowerCase()}: a stroke and the shot again`);
  }

  holed() {
    const o = this.on, h = this.hole(), b = o.ball;
    b.x = h.pin[0]; b.z = h.pin[1]; b.y = turf(b.x, b.z, 'green') - 0.05;
    b.vx = b.vy = b.vz = 0;
    o.phase = 'holed';
    o.wait = 3.2;
    const diff = o.strokes - h.par;
    const words = o.strokes === 1 ? 'Hole in one!' : RESULT[diff] || `${o.strokes} strokes`;
    const n = this.holeNumber();
    o.card.push({ ref: n, par: h.par, strokes: o.strokes });
    o.played.push(o.hole);
    if (this.soundOn()) sound.play(this.sounds.cup, { volume: 0.8 });
    rumble(0, 0.2, 0.35, 0.15);
    log(`[golf] holed out on ${n} in ${o.strokes} (par ${h.par}): ${words}`);
    this.show(words + ' · ' + this.total());
  }

  total() {
    const card = this.on.card;
    const s = card.reduce((t, c) => t + c.strokes, 0), d = s - card.reduce((t, c) => t + c.par, 0);
    return `${s} for ${card.length} ${card.length === 1 ? 'hole' : 'holes'} (${d === 0 ? 'even' : d > 0 ? `+${d}` : d})`;
  }

  // after a shot: up to the ball; after holing out: on to the next tee, or the round's done
  next() {
    const o = this.on;
    if (o.phase === 'rest') { o.again = false; o.phi = 0; this.address(); return; }
    const holes = course().holes, h = this.hole();
    // the next hole by number on this course, round to 1 after the last, till every one's been played
    const same = holes.map((x, i) => i).filter((i) => holes[i].course === h.course).sort((a, b) => holes[a].ref - holes[b].ref);
    const at = same.indexOf(o.hole);
    let n = -1;
    for (let k = 1; k < same.length && n < 0; k++) { const i = same[(at + k) % same.length]; if (!o.played.includes(i)) n = i; }
    if (n < 0 || o.played.includes(n)) {
      // a full round on the course is set against the best one there
      let best = '';
      if (o.card.length >= same.length) {
        const s = o.card.reduce((t, c) => t + c.strokes, 0), all = load('golfBest') || {}, was = all[h.course];
        if (!Number.isFinite(was) || s < was) { all[h.course] = s; save('golfBest', all); if (Number.isFinite(was)) best = ' · a new best'; }
        else best = ` · best ${was}`;
      }
      return this.quit(`Round over · ${this.total()}${best}`);
    }
    o.phi = 0;
    this.beginHole(n);
  }

  // the camera: behind the ball down the line while the player lines up, then after the ball as it flies and rolls
  camera(dt, pos, look) {
    const o = this.on;
    if (!o) return false;
    const b = o.ball, club = CLUBS[o.club];
    if (o.phase === 'address' || o.phase === 'back' || o.phase === 'line' || o.phase === 'down' || (o.phase === 'rest' && o.again)) {
      // Keep the eye fixed while the power and line gauges move.
      const d = o.distance;
      const cx = Math.cos(o.aim), cz = Math.sin(o.aim);
      const back = club.putt ? 3.35 + Math.min(d, 24) * .11 : 5.8;
      const px = b.x - cx * back, pz = b.z - cz * back;
      const height = club.putt ? 2.4 + Math.min(d, 20) * .09 : 2.75;
      pos.set(px, Math.max(turf(px, pz), b.y) + height, pz);
      // On a phone the controls sit a thumb's width below the club. Keep the
      // near end of a putt in view as well as the hole at the far end.
      const ahead = club.putt ? Math.min(d * .42, back * .46) : 5;
      const lx = b.x + cx * ahead, lz = b.z + cz * ahead;
      look.set(lx, Math.max(turf(lx, lz), b.y) + (club.putt ? 0 : .34), lz);
      if (o.cut) { o.cut = false; return 'cut'; }
      return 12;
    }
    // following: behind the ball the way it's going, higher the farther it is from where it was hit
    const sp = Math.hypot(b.vx, b.vz);
    if (sp > 0.5) { o.camDir = Math.atan2(b.vz, b.vx); }
    const d = o.camDir ?? o.aim, cx = Math.cos(d), cz = Math.sin(d);
    const back = club.putt ? 3.5 : 11, px = b.x - cx * back, pz = b.z - cz * back;
    pos.set(px, Math.max(turf(px, pz) + (club.putt ? 1.6 : 3.2), b.y + (club.putt ? 1.2 : 2)), pz);
    look.set(b.x + cx * 2, b.y, b.z + cz * 2);
    return o.phase === 'flight' ? (club.putt ? 3 : 2.4) : 1.6;
  }

  snapshot() {
    const o = this.on;
    if (!o) return null;
    // the holes by course and number, not by place in the list, which a change to the course data can reorder
    const holes = course().holes, h = holes[o.hole];
    // A reload during flight replays from the last lie, never midair.
    const flight = o.phase === 'flight', b = flight ? o.from : o.ball;
    const aiming = o.phase !== 'rest' && o.phase !== 'holed';
    return { course: h.course, ref: h.ref, playedRefs: o.played.map((i) => holes[i]?.ref), strokes: o.strokes - Number(flight),
      card: o.card, ball: { x: b.x, z: b.z }, aim: aiming ? o.aim : undefined, club: aiming ? o.club : undefined };
  }
  restore(s) {
    if (!s) return;
    const holes = course().holes;
    const at = (ref) => holes.findIndex((h) => h.course === s.course && h.ref === ref);
    const i = s.course !== undefined ? at(s.ref) : s.hole;
    if (!Number.isFinite(i) || !holes[i]) return;
    this.start(i);
    const o = this.on;
    o.strokes = s.strokes | 0;
    o.card = Array.isArray(s.card) ? s.card : [];
    o.played = Array.isArray(s.playedRefs) ? s.playedRefs.map(at).filter((k) => k >= 0) : Array.isArray(s.played) ? s.played : [];
    if (Number.isFinite(s.ball?.x) && Number.isFinite(s.ball?.z)) { o.ball.x = s.ball.x; o.ball.z = s.ball.z; }
    this.address();
    if (o.played.includes(i)) { this.next(); return; }
    if (!o.close && Number.isFinite(s.aim)) o.aim = s.aim;
    if (!o.putt && Number.isInteger(s.club) && s.club >= 0 && s.club < PUTTER &&
        (!CLUBS[s.club].tee || o.lie === 'tee')) this.chooseClub(s.club);
    else this.place();
    this.keep();
  }
}

hot(import.meta).accept();
