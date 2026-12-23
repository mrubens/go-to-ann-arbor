// Michigan Athletics publishes the starts. The arrival, playing and
// dispersal windows below are approximations for foot traffic only.
import { MICHIGAN_HOME } from './michigan-schedule.js';
import { isoDay } from './game-clock.js';

const sports = {
  football: ['Football','Michigan Stadium', 210, 'stadium'],
  hockey: ['Ice hockey','Yost Ice Arena', 145, 'yost'],
  men: ['Men’s basketball','Crisler Center', 120, 'crisler'],
  women: ['Women’s basketball','Crisler Center', 115, 'crisler'],
  baseball: ['Baseball','Ray Fisher Stadium', 165, 'fisher'],
  softball: ['Softball','Hutchins Stadium', 120, 'hutchins']
};
const dates = new Map();
for (const [date,time,sport,opponent] of MICHIGAN_HOME) {
  const [label,place,length,to] = sports[sport], [h,m] = time.split(':').map(Number);
  const scrimmage = opponent.startsWith('Maize vs. Blue');
  const title = scrimmage ? 'Maize vs. Blue' : 'U-M vs. ' + opponent;
  if (!dates.has(date)) dates.set(date,[]);
  dates.get(date).push({ type:'game', time, title, to, place:label+' · '+place, sport, venue:place,
    minute:60*h+m, length, scrimmage });
}
export const homeGames = date => dates.get(date) || [];

export function gameCrowds(life) {
  const active = new Map();
  for (const game of homeGames(isoDay(life))) {
    const elapsed = Math.round(life.hour*60) - game.minute, after = elapsed-game.length;
    const football = game.sport === 'football', early = football ? 105 : 65;
    if (elapsed <= -early || after >= 45) continue;
    const arriving = Math.min(1,(early+elapsed)/(early-24));
    const exiting = Math.min(1,(45-after)/32);
    const inside = Math.max(0,Math.min(1,elapsed/27, -after/18));
    const outside = Math.min(arriving,exiting)*(1-.82*inside);
    const filled = Math.max(0,Math.min(1,(elapsed+66)/69,1-after/30));
    const size = game.scrimmage ? .48 : 1;
    // Doubleheaders and neighbouring tipoffs share the same entrance.
    const match = { game, leaving:after>=-9, outside:outside*size, filled:filled*size };
    if ((active.get(game.venue)?.outside ?? -1) < match.outside) active.set(game.venue,match);
  }
  return [...active.values()];
}
