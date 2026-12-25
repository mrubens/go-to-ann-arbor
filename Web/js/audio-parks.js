import { GEO } from './city-geodata.js';

const playgrounds = GEO.playgrounds.map(([,x,z]) => ({x,z}));

// street-furniture stores the court's centre, angle and dimensions, six
// numbers per row. Put the bounce near a free throw line, not at the rim.
export function basketballSites(courts = []) {
  const sites = [];
  for (let i = 0; i < courts.length; i += 6) {
    if (courts[i] !== 1) continue;
    const h = courts[i+3], length = courts[i+4];
    const end = Math.max(0, length / 2 - 6);
    sites.push({ x:courts[i+1] + Math.cos(h)*end, z:courts[i+2] + Math.sin(h)*end });
  }
  return sites;
}

export function parkSounds(t) {
  const games = t.city.dog?.games;
  // Preload on selection. The actual hit is driven by Game.release in
  // park-games, so the sound follows the stroke even at low frame rates.
  if (games?.summer) {
    for (const m of games.matches) {
      if (!m.field) continue;
      if (m.sport === 'tennis') t.samples.get('tennis');
      if (m.sport === 'baseball') t.samples.get('bat');
    }
  }

  // The playground and basketball are heard in passing, from a little
  // way off. No phantom ball at your feet on an empty court.
  const day = games?.day && !games.snow && !t.env.indoors && t.env.altitude < 24;
  const play = day && t.nearest(playgrounds, 85);
  if (play) {
    if (t.time('playground', 26, 54, 1, 5)) t.playUntil = t.now + 6 + Math.random()*3;
    if (t.playUntil > t.now) {
      const at = t.at(play, 1.3);
      const near = Math.min(1, t.distance(at) / 19);
      const fade = Math.min(1, (t.playUntil-t.now)/1.6);
      t.loop('playground', at, .116 * near * fade * t.outside, 18, 85, 2200, 1, .54);
    }
  } else t.playUntil = 0;

  const court = day && games.summer && t.nearest(t.hoops, 56);
  if (!court || Math.hypot(court.x-t.p.x, court.z-t.p.z) < 14) {
    t.dribble = null;
    return;
  }
  t.samples.get('hoops');
  if (t.time('hoops', 10, 23, 2, 6))
    t.dribble = { court, at:t.at(court, .13), next:t.now, left:3 + Math.floor(Math.random()*4) };
  const run = t.dribble;
  if (!run || run.court !== court || t.now < run.next) return;
  t.shot('hoops', run.at, (.12 + .05*Math.random()) * t.outside, 13, 56);
  run.next = t.now + .36 + Math.random() * .16;
  if (!--run.left) t.dribble = null;
}
