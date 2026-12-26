// Extra sections for the nearby skinned body. Stay on the same bones,
// including at the waistband where the spine turns against the pelvis.
import * as THREE from 'three/webgpu';

const roll = (a, u) => .56 * Math.sin(a * 4 + u) + .44 * Math.sin(a * 7 - u * 1.7);

export function trouserFold(y, side, a) {
  const knee = Math.exp(-(((y - .49) / .1) ** 2));
  const ankle = Math.exp(-(((y - .17) / .076) ** 2));
  const slack = .0028 + knee * .005 + ankle * .006;
  return .002 + (knee + ankle) * .003 + slack * roll(side * a, y * 58);
}

// Each half wraps from the outseam to the shared front and back seams.
// As the seat narrows let the two inner edges meet under the stride,
// then continue down into the ordinary round thigh sections.
export function trouserRise(n, side, pelvis, thigh) {
  const arc = Math.round(n * .36);
  return [
    // y, half width, front, back, seam inset, thigh weight
    [.995, .137, .076, .079, 0, 0],
    [.947, .153, .088, .094, 0, 0],
    [.917, .162, .092, .100, .01, .10],
    [.878, .169, .092, .106, .06, .32],
    [.848, .171, .091, .101, .18, .58],
    [.815, .171, .087, .091, .60, .78]
  ].map(([y, width, front, back, inset, w]) => {
    const outline = f => Array.from({ length: n }, (_, j) => {
      const i = side > 0 ? j : (n * 1.5 - j) % n;
      const k = Math.min(i, n - i);
      const rear = back + .003 * f;
      if (k >= arc) {
        const t = (i - arc) / (n - 2 * arc);
        return new THREE.Vector3(0, y, (front - (front + rear) * t) * (1 - inset));
      }
      const t = k / arc, angle = t * Math.PI / 2;
      const x = side * (width + .005 * f) * Math.cos(angle) ** .92;
      const z = (i < n / 2 ? front : -rear) * Math.sin(angle) ** .91 * (1 - inset * t ** 4);
      return new THREE.Vector3(x, y, z);
    });
    return { pts: outline(0), ptsF: outline(1), axis: new THREE.Vector3(0, y, 0), skin: [pelvis, thigh, w], rise: true };
  });
}

export function sleeveFold(d, side, a) {
  const bend = Math.exp(-(((d - .304) / .078) ** 2));
  const gather = Math.exp(-(((d - .445) / .078) ** 2));
  const r = .006 + (.0035 + (bend + gather) * .006) * roll(side * a, d * 71 + 1);
  return d < .502 ? r : .001;
}

export function jacketFold(y, a) {
  if (y < .94 || y > 1.475) return 0;
  const gather = Math.exp(-(((y - 1.04) / .14) ** 2));
  const ripple = .0024 * Math.cos(a * 11 + y * 11) + .0035 * roll(a, y * 18);
  return .009 + .003 * Math.sin(y * 66) + ripple * (.62 + gather);
}

// From the neck lining up and over the rolled collar, then out onto
// the shoulders. The second shape folds down into a hood at the back.
export function addCollar(builder, part, ring, skinAt, close) {
  const sections = [
    // height, width, front, back, rise at nape, hood width, hood back, hood drop
    [1.488, .054, .042, .054, .009, .001, .004, .00],
    [1.505, .066, .066, .072, .020, .004, .026, .00],
    [1.510, .078, .076, .082, .023, .019, .036, .004],
    [1.507, .085, .078, .086, .022, .038, .052, .013],
    [1.487, .09, .075, .090, .016, .049, .087, .074],
    [1.472, .108, .073, .087, .009, .025, .083, .139],
    [1.455, .120, .057, .069, 0, -.006, .044, .158],
    [1.448, .108, .053, .056, 0, -.068, .013, .132]
  ];
  const rows = sections.filter((s, i) => close || ![1, 3, 6].includes(i)).map(([y, rx, front, back, rise, dx, dz, drop]) => {
    const outline = (f, hood) => {
      const n = close ? 24 : 12;
      const points = ring(y, rx, front, back, -.016, n, 2.35);
      return points.map((p, i) => {
        const a = i * Math.PI * 2 / n;
        const rear = .5 - .5 * Math.sin(a);
        const fold = hood * Math.max(0, rear - .18) * 1.22;
        p.x *= f ? .88 : 1;
        p.z *= f ? .9 : 1;
        p.x += Math.cos(a) * dx * Math.min(1, fold * 2);
        p.z -= fold * dz * (.93 + .095 * Math.cos(8 * a + y * 59));
        p.y += rise * (rear * 1.7 - .7) - drop * fold ** 1.6;
        return p;
      });
    };
    return { pts: outline(false, 0), ptsF: outline(true, 0), ptsH: outline(false, 1),
      skin: skinAt(Math.min(1.51, y)), axis: new THREE.Vector3(0, y, -.016) };
  });
  builder.loft(rows, part);
}

// Two padded straps continue from the back over the shoulder and
// around the ribs to the base of the bag. Orient the long side across
// the webbing, gradually turning the narrow end in along the flank.
export function addStraps(builder, part, skinAt, close) {
  const path = [
    [.095, 1.37, -.17, .019, .008, 0],
    [.101, 1.427, -.138, .022, .011, 0],
    [.107, 1.481, -.094, .025, .012, 0],
    [.108, 1.499, -.046, .026, .012, 0],
    [.106, 1.502, -.006, .026, .012, 0],
    [.099, 1.47, .059, .026, .012, 0],
    [.092, 1.408, .103, .026, .013, 0],
    [.095, 1.332, .123, .025, .012, 0],
    [.105, 1.263, .123, .024, .012, .04],
    [.122, 1.21, .11, .019, .010, .11],
    [.14, 1.189, .094, .019, .008, .25],
    [.16, 1.17, .052, .014, .005, .75],
    [.17, 1.149, -.015, .013, .004, 1.14],
    [.154, 1.128, -.085, .012, .004, 1.41],
    [.103, 1.119, -.157, .012, .005, 1.52]
  ].filter((s, i) => close || ![1, 3, 8, 10, 11, 13].includes(i));
  for (const side of [1, -1]) {
    const points = (female) => path.map(([x, y, z]) => new THREE.Vector3(
      side * x * (female ? .899 : 1), y - (female ? .006 : 0),
      z * (female ? .928 : 1) + (female && z > 0 ? .010 * Math.exp(-(((y - 1.33) / .055) ** 2)) : 0)
    ));
    const m = points(false), f = points(true);
    const rows = path.map(([, y, , width, depth, twist], i) => {
      const section = points => {
        const t = points[Math.min(i + 1, path.length - 1)].clone().sub(points[Math.max(i - 1, 0)]).normalize();
        const u = new THREE.Vector3(Math.cos(twist), -side * Math.sin(twist), points[i].z > .04 ? -.35 * side : 0);
        const v = new THREE.Vector3().crossVectors(t, u).normalize();
        u.crossVectors(v, t);
        const n = close ? 8 : 4;
        return Array.from({ length: n }, (_, j) => {
          const a = (j + .5) * Math.PI * 2 / n;
          const corner = t => Math.sign(t) * Math.sqrt(Math.abs(t));
          return points[i].clone().addScaledVector(u, width * corner(Math.cos(a))).addScaledVector(v, depth * corner(Math.sin(a)));
        });
      };
      return { pts: section(m), ptsF: section(f), skin: skinAt(y), axis: new THREE.Vector3(0, y, -.01) };
    });
    builder.loft(rows, part);
  }
}
