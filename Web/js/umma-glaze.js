// Original slip and underglaze patterns for the three Korean vessels.
// A complete turn runs across the sheet from left to right, with the
// front in the middle. The display and the close-up use the same art.
const tau = Math.PI * 2;

function paint(g, body) {
  g.fillStyle = body;
  g.fillRect(0, 0, 760, 360);
  g.lineCap = g.lineJoin = 'round';
  const stroke = (s, ink, w) => {
    g.lineWidth = w;
    g.strokeStyle = ink;
    g.stroke(new Path2D(s));
  };
  const fill = (s, ink) => {
    g.fillStyle = ink;
    g.fill(new Path2D(s));
  };
  const ring = (y, w, ink) => {
    g.fillStyle = ink;
    g.fillRect(0, y, 760, w);
  };
  const stamp = (x, y, a, sx, sy, fn) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.scale(sx, sy);
    fn();
    g.restore();
  };
  const dot = (x, y, w, h, c, a = 0) => {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, w, h, a, 0, tau);
    g.fill();
  };
  return { stroke, fill, stamp, ring, dot };
}

function celadon(g) {
  const { stamp, stroke, ring, dot, fill } = paint(g, '#94b5a7');
  const slip = '#f8f4df',
    ink = '#293d39';
  for (const y of [16, 21, 44, 48, 305, 332, 352]) ring(y, 1.8, ink);
  for (const y of [13, 42, 309, 328]) ring(y, 2.4, slip);
  for (let i = 0; i < 20; i++)
    stamp(38 * i, 307, 0, 1, 1, () => {
      stroke('M0 9V18H27V8H20V13H9V3H37V9', slip, 3.2);
      stroke('M0 9V18H27V8H20V13H9V3H37V9', ink, 1.2);
    });
  function cloud() {
    const curl =
      'M-36 14Q-6 15-9 3C-10 -3-18 0-16 6C-11 13 8 3-2 -9C8 -16 19 -8 15 -2C12 4 6 -1 10 -4C26 -6 18 5 32 5L12 7Q-3 18-36 14Z';
    fill(curl, ink);
    stroke(curl, slip, 1.25);
  }
  const crane = () => {
    stroke('M-7 4L-70 12 M-7 8L-62 18', ink, 1.8);
    fill('M-8 0Q-7 -51-51 -62Q-52 -27-25 -2Z', ink);
    for (let i = 0; i < 7; i++) stroke('M-28 -3 Q-40 -18 ' + (-49 + 4.5 * i) + ' ' + (-59 + 4 * i), slip, 2.9);
    stroke('M10 3C31 21 46 -5 63 -12', ink, 9);
    stroke('M10 3C31 21 46 -5 63 -12', slip, 6);
    fill('M-41 4Q-2 -12 21 5Q16 20-9 13Z', slip);
    stroke('M-41 4Q-2 -12 21 5M-41 4L-9 13', ink, 1.3);
    fill('M-32 1Q-54 -40-7 -66Q-19 -48-4 -35Q7 -22 10 5Z', slip);
    for (let i = 0; i < 7; i++)
      stamp(-28 + 5.1 * i, -10 + 0.25 * i, -0.12 + i * 0.088, 1, 1, () => {
        fill('M0 0Q-12 -15-6 -40Q-6 -22 3 -14Z', ink);
      });
    dot(62, -12, 8, 4.5, ink, -0.2);
    dot(64, -13, 1.3, 1.3, slip);
    fill('M66 -11L92 -17L65 -15Z', ink);
    stroke('M57 -16L66 -16', '#b04a36', 2.8);
  };
  for (let j = 0; j < 3; j++) {
    const x = 119 + j * 253;
    stamp(x - 4, 138 + (j % 2) * 22, j % 2 ? -0.14 : 0.14, 1.2, 1.05, crane);
    stamp(x - 70, 219, 0.2, 1.33, 1.22, cloud);
    stamp(x + 62, 76, -0.09, -1, 1, cloud);
    stamp(x + 43, 255, 0.22, 1, 1, () => {
      for (const s of [-1, 1])
        stamp(0, 0, 0, s, 1, () => {
          const wing = 'M0 -4C41 -53 65 -17 33 -5 C68 12 13 40 1 0Z';
          fill(wing, slip);
          stroke(wing, ink, 2.4);
          dot(28, -14, 9, 5, ink, -0.42);
          dot(22, 8, 7, 4, ink, 0.45);
        });
      dot(0, 0, 3, 14, ink);
    });
  }
}

function dragon(g) {
  const { stamp, stroke, fill, dot, ring } = paint(g, '#e9e2cc');
  const iron = '#5d301ee0',
    wash = '#936037b0';
  for (const y of [13, 18, 45, 51, 311, 320, 344]) ring(y, 3, y % 2 ? iron : wash);
  // Loose coils with two different brush weights and exposed clay.
  for (let j = 0; j < 3; j++) {
    const y = 78 + j * 77;
    stamp(0, y, 0, 1, 1, () => {
      const curl = 'M0 0C75 30 175 -21 244 9S411 52 495 25S652 -43 760 0';
      stroke(curl, wash, 13);
      stroke(curl, iron, 6);
      for (let i = 0; i < 65; i++) {
        const x = 11.62 * i,
          y = 8 + 23 * Math.sin(x * 0.009 - 1.34) + 10 * Math.sin(0.024 * x - 0.18);
        stamp(x, y, Math.sin(i * 4) * 0.2, 1, 1 + 0.26 * Math.sin(i * 7 + j), () => {
          stroke('M-3 0Q-5 29 11 17', i % 4 ? iron : wash, 3.8);
        });
      }
    });
  }
  const spiral = 'M-64 39C-40 24-39 -36 3 -36 C56 -36 48 26 9 26C-21 26-23 -15 1 -15C25 -15 18 10 6 6';
  stamp(349, 136, -0.4, 1.35, 1.24, () => {
    fill('M-62 4Q-4 -29 62 -5Q55 44 -15 27Z', '#ded9bc');
    stroke('M-100 -8 Q-48 -24-10 -14Q82 -30 96 -7', iron, 7);
    for (const s of [-1, 1])
      stamp(s * 29, 0, s * 0.15, s, 1, () => {
        dot(0, 0, 12, 11, iron);
        dot(0, -1, 8, 6, '#d9d2b7');
        dot(-3, 0, 4.5, 5, iron);
        stroke('M15 -10 Q72 -76 79 -32 Q75 -12 66 -29 M8 14 Q69 17 55 0 M17 26 Q76 44 82 -4', iron, 4.25);
      });
    stroke('M-37 21 Q-3 43 37 21 M-4 29 Q-10 53 23 67', iron, 6.5);
  });
  for (const [x, y, s] of [
    [625, 152, -0.79],
    [232, 267, 0.68],
    [82, 176, 0.62],
    [451, 219, -1.2]
  ]) {
    stamp(x, y, -0.35, s, Math.abs(s), () => {
      stroke(spiral, wash, 13);
      stroke(spiral, iron, 6);
      stroke('M-58 33Q-11 71 30 40 M34 -28Q84 4 48 39', iron, 4);
    });
  }
}

function peonies(g) {
  const { stamp, stroke, ring, dot, fill } = paint(g, '#eeeada');
  const blue = '#143d74',
    delft = '#214d8ecc',
    mid = '#5f83afb0';
  for (const y of [6, 13, 57, 64, 316, 322, 344]) ring(y, 2.7, y === 57 ? mid : blue);
  for (let i = 0; i < 16; i++)
    stamp(47.5 * i + 24, 43, 0, 1.28, 0.75, () => {
      stroke('M-16 14Q-8-50 0-9Q8 -50 16 14 M-5 4Q0-6 5 4', delft, 2.8);
    });
  function leaf() {
    const l = 'M0 0Q4 -31 36 -33L30 -26Q51 -32 63 -27Q47 -18 37 -9L41 -9Q30 3 0 0Z';
    fill(l, mid);
    stroke(l, delft, 1.85);
    stroke('M-7 5Q16 -17 46 -23M11 -7L20 -21M27 -17L23 -9', blue, 1.7);
  }
  function flower() {
    for (let n = 0; n < 3; n++) {
      const petals = 9 - n * 2,
        r = 1 - 0.26 * n;
      for (let i = 0; i < petals; i++)
        stamp(0, 0, (tau * i) / petals + n, r, r, () => {
          const p = 'M-3 3Q-44 -29 -24 -56C-23 -68-12 -55-7 -64C-1 -72 9 -67 13 -60Q40 -66 27 -29Q19 1 -3 3Z';
          fill(p, i % 2 ? '#9fb5cd' : '#c3d2dd');
          stroke(p, delft, 2.25);
          fill('M0 1 Q-22 -15-21 -44Q-8 -23-6 -45Q7 -24 17 -51Q20 -20 0 1Z', mid);
          for (let k = 0; k < 4; k++) stroke('M-4 -7Q4 -16 ' + (k * 10 - 17) + ' ' + (-44 + 7 * Math.cos(k)), delft, 2.6);
        });
    }
    dot(0, 0, 14, 14, blue);
    for (let i = 0; i < 16; i++) dot(Math.cos(i * 2.7) * i, Math.sin(i * 2.7) * i, 1.9, 1.8, '#eee4bd');
  }
  for (const [x, y, s] of [
    [140, 229, -0.85],
    [411, 197, 1],
    [651, 223, -0.91]
  ]) {
    stamp(x, y, 0.12, s, Math.abs(s), () => {
      stroke('M-79 86Q28 52 0 0M-65 80Q-135 -2-73 -43Q-23 -72 23 -64M33 54 Q85 47 103 -1', blue, 4);
      for (const [u, v, a] of [
        [-35, 66, 0.72],
        [-25, 64, -0.1],
        [-52, 75, 3.68],
        [-92, -15, -1.23],
        [95, 21, 0.68],
        [78, 27, -0.48],
        [6, -63, -1.1],
        [6, -63, -0.12]
      ]) {
        stamp(u, v, a, 1, 1, leaf);
      }
      flower();
    });
  }
}
export const glazes = { celadon, dragon, peonies };
