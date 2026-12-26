// The windows are opaque reflective body panels. Intersect the same
// view ray as the headrests, in metres in the car's frame. A driver mesh
// behind that glass would be invisible. +X is the left seat, +Z the nose.
import { abs, dot, fract, length, max, mix, smoothstep, step, time, vec2, vec3, vec4 } from 'three/tsl';

// The wheel is tilted and set further from the seat in a truck. Place
// the palm on the rim itself and span the two sleeves to a bent elbow.
export function drivingArm({ eye, wheel }, side) {
  const rise = wheel.r * .37;
  return {
    shoulder: [side * .179, -.261, -.032],
    elbow: [side * .239, -.438, .134],
    hand: [side * Math.sqrt(wheel.r ** 2 - rise ** 2), wheel.y-eye.y + rise*Math.cos(wheel.tilt),
      wheel.z-eye.z + rise*Math.sin(wheel.tilt)]
  };
}

export function trafficDriver(p, ray, layout, plate, onDuty, day, detail) {
  const { eye, wheel } = layout;
  // Preserve a driver's appearance as the traffic renderer repacks slots.
  const seed = fract(plate.add(1).mul(.618034));
  const skin = mix(vec3(.036,.017,.012), vec3(.23,.132,.078), seed);
  const coat = mix(mix(vec3(.014,.039,.062),vec3(.086,.028,.019),
    fract(plate.mul(.374))), vec3(.008,.016,.032), onDuty);
  const hair = mix(vec3(.006,.004,.004),vec3(.063,.041,.022),fract(plate.mul(.271)));
  const centre = vec3(eye.x, eye.y, eye.z);
  const origin = p.sub(centre);
  // Closest point of the ray to a unit sphere in each part's local frame.
  // The same coordinates give a soft contour and a simple surface normal.
  const oval = (at, size) => {
    const o = origin.sub(at).div(size), v = ray.div(size);
    const t = dot(o,v).negate().div(dot(v,v)).max(0);
    const q = o.add(v.mul(t));
    const d = dot(q,q);
    return { mask:smoothstep(1.13,.87,d), n:q.sub(v.normalize().mul(d.oneMinus().max(0).sqrt())) };
  };
  const head = oval(vec3(0,-.017,.008),vec3(.096,.128,.111));
  let n = head.n;
  // A short glance into a mirror. The head turns about its own centre,
  // inside a stationary silhouette, so the neck stays at the collar.
  if (detail) {
    const beat = fract(time.mul(seed.mul(.023).add(.076)).add(seed));
    const glance = smoothstep(.104,.013,abs(beat.sub(.73)));
    const angle = glance.mul(mix(-.31,.255,step(.42,seed)));
    n = vec3(n.x.sub(n.z.mul(angle)), n.y.sub(glance.mul(n.z).mul(.052)), n.z.add(n.x.mul(angle))).normalize();
  }
  const neck = oval(vec3(0,-.144,-.027),vec3(.064,.102,.064));
  const shoulders = oval(vec3(0,-.294,-.027),vec3(.248,.132,.145));
  const torso = oval(vec3(0,-.502,.013),vec3(.208,.32,.165));
  const across = abs(n.x), front = smoothstep(.11,.62,n.z);
  // A hairline with temples, short sides and an occasional long cut.
  const line = n.y.sub(n.z.mul(.47)).add(.023).add(seed.mul(.17))
    .add(smoothstep(.55,.81,across).mul(.26)).add(n.x.mul(seed.sub(.45)).mul(.21));
  const locks = smoothstep(-.055,.045,line);
  const light = n.z.mul(.38).add(n.y.mul(.15)).add(n.x.mul(.115)).add(.44).max(.12);
  const socket = vec2(across.sub(.325),n.y.sub(.072));
  const brow = socket.y.sub(.128).add(socket.x.mul(socket.x).mul(1.42));
  const brows = smoothstep(.062,.012,abs(brow)).mul(smoothstep(.25,.118,abs(socket.x)));
  const lids = smoothstep(1.1,.36,length(socket.mul(vec2(6.1,17))));
  const lips = smoothstep(.032,.008,abs(n.y.add(.445).sub(across.mul(.048)))).mul(smoothstep(.26,.11,across));
  const bridge = smoothstep(.15,.01,abs(n.x.add(.046))).mul(smoothstep(.43,0,abs(n.y.add(.15))));
  const jaw = smoothstep(-.91,-.43,n.y).mul(.29).add(.71);
  const hollows = smoothstep(1.2,.09,length(socket.mul(vec2(3.15,5.1))));
  const nose = smoothstep(.126,.012,abs(across.sub(.095))).mul(smoothstep(.086,0,abs(n.y.add(.237))));
  const shade = brows.mul(.51).add(lids.mul(.25)).add(hollows.mul(.26)).add(lips.mul(.44)).add(nose.mul(.38));
  let face = skin.mul(light).mul(jaw).mul(bridge.mul(.34).sub(shade).mul(front).add(1));
  if (detail) {
    const sclera = smoothstep(.96,.28,length(socket.mul(vec2(6.9,23))));
    const iris = smoothstep(.076,.036,length(socket));
    const gaze = mix(skin.mul(.61).add(vec3(.034,.038,.044)),vec3(.007,.006,.005),iris);
    const open = smoothstep(.005,.019,abs(fract(time.mul(seed.mul(.09).add(.162)).add(seed)).sub(.5)));
    face = mix(face,gaze,sclera.mul(front).mul(open));
  }
  const shirt = mix(torso.n.y.mul(.18).add(.44),shoulders.n.y.mul(.29).add(.67),shoulders.mask);
  let body = mix(coat.mul(shirt),skin.mul(.38),neck.mask);
  let silhouette = max(head.mask,max(neck.mask,max(shoulders.mask,torso.mask)));
  if (detail) {
    const chest = torso.n.mul(vec3(.208,.32,.165)).add(vec3(0,-.502,.013));
    const top = shoulders.n.mul(vec3(.248,.132,.145)).add(vec3(0,-.294,-.027));
    const cloth = mix(chest,top,shoulders.mask);
    // The belt crosses from the outer shoulder to the inner hip.
    const belt = abs(cloth.x.sub(cloth.y.mul(.66)).sub(.317));
    body = mix(body,vec3(.008,.009,.012),smoothstep(.036,.019,belt).mul(smoothstep(-.06,.044,cloth.z)));
    const long = oval(vec3(0,-.11,-.07),vec3(.117,.211,.082));
    const lock = long.mask.mul(step(.63,fract(plate.mul(.33))));
    body = mix(body,hair.mul(.64),lock);
    silhouette = max(silhouette,lock);
  }
  body = mix(body,mix(face,hair.mul(light),locks),head.mask);
  if (detail) {
    // A raked wheel and the driver's arms. The plane of the rim is
    // shared with the first-person cockpit, including the pickup rake.
    const sn = Math.sin(wheel.tilt), cs = Math.cos(wheel.tilt);
    const normal = vec3(0,-sn,cs), o = p.sub(vec3(wheel.x,wheel.y,wheel.z));
    const t = dot(o,normal).div(dot(ray,normal).negate().max(.01));
    const rim = o.add(ray.mul(t));
    const radius = length(rim);
    const ring = smoothstep(.024,.012,abs(radius.sub(wheel.r)));
    const hub = smoothstep(.084,.066,radius);
    const spokes = smoothstep(.034,.018,abs(rim.y.add(.018))).mul(smoothstep(wheel.r+.006,wheel.r,radius));
    const column = max(max(ring,spokes),hub).mul(step(0,t)).mul(step(0,ray.z.negate()));
    body = mix(body,vec3(.006,.007,.011).add(hub.mul(.009)),column);
    silhouette = max(silhouette,column);
    // Closest point on a segment projected perpendicular to the ray.
    // This stays connected at the elbow, including through the side glass.
    const sleeveAt = (start,end,r) => {
      const base = origin.sub(start), dir = end.sub(start);
      const v = dir.sub(ray.mul(dot(dir,ray)));
      const along = dot(base,v).div(dot(v,v).max(.00001)).clamp();
      const delta = base.sub(dir.mul(along));
      const perp = delta.sub(ray.mul(dot(delta,ray)));
      return smoothstep(r+.007,r-.007,length(perp));
    };
    for (const side of [-1,1]) {
      const a = drivingArm(layout,side);
      const shoulder = vec3(...a.shoulder), elbow = vec3(...a.elbow), fingersAt = vec3(...a.hand);
      const hand = oval(fingersAt,vec3(.044,.052,.045));
      const visible = smoothstep(.65,-.18,ray.z).mul(smoothstep(.87,.38,ray.x.mul(side)));
      const upper = sleeveAt(shoulder,elbow,.064);
      const lower = sleeveAt(elbow,fingersAt,.05);
      const sleeve = max(upper,lower).mul(visible), grip = hand.mask.mul(visible);
      body = mix(body,coat.mul(lower.mul(.19).add(.51)),sleeve);
      const fingers = smoothstep(.78,.995,fract(hand.n.y.mul(2.3))).mul(.11);
      body = mix(body,skin.mul(hand.n.y.mul(.16).add(.41).sub(fingers)),grip);
      silhouette = max(silhouette,max(sleeve,grip));
    }
  }
  return vec4(body.mul(day.mul(.94).add(.06)),silhouette);
}
