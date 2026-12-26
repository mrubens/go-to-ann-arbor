// The river's birds and the sky's: mallards on the Huron, Argo Pond and Gallup's water, Canada geese grazing Gallup's
// lawns and paddling there, a great blue heron in the shallows below the Cascades, and a red-tailed hawk or two
// circling over the Arb and the river in daylight. Models and poses are animal-birds.js; animals.js runs this.
//
// THE RULE ABOVE EVERYTHING (animals.js): no bird is ever struck, hurt or knocked down. They aren't in the colliders,
// the knock-downs or the ragdolls. Anything coming at one sends it off well before it arrives (ducks and geese fly off
// low, the heron lifts away slowly); if something still reaches one it flaps straight up out of reach and comes down
// a few metres off (Lamp: it used to vanish there and then, before the player's eyes). All of them keep clear of the
// helicopter.
import * as THREE from 'three/webgpu';
import { groundHeight, groundUnderStreets, riverbedHeight, waterLevel, waterColumn, riverDepth, nearestWater } from './terrain.js';
import { blockLift } from './wheel-support.js';
import { CASCADE_FOOT } from './cascades.js';
import { createBirdKit, BIRD_FOLDED, drawFarBird, finishBirdBatch } from './animal-birds.js';
import { flyTo, planFlight } from './waterfowl-flight.js';
import { stepBird, stepDistance } from './bird-steps.js';
import { inSeason, frequency } from './bird-habitats.js';
import { TIER } from './device-tier.js';
import { log } from '../lamp-game.js';
import { nearestRoads } from './city-config.js';
import { B2B_ROUTE } from './b2b-route.js';
import { b2bTop } from './b2b-trail.js';

const ALIVE = 280, LET_GO = 360; // a place's birds are about within this far of the view (m), let go beyond this
const NEAR_DIST = 42; // skinned bodies within this far; the rest are baked stand-ins

// Where they live: [x, z] near the water, the flock, and how far round it they swim
const SITES = [
  { name: 'Argo Pond', at: [560, -2060], mallards: 8, geese: 3, r: 40 },
  { name: 'Riverside', at: [1204, -884], mallards: 5, r: 25 },
  { name: 'Island Park', at: [1582, -1185], mallards: 6, r: 30 },
  { name: 'Fuller', at: [1621, -1016], mallards: 4, r: 25 },
  // The centre of the pond is a poor place to sample for grass. These small
  // groups graze between the livery path and the benches, clear of the racks,
  // with another pair by the west end of the boardwalk.
  { name: 'Gallup', at: [3980, 359], mallards: 9, geese: 6, r: 45, lawn: [
    [3980, 317.4], [3982.5, 318.5], [3982, 322.4],
    [3994.6, 323.9], [3997.5, 323],
    [3954, 299.8], [3957, 301.1]
  ] }
];
// Lamp: and along the Border to Border Trail (b2b-route.js), wherever its own path runs within 30 m of the water and
// 400 m clear of the places above and each other: a few mallards on the water and geese grazing the grass beside the
// path and wandering onto it, as they do all along it (found once the river's water is known: `trailSites`)
function trailSites(fixed) {
  const out = [], taken = fixed.map((s) => s.at);
  const clear = (x, z) => taken.every(([ax, az]) => Math.hypot(ax - x, az - z) > 300);
  let k = 0;
  for (const w of B2B_ROUTE) {
    if (!w.own || w.bridge) continue;
    for (let s = 20; s < w.len - 10; s += 40) {
      let i = 0;
      while (i + 2 < w.pts.length && w.cum[i + 1] < s) i++;
      const f = (s - w.cum[i]) / (w.cum[i + 1] - w.cum[i] || 1);
      const x = w.pts[i][0] + (w.pts[i + 1][0] - w.pts[i][0]) * f, z = w.pts[i][1] + (w.pts[i + 1][1] - w.pts[i][1]) * f;
      if (!clear(x, z)) continue;
      const water = nearestWater(x, z, 30);
      if (!water || Math.hypot(water.x - x, water.z - z) > 30) continue;
      taken.push([x, z]);
      out.push({ name: 'B2B', at: [x, z], water: [water.x, water.z], mallards: 3 + (k % 3), geese: k % 2 ? 2 : 0, lawnGeese: 3 + ((k * 2) % 3), r: 22, trail: [x, z] });
      k++;
    }
  }
  return out;
}
const onRoad = (x, z) => nearestRoads(x, z, 30).some((n) => n.dist < (n.road.w || 0) / 2 + 1.5);

// The southern half of Mitchell Field has a clear view up to the first
// circle. The second follows the river by the Arb.
const HAWKS = [{ at: [2110, -665], r: 85, alt: 75 }, { at: [2850, -380], r: 70, alt: 65, river: true }];

// Shaded margins and still water. Keep the pairs separate from the
// year-round flocks so changing the month doesn't move all the geese.
const coves = [[3999,335],[3087,4355],[351,-2479],[385,-1843],[-587,-3079]]
  .map(at=>({at,water:at,r:10,woodduck:true}));

// How each kind moves and how much it lets come near
const KIND = {
  woodduck: { swim:.53, walk:.51, fly:12, flap:5.6, top:3.5, hop:[35,75], wary:15, foot:6, scale:[.96,1.04] },
  mallard: { swim: 0.45, walk: 0.5, fly: 11, flap: 5.2, top: 3.2, hop: [40, 90], wary: 14, foot: 5, scale: [0.94, 1.06] },
  goose: { swim: 0.4, walk: 0.55, fly: 10, flap: 3.4, top: 5, hop: [50, 100], wary: 18, foot: 4.5, scale: [0.93, 1.08] },
  heron: { swim: 0, walk: 0.3, fly: 6, flap: 2.1, top: 7, hop: [90, 150], wary: 25, foot: 25, scale: [0.95, 1.05] },
  hawk: { fly: 9, flap: 2.6, scale: [0.95, 1.05] }
};

function hash(a, b, k = 0) {
  let h = Math.imul(Math.round(a * 10) | 0, 73856093) ^ Math.imul(Math.round(b * 10) | 0, 19349663) ^ Math.imul(k + 1, 83492791);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
function stream(seed) {
  let a = Math.floor(seed * 4294967296) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// A shoreline mask can extend up a steep bank. Check actual depth too,
// including the feet and keel of the largest goose.
const deep = (x, z, d = 0.6) => riverDepth(x, z) > d && waterColumn(x, z) > .34;

function inPath(t, x, z) {
  if (!t || t.air || t.speed < .48) return false;
  const dx = x - t.x, dz = z - t.z;
  if (dx * t.vx + dz * t.vz < 0) return false;
  const gap = Math.abs(dx * t.vz - dz * t.vx) / t.speed;
  return gap < (t.foot || t.dog ? 1.35 : t.r + 1.2);
}

function createRiverBirds(group, { parkAt }) {
  let sites = null, paved;
  // The lawn, mapped walkways or the raised surface of the Border to Border Trail.
  const landY = (x, z) => Math.max(groundUnderStreets(x, z) + blockLift(x, z, paved), b2bTop(x, z));
  const kits = {
    mallard: createBirdKit('mallard', { farCount: 60 }),
    woodduck: createBirdKit('woodduck', { farCount: coves.length*3 }),
    goose: createBirdKit('goose', { farCount: 40 }),
    heron: createBirdKit('heron', { farCount: 2 }),
    hawk: createBirdKit('hawk', { farCount: 2, farPose: { fold: 0, glide: 1, legsUp: 1 } })
  };
  const NEAR = { mallard: TIER.stream ? 4 : 7, woodduck:2, goose: TIER.name === 'full' ? 6 : 3, heron: 1, hawk: 2 };
  for (const k of Object.values(kits)) for (const m of Object.values(k.far)) group.add(m);
  const pools = {}; // skinned bodies not in use, by kind and plumage
  const inUse = Object.fromEntries(Object.keys(kits).map(k=>[k,0]));

  let cue = null;
  const sound = (kind, b, k = 1) => cue?.(kind, { x: b.x, y: b.y + 0.3, z: b.z }, k);

  // A single close exchange should fit even the phone's small voice pool.
  // Space the flock's overlapping replies, independently of the dog's voice.
  const intervals = { hiss: .49, honk: .53, flap: .16, splash: .42 };
  const heard = {};
  function chorus(kind, b, now, strength) {
    if (sleeping() || now < heard[kind]) return false;
    heard[kind] = now + intervals[kind];
    sound(kind, b, strength);
    return true;
  }

  // --- the birds -------------------------------------------------------------------------------------------------
  const birds = [];
  const sitesAlive = new Map(); // site → its birds
  let heronAlive = null, hawksAlive = null;

  function bird(kind, x, z, r, plumage, home) {
    const K = KIND[kind];
    const b = {
      kind, K, spec: kits[kind].spec, plumage, r, x, y: 0, z, heading: r() * Math.PI * 2, speed: 0,
      mode: 'water', state: 'idle', timer: r() * 3, tx: x, tz: z, home,
      scale: K.scale[0] + r() * (K.scale[1] - K.scale[0]), seed: r() * 10,
      p: { ...BIRD_FOLDED, seed: 0 }, flapRate: 0, want: { graze: 0, dabble: 0, alert: 0, hiss: 0, tuck: 0, beat: 0, glide: 0, fold: 1, legsUp: 0, trail: 0, retract: 0 },
      flight: null, body: null, q: new THREE.Quaternion(), fresh: true, roll: 0, pitch: 0, calledAt: -99, settleAt: 0, escape: null
    };
    b.p.seed = b.seed;
    if (kind === 'heron') b.want.retract = 0.4;
    birds.push(b);
    return b;
  }

  // a spot on the water within `rad` of (x, z), or null
  function waterNear(r, x, z, rad, tries = 6) {
    for (let i = 0; i < tries; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
      if (deep(px, pz)) return [px, pz];
    }
    return null;
  }
  // a spot of dry lawn in the named park within `rad` of (x, z), or null
  function lawnNear(r, x, z, rad, park, tries = 10, near = 6) {
    for (let i = 0; i < tries; i++) {
      const a = r() * Math.PI * 2, d = near + r() * rad, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
      if (riverDepth(px, pz) > 0 || waterLevel(px, pz) != null && waterLevel(px, pz) > groundHeight(px, pz) - 0.05) continue;
      if (park && !parkAt(px, pz)?.name.includes(park)) continue;
      if (!park && onRoad(px, pz)) continue;
      return [px, pz];
    }
    return null;
  }
  // the shallows: where a heron stands in the water to its knees
  function shallowNear(r, x, z, rad, tries = 14) {
    for (let i = 0; i < tries; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
      const dd = riverDepth(px, pz);
      if (dd > .08 && dd < .62) {
        const depth = waterColumn(px, pz);
        if (depth > .08 && depth < .4) return [px, pz];
      }
    }
    return null;
  }

  function populateSite(site,month) {
    if (!site.water) {
      const w = nearestWater(site.at[0], site.at[1], 200);
      if (!w) return null;
      site.water = [w.x, w.z];
    }
    const [wx, wz] = site.water, list = [];
    const r = stream(hash(wx, wz, 3));
    const flock = (kind, n, plumage) => {
      for (let i = 0; i < n; i++) {
        const at = waterNear(r, wx, wz, site.r, 10);
        if (!at) continue;
        const b = bird(kind, at[0], at[1], stream(r()), plumage(i), { x: wx, z: wz, r: site.r });
        b.state = 'swim';
        list.push(b);
      }
    };
    flock('mallard', site.mallards || 0, (i) => (i % 2 ? 'B' : 'A'));
    flock('goose', site.geese || 0, () => 'A');
    if (site.woodduck) flock('woodduck',frequency('woodduck',month)>1.14 ? 3 : 2,i=>i%2?'B':'A');
    for (let i = 0; i < (site.lawn?.length || site.lawnGeese || 0); i++) {
      // (by the trail: on the grass either side of it, now and then on the path itself)
      const at = site.lawn?.[i] || lawnNear(r, site.trail[0], site.trail[1], 9, null, 14, 1);
      if (!at || (site.lawn && (!parkAt(...at) || riverDepth(...at) > 0))) continue;
      const b = bird('goose', at[0], at[1], stream(r()), 'A', { x: wx, z: wz, r: site.r, lawn: { x: at[0], z: at[1] } });
      b.mode = 'land'; b.state = 'graze';
      if (site.lawn) b.patch = b.home;
      list.push(b);
    }
    return list;
  }

  function populateHeron() {
    const r = stream(hash(CASCADE_FOOT.x, CASCADE_FOOT.z, 9));
    const at = shallowNear(r, CASCADE_FOOT.x + CASCADE_FOOT.tx * 6, CASCADE_FOOT.z + CASCADE_FOOT.tz * 6, 22, 40) || shallowNear(r, CASCADE_FOOT.x, CASCADE_FOOT.z, 45, 60);
    if (!at) return null;
    const b = bird('heron', at[0], at[1], r, 'A', { x: at[0], z: at[1], r: 6 });
    b.mode = 'wade'; b.state = 'stand'; b.timer = 4 + r() * 6;
    return [b];
  }

  function populateHawks() {
    const list = [];
    HAWKS.forEach((h, i) => {
      let [x, z] = h.at;
      if (h.river) { const w = nearestWater(x, z, 400); if (!w) return; x = w.x; z = w.z; }
      const r = stream(hash(x, z, 21 + i));
      const b = bird('hawk', x, z, r, 'A', { x, z, r: h.r, alt: h.alt });
      b.mode = 'soar'; b.theta = r() * Math.PI * 2; b.dir = r() < 0.5 ? 1 : -1;
      b.cx = x; b.cz = z; b.cryAt = 6 + r() * 20;
      b.want.fold = 0; b.want.glide = 1; b.want.legsUp = 1;
      list.push(b);
    });
    return list;
  }

  function dropAll(list) {
    for (const b of list) { dropBody(b); const i = birds.indexOf(b); if (i >= 0) birds.splice(i, 1); }
  }

  function takeBody(b) {
    if (b.body) return;
    const key = b.kind + b.plumage, pool = pools[key] || (pools[key] = []);
    b.body = pool.pop() || kits[b.kind].make(b.plumage);
    group.add(b.body.mesh);
    inUse[b.kind]++;
  }
  function dropBody(b) {
    if (!b.body) return;
    b.body.mesh.removeFromParent();
    pools[b.kind + b.plumage].push(b.body);
    b.body = null;
    inUse[b.kind]--;
  }

  // --- what's coming --------------------------------------------------------------------------------------------
  // The worst of what's coming at a bird: { t, d (to its edge), closing, foot } in `hit`, or null
  const hit = { t: null, d: 0, closing: 0 };
  function danger(b, threats) {
    let worst = 0;
    hit.t = null;
    const K = b.K;
    for (const t of threats) {
      const dx = b.x - t.x, dz = b.z - t.z, dist = Math.hypot(dx, dz), d = Math.max(0, dist - t.r);
      if (t.air) {
        // the helicopter: anything near it and not far above the water sends them off
        if (t.y - b.y < 70 && d < 75) { const k = 2 + 30 / Math.max(5, d); if (k > worst) { worst = k; hit.t = t; hit.d = d; hit.closing = 0; } }
        continue;
      }
      if (Math.abs(t.y - b.y) > 6 || d > 60) continue; // a car up on a bridge
      const closing = dist > 0.01 ? (t.vx * dx + t.vz * dz) / dist : t.speed;
      let k = 0;
      // a person on foot walking up: the heron goes early, ducks let them come closer, geese stand their ground first
      const reach = t.foot || t.bike ? K.foot : K.wary;
      if (t.dog) {
        if (t.calling && d < 18) k = 2.6;
        else if (d < 2.8 || (closing > .48 && d < Math.min(13, 5.5+closing*1.34))) k = 1.5;
        else if (b.kind === 'goose' && closing >= -.3 && d < (b.state === 'display' ? 7.5 : 3.9)) k = 1.1;
      } else if (closing > 0.5 && d < reach + closing * 1.8) k = 1 + closing / Math.max(0.5, d);
      else if (d < reach * (t.foot ? 0.6 : 0.45)) k = 0.8; // too close, even standing
      else if (t.loud && d < reach * 0.8) k = 0.6;
      if (k > worst) { worst = k; hit.t = t; hit.d = d; hit.closing = closing; }
    }
    return worst > 0 ? worst : 0;
  }
  function bikeGap(b, t) {
    const speed = Math.hypot(t.vx, t.vz);
    return speed > .18 ? Math.abs((b.x - t.x) * t.vz - (b.z - t.z) * t.vx) / speed
      : Math.hypot(b.x - t.x, b.z - t.z);
  }
  // A direct encounter still needs an immediate escape.
  function tooClose(b, threats) {
    for (const t of threats) {
      if (Math.abs(t.y - b.y) > (t.air ? 6 : 2.5)) continue;
      if (Math.hypot(b.x - t.x, b.z - t.z) >= t.r + .5) continue;
      // Handlebar clearance is narrower than the bike's length.
      if (t.bike && bikeGap(b, t) > 1.02) continue;
      return t;
    }
    return null;
  }
  function support(mode, x, z, draft) {
    if (mode === 'water') return (waterLevel(x, z) ?? groundHeight(x, z)) - draft;
    return mode === 'wade' ? wadeY(x, z) : landY(x, z);
  }
  function plot(b, f, speed, from) {
    const draft = b.spec.float * b.scale;
    return planFlight(f, speed, support(f.onto, f.x1, f.z1, draft), draft, from);
  }
  // A close call. Leave immediately, settling 6–10 m away where possible.
  function hopUp(b, from, now) {
    const bearing = Math.atan2(b.x - from.x, b.z - from.z) + (b.r() - 0.5) * 0.6;
    for (let i = 0; i < 18 && !b.flight; i++) {
      // Sweep both sides, then the shelter of the near bank.
      const a = bearing + (i % 2 ? 1 : -1) * (i % 9) * 0.36;
      const d = i < 9 ? 6 + b.r() * 4 : 3 + b.r() * 4;
      const px = b.x + Math.sin(a) * d,
        pz = b.z + Math.cos(a) * d;
      if (i < 9 && inPath(from, px, pz)) continue;
      if (b.mode === 'land' && riverDepth(px, pz) > 0.05) continue;
      if (b.mode === 'water' && !deep(px, pz, 0.3)) continue;
      if (b.mode === 'wade' && (waterColumn(px, pz) < 0.08 || waterColumn(px, pz) > 0.4)) continue;
      hop(px, pz);
    }
    // If the whole bank is enclosed, rise and settle in the same spot.
    if (!b.flight) hop(b.x, b.z);
    function hop(x, z) {
      const len = Math.hypot(x - b.x, z - b.z);
      const f = {
        x0: b.x,
        z0: b.z,
        y0: b.y,
        x1: x,
        z1: z,
        t: 0,
        dur: Math.max(1.6, len / (b.K.fly * 0.6)),
        top: 3.2,
        onto: b.mode
      };
      if (!plot(b, f, 5.2, from)) return;
      b.flight = f;
      if (len > 0.05) b.heading = Math.atan2(x - b.x, z - b.z);
    }
    if (!b.flight) return;
    b.escape = null;
    b.mode = 'air';
    b.state = 'fly';
    b.flapRate = b.K.flap * 1.3;
    if (look !== 'midnight') {
      if (b.kind !== 'goose') sound('wingbeat', b, 1);
      if (b.kind === 'mallard') sound('quack', b, 1);
      if (b.kind === 'woodduck') sound('woodduck', b);
      if (b.kind === 'goose') chorus('honk', b, now);
    }
  }

  // --- getting away: a low flight to other water, away from what's coming ---------------------------------------
  function takeOff(b, from, now, land, dest = null) {
    const K = b.K,
      r = b.r;
    const base = from ? Math.atan2(b.x - from.x, b.z - from.z) : b.heading;
    const chased = b.kind === 'goose' && (from?.dog || b.state === 'rush');
    // Reject a landing if it would require flying through a bridge.
    // The entries are sampled away from the approach first, then farther
    // round, so a bird can find the open channel on a narrow river.
    function route(x, z, onto) {
      const f = {
        x0: b.x,
        z0: b.z,
        y0: b.y,
        x1: x,
        z1: z,
        t: 0,
        dur: Math.hypot(x - b.x, z - b.z) / K.fly,
        top: K.top * (chased ? 0.54 + 0.18 * r() : 0.8 + r() * 0.5) + (from?.air ? 5 : 0),
        chased: !!chased,
        onto
      };
      return plot(b, f, Math.max(b.speed, chased ? 3.2 : 1.85), from) ? f : null;
    }
    const onto = b.kind === 'heron' ? 'wade' : land === 'land' ? 'land' : 'water';
    let f = dest && route(dest[0], dest[1], onto);
    // If a dog cuts off the planned run at Gallup, keep the birds
    // within their own cove so they can settle and return to the lawn.
    const local = chased && b.patch && b.mode === 'land';
    const hop = local ? [24, 45] : K.hop;
    for (let i = 0; i < 16 && !f; i++) {
      const a = base + (r() - 0.5) * Math.min(4.2, 1.2 + i * 0.3),
        dist = (hop[0] + r() * (hop[1] - hop[0])) * (i < 8 ? 1 : 0.6);
      const px = b.x + Math.sin(a) * dist,
        pz = b.z + Math.cos(a) * dist;
      let at;
      if (b.kind === 'heron') at = shallowNear(r, px, pz, 25, 12);
      else if (land === 'land') at = lawnNear(r, px, pz, 20, null, 4);
      else if (deep(px, pz)) at = [px, pz];
      else {
        const w = nearestWater(px, pz, 30);
        if (w && Math.hypot(w.x - b.x, w.z - b.z) > 15 && deep(w.x, w.z, 0.3)) at = [w.x, w.z];
      }
      // A bike or boat can catch up as the bird flares to land.
      if (at && local && Math.hypot(at[0] - b.x, at[1] - b.z) > 50) continue;
      if (at && (i >= 14 || !inPath(from, at[0], at[1]))) f = route(at[0], at[1], onto);
    }
    if (!f && b.mode === 'land') {
      const at = lawnNear(r, b.x, b.z, 24, null, 8, 13);
      if (at) f = route(at[0], at[1], 'land');
    }
    if (!f) {
      if (from && Math.hypot(b.x - from.x, b.z - from.z) < from.r + Math.max(4.3, from.speed * 0.85)) {
        hopUp(b, from, now);
        return;
      }
      b.state = b.mode === 'land' ? 'waddle' : 'paddleOff';
      b.timer = 4;
      b.heading = base;
      return;
    }
    if (chased && b.mode === 'water') chorus('splash', b, now, 0.5);
    b.escape = null;
    b.flight = f;
    b.mode = 'air';
    b.state = 'fly';
    b.heading = Math.atan2(f.x1 - b.x, f.z1 - b.z);
    b.flapRate = K.flap * (b.kind === 'heron' ? 1 : 1.25);
    b.home = { x: f.x1, z: f.z1, r: b.kind === 'heron' ? 6 : Math.min(30, b.home?.r || 25) };
    if (chased) chorus('honk', b, now, 0.85);
    else if (look !== 'midnight') {
      if (b.kind !== 'goose') sound('wingbeat', b, b.kind === 'heron' ? 0.6 : 1);
      if (b.kind === 'mallard' && (from?.dog || b.plumage === 'B')) sound('quack', b, 1);
      if (b.kind === 'woodduck' || b.kind === 'heron') sound(b.kind, b);
      if (b.kind === 'goose' && (from?.dog || r() < 0.8)) chorus('honk', b, now);
    }
  }

  // --- each bird's mind -----------------------------------------------------------------------------------------
  let look = 'midday';
  const sleeping = () => look === 'midnight';

  // A bark carries across the water. It gets heads up, but only the birds
  // actually confronted by the dog hiss, run, and then take flight.
  function faceDog(b, t, dt, now) {
    const w = b.want, land = b.mode === 'land';
    const d = t ? hit.d : Infinity, closing = t ? hit.closing : 0;
    const pressing = closing > .48;
    if (b.state === 'rush') {
      // Feet running on grass or slapping the water during the first strokes.
      if (b.timer <= 0 || d < 1.65 + .31 * closing) {
        takeOff(b, t, now, 'water', b.escape);
        return;
      }
      b.speed = Math.min(land ? 3.2 : 2.2, b.speed + dt * 7);
      return;
    }
    if (b.state !== 'display') {
      if (b.settleAt > now && closing < 1.5 && !t.calling && d > 2.4) {
        b.state = 'look'; b.timer = 1; b.speed = w.graze = w.dabble = 0; w.alert = 1;
        b.settleAt = Math.max(b.settleAt, now + 2);
        return;
      }
      b.state = 'display';
      b.timer = .08 + b.r() * .22;
      b.speed = 0;
      w.graze = w.dabble = w.tuck = w.hiss = 0;
      w.alert = 1;
    }
    if (t) b.heading = Math.atan2(t.x - b.x, t.z - b.z);
    // Turn to face the threat, stretch the neck and raise the wings.
    // Leave a margin for a sprinting dog even on a very short approach.
    const urgent = d < 1.8 + .34 * closing;
    if (!w.hiss && (urgent || (b.timer <= 0 && d < 7.4 + Math.max(0, closing - 2) * .65))) {
      w.hiss = 1;
      b.timer = .97 + b.r() * .56;
      b.flapRate = b.K.flap * (.65 + .12 * b.r());
      b.p.flap = b.r() * .17;
      if (chorus('hiss', b, now, 1)) b.calledAt = now;
    }
    // The first voice may have covered this bird's call. Let it answer
    // as the flock catches up, once per display.
    if (w.hiss && d < 6 && b.timer < .87 && now - b.calledAt > 3) {
      chorus('hiss', b, now, .82);
      b.calledAt = now;
    }
    if (urgent || (w.hiss && (d < 3 + .41 * closing || (b.timer <= 0 && pressing)))) {
      b.state = 'rush';
      b.timer = .64 + b.r() * .47;
      w.alert = w.hiss = 0;
      b.escape = openWater(b, t);
      b.heading = b.escape ? Math.atan2(b.escape[0]-b.x,b.escape[1]-b.z) : b.heading + Math.PI;
      b.flapRate = b.K.flap * 1.1;
      b.speed = 1.3;
      if (urgent) takeOff(b, t, now, 'water', b.escape);
      else if (!land) chorus('splash', b, now, .38);
    } else if ((!t && b.timer < (w.hiss ? .7 : -.55)) || (w.hiss && b.timer <= 0) || b.timer < -.85) {
      b.state = 'look'; b.timer = 1.8; w.hiss = 0;
      b.settleAt = now + 6;
    }
  }

  // Plan the running start and flight as one line. At the livery, keep
  // the flock over the pond and fan out to either side of the dog.
  function openWater(b, t) {
    const dx = b.x - t.x, dz = b.z - t.z;
    const pond = b.patch && b.mode === 'land';
    const angle = pond ? Math.atan2(b.home.x-b.x, b.home.z-b.z) : Math.atan2(dx,dz);
    let best = null, score = -Infinity;
    const a = angle + b.r() * .84 - .42;
    const distance = Math.hypot(dx, dz) || 1;
    for (let i = 0; i < 10; i++) {
      const dir = a + (i % 2 ? 1 : -1) * i * .22;
      const sx = Math.sin(dir), sz = Math.cos(dir);
      const dot = (sx * dx + sz * dz) / distance;
      if (dot < 0) continue;
      const away = dot - (pond ? .105 : .04) * i;
      if (away < score) continue;
      const len = 24 + b.r() * 23;
      const x = b.x + len*sx, z = b.z + len*sz;
      if (deep(x,z) && !inPath(t, x, z)) { best = [x,z]; score = away; }
    }
    return best;
  }

  function think(b, dt, now, threats) {
    if (b.mode === 'gone') return;
    if (b.mode === 'soar') return soar(b, dt, now, threats);
    const K = b.K, r = b.r, w = b.want;
    b.timer -= dt;
    if (b.mode === 'air') {
      // keep clear of the helicopter on the way
      for (const t of threats) if (t.air && Math.hypot(t.x - b.x, t.z - b.z) < 35 && Math.abs(t.y - b.y) < 20 && b.flight.t > 0.5) { b.flight.avoid = Math.min(b.flight.dur * .87, b.flight.avoid + dt * 3); }
      return;
    }
    // At arm’s length, launch at once.
    const reached = tooClose(b, threats);
    if (reached) { hopUp(b, reached, now); return; }
    const threat = danger(b, threats);
    const t = hit.t;
    if (b.kind === 'goose' && (t?.dog || (!t && (b.state === 'display' || b.state === 'rush')))) {
      faceDog(b, t, dt, now);
      return;
    }
    if (t?.dog && (b.kind === 'mallard'||b.kind === 'woodduck')) { takeOff(b, t, now, 'water'); return; }

    // The livery flock comes back on the wing once the lawn is quiet.
    // Don't respawn birds underfoot or make the visitor reload the park.
    if (b.patch && b.mode === 'water' && !t && !sleeping() && now >= b.returnAt) {
      const { x, z } = b.patch.lawn;
      b.returnAt = now + 5;
      if (!threats.some(a => Math.hypot(a.x-x,a.z-z) < 12+a.r)) {
        takeOff(b, null, now, 'land', [x,z]);
        b.home = b.patch;
        return;
      }
    }

    // Lamp: geese on the grass by the trail, a bike coming: they step off its line, out the side they're on, with a
    // honk now and then (only one right on them goes up)
    if (b.kind === 'goose' && b.mode === 'land' && t?.bike && threat > 0 && b.state !== 'waddle') {
      const l = Math.hypot(t.vx, t.vz) || 1, ux = t.vx / l, uz = t.vz / l;
      const side = Math.sign((b.x - t.x) * uz - (b.z - t.z) * ux) || 1;
      b.state = 'waddle'; b.timer = 2.5 + r() * 2; w.hiss = 0;
      b.heading = l > .18 && t.speed > .18
        ? Math.atan2(uz * side, -ux * side) + (r() - 0.5) * 0.4
        : Math.atan2(b.x - t.x, b.z - t.z);
      if (!sleeping() && r() < 0.35) sound('honk', b, 0.6);
      return;
    }
    // geese on the lawn, walked right up to by someone on foot: neck down, hiss and honk, then waddle off
    if (b.kind === 'goose' && b.mode === 'land' && t?.foot && !t.air && hit.d > 1.6 && b.state !== 'flee' && threat > 0) {
      if (b.state !== 'hiss' && b.state !== 'waddle') {
        b.state = 'hiss'; b.timer = 1.4 + r() * 0.6; b.heading = Math.atan2(t.x - b.x, t.z - b.z);
        if (!sleeping()) { sound('hiss', b, 1); if (r() < 0.7) sound('honk', b, 0.8); }
      }
    } else if (threat > 0 && t && (b.state !== 'waddle' || t.loud)) {
      // ducks a way off from a slow boat swim away; anything else, or anything closer, and they're up and gone
      if (b.mode === 'water' && !t.air && hit.d > K.wary * 0.7 && hit.closing < 2.5 && b.kind !== 'heron') {
        if (b.state !== 'paddleOff') { b.state = 'paddleOff'; b.timer = 3; }
        b.heading = Math.atan2(b.x - t.x, b.z - t.z);
      } else {
        takeOff(b, t, now, b.kind === 'goose' && b.mode === 'land' && t.foot ? 'land' : 'water');
        return;
      }
    }
    // the goose's warning goes on to a waddle away, or flight if they keep coming
    if (b.state === 'hiss') {
      w.hiss = 1; w.alert = 1; w.graze = 0;
      if (t) b.heading += wrap(Math.atan2(t.x - b.x, t.z - b.z) - b.heading) * Math.min(1, dt * 4);
      if (t && hit.d < Math.max(1.8, 1 + .54 * hit.closing)) { takeOff(b, t, now, 'land'); return; }
      if (b.timer <= 0) {
        b.state = 'waddle'; b.timer = 4 + r() * 3; w.hiss = 0;
        if (t) b.heading = Math.atan2(b.x - t.x, b.z - t.z) + (r() - 0.5) * 0.6;
        if (!sleeping() && r() < 0.6) sound('honk', b, 0.7);
      }
    }
    if (b.state === 'waddle') {
      w.alert = 0.7; w.graze = 0; w.hiss = 0;
      b.speed = K.walk * 1.9;
      if (t?.bike && hit.closing > 0) {
        const gap = bikeGap(b, t);
        if (gap < 1.55) b.speed = Math.max(b.speed, 1.62);
        // If a bicycle has already passed to one side, finish the
        // waddle. Only break into flight when directly in its line.
        if (gap < 1.03 && hit.d < .28 + hit.closing * .43) {
          takeOff(b, t, now, 'land');
          return;
        }
      } else if (t?.foot && hit.d < Math.max(1.8, 1 + .54 * hit.closing)) { takeOff(b, t, now, 'land'); return; }
      if (b.timer <= 0) { b.state = 'graze'; b.timer = 3; }
      return;
    }
    if (b.state === 'paddleOff') {
      b.speed = K.swim * 2.2; w.dabble = 0; w.alert = 1;
      if (b.timer <= 0 && threat === 0) { b.state = 'swim'; b.timer = 2; }
      return;
    }

    // at rest: roosting at night, heads tucked, still and silent
    w.tuck = sleeping() ? 1 : 0;
    if (sleeping()) { b.speed = 0; w.graze = 0; w.dabble = 0; w.alert = 0; return; }

    if (b.mode === 'water') {
      if (b.timer <= 0) {
        const c = r();
        if (c < 0.3) { b.state = 'dabble'; b.timer = 1.5 + r() * 2.5; }
        else if (c < 0.45) { b.state = 'look'; b.timer = 1.5 + r() * 2; }
        else {
          b.state = 'swim'; b.timer = 3 + r() * 6;
          const at = waterNear(r, b.home.x, b.home.z, b.home.r);
          if (at) { b.tx = at[0]; b.tz = at[1]; }
        }
        // the flock's chatter
        if (b.kind === 'mallard' && r() < 0.18 && now - b.calledAt > 6) { b.calledAt = now; sound('quack', b, 0.7); }
        if (b.kind === 'woodduck' && r()<.2 && now-b.calledAt>8) { b.calledAt=now; sound('woodduck',b,.73); }
        if (b.kind === 'goose' && r() < 0.08) sound('honk', b, 0.5);
      }
      w.dabble = b.state === 'dabble' ? 1 : 0; w.alert = b.state === 'look' ? 1 : 0; w.graze = 0;
      if (b.state === 'swim') {
        const dx = b.tx - b.x, dz = b.tz - b.z, d = Math.hypot(dx, dz);
        b.heading += wrap(Math.atan2(dx, dz) - b.heading) * Math.min(1, dt * 1.5);
        b.speed = d > 0.6 ? K.swim * (0.7 + 0.3 * Math.min(1, d / 4)) : 0;
      } else b.speed *= Math.max(0, 1 - dt * 1.5);
    } else if (b.mode === 'land') {
      if (b.timer <= 0) {
        const c = r();
        if (c < 0.55) { b.state = 'graze'; b.timer = 3 + r() * 6; }
        else if (c < 0.75) { b.state = 'look'; b.timer = 1.5 + r() * 2.5; }
        else {
          b.state = 'walk'; b.timer = 2 + r() * 3;
          b.heading += (r() - 0.5) * 2;
          // they keep near their lawn
          const l = b.home.lawn || b.home;
          if (b.patch) b.timer *= .5;
          if (Math.hypot(b.x - l.x, b.z - l.z) > (b.patch ? 1 : 14)) b.heading = Math.atan2(l.x - b.x, l.z - b.z);
        }
        if (r() < 0.06) sound('honk', b, 0.45);
      }
      w.graze = b.state === 'graze' ? 1 : 0; w.alert = b.state === 'look' ? 1 : 0; w.dabble = 0;
      b.speed = b.state === 'walk' ? K.walk : b.state === 'graze' ? K.walk * 0.25 * (Math.sin(now * 0.8 + b.seed) > 0.5 ? 1 : 0) : 0;
    } else if (b.mode === 'wade') {
      // the heron: stands, neck in or out, takes a slow step now and then
      if (b.timer <= 0) {
        const c = r();
        if (c < 0.45) { b.state = 'stand'; b.timer = 5 + r() * 9; w.retract = r() < 0.5 ? 0.9 : 0.2; }
        else if (c < 0.75) { b.state = 'stalk'; b.timer = 2 + r() * 2; w.retract = 0; w.graze = 0.3; }
        else {
          b.state = 'step'; b.timer = 1.5 + r() * 2;
          const at = shallowNear(r, b.home.x, b.home.z, b.home.r, 6);
          if (at) b.heading = Math.atan2(at[0] - b.x, at[1] - b.z);
        }
      }
      if (b.state !== 'stalk') w.graze = 0;
      b.speed = b.state === 'step' ? K.walk : 0;
    }
  }

  // the hawk: wide slow circles, a few wingbeats now and then, its cry; drifting off from the helicopter
  function soar(b, dt, now, threats) {
    const K = b.K, h = b.home;
    for (const t of threats) {
      if (!t.air) continue;
      const dx = b.cx - t.x, dz = b.cz - t.z, d = Math.hypot(dx, dz);
      if (d < 160) { b.cx += (dx / (d || 1)) * dt * 6; b.cz += (dz / (d || 1)) * dt * 6; }
    }
    // back over its own ground slowly
    b.cx += (h.x - b.cx) * dt * 0.01; b.cz += (h.z - b.cz) * dt * 0.01;
    const r = h.r * (0.9 + 0.15 * Math.sin(now * 0.05 + b.seed));
    b.theta += b.dir * (K.fly / r) * dt;
    const x = b.cx + Math.cos(b.theta) * r, z = b.cz + Math.sin(b.theta) * r;
    const y = groundHeight(b.cx, b.cz) + h.alt + 6 * Math.sin(now * 0.11 + b.seed);
    b.heading = Math.atan2(x - b.x, z - b.z) || b.heading;
    b.x = x; b.z = z; b.y = y;
    b.roll = -b.dir * 0.32; b.pitch = 0;
    // now and then a few slow beats to hold the height
    const beating = Math.sin(now * 0.21 + b.seed * 3) > 0.86;
    b.want.beat = beating ? 0.55 : 0; b.want.glide = beating ? 0.3 : 1;
    b.flapRate = K.flap;
    b.cryAt -= dt;
    if (b.cryAt <= 0) { b.cryAt = 20 + b.r() * 20; sound('hawk', b, 1); }
  }

  // --- moving -----------------------------------------------------------------------------------------------------
  const _m = new THREE.Matrix4(), _f = new THREE.Vector3(), _u = new THREE.Vector3(), _x = new THREE.Vector3();
  const _tq = new THREE.Quaternion(), _rq = new THREE.Quaternion(), _s = new THREE.Vector3();
  function move(b, dt, now) {
    if (b.mode === 'gone') return;
    const S = b.spec, w = b.want, p = b.p;
    const ease = (v, to, k) => v + (to - v) * Math.min(1, dt * k);
    let vy = 0;
    const onFoot = b.mode === 'land' || b.mode === 'wade';
    let walked = 0;
    if (b.mode === 'air') {
      const f = b.flight;
      const px = b.x, py = b.y, pz = b.z, heading = b.heading;
      const k = flyTo(b, f, dt);
      vy = dt > 0 ? (b.y - py) / dt : 0;
      const hs = dt > 0 ? Math.hypot(b.x - px, b.z - pz) / dt : 0;
      // Lean into the turn with lateral acceleration. Leave the
      // first step out as the bird may still be facing a pursuer.
      const yawRate = dt > 0 && f.t > dt && k < .82 ? wrap(b.heading - heading) / dt : 0;
      b.roll = ease(b.roll, -.51 * Math.atan2(hs * yawRate, 9.81), 6);
      b.pitch = Math.atan2(vy, Math.max(1, hs)) * .6;
      // spread, beating; a glide at the top; legs tucked (the heron's trailing, its neck drawn in); feet down to land
      const landing = k > 0.82;
      w.fold = 0; w.alert = 0; w.graze = 0; w.dabble = 0; w.hiss = 0; w.tuck = 0;
      w.beat = landing ? 0.45 : k < 0.3 ? 1 : 0.8 + 0.2 * Math.sin(now * 0.7);
      w.glide = landing ? 0.8 : 0;
      w.legsUp = b.kind === 'heron' || landing ? 0 : 1;
      w.trail = b.kind === 'heron' && !landing ? 1 : 0;
      w.retract = b.kind === 'heron' ? 1 : 0;
      b.flapRate = b.K.flap * (k < 0.25 ? 1.25 : landing ? 0.8 : 1);
      if (k >= 1) {
        if (f.chased && f.onto === 'water') chorus('splash', b, now, .66);
        b.mode = f.onto; b.flight = null; b.roll = b.pitch = b.speed = 0;
        if (b.patch && b.mode === 'water') b.returnAt = now + 32 + b.r() * 17;
        b.tx = b.x; b.tz = b.z;
        b.state = f.onto === 'wade' ? 'stand' : 'look';
        b.timer = 2 + b.r() * 3;
        w.fold = 1; w.beat = 0; w.glide = 0; w.legsUp = 0; w.trail = 0; w.retract = b.kind === 'heron' ? 0.9 : 0;
      }
    } else if (b.mode === 'soar') {
      // set by soar()
    } else {
      const rushing = b.state === 'rush', showing = b.state === 'display' && w.hiss;
      w.fold = rushing ? .04 : showing ? .18 : 1;
      w.beat = rushing ? .66 : showing ? .44 : 0;
      w.glide = rushing || showing ? 1 : 0;
      w.legsUp = w.trail = 0;
      const travel = onFoot ? stepDistance(b, dt) : b.speed * dt;
      if (travel > 0) {
        const h = onFoot ? b.bearing : b.heading;
        const nx = b.x + Math.sin(h) * travel, nz = b.z + Math.cos(h) * travel;
        // keep to the water, or the lawn, or the shallows: turn back when the next step leaves it
        const ok = b.mode === 'water' ? deep(nx, nz, 0.5) : b.mode === 'land' ? !(riverDepth(nx, nz) > 0.05) : riverDepth(nx, nz) > 0.05 && riverDepth(nx, nz) < 0.55;
        if (ok) { b.x = nx; b.z = nz; walked = travel; }
        else { b.heading = wrap(b.heading + Math.PI * (0.6 + b.r() * 0.6)); b.speed *= 0.3; }
      }
      b.y = support(b.mode,b.x,b.z,S.float*b.scale);
      if (b.mode === 'water') b.y += .004 * Math.sin(now * 2 + b.seed);
      b.pitch = 0;
    }
    // the pose
    for (const k of ['graze', 'dabble', 'alert', 'hiss', 'tuck', 'retract', 'legsUp', 'trail']) p[k] = ease(p[k], w[k], k === 'dabble' ? 4 : 5);
    p.fold = ease(p.fold, w.fold, w.fold < 1 ? 10 : 4);
    p.beat = ease(p.beat, w.beat, 6); p.glide = ease(p.glide, w.glide, 3);
    const phase = p.flap + dt * b.flapRate * (p.beat > 0.02 ? 1 : 0);
    // One feather rush per downstroke, then let the sound recede.
    if ((b.state === 'display' || b.state === 'rush' || (b.kind === 'goose' && b.flight && b.flight.t < 1.7)) &&
        p.fold < .5 && p.flap < .39 && phase >= .39) chorus('flap', b, now, .46 + .54*p.beat);
    p.flap = phase % 1;
    p.afloat = ease(p.afloat, b.mode === 'water' ? 1 : 0, 6);
    p.paddle = ease(p.paddle, b.mode === 'water' ? Math.min(1, b.speed / 0.4) : 0, 4);
    p.time = now;
    p.yaw = ease(p.yaw, b.state === 'look' || b.state === 'stand' ? Math.sin(now * 0.6 + b.seed) * 0.7 : 0, 3);

    // its frame in the world
    if (onFoot) { stepBird(b, dt, walked, b.mode === 'land' ? landY : wadeY); return; }
    stepBird(b, dt, 0, null);
    _f.set(Math.sin(b.heading) * Math.cos(b.pitch), Math.sin(b.pitch), Math.cos(b.heading) * Math.cos(b.pitch));
    _u.set(0, 1, 0);
    _x.crossVectors(_u, _f).normalize();
    _u.crossVectors(_f, _x);
    _m.makeBasis(_x, _u, _f);
    _tq.setFromRotationMatrix(_m);
    if (b.roll) _tq.multiply(_rq.setFromAxisAngle(_s.set(0, 0, 1), b.roll));
    const turn = b.state === 'rush' || b.state === 'display' ? 10 : 4;
    if (b.fresh) { b.q.copy(_tq); b.fresh = false; }
    else if (b.mode === 'air') b.q.slerp(_tq, Math.min(1, dt * 9, dt * 7.5 / (b.q.angleTo(_tq) || 1e-6)));
    else b.q.slerp(_tq, Math.min(1, dt * turn));
  }
  // a heron's height: on the riverbed, its legs in the water
  function wadeY(x, z) {
    const g = riverbedHeight(x, z), wl = waterLevel(x, z);
    return wl == null ? g : Math.max(g, wl - 0.4);
  }

  // --- drawing ----------------------------------------------------------------------------------------------------
  function draw(b, near) {
    const kit = kits[b.kind];
    if (near) {
      takeBody(b);
      kit.pose(b.body, b.p);
      const m = b.body.mesh;
      m.quaternion.copy(b.q);
      m.position.set(b.x, b.y, b.z);
      m.scale.setScalar(b.scale);
      // (the scene doesn't refresh its objects' matrices each frame (main.js): a body placed here would be drawn
      // where it was last refreshed, at the town's origin when new; the squirrels and the deer refresh theirs too)
      m.updateMatrixWorld(true);
    } else {
      dropBody(b);
      const flying = b.plumage === 'B' && kit.far.flightB ? kit.far.flightB : kit.far.flight;
      const landing = b.want.fold === 1 && b.p.fold < .98 && b.p.glide > .01;
      const far = (b.mode === 'air' || landing) && flying ? flying : kit.far[b.plumage];
      drawFarBird(b, far);
    }
  }

  const order = [], given = { ...inUse };
  let lastLog = 0, reported = false, checkedAt = -10, lastLook, lastMonth;
  function update(dt, now, ctx, threats) {
    paved = ctx.paved;
    cue = ctx.cue || null;
    look = ctx.look || 'midday';
    const cp = ctx.camera.position;
    if (now - checkedAt > 1.5 || lastLook !== look || lastMonth !== ctx.month) {
      checkedAt = now;
      lastLook = look; lastMonth = ctx.month;
      if (!sites && nearestWater(1204, -884, 200)) {
        sites = [...SITES, ...trailSites(SITES), ...coves];
        log(`[animals] ducks and geese at ${sites.length} places on the river, ${sites.length - SITES.length} of them along the Border to Border Trail`);
      }
      for (const site of sites || []) {
        const [sx, sz] = site.water || site.at, d = Math.hypot(sx - cp.x, sz - cp.z);
        const present=!site.woodduck || inSeason('woodduck',ctx.month);
        if (!sitesAlive.has(site) && present && d < ALIVE) { const list = populateSite(site,ctx.month); if (list) sitesAlive.set(site, list); }
        else if (sitesAlive.has(site) && (!present || d > LET_GO)) { dropAll(sitesAlive.get(site)); sitesAlive.delete(site); }
      }
      const fd = Math.hypot(CASCADE_FOOT.x - cp.x, CASCADE_FOOT.z - cp.z);
      const wading = !sleeping() && inSeason('heron',ctx.month);
      if (!heronAlive && fd < ALIVE && wading) heronAlive = populateHeron();
      else if (heronAlive && (!wading || fd > LET_GO)) { dropAll(heronAlive); heronAlive = null; }
      // hawks in daylight only, within sight of their ground
      const day = look === 'midday' || look === 'golden';
      const hd = Math.min(...HAWKS.map((h) => Math.hypot(h.at[0] - cp.x, h.at[1] - cp.z)));
      if (!hawksAlive && day && hd < 900) hawksAlive = populateHawks();
      else if (hawksAlive && (!day || hd > 1100)) { dropAll(hawksAlive); hawksAlive = null; }
    }
    order.length = 0;
    for (const b of birds) {
      // A nearby rider can trigger takeoff on the very first frame.
      if (b.fresh && b.mode !== 'soar') b.y = support(b.mode,b.x,b.z,b.spec.float * b.scale);
      think(b, dt, now, threats);
      move(b, dt, now);
      if (b.mode === 'gone') { dropBody(b); continue; }
      // a bird in the air is worth a close body further off
      b.d2 = ((b.x - cp.x) ** 2 + (b.y - cp.y) ** 2 + (b.z - cp.z) ** 2) * (b.mode === 'air' ? 0.35 : 1);
      // A bird defending itself in front of a dog should keep its wings,
      // even when another bird is idling closer, behind the chase camera.
      b.rank = b.d2 * (b.state === 'rush' || b.want.hiss || b.flight?.chased ? .08 : 1);
      order.push(b);
    }
    for (const k of Object.values(kits)) for (const m of Object.values(k.far)) m.count = 0;
    order.sort((a, b) => a.rank - b.rank);
    for (const k in given) given[k] = 0;
    for (const b of order) {
      b.near = b.d2 < NEAR_DIST * NEAR_DIST * (b.kind === 'hawk' || b.kind === 'heron' ? 4 : 1) && given[b.kind] < NEAR[b.kind];
      if (b.near) given[b.kind]++;
      else dropBody(b); // give bodies back before handing them on
    }
    for (const b of order) draw(b, b.near);
    for (const k of Object.values(kits)) for (const m of Object.values(k.far)) finishBirdBatch(m);

    if (!reported) {
      reported = true;
      const t = Object.entries(kits).map(([k, v]) => `${k} ${v.stats.triangles}/${v.stats.farTriangles}`).join(', ');
      const kb = Object.values(kits).reduce((s, v) => s + v.stats.bytes + v.stats.textureBytes, 0) / 1024;
      log(`[animals] birds: ${t} triangles near/far; ${kb.toFixed(0)} KB in all`);
    }
    if (now - lastLog > 30 && birds.length) {
      lastLog = now;
      const n = (m) => birds.filter((b) => b.mode === m).length;
      log(`[animals] ${birds.length} birds about (${n('water')} on the water, ${n('land')} on the grass, ${n('wade')} wading, ${n('air') + n('soar')} flying, ${Object.values(inUse).reduce((a, b) => a + b, 0)} close up)`);
    }
  }

  return {
    update,
    birds,
    nearestWaterfowl(x, z, fx, fz, r = 18, visible = null) {
      let best = null, score = r*r;
      for (let i = 0; i < birds.length; i++) {
        const a = birds[i];
        if ((a.kind !== 'mallard' && a.kind !== 'woodduck' && a.kind !== 'goose') || (a.mode !== 'land' && a.mode !== 'water')) continue;
        const dx = a.x-x, dz = a.z-z, d2 = dx*dx+dz*dz;
        if (d2 < score && dx*fx + dz*fz > .34*Math.sqrt(d2) && (!visible || visible(a))) { score = d2; best = a; }
      }
      return best;
    },
    get count() { return birds.length; },
    dispose() { for (const k of Object.values(kits)) k.dispose(); }
  };
}

export { createRiverBirds };
