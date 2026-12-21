// Disc golf uses the same hand and disc as fetch, but the throw has no
// receiver. Its launch line, bank, range and breeze determine where it
// comes down. Hitting a trunk, the cage or the ground breaks the glide.
import { BASKET } from './disc-golf-courses.js';
import { DISC_RADIUS, DISC_REST } from './flying-disc.js';

export const DISCS = [
  { name: 'Putter', range: 20, turn: 0, fade: .05 },
  { name: 'Midrange', range: 75, turn: .86, fade: .86 },
  { name: 'Driver', range: 111, turn: 1.68, fade: 2.28 }
];
export const chooseDisc = m => m <= 17 ? 0 : m <= 65 ? 1 : 2;
export const tapIn = 2.6;
const square = n => n*n;
const clamp = (v,lo,hi) => Math.max(lo, Math.min(hi,v));

// The stripe on the gauge represents distance along the initial line,
// before the wind and the low-speed fade. A second pass allows another
// chance at the release without having to throw first.
export function powerAt(seconds) {
  return 1 - Math.abs(1 - seconds / 1.28 % 2);
}

// After the power release a needle swings across the line, starting at
// one edge. Press again to stop it: the middle throws straight down the
// aim, and the edge pulls the launch line off by the disc's spread.
// Longer discs swing faster and wider, so drives take the cleanest timing.
export const SWING = [
  { period: 1.6, spread: .1 },
  { period: 1.35, spread: .13 },
  { period: 1.15, spread: .16 }
];
export const swingAt = (seconds, disc) => -Math.cos(2*Math.PI*seconds/SWING[disc].period);

export class GolfDisc {
  constructor(from, lie, aim, disc, range, target, wind, floor) {
    this.floor = floor;
    this.target = target;
    this.x = this.x0 = from.x;
    this.y = this.y0 = from.y;
    this.z = this.z0 = from.z;
    this.yaw = aim;
    const dx = lie.x + Math.sin(aim)*range - from.x;
    const dz = lie.z + Math.cos(aim)*range - from.z;
    const d = Math.max(.15,Math.hypot(dx,dz));
    this.sn = dx/d;
    this.cs = dz/d;
    this.time = 0;
    this.duration = .14 + d/(5.65+1.31*Math.sqrt(d));
    // Quadratic drag. The flight flattens out, holds, then loses lift.
    this.drag = Math.min(1.52,d*.017);
    this.logDrag = Math.log1p(this.drag);
    this.lift = Math.min(2.48,d*.026 + .04);
    this.dy = target.y + 1.08 - from.y;
    const fraction = square(range/disc.range);
    const carry = .135*this.duration*fraction*Math.min(1,d/50);
    this.dx = dx + clamp(wind?.x || 0,-6,6)*carry;
    this.dz = dz + clamp(wind?.z || 0,-6,6)*carry;
    this.turn = disc.turn*fraction;
    this.fade = disc.fade*fraction;
    this.spin = this.bank = this.pitch = this.skips = 0;
    this.rate = 17 + Math.min(35,range*.44);
    this.state = 'glide';
  }

  glide(t) {
    const s = Math.log1p(t*this.drag)/this.logDrag;
    // Right-hand backhand. High-speed turn to the right, late fade left.
    const side = this.fade*s*s*s - this.turn*4*s*(1-s);
    this.x = this.x0 + s*this.dx + this.cs*side;
    this.z = this.z0 + s*this.dz - this.sn*side;
    this.y = this.y0 + s*this.dy + 4*t*(1-t)*this.lift*(.63+.66*t);
    this.bank = this.turn*.13*(1-s) - this.fade*.16*s*s;
    this.pitch = .105 - .22*t*t;
  }

  // Step by at most a fraction of a disc diameter so a fast release
  // cannot pass between samples of the pole, a cable or a thin trunk.
  advance(dt, trees) {
    const steps = Math.ceil(dt*210);
    for (let i=0; i<steps && !this.done; i++) this.step(dt/steps,trees);
  }

  step(dt, trees) {
    const x0 = this.x, y0 = this.y, z0 = this.z;
    this.time += dt;
    this.spin += dt*this.rate;
    if (this.state === 'caught') {
      const f = Math.min(1,(this.time-this.hitAt)/.37);
      this.y = this.hitY + (this.target.y+BASKET.floor+DISC_REST-this.hitY)*f*f;
      this.bank *= Math.exp(-12*dt);
      this.pitch *= Math.exp(-12*dt);
      this.rate *= Math.exp(-14*dt);
      if (f === 1) this.done = true;
      return;
    }
    if (this.state === 'glide') {
      this.glide(this.time/this.duration);
      this.vx = (this.x-x0)/dt; this.vy = (this.y-y0)/dt; this.vz = (this.z-z0)/dt;
      this.yaw = Math.atan2(this.vx,this.vz);
    } else {
      this.x += this.vx*dt; this.z += this.vz*dt;
      this.vy -= 9.81*dt;
      this.y += this.vy*dt;
      this.bank *= Math.exp(-4*dt);
      this.pitch = Math.max(-.37,this.pitch-dt*.28);
      this.rate *= Math.exp(-1.8*dt);
    }
    const g = this.floor(this.x,this.z);
    if (!this.hitCage && this.atBasket()) return;
    for (const k of trees) {
      const r = (k.trunk || .18) + DISC_RADIUS;
      const dx = this.x-k.x, dz = this.z-k.z;
      if (k.down || dx*dx+dz*dz >= r*r || this.y-g > (k.height || 8)*.57) continue;
      if (this.rebound(dx,dz,r,.33)) { this.hitTree = true; break; }
    }
    if (this.y <= g+DISC_REST || this.time > 10) {
      this.y = g+DISC_REST;
      const speed = Math.hypot(this.vx,this.vz);
      if (this.skips < 2 && speed > 4 && this.time < 10) {
        this.state = 'free';
        this.skips++;
        this.vx *= .47; this.vz *= .47;
        this.vy = Math.min(1.85,Math.abs(this.vy)*.32);
        this.pitch = .064;
      } else {
        this.bank = this.pitch = 0;
        this.done = true;
      }
    }
  }

  rebound(dx,dz,r,bounce) {
    const len = Math.hypot(dx,dz) || 1;
    const nx = dx/len, nz = dz/len;
    const speed = nx*this.vx+nz*this.vz;
    if (speed >= 0) return false;
    this.state = 'free';
    this.x += nx*(r-len); this.z += nz*(r-len);
    this.vx = .58*this.vx - (.58+bounce)*speed*nx;
    this.vz = .58*this.vz - (.58+bounce)*speed*nz;
    this.vy = Math.min(this.vy*.35,.8);
    this.rate *= .55;
    return true;
  }

  atBasket() {
    const b = this.target, dx = this.x-b.x, dz = this.z-b.z;
    const h = this.y-b.y, d = Math.hypot(dx,dz);
    if (d > BASKET.tray+DISC_RADIUS || h > BASKET.top+.04) return false;
    if (h >= BASKET.rim+.012 && h < BASKET.top-.008 && d < BASKET.chains+.05) {
      this.hitAt = this.time;
      this.hitY = this.y;
      this.state = 'caught';
      const r = .19/(d || 1);
      this.x = b.x + dx*r; this.z = b.z + dz*r;
      return true;
    }
    // Clank off the top band or outside of the tray. Passing below
    // the wire only hits the narrow centre post and never scores.
    const r = h < BASKET.floor-.02 ? .03 : h <= BASKET.rim+.012 ? BASKET.tray :
      h >= BASKET.top-.008 ? BASKET.chains : 0;
    if (r && d < r+DISC_RADIUS) this.hitCage = this.rebound(dx,dz,r+DISC_RADIUS,.26);
    return false;
  }
}
