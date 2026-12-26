// A short walk through a busy block should cross paths with its regulars,
// even on devices where the simulation has only a small pool to spend.
// Reserve a share of that pool for the local sidewalks. The rest still
// covers the wider street network, stop lines, seats and park paths.
export const LOCAL = 39,
  NEXT_BLOCK = 98;

function ring(inner, outer) {
  const spans = [];
  let sum = 0;
  const append = (route, lo, hi, weight) => {
    if (hi - lo < 0.05) return;
    sum += (hi - lo) * weight;
    spans.push({ route, lo, hi, sum });
  };
  return {
    clear() {
      spans.length = 0;
      sum = 0;
    },
    get weight() {
      return sum;
    },
    // Project the focus onto the walk. Clip the two ends and remove
    // any central piece inside the nearer ring (e.g. a single long street).
    add(route, along, lateral2, weight) {
      if (lateral2 >= outer * outer || !(weight > 0)) return;
      const half = Math.sqrt(outer * outer - lateral2);
      const lo = Math.max(0, along - half),
        hi = Math.min(route.len, along + half);
      if (hi <= lo) return;
      if (lateral2 >= inner * inner) {
        append(route, lo, hi, weight);
      } else {
        const skip = Math.sqrt(inner * inner - lateral2);
        append(route, lo, Math.min(hi, along - skip), weight);
        append(route, Math.max(lo, along + skip), hi, weight);
      }
    },
    sample(out) {
      if (!(sum > 0)) return false;
      const r = Math.random() * sum;
      let lo = 0,
        hi = spans.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (r < spans[mid].sum) hi = mid;
        else lo = mid + 1;
      }
      const span = spans[lo];
      out.route = span.route;
      out.t = span.lo + Math.random() * (span.hi - span.lo);
      return true;
    }
  };
}

export function localWalks(routes, edgeCrowd, trailCrowd) {
  const local = ring(10, LOCAL),
    next = ring(LOCAL, NEXT_BLOCK);
  const seen = new Set();
  function rebuild(x, z, edges, trails, passages) {
    seen.clear();
    local.clear();
    next.clear();
    function add(track, weight) {
      if (seen.has(track)) return;
      seen.add(track);
      const ax = x - track.ax,
        az = z - track.az;
      const along = ax * track.ux + az * track.uz;
      const lateral2 = (ax * track.uz - az * track.ux) ** 2;
      local.add(track, along, lateral2, weight);
      next.add(track, along, lateral2, weight);
    }
    for (const e of edges) {
      if (e.freeway) continue;
      const t = Math.max(0, Math.min(e.len, (x - e.sx) * e.dx + (z - e.sz) * e.dz));
      if ((e.sx + e.dx * t - x) ** 2 + (e.sz + e.dz * t - z) ** 2 > (NEXT_BLOCK + e.half + 4) ** 2) continue;
      const weight = edgeCrowd(e);
      for (const track of routes.along(e)) add(track, weight);
    }
    if (passages) for (const track of passages) add(track, trailCrowd(track));
    for (const track of trails) {
      const weight = trailCrowd(track);
      add(track, weight * (track.park ? 0.55 : 1));
    }
  }
  function targets(wanted, busy, perf) {
    // Emphasize nearby walkers on slow frames, while retaining space
    // for the rest of town. A rainy trail or quiet side street can be empty.
    const rate = busy * (0.63 + 0.37 * perf);
    return {
      local: Math.round(Math.min(wanted * 0.22, rate * 14, rate * local.weight * 0.074)),
      next: Math.round(Math.min(wanted * 0.29, rate * 32, rate * next.weight * 0.056))
    };
  }
  return { rebuild, targets, local, next };
}
