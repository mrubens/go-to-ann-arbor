// node Assets/Tools/check-photos.mjs
import assert from 'node:assert/strict';
import { captureFrame, formats, photoDate, photoLayout, printPhoto } from '../../Web/js/photo-print.js';

const day = photoDate({ year: 2026, month: 12, day: 28 });
assert.equal(day, 'DEC 28 2026');
assert.equal(photoDate({ year: 2028, month: 2, day: 29 }), 'FEB 29 2028');
const screen = { width: 1441, height: 810 };
const calls = [],
  labels = [];
const painter = new Proxy(
  {
    drawImage(...args) {
      calls.push(args);
    },
    measureText(text) {
      return { width: text.length * parseFloat(this.font.split(' ')[1]) * 0.61 };
    },
    fillText(text, ...rest) {
      labels.push([text, ...rest, this.measureText(text).width]);
    }
  },
  { get: (obj, key) => obj[key] ?? (() => {}) }
);
const target = () => ({ getContext: () => painter });
globalThis.document = { createElement: target };
const snap = captureFrame(screen);
assert.deepEqual([snap.width, snap.height], [1441, 810]);
assert.deepEqual(calls.pop(), [screen, 0, 0]);
screen.width = 225;
assert.equal(snap.width, 1441);
assert.throws(() => captureFrame({ width: 0, height: 412 }), /frame/);

let count = 0;
for (const [width, height] of [
  [1920, 1080],
  [2560, 1440],
  [1125, 2436],
  [640, 360],
  [557, 870],
  [390, 844],
  [3840, 1600],
  [1441, 810],
  [844, 390],
  [768, 1024]
]) {
  const frame = { width, height };
  for (const [aspect, fmt] of formats.entries())
    for (const card of [false, true]) {
      const place = (x, y) => photoLayout(frame, aspect, card, x, y);
      const center = place(),
        edge = place(-0.5, -0.25).box,
        far = place(4, 2).box;
      const { box, across, down, margin, footer } = center;
      assert.equal(edge.left + edge.top, 0);
      assert.equal(far.left + far.w, width);
      assert.equal(far.top + far.h, height);
      assert.ok(box.w === width || box.h === height, 'largest crop');
      assert.ok(Math.abs(2 * box.left + box.w - width) <= 1 && Math.abs(2 * box.top + box.h - height) <= 1);
      if (aspect === 0) assert.deepEqual(box, { left: 0, top: 0, w: width, h: height });
      else assert.equal(across * fmt.h, down * fmt.w, 'final aspect ratio');
      if (!card) {
        assert.equal(margin + footer, 0);
        if (!aspect) assert.deepEqual([across, down], [width, height]);
      } else assert.ok(margin > 0 && footer > margin);
      const out = target(),
        title = 'University of Michigan Museum of Art';
      labels.length = 0;
      printPhoto(out, frame, center, title, day);
      assert.deepEqual([out.width, out.height], [across, down]);
      const [source, x, y, w, h, tx, ty, tw, th] = calls.pop();
      assert.equal(source, frame);
      assert.deepEqual(
        [x, y, w, h, tx, ty, tw, th],
        [box.left, box.top, box.w, box.h, margin, margin, across - 2 * margin, down - margin - footer]
      );
      assert.ok(Math.abs(tw / th / (w / h) - 1) < 0.012, 'no squashing');
      if (card) {
        const words = labels.map((l) => l[0]);
        assert.ok(words.includes(day));
        for (const [, left, , length] of labels.slice(0, words.indexOf('ANN ARBOR, MICHIGAN'))) {
          assert(left + length <= across - margin - 1.59 * footer, 'leave space before the cancellation');
        }
        assert.equal(words.slice(0, words.indexOf('ANN ARBOR, MICHIGAN')).join(' '), title);
      } else assert.equal(labels.length, 0);
      count++;
    }
}
// Force a single long line right up to the available width.
const diag = photoLayout(screen, 1, true);
labels.length = 0;
const unbroken = 'HatcherGraduateLibrary';
printPhoto(target(), screen, diag, unbroken, day);
assert.equal(labels[0][0], unbroken);
assert(labels[0][1] + labels[0][3] >= diag.across - diag.margin - 1.61 * diag.footer);
assert(labels[0][1] + labels[0][3] <= diag.across - diag.margin - 1.59 * diag.footer);
console.log('Photos and postcards —', count, 'viewports, formats and crops');
