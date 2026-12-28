import { BufferGeometry } from 'three/webgpu';
import { MOBILE } from './device-tier.js';
import { compactModel } from './gpu-only.js';
import { buildCarGeometry, buildCarProxyGeometry } from './cars.js';
import { buildMotoGeometry } from './motorcycles.js';

// A street car, a parked one and a freeway car can use the same body. The
// freeway's closest models have fixed wheels instead of separate wheel
// meshes. Never put paint, lights or snow on the shared shape. Those live
// on each fleet's wrapper, including batches created after the first draw.
const shapes = new WeakMap();
export function fleetGeometry(spec, level = 'body') {
  const build = () => spec.moto ? buildMotoGeometry(spec, level !== 'proxy')
    : level === 'proxy' ? buildCarProxyGeometry(spec) : buildCarGeometry(spec, level === 'whole');
  if (!MOBILE) return build();

  if (!shapes.has(spec)) shapes.set(spec, {});
  const models = shapes.get(spec);
  const shape = models[level] ??= compactModel(build());
  const batch = new BufferGeometry();
  for (const [name, a] of Object.entries(shape.attributes)) batch.setAttribute(name, a);
  batch.setIndex(shape.index);
  return batch;
}
