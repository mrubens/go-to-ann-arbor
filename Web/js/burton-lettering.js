// Dark bronze plaques and terrazzo in one sheet. The corner is white
// for all of the unlettered geometry sharing this material.
import { lettering, print } from './metalwork.js';

export function artwork() {
  const { tile, map } = lettering('Burton Tower lettering', 1024, 1024);
  const ink = '#f1d69c',
    light = '#fdeabe';
  function plaque(w, h, rows) {
    return tile(w, h, (c, W, H) => {
      const bg = c.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#251c14');
      bg.addColorStop(0.46, '#4a3c27');
      bg.addColorStop(1, '#28231b');
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);
      c.strokeStyle = '#b5945e';
      c.lineWidth = 2;
      c.strokeRect(4, 4, W - 8, H - 8);
      if (H > 125) c.strokeRect(10, 10, W - 20, H - 20);
      for (const [text, y, w, h, name] of rows)
        print(c, text, W / 2, H * y, W * w, H * h, name ? ink : light, name || '600 72px Georgia');
    });
  }
  const front = plaque(512, 112, [['BURTON MEMORIAL TOWER', 0.5, 0.927, 0.35]]);
  map.image.getContext('2d').fillStyle = '#fff';
  map.image.getContext('2d').fillRect(0, 0, 4, 4);
  const title = plaque(512, 112, [['CHARLES BAIRD CARILLON', 0.5, 0.93, 0.35]]);
  const digits = ['1', '8', '9', '10'].map((text) => plaque(96, 112, [[text, 0.5, 0.38 * text.length, 0.56]]));
  const arrows = ['ELEVATOR', 'CARILLON   →', 'LOBBY   ↓', 'CARILLON   8 ↑'].map((text) =>
    plaque(320, 112, [[text, 0.5, 0.87, 0.37, 'bold 68px Helvetica']])
  );
  // A few irregular growth lines on the maple staves. Leave a white
  // base so each wooden handle can have its own cut and stain.
  const grain = tile(384, 112, (c, w, h) => {
    c.fillStyle = '#fffaf2';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 86; i++) {
      const s = i * 7.346;
      c.strokeStyle = 'rgba(90,54,29,' + (0.038 + 0.032 * Math.cos(i * 4.1)) + ')';
      c.lineWidth = 0.85 + 0.5 * Math.sin(i * 6.1);
      const y = (i * h) / 86;
      c.beginPath();
      c.moveTo(0, y);
      c.bezierCurveTo(w * 0.38, y + Math.cos(s) * 6, w * 0.67, y + Math.sin(s) * 4, w, y + Math.sin(i) * 0.94);
      c.stroke();
    }
  });
  const dedication = plaque(512, 316, [
    ['IN MEMORY OF', 0.2, 0.43, 0.073],
    ['MARION LEROY BURTON', 0.38, 0.87, 0.114],
    ['PRESIDENT OF THE UNIVERSITY', 0.56, 0.72, 0.066],
    ['1920    •    1925', 0.703, 0.38, 0.074],
    ['DEDICATED IN 1936', 0.842, 0.464, 0.064]
  ]);
  const gift = plaque(512, 316, [
    ['THE CARILLON', 0.19, 0.55, 0.096],
    ['GIFT OF CHARLES BAIRD', 0.36, 0.794, 0.092],
    ['CLASS OF 1895', 0.5, 0.45, 0.07],
    ['53 BELLS     •     JOHN TAYLOR & CO.', 0.693, 0.812, 0.064],
    ['LOUGHBOROUGH, ENGLAND', 0.828, 0.618, 0.056]
  ]);
  const chamber = plaque(512, 316, [
    ['THE BELL CHAMBER', 0.205, 0.83, 0.105],
    ['Take the elevator to 8', 0.433, 0.79, 0.097],
    ['Climb 39 steps to the bells', 0.583, 0.863, 0.095],
    ['LOOKOUT ON 10', 0.809, 0.57, 0.078]
  ]);
  const instrument = plaque(512, 316, [
    ['CHARLES BAIRD CARILLON', 0.205, 0.875, 0.094],
    ['The smallest bell weighs 15 pounds.', 0.428, 0.88, 0.08],
    ['The largest weighs 12 tons.', 0.568, 0.851, 0.086],
    ['CAST IN BRONZE', 0.811, 0.56, 0.078]
  ]);
  const foundry = plaque(324, 56, [['JOHN TAYLOR & CO.   •   1936', 0.5, 0.87, 0.48]]);
  return { map, front, title, foundry, digits, arrows, dedication, gift, chamber, instrument, grain };
}
