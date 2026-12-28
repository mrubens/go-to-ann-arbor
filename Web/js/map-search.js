// The full map's search (city-map.js): how well a typed text matches a place's or a street's name, and which wins.
// Plain data in, no page: node can run it against the real landmarks and streets.

import { southBandemer } from './bandemer-site.js';

// These pins sit inside solid buildings. Use the same approach as the
// Teleport menu. Keep walk-in doors, courtyards and playing surfaces
// directly selectable, and don't pull nearby street taps off the road.
const exteriorViews = new Set([
  'kerrytown',
  'library', 'towerplaza', 'gandy', 'huron', 'atomic'
]);

// Fishing signs and trees have their own approach on foot. Use a tight
// radius at the Cascades, The Rock and trees to keep the edges free.
export function landingPin(landmarks, point, radius) {
  let best = null;
  for (const l of landmarks) {
    const small = l.id === 'cascades' || l.id === 'rock';
    const exterior = exteriorViews.has(l.id);
    const trip = small || exterior || l.overview || l.art === 'hike' || l.art === 'sled' || l.art === 'dogpark';
    if (!trip && l.art !== 'fish' && l.art !== 'hook' && l.art !== 'tree') continue;
    const d = Math.hypot(l.x - point.x, l.z - point.z);
    if (d >= radius || (exterior && d > 6) || ((small || l.art === 'tree') && d > 2.5)) continue;
    best = { x: l.x, z: l.z, key: trip ? l.id : null };
    radius = d;
  }
  return best;
}

// A label can be beyond the playable edge. Aim for the closest stretch
// of the same street in town and face along it, respecting one-way roads.
// Keep its survey name to distinguish the two levels at an overpass.
export function streetTarget(label, matches, inside) {
  const middle = label.anchors[Math.floor(label.anchors.length / 2)];
  const street = label.road.raw ?? label.road.name;
  let target = { x: middle.x, z: middle.z, street };
  let distance = Infinity;
  for (const { road } of matches) {
    if ((road.raw ?? road.name) !== street) continue;
    for (let i = 1; i < road.pts.length; i++) {
      const a = road.pts[i-1], b = road.pts[i];
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
      if (!len) continue;
      // Stay clear of intersections and prefer the projection of the
      // label. Either end can still be in bounds if that point isn't.
      const inset = Math.min(.5, 8 / len);
      const t = ((middle.x-a.x)*dx + (middle.z-a.z)*dz) / (len*len);
      for (const u of [Math.max(inset, Math.min(1-inset, t)), inset, 1-inset]) {
        const x = a.x + u*dx, z = a.z + u*dz;
        const d = Math.hypot(x-middle.x, z-middle.z);
        if (d >= distance || !inside(x, z)) continue;
        const ahead = 15 / len;
        let dir = road.dir || 1;
        if (!inside(x + dir*dx*ahead, z + dir*dz*ahead)) {
          if (road.dir || !inside(x - dx*ahead, z - dz*ahead)) continue;
          dir = -1;
        }
        target = { x, z, street, heading: Math.atan2(dx*dir, dz*dir) };
        distance = d;
      }
    }
  }
  return target;
}

/** A text's words: lower case, letters and digits ('Michigan Stadium (The Big House)' → michigan stadium the big house) */
const words = (s) => String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/**
 * How well the query's words match a name: 0 named so exactly (a leading 'the' aside), 1 the name starts with them
 * (each word of the query a word of it in turn, the last the start of one: 'west park ba' → West Park Ball Field),
 * 2 every word of the query starts a word of it, anywhere ('park buhr', 'ball west'), 3 the text anywhere in it,
 * else Infinity. A leading word in `lead` may be left out: a place's 'the', a street's N, S, E or W ('main st' is
 * S Main St exactly)
 */
const THE = new Set(['the']), WAY = new Set(['n', 's', 'e', 'w']);
function nameRank(q, name, lead = THE) {
  if (!q.words.length) return Infinity;
  const n = words(name);
  const ranks = [];
  for (const w of lead.has(n[0]) && n.length > 1 ? [n, n.slice(1)] : [n]) {
    if (w.join(' ') === q.text) return 0;
    const last = q.words.length - 1;
    if (w.length > last && q.words.every((qw, i) => (i < last ? w[i] === qw : w[i].startsWith(qw)))) ranks.push(1);
  }
  if (ranks.length) return 1;
  const used = new Set();
  const all = q.words.every((qw) => {
    const i = n.findIndex((w, k) => !used.has(k) && w.startsWith(qw));
    if (i < 0) return false;
    used.add(i);
    return true;
  });
  if (all) return 2;
  return String(name).toLowerCase().includes(q.raw) || n.join(' ').includes(q.text) ? 3 : Infinity;
}

/** The query as nameRank reads it */
function parseQuery(text) {
  const raw = String(text || '').trim().toLowerCase();
  const w = words(raw);
  return { raw, words: w, text: w.join(' ') };
}

/**
 * The best place for the query among `places` ({ names: [..], tree? }): the best rank over its names (a champion tree
 * half a rank behind any other), then the shortest name of that rank (the closest match: 'west park' is West Park,
 * not West Park Ball Field). Returns { place, rank } or null
 */
function bestPlace(q, places) {
  let best = null, bestRank = Infinity, bestLen = Infinity;
  for (const p of places) {
    let rank = Infinity, len = Infinity;
    for (const name of p.names) {
      const r = nameRank(q, name);
      if (r < rank || (r === rank && name.length < len)) { rank = r; len = name.length; }
    }
    if (rank === Infinity) continue;
    rank += p.tree ? 0.5 : 0;
    if (rank < bestRank || (rank === bestRank && len < bestLen)) { best = p; bestRank = rank; bestLen = len; }
  }
  return best ? { place: best, rank: bestRank } : null;
}

/**
 * The streets for the query: every label ({ lower, raw }) with the text in its name or its survey name, highlighted,
 * and the best rank among them (as nameRank)
 */
function matchRoads(q, labels) {
  const roads = [];
  let rank = Infinity;
  if (!q.words.length) return { roads, rank };
  for (const l of labels) {
    const r = Math.min(nameRank(q, l.lower, WAY), nameRank(q, l.raw, WAY));
    if (r === Infinity) continue;
    roads.push(l);
    l.searchRank = r;
    rank = Math.min(rank, r);
  }
  return { roads, rank };
}

/**
 * Where the search goes: a place named exactly always; otherwise the streets when one matches word by word at least
 * as well as the best place ('maple' is Maple Rd, 'huron' Huron St over Huron High, but 'buhr' Buhr Park, 'west park
 * ball' West Park Ball Field); otherwise the best place, else the streets. Returns { place?, roads, roadRank }
 */
function rankSearch(text, places, labels, shop = null) {
  const q = parseQuery(text);
  const hit = bestPlace(q, places);
  const { roads, rank: roadRank } = matchRoads(q, labels);
  let place = hit?.place || null;
  if (hit && hit.rank > 0 && roadRank <= 2 && roadRank <= hit.rank) place = null;
  // Signed shops fill gaps. An exact sign can beat a partial name,
  // but keep exact streets and destinations with their own doors.
  if (shop && ((!place && !roads.length) || (shop.rank === 0 && roadRank > 0 && hit?.rank !== 0))) {
    const { front } = shop;
    place = { x: front.x, z: front.z, names: [front.name], storefront: front };
  }
  return { q, place, roads, roadRank };
}

/**
 * The places to search: the map's landmarks (their names and short names) and the Teleport menu's places (`menu`:
 * { key, name, names?, entrance? } with a building entrance or a trip in locations). A menu place that is a landmark adds its
 * menu name to it; each keeps the menu key it arrives by
 */
function searchPlaces(landmarks, menu = [], locations = {}) {
  // (a sledding hill is shown by its park's name, but found as "… sledding", so a plain park search keeps its entrance)
  const places = landmarks.map((l) => ({ names: l.art === 'sled' ? [l.name + ' sledding'] : [l.name, l.short], x: l.x, z: l.z, tree: l.art === 'tree', art: l.art, key: locations[l.id] ? l.id : null }));
  const byKey = new Map(places.map((p, i) => [landmarks[i].id, p]));
  for (const { key, name, names = [], entrance } of menu) {
    const loc = entrance ? { x: entrance.cx, z: entrance.cz } : locations[key];
    if (!loc || !name) continue;
    const p = byKey.get(key);
    // The sled menu repeats park names. Leave a plain park search at its regular entrance.
    if (p) {
      if (p.art !== 'sled' && !p.names.includes(name)) p.names.push(name);
      if (entrance) p.key = key;
      p.names.push(...names);
      continue;
    }
    const added = { names: [name, ...names], x: loc.x, z: loc.z, key };
    byKey.set(key, added);
    places.push(added);
  }
  for (const p of places) {
    if (p.art === 'fish') p.names.push('Fishing ' + p.names[0], 'Fish ' + p.names[0]);
    if (p.art === 'hook') p.names.push('Blank Slate Creamery', 'Blank Slate Hook Game');
  }
  byKey.get('fisher')?.names.push('Michigan baseball', 'Wilpon baseball');
  byKey.get('hutchins')?.names.push('Alumni Field', 'Michigan softball', 'Wilpon softball');
  byKey.get('cobblestone')?.names.push('Ticknor-Campbell House', 'Cobblestone Farm Museum');
  byKey.get('doyle')?.names.push('Mary Beth Doyle', 'Doyle Park', 'Brown Park', 'Mary Beth Doyle Park Disc Golf',
    'Doyle Disc Golf', 'Brown Park Disc Golf', 'Disc Golf 18 Holes', 'Frisbee Golf 18 Holes');
  if (byKey.has('bandemer')) {
    byKey.get('bandemer').names.push('Bandemer', 'Bandemer Park Disc Golf', 'Disc Golf', 'Frisbee Golf');
    places.push(...southBandemer);
  }
  byKey.get('buhr')?.names.push('Buhr Park Pool', 'Buhr Park Ice Arena', 'Buhr Ice Arena');
  byKey.get('rotary')?.names.push('Rotary Centennial Playground', 'Gallup Playground', 'Gallup Park Playground');
  return places;
}

/**
 * The street to go to among the matches: the best rank, then one with the query's last word whole in it ('maple' is
 * Maple Rd, not Maplewood Ave), then a major street over a minor one ('state' is State St, not State Cir), then the
 * shortest name, its N, S, E or W aside ('huron' is Huron St)
 */
function bestRoad(q, roads) {
  const last = q.words[q.words.length - 1];
  const score = (l) => {
    const w = words(l.lower);
    return l.searchRank * 1000 + (w.includes(last) ? 0 : 500) + (l.major ? 0 : 200) + (WAY.has(w[0]) ? w.slice(1) : w).join(' ').length;
  };
  let best = null;
  for (const l of roads) if (!best || score(l) < score(best)) best = l;
  return best;
}

export { bestRoad, searchPlaces, words, nameRank, parseQuery, bestPlace, matchRoads, rankSearch };
