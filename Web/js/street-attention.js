// Small reactions use the existing walking and seated rigs. Nothing here
// drives the feet, chooses a route or changes a crossing decision.
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const fraction = n => n - Math.floor(n);
const interest = p => fraction(p.rig.seed * 7.791);

// Called from the normal passing check. Decide once per encounter
// without rolling a new chance for every frame they are in view.
export function noticePasser(p, q, clock) {
  if (p.nextPassLook > clock || p.conversation || p.node || p.waiting || p.v > 2.4 ||
      p.v < .5 || q.v < .5 || q.node || q.seat || q.waiting || clock < p.avoidUntil ||
      p.dir*q.dir*(p.ux*q.ux + p.uz*q.uz) > -.55) return;
  const r = fraction(p.rig.seed * 19.21 + q.rig.seed * 36.78);
  if (r > (q.dog ? .79 : .43)) return;
  p.passer = q;
  p.passLookEnd = clock + (q.dog ? .96 : .63) + .21 * fraction(r * 13);
  p.nextPassLook = clock + 7 + 8 * interest(p);
}

// A glance both ways while waiting, with different timing even in a
// queue. An approaching car always overrides this.
export function checkAtCurb(p, clock) {
  const r = interest(p);
  const t = (clock + p.rig.seed * 139) % (7.5 + 3.2 * r);
  if (t >= 2.6) return 0;
  return (.72 + .24 * r) * (t > 1.3 ? -1 : 1) * Math.sin(Math.PI * (t % 1.3) / 1.3) ** 2;
}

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
  if (p.passer && (!p.passer.placed || p.passer.ragdoll || clock >= p.passLookEnd)) p.passer = null;
  if (!horn && p.conversation?.walking && rig.speech && !rig.glanceTime) {
    const other = p === p.conversation.a ? p.conversation.b : p.conversation.a;
    const dx = other.x - p.x, dz = other.z - p.z;
    const a = Math.sin(rig.yaw), b = Math.cos(rig.yaw);
    const turn = Math.atan2(dx*b - dz*a, dx*a + dz*b);
    const pitch = Math.atan2(1.61 * (rig.s - other.rig.s), Math.hypot(dx, dz));
    const look = rig.speech.look;
    rig.lookAround(dt, clamp(turn, -1.14, 1.14) * look, pitch * look);
    return;
  }
  const passer = !horn && !(clock < p.lookUntil) && p.passer;
  if ((!horn && !passer && !player.active) || rig.dogChat || rig.pet || rig.glanceTime > 0 ||
      (!horn && (p.conversation || p.node || p.waiting || p.v > 2.4))) {
    rig.lookAround(dt);
    return;
  }
  const target = horn || (passer?.dog?.placed && passer.dog) || passer || player;
  const dx = target.x - p.x, dz = target.z - p.z;
  const d2 = dx*dx + dz*dz;
  const dog = passer ? !!passer.dog : player.mode === 'dog';
  const focus = dog || player.mode === 'person' || player.mode === 'cyclist';
  if (!horn && !passer && (!focus || d2 > 49 || (clock >= p.lookUntil && clock < p.nextLook))) {
    rig.lookAround(dt);
    return;
  }
  const yaw = p.seat?.yaw ?? rig.yaw;
  const a = Math.sin(yaw), b = Math.cos(yaw);
  const forward = dx*a + dz*b;
  const base = p.sitBase ?? rig.feet[0].py;
  const height = passer ? passer.rig.feet[0].py : horn?.y ?? player.entity?.position?.y ?? base;
  if (passer && (forward <= 0 || d2 > 16)) {
    p.passer = null;
    rig.lookAround(dt);
    return;
  }
  if (forward < (horn ? -1.5 : 0) || d2 < .08 || Math.abs(height - base) > 1.9) {
    rig.lookAround(dt);
    return;
  }

  // Once per encounter, in an individual window. A passing dog gets a
  // longer look than a stranger on the street. Never track them behind us.
  if (!horn && !passer && !(p.lookUntil > clock)) {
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
  const aim = height + (horn ? 1.06 : dog ? .46 : passer ? 1.61 * passer.rig.s : 1.57);
  const weight = horn ? 1 : clamp(forward * 1.8, 0, passer && !dog ? .67 : .86);
  rig.lookAround(dt, clamp(turn,-1.15,1.15)*weight, Math.atan2(eyes-aim,Math.sqrt(d2))*weight);
}

// One turn per phrase, even for the first few seconds out of view.
// Both mouths and the spatial voices agree on who's speaking. Vary
// the rhythm without a new random decision on each animation frame.
export function conversationTurn(c) {
  const t = c.duration - c.remaining;
  const phase = 6 * interest(c.b);
  return t / (1.9 + .43 * interest(c.a)) + .088 * (Math.sin(1.59*t + phase) - Math.sin(phase));
}

export function exchange(p) {
  const c = p.conversation;
  const rig = p.rig;
  if (!c || c.dogs) {
    rig.speech = null;
    return;
  }
  const motion = rig.speech ??= {};
  const t = c.duration - c.remaining;
  const turn = conversationTurn(c);
  const u = fraction(turn);
  const speaking = (Math.floor(turn) % 2 === 0) === (p === c.a);
  const amount = clamp(Math.min(t, c.remaining)*2.7, 0, 1);
  const stress = Math.sin(Math.floor(turn) * 4.2 + rig.seed * 25);
  const beat = Math.sin(Math.PI * clamp((u - .06) / .81, 0, 1));
  motion.walking = !!c.walking;
  motion.voice = speaking ? amount * clamp(Math.min(u - .025, .91 - u)*7, 0, 1) : 0;
  motion.hand = speaking ? amount * beat * (.72 + .11 * stress + .16 * Math.sin(u * 15 + rig.seed)) : 0;
  motion.nod = speaking ? 0 : amount * (.123 + .025 * stress) *
    Math.sin(Math.PI * clamp((u - .57) / .27, 0, 1)) ** 2;
  motion.tilt = amount * (.054 * Math.sin(turn * Math.PI + (c.a === p ? 0 : Math.PI)) - .04);
  motion.side = interest(p) < .49 ? -1 : 1;
  // Look back to the path between glances. The listener looks over
  // a little before the speaker checks for a response.
  const at = speaking ? .74 : .34;
  const weight = speaking ? .61 + .3 * stress : .88;
  motion.look = amount * weight * Math.sin(Math.PI * clamp(.5 + (u - at)/.68, 0, 1)) ** 2;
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
    amount = rig.speech.voice;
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
