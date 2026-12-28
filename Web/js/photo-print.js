// Copy a single completed render before the browser recycles its WebGL
// drawing buffer. Don't keep a second canvas alive while the city runs.
export function captureFrame(source) {
  const frame = document.createElement('canvas');
  frame.width = source.width;
  frame.height = source.height;
  const ctx = frame.getContext('2d', { alpha: false });
  if (!ctx || !frame.width || !frame.height) throw new Error('No frame available');
  ctx.drawImage(source, 0, 0);
  return frame;
}

// Coordinates in the captured frame, independent of the orientation of
// the phone when the player reviews the photo. The original keeps every pixel.
export function cropBox(width, height, ratio, x = 0.5, y = 0.5) {
  if (!ratio) return { left: 0, top: 0, w: width, h: height };
  const w = Math.max(1, Math.min(width, Math.round(height * ratio)));
  const h = Math.max(1, Math.min(height, Math.round(width / ratio)));
  const offset = (p, d) => Math.round(Math.max(0, Math.min(d, p * d)));
  return { left: offset(x, width - w), top: offset(y, height - h), w, h };
}

// The ratios are for the actual saved JPEG, including a postcard's
// border. Original always shows the entire frame even on a tall phone.
export const formats = [
  { name: 'Original' },
  { name: '1:1', w: 1, h: 1 },
  { name: '4:5', w: 4, h: 5 },
  { name: '16:9', w: 16, h: 9 }
];

export function photoLayout(frame, aspect, card, x = 0.5, y = 0.5) {
  const { width, height } = frame;
  const format = formats[aspect];
  const ratio = aspect ? format.w / format.h : width / height;
  const border = card ? 0.023 : 0;
  const caption = card ? Math.min(0.184, Math.max(0.126, 0.171 / ratio)) : 0;
  const imageRatio = aspect ? (1 - 2 * border) / (1 / ratio - caption - border) : 0;
  const box = cropBox(width, height, imageRatio, x, y);
  // Preserve detail at native resolution. Scale up very small cards just
  // enough for legible lettering, within the phone canvas budget.
  const needed = box.w / (1 - 2 * border);
  const target = card ? Math.max(needed, Math.min(1100, 2048 * ratio)) : needed;
  const across = aspect ? Math.max(1, Math.round(target / format.w)) * format.w : Math.round(target);
  const margin = Math.round(across * border);
  const footer = Math.round(across * caption);
  const down = aspect ? (across / format.w) * format.h : Math.round((height * (across - 2 * margin)) / width) + margin + footer;
  return { box, across, down, margin, footer };
}

const MONTH = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export function photoDate({ year, month, day }) {
  return MONTH[month - 1] + ' ' + day + ' ' + year;
}

// A little cancellation in the corner with the clock face of Burton
// Tower and the date the player visited. All distances in stamp units.
function postmark(c, x, y, size, date) {
  c.save();
  c.translate(x, y);
  c.scale(size / 100, size / 100);
  c.rotate(-0.092);
  c.strokeStyle = c.fillStyle = '#31516a';
  c.lineWidth = 1.65;
  for (const r of [47, 43]) {
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = 0.8;
  }
  c.lineWidth = 1.4;
  for (let i = -2; i <= 2; i++) {
    const v = i * 7.5;
    c.beginPath();
    c.moveTo(-110, v);
    c.bezierCurveTo(-95, v - 9, -75, v + 8, -55, v);
    c.stroke();
  }
  // Clock tower, stone piers and copper cap.
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(-13, 3);
  c.lineTo(-13, -22);
  c.lineTo(-10, -22);
  c.lineTo(-10, -26);
  c.lineTo(0, -33);
  c.lineTo(10, -26);
  c.lineTo(10, -22);
  c.lineTo(13, -22);
  c.lineTo(13, 3);
  c.moveTo(0, -33);
  c.lineTo(0, -37);
  c.moveTo(-10, -26);
  c.lineTo(10, -26);
  for (const s of [-1, 1]) {
    c.moveTo(s * 10, -20);
    c.lineTo(s * 10, 3);
    c.moveTo(s * 15, -7);
    c.lineTo(s * 21, -7);
    c.lineTo(s * 21, 3);
    c.moveTo(s * 24, -3);
    c.lineTo(s * 32, -3);
    c.lineTo(s * 32, 3);
  }
  c.stroke();
  c.beginPath();
  c.arc(0, -10, 7, 0, Math.PI * 2);
  c.moveTo(0, -15);
  c.lineTo(0, -10);
  c.lineTo(3, -8);
  c.stroke();
  c.fillRect(-40, 5, 80, 1.3);
  c.fillRect(-35, 21, 70, 1.3);
  c.textAlign = 'center';
  c.font = 'bold 10px "Courier New", monospace';
  c.fillText(date, 0, 17);
  c.fillText('A²', 0, 34);
  c.restore();
}

function caption(c, title, date, width, height, margin) {
  // The rotated cancellation extends 1.43 footer heights from the
  // right margin. Keep a little clear paper after the last letter.
  const max = width - 2 * margin - 1.6 * height;
  const face = 'Georgia, "Times New Roman", serif';
  let size = height * 0.4;
  c.fillStyle = '#142e46';
  c.font = 'bold ' + size + 'px ' + face;
  const length = (s) => Math.max(1, c.measureText(s).width);
  // Prefer two short lines to tiny type for long place names.
  let lines = [title];
  if (length(title) > max * 1.38) {
    let score = Infinity;
    for (let i = 1; i < title.length - 1; i++) {
      if (title[i] !== ' ') continue;
      const a = title.slice(0, i),
        b = title.slice(i + 1);
      const longest = Math.max(length(a), length(b));
      if (longest < score) {
        score = longest;
        lines = [a, b];
      }
    }
  }
  const wrap = lines.length > 1;
  size = Math.min(size * (wrap ? 0.63 : 1), ...lines.map((s) => (size * max) / length(s)));
  c.font = 'bold ' + size + 'px ' + face;
  lines.forEach((s, i) => c.fillText(s, margin, height * (wrap ? 0.303 + 0.277 * i : 0.54)));
  c.fillStyle = '#35647a';
  c.font = 'bold ' + height * 0.117 + 'px Arial, sans-serif';
  if ('letterSpacing' in c) c.letterSpacing = height * 0.021 + 'px';
  c.fillText('ANN ARBOR, MICHIGAN', margin, height * (wrap ? 0.825 : 0.78));
  if ('letterSpacing' in c) c.letterSpacing = '0px';
  postmark(c, width - margin - height * 0.46, height / 2, height * 0.864, date);
}

export function printPhoto(canvas, frame, layout, title, date) {
  const {
    box: { left, top, w, h },
    across,
    down,
    margin,
    footer
  } = layout;
  if (canvas.width !== across) canvas.width = across;
  if (canvas.height !== down) canvas.height = down;
  const c = canvas.getContext('2d', { alpha: false });
  if (footer) {
    c.fillStyle = '#fcf8eb';
    c.fillRect(0, 0, across, down);
  }
  c.imageSmoothingQuality = 'high';
  c.drawImage(frame, left, top, w, h, margin, margin, across - 2 * margin, down - margin - footer);
  if (footer) {
    c.save();
    c.translate(0, down - footer);
    caption(c, title, date, across, footer, margin);
    c.restore();
  }
}
