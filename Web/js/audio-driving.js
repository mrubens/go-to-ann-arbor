import { playEvent } from './audio-events.js';

// Keep short sounds fixed in the moving cabin. A world-space click at
// road speed would disappear out the rear window before the next tick.
function cabin(t, key, kind, volume, rate) {
  const a = t.audio;
  const clip = t.samples.take(key, kind);
  if (!clip) return;
  t.cabin[key]?.dispose();
  t.cabin[key] = playEvent(a.context, a.resources, 'local', a.mix, { clip, rate, intensity:volume });
}

export function leaveCar(t) {
  if (t.cabin) for (const v of Object.values(t.cabin)) v.dispose();
  t.cabin = t.driver = null;
  t.inCabin = t.lit = t.wiping = t.pushing = false;
  t.sweepAt = 0;
}

export function drivingSounds(t) {
  const cm = t.city.cm;
  const nearby = cm?.entities?.car;
  const car = cm?.activeMode === 'car' && nearby;
  // Warm the latch as we approach. A missed opening must never be
  // played late, after the driver is already seated.
  if (nearby && !nearby.train && !nearby.bike && (car || (nearby.position && t.distance(nearby.position) < 9)))
    t.samples.get('carDoor');
  if (!car || car.train || car.bike) {
    if (t.driver) leaveCar(t);
    return;
  }
  if (car !== t.driver) {
    leaveCar(t);
    t.driver = car;
    t.cabin = {};
  }
  t.inCabin = !!cm.viewInside;
  const dash = car.carState?.value;
  if (dash && !car.busState) {
    t.samples.get('relay');
    const lit = !!(dash.y || dash.z);
    if (lit !== t.lit) cabin(t, 'relay', lit ? 'tick' : 'tock', t.inCabin ? .34 : .068, 1);
    t.lit = lit;
  }

  const rain = t.env.rain;
  if (t.inCabin && rain > .035 && !t.audio.acoustics.space) {
    t.samples.get('wipers');
    if (!t.sweepAt) t.sweepAt = t.now + .55;
    if (t.now >= t.sweepAt) {
      const speed = 1 + .24 * rain;
      cabin(t, 'wipers', t.wiping ? 'return' : 'sweep', .115 + .026 * rain, speed);
      // The delay between pairs shortens in a downpour.
      t.sweepAt = t.now + .93 / speed + (t.wiping ? .1 + 3.6 * (1 - rain) ** 2 : 0);
      t.wiping = !t.wiping;
    }
  } else {
    if (t.sweepAt) t.cabin.wipers?.dispose();
    t.sweepAt = 0;
    t.wiping = false;
  }
  const speed = Math.abs(car.speed);
  const ground = !car.tumble && !car.airborne && speed > .7;
  if (ground && car.roadSnow > .06) {
    const pace = Math.min(1, speed / 17);
    const wet = Math.min(1, car.roadSnow * 2.6);
    t.loop('slush', car.position, (.07 + .12 * pace) * wet * Math.min(1, speed / 4) *
      (t.inCabin ? .61 : 1), 7, 32, t.inCabin ? 1600 : 5800, .66 + pace * .69, .12);
  }
  const blade = car.special === 'snowplow' && cm.snowBanks?.blade;
  if (blade) t.samples.get('plowhit');
  if (ground && blade && car.speed > 1) {
    const p = { x:blade.bx, y:car.position.y + .14, z:blade.bz };
    const pace = Math.min(1, speed / 12);
    // The plow's long chase camera sits about 22 m behind the blade.
    t.loop('blade', p, (.134 + .218 * pace) * (t.inCabin ? .56 : 1), 14, 42,
      t.inCabin ? 1800 : 5200, .69 + .59 * pace, .096);
    if (!t.pushing && t.now >= t.nextScrape) {
      t.shot('plowhit', p, t.inCabin ? .19 : .29, 13, 42);
      t.nextScrape = t.now + 2.2;
    }
    t.pushing = true;
  } else t.pushing = false;
}
