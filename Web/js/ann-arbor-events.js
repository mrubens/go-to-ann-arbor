// Calendar dates and times here are local to Ann Arbor. Keep the month
// grid for dated events. Seasonal suggestions appear below the chosen day.
import { dayOfYear } from './seasons.js';
import { marketOpens } from './market-site.js';
import { detroitParts, two } from './game-clock.js';
import { homeGames } from './home-games.js';
import { tailgateGame, invitation } from './tailgate-site.js';

export function onThisDay(date) {
  const list = [];
  const open = marketOpens(...date.split('-').map(Number));
  if (open) list.push({ type: 'market', title: 'Farmers Market', place: `Kerrytown · ${open} AM–3 PM`, time: '10:00' });
  const day = date.slice(5);
  if (day === '11-25') list.push({ type: 'lights', title: 'First night of lights', place: 'Main Street', time: '18:00' });
  if (day === '12-25') list.push({ type: 'lights', title: 'Christmas lights', place: 'Main Street', time: '18:00' });
  const game = tailgateGame(date);
  if (game) list.push(invitation(game));
  list.push(...homeGames(date));
  return list;
}

export function seasonTips(date, sunset) {
  const list = [], day = date.slice(5), doy = dayOfYear(date);
  const afterSunset = minutes => {
    const p = detroitParts(Math.round((sunset + minutes * 60000) / 300000) * 300000);
    return two(p.hour) + ':' + two(p.minute);
  };
  if (day > '11-25' && day < '12-25') {
    list.push({ type: 'lights', title: 'Holiday lights', place: 'Main Street', time: '18:00' });
  }
  if (day < '03-01' || day >= '11-01') {
    list.push({ type: 'birds', title: 'Winter crow roost', place: 'Central Campus', time: afterSunset(-15) });
    if (list.length < 2) list.push({ type: 'ice', title: 'Outdoor ice rink', place: 'Buhr Park', time: '14:00' });
  } else if (doy >= 105 && doy <= 290) {
    // Suggested times to look for birds, not scheduled group walks.
    if (day.startsWith('05-')) list.push({ type:'birds', title:'Oriole walk', place:'Gallup Park · Canoe livery', time:'09:00' });
    if (day.startsWith('09-')) list.push({ type:'birds', title:'Warbler walk', place:'Mary Beth Doyle Park', time:'09:00' });
    list.push({ type: 'river', title: 'Canoe livery', place: 'Gallup Park', time: '13:00' });
    if (doy >= 159 && doy <= 204) list.push({ type: 'lights', title: 'Fireflies on warm nights', place: 'City parks', time: afterSunset(40) });
  } else if (day < '05-01') {
    list.push({ type: 'birds', title: 'Spring robins', place: 'The Diag', time: '09:00' });
  }
  if (day >= '08-15' && day < '11-01') {
    const weekday = new Date(date+'T12:00Z').getUTCDay();
    if (weekday === 5 || weekday === 6) list.unshift({
      type: 'lights', title: 'Backyard fires', place: 'Neighborhoods · Mild, dry evenings', time: afterSunset(45)
    });
  }
  if (day >= '09-25' && day < '11-01') list.push({ type: 'leaves', title: 'Fall color', place: 'The Arb', time: afterSunset(-55) });
  return list;
}
