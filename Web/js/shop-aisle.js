// Very small public rooms. Test a straight walk first. Only look for
// a way round a table or another person when the straight walk fails.
import { MathUtils } from 'three/webgpu';

const { clamp, smoothstep } = MathUtils;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const pitch = .235;

export function shopAisle(rooms, fittings) {
  // Argus has three overlapping floor polygons. The overlap is a
  // threshold, so use the actual walls and jambs for clearance there.
  const xs = [], zs = [];
  const outlines = rooms.map(({ring}) => {
    const walls = [];
    for (let i = 0; i < ring.length; i += 2) {
      const x = ring[i], z = ring[i + 1];
      xs.push(x);
      zs.push(z);
      const j = (i+2) % ring.length;
      const dx = ring[j]-x, dz = ring[j+1]-z;
      const len = Math.hypot(dx,dz);
      walls.push({x,z, nx:-dz/len, nz:dx/len});
    }
    return walls;
  });
  const inset = rooms.length === 1 ? .315 : 0;
  function floor(x,z) {
    let inside = false;
    room: for (const walls of outlines) {
      for (const w of walls) if ((x-w.x)*w.nx+(z-w.z)*w.nz < inset) continue room;
      inside = true;
      break;
    }
    if (!inside) return false;
    for (const f of fittings) {
      if (x > f.minX-.325 && x < f.maxX+.325 && z > f.minZ-.325 && z < f.maxZ+.325) return false;
    }
    return true;
  }

  const x0 = Math.min(...xs), z0 = Math.min(...zs);
  const width = Math.ceil((Math.max(...xs)-x0) / pitch);
  const size = width * Math.ceil((Math.max(...zs)-z0) / pitch);
  const cells = new Array(size);
  const prev = new Int16Array(size), queue = new Int16Array(size);
  const directions = [1,-1,width,-width,width+1,width-1,1-width,-1-width];
  let built = false;
  function build() {
    for (let i = 0; i < size; ++i) {
      const x = x0 + pitch*(i%width), z = z0 + pitch*Math.floor(i/width);
      if (floor(x,z)) cells[i] = {x,z};
    }
    built = true;
  }

  // Body centres are live positions, including the player's. When two
  // people are already touching, let them step apart.
  const bodies = [];
  function clear(a,b,gap = .68, crossing = false) {
    const dx = b.x-a.x, dz = b.z-a.z;
    const len2 = dx*dx+dz*dz;
    for (const q of bodies) {
      if (q === a) continue;
      const u = q.x-a.x, v = q.z-a.z;
      const dot = u*dx+v*dz;
      if (dot <= 0 && u*u+v*v > .0001) continue;
      const t = Math.min(1,dot/(len2 || 1));
      if ((u-t*dx)**2 + (v-t*dz)**2 < gap*gap && (t > 0 || u*u+v*v > .0001)) return false;
    }
    if (crossing) return true; // fixed perpendicular path between the jambs
    if (!floor(b.x,b.z)) return false;
    for (const f of fittings) {
      const s = dx || 1e-10, t = dz || 1e-10;
      const l = (f.minX-.31-a.x)/s, r = (f.maxX+.31-a.x)/s;
      const n = (f.minZ-.31-a.z)/t, m = (f.maxZ+.31-a.z)/t;
      if (Math.max(0,Math.min(l,r),Math.min(n,m)) < Math.min(1,Math.max(l,r),Math.max(n,m))) return false;
    }
    return true;
  }

  function detour(a,b) {
    if (!built) build();
    prev.fill(-1);
    const i = Math.round((a.z-z0)/pitch)*width + Math.round((a.x-x0)/pitch);
    let start = 0, end = 0, best = -1, score = dist(a,b);
    queue[end++] = i;
    prev[i] = i;
    while (start < end) {
      const j = queue[start++];
      const at = j === i ? a : cells[j];
      const d = dist(at,b);
      if (d < score) { best = j; score = d; }
      if (d < pitch) break;
      for (const step of directions) {
        const k = j + step, c = cells[k];
        if (!c || prev[k] !== -1) continue;
        // A diagonal across the corner of a chair can connect two
        // free grid points but leave no legal first step from the feet.
        if (j === i) {
          if (!clear(a,c)) continue;
        } else if (Math.abs(step) !== 1 && Math.abs(step) !== width) {
          const row = Math.sign(step)*width;
          if (!cells[j+row] || !cells[k-row]) continue;
        }
        let blocked = false;
        for (const q of bodies) {
          if (q !== a && (c.x-q.x)**2+(c.z-q.z)**2 < .75**2) { blocked = true; break; }
        }
        if (blocked) continue;
        prev[k] = j;
        queue[end++] = k;
      }
    }
    // Cut out the staircase of grid steps, but never cut a corner
    // through a person's shoulder or the edge of the display case.
    for (let k=best; k !== -1 && k !== i; k=prev[k]) {
      if (clear(a,cells[k])) return cells[k];
    }
  }

  // When approached in the queue, open the space on the side of
  // the aisle. Avoid retreating into the path of the approaching feet.
  function aside(at, player, goal) {
    let best, score = -Infinity;
    const dx = player.x-at.x, dz = player.z-at.z;
    for (let i = 0; i < 16; i++) {
      const u = Math.cos(i*Math.PI/8), v = Math.sin(i*Math.PI/8);
      if (u*dx+v*dz > .09) continue;
      const b = { x:at.x+u*.95, z:at.z+v*.95 };
      if (!clear(at,b,.71)) continue;
      const clearance = dist(b,player);
      const value = clearance - .7*Math.abs(u*player.vx + v*player.vz) - .67*dist(b,goal);
      if (value > score) { score = value; best = b; }
    }
    return best;
  }

  function move(g, goal, dt, crossing = false) {
    const a = g.position;
    const remain = dist(a,goal);
    if (remain < .015) {
      g.stopped = 0;
      g.speed = 0;
      if (goal.heading != null) g.heading = goal.heading;
      return true;
    }
    g.replan -= dt;
    if (g.destination !== goal || g.replan <= 0 || (g.via && dist(a,g.via) < .15)) {
      g.destination = goal;
      g.replan = .34;
      g.via = clear(a,goal,.7,crossing) ? goal : crossing ? null : detour(a,goal);
    }
    const b = g.via;
    if (!b || !clear(a,b,.61,crossing)) {
      g.stopped += dt;
      g.speed = 0;
      return false;
    }
    const d = dist(a,b);
    const yaw = Math.atan2(b.x-a.x,b.z-a.z);
    const facing = Math.cos(yaw-g.rig.yaw);
    g.heading = yaw;
    if (goal.heading != null && b === goal) {
      g.heading += wrap(goal.heading-yaw)*(1-smoothstep(d,.025,.29));
    }
    const pace = Math.min(g.pace, Math.sqrt(4.8*remain));
    const v = pace * Math.max(1-smoothstep(d,.08,.27),smoothstep(facing,-.32,.48));
    g.speed += clamp(v-g.speed,-4.8*dt,2.96*dt);
    g.stopped = g.speed < .1 ? g.stopped + dt : 0;
    const f = Math.min(1,g.speed*dt/(d || 1));
    a.x += (b.x-a.x)*f;
    a.z += (b.z-a.z)*f;
    return false;
  }
  return { bodies, clear, move, aside, floor };
}
