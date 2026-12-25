import { stepSurface } from './audio-surfaces.js';

// Hear the family dog in either control mode, otherwise the nearest
// visible dog out for a walk. Never mix every collar in a dog park.
export function dogSounds(town, dt) {
  const { dog, walkers, cm } = town.city;
  const pet = dog?.active && !dog.riding && !dog.passenger.exiting ? dog.rig : null;
  let rig = pet && town.distance(pet.snap) < 16 ? pet : null;
  if (!rig && walkers) {
    let best = 9;
    for (const d of walkers) {
      if (!d.active || d === dog?.rig || d.play?.ride) continue;
      const dist = town.distance(d.snap);
      if (dist < best) { best = dist; rig = d; }
    }
  }
  if (!rig) { town.pet = null; return; }

  const own = rig === pet, at = rig.snap, size = rig.breed.scale;
  const clipped = own && dog.owner.clip >= .9;
  const dry = !(own && (dog.swim || dog.airborne)) && !(rig.play?.swim > .2 || rig.play?.air);
  const walking = dry && rig.speed > .32;
  const fast = rig.speed > (own ? dog.trot : 4) + .25;
  const level = own ? 1 : .62 * town.outside;
  if (own) town.samples.get('leash');
  // The first jingle is at take-off, so have it ready while standing.
  town.samples.get('collar');
  town.samples.get('paws');
  if (walking && fast) town.samples.get('pant');
  if (town.pet?.rig !== rig) {
    town.pet = { rig, clipped, phase:rig.phase, walking:false, paw:0, collar:0, leash:0, effort:0 };
  }
  const s = town.pet;
  if (clipped && !s.clipped && town.now >= s.leash) {
    town.shot('leash', at, .34, 4, 12);
    s.leash = town.now + 2;
  }
  s.clipped = clipped;

  // One take already contains a pair of nails. Follow the diagonal
  // footfalls (paws 0 and 2 are half a cycle apart, even at a gallop).
  const planted = rig.phase < s.phase ? 0 : s.phase < .5 && rig.phase >= .5 ? 2 : -1;
  if (walking && s.walking && planted >= 0 && town.now >= s.paw) {
    const sole = rig.paws[planted].p;
    const ground = stepSurface(sole, cm, town.audio.parkSurface, town.audio.onPaving);
    const leaves = town.leaves(sole, ground);
    if (leaves) {
      town.shot('crunch', sole, level * .053 * leaves, 3.5, 9);
      s.paw = town.now + .18;
    } else if (ground === 'pavement' || ground === 'boards') {
      town.shot('paws', sole, level * (fast ? .081 : .059), 3.5, 9, 'paws', 1.24 - Math.min(size,1.5) * .2);
      s.paw = town.now + .16;
    }
  }
  const shake = own && dog.shake > .7;
  if (dry && (walking || shake) && town.now >= s.collar) {
    if (shake || !s.walking || (planted >= 0 && Math.random() < .22)) {
      town.shot('collar', at, level * (shake ? .19 : .108), 3.5, 12);
      s.collar = town.now + 1.5 + Math.random() * 3.1;
    }
  }
  s.phase = rig.phase;
  s.walking = walking;

  // Build up over a sustained run and catch breath for a few seconds
  // after stopping. Mute behind a bark and with the muzzle in water.
  s.effort = Math.max(0, Math.min(1, s.effort + dt * (fast && dry ? .38 : -.115)));
  if (dry && s.effort > .18 && !(own && dog.barkTime > 0))
    town.loop('pant', at, .216 * level * (s.effort - .18), 4, 13, 5500, .81 + .26 * s.effort, .17);
}
