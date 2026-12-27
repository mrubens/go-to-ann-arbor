// Original tile studies for the Cook building and the Lawyers Club.
// One sheet for all the stone, carved oak, heraldic glass and desk lights.
import { print } from './metalwork.js';

const tau = 2 * Math.PI;
const tinctures = ['#003d79', '#93272a', '#234f3b', '#72304d', '#28578d', '#604321', '#1a304a'];
function heraldry(g, x, y, r, i) {
  const colour = tinctures[i % tinctures.length];
  g.save();
  g.translate(x, y);
  g.scale(r, r);
  const circle = (rad, c) => {
    g.beginPath();
    g.arc(0, 0, rad, 0, tau);
    g.fillStyle = c;
    g.fill();
  };
  circle(1, '#28201b');
  circle(0.89, '#eed387');
  circle(0.8, colour);
  for (let k = 0; k < 16; k++) {
    g.rotate(tau / 16);
    g.fillStyle = colour;
    g.fillRect(-0.03, 0.787, 0.066, 0.145);
  }
  g.beginPath();
  g.moveTo(-0.51, -0.49);
  g.lineTo(0.51, -0.49);
  g.quadraticCurveTo(0.56, 0.45, 0, 0.64);
  g.quadraticCurveTo(-0.56, 0.45, -0.51, -0.49);
  g.fillStyle = '#f6e8b3';
  g.fill();
  g.clip();
  g.fillStyle = tinctures[(i + 5) % tinctures.length];
  if (i % 3 === 0) {
    g.fillRect(-0.48, -0.46, 0.48, 0.48);
    g.fillRect(0, 0.02, 0.48, 0.52);
  } else if (i % 3 === 1) {
    g.fillRect(-0.12, -0.49, 0.24, 1.15);
    g.fillRect(-0.48, -0.18, 0.96, 0.17);
  } else {
    g.rotate(-0.79);
    for (let k = -1; k <= 1; k++) g.fillRect(0.33 * k - 0.09, -0.8, 0.18, 1.6);
  }
  g.restore();
}

// Broad stone mullions with pairs of slender pointed lights above them.
// Seal heights also determine the transoms cut into the end walls.
function glass(art, lanes, w, h, open = 0) {
  return art.tile(w, h, (g, w, h) => {
    const pitch = w / lanes,
      lead = '#493937';
    let seed = 13;
    const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    g.fillStyle = '#e6dbc5';
    g.fillRect(0, 0, w, h);
    const cols = 4,
      a = pitch / cols,
      b = 1.42 * a;
    for (let i = 0; i < lanes * cols; i++)
      for (let j = 0; j < h / b; j++) {
        const t = Math.floor(rand() * 16);
        g.fillStyle = 'rgb(' + (215 + t) + ',' + (218 + t) + ',' + (209 + t) + ')';
        g.fillRect(i * a, j * b, a, b);
        g.strokeStyle = 'rgba(60,48,37,.68)';
        g.lineWidth = 1.42;
        g.strokeRect(i * a, j * b, a, b);
      }
    const beam = (x, y, ww, hh) => {
      g.fillStyle = lead;
      g.fillRect(x, y, ww, hh);
      g.fillStyle = '#96785d';
      g.fillRect(x + ww * 0.23, y + hh * 0.2, ww * 0.46, hh * 0.6);
    };
    for (let i = 0; i < lanes; i++) {
      const x = i * pitch;
      for (const dir of [-1, 1]) {
        const y = h * 0.211;
        const point = x + (0.5 + 0.25 * dir) * pitch;
        g.strokeStyle = lead;
        g.lineWidth = 4.8;
        g.beginPath();
        g.moveTo(point - pitch * 0.239, y - pitch * 0.224);
        g.quadraticCurveTo(point - pitch * 0.228, y - pitch * 0.52, point, y - pitch * 0.61);
        g.quadraticCurveTo(point + pitch * 0.228, y - pitch * 0.52, point + pitch * 0.239, y - pitch * 0.224);
        g.stroke();
      }
      beam(x + pitch * 0.475, 0, pitch * 0.05, 0.186 * h);
      if (i) beam(x - pitch * 0.047, 0, pitch * 0.094, h);
      heraldry(g, x + pitch * 0.5, h * (open ? 0.71 : 0.346), pitch * 0.231, i + open);
      if (!open) heraldry(g, x + pitch * 0.5, h * 0.818, pitch * 0.215, (i + 3) * 3);
    }
    for (const y of open ? [0.49] : [0.18, 0.685]) beam(0, y * h, w, 8);
  });
}
function blocks(plain) {
  return (g, w, h) => {
    const colours = plain
      ? ['#c0a488', '#d0b498', '#cab099', '#c3aa8e', '#c6aa8c']
      : [
          '#a29887',
          '#ae927b',
          '#b9ab97',
          '#8d8272',
          '#aaa091',
          '#8a725f',
          '#bfab92',
          '#a28465',
          '#986849',
          '#bca996',
          '#918580',
          '#9a8c80',
          '#a99681',
          '#96795f',
          '#94725b',
          '#7a7169',
          '#c2b4a0'
        ];
    let seed = 1523;
    const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    g.fillStyle = plain ? '#9e836b' : '#c3b9a0';
    g.fillRect(0, 0, w, h);
    const courses = plain ? 16 : 23;
    for (let row = 0; row < courses; row++) {
      const y = (h * row) / courses,
        b = h / courses;
      for (let x = -25 * rand(); x < w;) {
        const a = (plain ? 26 : 15) + rand() * (plain ? 37 : 34);
        g.fillStyle = colours[Math.floor(rand() * colours.length)];
        g.fillRect(x, y, a - 0.94, b - 0.91);
        g.fillStyle = rand() > 0.5 ? 'rgba(25,8,3,.096)' : 'rgba(255,221,177,.09)';
        g.beginPath();
        g.moveTo(x + 1, y + 1);
        g.lineTo(x + a - 1, y + b * rand());
        g.lineTo(x + a - 1, y + b - 1);
        g.lineTo(x + 1, y + b - 1);
        g.fill();
        if (!plain && rand() < 0.19) {
          g.fillStyle = '#c1b39e';
          g.fillRect(x, y + b * 0.5, a, 0.88);
          g.fillStyle = 'rgba(53,37,21,.19)';
          g.fillRect(x, y + b * 0.5 + 0.88, a, b * 0.5 - 1.7);
        }
        g.fillStyle = 'rgba(42,26,15,.26)';
        g.fillRect(x, y, a - 1, 1.52);
        g.fillRect(x, y, 1, b - 1);
        g.fillStyle = 'rgba(255,244,217,.26)';
        g.fillRect(x, y + b - 2.5, a - 1, 1.38);
        x += a;
      }
    }
    for (let k = 0; k < 1300; k++) {
      g.fillStyle = k % 2 ? 'rgba(241,208,151,.14)' : 'rgba(42,25,10,.093)';
      g.fillRect(rand() * w, rand() * h, 1 + rand() * 5, rand() * 2.5);
    }
  };
}

function recess(g, x, y, w, h, style) {
  for (const [inset, c] of [
    [0, '#301a12'],
    [2, '#986342'],
    [5, '#63381f'],
    [8, '#26140b'],
    [12, style]
  ]) {
    g.fillStyle = c;
    g.fillRect(x + inset, y + inset, w - inset * 2, h - inset * 2);
  }
}
function vault(g, w, h) {
  recess(g, 0, 0, w, h, '#472923');
  for (const s of [-1, 1]) {
    g.save();
    g.translate(w / 2, h / 2);
    g.scale(s, s);
    for (let k = 0; k < 36; k++) {
      g.fillStyle = k % 2 ? '#c49b4e' : '#a97e43';
      g.fillRect(-106 + k * 6, -115, 4, 4);
    }
    for (let i = 0; i < 2; i++) {
      g.save();
      g.rotate(i * Math.PI * 0.5);
      for (let j = -3; j <= 3; j++) {
        g.fillStyle = j % 2 ? '#936837' : '#b89351';
        g.beginPath();
        g.arc(j * 27, -94, 3.2, 0, tau);
        g.fill();
      }
      g.restore();
    }
    g.restore();
  }
  g.translate(w / 2, h / 2);
  for (let i = 0; i < 8; i++) {
    g.rotate(tau / 8);
    g.fillStyle = i % 2 ? '#9d7443' : '#b58540';
    g.beginPath();
    g.moveTo(0, -81);
    g.lineTo(9, -51);
    g.lineTo(0, -39);
    g.lineTo(-9, -51);
    g.fill();
  }
  heraldry(g, 0, 0, 35, 5);
}
function libraryWall(g, w, h) {
  g.fillStyle = '#573323';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 6; i++) {
    recess(g, (i * w) / 6, 5, w / 6, h * 0.41, '#653b27');
    const x = (i * w) / 6 + w / 12;
    g.lineJoin = 'round';
    for (const a of [-1, 1]) {
      g.strokeStyle = '#aa764b';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x + 21 * a, h * 0.368);
      g.lineTo(x + 21 * a, 61);
      g.quadraticCurveTo(x + 21 * a, 43, x, 27);
      g.lineTo(x, 58);
      g.stroke();
      g.strokeStyle = '#311a0d';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x + a * 5, 66);
      g.lineTo(x + a * 14, 52);
      g.lineTo(x + a * 14, h * 0.32);
      g.stroke();
    }
    for (let j = 0; j < 3; j++) {
      g.fillStyle = '#a77442';
      g.beginPath();
      g.arc(x, h * 0.32 + j * 8, 4 - j * 0.64, 0, tau);
      g.fill();
    }
  }
  for (let i = 0; i < 3; i++) {
    const a = (i * w) / 3,
      u = w / 3,
      top = h * 0.46;
    recess(g, a, top - 9, u, h - top + 8, '#2e1b14');
    const step = (h - top - 15) / 6;
    for (let j = 0; j < 6; j++) {
      const y = top + step * j;
      const hue = ['#ab7343', '#98633b', '#845028', '#904a2f', '#754531', '#69361c'][j];
      for (let k = a + 11; k < a + u - 16; k += 8) {
        g.fillStyle = hue;
        g.fillRect(k, y + 4, 7.2, step - 6);
        g.fillStyle = 'rgba(41,20,9,' + (Math.sin(3 * k + j) * 0.5 + 0.5) * 0.37 + ')';
        g.fillRect(k, y + 4, 7, step - 6);
        g.fillStyle = j % 2 ? '#532222' : '#33261a';
        g.fillRect(k, y + 9, 7, 6);
        g.fillStyle = '#e6c576';
        g.fillRect(k + 0.5, y + 7, 6, 1.6);
        g.fillRect(k + 0.5, y + 12, 6, 1.6);
        g.fillRect(k + 0.5, y + step - 7, 6, 1.3);
      }
      g.fillStyle = '#b37035';
      g.fillRect(a + 8, y + step - 2, u - 16, 2);
    }
    const light = g.createRadialGradient(a + u / 2, top, 6, a + u / 2, top, u);
    light.addColorStop(0, 'rgba(255,226,132,.74)');
    light.addColorStop(0.49, 'rgba(255,164,56,.27)');
    light.addColorStop(1, 'rgba(32,12,4,0)');
    g.fillStyle = light;
    g.fillRect(a + 10, top - 6, u - 20, h - top);
  }
}
function plaque(g, w, h) {
  g.fillStyle = '#c9b8a2';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#85735c';
  g.lineWidth = 3;
  g.strokeRect(4, 4, w - 8, h - 8);
  for (const dy of [2, 0]) {
    const line = (txt, y) => print(g, txt, w / 2, y + dy, w - 38, 46, dy ? '#ede0ca' : '#51422e', 'bold 80px Georgia');
    line('The William W. Cook', 48);
    line('Legal Research Building', 103);
  }
}
export function lawArt(art) {
  return {
    end: glass(art, 7, 494, 592),
    side: glass(art, 4, 318, 592),
    stone: art.tile(448, 448, blocks(false)),
    ashlar: art.tile(304, 416, blocks(true)),
    stacks: art.tile(464, 526, libraryWall),
    coffer: art.tile(256, 256, vault),
    transom: glass(art, 8, 408, 212, 1),
    casement: glass(art, 3, 164, 230, 1),
    name: art.tile(512, 152, plaque)
  };
}
