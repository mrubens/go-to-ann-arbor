// At the doorstep the shop and the walking network exchange *rigs*.
// A guest keeps their coat, face and planted feet. The two crowds never
// draw the same person in a frame. The pavement, including the apron
// outside Argus, still belongs to the ordinary pedestrian simulation.
import { PEDESTRIAN_DIVE_DURATION } from './pedestrians.js';

export function releasePurchase(p) {
  if (!p.purchase) return;
  p.purchase.end();
  p.purchase = null;
  p.rig.tasting = 0;
}

export function createShopWalks({ peds, floorAt, dogs, homeFor, hasRoom, resumeRoute,
  segmentOf, unavailable, offscreen, now }) {
  let cursor = 0;
  const eligible = p => !p.onBoard && !p.toBus && !p.seat && !p.conversation && !p.ragdoll &&
    !p.dog && !p.rig.pet?.target && !p.intoShop && !p.purchase && !unavailable(p) &&
    now() - p.diveStart > PEDESTRIAN_DIVE_DURATION;

  // Use a spare walker or one the regular replenishment could recycle.
  // A full block can make a customer wait. Never pop a bystander away.
  function spare() {
    let far;
    for (let k = 0; k < peds.length; k++) {
      const p = peds[cursor];
      cursor = (cursor + 1) % peds.length;
      if (!eligible(p)) continue;
      if (!p.placed) return p;
      if (!far && !p.node && offscreen(p.x, p.z, 58)) far = p;
    }
    return far;
  }

  function rejoin(p, route, x, z, t, dir, v) {
    resumeRoute(p, route, x, z, t, dir);
    p.placed = true;
    p.v = v;
    p.speed = Math.min(1.52, p.baseSpeed);
    p.diveStart = p.hitAt = -Infinity;
    p.walkAt = -1;
    p.phone = p.cup = p.browse = p.heard = p.passer = null;
    p.rig.speech = p.rig.gaze = null;
    p.rig.leash = p.rig.hold = p.hold = p.rig.tasting = p.rig.counterLean = 0;
    p.nextLook = p.lookUntil = p.passLookEnd = p.avoidCheck = 0;
    p.lamp = p.rig.ragdolling = false;
    p.restTime = p.socialTime = now() + 34;
    p.homeward = null;
  }

  function sidewalk(at) {
    const home = homeFor({ ...at });
    if (!home || Math.abs(home.off) > 2.5) return;
    const { track, t } = home;
    return { track, t, x: track.ax + track.ux * t, z: track.az + track.uz * t };
  }

  function follow(p, path, end) {
    const start = { x:p.x, z:p.z };
    const legs = [];
    let a = start;
    for (const b of path) {
      if (Math.hypot(a.x - b.x, a.z - b.z) < .05) continue;
      legs.push({ track:segmentOf(a, b, { storefront:true }), dir:1 });
      a = b;
    }
    if (end) legs.push(end);
    const first = legs.shift();
    rejoin(p, first.track, start.x, start.z, first.at ?? 0, first.dir, p.v);
    p.nextRoute = legs.length ? legs : null;
  }

  // Prefer somebody already walking past. On a quiet block, someone
  // setting out specifically for the shop can join from farther along
  // this same sidewalk, out of sight. No spawning at the door.
  function invite(entry) {
    const { home } = entry;
    const { track, t } = home;
    let p, best = 32;
    for (const q of peds) {
      if (!q.placed || q.route !== track || q.cup || q.hold || q.phone || q.speed >= 2 ||
          q.avoidUntil > now() || !eligible(q)) continue;
      const gap = (t - q.t) * q.dir;
      if (gap < 1 || gap > best) continue;
      best = gap;
      p = q;
    }
    if (!p) {
      const dir = t > track.len - t ? 1 : -1;
      const length = dir > 0 ? t : track.len - t;
      for (let d = Math.min(length - .8, 17 + 6 * Math.random()); d < length - .25 && d < 52; d += 6) {
        const s = t - d * dir;
        const x = track.ax + track.ux * s, z = track.az + track.uz * s;
        if (d < 10 || !offscreen(x,z,12) || !hasRoom(x,z,1.2,false)) continue;
        p = spare();
        if (!p) return;
        p.rig.placed = false;
        p.rig.setStyle(0);
        rejoin(p,track,x,z,s,dir,1.15);
        break;
      }
    }
    if (!p) return;
    p.intoShop = entry;
    p.restTime = p.socialTime = now() + 52;
    return p;
  }

  function cancel(p, entry) {
    if (!p || p.intoShop !== entry) return;
    p.intoShop = null;
    if (!p.placed || !p.route?.storefront) return;
    const { track, t } = entry.home;
    const remaining = p.nextRoute ? p.nextRoute.length-p.nextLeg : 0;
    const back = entry.path.slice(0, entry.path.length-1-remaining);
    // Reverse the remaining walk, preserving an avoidance or get-up
    // already in progress. A fresh placement would interrupt it.
    let from = { x:p.ax, z:p.az };
    p.dir = -1;
    if (p.resumeDir) p.resumeDir = -1;
    p.nextLeg = 0;
    p.nextRoute = [];
    for (const to of [...back.reverse(),entry.home]) {
      if (Math.hypot(from.x-to.x,from.z-to.z) < .14) continue;
      p.nextRoute.push({ track:segmentOf(from,to,{storefront:true}),dir:1 });
      from = to;
    }
    p.nextRoute.push({ track, at:t, dir:t > track.len/2 ? -1 : 1 });
  }

  // Called after the street draw. Do not animate or draw the incoming
  // walker indoors until the next frame.
  function approach(p, entry, guest, busy) {
    if (!p.placed || p.intoShop !== entry || p.ragdoll || p.avoidUntil > now() ||
        p.onBoard || p.toBus || p.seat || p.conversation || p.dog || !eligibleAtDoor(p)) {
      cancel(p, entry);
      return false;
    }
    if (p.route?.storefront) {
      if (p.nextRoute || p.len - p.t > .08) return;
      p.placed = false;
      p.intoShop = null;
      guest.position.set(p.x, floorAt(p.x,p.z), p.z);
      guest.heading = p.rig.yaw;
      guest.speed = p.v;
      [guest.rig,p.rig] = [p.rig,guest.rig];
      return true;
    }
    const { track,t } = entry.home;
    if (p.route !== track || (t-p.t)*p.dir < -1.5) {
      cancel(p,entry);
      return false;
    }
    const distance = (t-p.t)*p.dir;
    if (distance < 1.44) {
      // The shop no longer owns a departing customer as soon as they
      // step off its landing. Check the walk back to this sidewalk too.
      if (busy || peds.some(q => q.placed && q.route?.storefront && Math.hypot(p.x-q.x,p.z-q.z) < 12)) {
        // Brake before the turn and let the other person out. Give up
        // and keep walking if the doorway stays blocked.
        guest.waitUntil ??= now()+8;
        if (now() < guest.waitUntil) {
          p.pause = Math.max(p.pause,.18);
          return;
        }
        cancel(p,entry);
        return false;
      }
      if (distance >= .12) return;
      follow(p,entry.path);
      p.speed = 1.22;
    }
  }
  function eligibleAtDoor(p) {
    return now()-p.diveStart > PEDESTRIAN_DIVE_DURATION && !unavailable(p);
  }

  function depart(guest, entry, dir, dog, purchase, cup) {
    const p = spare();
    if (!p) return false;
    const { track,t } = entry.home;
    [guest.rig,p.rig] = [p.rig,guest.rig];
    p.x = guest.position.x;
    p.z = guest.position.z;
    p.v = guest.speed;
    follow(p, [...entry.path.slice(0,-1).reverse(), entry.home], { track, at:t, dir });
    p.goalX = entry.home.x + track.ux * dir * 140;
    p.goalZ = entry.home.z + track.uz * dir * 140;
    p.goalTime = now() + 104;
    p.cup = cup;
    p.purchase = purchase;
    p.dog = dog;
    if (dog) {
      p.speed = 1.21;
      p.homeward = entry.homeward;
      p.goalX = p.homeward.x;
      p.goalZ = p.homeward.z;
    }
    return true;
  }
  return { sidewalk, invite, approach, cancel, depart, floorAt, dogs };
}
