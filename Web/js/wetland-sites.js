// Rough reaches, not a point survey. The city's walks describe swamp
// milkweed and fragrant white water lilies on Argo Pond at Bandemer,
// sedges and Joe Pye weed in the wet meadow at Barton, and restored
// banks at Island and Gallup. The positions here come from the game's
// water polygons, bank elevations and the existing trails and launches.
// https://www.a2gov.org/media/pyunb4oz/argo_bandemer.pdf
// https://www.a2gov.org/media/tt3iz335/fieldoperations_nap_newsletter_1996_winter.pdf
// https://www.a2gov.org/parks-and-recreation/administrative/park-sustainability-initiatives/
import { WATER_POLYGONS } from './city-config.js';
import { waterLevel, riverDepth, riverbedHeight, groundHeight, footbridgeTop } from './terrain.js';
import { nearLiveryDeck } from './gallup-docks.js';
import { onB2B } from './b2b-route.js';
import { trailGrid } from './trail-grid.js';
import { TRAILS } from './hiking-trails.js';

function reach(x, z) {
  if (x > 118 && x < 619 && z < -1283 && z > -2350) return 'Argo';
  if (x > -947 && x < -208 && z < -2600 && z > -3145) return 'Barton';
  if (x > 1310 && x < 1760 && z > -1310 && z < -981) return 'Island';
  if (x > 3600 && x < 4820 && z > 174 && z < 795) return 'Gallup';
  // The lower reach below the Cascades, from Broadway past Riverside
  // and the Arb. Grow only low sedge and stones here and at Barton Pond.
  if (x > 644 && x < 3600 && z > -1320 && z < 751) return 'Huron';
  if (x > -1040 && x < -227 && z > -3960 && z < -3145) return 'Huron';
  return null;
}

function openBank(data) {
  const docks = data?.docks || [],
    slips = data?.slips || [];
  const clearances = [];
  const paths = trailGrid(TRAILS);
  for (let i = 0; i < docks.length; i += 5) {
    const x = docks[i],
      z = docks[i + 1];
    const dx = docks[i + 2] - x,
      dz = docks[i + 3] - z;
    const r = docks[i + 4] * 0.5 + 3;
    clearances.push({ x, z, dx, dz, reach: Math.hypot(dx, dz) + r, lengthSq: dx * dx + dz * dz || 1, radiusSq: r * r });
  }
  return (x, z) => {
    if (onB2B(x, z, 0.85) || Number.isFinite(footbridgeTop(x, z)) || paths.clearance(x, z) < 0.52) return false;
    if (x > 3930 && x < 4010 && z > 278 && z < 349 && nearLiveryDeck(x, z, 3)) return false;
    // The boardwalk on the islands, and both landings of the two
    // fishing piers that aren't in the livery's mooring list.
    if ((x - 3901) ** 2 + (z - 508) ** 2 < 8 ** 2 || (x - 4544) ** 2 + (z - 680) ** 2 < 9 ** 2) return false;
    for (let i = 0; i < slips.length; i += 2) if ((x - slips[i]) ** 2 + (z - slips[i + 1]) ** 2 < 10 ** 2) return false;
    for (const dock of clearances) {
      const u = x - dock.x,
        v = z - dock.z;
      if (Math.abs(u) > dock.reach || Math.abs(v) > dock.reach) continue;
      const { dx, dz, lengthSq, radiusSq } = dock;
      const t = Math.min(1, Math.max(0, (u * dx + v * dz) / lengthSq));
      if ((u - dx * t) ** 2 + (v - dz * t) ** 2 < radiusSq) return false;
    }
    return true;
  };
}

// A short cross-section at intervals around each bank. Sample along
// the segments in metres so a highly detailed outline doesn't receive
// more plants than a long smooth curve. Empty stretches are intentional.
function banks(visit) {
  for (const rings of WATER_POLYGONS)
    for (const ring of rings) {
      let next = 4.71;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[j],
          b = ring[i],
          dx = b.x - a.x,
          dz = b.z - a.z,
          len = Math.hypot(dx, dz);
        for (; next < len; next += 9.73) {
          const x = a.x + (dx * next) / len,
            z = a.z + (dz * next) / len;
          const name = reach(x, z);
          if (!name) continue;
          const nx = -dz / len,
            nz = dx / len;
          const left = riverDepth(x + 3 * nx, z + 3 * nz),
            right = riverDepth(x - 3 * nx, z - 3 * nz);
          if (Math.abs(left - right) < 0.04) continue;
          const sign = left > right ? 1 : -1;
          visit(name, x, z, sign * nx, sign * nz);
        }
        next -= len;
      }
    }
}

// On gently sloping islands the actual waterline can be several
// metres either side of a surveyed ring. Run a short transect from
// land to open water to find the first exposed handspan of gravel.
function strand(x, z, nx, nz) {
  const level = waterLevel(x, z);
  if (level == null) return null;
  let lo = -3.6,
    hi = 3.6;
  const target = level + 0.075;
  if (riverbedHeight(x + lo * nx, z + lo * nz) < target || riverbedHeight(x + hi * nx, z + hi * nz) > target)
    return null;
  for (let i = 0; i < 5; i++) {
    const t = (lo + hi) * 0.5;
    if (riverbedHeight(x + t * nx, z + t * nz) > target) lo = t;
    else hi = t;
  }
  return (lo + hi) * 0.5;
}

export function wetlandSites(data, sparse = false) {
  const spots = { sedge: [], stone: [], milkweed: [], joePye: [], lily: [] };
  const open = openBank(data);
  banks((name, cx, cz, nx, nz) => {
    let seed = (Math.imul(Math.round(cx * 16), 48611) ^ Math.imul(Math.round(cz * 16), 1723)) >>> 0;
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const rich = 0.5 + 0.26 * Math.cos(cx * 0.059 + cz * 0.031) + 0.24 * Math.cos(cz * 0.086 - cx * 0.013);
    const meadow = rand() <= 0.25 + rich * 0.53;
    const low = name === 'Huron';
    const stone = rand() < 0.32;
    const flowers = !low && !stone && rand() < 0.48;
    const pads = name === 'Argo' && rand() < 0.58;
    const along = 1.8 + rand() * 4.5;
    // Retain the same sites when the handheld draws fewer plants.
    const clump = (kind, x, y, z, r, i) => {
      const yaw = rand() * Math.PI * 2,
        phase = rand();
      if (sparse && (i % 3 === 2 || (kind === 'stone' && i % 2) || (low && i % 3))) return;
      spots[kind].push({ x, y, z, r, yaw, phase });
    };
    const count = meadow ? (low ? 12 : 24) : 0;
    for (let i = 0; i < count; i++) {
      const d = (rand() + rand() - 1) * along,
        t = (stone ? 0.84 : 0.32) - rand() * 2.9;
      const x = cx + nx * t + nz * d,
        z = cz + nz * t - nx * d;
      const level = waterLevel(x, z);
      if (level == null) continue;
      const y = riverbedHeight(x, z),
        rise = y - level;
      if (rise < -0.25 || rise > 1.02 || groundHeight(x, z) > y + 0.22 || !open(x, z)) continue;
      const scale = (0.59 + rand() * 0.77) * (1 - (0.28 * Math.abs(d)) / along);
      if (stone && rand() > 0.24) clump('stone', x, y + 0.04, z, scale, i);
      else if (flowers && i % 3 === 0 && rise > 0.08 && rise < 0.79) {
        clump(name === 'Barton' ? 'joePye' : 'milkweed', x, y - 0.04, z, scale, i);
      } else {
        clump('sedge', x, y - 0.047, z, scale * (rise < 0.6 ? 1 : 0.58), i);
      }
    }
    // Smaller patches right on the water. Follow bends independently
    // of the tall plants upslope, leaving gaps along the fishing banks.
    const saved = seed;
    if (meadow || rand() < 0.42 + rich * 0.25) {
      const pockets = 1 + Math.floor(rand() * 2.2);
      for (let k = 0; k < pockets; k++) {
        const shift = (rand() - 0.5) * 9.73;
        const px = cx + nz * shift,
          pz = cz - nx * shift;
        const centre = strand(px, pz, nx, nz);
        if (centre == null) continue;
        const span = 1.25 + rand() * 2.2,
          pebbles = stone || rand() < 0.27;
        for (let i = 0; i < 7; i++) {
          const d = (rand() - 0.5) * span,
            t = centre + (rand() - 0.58) * 1.27;
          const x = px + nx * t + nz * d,
            z = pz + nz * t - nx * d;
          const y = riverbedHeight(x, z),
            rise = y - waterLevel(x, z);
          if (rise < -0.17 || rise > 0.4 || groundHeight(x, z) > y + 0.19 || !open(x, z)) continue;
          if (pebbles || i % 4 === 1) clump('stone', x, y + 0.05, z, 0.62 + rand() * 1.05, i);
          else clump('sedge', x, y - 0.037, z, 0.73 + rand() * 0.78, i);
        }
      }
    }
    seed = saved;
    // Pads in quiet, shallow water only. Leave a gap between rosettes.
    if (!meadow || !pads) return;
    const near = [];
    for (let i = 0; i < 46; i++) {
      const d = (rand() + rand() - 1) * along * 0.95,
        t = 1.08 + rand() * 3.88;
      const x = cx + nx * t + nz * d,
        z = cz + nz * t - nx * d;
      const level = waterLevel(x, z),
        depth = level - riverbedHeight(x, z);
      if (
        level == null ||
        depth < 0.34 ||
        depth > 1.83 ||
        riverDepth(x, z) < 0.12 ||
        groundHeight(x, z) > level ||
        !open(x, z)
      )
        continue;
      const scale = 0.64 + rand() * 0.62;
      if (near.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < (0.28 * (scale + p.scale)) ** 2)) continue;
      near.push({ x, z, scale });
      clump('lily', x, level + 0.016, z, scale, i);
    }
  });
  return spots;
}
