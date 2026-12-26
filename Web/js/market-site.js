// Ann Arbor Farmers Market, 315 Detroit St. Local wall hours. The city's
// 2026 notice narrows Wednesdays to May 6 through December 23 that year.
// Otherwise use its published recurring schedule, not one-off cancellations.
// https://www.a2gov.org/parks-and-recreation/parks-and-places/ann-arbor-farmers-market/
export function marketOpens(year, month, day) {
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  if (weekday === 6) return month < 5 ? 8 : 7;
  if (weekday !== 3 || month < 5 || (year === 2026 && month === 12 && day > 23)) return 0;
  return 7;
}

export function marketSession({ year, month, day, hour, rain, snow }) {
  const start = marketOpens(year, month, day);
  if (!start || hour < start || hour >= 15) return null;
  const saturday = new Date(Date.UTC(year, month - 1, day)).getUTCDay() === 6;
  const season = month < 4 || month === 12 ? 'winter' : month <= 5 ? 'spring' : month <= 8 ? 'summer' : 'fall';
  const busy = saturday && hour >= 9 && hour < 13 && !rain && !snow;
  return { season, busy, saturday };
}

// The same ridge lines position the buildings, tables, vendors and aisles.
// Trim the side aisles short of their intersections with the long sheds.
export const MARKET_SHEDS = [
  { a: [115.5, -501.25], b: [184.5, -498.5], w: 8.6, trim: 3 },
  { a: [192.1, -501.6], b: [147.1, -442.1], w: 8.4, trim: 1 },
  { a: [144, -476], b: [172.5, -475.8], w: 8.6, trim: 10 },
  { a: [138, -452.25], b: [154.5, -452.1], w: 8.4, trim: 8.5 },
  { a: [191.75, -511.5], b: [191.75, -502.5], w: 8.5, trim: 4 }
];

// Follow the grade from post to post with a straight roof. The
// longest shed climbs more than a metre from Fourth toward Detroit.
export const MARKET_TIE_HEIGHT = 3.36;
export function shedSlope(a,b,ground) {
  return (ground(...b)-ground(...a))/Math.hypot(b[0]-a[0],b[1]-a[1]);
}

// Hardscape for the grass pass and clearance for the overhang of a
// parked car. The surrounding lots stay available for drivers.
export const marketAprons = MARKET_SHEDS.map(({a,b,w}) => {
  const dx = b[0]-a[0], dz = b[1]-a[1], len = Math.hypot(dx,dz);
  const c = dx/len, s = dz/len, r = w/2+.6;
  return {
    apron: [[-.4,-r],[len+.4,-r],[len+.4,r],[-.4,r]],
    world: (u,v) => [a[0]+u*c-v*s,a[1]+u*s+v*c],
    overlaps(x,z) {
      const i = x-a[0], j = z-a[1], u = i*c+j*s;
      return u > -2.5 && u < len+2.5 && Math.abs(j*c-i*s) < r+1.65;
    }
  };
});
export function nearMarketShed(x,z) {
  return x>105 && x<203 && z>-520 && z<-432 && marketAprons.some(p=>p.overlaps(x,z));
}

export function marketLayout() {
  const stalls = [], aisles = [];
  for (const [index, { a, b, trim }] of MARKET_SHEDS.entries()) {
    const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
    const tx = dx / length, tz = dz / length, angle = Math.atan2(tz, tx);
    const at = (u, v) => [a[0] + u * tx - v * tz, a[1] + u * tz + v * tx];
    const step = length / Math.round(length / 6), end = length - trim;
    aisles.push({ index, end, at, angle });
    for (let i = 0; (i + .5) * step < end; i++) {
      const along = (i + .5) * step;
      for (const side of [-1, 1]) {
        // Leave the NW corner of Detroit St clear for people crossing
        // between the two long buildings.
        if ((index === 1 && side > 0 && along < 9) || (index === 0 && side === 1 && along > 61)) continue;
        const [x, z] = at(along, 2.53 * side);
        stalls.push({ id: stalls.length, x, z, angle: angle + (side > 0 ? Math.PI : 0), index, along, side, width: Math.min(4.35, step - 1.45) });
      }
    }
  }
  return { stalls, aisles };
}
