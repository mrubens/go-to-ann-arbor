// Lettering, simple hanging flags and study screens share the atlas.
import { lettering, print } from './metalwork.js';
import { BLOCK_M } from './block-m.js';

const navy = '#082743',
  maize = '#ffcb04',
  white = '#fffdf0';
function blockM(g, x, y, size) {
  g.fillStyle = maize;
  g.beginPath();
  for (const [u, v] of BLOCK_M) g.lineTo(x + u * size * 0.1, y - v * size * 0.1);
  g.closePath();
  g.fill();
}

export function rossLettering() {
  const { tile, map } = lettering('Ross · Davidson Winter Garden', 1024, 1024);
  const label = (width, height, bg, draw) =>
    tile(width, height, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      draw(g, w, h);
    });
  const canopy = label(1024, 88, '#31393d', (g, w, h) => {
    print(g, 'STEPHEN M. ROSS SCHOOL OF BUSINESS', w / 2, h / 2, w * 0.835, h * 0.445, white, '64px Arial');
  });
  const ross = label(640, 160, navy, (g, w, h) => {
    blockM(g, 86, h / 2, 124);
    g.fillStyle = white;
    g.fillRect(168, 23, 2, h - 46);
    print(g, 'Michigan Ross', 397, 69, 400, 58, white, 'bold 80px Georgia');
    print(g, 'UNIVERSITY OF MICHIGAN', 398, 118, 388, 16, white, '64px Arial');
  });
  const news = label(384, 160, navy, (g, w, h) => {
    blockM(g, 46, 40, 56);
    print(g, 'STUDY ROOMS', 203, 40, 210, 23, white);
    for (let i = 0; i < 5; i++) {
      g.fillStyle = i % 2 ? '#255583' : '#1b4666';
      g.fillRect(16, 74 + i * 14, w - 32, 12);
      g.fillStyle = maize;
      g.fillRect(27, 77 + i * 14, 51, 6);
      g.fillStyle = white;
      g.fillRect(95, 77 + i * 14, 96 + ((i * 43) % 72), 6);
      g.fillStyle = i % 3 ? '#89edbe' : '#ef8965';
      g.fillRect(284, 77 + i * 14, 64, 6);
    }
  });
  const garden = label(832, 98, '#7c402d', (g, w, h) => {
    print(g, 'DAVIDSON WINTER GARDEN', w / 2, h / 2, w * 0.91, h * 0.41, white, '64px Arial');
  });
  const screen = label(192, 98, '#eff2e7', (g, w, h) => {
    g.fillStyle = navy;
    g.fillRect(0, 0, w, 19);
    for (let i = 0; i < 9; i++) {
      g.fillStyle = '#497785';
      g.fillRect(12, 26 + i * 6, 49 + ((i * 79) % 30), 3);
      g.fillStyle = i % 3 ? navy : maize;
      g.fillRect(98 + i * 9, 62 - i * 3, 8, 18 + i * 3);
    }
  });
  function directions(top, bottom) {
    return label(512, 118, navy, (g, w, h) => {
      for (const [line, i] of [
        [top, 0],
        [bottom, 1]
      ]) {
        print(g, line, 248, 32 + 49 * i, 410, 27, white, '60px Arial');
      }
      g.fillStyle = maize;
      g.fillRect(0, 0, 12, h);
    });
  }
  const mall = directions('Kresge Hall    ↑', 'Davidson Hall    →');
  const tappan = directions('Tappan Avenue    ↑', 'Winter Garden    ←');

  const red = '#c73141',
    black = '#171e2e',
    blue = '#2450a0',
    green = '#16835c',
    yellow = '#ffc52d';
  const flags = [
    [blue, white, red, 1],
    [green, white, red, 1],
    [red, white, red],
    [black, red, yellow],
    [red, white, blue],
    [blue, yellow],
    [green, white, '#eb8234', 1],
    [red, white, '#20567b'],
    [black, yellow, red, 1],
    [white, red],
    [red, white, green],
    [green, yellow, red, 1]
  ].map((parts, i) =>
    label(158, 216, white, (g, w, h) => {
      const along = parts.at(-1) === 1,
        n = along ? 3 : parts.length;
      for (let j = 0; j < n; j++) {
        g.fillStyle = parts[j];
        if (along) g.fillRect(0, (h * j) / n, w, h / n + 1);
        else g.fillRect((w * j) / n, 0, w / n + 1, h);
      }
      const fold = g.createLinearGradient(0, 0, w, 0);
      for (let j = 0; j <= 8; j++) fold.addColorStop(j / 8, (j + i) % 3 ? '#0800160a' : '#08001645');
      g.fillStyle = fold;
      g.fillRect(0, 0, w, h);
    })
  );
  const directory = label(336, 128, navy, (g, w, h) => {
    print(g, 'LEVEL 1', 71, 28, 96, 21, white);
    print(g, 'Winter Garden', 73, 69, 103, 13, white, '60px Arial');
    print(g, 'Tappan Ave', 70, 94, 95, 13, maize, '60px Arial');
    g.fillStyle = '#97b7c6';
    g.fillRect(140, 16, 158, 92);
    g.fillStyle = '#29486a';
    g.fillRect(164, 40, 71, 47);
    g.fillRect(248, 16, 16, 53);
    g.fillRect(206, 53, 42, 16);
    g.fillStyle = maize;
    g.fillRect(140, 59, 73, 5);
    g.fillRect(211, 59, 47, 5);
    g.fillRect(253, 16, 5, 44);
    g.fillStyle = white;
    g.beginPath();
    g.arc(227, 61, 7, 0, Math.PI * 2);
    g.fill();
  });
  return { map, canopy, ross, news, directory, garden, screen, mall, tappan, flags };
}
