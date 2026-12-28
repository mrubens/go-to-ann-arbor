// One sheet per visit. Repeated ribs, carpet figures and carved doors
// share their ink. The semicircular sunburst has its own half of a row.
// Original drawings after the details in the Rackham restoration guide:
// https://rackham.umich.edu/downloads/rackham-building.pdf
import { lettering } from './metalwork.js';

const tau = 2 * Math.PI;
const gilt = '#e4a953',
  gold = '#ffc677',
  navy = '#221d38',
  red = '#c72e37',
  green = '#287065';
function rect(g, x, y, w, h, color) {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
}
function ring(g, x, y, r, color, width = 0) {
  g.beginPath();
  g.arc(x, y, r, 0, tau);
  if (width) {
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
  } else {
    g.fillStyle = color;
    g.fill();
  }
}
function petal(g, x, y, w, h, color) {
  g.beginPath();
  g.ellipse(x, y, w, h, 0, 0, tau);
  g.fillStyle = color;
  g.fill();
}
function orbit(g, x, y, n, fn) {
  g.save();
  g.translate(x, y);
  for (let i = 0; i < n; i++) {
    fn(i);
    g.rotate(tau / n);
  }
  g.restore();
}
function flower(g, x, y, r, a, b, n = 8) {
  ring(g, x, y, r, a);
  ring(g, x, y, r * 0.89, b, r * 0.066);
  orbit(g, x, y, n, () => petal(g, 0, r * 0.53, r * 0.097, r * 0.31, b));
  ring(g, x, y, r * 0.16, b);
}
function shade(g, w, h, colors, along = false) {
  const p = g.createLinearGradient(0, 0, along ? w : 0, along ? 0 : h);
  colors.forEach((c, i) => p.addColorStop(i / (colors.length - 1), c));
  rect(g, 0, 0, w, h, p);
}
function halo(g, x, y, w, h, color) {
  g.save();
  g.translate(x, y);
  g.scale(w, h);
  const p = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  p.addColorStop(0, color);
  p.addColorStop(1, 'rgba(0,0,0,0)');
  rect(g, -1, -1, 2, 2, p);
  g.restore();
}
function frame(g, w, h, ...lines) {
  let s = 0;
  for (const [size, ink] of lines) {
    s += size * 0.5;
    g.strokeStyle = ink;
    g.lineWidth = size;
    g.strokeRect(s, s, w - 2 * s, h - 2 * s);
    s += size * 0.5;
  }
}
function sunburst(g, w, h) {
  g.translate(w / 2, 0);
  g.scale(w / 1440, h / 720);
  rect(g, -720, 0, 1440, 720, '#584263');
  for (const [r, c] of [
    [719, '#34263e'],
    [712, '#db8c42'],
    [703, green],
    [696, '#558491'],
    [626, gold],
    [611, '#812b37'],
    [574, '#e5994a'],
    [564, '#76342f'],
    [560, '#bb4429'],
    [424, '#462032'],
    [416, '#ce7630'],
    [403, '#973e36'],
    [387, '#25182a'],
    [354, '#dc9b55'],
    [344, '#f38361'],
    [327, '#281325'],
    [317, '#d63565'],
    [255, '#240e24'],
    [243, '#bd1735'],
    [150, '#36182a'],
    [132, '#a02b43'],
    [114, '#122830'],
    [106, '#be5946'],
    [94, '#70222c'],
    [82, '#391a2b'],
    [70, '#502131']
  ])
    ring(g, 0, 0, r, c);
  // Slender rays, a scalloped shell, then the alternating floral fans.
  orbit(g, 0, 0, 76, () => {
    g.beginPath();
    g.moveTo(-7, 143);
    g.lineTo(-11, 319);
    g.lineTo(11, 319);
    g.lineTo(7, 143);
    g.fillStyle = '#291123';
    g.fill();
    petal(g, 0, 193, 5.9, 47, '#ac2134');
    petal(g, 0, 194, 3.2, 42, '#ffd1a0');
    ring(g, 0, 263, 10, '#c8274d');
    ring(g, 0, 264, 5.8, '#ffd7a6');
    rect(g, -9, 363, 21, 12, '#ac4939');
    rect(g, 7, 368, 9, 14, '#ac4939');
    rect(g, -8, 365, 13, 6, '#502533');
  });
  orbit(g, 0, 0, 53, () => {
    g.beginPath();
    g.moveTo(-26, 432);
    g.quadraticCurveTo(-28, 504, 0, 541);
    g.quadraticCurveTo(28, 504, 26, 432);
    g.fillStyle = '#26162c';
    g.fill();
    g.strokeStyle = gilt;
    g.lineWidth = 2;
    g.stroke();
    for (let i = -3; i <= 3; i++) {
      g.save();
      g.translate(0, 444);
      g.rotate(0.195 * i);
      petal(g, 0, 36 - Math.abs(i) * 4, 2.92, 29 - Math.abs(i) * 4, '#e7b780');
      g.restore();
    }
    ring(g, 0, 446, 9, '#6e9b71');
    ring(g, 0, 546, 7, navy);
    ring(g, 0, 546, 3, gilt);
    for (let k = -1; k <= 1; k++) {
      const x = 24 * k - 12;
      rect(g, x, 581, 5, 18, gold);
      rect(g, x, 581, 16, 5, gold);
      rect(g, x + 14, 588, 5, 18, gold);
      rect(g, x + 10, 601, 14, 4, gold);
    }
    flower(g, 0, 660, 32, green, '#ffbb72', 9);
    flower(g, 0, 660, 18, '#903039', '#f9a76c');
    petal(g, 33, 642, 6, 16, '#be3444');
  });
}
function vault(g, w, h) {
  shade(g, w, h, ['#835f77', '#795779', '#7b607e', '#62475b']);
  for (const i of [0, 1]) {
    g.save();
    g.translate(i * w, 0);
    g.scale(i ? -1 : 1, 1);
    rect(g, 0, 0, 12, h, '#c18957');
    rect(g, 14, 0, 2.5, h, '#543242');
    rect(g, 19, 0, 4, h, '#ba7460');
    for (let j = 0; j < 32; j++) ring(g, 5, 12 + (j * h) / 32, 3.1, '#733e42');
    for (const [y, r] of [
      [110, 87],
      [606, 54]
    ]) {
      ring(g, 0, y, r, '#995641', 3);
      ring(g, 0, y, r - 5, '#d39163', 2);
      flower(g, 0, y, r * 0.79, '#983a38', '#df9a5c', 15);
      flower(g, 0, y, r * 0.42, '#633142', gilt);
    }
    g.restore();
  }
  for (const y of [215, 567]) {
    rect(g, 16, y, w - 32, 2, '#bd7a57');
    rect(g, 14, y + 3, w - 28, 2, '#724042');
    for (let i = 1; i < 20; i++) ring(g, (i * w) / 20, y - 5, 3, '#c17d5d');
  }
  for (const v of [72, h - 72]) flower(g, w / 2, v, 23, '#934839', '#de995b', 11);
}

export function* rackhamArt() {
  const { tile, map } = lettering('Rackham polychrome', 2048, 1536);
  tile(64, 752, () => {});
  rect(map.image.getContext('2d'), 0, 0, 64, 64, '#fff');
  const art = { map, rose: tile(1472, 752, sunburst), vault: tile(512, 752, vault) };
  yield;
  let state = 1938;
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  // A green and plum slate grid, reflecting the entrances and the
  // warm vertical lamps. The reflection fades out into the hall.
  art.slate = tile(840, 320, (g, w, h) => {
    rect(g, 0, 0, w, h, '#52464c');
    for (let i = 0; i < 33; i++)
      for (let j = 0; j < 13; j++) {
        const u = w / 33,
          v = h / 13;
        rect(
          g,
          i * u + 0.33,
          j * v + 0.33,
          u - 0.66,
          v - 0.66,
          i % 3 === 1 || j % 4 === 2
            ? ['#584d54', '#62565d', '#635158'][Math.floor(rand() * 3)]
            : ['#7e8580', '#788078', '#748079'][Math.floor(rand() * 3)]
        );
      }
    for (let i = -2; i <= 2; i++) {
      halo(g, w * 0.5 + i * 141, h - 11, 76, 267, 'rgba(243,244,208,.66)');
      halo(g, w * 0.5 + i * 133, 0, 46, 184, 'rgba(255,203,109,.72)');
    }
    for (let j = 0; j < 1100; j++) {
      rect(g, rand() * w, rand() * h, 2 + rand() * 18, 0.5, 'rgba(250,242,188,.24)');
    }
    for (const x of [0.39, 0.61]) halo(g, w * x, h / 2, 54, 65, 'rgba(39,19,14,.65)');
  });
  art.rug = tile(336, 320, (g, w, h) => {
    rect(g, 0, 0, w, h, '#27343c');
    for (const x of [0, w / 2, w])
      for (const y of [0, h / 2, h]) {
        const small = x === w / 2 || y === h / 2;
        flower(g, x, y, small ? 36 : 70, '#813f39', '#ae784b', 14);
        flower(g, x, y, small ? 20 : 41, '#32575a', '#ddb373', 9);
        flower(g, x, y, small ? 11 : 23, '#b05442', '#dca972', 8);
        if (!small) continue;
        for (const s of [-1, 1])
          for (const t of [-1, 1]) {
            flower(g, x + (s * w) / 4, y + (t * h) / 4, 27, '#924438', '#b67743', 8);
            for (let j = 0; j < 3; j++) {
              petal(g, x + (s * w) / 4 + 12 * (j - 1), y + (t * h) / 4 + 44, 3, 10 - j, '#8a895a');
              petal(g, x + (s * w) / 4 + 44, y + (t * h) / 4 + 12 * (j - 1), 9, 3, '#578071');
            }
          }
      }
  });
  art.seal = tile(256, 256, (g, w, h) => {
    rect(g, 0, 0, w, h, '#daaa72');
    flower(g, w / 2, h / 2, 122, '#a5693e', '#ffdf99', 32);
    flower(g, w / 2, h / 2, 91, green, '#e2aa65', 17);
    flower(g, w / 2, h / 2, 56, navy, '#edbb73', 11);
    flower(g, w / 2, h / 2, 27, red, '#fff1bd', 7);
  });
  art.carpet = tile(288, 288, (g, w, h) => {
    rect(g, 0, 0, w, h, '#282235');
    flower(g, w / 2, h / 2, 47, '#76393a', '#b47645', 14);
    flower(g, w / 2, h / 2, 28, '#90392f', '#dda15b');
    for (const x of [0, w])
      for (const y of [0, h]) {
        flower(g, x, y, 23, '#963f36', '#dc9968', 10);
        flower(g, x === 0 ? 22 : w - 22, h / 2, 13, '#6f3939', '#9d6247', 6);
      }
  });
  art.books = tile(328, 320, (g, w, h) => {
    rect(g, 0, 0, w, h, '#301916');
    for (let i = 1; i <= 5; i++) {
      const y = (i * h) / 5;
      for (let x = 0; x <= w - 13;) {
        const a = 9 + rand() * 12,
          b = 34 + rand() * 22;
        rect(g, x, y - b, a - 1.4, b, ['#482524', '#9f5229', '#3b5445', '#906444', '#792b28', '#344557'][Math.floor(rand() * 6)]);
        rect(g, x, y - b + 7, a - 1.4, 1.7, '#e2aa6b');
        rect(g, x + 2, y - b + 13, a - 5.4, 5, '#d3a25f');
        rect(g, x, y - 10, a - 1.4, 0.8, '#e4a05a');
        x += a;
      }
      rect(g, 0, y - 6, w, 6, '#5d311a');
      rect(g, 0, y - 7, w, 2, '#ac7345');
    }
  });
  yield;
  art.coffer = tile(320, 256, (g, w, h) => {
    rect(g, 0, 0, w, h, '#da9a58');
    frame(g, w, h, [5, '#88452e'], [7, gold], [5, navy], [11, red], [7, gold], [14, '#ad692e'], [3, '#723526']);
    rect(g, 52, 52, w - 104, h - 104, '#335853');
    for (let i = -1; i < 2; i++) flower(g, w / 2 + 65 * i, h / 2, i ? 23 : 46, i ? '#a34931' : navy, gold, 12);
    for (let i = 0; i < 20; i++) {
      ring(g, (w * (i + 0.5)) / 20, 22, 2.8, gold);
      ring(g, (w * (i + 0.5)) / 20, h - 22, 2.8, gold);
    }
  });
  art.beam = tile(512, 192, (g, w, h) => {
    rect(g, 0, 0, w, h, '#285557');
    frame(g, w, h, [8, gilt], [8, '#8f4730'], [12, '#224044'], [3, gold]);
    for (const x of [72, w / 2, w - 72]) flower(g, x, h / 2, x === w / 2 ? 56 : 29, red, gold);
    for (const x of [145, w - 145]) flower(g, x, h / 2, 33, navy, '#73a083', 12);
  });
  art.panel = tile(192, 248, (g, w, h) => {
    shade(g, w, h, ['#63321d', '#884926', '#5d321f'], true);
    for (let i = 0; i < 230; i++) rect(g, w * rand(), h * (rand() - 0.1), 0.8, 87, 'rgba(31,10,1,.16)');
    frame(g, w, h, [3, '#432111'], [8, 'rgba(0,0,0,0)'], [4, '#451b0c'], [1, '#c89059'], [3, '#6a3015'], [2, '#49200b']);
  });
  art.lamp = tile(192, 244, (g, w, h) => {
    shade(g, w, h, ['#ad663f', '#cb7542', '#9f472f']);
    halo(g, w / 2, h * 0.61, w * 0.61, h * 0.64, 'rgba(255,186,96,0.94)');
    halo(g, w / 2, h * 0.65, w * 0.34, h * 0.39, 'rgba(255,243,162,0.75)');
  });
  art.boards = tile(320, 256, (g, w, h) => {
    for (let j = 0; j < 18; j++) {
      const y = (j * h) / 18;
      rect(g, 0, y, w, h / 18 + 1, ['#c67a47', '#e39b60', '#d5894b', '#cc7444'][Math.floor(rand() * 4)]);
      rect(g, 0, y, w, 1.2, '#965733');
      for (let i = 0; i < 23; i++) rect(g, w * rand(), y + rand() * 14, w * rand() * 0.42, 0.57, 'rgba(92,34,7,.27)');
    }
    halo(g, w * 0.5, h * 0.63, w * 0.6, h, 'rgba(255,200,114,.66)');
  });
  art.cloth = tile(512, 256, (g, w, h) => {
    shade(g, w, h, ['#622038', '#b31933', '#d72838', '#eb3638', '#b52736', '#771c2a']);
    for (let i = 0; i < 8; ++i) {
      g.save();
      g.translate((i * w) / 8, 0);
      shade(g, w / 8, h, ['#340e1bdb', '#571222ae', '#d04d570d', '#fc7c6927', '#8e213b55', '#340e1bdb'], true);
      g.restore();
    }
    halo(g, w * 0.5, h * 0.74, w * 0.47, h * 0.48, 'rgba(255,115,66,.56)');
  });
  art.grille = tile(512, 192, (g, w, h) => {
    rect(g, 0, 0, w, h, navy);
    for (let i = 0; i < 24; i++) {
      const x = (w * (i + 0.5)) / 24;
      rect(g, x - 2, 0, 4, h, '#b48957');
      for (let j = 0; j < 4; j++) {
        g.beginPath();
        g.moveTo(x - 11, j * 67);
        g.lineTo(x, j * 67 + 34);
        g.lineTo(x + 11, j * 67);
        g.strokeStyle = gold;
        g.stroke();
      }
    }
    frame(g, w, h, [6, '#4b2820'], [2, gilt]);
  });
  art.leaf = tile(128, 192, (g, w, h) => {
    shade(g, w, h, ['#233542', '#34505d', '#20303d'], true);
    frame(g, w, h, [6, '#513521'], [2, '#9e673f']);
    for (const x of [13, w - 13]) for (let i = 0; i < 18; i++) ring(g, x, 14 + (i * (h - 28)) / 17, 1.68, '#dfbd7d');
  });
  const sign = (width, s) =>
    tile(width, 120, (g, w, h) => {
      shade(g, w, h, ['#493126', '#271f21', '#312526']);
      frame(g, w, h, [5, '#654129'], [3, '#c79255']);
      g.textAlign = 'center';
      g.fillStyle = '#ffe0a7';
      g.font = 'bold 53px Georgia, serif';
      g.fillText(s, w / 2, h * 0.67, w - 23);
    });
  art.hall = sign(408, 'AUDITORIUM');
  art.up = sign(488, 'READING ROOM');
  art.cover = sign(360, 'RACKHAM');
  art.exit = tile(144, 80, (g, w, h) => {
    rect(g, 0, 0, w, h, '#441221');
    g.font = 'bold 60px Arial';
    g.fillStyle = '#ff6653';
    g.fillText('EXIT', 9, h - 13, w - 18);
  });
  return art;
}
