// Rounded bodies from rump to muzzle. Keep the legs, tail and loose
// leash out of the contact and use the same rib width as a greeting.
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const scale = d => d.breed.scale * (d.play?.size ?? 1);
const radius = (b, s) => .174*s*Math.sqrt(b.thick);
const height = (b, s) => (.75 + .38*(b.leg-1))*s;

// Move only the dog whose step is being solved. The other dog's feet
// have already been planted, possibly in a different animation batch.
function separate(d, p, fx, fz, other) {
  const dx = p.x-other.x, dz = p.z-other.z;
  if (dx*dx + dz*dz > 2.25) return false;
  const a = d.breed, b = other.breed, s = scale(d), t = scale(other);
  if (p.y-other.y > height(b,t) || other.y-p.y > height(a,s)) return false;
  const r = radius(a,s)+radius(b,t);
  const rearA = -.23*s*a.long, noseA = (.39-.13*a.short)*s;
  const rearB = -.23*t*b.long, noseB = (.39-.13*b.short)*t;
  const ux = Math.sin(other.yaw), uz = Math.cos(other.yaw);
  // Closest points on the two spines. Clip the line crossing to one
  // segment, project onto the other, then back in case an end won.
  const det = fx*uz-fz*ux, dot = fx*ux+fz*uz;
  let i = Math.abs(det)<1e-6 ? 0 : clamp((dz*ux-dx*uz)/det,rearA,noseA);
  const j = clamp(dx*ux+dz*uz+i*dot,rearB,noseB);
  i = clamp(j*dot-dx*fx-dz*fz,rearA,noseA);
  const x = dx+i*fx-j*ux, z = dz+i*fz-j*uz;
  const gap = Math.hypot(x,z);
  if (gap >= r) return false;
  if (gap > 1e-5) {
    p.x += x*(r-gap)/gap;
    p.z += z*(r-gap)/gap;
  } else {
    // Two dogs can spawn at the same point. Put the entire spine
    // alongside the other dog, choosing a consistent side on a tie.
    const across = dx*uz-dz*ux, side = across<0 ? -1 : 1;
    const push = side*r-across-det*(side*det<0 ? noseA : rearA);
    p.x += uz*push;
    p.z -= ux*push;
  }
  return true;
}

export class DogContacts {
  constructor(cm) {
    this.cm = cm;
    this.ground = [];
    this.target = {};
  }

  // Player movement sees last frame's walkers even in first person.
  // The park and street dogs then step against this frame's player
  // and one another, before posing their paws or attaching a lead.
  begin(player) {
    this.ground.length = 0;
    if (player) this.ground.push(player);
  }

  // Shift a walker's target before noses meet. The ordinary lead
  // spring eases the dog out to pass and back alongside its handler.
  passing(d, x, z, fx, fz) {
    let offset = 0;
    for (const b of this.ground) {
      if (b === d || !b.active) continue;
      const dx = b.x-x, dz = b.z-z;
      if (dx*dx+dz*dz > 4 || Math.abs(d.y-b.y) > .65) continue;
      const ahead = dx*fx+dz*fz, across = dx*fz-dz*fx;
      const room = radius(d.breed,scale(d))+radius(b.breed,scale(b))+.2;
      if (ahead < -.85 || Math.abs(across) >= room) continue;
      const weight = Math.min(1,2-ahead,(ahead+.85)*2);
      const shift = (room-Math.abs(across))*weight;
      if (shift > Math.abs(offset)) offset = across > .01 ? -shift : shift;
    }
    if (offset) {
      const spot = this.target;
      spot.x = x+fz*offset;
      spot.y = d.y;
      spot.z = z-fx*offset;
      if (this.cm.dogContact(spot,.14+.13*scale(d),.79*scale(d),true)) return 0;
    }
    return offset;
  }

  resolve(d, p, fx, fz) {
    let hit = false;
    for (const b of this.ground) {
      if (b === d || !b.active || b === d.visitor) continue;
      if (separate(d,p,fx,fz,b)) hit = true;
    }
    return hit;
  }

  place(d, floor) {
    if (this.resolve(d,d,Math.sin(d.yaw),Math.cos(d.yaw))) {
      this.cm.dogContact(d,.14+.13*scale(d),.79*scale(d));
      d.y = floor(d.x,d.z);
      if (d.play) d.play.base = d.y;
    }
    if (!this.ground.includes(d)) this.ground.push(d);
  }
}
