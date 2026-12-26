// A half-metre grid shared by the lamps of nearby vehicles. Sample it at
// the world position of the visible surface. RGB is linear light and A
// is the road height under that light, in quarter metres relative to the
// camera. A vehicle on the bridge must not light the street underneath.
function ease(lo, hi, v) {
  const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

export function roadLightGrid(n, clustered) {
  const data = new Uint8Array(n * n * 4);
  const width = n / 2,
    r = width / 2;
  let x0, z0, y0;

  function cast(v, spec, front, gain) {
    const start = front ? spec.zFront : spec.zRear;
    const sn = v._sinY,
      cs = v._cosY;
    const reach = front ? Math.max(3, Math.min(16, (v.gap ?? Infinity) + 1.2)) : 5;
    const light = front ? spec.headlight : spec.taillight;
    const separation = light?.[0] ?? (v.bus ? 1.05 : 0.65);
    const spread = front ? separation + 0.33 * reach : separation + 2;
    const x = v.x - x0,
      z = v.z - z0;
    // Bound just this pool, not the whole street. A lamp in a traffic
    // queue stops at the back of the vehicle ahead.
    const half = reach * 0.5,
      mid = start + (front ? half : -half);
    const u = x + mid * sn,
      w = z + mid * cs;
    const ex = Math.abs(half * sn) + Math.abs(spread * cs);
    const ez = Math.abs(half * cs) + Math.abs(spread * sn);
    const left = Math.max(0, Math.floor((u - ex) * 2)),
      right = Math.min(n, Math.ceil((u + ex) * 2));
    const low = Math.max(0, Math.floor((w - ez) * 2)),
      high = Math.min(n, Math.ceil((w + ez) * 2));
    const brake = v._braking ? 1 : 0.19;
    for (let j = low; j < high; j++) {
      const dz = (j + 0.5) * 0.5 - z;
      for (let i = left; i < right; i++) {
        const dx = (i + 0.5) * 0.5 - x;
        const along = dx * sn + dz * cs,
          side = dx * cs - dz * sn;
        const d = front ? along - start : start - along;
        if (d < 0 || d >= reach) continue;
        let red, green, blue;
        if (front) {
          const offset = Math.abs(side) - Math.max(0, separation - 0.06 * d);
          const shape = 1 - ease(0.02, 0.49 + 0.335 * d, Math.abs(offset));
          const pool = (gain * shape * ease(0.12, 1.8, d) * (1 - ease(0.48 * reach, reach, d))) / (1 + d * d * 0.014);
          red = pool;
          green = pool * 0.94;
          blue = pool * 0.86;
        } else {
          const offset = Math.abs(side) - separation;
          const centre = 1 + (offset * offset) / (0.29 + d * 0.44) + d * d * 0.123;
          const pool = (gain * ease(0.02, 0.68, d) * (1 - ease(3, reach, d))) / (centre * centre);
          const signal = v._signals & (side > 0 ? 1 : 2) ? 1 : 0;
          red = pool * (brake + signal * 0.64);
          green = pool * (brake * 0.014 + signal * 0.27);
          blue = pool * (brake * 0.005 + signal * 0.016);
        }
        const k = 4 * (i + j * n);
        const road = 128 + Math.round(4 * (v._gy - y0 + along * v._tp - side * v._tr));
        // At a grade separation keep the contribution on the level
        // nearest the viewer. On the same road, add overlapping lamps.
        if (data[k + 3] && Math.abs(data[k + 3] - road) > 6) {
          if (Math.abs(data[k + 3] - 128) <= Math.abs(road - 128)) continue;
          data[k] = data[k + 1] = data[k + 2] = 0;
        }
        data[k] = Math.min(255, Math.round(data[k] + red));
        data[k + 1] = Math.min(255, Math.round(data[k + 1] + green));
        data[k + 2] = Math.min(255, Math.round(data[k + 2] + blue));
        data[k + 3] = road;
      }
    }
  }

  function update(traffic, eye, origin) {
    if (!traffic?.vehicles.length || traffic.power <= 0.001) return false;
    // Whole texels in world space, so small head movements don't make
    // the borders crawl on the asphalt.
    x0 = Math.floor(eye.x * 2) * 0.5 - r;
    z0 = Math.floor(eye.z * 2) * 0.5 - r;
    y0 = Math.round(eye.y);
    origin.set(x0, y0, z0);
    let used = false;
    for (const v of traffic.vehicles) {
      const spec = v._lampSpec;
      if (!spec || v.air || v.onTrail || v.curb || Math.abs(v._gy - y0) > 20) continue;
      const range = Math.sqrt(v._camDistSq);
      const gain = Math.min(1, traffic.power) * (1 - ease(0.62 * r, r, range));
      if (gain <= 0.001) continue;
      const front = !clustered && spec.headlight;
      const rear = !v.tr && (v.bus || spec.taillight);
      if (!front && !rear) continue;
      if (!used) {
        data.fill(0);
        used = true;
      }
      if (front) cast(v, spec, true, gain * (v.bus ? 182 : v.moto ? 82 : 131));
      if (rear) cast(v, spec, false, gain * (v.moto ? 122 : 209));
    }
    return used;
  }
  return { data, width, update };
}
