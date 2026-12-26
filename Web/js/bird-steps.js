// Metres between placements of the same foot, and clearance of the
// ankle. A robin runs in short bursts. A heron picks its feet up over
// the shallows. Each bird covers the distance in its own time.
const strides = {
  pigeon: [.15, .024], crow: [.25, .042], robin: [.223, .029],
  goose: [.42, .063], mallard: [.205, .035], woodduck: [.19, .031], heron: [.89, .17]
};
export const walks = kind => !!strides[kind];
// The legs and the wave each foot leaves behind share a stroke.
export const paddlePhase = pose => pose.time * 7 + pose.seed;
const limit = (x, r) => Math.max(-r, Math.min(x, r));

// Heading is the direction sought by the flock. Face the way the feet
// are moving, taking short pivot steps before a sharp change of course.
export function stepDistance(b, dt) {
  const yaw = b.fresh ? b.heading : 2*Math.atan2(b.q.y, b.q.w);
  const turn = Math.atan2(Math.sin(b.heading-yaw), Math.cos(b.heading-yaw));
  const alert = b.state === 'rush' || b.state === 'display';
  const rate = alert ? 13 : b.kind === 'heron' ? 2 : b.kind === 'robin' ? 9 : b.spec.float ? 3.6 : 5.5;
  const ease = Math.abs(turn)<.006 ? 1 : Math.min(1, dt*(alert ? 15 : 9));
  b.turn = Math.abs(turn)<1e-6 ? 0 : limit(turn*ease, dt*rate);
  b.bearing = yaw + b.turn;
  b.fresh = false;
  b.q.set(0, Math.sin(.5*b.bearing), 0, Math.cos(.5*b.bearing));
  return b.speed * dt * Math.max(0, Math.cos(turn-b.turn));
}

// Small songbirds leave with both feet together. Integrate only the
// airborne part of an update, including frames straddling a landing.
export function hopDistance(b, dt) {
  const period = .31, air = .145;
  let t = b.hopTime || 0;
  if (!t && !b.speed) return 0;
  if (!t) b.hopSpeed = b.speed;
  let distance = (Math.min(air, t + dt) - Math.min(air, t)) * b.hopSpeed;
  t += dt;
  if (t >= period) {
    t -= period;
    b.hopSpeed = b.speed;
    distance += Math.min(air, t) * b.hopSpeed;
  }
  if (!b.speed && t >= air) t = 0;
  b.hopTime = t;
  const u = t / air;
  b.p.hop = u < 1 && b.hopSpeed ? 4*u*(1-u) : 0;
  b.hop = b.p.hop * .026 * b.scale;
  return distance * period / air;
}

// A songbird switching sides on a branch lifts both feet, turns in
// the air and lands on the same spot. Keep small glances grounded.
export function turnOnPerch(b, dt) {
  const turn = b.perchTurn;
  const air = .16, u = Math.min(1, (turn.elapsed += dt) / air);
  b.p.hop = 4*u*(1-u);
  b.hop = b.p.hop * (9.81 * air*air / 8);
  b.y = b.gy + b.hop;
  const yaw = b.heading - turn.angle * (1 - u*u*(3 - 2*u));
  b.q.set(0, Math.sin(yaw/2), 0, Math.cos(yaw/2));
  if (u === 1) b.perchTurn = null;
}

// Keep a world-space footprint through stance, even round a bend. In
// swing, interpolate to the next print and lift the toes clear of the
// ground. x/y/z are offsets from the resting ankle in model space.
function place(b, f, side, phase, heightAt) {
  const { advance, stride, turn, lift, duty, sin, cos } = b.p.feet;
  const L = b.spec.legs, scale = b.scale;
  const x = side * L.x, z = L.knee[1] - .01;
  const swing = Math.max(0, (phase-duty)/(1-duty));
  const lead = .5*duty - phase;
  // Aim at the middle of stance. Along a curve the outside foot needs
  // to travel farther, even when the bird is pivoting in place.
  const ahead = lead + (swing ? 1 : 0);
  const a = turn*ahead, s = Math.sin(a), c = Math.cos(a);
  const goalX = x*c + z*s + stride*ahead*Math.sin(.5*a);
  const goalZ = z*c - x*s + stride*ahead*Math.cos(.5*a);
  if (phase < advance || f.px == null) {
    // The first frame can already be mid-swing. Its starting foot
    // was behind the body, distinct from the upcoming landing.
    const lastX = swing ? x : goalX, lastZ = swing ? z + lead*stride : goalZ;
    const dx = (lastX*cos + lastZ*sin)*scale, dz = (lastZ*cos - lastX*sin)*scale;
    f.px = b.x + dx;
    f.pz = b.z + dz;
    f.py = swing ? b.y : heightAt(f.px, f.pz);
    f.sin = swing ? sin : sin*c + cos*s;
    f.cos = swing ? cos : cos*c - sin*s;
  }
  const dx = (f.px - b.x)/scale, dz = (f.pz - b.z)/scale;
  const u = swing*swing*(3 - 2*swing);
  const arc = Math.sin(Math.PI * swing) ** 2;
  // Limit the reach at a kerb or when startled into an abrupt about-face.
  f.x = limit((dx*cos - dz*sin - x)*(1-u) + (goalX-x)*u, L.x*.95);
  f.z = limit((dx*sin + dz*cos - z)*(1-u) + (goalZ-z)*u, L.hip[0]*.83);
  f.lift = arc*lift;
  f.y = limit((f.py - b.y)/scale, L.hip[0]*.35)*(1-u) + f.lift;
  f.yaw = Math.atan2(f.sin*cos - f.cos*sin, f.cos*cos + f.sin*sin)*(1-u) + a*u;
  f.pitch = arc*(.43 - .64*swing)*b.p.walk;
}

// Called after steering, with the distance actually accepted by terrain
// and obstacle checks. The same pose drives the skeleton and the flock.
export function stepBird(b, dt, distance, heightAt) {
  const p = b.p;
  if (!heightAt) {
    b.perchTurn = null;
    b.hopTime = b.hop = p.hop = p.step = p.walk = 0;
    p.feet = null;
    return;
  }
  if (!dt) return;
  const [stride, lift] = strides[b.kind];
  const advance = Math.hypot(distance / (b.scale * stride), (b.turn || 0) / 1.25);
  if (!advance) {
    // Finish the lifted step without moving the standing foot backwards.
    if (!p.walk) return;
    const amount = Math.max(0, 1 - dt * 9 / p.walk);
    p.walk *= amount;
    for (const f of [p.feet.L, p.feet.R]) {
      f.y -= f.lift * (1-amount);
      f.lift *= amount;
      f.pitch *= amount;
    }
    return;
  }
  const duty = b.kind === 'robin' ? .38 : .51;
  if (!p.feet) {
    // Start with one foot underneath the body, the other just leaving.
    p.step = duty*.5 + (b.seed % 1 < .5 ? 0 : .5);
    p.feet = { L: {}, R: {}, duty };
  }
  p.step = (p.step + advance) % 1;
  p.walk = Math.min(1, p.walk + advance * 7);
  const feet = p.feet;
  feet.advance = advance;
  feet.stride = distance/(b.scale*advance);
  feet.turn = (b.turn || 0)/advance;
  feet.lift = lift*p.walk;
  feet.sin = 2*b.q.y*b.q.w;
  feet.cos = 1 - 2*b.q.y*b.q.y;
  place(b, feet.L, 1, p.step, heightAt);
  place(b, feet.R, -1, (p.step+.5)%1, heightAt);
}
