import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { Group, Matrix4 } = await import('three/webgpu');
const { busDisplay, stopPages } = await import('../../Web/js/bus-display.js');
const { cleanStopName, loadTheRide } = await import('../../Web/js/theride.js');
globalThis.__menorahWatch?.unref();

let count = 0,
  split = 0;
for (const f of ['theride', 'umbus']) {
  const feed = await loadTheRide('./data/' + f + '.json.gz');
  for (const [raw] of feed.stops) {
    const name = cleanStopName(raw);
    const pages = stopPages(name);
    assert.equal(pages.join(' '), name.replace(/Central Campus Transit Center/g, 'CCTC').toUpperCase());
    assert(pages.every((page) => page && page.length <= 24 && page.trim() === page));
    count++;
    if (pages.length > 1) split++;
  }
}

const group = new Group(),
  { panel, update } = busDisplay(group);
assert(!panel.visible);
const board = panel.material.map;
const names = [
  'Central Campus Transit Center: Ruthven Museum',
  'Power Center',
  'North Campus Facilities Services Bldg Inbound'
];
const bus = {
  stopIx: 0,
  dwellUntil: 20,
  sched: { stopName: (i) => names[i] },
  route: { stops: names.map((_, i) => ({ stop: i })) }
};
const mirror = [];
board.image.getContext('2d').fillText = (word) => mirror.push(word);
const frame = new Matrix4();
const show = (t, requested = false) => update(bus, frame, t, requested);
show(15);
assert(panel.visible);
assert.equal(mirror.at(-1), 'CCTC: RUTHVEN MUSEUM');
const rev = board.version;
for (let i = 0; i < 120; i++) show(15 + i / 30);
assert.equal(board.version, rev);
bus.dwellUntil = 0;
bus.stopIx++;
show(20);
assert.equal(mirror.at(-1), 'NEXT STOP');
frame.makeRotationY(0.22).setPosition(16, 30, 123);
show(22);
assert(panel.matrix.equals(frame));
assert.equal(mirror.at(-1), 'POWER CENTER');
show(22.5, true);
assert(!panel.visible);
bus.dwellUntil = 48;
show(40);
assert(panel.visible);
assert.equal(mirror.at(-1), 'POWER CENTER');
bus.dwellUntil = 0;
bus.stopIx++;
show(48);
assert.equal(mirror.at(-1), 'LAST STOP');
show(50);
show(53);
assert.equal(mirror.slice(-2).join(' '), names.at(-1).toUpperCase());
bus.route = null;
show(58);
assert(!panel.visible);
console.log({ count, split, words: mirror });
