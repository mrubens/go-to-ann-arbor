// Discs come down among trees, so the usual place over the shoulder can
// be behind a trunk or inside a spruce. Keep a clear view of the player
// or disc by moving closer in or over to the other shoulder.
const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));

// How much a tree covers the line from a to b: all of it for a trunk or
// spruce boughs, part of it for the thinner crown of a small tree.
export function covers(t,a,b,room=.3) {
  const dx = b.x-a.x, dz = b.z-a.z, len2 = dx*dx+dz*dz;
  const f = len2 ? clamp(((t.x-a.x)*dx+(t.z-a.z)*dz)/len2,0,1) : 0;
  const d = Math.hypot(a.x+dx*f-t.x,a.z+dz*f-t.z);
  const h = a.y+(b.y-a.y)*f-t.g;
  if (h > t.height) return 0;
  if (d < t.trunk*1.1+room) return 1;
  if (t.evergreen) return h > .5 && d < .27*(t.height-h)+room ? 1 : 0;
  return h > t.height*.3 && d < Math.max(1.2,t.height*.22) ? .4 : 0;
}

// Distance back, distance to the right and extra height, best view first.
export const AIM_VIEWS = [[1,1,0],[.72,1,0],[1,-1,0],[.72,-1,0],[.8,.35,.75],[.5,.9,.1],[.5,-.9,.1],[1.25,0,1.5],[.2,.9,.35],[.2,-.9,.35]];
export const FLIGHT_VIEWS = [[1,1,0],[.6,1,0],[1,-1,0],[.6,-1,0],[.8,0,.9],[.4,.6,.2],[.3,1.6,.2],[.3,-1.6,.2]];

export class ClearView {
  constructor() { this.reset(); }
  reset() { this.index = 0; }
  // `place(view)` gives the camera's point and `marks` what it must see,
  // each with a weight. The current view needs less room than a new one,
  // so a trunk at the edge of the picture can't flip it back and forth.
  choose(views,trees,place,marks) {
    if (this.index >= views.length) this.index = 0;
    const cost = (i,room) => {
      const at = place(views[i]);
      let n = 0;
      for (const t of trees) for (const [mark,weight] of marks) n += weight*covers(t,at,mark,room);
      return n;
    };
    let best = this.index, least = cost(best,.3);
    if (least) for (let i=0;i<views.length;i++) {
      const n = i === this.index ? least : cost(i,.45);
      if (n < least) { best = i; least = n; }
    }
    this.index = best;
    return views[best];
  }
}
