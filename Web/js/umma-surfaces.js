import { caseBounds, decorateCase } from './umma-ceramics.js';
import { lettering } from './metalwork.js';
import { gallery, benches, partitions, tables, rails, bar, desk, statues, UPPER } from './umma-site.js';
import { collection } from './umma-art.js';

// Both plans share a UV field. Contact shadows land under the actual
// feet of the columns and chairs, including the triangular corner floors.
const west = 677,
  north = 416,
  span = 63,
  run = 75;
function gradient(g, x, z, w, h, colors) {
  const fill = g.createLinearGradient(x, z, x, z + h);
  colors.forEach((c, i) => fill.addColorStop(i / (colors.length - 1), c));
  g.fillStyle = fill;
  g.fillRect(x, z, w, h);
}
function pool(g, x, z, w, h, color) {
  g.save();
  g.translate(x, z);
  g.scale(w, h);
  const fill = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  fill.addColorStop(0, color);
  fill.addColorStop(1, color.slice(0, 7) + '00');
  g.fillStyle = fill;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
}

function floor(g, w, h, up) {
  g.scale(w / span, h / run);
  g.translate(-west, -north);
  let seed = 1909;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  g.fillStyle = '#bfb6a6';
  g.fillRect(west, north, span, run);
  function tiles(x, z, X, Z, a, b, colours) {
    g.save();
    g.beginPath();
    g.rect(x, z, X - x, Z - z);
    g.clip();
    for (let v = z; v < Z; v += b)
      for (let u = x; u < X; u += a) {
        g.fillStyle = colours[Math.floor(random() * colours.length)];
        g.fillRect(u, v, a + 0.05, b + 0.05);
      }
    g.beginPath();
    for (let u = x; u < X; u += a) {
      g.moveTo(u, z);
      g.lineTo(u, Z);
    }
    for (let v = z; v < Z; v += b) {
      g.moveTo(x, v);
      g.lineTo(X, v);
    }
    g.strokeStyle = '#49301f40';
    g.lineWidth = 0.024;
    g.stroke();
    g.restore();
  }
  // Limestone in the new wing, pale oak at the back of the galleries.
  tiles(west, north, 740, 455, 1.8, 1.29, ['#b4aca0', '#b9b1a4', '#b6aea5', '#bdb3a3']);
  if (up) tiles(west, north, 740, 433, 0.34, 3.7, ['#ceb390', '#c7a888', '#d5bb9b', '#cbb092']);
  tiles(681, 455, 727, 491, 0.31, 3.12, ['#ad7950', '#ad7d52', '#b6895e', '#b3805a', '#be8d62']);
  // Running border on both sides of the double colonnade.
  tiles(693, 462, 726, 481.86, 0.83, 0.83, ['#d6cabb', '#d8cbb9', '#d9cfbe', '#d5ceba']);
  if (!up) tiles(681.8, 467.4, 693, 476.6, 0.83, 0.83, ['#d6cabb', '#d7ccbd', '#d3c9b4']);
  for (const [i, c] of ['#494e43', '#eee3c7', '#455950'].entries()) {
    g.beginPath();
    for (const [x, z] of gallery) g.lineTo(705.75 + (x - 705.75) * (1.086 + i * 0.009), 472 + (z - 472) * (1.172 + i * 0.018));
    g.closePath();
    g.lineWidth = 0.1;
    g.strokeStyle = c;
    g.stroke();
  }

  // Diffuse pools from the two light wells and the glazing on the Diag.
  pool(g, 705.6, 472, 15, 8, '#fffbe3a0');
  pool(g, 704, 439, 10, 22, '#fffce696');
  pool(g, 703, 419.9, 10, 8, '#eaf6ff97');
  if (!up) gradient(g, 677, 417.3, 63, 6.7, ['#edf6ffa1', '#e2f3ff22', '#e2f3ff00']);
  function shadow(x, z, X, Z, blur = 1.2, shade = '#34281991') {
    g.save();
    g.shadowColor = shade;
    g.shadowBlur = (blur * w) / span;
    g.fillStyle = shade;
    g.fillRect(x, z, Math.max(X - x, 0.08), Math.max(Z - z, 0.08));
    g.restore();
  }
  for (const [x, z, X, Z] of partitions) shadow(x, z, X, Z, 1.93, '#43311eab');
  for (const [x, z, X, Z] of [
    [678, 432.76, 696.5, 433.05],
    [713, 431.24, 738.5, 431.6],
    [682, 455, 696.4, 455.35],
    [713, 455, 719.5, 455.32],
    [682, 455, 682.3, 470],
    [682, 474, 682.3, 481.5],
    [725.2, 466, 725.46, 478],
    [719.5, 466, 725.5, 466.33],
    [719.5, 477.7, 725.5, 478],
    [719.23, 455, 719.5, 466],
    [719.23, 478, 719.5, 489.5],
    [684.5, 489.2, 719.5, 489.5],
    [737.99, 417.5, 738.5, 431.2]
  ])
    shadow(x, z, X, Z, 1.43, '#39231391');
  for (const [x, z] of gallery) {
    pool(g, x, z, 1.88, 1.88, '#34271f79');
    pool(g, x, z, 0.94, 0.94, '#312318cd');
  }
  for (const [x, z, y, dx, dz] of benches)
    if ((y === UPPER) === up) {
      pool(g, x, z, dx ? 0.93 : 1.96, dz ? 0.93 : 1.96, '#2d1b10b3');
      for (const k of [-1, 1]) pool(g, x + k * dz * 0.95, z + k * dx * 0.95, 0.56, 0.56, '#2d1b108a');
    }
  if (up) {
    shadow(...caseBounds);
    g.beginPath();
    for (const [x, z, X, Z] of rails) {
      g.moveTo(x, z);
      g.lineTo(X, Z);
    }
    g.lineWidth = 0.34;
    g.strokeStyle = '#28201661';
    g.stroke();
  } else {
    for (const [x, z] of tables) {
      pool(g, x, z, 1.73, 1.13, '#3c271b8a');
      for (const k of [-1, 0, 1]) pool(g, x + k * 0.86, z, 0.49, 0.56, '#2b1c1491');
    }
    for (const { x, z } of statues) pool(g, x, z, 1.52, 1.52, '#382b1ccb');
    for (const fixture of [bar, desk]) shadow(...fixture);
    g.fillStyle = '#3e3830';
    for (const x of [696.66, 710.97]) g.fillRect(x, 443.32, 1.85, 3.36);
    g.fillRect(682.29, 470.16, 2.4, 3.68);
  }
  for (const p of collection)
    if ((p.level === UPPER) === up) pool(g, p.x + p.nx * 0.72, p.z + p.nz * 0.72, 2.45, 2.45, '#fff8dd4a');
}

// The plaster occupies the top half of the narrow column at the end
// of the two floor plans. Use the lower half for posters and the menu.
const sheetHeight = 1536;
function printPanels(tile) {
  const signs = {};
  const panels = tile(512, 848, (g, w, h) => {
    function piece(x, y, W, H, paint) {
      g.save();
      g.translate(x, y);
      g.beginPath();
      g.rect(0, 0, W, H);
      g.clip();
      paint(W, H);
      g.restore();
      return [x, y, W, H];
    }
    for (const i of [0, 1]) {
      const rect = piece(i * 256, 0, 248, 404, (w, h) => {
        gradient(g, 0, 0, w, h, ['#989083', '#d7d0c6', '#ded8cc', '#d6cfc3', '#8f8576']);
        if (i) {
          pool(g, w * 0.5, h * 0.648, w * 0.493, h * 0.442, '#fffce6ed');
          pool(g, w * 0.5, h * 0.587, w * 0.38, h * 0.395, '#fffdec9a');
        }
      });
      signs[i ? 'lit' : 'plaster'] = [rect[0] + 5, 4, 238, 396];
    }
    const menu = (top, title, items) =>
      piece(0, top, 248, 209, (w, h) => {
        g.fillStyle = '#243631';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#ffdc92';
        g.font = 'bold 27px Georgia';
        g.fillText(title, 17, 38);
        g.fillRect(18, 50, w - 36, 2);
        g.fillStyle = '#f4efe0';
        g.font = '20px Arial';
        for (const [i, line] of items.entries()) g.fillText(line, 18, 82 + i * 34, w - 36);
      });
    signs.espresso = menu(414, 'Coffee', ['Espresso', 'Cappuccino', 'Drip coffee', 'Café con miel']);
    signs.lattes = menu(631, 'Lattes', ['Brown sugar', 'Rose cardamom', 'Lavender', 'Matcha']);
    signs.poster = piece(256, 414, 248, 426, (w, h) => {
      g.fillStyle = '#23394b';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#fbb961';
      g.font = 'bold 18px Arial';
      g.fillText('UMMA', 17, 32);
      g.fillStyle = '#fff7dd';
      g.font = '54px Georgia';
      g.fillText('Ann Arbor', 14, 115, 217);
      g.font = 'italic 33px Georgia';
      g.fillText('1855 – 1907', 16, 157);
      // Portico drawn as the negative space between four columns.
      g.fillStyle = '#fbb961';
      g.beginPath();
      g.moveTo(15, 253);
      g.lineTo(124, 197);
      g.lineTo(233, 253);
      g.fill();
      g.fillRect(15, 257, 218, 8);
      g.fillRect(15, 359, 218, 7);
      for (const x of [33, 79, 169, 215]) {
        g.fillRect(x - 13, 269, 26, 6);
        g.fillRect(x - 9, 275, 18, 81);
      }
      g.font = 'bold 21px Arial';
      g.fillStyle = '#fff7dd';
      g.fillText('UPSTAIRS', 15, 403);
      g.textAlign = 'right';
      g.fillText('02', 229, 403);
    });
  });
  for (const [key, [x, y, w, h]] of Object.entries(signs)) {
    signs[key] = [panels[0] + x / 2048, panels[1] + y / sheetHeight, w / 2048, h / sheetHeight];
  }
  return signs;
}

export function* finishes() {
  const { map, tile } = lettering('UMMA floors and labels', 2048, sheetHeight);
  const ctx = map.image.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 2048, sheetHeight);
  const ground = tile(768, 848, (g, w, h) => floor(g, w, h, false));
  yield;
  const balcony = tile(768, 848, (g, w, h) => floor(g, w, h, true));
  yield;
  const { plaster, lit, espresso, lattes, poster } = printPanels(tile);
  yield;
  function uv(x, z, up) {
    const [u, v, w, h] = up ? balcony : ground;
    return [u + ((x - west) * w) / span, v + ((z - north) * h) / run];
  }
  const labels = {};
  for (const { id, title, artist, date, medium } of collection) {
    labels[id] = tile(204, 94, (g, w, h) => {
      g.fillStyle = '#faf8ee';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#201d18';
      g.font = 'bold 15px Arial';
      g.fillText(title, 12, 23, w - 22);
      g.font = '14px Arial';
      g.fillText(artist, 12, 43, w - 22);
      g.fillText(date, 12, 60, w - 22);
      g.fillStyle = '#564c40';
      g.font = '13px Georgia';
      g.fillText(medium, 12, 79, w - 22);
    });
  }
  yield;
  const sign = (name, sub = '', width = 192) =>
    tile(width, 96, (g, w, h) => {
      g.fillStyle = '#222e31';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#faf7ee';
      g.textAlign = 'center';
      g.font = 'bold 32px Arial';
      g.fillText(name, w / 2, sub ? 39 : 56, w - 26);
      if (sub) {
        g.font = '23px Arial';
        g.fillText(sub, w / 2, 71, w - 20);
      }
    });
  const signs = {
    espresso,
    lattes,
    poster,
    apse: sign('Tisch Apse', 'Alumni Memorial Hall'),
    stairs: sign('Galleries upstairs', 'Japan  ·  America'),
    cafe: sign('UMMA Café'),
    state: sign('Exit    State St'),
    east: sign('Exit    Campus'),
    desk: sign('UMMA', 'Information'),
    Flora: sign('Flora', 'R. J. Wyatt   1850', 128),
    Nydia: sign('Nydia', 'R. Rogers   1861', 128)
  };
  yield;
  return { map, uv, labels, plaster, lit, signs, glaze: decorateCase(tile) };
}
