import { lettering } from './metalwork.js';
import { pianoFinish } from './hill-piano.js';

// One sheet, painted on first approach and released along with the hall.
// The tiny bright centre of each rosette is picked out by the bloom pass.
export function hillArt() {
  const { map, tile } = lettering('Hill Auditorium finishes', 2048, 1024);
  let seed = 1913;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function wash(g, x, y, w, h, ...colours) {
    const p = g.createLinearGradient(x, y, x, y + h);
    colours.forEach((c, i) => p.addColorStop(i / (colours.length - 1), c));
    g.fillStyle = p;
    g.fillRect(x, y, w, h);
  }
  function radial(g, x, y, w, h, ...colours) {
    g.save();
    g.translate(x, y);
    g.scale(w, h);
    const p = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    colours.forEach((c, i) => p.addColorStop(i / (colours.length - 1), c));
    g.fillStyle = p;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }
  function inset(g, pad, w, h, c, line) {
    g.lineWidth = line;
    g.strokeStyle = c;
    g.strokeRect(pad, pad, w - 2 * pad, h - 2 * pad);
  }
  function disc(g, x, y, r, colour) {
    g.fillStyle = colour;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  const art = { map };
  // Unpainted brass, woodwork and stone sample white at UV (0,0).
  tile(64, 448, () => {});
  const context = map.image.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, 64, 64);
  // Plank grain turns through a right angle in each parquet square.
  art.parquet = tile(1064, 448, (g, w, h) => {
    wash(g, 0, 0, w, h, '#995a32', '#cea471');
    for (let j = 0; j < 20; j++)
      for (let i = 0; i < 48; i++) {
        g.save();
        g.translate((i + 0.5) * 22, (j + 0.5) * 22);
        if ((i + j) % 2) g.rotate(Math.PI / 2);
        g.fillStyle = ['#d0975f', '#e4b476', '#f2c589', '#dda970', '#e6b477'][Math.floor(rand() * 5)];
        g.fillRect(-11, -11, 21.7, 21.7);
        g.fillStyle = 'rgba(96,46,15,.19)';
        for (let k = 0; k < 4; ++k) g.fillRect(-11, k * 5.5 - 11, 22, 0.85);
        g.fillStyle = 'rgba(255,245,191,.2)';
        for (let k = 0; k < 3; ++k) g.fillRect(-11, rand() * 21 - 11, rand() * 22, 1.2);
        g.restore();
      }
    radial(g, w / 2, h * 0.47, w * 0.68, h * 0.88, '#fff0be38', '#c69a5f08', '#6d260a68', '#441b12db');
    radial(g, w * 0.376, h * 0.43, 96, 45, '#442212e6', '#67381000');
    radial(g, w * 0.283, h * 0.43, 28, 32, '#32180ddb', '#733b1400');
    inset(g, 8, w, h, '#622f20', 3);
    inset(g, 14, w, h, '#945124', 1.5);
  });
  art.terrazzo = tile(920, 448, (g, w, h) => {
    wash(g, 0, 0, w, h, '#795940', '#cfb990', '#d4c7ad', '#e2dac4', '#a89578');
    for (let i = 0; i < 22; i++)
      for (let j = 0; j < 10; j++) {
        g.fillStyle = 'rgba(75,49,35,' + (0.015 + rand() * 0.06) + ')';
        g.fillRect((i * w) / 22, (j * h) / 10, w / 22, h / 10);
        g.strokeStyle = '#fceccc73';
        g.strokeRect((i * w) / 22, (j * h) / 10, w / 22, h / 10);
      }
    for (let x = -2; x <= 2; ++x) {
      const u = w * (0.5 + x * 0.182);
      radial(g, u, h, 64, h * 0.76, '#fffefaee', '#fffef452', '#fff8e100');
      radial(g, u, h * 0.48, 34, h * 0.32, '#fffce5ba', '#ffebbf4c', '#ffdda600');
    }
    for (let i = 0; i < 10000; ++i) {
      g.fillStyle = i % 2 ? '#4b2f241a' : '#fffeea52';
      g.fillRect(w * rand(), h * rand(), 1.35, 0.92);
    }
    inset(g, 16, w, h, '#866343', 4);
    inset(g, 23, w, h, '#866343', 1.5);
  });

  art.light = tile(216, 216, (g, w, h) => {
    wash(g, 0, 0, w, h, '#715031', '#42271e', '#281c19', '#513524');
    for (const [r, c] of [
      [95, '#332017'],
      [88, '#8f5d2d'],
      [84, '#b98d52'],
      [81, '#462419'],
      [70, '#331c10'],
      [63, '#f7cb8c']
    ])
      disc(g, w / 2, h / 2, r, c);
    for (let i = 0; i < 42; i++) {
      const a = (i * Math.PI) / 21;
      disc(g, w / 2 + Math.cos(a) * 76, h / 2 + Math.sin(a) * 76, 3.6, '#dda75e');
    }
    for (const x of [0, w])
      for (const y of [12, h - 12]) {
        disc(g, x, y, 19, '#a56a35');
        disc(g, x, y, 15, '#50301e');
        disc(g, x, y, 10, '#d4a050');
      }
    radial(g, w / 2, h / 2, 102, 102, '#fff', '#fff', '#ffdc9f38', '#fdb45900');
    disc(g, w / 2, h / 2, 54, '#fffae5');
  });
  art.lattice = tile(184, 216, (g, w, h) => {
    g.fillStyle = '#241510';
    g.fillRect(0, 0, w, h);
    for (const s of [-1, 1])
      for (let y = -4; y < 9; ++y) {
        g.beginPath();
        g.moveTo(0, (y * h) / 4);
        g.lineTo(w, ((y + s * 4) * h) / 4);
        g.strokeStyle = '#9a622e';
        g.lineWidth = 11;
        g.stroke();
        g.strokeStyle = '#edd095';
        g.lineWidth = 5.5;
        g.stroke();
      }
  });
  art.seal = tile(216, 216, (g, w, h) => {
    wash(g, 0, 0, w, h, '#78908a', '#556467');
    for (const [r, c] of [
      [102, '#543716'],
      [97, '#eab766'],
      [83, '#b78037'],
      [77, '#283745']
    ])
      disc(g, w / 2, h / 2, r, c);
    g.font = 'bold 106px Georgia,serif';
    g.textAlign = 'center';
    g.fillStyle = '#f6ca69';
    g.fillText('M', w / 2, h / 2 + 35);
  });
  art.panel = tile(376, 216, (g, w, h) => {
    wash(g, 0, 0, w, h, '#48291c', '#843e23', '#925233', '#6a311d');
    inset(g, 10, w, h, '#3a1b13', 6);
    inset(g, 15, w, h, '#ce8e52', 3);
    inset(g, 24, w, h, '#582715', 3);
    for (let i = 0; i < 84; i++) {
      g.fillStyle = '#3c120f14';
      g.fillRect(26 + rand() * (w - 54), 25, rand() * 3, h - 50);
    }
  });
  art.glass = tile(368, 216, (g, w, h) => {
    wash(g, 0, 0, w, h, '#757c84', '#d4d7cf', '#b4c4c8', '#707e86');
    inset(g, 7, w, h, '#432d21', 13);
    inset(g, 19, w, h, '#d4ac57', 9);
    inset(g, 27, w, h, '#664426', 4);
    g.fillStyle = '#423937';
    for (let i = 1; i < 6; i++) g.fillRect((i * w) / 6 - 2, 0, 4, h);
    for (let j = 1; j < 3; j++) g.fillRect(0, (j * h) / 3 - 2, w, 4);
    for (const x of [w / 6, w / 2, (w * 5) / 6]) {
      disc(g, x, h / 2, 35, '#493326');
      disc(g, x, h / 2, 30, '#dfb356');
      disc(g, x, h / 2, 23, '#ede9d3');
    }
  });
  art.pipe = tile(112, 216, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, 0);
    ['#593017', '#aa6623', '#f4bd61', '#ffed9c', '#e4ac49', '#bd782b', '#fdd58b', '#81501e', '#351c11'].forEach((c, i) =>
      grad.addColorStop(i / 8, c)
    );
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    wash(g, 0, 0, w, h, '#4a190e38', '#fffacb17', '#f0944900', '#fffcdb32', '#4e210a42');
  });
  art.carpet = tile(216, 216, (g, w, h) => {
    g.fillStyle = '#702335';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 16; j++) {
        const x = ((i + (j % 2 ? 1 : 0.5)) * w) / 16,
          y = (j * h) / 16;
        disc(g, x, y, 3.6, '#4d1725');
        disc(g, x, y, 1.9, '#b86e53');
      }
  });
  art.door = tile(192, 216, (g, w, h) => {
    wash(g, 0, 0, w, h, '#63331f', '#a96240', '#733623', '#582712');
    inset(g, 9, w, h, '#431f18', 3);
    for (const [r, c] of [
      [45, '#411d19'],
      [41, '#cfaa62'],
      [37, '#4b2d19'],
      [33, '#c4af8d']
    ])
      disc(g, w / 2, h * 0.38, r, c);
  });
  art.trim = tile(168, 216, (g, w, h) => {
    wash(g, 0, 0, w, h, '#405257', '#617574', '#454840');
    inset(g, 12, w, h, '#e2ae62', 4);
    for (const [r, c] of [
      [65, '#c1894c'],
      [60, '#4b5555'],
      [54, '#cf9256'],
      [51, '#495358']
    ])
      disc(g, w / 2, h / 2, r, c);
  });
  // One pair of dark wood leaves in the blue panelling. Keep the
  // brass push bars in the mesh so they catch the aisle light.
  art.service = tile(154, 168, (g, w, h) => {
    wash(g, 0, 0, w, h, '#321d16', '#4d231a', '#85422b', '#52281d');
    for (const x of [0, w / 2]) {
      g.fillStyle = '#1e1210';
      g.fillRect(x, 0, 3, h);
      g.save();
      g.translate(x + 3, 4);
      const W = w / 2 - 5;
      for (const H of [78, 51]) {
        inset(g, 4, W, H, '#381a13', 3);
        inset(g, 7, W, H, '#bd7742', 2);
        inset(g, 10, W, H, '#4b2018', 1);
        g.translate(0, H + 5);
      }
      g.restore();
      g.fillStyle = '#967244';
      g.fillRect(x + 6, h - 15, w / 2 - 9, 11);
    }
  });
  art.slate = tile(116, 168, (g, w, h) => {
    wash(g, 0, 0, w, h, '#2e363f', '#445160', '#3b4751', '#2d353a');
    inset(g, 4, w, h, '#566369', 2);
    inset(g, 7, w, h, '#323939', 3);
    inset(g, 12, w, h, '#776854', 1);
    inset(g, 13, w, h, '#495756', 1);
  });
  art.piano = pianoFinish(tile);
  art.label = (name, w = 336, h = 88) =>
    tile(w, h, (g, W, H) => {
      wash(g, 0, 0, W, H, '#6f4533', '#51302c', '#34201c');
      inset(g, 5, W, H, '#d8b27b', 2);
      g.fillStyle = '#ffedbf';
      g.font = '600 ' + Math.round(H * 0.51) + 'px Georgia,serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(name, W / 2, H * 0.54, W - 26);
    });
  return art;
}
