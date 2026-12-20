// The windows are opaque reflective body panels. Intersect the same
// view ray as the headrests, in metres in the car's frame. A driver mesh
// behind that glass would be invisible. +X is the left seat, +Z the nose.
import { abs, dot, fract, length, max, mix, smoothstep, step, vec2, vec3, vec4 } from 'three/tsl';

export function trafficDriver(p, ray, { eye, wheel }, plate, onDuty, day, detail) {
  // Preserve a driver's appearance as the traffic renderer repacks slots.
  const seed = fract(plate.add(1).mul(.618034));
  const skin = mix(vec3(.036,.017,.012), vec3(.23,.132,.078), seed);
  const coat = mix(mix(vec3(.014,.039,.062),vec3(.086,.028,.019),
    fract(plate.mul(.374))), vec3(.008,.016,.032), onDuty);
  const hair = mix(vec3(.006,.004,.004),vec3(.063,.041,.022),fract(plate.mul(.271)));
  const centre = vec3(eye.x, eye.y-.062, eye.z+.012);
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
  const head = oval(vec3(0),vec3(.097,.134,.116));
  const n = head.n;
  const neck = oval(vec3(0,-.135,-.027),vec3(.061,.063,.06));
  const shoulders = oval(vec3(0,-.297,-.037),vec3(.244,.153,.152));
  const across = abs(n.x), front = smoothstep(.11,.62,n.z);
  // A hairline with temples, short sides and an occasional long cut.
  const line = n.y.sub(n.z.mul(.47)).add(.023).add(seed.mul(.17))
    .add(smoothstep(.55,.81,across).mul(.26)).add(n.x.mul(seed.sub(.45)).mul(.21));
  const locks = smoothstep(-.055,.045,line);
  const light = n.z.mul(.38).add(n.y.mul(.15)).add(n.x.mul(.115)).add(.44).max(.12);
  const socket = vec2(across.sub(.325),n.y.sub(.072));
  const brow = socket.y.sub(.128).add(socket.x.mul(socket.x).mul(1.42));
  const brows = smoothstep(.042,.009,abs(brow)).mul(smoothstep(.245,.125,abs(socket.x)));
  const lids = smoothstep(1.1,.36,length(socket.mul(vec2(6.1,17))));
  const lips = smoothstep(.032,.008,abs(n.y.add(.445).sub(across.mul(.048)))).mul(smoothstep(.26,.11,across));
  const bridge = smoothstep(.15,.01,abs(n.x.add(.046))).mul(smoothstep(.43,0,abs(n.y.add(.15))));
  const jaw = smoothstep(-.91,-.43,n.y).mul(.29).add(.71);
  const shade = brows.mul(.49).add(lids.mul(.39)).add(lips.mul(.44));
  let face = skin.mul(light).mul(jaw).mul(bridge.mul(.34).sub(shade).mul(front).add(1));
  if (detail) {
    const sclera = smoothstep(.96,.28,length(socket.mul(vec2(6.9,23))));
    const iris = smoothstep(.076,.036,length(socket));
    const gaze = mix(vec3(.16,.139,.119),vec3(.007,.006,.005),iris);
    face = mix(face,gaze,sclera.mul(front));
  }
  let body = mix(coat.mul(shoulders.n.y.mul(.4).add(.66)),skin.mul(.29),neck.mask);
  let silhouette = max(head.mask,max(neck.mask,shoulders.mask));
  if (detail) {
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
    const ring = smoothstep(.025,.012,abs(length(rim).sub(wheel.r))).mul(step(0,t)).mul(step(0,ray.z.negate()));
    body = mix(body,vec3(.006,.007,.011),ring);
    silhouette = max(silhouette,ring);
    const towardWheel = smoothstep(.65,-.18,ray.z);
    for (const side of [-1,1]) {
      const arm = oval(vec3(side*.195,wheel.y-eye.y+.033,.243),vec3(.054,.06,.238));
      const hand = oval(vec3(side*wheel.r,wheel.y-eye.y+.079,wheel.z-eye.z-.02),vec3(.039,.05,.037));
      const sleeve = arm.mask.mul(towardWheel), grip = hand.mask.mul(towardWheel);
      body = mix(body,coat.mul(arm.n.y.mul(.23).add(.7)),sleeve);
      const fingers = smoothstep(.78,.995,fract(hand.n.y.mul(2.3))).mul(.11);
      body = mix(body,skin.mul(hand.n.y.mul(.16).add(.41).sub(fingers)),grip);
      silhouette = max(silhouette,max(sleeve,grip));
    }
  }
  return vec4(body.mul(day.mul(.94).add(.06)),silhouette);
}
