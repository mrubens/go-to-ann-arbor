import { LANDMARKS, nearestRoads, parkLandmarkAt } from './city-config.js';
import { travelMode } from './passport-book.js';

export const parks = {
  id:'parks', name:'Park days', one:'park', many:'parks', guide:'Explore inside each park for a few steps.',
  entries:[
    ['allmendinger', 'roundabout', 'Look for the low roundabout under the trees off Hutchins.'],
    ['burnspark', 'tennis', 'The warming hut faces Wells. Look for the tennis courts off Baldwin.'],
    ['buhr', 'skate', 'Look for the covered ice rink next to a summer pool.'],
    ['gallup', 'kayak', 'Follow the Huron to the canoe livery and the pedal boats.'],
    ['bandemer', 'basket', 'There are nine baskets north of the dirt jumps.'],
    ['doyle', 'reeds', 'Find eighteen baskets and a stretch of Mallets Creek.']
  ].map(([key,icon,hint]) => {
    const {name,x,z} = LANDMARKS.find(p => p.id===key);
    return {id:'park.'+key, name, label:name.replace(/ Park$/,''), icon, hint, x, z};
  })
};

// A moving visit, never an aerial tour, an arrival pin or a car left
// behind. Reset the start of an outing on a discontinuous movement.
export class ParkVisits {
  constructor(book) { this.book = book; this.reset(); }
  reset() {
    this.mode = this.id = null;
    this.wait = this.duration = this.distance = 0;
  }
  activity(x, z, mode) {
    const park = parkLandmarkAt(x,z);
    if (park) this.book.stamp('park.'+park.id,mode);
  }
  update(dt, cm) {
    if ((this.wait += dt) < .1) return;
    dt = this.wait;
    this.wait = 0;
    const p = cm.getActiveEntity(), {x,z} = p.position;
    const mode = travelMode(cm);
    const park = mode !== 'helicopter' && !p.airborne && !p.jumping && !p.fallen && !p.chute && parkLandmarkAt(x,z);
    if (!park) { this.id = null; return; }
    const id = 'park.' + park.id;
    if (this.book.marks.has(id)) { this.id = null; return; }
    const step = Math.hypot(x-this.x,z-this.z);
    this.x = x; this.z = z;
    if (id !== this.id || mode !== this.mode || dt > .5 || step > 2+dt*50) {
      this.id = id; this.mode = mode;
      this.duration = this.distance = 0;
      return;
    }
    this.duration += dt;
    this.distance += step;
    if (this.duration < 2 || this.distance < 3) return;
    // Some city boundaries extend into the pavement. Do not count a
    // through street next to the park. Paths and river crossings count.
    if (mode !== 'kayak' && nearestRoads(x,z,14).some(r=>r.dist < r.road.w*.5)) {
      this.id = null;
      return;
    }
    this.book.stamp(id,mode);
  }
}
