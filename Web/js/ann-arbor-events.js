// Calendar dates and times here are local to Ann Arbor. Keep the month
// grid for dated events. Seasonal suggestions appear below the chosen day.
// `to` is where choosing one takes you: a Teleport destination's key, or
// 'tailgate' and 'fire', whose spots main.js looks up.
import { dayOfYear } from './seasons.js';
import { angellEvent } from './angell-site.js';
import { marketOpens } from './market-site.js';
import { santaConDay } from './santacon-site.js';
import { detroitParts, two } from './game-clock.js';
import { homeGames } from './home-games.js';
import { tailgateGame, invitation } from './tailgate-site.js';

export function onThisDay(date) {
  const list = [];
  const parts = date.split('-').map(Number);
  const open = marketOpens(...parts);
  if (open) list.push({ type: 'market', title: 'Farmers Market', to: 'market', place: `Kerrytown · ${open} AM–3 PM`, time: '10:00' });
  if (santaConDay(...parts)) list.push({
    type: 'santacon', title: 'SantaCon', to: 'santacon', place: 'The Circ Bar · S First St', time: '17:30', when: '4–10 PM'
  });
  const day = date.slice(5);
  if (day === '11-25') list.push({ type: 'lights', title: 'First night of lights', to: 'mainst', place: 'Main Street', time: '18:00' });
  if (day === '12-25') list.push({ type: 'lights', title: 'Christmas lights', to: 'mainst', place: 'Main Street', time: '18:00' });
  const observatory = angellEvent(date);
  if (observatory) list.push(observatory);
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
    list.push({ type: 'lights', title: 'Holiday lights', to: 'mainst', place: 'Main Street', time: '18:00' });
  }
  if (day < '03-01' || day >= '11-01') {
    list.push({ type: 'birds', title: 'Winter crow roost', to: 'diag', place: 'Central Campus', time: afterSunset(-15) });
    if (list.length < 2) list.push({ type: 'ice', title: 'Outdoor ice rink', to: 'buhr', place: 'Buhr Park', time: '14:00' });
  } else if (doy >= 105 && doy <= 290) {
    // Suggested times to look for birds, not scheduled group walks.
    if (day.startsWith('05-')) list.push({ type:'birds', title:'Oriole walk', to:'gallup', place:'Gallup Park · Canoe livery', time:'09:00' });
    if (day.startsWith('09-')) list.push({ type:'birds', title:'Warbler walk', to:'doyle', place:'Mary Beth Doyle Park', time:'09:00' });
    list.push({ type: 'river', title: 'Canoe livery', to: 'gallup', place: 'Gallup Park', time: '13:00' });
    if (doy >= 159 && doy <= 204) list.push({ type: 'lights', title: 'Fireflies on warm nights', to: 'countyfarm', place: 'County Farm Park', time: afterSunset(40) });
  } else if (day < '05-01') {
    list.push({ type: 'birds', title: 'Spring robins', to: 'diag', place: 'The Diag', time: '09:00' });
  }
  if (day >= '08-15' && day < '11-01') {
    const weekday = new Date(date+'T12:00Z').getUTCDay();
    if (weekday === 5 || weekday === 6) list.unshift({
      type: 'lights', title: 'Backyard fires', to: 'fire', place: 'Neighborhoods · Mild, dry evenings', time: afterSunset(45)
    });
  }
  if (day >= '09-25' && day < '11-01') list.push({ type: 'leaves', title: 'Fall color', to: 'arb', place: 'The Arb', time: afterSunset(-55) });
  return list;
}
