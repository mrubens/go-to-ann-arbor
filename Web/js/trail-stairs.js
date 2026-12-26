// The Arb's three flights and the path past the Barton power house.
// Each tread ends on the same line as the next one starts. Fanning
// them around bends leaves neither gaps nor a row of intersecting boxes.
import { LIFT } from './ground-lifts.js';
import { parkModel, timber, stone } from './park-model.js';

const cell = (i, j) => i * 100003 + j;
const width = 4;

function stations(path) {
  const line = [];
  let length = 0;
  for (let i = 2; i < path.length; i += 2) {
    const x = path[i],
      z = path[i + 1],
      a = line.at(-1);
    if (a) {
      const d = Math.hypot(x - a.x, z - a.z);
      if (d < 0.01) continue;
      length += d;
    }
    line.push({ x, z, s: length });
  }
  if (length < 1) return [];
  const n = Math.round(length / 0.35),
    half = path[1] * 0.5,
    raw = [],
    points = [];
  // Extend the tangents beyond the endpoints so filtering the
  // interior bends doesn't shorten the flight at either end.
  let k = 1;
  for (let i = -4; i <= n + 4; i++) {
    const s = (length * i) / n;
    while (k + 1 < line.length && line[k].s < s) k++;
    const a = line[k - 1],
      b = line[k],
      f = (s - a.s) / (b.s - a.s);
    raw.push({ x: a.x + f * (b.x - a.x), z: a.z + f * (b.z - a.z) });
  }
  for (let i = 0; i <= n; i++) {
    let x = 0,
      z = 0;
    for (let j = i; j <= i + 8; j++) {
      x += raw[j].x;
      z += raw[j].z;
    }
    points.push({ x: x / 9, z: z / 9 });
  }
  for (let i = 0; i <= n; i++) {
    const a = points[Math.max(0, i - 1)],
      p = points[i],
      b = points[Math.min(n, i + 1)];
    const dx = b.x - a.x,
      dz = b.z - a.z,
      l = half / Math.hypot(dx, dz);
    p.left = { x: p.x + dz * l, z: p.z - dx * l };
    p.right = { x: p.x - dz * l, z: p.z + dx * l };
  }
  return points;
}

// Where a flight meets a hillside obliquely, a full-width bottom
// tread needs a high drop on the low side. Continue the timber by
// one short row there, stopping against the slope.
function toeStep(row, neighbour, ground) {
  const dx = row.x - neighbour.x,
    dz = row.z - neighbour.z;
  const at = (f, s) => {
    const p = along(row.left, row.right, f);
    return ground(p.x + s * dx, p.z + s * dz);
  };
  // Stop one 16 cm riser below the full-width step.
  const height = Math.max(at(0, 0), at(1, 0), at(0, -1), at(1, -1)) - 0.16;
  if (height - at(0.5, 0) < 0.045) return;
  const limit = (f) => Math.max(at(f, 0), at(f, 1)) < height;
  if (!limit(0.5)) return;
  let l = 0,
    r = 1;
  while (l < 0.49 && !limit(l)) l += 0.01;
  while (r > 0.51 && !limit(r)) r -= 0.01;
  if (r - l < 0.38) return;
  const a = along(row.left, row.right, l),
    b = along(row.left, row.right, r);
  const move = (p) => ({ x: p.x + dx, z: p.z + dz });
  return { x: row.x + dx, z: row.z + dz, left: move(a), right: move(b), start: { ...row, left: a, right: b } };
}

function halfPlane(a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  return { x: a.x, z: a.z, nx: dz, nz: -dx };
}
function along(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
}

function flight(points, ground) {
  const steps = [];
  const first = toeStep(points[0], points[1], ground);
  const lastRow = toeStep(points.at(-1), points.at(-2), ground);
  if (first) points.unshift(first);
  if (lastRow) points.push(lastRow);
  for (let i = 1; i < points.length; i++) {
    const a = points[i].start || points[i - 1],
      b = points[i - 1].start || points[i];
    const corners = [a.left, a.right, b.right, b.left];
    const sides = corners.map((p, k) => halfPlane(p, corners[(k + 1) % 4]));
    let high = -Infinity,
      low = Infinity;
    for (let j = 0; j <= 4; j++) {
      const p = along(a.left, b.left, j * 0.25),
        q = along(a.right, b.right, j * 0.25);
      for (let k = 0; k <= 8; k++) {
        const { x, z } = along(p, q, k * 0.125),
          h = ground(x, z);
        high = Math.max(high, h);
        low = Math.min(low, h);
      }
    }
    const height = high + LIFT.lawn + 0.061;
    steps.push({ a, b, sides, height, floor: low - 0.048, tread: Math.hypot(b.x - a.x, b.z - a.z) });
  }
  // Share a local crest across adjacent treads. Keep every corner
  // clear of the turf without introducing a single high riser.
  const last = steps.length - 1;
  for (let i = 1; i <= last; i++) steps[i].height = Math.max(steps[i].height, steps[i - 1].height - 0.17);
  for (let i = last - 1; i >= 0; i--) steps[i].height = Math.max(steps[i].height, steps[i + 1].height - 0.17);
  for (let i = 0; i <= last; i++) {
    const t = steps[i],
      p = steps[Math.max(0, i - 1)],
      q = steps[Math.min(last, i + 1)];
    const downhill = p.height >= q.height;
    const from = downhill ? t.a : t.b,
      to = downhill ? t.b : t.a;
    // The gait solver measures a tread from its uphill edge.
    t.ox = from.x;
    t.oz = from.z;
    t.ux = (to.x - from.x) / t.tread;
    t.uz = (to.z - from.z) / t.tread;
    t.riser = Math.abs(p.height - q.height) / (p === t || q === t ? 1 : 2);
    t.y0 = Math.max(t.height, p.height, q.height);
    t.trail = true;
  }
  return steps;
}

export function planStairs(trails, ground) {
  const cells = new Map(),
    flights = [];
  let length = 0;
  for (const t of trails) {
    if (t[0] !== 4 || t.length < 6) continue;
    const points = stations(t);
    if (!points.length) continue;
    const steps = flight(points, ground);
    flights.push({ steps, barton: t[2] === -471 && t[3] === -3152 });
    length += steps.length;
    for (const step of steps) {
      // Include a bicycle tyre either side of the cell boundary.
      const pad = t[1] * 0.5 + 0.65,
        { x, z } = step.a;
      for (let i = Math.floor((x - pad) / width); i <= Math.floor((x + pad) / width); i++)
        for (let j = Math.floor((z - pad) / width); j <= Math.floor((z + pad) / width); j++) {
          const key = cell(i, j);
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(step);
        }
    }
  }
  const near = (x, z) => cells.get(cell(Math.floor(x / width), Math.floor(z / width)));
  function at(x, z) {
    const hits = near(x, z);
    if (!hits) return null;
    let best = null;
    next: for (const t of hits) {
      if (best && best.height >= t.height) continue;
      for (const p of t.sides) if ((x - p.x) * p.nx + (z - p.z) * p.nz < -1e-6) continue next;
      best = t;
    }
    return best;
  }
  // Clip the tyre diameter to all four edges of the tread. The
  // nearest point in the remaining interval touches the tyre first.
  function wheel(x, z, ux, uz, r) {
    const hits = near(x, z);
    let h = -Infinity;
    if (!hits) return h;
    next: for (const t of hits) {
      if (t.height <= h) continue;
      let lo = -r,
        hi = r;
      for (const p of t.sides) {
        const d = (x - p.x) * p.nx + (z - p.z) * p.nz,
          k = ux * p.nx + uz * p.nz;
        if (Math.abs(k) < 1e-9) {
          if (d < 0) continue next;
        } else if (k < 0) hi = Math.min(hi, -d / k);
        else lo = Math.max(lo, -d / k);
        if (lo > hi) continue next;
      }
      const d = Math.max(0, lo, -hi);
      h = Math.max(h, t.height + Math.sqrt(Math.max(0, r * r - d * d)) - r);
    }
    return h;
  }
  return { at, wheel, flights, length };
}

// In the Arb, short timbers retain compacted fines. Use concrete with
// a steel handrail beside the generating station. Sink both sides
// into the hillside, including where the ground falls away sideways.
const earth = [0x9d805c, 0x927657, 0x967d5e, 0x987c58];
const wood = [0x665039, 0x6a503b, 0x73563d, 0x624c37];
const stonework = [0x938c80, 0x938c7e, 0x8d877f, 0x958f84];

function tread(b, steps, i, concrete) {
  const { a, b: end, height, floor } = steps[i];
  const prev = steps[i - 1],
    next = steps[i + 1];
  const descending = (prev?.height ?? height) >= (next?.height ?? height);
  const start = descending ? a : end,
    finish = descending ? end : a;
  const point = (row, f, level) => {
    const { x, z } = along(row.left, row.right, f);
    return [x, level, z];
  };
  const edge = concrete ? 0.073 : 0.22;
  const lip = { left: along(finish.left, start.left, edge), right: along(finish.right, start.right, edge) };
  const fill = concrete ? stonework[i % 4] : earth[i % 4];
  const band = concrete ? 0xa09a90 : wood[i % 4],
    material = concrete ? stone : timber;
  const top = (a, c, l, r, tone, coat) =>
    b.face(point(a, l, height), point(a, r, height), point(c, r, height), point(c, l, height), tone, coat);
  const border = concrete ? 0 : 0.041;
  top(start, lip, border, 1 - border, fill, stone);
  top(lip, finish, 0, 1, band, material);
  if (border) {
    top(start, lip, 0, border, band, timber);
    top(start, lip, 1 - border, 1, band, timber);
  }
  for (const side of [0, 1]) {
    b.face(
      point(a, side, height),
      point(end, side, height),
      point(end, side, floor),
      point(a, side, floor),
      concrete ? 0x756e60 : 0x57412f,
      material
    );
  }
  // Emit only the exposed riser on a shared boundary.
  for (const [row, other] of [
    [a, prev],
    [end, next]
  ]) {
    if (other?.height > height) continue;
    // The partial bottom step covers only part of this face.
    const bottom = other?.a === row || other?.b === row ? other.height : floor;
    if (bottom >= height - 0.00001) continue;
    const line = (low, high, tone) =>
      b.face(point(row, 0, high), point(row, 1, high), point(row, 1, low), point(row, 0, low), tone, material);
    const join = Math.max(bottom, height - 0.022);
    if (join > bottom) line(bottom, join, concrete ? 0x776f61 : 0x594431);
    line(join, height, concrete ? 0x827d75 : 0x433426);
  }
  if (!concrete && i % 2 === 0) {
    // Stakes sit just beyond the timber, below the top tread.
    for (const side of [-0.019, 1.019]) {
      b.rod(point(finish, side, floor), point(finish, side, height - 0.021), 0.047, wood[(i + 1) % 4], timber, 5);
    }
  }
}

function handrail(b, steps) {
  const dark = 0x3a4647,
    steel = 0x626a6a;
  // Keep the open side free for passing and walking a dog.
  let previous;
  for (let i = 0; i <= 7; i++) {
    const t = steps[Math.round(((steps.length - 1) * i) / 7)],
      p = t.a.right;
    const at = (h) => [p.x, t.height + h, p.z];
    b.rod(at(-0.45), at(0.91), 0.032, dark, undefined, 7);
    b.rod(at(-0.012), at(0.049), 0.083, steel, undefined, 8);
    b.rod(at(0.006), at(0.114), 0.044, dark, undefined, 7);
    if (previous) {
      b.rod(previous(0.91), at(0.91), 0.036, steel, undefined, 9);
      b.rod(previous(0.46), at(0.46), 0.021, dark, undefined, 6);
    }
    previous = at;
  }
}

export function buildTrailStairs(group, trails, ground) {
  const { flights, length, at, wheel } = planStairs(trails, ground);
  const site = parkModel(group, [], 'TrailSteps', 8);
  let vertices = 0;
  for (const { steps, barton } of flights) {
    for (let i = 0; i < steps.length; i++) tread(site.b, steps, i, barton);
    if (barton) handrail(site.b, steps);
    vertices += site.b.count;
    site.flush(barton ? 'Barton' : 'Arb', 230);
  }
  return { length, vertices, at, wheel };
}
