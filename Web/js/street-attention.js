// Small reactions use the existing walking and seated rigs. Nothing here
// drives the feet, chooses a route or changes a crossing decision.
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const fraction = n => n - Math.floor(n);
const interest = p => fraction(p.rig.seed * 7.791);

// Keep the position of the sound. A driver might have passed by the
// time the person looks up, or have switched out of the car entirely.
export function noticeHorn(people, car, clock) {
  const { x, y, z } = car.position;
  for (const p of people) {
    if (!p.placed || p.ragdoll || p.heard?.end > clock) continue;
    const d2 = (x-p.x)**2 + (z-p.z)**2;
    const r = interest(p);
    const base = p.sitBase ?? p.rig.feet[0].py;
    if (d2 > (8 + r * 12)**2 || Math.abs(y-base) > 2.6) continue;
    const start = clock + .12 + .31 * fraction(p.rig.seed * 2.76);
    p.heard = { x, y, z, start, end:start + .64 + r * .73 };
  }
}

export function glanceAtStreet(p, player, clock, dt) {
  const rig = p.rig;
  if (p.heard && p.heard.end <= clock) p.heard = null;
  const horn = p.heard?.start <= clock ? p.heard : null;
  if ((!horn && !player.active) || rig.dogChat || rig.pet || rig.glanceTime > 0 ||
      (!horn && (p.conversation || p.node || p.waiting || p.v > 2.4))) {
    rig.lookAround(dt);
    return;
  }
  const dx = (horn || player).x - p.x, dz = (horn || player).z - p.z;
  const d2 = dx*dx + dz*dz;
  const dog = player.mode === 'dog';
  const focus = dog || player.mode === 'person' || player.mode === 'cyclist';
  if (!horn && (!focus || d2 > 49 || (clock >= p.lookUntil && clock < p.nextLook))) {
    rig.lookAround(dt);
    return;
  }
  const yaw = p.seat?.yaw ?? rig.yaw;
  const a = Math.sin(yaw), b = Math.cos(yaw);
  const forward = dx*a + dz*b;
  const base = p.sitBase ?? rig.feet[0].py;
  const height = horn?.y ?? player.entity?.position?.y ?? base;
  if (forward < (horn ? -1.5 : 0) || d2 < .08 || Math.abs(height - base) > 1.9) {
    rig.lookAround(dt);
    return;
  }

  // Once per encounter, in an individual window. A passing dog gets a
  // longer look than a stranger on the street. Never track them behind us.
  if (!horn && !(p.lookUntil > clock)) {
    const r = interest(p);
    if (r > (dog ? .77 : .44) || forward < .55 || d2 > (2.9 + r*3.4)**2) {
      rig.lookAround(dt);
      return;
    }
    p.lookUntil = clock + (dog ? 1.04 : .49) + .49 * fraction(r * 11);
    p.nextLook = p.lookUntil + 11 + 16 * r;
  }
  const turn = Math.atan2(dx*b - dz*a, forward);
  const eyes = base + (p.seat ? 1.21 : 1.61) * rig.s;
  const aim = height + (horn ? 1.06 : dog ? .46 : 1.57);
  const weight = horn ? 1 : clamp(forward * 1.8, 0, .86);
  rig.lookAround(dt, clamp(turn,-1.15,1.15)*weight, Math.atan2(eyes-aim,Math.sqrt(d2))*weight);
}

// Each half of a conversation gets the same clock. The listener nods
// at the end of a phrase while the speaker's hand comes back down.
export function exchange(p) {
  const c = p.conversation;
  const rig = p.rig;
  if (!c || c.dogs) {
    rig.speech = null;
    return;
  }
  const motion = rig.speech ??= {};
  const t = c.duration - c.remaining;
  const cycle = 3.8 + .86 * interest(c.a);
  const u = fraction(t / cycle + (c.a === p ? 0 : .5));
  const amount = clamp(Math.min(t, c.remaining)*2.7, 0, 1);
  const beat = Math.sin(Math.PI * clamp((u - .04) / .39, 0, 1));
  motion.hand = amount * beat * (.76 + .22 * Math.sin(u * 31 + rig.seed));
  motion.nod = amount * .13 * Math.sin(Math.PI * clamp((u - .77) / .12, 0, 1)) ** 2;
  motion.tilt = amount * (.054 * Math.sin(u * Math.PI * 2) - .04);
  motion.side = interest(p) < .49 ? -1 : 1;
}

// A short phrase on the speaking side of an exchange. The two walks
// use different clocks, but each handler shares the dogs' greeting
// timer with the other one. Vary the length and stress of syllables.
export function mouthOpening(rig) {
  const chat = rig.dogChat;
  let amount, t;
  if (chat && chat.a.conversation === chat && chat.b.conversation === chat) {
    const left = chat.dogs.a.hello;
    t = chat.duration - left;
    amount = clamp(1 - Math.abs(left - (chat.a.rig === rig ? 2.48 : 1.13)) / .62, 0, 1);
    amount *= clamp(Math.min(left, t)*4, 0, 1);
  } else if (rig.speech) {
    amount = rig.speech.hand;
    t = rig.time;
  }
  if (!(amount > .001)) return 0;
  const stress = Math.sin(t * 9 + rig.seed * 5);
  const syllable = .5 + .5 * Math.sin(t * 24 + stress * .64 + rig.seed);
  return Math.sqrt(amount) * (.80 + .20 * stress) * (.13 + .87 * syllable);
}

// Small movement around fixed seat, knee and shoe contacts. Keep a
// person's relaxed hand and preferred side consistent for the visit.
export function benchPose(p, time) {
  const pose = p.sitPose;
  const seed = p.rig.seed;
  const t = time * (.76 + .31 * interest(p)) + seed * 137;
  const bend = .5 + .5 * Math.sin(.47 * t);
  const shift = Math.sin(.71 * t + seed);
  pose.shoulder[2] = -.12 + .142 * bend + .006 * Math.sin(2.23*t);
  pose.twist = .083 * shift;
  pose.head[0] = .27 * Math.sin(t * .57) + .11 * shift;
  pose.head[1] = -.03 + .18 * bend + .038 * Math.sin(t * 1.7);
  const arm = pose.hands[seed % 1 < .5 ? 0 : 1];
  arm[1] = pose.hip[1] + .14 + .028 * shift;
  arm[2] = .22 + .08 * bend;
  return pose;
}
