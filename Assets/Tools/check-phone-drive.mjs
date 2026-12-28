// node Assets/Tools/check-phone-drive.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
location.search = '?season=12-17&tier=phone';

const THREE = await import('three/webgpu');
const { createVertexPacker, unpackVertices, packGroundTile, readGroundTile } = await import('../../Web/js/vertex-pack.js');
const pack = createVertexPacker();
const { MOBILE, uploadOnce } = await import('../../Web/js/device-tier.js');
const { measureScene } = await import('../../Web/js/memory-report.js');
const { compactVertices, gpuOnly, packedBuffer, releaseUploaded } = await import('../../Web/js/gpu-only.js');
const { detailRange, fixedDetailRange, setupSceneCulling, updateSceneCulling } = await import('../../Web/js/scene-culling.js');
const { buildSnowBanks } = await import('../../Web/js/snow-banks.js');
const { createPedestrianRoutes } = await import('../../Web/js/pedestrian-routes.js');
const { createRigDrawer } = await import('../../Web/js/trailers.js');
const { createPoliceHeli } = await import('../../Web/js/police-heli.js');
const { staticGrid, segmentGrid } = await import('../../Web/js/static-grid.js');
const { drivewayCuts } = await import('../../Web/js/driveway-cuts.js');
const { loadYardData } = await import('../../Web/js/yards.js');
const { loadDriveways, paved } = await import('../../Web/js/houses.js');
const { lettering } = await import('../../Web/js/metalwork.js');
const { streamGround, streamFromSquares, streamNear } = await import('../../Web/js/terrain.js');
globalThis.__menorahWatch?.unref();
assert.ok(MOBILE);

// Precompute effects only once and without touching the audio device. An
// early tap, mute or a reload while shaders link can all win the race.
{
  const { CityAudioSystem } = await import('../../Web/js/audio-system.js');
  const original = globalThis.AudioBuffer, idle = globalThis.requestIdleCallback;
  const queued = [];
  globalThis.requestIdleCallback = f => queued.push(f);
  let buffers = 0;
  globalThis.AudioBuffer = class {
    constructor({ numberOfChannels, length, sampleRate }) {
      buffers++;
      Object.assign(this, { numberOfChannels, length, sampleRate, duration: length / sampleRate });
      this.data = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
    }
    getChannelData(i) { return this.data[i]; }
  };
  try {
    const audio = Object.assign(Object.create(CityAudioSystem.prototype), { enabled:true, supported:true });
    for (const skip of [{enabled:false}, {supported:false}, {disposed:true}, {context:{}}]) {
      Object.assign(Object.create(audio), skip).prepareForPlay();
    }
    assert.equal(buffers, 0);
    audio.prepareForPlay();
    assert.equal(audio.prepared.impulse.sampleRate, 24000);
    assert.ok(buffers > 2 && !audio.context);
    const first = buffers;
    audio.prepareForPlay();
    assert.equal(buffers, first);
    while (queued.length) queued.shift()();
  } finally {
    if (idle === undefined) delete globalThis.requestIdleCallback;
    else globalThis.requestIdleCallback = idle;
    if (original === undefined) delete globalThis.AudioBuffer;
    else globalThis.AudioBuffer = original;
  }
}

// The sign atlas is one byte per texel. Releasing its CPU copy must
// not turn it back into RGBA in the GPU estimate.
{
  const map = new THREE.DataTexture(new Uint8Array(16), 4, 4, THREE.RedFormat);
  const root = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ map });
  root.add(new THREE.Mesh(undefined, material), new THREE.Mesh(undefined, material));
  const bytes = () => measureScene(root).textureMB * 1024 * 1024;
  assert.equal(bytes(), 16);
  assert.equal(measureScene(root).imageMB * 1048576, 16);
  map.image.data = null;
  assert.equal(measureScene(root).imageMB, 0);
  map.generateMipmaps = true;
  assert.equal(bytes(), 16 * 4 / 3);
  map.generateMipmaps = false;
  map.format = THREE.RGFormat;
  assert.equal(bytes(), 32);
  map.type = THREE.HalfFloatType;
  assert.equal(bytes(), 64);
  map.type = THREE.UnsignedByteType;
  map.format = THREE.RGBAFormat;
  assert.equal(bytes(), 64);
}

// A discarded source canvas releases its pixels and keeps its GPU
// texture, including mipmaps. Never add those mipmaps to the CPU copy.
{
  const canvas = { width: 256, height: 64 };
  const map = uploadOnce(new THREE.CanvasTexture(canvas));
  const root = new THREE.Group();
  root.add(new THREE.Mesh(undefined, new THREE.MeshBasicMaterial({ map })));
  const before = measureScene(root);
  assert.equal(before.imageMB * 1048576, 65536);
  assert.equal(before.textureMB * 1048576, 65536 * 4 / 3);
  map.onUpdate(map);
  const after = measureScene(root);
  assert.equal(after.textureMB, before.textureMB);
  assert.equal(after.imageMB * 1048576, 4);
  assert.equal(Math.round((before.total - after.total) * 1048576), 65532);
}

// City, parked and freeway batches share vertices but have different
// capacities and change their paint and lights independently.
{
  const { fleetGeometry } = await import('../../Web/js/fleet-shapes.js');
  const { BODY_SPECS, carAttributes } = await import('../../Web/js/cars.js');
  const { MOTO_SPECS } = await import('../../Web/js/motorcycles.js');
  for (const spec of [BODY_SPECS.sedan, MOTO_SPECS.scooter]) {
    const moving = fleetGeometry(spec), parked = fleetGeometry(spec);
    carAttributes(moving, 2, spec.moto ? null : 0);
    carAttributes(parked, 9, spec.moto ? null : 1);
    assert.equal(moving.attributes.position, parked.attributes.position);
    assert.ok(moving.attributes.normal.normalized);
    assert.equal(moving.index, parked.index);
    const far = fleetGeometry(spec, 'proxy');
    assert.notEqual(moving.attributes.position, far.attributes.position);
    assert.equal(far.attributes.position, fleetGeometry(spec, 'proxy').attributes.position);
    for (const key of ['paintColor', 'carState']) {
      moving.attributes[key].setX(0, 1);
      assert.equal(parked.attributes[key].getX(0), 0);
      assert.equal(parked.attributes[key].count, 9);
      assert.equal(fleetGeometry(spec).attributes[key], undefined);
    }
    if (spec.moto) {
      assert.equal(parked.attributes.carSnow, undefined);
    } else {
      assert.equal(parked.attributes.carSnow.getX(0), 1);
      assert.equal(moving.attributes.carSnow.getX(0), 0);
      assert.notEqual(moving.attributes.position, fleetGeometry(spec, 'whole').attributes.position);
    }
  }
}

// December may arrive without a reload. A tree tipped over before the
// first lit evening needs its current transform when the bulbs appear.
{
  const { createTreeField } = await import('../../Web/js/trees.js');
  const { setCalendarTime } = await import('../../Web/js/game-clock.js');
  const { refreshSeason } = await import('../../Web/js/seasons.js');
  const sites = Array.from({ length: 12 }, (_, i) => ({ x: 14, z: 8 * i, species: 1, scale: 1 }));
  const near = new THREE.Vector3(14, 3, 20);
  const far = new THREE.Vector3(615, 3, 20);
  setCalendarTime(Date.UTC(2026, 6, 4, 15));
  refreshSeason();
  const trees = createTreeField(null, sites);
  const strings = () => trees.group.getObjectByName('TreeLights');
  trees.update(near);
  assert.equal(strings(), undefined);
  for (const t of sites) trees.pose(t, new THREE.Matrix4().makeTranslation(5, 0, 0));
  setCalendarTime(null); // December 17 in this test
  refreshSeason();
  trees.update(far);
  assert.equal(strings(), undefined);
  trees.update(near);
  const m = strings();
  assert.ok(m?.visible && m.geometry.index.array instanceof Uint16Array);
  const x = m.geometry.boundingBox.min.x;
  for (const t of sites) trees.pose(t, new THREE.Matrix4());
  assert.ok(Math.abs(x - m.geometry.boundingBox.min.x - 5) < .0001);
  trees.update(far);
  assert.equal(m.visible, false);
  trees.update(near);
  assert.equal(strings(), m);
  assert.ok(m.visible);
}

// A smaller backing store must leave every printed panel in the same
// place, including when an atlas wraps to the next row.
{
  const { map, tile } = lettering('Test panels', 1024, 512);
  assert.equal(map.image.width, 512);
  assert.equal(map.image.height, 256);
  tile(768, 80, () => {});
  assert.deepEqual(tile(320, 104, (_, w, h) => {
    assert.equal(w, 312);
    assert.equal(h, 96);
  }), [4 / 1024, 84 / 512, 312 / 1024, 96 / 512]);
  assert.equal(lettering('Small print', 384, 256).map.image.width, 384);
}

// A horizontal ray through a long irregular block only needs the edges
// in its own row. Compare complete scans at vertices and either side of
// row boundaries, including where more than one island shares a cell.
{
  const { blockAt, BLOCKS } = await import('../../Web/js/city-config.js');
  function check(x, z) {
    const match = BLOCKS.find(b => {
      if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return false;
      if (b.rect) return true;
      let inside = false;
      for (let i = 0, j = b.poly.length - 1; i < b.poly.length; j = i++) {
        const a = b.poly[i], c = b.poly[j];
        if ((a.z > z) !== (c.z > z) && x < (c.x - a.x) * (z - a.z) / (c.z - a.z) + a.x) inside = !inside;
      }
      return inside;
    });
    assert.equal(blockAt(x, z), match ?? null, `curb at ${x}, ${z}`);
  }
  for (const b of BLOCKS) {
    check(b.cx, b.cz);
    if (b.rect || b.poly.length < 64) continue;
    const { x, z } = b.poly[0], row = Math.round(z / 64) * 64;
    check(x, z);
    for (const dz of [-.001, 0, .001]) check(x, row + dz);
  }
  check(1e6, -1e6);
}

// The fixed city index includes the last cell at each edge. Junctions
// keep both overlapping segments and the previous tie-breaking order.
{
  const empty = staticGrid(32, () => {});
  assert.equal(empty.cell(0, 0), -1);
  assert.equal(empty.ids.length, 0);
  const { cell, start, ids, data } = segmentGrid(40, add => {
    add(-79, -40, 39.5, -40, .5, 25);
    add(0, -80, 0, 80, 1, 35);
    add(80, 80, 90, 85, 0, 30);
  });
  const tags = (x, z) => {
    const k = cell(x, z);
    return k < 0 ? [] : Array.from(ids.subarray(start[k], start[k + 1]), i => data[i + 5]);
  };
  assert.deepEqual(tags(-79, -41), [25]);
  assert.deepEqual(tags(0, -40), [25, 35]);
  assert.deepEqual(tags(40, -40), [25]);
  assert.deepEqual(tags(40, 40), []);
  assert.deepEqual(tags(90, 85), [30]);
  assert.deepEqual(tags(-81, -41), []);
  const cuts = drivewayCuts(new Float32Array([39, -40, -1, 0, 4]));
  assert.ok(cuts.near(41, -40));
  assert.ok(!cuts.near(41, -40, 1.9));
  assert.ok(cuts.onDrive(74.9, -39, 36));
  assert.ok(!cuts.onDrive(74.9, -37, 36));
  assert.ok(!cuts.onDrive(75.1, -39, 36));
  assert.ok(cuts.onDrive(75.1, -39, 36, .2));
}

// The house builder also needs the surveyed paving behind the curb.
// A failed tile read resolves to empty cells, so check actual points on
// each side of Main instead of just waiting for the promise.
{
  await loadYardData();
  await loadDriveways(-23, 228, 520);
  assert.ok(paved(-340, 157, false));
  assert.ok(paved(-450, -287, false));
  assert.ok(paved(155, 484, false));
  assert.ok(!paved(-23, 228, true));
}

// Long literal and match lengths, 16- and 32-bit index wraparound, offsets,
// and attributes still waiting when a larger one reuses the same workspace.
{
  let seed = 137;
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24;
  // Alternate small and large dictionaries, including their boundaries.
  const samples = [new Uint8Array(130107), new Uint16Array(97001), new Uint32Array(131072),
    new Uint16Array(512), new Uint16Array(513), new Uint32Array(257),
    new Uint16Array(32769), new Uint8Array(2047), new Uint8Array(65536)];
  const literal = Uint8Array.from({ length: 8193 }, noise);
  assert.equal(pack(literal, false), null);
  samples[0].set(literal, 7);
  samples[0].set(literal, 65543);
  for (const a of samples.slice(1)) for (let j = 0; j < a.length; j++) a[j] = j % 7 ? j * 3 : -1;
  const held = samples.map(a => pack(a, a.BYTES_PER_ELEMENT > 1));
  samples.forEach((a, i) => {
    assert.ok(held[i], `Expected compressible sample of ${a.byteLength} bytes`);
    const view = new a.constructor(a.length + 4).subarray(2, -2);
    unpackVertices(held[i], view, a.BYTES_PER_ELEMENT > 1);
    assert.deepEqual(view, a);
  });
}

// Nearby vertices, with very different components. Compare bytes
// across block boundaries, negative zero, denormals and NaN payloads.
{
  for (const width of [1, 2, 3, 4]) for (const count of [2047, 2048, 2049, 4137]) {
    const input = new Float32Array(count * width + 3).subarray(1, -2);
    for (let i = 0; i < count; i++) for (let j = 0; j < width; j++) {
      input[i * width + j] = (j % 2 ? 1 : -1) * (7931.1 + j * .7 + i * .011);
    }
    const bits = new Uint32Array(input.buffer, input.byteOffset, input.length);
    bits.set([0x80000000, 1, 0x7fa23344, 0xff800000, 0x7fffffff, 0xffffffff], 101);
    const expected = bits.slice(), bytes = pack(input, false, width);
    assert.ok(bytes && bytes.length < input.byteLength * .6);
    assert.deepEqual(bits, expected);
    const dst = new Float32Array(input.length + 4).fill(-2);
    unpackVertices(bytes, dst.subarray(2, -2), false, width);
    assert.deepEqual(new Uint32Array(dst.buffer, 8, input.length), expected);
    assert.equal(dst[1], -2);
    assert.equal(dst.at(-2), -2);
  }
  assert.equal(pack(new Float32Array(4096), false, 3), null);
}

// With storage blocked, the same ground tile must survive multiple
// cuts, be transferable to a worker and leave a concurrent cut intact.
{
  const count = 640;
  const flat = { count, attrs: [
    { name: 'position', itemSize: 3, array: Float32Array.from({ length: count * 3 }, (_, i) => i % 95 * .25) },
    { name: 'normal', itemSize: 3, array: new Int8Array(count * 3).fill(-127), normalized: true },
    { name: 'walk', itemSize: 1, array: new Uint8Array(count).fill(5) }
  ] };
  const saved = structuredClone(flat);
  const packed = packGroundTile(flat, pack);
  assert.ok(packed.attrs[0].array.byteLength < flat.attrs[0].array.byteLength);
  assert.deepEqual(saved, flat);
  const read = readGroundTile(packed);
  assert.deepEqual(structuredClone(read), flat);
  read.attrs[0].array.fill(1);
  assert.deepEqual(readGroundTile(packed), flat);
}

// Independent tints and transforms, a single readable truck shape.
{
  const rigs = new THREE.Group(), parked = new THREE.Group();
  const moving = createRigDrawer(rigs, { rollback: 2 });
  const still = createRigDrawer(parked, { rollback: 1 }, { parked: true });
  moving.begin();
  moving.draw('rollback', 1, 0, 0, 0, 0, 0, [1, 0, 0]);
  still.begin();
  still.draw('rollback', 2, 0, 0, 0, 0, 0, [0, 1, 0]);
  const a = rigs.children[0], b = parked.children[0];
  assert.equal(a.geometry.attributes.position, b.geometry.attributes.position);
  assert.ok(a.geometry.index?.count && a.geometry.attributes.normal.normalized);
  assert.equal(a.geometry.attributes.tint.getX(0), 1);
  assert.equal(b.geometry.attributes.tint.getX(0), 0);
  assert.equal(b.instanceMatrix.array[12], 2);
  assert.ok(Number.isFinite(b.boundingSphere.radius));
}

// Coplanar bricks can share corners only when all the packed surface
// bits match, including little changes in the fourth masonry component.
{
  const g = new THREE.BufferGeometry(), n = 810;
  const pos = new Float32Array(n * 3), tint = new Uint16Array(n * 4), uv = new Uint16Array(n * 2);
  for (let i = 0; i < n; i++) {
    const k = i % 3;
    pos.set([k, 0, k % 2], i * 3);
    tint.set([244, 0xffff, k, 65534 + (i % 2)], i * 4);
    uv.set([594, k * 977], i * 2);
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('masonry', new THREE.BufferAttribute(tint, 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
  const compact = compactVertices(g);
  assert.equal(compact.attributes.position.count, 6);
  const flat = compact.toNonIndexed();
  for (const [name, a] of Object.entries(g.attributes)) {
    assert.equal(flat.attributes[name].normalized, a.normalized);
    assert.equal(flat.attributes[name].itemSize, a.itemSize);
    assert.deepEqual(flat.attributes[name].array, a.array);
  }
  g.setAttribute('unaligned', new THREE.BufferAttribute(new Uint8Array(n), 1, true));
  assert.equal(compactVertices(g), null);
}

// Small distant tiles should reconstruct exactly, including when a mesh
// shares its geometry. Skip tiny buffers that wouldn't repay a descriptor.
{
  const g = new THREE.BufferGeometry(), pos = new Float32Array(540 * 3);
  for (let i = 0; i < 540; i++) pos.set([i % 128, 0, i % 8], 3 * i);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const root = new THREE.Group(), left = new THREE.Mesh(g), right = new THREE.Mesh(g);
  root.add(left, right);
  gpuOnly(root, { compact: true, pack });
  assert.equal(left.geometry, right.geometry);
  assert.equal(left.geometry.attributes.position.count, 128);
  assert.ok(packedBuffer(left.geometry.attributes.position));
  assert.deepEqual(left.geometry.toNonIndexed().attributes.position.array, pos);
  const little = new THREE.PlaneGeometry();
  gpuOnly(new THREE.Mesh(little), { pack });
  assert.ok(!packedBuffer(little.attributes.position));
}

// Separate pieces of one hill use the same normals and colours. Keep
// them shared through byte conversion, packing and deferred upload.
{
  const root = new THREE.Group();
  const a = new THREE.PlaneGeometry(100, 100, 30, 30);
  const b = a.clone();
  b.setAttribute('normal', a.attributes.normal);
  const paint = new THREE.BufferAttribute(new Float32Array(a.attributes.normal.count * 3).fill(.6), 3);
  for (const g of [a, b]) {
    g.setAttribute('color', paint);
    root.add(new THREE.Mesh(g));
  }
  gpuOnly(root, { compact: true, pack });
  for (const name of ['normal', 'color']) {
    const attr = a.attributes[name];
    assert.equal(attr, b.attributes[name]);
    assert.ok(packedBuffer(attr));
    assert.equal(attr.itemSize, 4);
  }
  assert.notEqual(a.attributes.position, b.attributes.position);
  assert.equal(b.attributes.normal.getZ(0), 1);
  assert.equal(a.attributes.color.getY(0), .6);
}

// An unvisited mesh doesn't inflate during measurements. First access is
// lossless, subsequent writes work normally and the upload releases it.
{
  const root = new THREE.Group(), g = new THREE.BufferGeometry();
  const reservation = new Float32Array(12576).fill(42);
  const pos = reservation.subarray(0, 12288);
  for (let i = 0; i < pos.length; i++) pos[i] = (i % 22 - 11) / 7;
  const a = new THREE.BufferAttribute(pos, 3);
  const b = new THREE.BufferAttribute(new Uint16Array(8192), 1);
  const changing = new THREE.BufferAttribute(pos.slice(), 3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', a);
  g.setAttribute('changing', changing);
  g.setIndex(b);
  root.add(new THREE.Mesh(g), new THREE.Mesh(g));
  gpuOnly(root, { pack });
  const m = measureScene(root);
  assert.ok(packedBuffer(a) && packedBuffer(b));
  assert.ok(!packedBuffer(changing));
  assert.equal(m.vertexMB * 1048576, pos.byteLength * 2 + b.count * 2);
  assert.ok(m.scriptMB < m.vertexMB * .6);
  const restored = a.array;
  assert.deepEqual(new Uint8Array(restored.buffer), new Uint8Array(pos.buffer, 0, pos.byteLength));
  assert.ok(!packedBuffer(a));
  assert.equal(a.array, restored);
  assert.ok(Object.getOwnPropertyDescriptor(a, 'array').writable);
  const fresh = new Uint16Array(b.count).fill(23);
  b.array = fresh;
  assert.equal(b.array, fresh);
  assert.ok(!packedBuffer(b));
  const data = new WeakMap([[a, { buffer: {} }]]);
  assert.equal(releaseUploaded({ backend: { data } }), pos.byteLength);
  assert.equal(a.array.length, 0);
  assert.equal(b.array, fresh);
  assert.equal(measureScene(root).vertexMB, m.vertexMB);
}

// Fixed plants and ties can use a much smaller draw buffer. Check
// both sides of cell boundaries against a brute-force visibility pass,
// including per-instance colors and custom attributes in both LODs.
{
  const root = new THREE.Group();
  const points = [];
  for (let x = -240; x <= 240; x += 6) for (let z = -150; z <= 150; z += 10) points.push([x, x % 4, z]);
  const props = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), points.length);
  props.position.set(3, 7, -4);
  const ids = new THREE.InstancedBufferAttribute(new Uint16Array(points.length * 2), 2);
  props.geometry.setAttribute('root', ids);
  points.forEach((p, i) => {
    props.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...p));
    props.setColorAt(i, new THREE.Color(i, 0, 0));
    ids.setXY(i, i, 2 * i);
  });
  detailRange(props, new THREE.BoxGeometry(), 13);
  fixedDetailRange(props, 25);
  root.add(props);
  setupSceneCulling(root, [root]);
  assert.equal(root.children.length, 2);
  const held = props.instanceMatrix.array.byteLength + props.instanceColor.array.byteLength + ids.array.byteLength;
  const m = measureScene(root);
  assert.equal((m.scriptMB - m.vertexMB) * 1048576, held);
  const eye = new THREE.Vector3();
  for (const x of [-255, -26, 25, 76, 127, 178, 229, 500, 0]) for (const z of [25, -26, 76, 170, 0]) {
    updateSceneCulling(eye.set(x, 0, z).add(props.position));
    const expected = [[], []];
    points.forEach(([u, v, w], i) => {
      const d = Math.hypot(u - x, v, w - z);
      if (d <= 25) expected[+(d >= 13)].push(i);
    });
    root.children.forEach((mesh, lod) => {
      const cap = mesh.instanceMatrix.count, got = [];
      assert.ok(mesh.count <= cap && cap < points.length / 4);
      assert.equal(mesh.instanceColor.count, cap);
      assert.equal(mesh.geometry.attributes.root.count, cap);
      assert.equal(mesh.visible, !!mesh.count);
      for (let j = 0; j < mesh.count; j++) {
        const i = mesh.geometry.attributes.root.getX(j);
        assert.equal(mesh.geometry.attributes.root.getY(j), 2 * i);
        assert.equal(mesh.instanceColor.getX(j), i);
        assert.deepEqual(Array.from(mesh.instanceMatrix.array.subarray(j * 16 + 12, j * 16 + 15)), points[i]);
        got.push(i);
      }
      assert.deepEqual(got.sort((a, b) => a - b), expected[lod]);
    });
  }
}

// Gameplay owns the original indices, even for moving equipment.
{
  const root = new THREE.Group();
  const props = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2);
  props.userData.cullDistance = 1000;
  props.setMatrixAt(0, new THREE.Matrix4().makeTranslation(90, 0, 0));
  props.setMatrixAt(1, new THREE.Matrix4().makeTranslation(2100, 0, 0));
  detailRange(props);
  root.add(props);
  setupSceneCulling(root, [root]);
  const eye = new THREE.Vector3(), draw = root.children[0];
  updateSceneCulling(eye);
  assert.equal(draw.count, 1);
  assert.equal(draw.instanceMatrix.array[12], 90);
  props.setMatrixAt(1, new THREE.Matrix4().makeTranslation(30, 0, 0));
  props.instanceMatrix.needsUpdate = true;
  updateSceneCulling(eye);
  assert.equal(draw.count, 2);
  assert.equal(draw.instanceMatrix.array[28], 30);
  updateSceneCulling(eye.set(2200, 0, 0));
  assert.equal(draw.visible, false);
}

// Parked aircraft can come back into view at the airport and still
// fly a pursuit even when the player is nowhere near the airport.
{
  const scene = new THREE.Scene();
  const heli = createPoliceHeli(scene);
  const root = scene.getObjectByName('PoliceHelicopter');
  heli.camera = new THREE.PerspectiveCamera();
  heli.home = { x: 100, y: 2, z: 6075, heading: 0 };
  heli.rest();
  assert.ok(!root.visible);
  assert.ok(heli.nearest(101, 6075, 4));
  heli.camera.position.set(101, 5, 6076);
  heli.rest();
  assert.ok(root.visible);
  heli.camera.position.set(0, 5, 0);
  heli.rest();
  assert.ok(!root.visible);
  heli.update(.016, true, { x: 0, z: 0, vx: 0, vz: 1 });
  assert.ok(heli.active && root.visible);
  assert.equal(heli.nearest(101, 6075, 4), null);
  heli.reset();
  assert.ok(!root.visible);
}

// Culling never removes a jump or puts a parked car in a snow heap.
{
  const root = new THREE.Group(), banks = buildSnowBanks(root);
  const lots = root.getObjectByName('Lot snow heaps');
  setupSceneCulling(root, [root]);
  const first = banks.heaps[0];
  banks.show(1);
  const top = banks.top(first.x, first.z);
  assert.ok(Number.isFinite(top));
  updateSceneCulling(new THREE.Vector3(first.x, first.g, first.z));
  const count = lots.children.reduce((n, m) => n + m.count, 0);
  assert.ok(count > 0 && count < banks.heaps.length / 5);
  updateSceneCulling(new THREE.Vector3(30000, 0, 30000));
  assert.ok(lots.children.every(m => !m.visible));
  assert.equal(banks.top(first.x, first.z), top);
  assert.ok(banks.keepOut(first.x, first.z));
  banks.show(0);
  assert.equal(banks.top(first.x, first.z), -Infinity);
}

// A path meets the middle of another just across a cell boundary.
// Repeated survey points don't shift the segment number in the index.
{
  const paths = [[1, 2, 20, 720, 20, 720, 63, 720], [1, 2, 65, 680, 65, 720, 65, 755]];
  const routes = createPedestrianRoutes({}, null, paths);
  const [start] = routes.trailsNear(62, 720, 1, []);
  assert.equal(start.ax, 20);
  const up = routes.next(start, 1, 65, 755);
  assert.equal(up.at(-1).track.az, 720);
  assert.equal(up.at(-1).dir, 1);
  assert.equal(routes.next(start, 1, 65, 680).at(-1).dir, -1);
  const near = routes.trailsNear(64, 720, 80, []);
  assert.equal(near.length, 3);
  assert.ok(near.includes(start) && near.includes(up.at(-1).track));
}

// Exercise the real WebGL pipeline with a driver that needs two frames.
// A second chunk shares its shaders and gets disposed mid-link.
{
  const backend = new THREE.WebGLBackend(), callbacks = [], deleted = new Set();
  const raf = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = f => callbacks.push(f);
  let ready = false, linked = 0;
  backend.gl = {
    createProgram: () => ({}), attachShader() {}, linkProgram() {}, detachShader() {},
    deleteProgram(p) { deleted.add(p); }, deleteShader(s) { deleted.add(s); },
    LINK_STATUS: 1, isContextLost: () => false,
    getProgramParameter(p, name) {
      assert.ok(!deleted.has(p));
      if (name === 1) { linked++; return true; }
      return ready;
    }
  };
  backend.parallel = { COMPLETION_STATUS_KHR: 2 };
  backend.releaseShaders = true;
  backend.state = { useProgram() {} };
  backend._setupBindings = () => {};
  const vertexProgram = {}, fragmentProgram = {};
  backend.set(vertexProgram, { shaderGPU: {} });
  backend.set(fragmentProgram, { shaderGPU: {} });
  const object = () => ({
    pipeline: { vertexProgram, fragmentProgram },
    scene: { userData: { linkInBackground: true } },
    getBindings: () => []
  });
  const a = object(), b = object();
  backend.createRenderPipeline(a, null);
  backend.createRenderPipeline(b, null);
  assert.equal(linked, 0);
  assert.equal(backend.get(a.pipeline).pipeline, undefined);
  backend.destroyPipeline(b.pipeline);
  assert.equal(deleted.size, 1);
  ready = true;
  for (const resume of callbacks.splice(0)) resume();
  assert.ok(backend.get(a.pipeline).pipeline);
  assert.equal(linked, 1);
  assert.equal(deleted.size, 3);
  assert.ok(!backend.data.has(b.pipeline));
  backend.destroyPipeline(a.pipeline);
  assert.equal(deleted.size, 4);

  // compileAsync must still wait for outstanding links before hiding
  // the loading screen, including a program disposed while it waits.
  const reset = () => {
    backend.set(vertexProgram, { shaderGPU: {} });
    backend.set(fragmentProgram, { shaderGPU: {} });
    return object();
  };
  const compiling = reset(), removed = object(), promises = [];
  ready = false;
  backend.createRenderPipeline(compiling, promises);
  backend.createRenderPipeline(removed, promises);
  assert.equal(promises.length, 2);
  assert.equal(callbacks.length, 2);
  backend.destroyPipeline(removed.pipeline);
  for (const resume of callbacks.splice(0)) resume();
  assert.equal(callbacks.length, 1);
  ready = true;
  callbacks.shift()();
  await Promise.all(promises);
  assert.ok(backend.get(compiling.pipeline).pipeline);
  assert.ok(!backend.data.has(removed.pipeline));
  assert.equal(linked, 2);

  // Only serial warm-up gets short polls. Still wait for completion
  // after the retry budget and stop polling when a link is disposed.
  backend.serialWarmup = true;
  let flushes = 0;
  backend.gl.flush = () => flushes++;
  ready = false;
  const timer = globalThis.setTimeout, polls = [], pending = [];
  globalThis.setTimeout = fn => polls.push(fn);
  try {
    const first = reset(), abandoned = object();
    backend.createRenderPipeline(first, pending);
    backend.createRenderPipeline(abandoned, pending);
    assert.equal(callbacks.length, 0);
    assert.equal(flushes, 2);
    backend.destroyPipeline(abandoned.pipeline);
    let checks = 0;
    while (polls.length && ++checks < 10) polls.shift()();
    assert.equal(checks, 4);
    assert.equal(callbacks.length, 1);
    assert.equal(flushes, 2);
    ready = true;
    callbacks.shift()();
    await Promise.all(pending);
    assert.equal(linked, 3);
    assert.ok(!backend.data.has(abandoned.pipeline));
  } finally {
    backend.serialWarmup = false;
    globalThis.setTimeout = timer;
  }

  // A non-opted-in scene and a browser without the extension must
  // both be ready to draw on this frame.
  const normal = reset();
  normal.scene.userData = {};
  backend.createRenderPipeline(normal, null);
  assert.ok(backend.get(normal.pipeline).pipeline);
  backend.parallel = null;
  const fallback = reset();
  backend.createRenderPipeline(fallback, null);
  assert.ok(backend.get(fallback.pipeline).pipeline);
  assert.equal(linked, 5);
  assert.equal(callbacks.length, 0);
  globalThis.requestAnimationFrame = raf;
}

// A big triangle between two small ones. Splitting the longest edge
// must preserve the complete surface, vertex order and interpolated UVs.
{
  const points = [[2,2], [2,6], [6,2], [30,30], [30,446], [446,30], [450,450], [450,458], [458,450]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(points.flat(), 2));
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap(([x,z]) => [x, 0, z]), 3));
  streamGround(350, 250, 250);
  const layer = streamFromSquares('Ground', {
    name: 'Test', key: 'cut', squares: [0], make: () => g, look: { material: new THREE.MeshBasicMaterial() }
  });
  await streamNear([layer]);
  const { position: p, uv } = layer.built.get(0).geometry.attributes;
  assert.ok(p.count > 9 && p.count === uv.count);
  assert.equal(p.getX(0), 2);
  assert.equal(p.getX(p.count - 1), 458);
  let area = 0;
  for (let i = 0; i < p.count; i++) {
    assert.equal(p.getX(i), uv.getX(i));
    assert.equal(p.getZ(i), uv.getY(i));
    const j = i % 3 === 2 ? i - 2 : i + 1;
    assert.ok(Math.hypot(p.getX(j) - p.getX(i), p.getZ(j) - p.getZ(i)) <= 200);
    area += p.getX(j) * p.getZ(i) - p.getX(i) * p.getZ(j);
  }
  assert.equal(area, 4 ** 2 + 416 ** 2 + 8 ** 2);
}

console.log('Phone drive checked: ground, geometry, culling, snow heaps, trail joins and background links.');
