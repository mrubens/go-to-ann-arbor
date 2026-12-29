// The same real openings serve the location caption, both maps, the field
// glasses and the Passport. A window with a display behind it isn't a door.
import { YOST, CRISLER, arenaSurface } from './arena-sites.js';

// Keep the IDs and order in the book stable across visits. The first six
// plates are around the Diag, the next six are to the north and east.
const interiors = [
  // Building, map landmark, name, stamp, by the door, clue in the book.
  ['Union', 'union', 'Michigan Union', 'Union', 'Glass courtyard · Study tables', 'Take the State Street steps. Look for the block M in the parquet.'],
  ['UMMA', 'umma', 'UMMA', 'UMMA', 'Art galleries · Café', 'Across State from the Union, enter the glass wing or climb the steps to Alumni Memorial Hall.'],
  ['Angell', 'angell', 'Angell Hall', 'Angell Hall', 'Lobby · Rooftop observatory', 'Climb the broad steps behind the columns on State Street.'],
  ['Hatcher', 'hatcher', 'Hatcher Graduate Library', 'Hatcher', 'Reading room · Bridge to Shapiro', 'Cross the Diag toward five tall arches. The stairs lead to the reading room.'],
  ['Shapiro', 'shapiro', 'Shapiro Library', 'Shapiro', 'Study tables · Bridge to Hatcher', 'Look for the UGLi on the southeast side of the Diag, or cross the glass bridge from Hatcher.'],
  ['Law', 'law', 'Law Library', 'Law Library', 'Reading room · Stained glass', 'Enter the reading room from the Law Quad. Look for the brass lamps.'],
  ['Hill', 'hill', 'Hill Auditorium', 'Hill', 'Play the grand piano on stage', 'From North University, walk through the arches and down the center aisle.'],
  ['Burton', 'burton', 'Burton Memorial Tower', 'Burton', 'Play the carillon · Lookout', 'Enter from Ingalls Mall. The elevator takes you most of the way to the bells.'],
  ['League', 'league', 'Michigan League', 'League', 'Fireside lounge · Ballroom · Café', 'Walk in from Ingalls Mall and turn left for the fireplace.'],
  ['Rackham', 'rackham', 'Rackham Building', 'Rackham', 'Reading room · Slide projector', 'Climb the steps north of Ingalls Mall. Blue doors lead to the auditorium.'],
  ['Museum', 'museum', 'Museum of Natural History', 'Natural History', 'Mastodons · Whale skeletons', 'Enter the Biological Sciences Building near the pedestrian bridge over Washtenaw.'],
  ['Ross', 'ross', 'Ross School of Business', 'Ross', 'Winter Garden · Upper gallery', 'Take the Tappan Avenue doors to the Davidson Winter Garden.'],
  ['Liberty', 'liberty', 'Argus Farm Stop', 'Argus', 'Farm market · Espresso bar', 'On West Liberty, look for the farm animals on the roof.'],
  ['Dairy', 'dairy', 'Washtenaw Dairy', 'The Dairy', 'Ice cream · Donuts', 'Step inside at the corner of Ashley and Madison.'],
  ['Nickels', 'nickels', 'Nickels Arcade', 'Nickels Arcade', 'Glass arcade · State to Maynard', 'Walk under the skylight between State and Maynard.'],
  ['Station', 'amtrak', 'Amtrak Station', 'Amtrak', 'Waiting room · Platform', 'Come in from Depot Street or the platform.'],
  ['Yost', 'yost', 'Yost Ice Arena', 'Yost', 'Drive onto the ice', 'Use the gate off State Street or the wide ice gates at either end.'],
  ['Crisler', 'crisler', 'Crisler Center', 'Crisler', 'Drive onto the court', 'The drives on the north and south sides lead to center court.']
];

function passage(x, z, nx, nz, halfWidth, ground, height) {
  return { x, z, nx, nz, halfWidth, y: ground(x, z), height };
}

export class OpenDoors {
  constructor(walk, ground) {
    this.walk = walk;
    this.sites = new Map();
    this.byLandmark = new Map();
    this.doors = [];
    const add = (key, door) => {
      const site = this.sites.get(key);
      site.doors.push(door);
      this.doors.push({ site, door });
    };
    for (const [key, id, name, label, detail, hint] of interiors) {
      const site = { key, id, name, label, detail, hint, doors: [] };
      this.sites.set(key, site);
      this.byLandmark.set(id, site);
    }
    for (const { key, door } of walk.publicDoors) if (this.sites.has(key)) add(key, door);
    const a = walk.arcade;
    if (a) {
      for (const dir of [1, -1]) {
        const u = dir === 1 ? a.L : 0;
        add('Nickels', passage(a.ax + a.tx*u, a.az + a.tz*u, dir*a.tx, dir*a.tz, a.halfWidth, ground, 5.2));
      }
    }
    add('Yost', passage(YOST.gate, 1284, 0, -1, YOST.half, ground, 4.18));
    add('Yost', passage(YOST.gate, 1390, 0, 1, YOST.half, ground, 4.18));
    add('Yost', passage(633, YOST.state, 1, 0, YOST.stateHalf, ground, 4.37));
    add('Crisler', passage(CRISLER.north, 1561, 0, -1, CRISLER.half, ground, 4.55));
    add('Crisler', passage(CRISLER.south, 1685, 0, 1, CRISLER.half, ground, 4.55));

    this.page = {
      id: 'inside', name: 'Open doors', many: 'places',
      guide: 'Step inside each building. Look for the open door on the map.',
      entries: []
    };
    for (const site of this.sites.values()) {
      const door = site.doors[0];
      if (!door) {
        this.sites.delete(site.key);
        this.byLandmark.delete(site.id);
        continue;
      }
      const { id, label, name, hint } = site;
      const { x, z } = door;
      this.page.entries.push({ id: 'inside.' + id, name, label, icon: 'in-' + id, x, z, hint, fact: site.detail });
    }
  }

  inside({ x, y, z }) {
    const sp = this.walk.roomAt(x, y, z)?.shop.sp;
    if (sp) return this.sites.get(sp.buildingAt ? sp.buildingAt(x) : sp.key);
    const a = this.walk.arcade;
    if (a && y >= a.floor - .4 && y < a.ceil && a.tileTop(x, z) > -Infinity) return this.sites.get('Nickels');
    if (arenaSurface(x, z, y) && y > (x > 500 ? YOST.level - 1 : CRISLER.level - 5))
      return this.sites.get(x > 500 ? 'Yost' : 'Crisler');
  }

  // A sight line can go through open doors, windows and the entire
  // arcade without hitting a wall. Intersect the opening first, or
  // accept the facade beside it if the ray actually landed there.
  sight(eye, direction, point, wall) {
    const limit = eye.distanceTo(point);
    let nearest = Math.min(120, limit + 2), found;
    for (const { site, door: d } of this.doors) {
      const angle = -direction.x*d.nx - direction.z*d.nz;
      if (angle < .23) continue;
      const t = ((eye.x - d.x)*d.nx + (eye.z - d.z)*d.nz) / angle;
      // The museum's name is on a canopy two metres out over the
      // plaza. Test that surface at its own depth, even at an angle.
      if (d.canopy) {
        const { depth, bottom, height, width } = d.canopy;
        const at = t - depth / angle;
        const y = eye.y + at*direction.y - d.y;
        const u = (eye.x + at*direction.x - d.x)*d.nz - (eye.z + at*direction.z - d.z)*d.nx;
        if (at >= 3 && at <= Math.min(nearest, limit + .65) && y >= bottom - .12 &&
            y <= bottom + height + .12 && Math.abs(u) <= width / 2 + .12) {
          nearest = at;
          found = site;
          continue;
        }
      }
      if (t < 3 || t > nearest) continue;
      const y = eye.y + direction.y*t - d.y;
      const u = (eye.x + t*direction.x - d.x)*d.nz - (eye.z + t*direction.z - d.z)*d.nx;
      const gap = Math.abs(u) - d.halfWidth;
      if (y < 0 || y > d.height + Math.min(12, t * .3) || gap > Math.min(12, t * .25 + 2)) continue;
      // A transom or sign above the lintel can be backed by clear
      // glass all the way to the other side of the lobby (UMMA).
      const entry = gap <= .4 && y <= d.height + 1.5;
      if (entry ? limit < t - .65 : !wall || Math.abs(t - limit) > 2) continue;
      nearest = t;
      found = site;
    }
    // Project onto open space. When the ray actually hit a column
    // or trim in front of the sill, probe that nearer surface.
    if (found && nearest < limit) point.copy(eye).addScaledVector(direction, nearest);
    return found;
  }

  // On the approach, prefer the entrance in front of the player. Side
  // streets and people on the wrong side of a wall shouldn't see a hint.
  nearby(p, heading) {
    if (this.inside(p)) return;
    const fx = Math.sin(heading), fz = Math.cos(heading);
    let nearest = 27, result;
    for (const { site, door } of this.doors) {
      const x = p.x - door.x, z = p.z - door.z;
      const d2 = x*x + z*z;
      if (d2 > 26*26 || Math.abs(door.y - p.y) > 4) continue;
      const front = x*door.nx + z*door.nz;
      if (front < -.15 || Math.abs(x*door.nz - z*door.nx) > front*1.25 + door.halfWidth + 2) continue;
      const d = Math.sqrt(d2);
      if (d > 8 && x*fx + z*fz > -.18*d) continue;
      if (d < nearest) { result = site; nearest = d; }
    }
    return result;
  }
}

// Wait until past the sill, including at a second door or the far end
// of Nickels. A flyer, a glance through a window and a covered sidewalk
// don't count. Drive-throughs count on the ice and the court.
export class InteriorVisits {
  constructor(guide, book) {
    this.guide = guide;
    this.book = book;
    this.reset();
  }
  reset() {
    this.site = null;
    this.time = 0;
  }
  update(dt, cm) {
    const mode = cm.activeMode;
    const p = cm.getActiveEntity();
    if ((mode !== 'person' && mode !== 'dog' && mode !== 'car') || p.grounded === false || p.onBus) return this.reset();
    const site = this.guide.inside(p.position);
    if (!site || (mode === 'car' && !['Crisler','Yost','Nickels'].includes(site.key))) return this.reset();
    if (this.site !== site) { this.site = site; this.time = 0; }
    const stamp = 'inside.' + site.id;
    if (this.book.marks.has(stamp)) return;
    for (const door of site.doors) {
      const dx = p.position.x - door.x, dz = p.position.z - door.z;
      if (Math.abs(dx*door.nz - dz*door.nx) <= door.halfWidth + .4 &&
          Math.abs(dx*door.nx + dz*door.nz) < .85) return this.reset();
    }
    this.time += Math.min(dt, .1);
    if (this.time >= .45) this.book.stamp(stamp, mode);
  }
}
