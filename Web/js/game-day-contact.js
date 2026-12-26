// A gate walker follows a timed loop, so touching the player must not
// alter the route or move the rest of the line. Take over just this rig
// until it can rejoin its place. Fans talking on the plaza use the same
// detour to get back to their group.
import { PEDESTRIAN_DIVE_DURATION } from './pedestrians.js';

// The segment of relative motion in the vehicle's frame against its
// padded footprint. Test the two box axes and the segment normal. A
// quick bike can pass the entire width of a walker in one frame.
function crossed(x0,z0,x1,z1,w,l) {
  const dx = x1-x0, dz = z1-z0;
  return Math.abs(x0+x1) <= 2*w + Math.abs(dx) &&
    Math.abs(z0+z1) <= 2*l + Math.abs(dz) &&
    Math.abs(x0*dz-z0*dx) <= w*Math.abs(dz) + l*Math.abs(dx);
}

export function moveSupporter(p, x, z, yaw, dt, ground, player, onHit, lane = null) {
  const rig = p.rig;
  if (rig.ragdolling) {
    if (rig.stepRagdoll(dt,ground,p)) {
      rig.ragdolling = false;
      p.rise = 1.15;
      rig.yaw = rig.ragdollHeading();
    }
    return true;
  }
  if (p.rise) {
    p.rise += dt;
    rig.update(dt,rig.x,rig.z,rig.yaw,ground,p,0,true,p.rise);
    if (p.rise >= PEDESTRIAN_DIVE_DURATION) p.rise = 0;
    return true;
  }

  const b = player;
  if (!b?.active && !p.detour) return false;
  const dx = rig.x - (b?.x ?? 0), dz = rig.z - (b?.z ?? 0);
  const near = b?.active && (b.mode==='car' || b.mode==='cyclist' || b.mode==='person' || b.mode==='dog') &&
    dx*dx + dz*dz < (b.halfL + 22)**2 &&
    Math.abs(b.entity.position.y - ground(p,rig.x,rig.z)) < 1.8;
  if (!near && !p.detour) return false;

  const speed = near ? Math.hypot(b.vx,b.vz) : 0;
  const fast = speed >= 2.5 && (b.mode==='car' || b.mode==='cyclist') && !b.entity?.dogPassenger && !b.entity?.dogRider;
  let tx = x, tz = z;
  if (near) {
    // Pass a slow obstruction on the nearer side of the walking line.
    // With a car bearing down, step sideways out of its path instead.
    const fx = fast || p.spot ? b.fx : Math.sin(yaw);
    const fz = fast || p.spot ? b.fz : Math.cos(yaw);
    const c = Math.abs(fx*b.fx + fz*b.fz), s = Math.abs(fx*b.fz - fz*b.fx);
    const w = c*b.halfW + s*b.halfL + .44;
    const l = c*b.halfL + s*b.halfW + .46;
    const along = (x-b.x)*fx + (z-b.z)*fz;
    const across = (x-b.x)*fz - (z-b.z)*fx;
    const room = fast ? .31*speed : 2.4;
    if (Math.abs(along) < l+room && Math.abs(across) < w) {
      const side = Math.sign(dx*fz - dz*fx) || ((p.id ?? p.seed)%2 ? -1 : 1);
      const fraction = fast ? 1 : Math.min(1, (l+room-Math.abs(along))/room);
      let desired = side*w - across;
      // In a bounded aisle, choose the open side before getting close
      // enough to be squeezed between the player and a stall.
      const excess = lane && lane.offset(x+fz*desired,z-fx*desired);
      if (excess) {
        const other = -side*w - across;
        if (Math.abs(lane.offset(x+fz*other,z-fx*other)) < Math.abs(excess)) desired = other;
      }
      const dodge = desired*fraction;
      tx += fz*dodge;
      tz -= fx*dodge;
    }
  }
  // Bound the return speed even after the fan has landed far from
  // their original spot. Don't snap them to a moving target.
  const distance = Math.hypot(tx-rig.x,tz-rig.z);
  const t = distance > 0 ? Math.min(1,dt*(fast ? 3.4 : 2.75)/distance) : 1;
  let nx = rig.x + (tx-rig.x)*t, nz = rig.z + (tz-rig.z)*t;
  if (near) {
    const across = (nx-b.x)*b.fz - (nz-b.z)*b.fx;
    const along = (nx-b.x)*b.fx + (nz-b.z)*b.fz;
    const w = b.halfW+.25, l = b.halfL+.25;
    if (fast) {
      const sx = dx+b.vx*dt, sz = dz+b.vz*dt;
      if (crossed(sx*b.fz-sz*b.fx, sx*b.fx+sz*b.fz, across,along,w,l)) {
        // Same impulse, sound and traffic response as ordinary walkers.
        const side = Math.sign(across) || 1, push = side*Math.min(3,speed*.2);
        rig.startRagdoll(b.vx*1.1+b.fz*push, Math.min(6.5,1.2+speed*.28),
          b.vz*1.1-b.fx*push, side*Math.min(6,speed*.35));
        p.detour = true;
        onHit?.(rig.x,rig.z,speed);
        return true;
      }
    } else if (Math.abs(across)<w && Math.abs(along)<l) {
      // A sudden stop or spawning in the crowd can leave no time to
      // sidestep. Resolve along the shortest way out.
      if (w-Math.abs(across) < l-Math.abs(along)) {
        const d = (Math.sign(across)||1)*w - across;
        nx += b.fz*d; nz -= b.fx*d;
      } else {
        const d = (Math.sign(along)||1)*l - along;
        nx += b.fx*d; nz += b.fz*d;
      }
    }
  }
  if (lane) {
    const correction = lane.offset(nx,nz);
    nx += lane.nx*correction;
    nz += lane.nz*correction;
  }
  p.detour = Math.abs(nx-x)+Math.abs(nz-z) > .001;
  if (!p.detour) return false;
  const heading = Math.hypot(nx-rig.x,nz-rig.z) > .004 ? Math.atan2(nx-rig.x,nz-rig.z) : yaw;
  rig.update(dt,nx,nz,heading,ground,p);
  return true;
}
