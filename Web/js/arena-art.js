// The lettering, scoreboard and end windows share one texture per venue.
// Draw the paint on each playing surface in metres, in the same frame as
// the goal and basket mounts. No downloaded graphics or extra requests.
import * as THREE from 'three/webgpu';
import { MOBILE } from './device-tier.js';
import { BLOCK_M } from './block-m.js';
import { drawSheet } from './hockey-rink.js';
import { lettering, print } from './metalwork.js';

const blue = '#00274c',
  gold = '#ffcb05',
  white = '#f8faf7';
const slab = '900 96px Arial, sans-serif';

function block(g, x, y, width, trim = 0) {
  g.beginPath();
  BLOCK_M.forEach(([u, v], i) => {
    const a = x + (u * width) / 10,
      b = y - (v * width) / 10;
    if (i) g.lineTo(a, b);
    else g.moveTo(a, b);
  });
  g.closePath();
  if (trim) {
    g.lineWidth = trim * 2;
    g.strokeStyle = blue;
    g.stroke();
  }
  g.fillStyle = gold;
  g.fill();
}

function board(g, w, h, hockey) {
  g.fillStyle = '#090f19';
  g.fillRect(0, 0, w, h);
  const sky = g.createLinearGradient(0, 0, w, h);
  sky.addColorStop(0, '#0c5183');
  sky.addColorStop(0.55, blue);
  sky.addColorStop(1, '#09162f');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h * 0.69);
  g.fillStyle = '#ffffff0a';
  for (let i = -1; i < 9; i++) {
    g.beginPath();
    g.moveTo(i * 73, 0);
    g.lineTo(i * 73 + 32, 0);
    g.lineTo(i * 73 - 62, h * 0.69);
    g.lineTo(i * 73 - 94, h * 0.69);
    g.fill();
  }
  block(g, w * 0.5, h * 0.34, w * 0.376);
  g.fillStyle = gold;
  g.fillRect(0, h * 0.68, w, 4);
  print(g, 'MICHIGAN', w * 0.18, h * 0.765, w * 0.237, 15, white, slab);
  print(g, 'GUEST', w * 0.82, h * 0.765, w * 0.17, 15, white, slab);
  for (const x of [0.18, 0.82]) print(g, '0', w * x, h * 0.897, 23, 33, gold, slab);
  print(g, '20:00', w * 0.5, h * 0.82, 123, 36, '#ffebaa', 'bold 72px monospace');
  print(g, hockey ? 'PERIOD  1' : '1ST HALF', w * 0.5, h * 0.945, 69, 10, white);
}

function archedWindow(g, w, h) {
  g.fillStyle = '#793e2c';
  g.fillRect(0, 0, w, h);
  g.beginPath();
  g.arc(w * 0.5, w * 0.5 + 9, w * 0.48, Math.PI, Math.PI * 2);
  g.lineTo(0.98 * w, h);
  g.lineTo(0.02 * w, h);
  g.closePath();
  g.clip();
  const light = g.createLinearGradient(0, 0, 0, h);
  light.addColorStop(0, '#88a7b2');
  light.addColorStop(0.57, '#f3f8f6');
  light.addColorStop(1, '#b9c6c9');
  g.fillStyle = light;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#394555';
  const arc = w * 0.5 + 9;
  for (let i = 0; i <= 10; i++) {
    g.lineWidth = i % 2 ? 3 : 7;
    g.beginPath();
    g.moveTo(w * 0.5, arc);
    g.lineTo(w * 0.5 - 0.48 * w * Math.cos((i * Math.PI) / 10), arc - 0.48 * w * Math.sin((i * Math.PI) / 10));
    g.moveTo((0.02 + 0.096 * i) * w, arc);
    g.lineTo((0.02 + 0.096 * i) * w, h);
    g.stroke();
  }
  for (const r of [0.16, 0.34, 0.48]) {
    g.lineWidth = 6;
    g.beginPath();
    g.arc(w * 0.5, arc, w * r, Math.PI, Math.PI * 2);
    g.stroke();
  }
  for (let i = 0; i <= 6; i++) {
    g.fillStyle = '#364052';
    g.fillRect(0, arc + (i * (h - arc)) / 6 - 2, w, i % 3 ? 3 : 8);
  }
}

export function arenaArt(hockey) {
  const sheet = lettering(hockey ? 'Yost signs' : 'Crisler signs', 1024, 1024);
  const sign = (text, width, height, fg = gold, bg = blue) =>
    sheet.tile(width, height, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      print(g, text, w / 2, h / 2, w * 0.88, h * 0.58, fg, slab);
    });
  const screen = sheet.tile(512, 284, (g, w, h) => board(g, w, h, hockey));
  const name = sign(hockey ? 'YOST ICE ARENA' : 'CRISLER CENTER', 512, 84, white);
  const michigan = sign('M I C H I G A N', 512, 70);
  const cheer = sign('GO BLUE', 256, 70, blue, gold);
  const entry = sign(hockey ? 'ICE ACCESS' : 'COURT ACCESS', 512, 72);
  const emblem = sheet.tile(256, 184, (g, w, h) => {
    g.fillStyle = blue;
    g.fillRect(0, 0, w, h);
    block(g, w / 2, h / 2, 183);
  });
  const arch = hockey ? sheet.tile(256, 352, archedWindow) : null;
  const banners = Array.from('MICHIGAN', (letter) =>
    sheet.tile(112, 200, (g, w, h) => {
      g.fillStyle = blue;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = gold;
      g.lineWidth = 4;
      g.strokeRect(5, 5, w - 10, h - 10);
      print(g, letter, w * 0.5, h * 0.54, letter === 'I' ? 31 : 74, 94, gold, slab);
      g.fillStyle = gold;
      for (const y of [0.1, 0.87]) g.fillRect(0, y * h, w, 4);
    })
  );
  return { map: sheet.map, screen, name, michigan, cheer, entry, emblem, arch, banners };
}

export const courtWidth = 38,
  courtDepth = 23;

function hardwood(canvas) {
  const g = canvas.getContext('2d');
  const w = courtWidth,
    d = courtDepth;
  g.scale(canvas.width / w, canvas.height / d);
  g.translate(w * 0.5, d * 0.5);
  g.fillStyle = blue;
  g.fillRect(-w / 2, -d / 2, w, d);
  const l = 14.33,
    r = 7.62;
  g.save();
  g.beginPath();
  g.rect(-l, -r, l * 2, r * 2);
  g.clip();
  let seed = 1967;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let z = -r; z < r; z += 0.126) {
    for (let x = -l - random() * 2; x < l;) {
      const len = 0.83 + random() * 2.31,
        k = Math.floor(random() * 22);
      g.fillStyle = 'rgb(' + (238 - k * 0.55) + ',' + (205 - k) + ',' + (157 - 1.33 * k) + ')';
      g.fillRect(x, z, len + 0.004, 0.135);
      g.fillStyle = 'rgba(80,36,8,.13)';
      g.fillRect(x, z, len, 0.008);
      g.fillRect(x, z, 0.01, 0.126);
      g.fillStyle = 'rgba(255,244,210,.25)';
      g.fillRect(x, z + 0.017 + random() * 0.08, len, 0.015);
      x += len;
    }
  }
  g.restore();
  g.lineWidth = 0.055;
  g.strokeStyle = white;
  g.strokeRect(-l, -r, l * 2, r * 2);
  g.strokeStyle = blue;
  const arc = (x, r, start, end) => {
    g.beginPath();
    g.arc(x, 0, r, start, end);
    g.stroke();
  };
  g.fillStyle = blue;
  g.fillRect(-0.033, -r, 0.066, r * 2);
  arc(0, 1.83, 0, 2 * Math.PI);
  for (const s of [1, -1]) {
    g.save();
    if (s < 0) g.rotate(Math.PI);
    // The three-point arc meets the straight run before the corner.
    const rim = -12.755,
      key = -8.54,
      q = Math.acos((l - 12.755 + 1.035) / 6.75);
    arc(rim, 6.75, -q, q);
    const join = 6.75 * Math.sin(q);
    for (const k of [-1, 1]) {
      g.fillStyle = blue;
      g.fillRect(-l, k * join - 0.027, 2.61, 0.054);
      g.fillRect(key - 0.04, k * 6.9, 0.066, 0.72);
      for (let i = 0; i < 4; i++) g.fillRect(-12.1 + 1.02 * i, k * 2.02 - 0.17, 0.072, 0.34);
    }
    g.fillStyle = '#03345b';
    g.fillRect(-l, -1.83, l + key, 3.66);
    g.strokeStyle = white;
    g.strokeRect(-l, -1.83, l + key, 3.66);
    arc(rim, 1.22, -Math.PI / 2, Math.PI / 2);
    g.setLineDash([0.3, 0.31]);
    arc(key, 1.83, Math.PI / 2, 1.5 * Math.PI);
    g.setLineDash([]);
    g.strokeStyle = blue;
    arc(key, 1.83, -Math.PI / 2, Math.PI / 2);
    g.translate(-15.62, 0);
    g.rotate(-Math.PI * 0.5);
    print(g, 'M I C H I G A N', 0, 0, 12.6, 1.43, gold, slab);
    g.restore();
  }
  block(g, 0, 0, 6.37, 0.136);
  // Darken the apron near the first row and the basket supports.
  for (const s of [-1, 1]) {
    const shade = g.createRadialGradient(s * 17, 0, 0.3, s * 17, 0, 2.4);
    shade.addColorStop(0, '#000a');
    shade.addColorStop(1, '#0000');
    g.fillStyle = shade;
    g.fillRect(s * 17 - 2.5, -2.5, 5, 5);
    g.save();
    g.rotate(s < 0 ? Math.PI : 0);
    print(g, 'C R I S L E R   C E N T E R', 0, 8.65, 11.4, 0.85, white, slab);
    g.restore();
  }
}

export function playingSurface(hockey) {
  const canvas = document.createElement('canvas');
  canvas.width = MOBILE ? 1024 : 2048;
  canvas.height = canvas.width / 2;
  if (hockey) {
    drawSheet(canvas, true, (g) => {
      block(g, 0, 0, 7.9, 0.18);
      for (const s of [1, -1]) {
        g.save();
        if (s < 0) g.rotate(Math.PI);
        print(g, 'Y O S T    I C E    A R E N A', 0, 10.68, 10, 0.88, blue, slab);
        g.restore();
      }
    });
  } else hardwood(canvas);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.name = hockey ? 'Yost sheet' : 'Crisler maple';
  map.anisotropy = 8;
  return map;
}
