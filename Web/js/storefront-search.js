// Search the lettering the player can actually see. The survey can have
// duplicate points, moved signs, or several places inside a landmark.
// Only take the signs fitted to a street-facing shop bay.
function words(text) {
  const name = text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/['’]/g, '').replace(/&/g, ' and ');
  return name
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^the /, '')
    .replace(/([a-z])(?=[0-9])|([0-9])(?=[a-z])/g, '$& ');
}

export function storefronts(sites) {
  const entries = [];
  for (const { name, bay, mount } of sites) {
    if (!bay || !name || !mount || mount.home || mount.loose) continue;
    const { x, z, nx, nz } = mount;
    if (!Number.isFinite(x + z) || !(Math.abs(Math.hypot(nx, nz) - 1) < 0.001)) continue;
    // Don't retain the building records, textures or mounts for the map.
    entries.push({ name, x, z, nx, nz, text: words(name) });
  }
  return entries;
}

// Prefer the full name and then whole words ("Joe" before "Joey").
// For two branches of the same business prefer the closer one.
export function findStorefronts(text, entries, position) {
  const query = words(text);
  if (query.length < 2) return [];
  const hits = [];
  const address = /^\d+\s/.test(text.trim());
  for (const front of entries) {
    const name = front.text;
    let rank;
    if (name === query) rank = 0;
    else if (address || query.length < 3) continue;
    else if (name.startsWith(query + ' ')) rank = 1;
    else if (name.startsWith(query)) rank = 2;
    else if (name.includes(' ' + query)) rank = 3;
    else continue;
    const distance = Math.hypot(position.x - front.x, position.z - front.z);
    hits.push({ front, rank, distance });
  }
  return hits.sort((a, b) => a.rank - b.rank || a.front.text.length - b.front.text.length || a.distance - b.distance);
}

// The chase camera looks back down this line towards the sign. Even
// if there is room to stand by the trunk a tree can fill the view.
function clearView(front, p, obstacles) {
  const dx = p.x - front.x,
    dz = p.z - front.z;
  const d = Math.hypot(dx, dz);
  for (const c of obstacles) {
    const x = (c.minX + c.maxX) / 2 - front.x,
      z = (c.minZ + c.maxZ) / 2 - front.z;
    const along = (x * dx + z * dz) / d;
    if (along < 0.15 || along > d + 4.5) continue;
    const across = Math.abs(x * dz - z * dx) / d;
    if (c.parked) {
      if (along < d && across < 1.4) return false;
    } else if (across < (c.fixedTree || c.knock.kind === 'tree' ? 1.8 : 0.95)) return false;
  }
  return true;
}

// Try the sidewalk in front of the sign and either side before heading
// farther out. Tables, railings and trees often fill the centre. Prefer
// a spot on the curb even when the view there is partly blocked.
export function approachShop(front, allowed, nearby = [], lens = null) {
  const { x, z, nx, nz } = front;
  // Copy before calling allowed, which reuses the collision scratch list.
  const obstacles = nearby.filter(
    (c) => !c.knock?.down && (c.parked || c.fixedTree || c.knock?.kind === 'tree' || c.knock?.kind === 'lamp')
  );
  for (const walk of [true, false]) {
    let fallback = null,
      narrow = null;
    for (const [out, sideSteps] of [
      [2.8, 2],
      [2.1, 2],
      [3.85, 3],
      [1.7, 2],
      [2.75, 3],
      [3.95, 4],
      [1.07, 2],
      [5, 4],
      [0.74, 4],
      [0.61, 4]
    ]) {
      for (let k = 0; k <= sideSteps * 2; k++) {
        // Centre first, then alternate to each side.
        const side = 1.1 * (k % 2 ? (k + 1) / 2 : -k / 2);
        const p = allowed(x + out * nx + side * nz, z + out * nz - side * nx, walk);
        if (!p) continue;
        if (lens && !lens(p)) {
          narrow ??= p;
          continue;
        }
        if (clearView(front, p, obstacles)) return p;
        fallback ??= p;
      }
    }
    if (fallback || narrow) return fallback || narrow;
  }
  // The building survey can meet the actual traffic lane, e.g. on
  // La Salle. Look straight across the street for the opposite curb.
  for (let out = 6; out <= 20; out += 1)
    for (const side of [0, 2, -2]) {
      const p = allowed(x + out * nx + side * nz, z + out * nz - side * nx, false);
      if (p) return p;
    }
  return null;
}
