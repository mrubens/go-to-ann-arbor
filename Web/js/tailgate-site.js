// Saturday lots along Stadium Blvd. Row centres and the campers within
// each are a reconstruction, not a parking-space inventory. x points
// east, z south, and the front of each canopy looks toward local +v.
// https://www.michigangamedayparking.com/rules-regulations
// https://www.aagoc.org/parking
// https://mgoblue.com/sports/2017/6/16/michigan_football_parking_inventory
import { homeGames } from './home-games.js';
import { isoDay, two } from './game-clock.js';

export const lots = [
  { name:'Pioneer', opens:[360,660], aisles:[
    [-200,1835,-200,1763,1],[-240,1836,-240,1799,1],[-256,1762,-304,1762,1]
  ], rows:[
    // Two long aisles parallel to Main. Leave the diagonal paths clear.
    [-187,1769,7,Math.PI/2], [-209,1829,5,-Math.PI/2],
    [-231,1800,4,Math.PI/2], [-252,1832,3,-Math.PI/2],
    [-302,1750,5,0], [-267,1775,4,Math.PI],
    [-349,1762,5,Math.PI/2]
  ] },
  { name:'Ann Arbor Golf & Outing', opens:[450,720], aisles:[
    [-48,1753,-1,1756,1],[26,1756,71,1759,1]
  ], rows:[
    [-46,1744,5,.057], [1,1765,5,Math.PI+.057],
    [27,1747,5,.078], [74,1768,5,Math.PI+.078],
    [-49,1794,6,.33]
  ] },
  { name:'U-M Golf Course', opens:[420,720], aisles:[
    [367,1851,401,1855,1],[534,2030,527,1997,1]
  ], rows:[
    [369,1846,4,.105],
    [515,1997,4,Math.PI/2-.21], [549,2031,4,-Math.PI/2-.21]
  ] }
];

export function tailgateGame(date) {
  return homeGames(date).find(g=>g.sport==='football' && !g.scrimmage);
}

export function invitation(game) {
  const t = game.minute - 90;
  return { type:'game', title:'Football tailgates', to:'tailgate', place:'Pioneer & the golf courses',
    time:two(Math.floor(t/60))+':'+two(t%60) };
}

export function tailgateSession(life) {
  const game = tailgateGame(isoDay(life));
  if (!game) return null;
  const minute = Math.round(life.hour*60), elapsed = minute-game.minute;
  const after = elapsed-game.length;
  if (after >= 110) return null;
  const open = lots.map(lot=>lot.opens[game.minute>=17*60 ? 1 : 0]);
  if (minute < Math.min(...open)) return null;
  const clamp = x=>Math.max(0,Math.min(1,x));
  const levels = open.map(start=>Math.min(clamp((minute-start)/(game.minute-135-start)),clamp((110-after)/87)));
  // Most people head inside as kickoff approaches. A few stay behind.
  const busy = .17+.83*Math.max(clamp((-elapsed-2)/32),.62*clamp(after/25));
  return { levels, busy };
}

export function tailgateLayout() {
  const places = [];
  for (const [lot,area] of lots.entries()) {
    for (const [x,z,n,a] of area.rows) for (let j=0; j<n; j++) {
      const id = places.length, seed = Math.sin(29.89*id+36)*193.37;
      const t = j*10.1, ready = seed-Math.floor(seed);
      places.push({lot,id,ready,angle:a+.105*(ready-.5),
        x:x+t*Math.cos(a)-.26*Math.sin(id*4.14),z:z+t*Math.sin(a)+.25*Math.cos(id*3.14),
        canopy:id%6!==4, boards:id%5===2});
    }
  }
  return places;
}

// Search the lanes themselves while at least part of a lot is open.
// Pick a clear patch and face along each row of tents.
export const PIONEER_TAILGATE = { x:-198, z:1818, heading:2.86 };
export function tailgatePlaces(life) {
  const session = tailgateSession(life);
  if (!session) return [];
  return [
    {names:['Pioneer tailgates','Football tailgates','Tailgate'], ...PIONEER_TAILGATE},
    {names:['Golf and Outing tailgates','Ann Arbor Golf & Outing tailgates'], x:-5,z:1756,heading:-1.54},
    {names:['U-M Golf Course tailgates','Michigan golf course tailgates'], x:383,z:1853,heading:2.89}
  ].filter((_,lot)=>session.levels[lot]>.24);
}

// Use the ordinary parked vehicles, including their wheels, contact
// shadows, collisions and the ability to get in and drive one away.
export function tailgateParking() {
  const spots = [];
  for (const site of tailgateLayout()) {
    const {x,z,angle:a,id} = site, c = Math.cos(a), s = Math.sin(a);
    for (const col of [-1,0,1]) {
      if (col===1 && id%3===2) continue;
      const u = col*3.21+.19*Math.cos(id*241+col), v = -5.42+.23*Math.sin(id+col);
      spots.push({ x:x+c*u-s*v, z:z+s*u+c*v,
        yaw:(col===1 && id%4===0 ? 0 : Math.PI)-a+.09*Math.sin(id+col*7), occasion:site });
    }
  }
  return spots;
}

export function attends(site, session) {
  return !!session && site.ready < session.levels[site.lot];
}
