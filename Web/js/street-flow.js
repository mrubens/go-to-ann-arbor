// The town clock and device still choose the fleet size. Use MDOT's
// annual averages to distribute it among streets. These are relative
// weights, with a floor so a residential street still sees a neighbour.
const rates = [0, 0.07, 0.115, 0.185, 0.265, 0.37, 0.49, 0.64, 0.79, 0.9, 0.96, 1];
export function streetRate(e, fallback) {
  return rates[e.volume] || fallback;
}

// A bounded part of the fleet comes through the surrounding blocks.
// Sample by road length, so a curve cut into a dozen small links does
// not get twelve times as many cars as a long straight block.
export const LOCAL_RANGE = 162;

export function streetFlow() {
  const edges = [],
    weights = [];
  let total = 0,
    peak = 0;
  function reset() {
    edges.length = weights.length = 0;
    total = peak = 0;
  }

  function add(e, x, z, fallback) {
    if (e.freeway || e.closed || e.len < 16) return;
    const along = x * e.dx + z * e.dz;
    const side = x * e.dz - z * e.dx;
    const span = LOCAL_RANGE * LOCAL_RANGE - side * side;
    if (span <= 0) return;
    const half = Math.sqrt(span);
    const start = Math.max(8, along - half);
    const end = Math.min(e.len - 8, along + half);
    if (end <= start) return;
    // Prefer approaching traffic along the nearest street. Let some
    // drivers head away, too, especially on a short one-way block.
    const inbound = Math.min(end - start, Math.max(0, along - start));
    const distance = Math.hypot(side, Math.max(0, start - along, along - end));
    const rate = streetRate(e, fallback);
    peak = Math.max(peak, rate / (1 + (distance / 58) ** 2));
    const weight = rate * (end - start + 2 * inbound);
    total += weight / (1 + (distance / 70) ** 2) / (1 + (side / 33) ** 2);
    edges.push(e);
    weights.push(total);
  }

  function pick(r) {
    let lo = 0,
      hi = weights.length;
    const w = r * total;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (weights[mid] <= w) lo = mid + 1;
      else hi = mid;
    }
    return edges[lo];
  }

  function slots(target) {
    // A busy arterial can use a full set of local arrivals. On a side
    // street or at the edge of the map, let the wider network have
    // more of the fleet. Keep a few places even on small devices.
    const share = Math.min(1, peak * 1.36 + 0.11, total / 298);
    return Math.round(share * (target * 0.17 + Math.min(3, target * 0.32)));
  }
  return { add, reset, pick, slots };
}
