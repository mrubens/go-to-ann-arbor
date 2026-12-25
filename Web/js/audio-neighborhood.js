import { cityUniforms } from './tsl-materials.js';

// Same tree coverage map and threshold as leaves kicked up by the dog's
// paws. Keep the underlying footstep and layer in just the dry leaves.
function dry(t) {
  return !t.city.life.rain && !t.city.life.snow && !(t.env.rain > 0 || t.env.snow >= .06);
}

export function leafCover(t, {x, y, z}, surface) {
  const share = cityUniforms.uLitter.value;
  if (share <= .055 || !dry(t) || surface === 'snow' || surface === 'boards') return 0;
  const depth = share * t.city.litterAt(x, z);
  if (depth < .055 || Math.abs(y - t.city.groundHeight(x,z)) > .37 ||
      t.city.cm.walkIns?.roomAt(x, y + .5, z)) return 0;
  return Math.min(1, .32 + depth * 1.7);
}

function allowed(t, name) {
  const { weekday, hour, month } = t.city.life;
  if (hour < 7 || hour >= 21) return false;
  if (name === 'pickup') return weekday >= 1 && weekday <= 5 && hour < 16;
  if (name === 'garage') return true;
  if (hour >= 17 || t.city.life.rain) return false;
  if (name === 'snowblower') return hour >= 8 && t.env.snow >= .14;
  if (!dry(t)) return false;
  if (name === 'leafblower') return hour >= 9 && month >= 9 && month <= 12 && cityUniforms.uLitter.value > .08;
  return weekday === 6 && hour >= 10 && hour < 16;
}

// Draw one task for the block, not one for each house. Use the surveyed
// garage openings and the same street and zone as the bins at the curb.
function visit(t) {
  const { life, doorsNear, pickupBeside } = t.city;
  const doors = doorsNear(t.p.x, t.p.z);
  const start = Math.floor(doors.length * Math.random());
  for (let i = 0; i < doors.length; i++) {
    const [a,b,c,d] = doors[(start + i) % doors.length];
    const at = t.at({ x:(a+c)/2, z:(b+d)/2 });
    if (t.distance(at) < 17) continue;
    const road = allowed(t, 'pickup') && pickupBeside(life.weekday, at.x, at.z);
    const curb = road && t.at(road);
    const choices = ['garage'];
    if (curb && t.distance(curb) > 18 && t.distance(curb) < 56) choices.push('pickup');
    if (!(t.env.mower && t.env.mowing)) {
      for (const tool of ['leafblower','snowblower','saw']) if (allowed(t, tool)) choices.push(tool);
    }
    const name = choices[Math.floor(Math.random() * choices.length)];
    return { name, at:name === 'pickup' ? curb : at, year:life.year, day:life.dayOfYear };
  }
  return null;
}

export function neighborhood(t) {
  const { life, doorsNear } = t.city;
  if (!doorsNear) return;
  if (cityUniforms.uLitter.value > .055 && dry(t) && t.env.altitude < 12 && !t.env.inCar)
    t.samples.get('crunch');

  const nearby = !(t.env.altitude > 18 || t.env.indoors) && allowed(t, 'garage');
  if (nearby && t.time('yard', 56, 108, 8, 23)) t.yard = visit(t);
  const task = t.yard;
  if (!task) return;
  const { name, at, day, year } = task;
  if (!nearby || day !== life.dayOfYear || year !== life.year || !allowed(t, name) ||
      t.distance(at) >= 78 || t.now >= task.end) {
    for (const e of t.audio.events) if (e.kind === 'local' && e.id === name) e.voice.dispose();
    t.yard = null;
    return;
  }
  if (name.endsWith('blower')) {
    task.end ??= t.now + 10 + Math.random() * 12;
    const fade = Math.min(1, (task.end - t.now) / 2);
    t.loop(name, at, .101 * fade * t.outside, 12, 78, 2100, 1, .67);
  } else if (!task.end) {
    // A background task can wait to start until it has decoded.
    const sample = t.samples.get(name);
    if (sample === undefined) return;
    if (sample) t.shot(name, at, (name === 'pickup' ? .22 : name === 'garage' ? .14 : .08) * t.outside, 13, 78);
    task.end = t.now + 10;
  }
}
