// One cutter per core for consecutive batches of the same ground layer.
// Batches run in order. Each worker holds the read-only mesh and river
// (over 11 MiB), so send them once and release all workers after the cut.
export function groundCutters() {
  const slots = new Map();
  let closed = false;

  function release(i) {
    const slot = slots.get(i);
    if (!slot) return;
    slots.delete(i);
    const { worker } = slot;
    worker.onmessage = worker.onerror = worker.onmessageerror = null;
    worker.terminate();
    slot.reject?.(new Error('ground cutting stopped'));
  }

  async function cut(i, ground, pieces, transfer) {
    if (closed) throw new Error('ground cutting stopped');
    let slot = slots.get(i);
    if (!slot) {
      slot = { worker: new Worker(new URL('./drape-worker.js', import.meta.url), { type: 'module' }) };
      slots.set(i, slot);
    }
    if (slot.reject) throw new Error('ground cutter still busy');
    const { worker } = slot;
    let timeout;
    try {
      const answer = await new Promise((resolve, reject) => {
        slot.reject = reject;
        worker.onmessage = (e) => resolve(e.data);
        worker.onerror = worker.onmessageerror = (e) => reject(new Error(e.message || 'ground worker failed'));
        timeout = setTimeout(() => reject(new Error('ground worker timed out')), 10000);
        worker.postMessage({ ground: slot.ground === ground ? null : ground, pieces }, transfer);
      });
      slot.ground = ground;
      return answer;
    } catch (error) {
      release(i);
      throw error; // cutOnCores can still cut fresh slices from the source arrays.
    } finally {
      clearTimeout(timeout);
      slot.reject = worker.onmessage = worker.onerror = worker.onmessageerror = null;
    }
  }

  function close() {
    closed = true;
    for (const i of slots.keys()) release(i);
  }
  return { cut, close };
}
