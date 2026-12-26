// Fold the blades along a footfall or wheel track. The roots map already
// follows the camera on a fixed world grid. Its two unused channels store
// the signed bend vector. Only repaint the pixels touched by recent steps.
export function lawnPressure(data, size, density) {
  const marks = Array.from({ length: 512 }, () => ({ life: 0 }));
  const planted = new WeakMap(),
    wheels = new WeakMap(),
    touched = [];
  let next = 0,
    latest = -Infinity,
    lastUpload = -Infinity,
    cx,
    cz;
  for (let k = 2; k < data.length; k += 4) data[k] = data[k + 1] = 128;

  function stroke(x, z, u, v, r, load, life, now) {
    const mark = marks[next];
    next = (next + 1) % marks.length;
    mark.x = x;
    mark.z = z;
    mark.u = u;
    mark.v = v;
    mark.r = r;
    mark.load = load;
    mark.at = now;
    mark.life = life;
    latest = Math.max(latest, now + life);
  }

  function step(foot, x, z, yaw, scale, paw, now) {
    let prev = planted.get(foot);
    if (prev && now - prev.at < 0.48 && (x - prev.x) ** 2 + (z - prev.z) ** 2 < 0.05 ** 2) return;
    if (!prev) planted.set(foot, (prev = {}));
    prev.x = x;
    prev.z = z;
    prev.at = now;
    const length = (paw ? 0.09 : 0.23) * scale;
    const u = Math.sin(yaw) * length,
      v = Math.cos(yaw) * length;
    stroke(x - u * 0.36, z - v * 0.36, u, v, (paw ? 0.17 : 0.21) * scale, paw ? 0.7 : 0.88, paw ? 1.08 : 1.65, now);
  }

  function wheel(hub, x, z, yaw, bike, now) {
    let prev = wheels.get(hub);
    if (!prev) wheels.set(hub, (prev = { at: -Infinity }));
    const u = x - prev.x,
      v = z - prev.z;
    const recent = now - prev.at < 0.2;
    // Cover the swept segment between samples even at low frame rates.
    // A discontinuous move starts a new pair of tracks at the destination.
    if (recent && u * u + v * v < 0.012) return;
    const r = bike ? 0.18 : 0.29;
    if (recent && u * u + v * v < 36) stroke(prev.x, prev.z, u, v, r, 1, 3.8, now);
    else stroke(x, z, 0.08 * Math.sin(yaw), 0.08 * Math.cos(yaw), r, 1, 3.8, now);
    prev.x = x;
    prev.z = z;
    prev.at = now;
  }

  function paint(now, x, z) {
    if (now > latest && !touched.length) return false;
    if (x === cx && z === cz && now - lastUpload < 1 / 20) return false;
    lastUpload = now;
    cx = x;
    cz = z;
    const dirty = touched.length > 0;
    for (const k of touched) data[k] = data[k + 1] = 128;
    touched.length = 0;
    for (const m of marks) {
      if (!m.life || now >= m.at + m.life) continue;
      const a = (m.x - x) * density + (size - 1) / 2,
        b = (m.z - z) * density + (size - 1) / 2;
      const u = m.u * density,
        v = m.v * density,
        r = m.r * density;
      const x0 = Math.max(0, Math.ceil(Math.min(a, a + u) - r)),
        x1 = Math.min(size - 1, Math.max(a, a + u) + r);
      const z0 = Math.max(0, Math.ceil(Math.min(b, b + v) - r)),
        z1 = Math.min(size - 1, Math.max(b, b + v) + r);
      const inv = 1 / (u * u + v * v),
        t = Math.max(0, (now - m.at - 0.5) / (m.life - 0.5));
      const load = m.load * 127 * (1 - t * t) ** 2;
      for (let j = z0; j <= z1; j++)
        for (let i = x0; i <= x1; i++) {
          const dx = i - a,
            dz = j - b;
          const along = Math.max(0, Math.min(1, (dx * u + dz * v) * inv));
          const d = ((dx - along * u) ** 2 + (dz - along * v) ** 2) / (r * r);
          if (d >= 1) continue;
          const k = 4 * (i + size * j) + 2;
          const force = load * (1 - d * d);
          if (force * force <= (data[k] - 128) ** 2 + (data[k + 1] - 128) ** 2 || force < 1) continue;
          if (data[k] === 128 && data[k + 1] === 128) touched.push(k);
          data[k] = 128 + Math.round(force * u * Math.sqrt(inv));
          data[k + 1] = 128 + Math.round(force * v * Math.sqrt(inv));
        }
    }
    return dirty || touched.length > 0;
  }
  return { step, wheel, paint };
}
