// An exhibition for the game, pairing five historic views of Ann Arbor
// with 28 works in UMMA's collection. The reproductions of the
// Great Wave and Nocturne are other impressions at the Met. Full object
// records and image credits travel with the art in assets/umma/sources.json.
import * as THREE from 'three/webgpu';
import { texture } from '../lamp-game.js';
import { TIER } from './device-tier.js';
import { metalwork } from './metalwork.js';
import { vessels } from './umma-ceramics.js';
import { cells, width, height } from './umma-sheet.js';
import { FLOOR, HALL, UPPER } from './umma-site.js';

const cards = {
  campus: ['University of Michigan', 'Jasper Francis Cropsey', '1855', 'Oil on canvas'],
  view: ['University of Michigan', 'John Barber and Henry Howe', '1865', 'Book illustration'],
  alumni: ['Alumni Memorial Hall, U of M', 'Detroit Publishing Company', 'Early 20th century', 'Postcard'],
  rummell: ['University of Michigan, Ann Arbor', 'Richard Rummell', 'c. 1907', 'Hand-colored print'],
  panorama: ['Panorama, Ann Arbor, Mich.', 'U.S. Photo Co.', '1907', 'Postcard'],
  peacocks: ['Peacock Mosaic', 'Louis Comfort Tiffany', '1890–91', 'Favrile glass, pottery and plaster'],
  rain: ['Sea and Rain', 'James McNeill Whistler', '1865', 'Oil on canvas'],
  thames: ['The Thames', 'James McNeill Whistler', '1896', 'Lithotint on paper'],
  nocturne: ['Nocturne', 'James McNeill Whistler', '1878', 'Lithotint on paper'],
  sun: ['Solar Effect in the Clouds – Ocean', 'Gustave Le Gray', '1856–57', 'Albumen print'],
  moon: ['Moon over Lausanne', 'J. M. W. Turner', '1836', 'Watercolor and graphite on paper'],
  lincoln: ['Boyhood of Lincoln', 'Eastman Johnson', '1868', 'Oil on canvas'],
  lady: ['Portrait of a Lady', 'Anna Rosina Matthieu and Georg David Matthieu', '1754', 'Oil on canvas'],
  spencer: ['Lord Charles Spencer', 'Joshua Reynolds', '1759', 'Oil on canvas'],
  guardroom: ['Interior of a Guardroom', 'David Teniers the Younger', '1635–45', 'Oil on panel'],
  annie: ['Annie Haden', 'James McNeill Whistler', '1860', 'Drypoint on paper'],
  portrait: ['Portrait of a Lady', 'Frederick Sandys', '1860', 'Oil on panel'],
  patmos: ['St. John the Evangelist on Patmos', 'Joos van Cleve and Lucas Gassel', 'c. 1525', 'Oil on panel'],
  market: ['Polish Market', 'Józef Brandt', 'Late 19th–early 20th century', 'Oil on canvas'],
  gallery: ['A Visit to the Gallery', 'Pier Celestino Gilardi', '1877', 'Oil on canvas'],
  knitting: ['Young Girl Knitting', 'Camille Pissarro', '1876', 'Oil on canvas'],
  nativity: ['The Nativity of the Virgin', 'Sano di Pietro', '1448–52', 'Tempera and gold on panel'],
  studies: ['Landscape Studies, Italy', 'Jean-Baptiste-Camille Corot', 'c. 1826–28', 'Graphite on paper'],
  villa: ['La Villa Madama', 'Jean-François Janinet', '1778', 'Color etching and engraving'],
  shepherdess: ['The Shepherdess', 'Jean-François Millet', 'c. 1857', 'Black chalk on paper'],
  wave: ['The Great Wave off Kanagawa', 'Katsushika Hokusai', 'c. 1829–33', 'Color woodblock print'],
  mandala: ['Taima Temple Mandala', 'Japan', '16th century', 'Ink, color and gold on silk'],
  procession: ['Courtesan in Procession', 'Kitagawa Utamaro', 'c. 1793–95', 'Ink and pigments on paper'],
  winter: ['Winter Landscape', 'Sesshū Tōyō', 'Late 15th–early 16th century', 'Ink on paper'],
  blossoms: ['Beauty under Cherry Blossoms', 'Hosoda Eishi', '1810', 'Ink and color on silk'],
  poem: ['Hanging a Poem on a Cherry Tree', 'Ishikawa Toyonobu', 'c. 1746–49', 'Color woodblock print'],
  shahnama: ['Illuminated Chapter Heading', 'Iran · Shahnama of Firdausi', 'c. 1460', 'Ink, watercolor and gold leaf on paper'],
  brush: ['Ode on a Wanli-era Imperial Brush', 'Shitao', '1705', 'Ink on paper']
};

const credits = {
  campus: 'Bentley Historical Library',
  rummell: 'Bentley Historical Library',
  panorama: 'Library of Congress',
  alumni: 'Newberry Library',
  view: 'The Loyal West in the Times of the Rebellion',
  wave: 'Impression from The Metropolitan Museum of Art',
  nocturne: 'Impression from The Metropolitan Museum of Art'
};

function hang(id, x, z, nx, nz, level, w, style = 'gilt', centre = 1.64) {
  const [a, b, W, H] = cells[id],
    h = (w * H) / W;
  const rect = [(a + 0.5) / width, (b + 0.5) / height, (W - 1) / width, (H - 1) / height];
  const [title, artist, date, medium] = cards[id];
  return { id, title, artist, date, medium, source: credits[id], x, z, nx, nz, level, w, h, style, y: level + centre, rect };
}

export const collection = [
  // East end of the apse, visible from the portico and the balcony.
  hang('campus', 725.198, 472, -1, 0, HALL, 5.82, 'gilt', 2.14),
  hang('peacocks', 725.198, 472, -1, 0, UPPER, 4.17, 'mosaic', 2.24),
  hang('nativity', 682.302, 460.04, 1, 0, HALL, 2.96),
  hang('patmos', 687.28, 455.302, 0, 1, HALL, 2.02),
  hang('guardroom', 692.6, 465.41, -1, 0, HALL, 2.6),
  hang('lady', 693, 466.11, 1, 0, HALL, 1.46),
  hang('spencer', 693, 477.96, 1, 0, HALL, 1.46),
  hang('villa', 694.78, 455.302, 0, 1, HALL, 1.92, 'paper'),
  hang('studies', 698.63, 455.14, 0, 1, HALL, 1.8, 'paper'),
  hang('moon', 697.9, 462, 0, 1, HALL, 2.32, 'paper'),
  hang('sun', 712.5, 462, 0, 1, HALL, 2.01, 'paper'),
  hang('portrait', 697.9, 481.86, 0, -1, HALL, 1.47),
  hang('knitting', 707.86, 489.198, 0, -1, HALL, 1.65),
  hang('gallery', 712.58, 481.86, 0, -1, HALL, 1.52),
  hang('market', 719.198, 485.75, -1, 0, HALL, 2.85),
  hang('shepherdess', 698.6, 462, 0, 1, UPPER, 1.94, 'paper'),
  hang('lincoln', 692.6, 462.33, -1, 0, UPPER, 1.41),
  hang('rain', 707.86, 489.198, 0, -1, UPPER, 3.26),
  hang('annie', 702.26, 489.198, 0, -1, UPPER, 1.18, 'paper'),
  hang('thames', 697.78, 481.86, 0, -1, UPPER, 1.14, 'paper'),
  hang('nocturne', 712.99, 481.86, 0, -1, UPPER, 2.01, 'paper'),
  // The north gallery upstairs looks back at the town and campus.
  hang('view', 710.72, 455.14, 0, 1, UPPER, 2.17, 'paper'),
  hang('alumni', 698.74, 455.14, 0, 1, UPPER, 2.71, 'paper'),
  hang('rummell', 713.65, 461.65, 0, -1, UPPER, 5.14, 'gilt', 2.13),
  hang('panorama', 697.83, 461.65, 0, -1, UPPER, 7.11, 'paper', 1.77),
  // Frankel Wing. Keep the unbroken west glazing along the stairs.
  hang('shahnama', 686.35, 432.698, 0, -1, 0, 1.08, 'paper'),
  hang('brush', 692.53, 432.698, 0, -1, 0, 0.7, 'scroll', 1.82),
  hang('winter', 686.39, 417.802, 0, 1, UPPER, 1, 'scroll', 1.8),
  hang('wave', 692.16, 417.802, 0, 1, UPPER, 2.64, 'paper'),
  hang('poem', 713.91, 417.802, 0, 1, UPPER, 0.91, 'paper'),
  hang('procession', 720.6, 417.802, 0, 1, UPPER, 0.68, 'scroll', 1.81),
  hang('blossoms', 727.2, 417.802, 0, 1, UPPER, 0.89, 'scroll', 1.8),
  hang('mandala', 729.4, 431.198, 0, -1, UPPER, 1.69, 'scroll', 1.82)
];

const exhibits = [...collection, ...vessels];

// Aim at the nearest point on the actual print. At the end of a
// panorama its centre may be further away than a painting on another
// wall. Reuse the camera's fixtures so a plaque beyond a partition,
// sculpture or pier is not offered through it.
export function viewableArt({ position, heading }, camera, fixtures) {
  const { x, y, z } = position;
  const e = camera?.matrixWorld?.elements;
  const yaw = e && Math.hypot(e[8], e[10]) > 0.18 ? Math.atan2(-e[8], -e[10]) : heading;
  const sx = Math.sin(yaw),
    sz = Math.cos(yaw);
  let best = null,
    score = Infinity;
  for (const p of exhibits) {
    if (Math.abs(y - FLOOR - p.level) > 0.51) continue;
    const { nx, nz, w } = p,
      a = p.x - x,
      b = p.z - z;
    const depth = -(a * nx + b * nz);
    if (depth < 0.115 || depth > 5.6) continue;
    const offset = Math.min(w / 2, Math.max(-w / 2, a * nz - b * nx));
    const dx = a - offset * nz + nx * 0.093,
      dz = b + offset * nx + nz * 0.093;
    const d = Math.hypot(dx, dz);
    if (d > Math.min(5.45, 2.97 + w * 0.49)) continue;
    const gaze = (dx * sx + dz * sz) / d;
    if ((gaze < 0.22 && d > 1.25) || gaze < -0.15) continue;
    const cost = d + 1.76 * (1 - gaze) + 0.07 * Math.abs(offset);
    if (cost >= score) continue;
    const ray = new THREE.Ray(new THREE.Vector3(x, y + 1.35, z), new THREE.Vector3(dx, 0, dz).normalize());
    const span = new THREE.Box3(),
      hit = new THREE.Vector3();
    const hidden = fixtures.some((f) => {
      span.min.set(f.x0, f.minY, f.z0);
      span.max.set(f.x1, f.maxY, f.z1);
      return ray.intersectBox(span, hit) && hit.distanceTo(ray.origin) < d;
    });
    if (!hidden) {
      best = p;
      score = cost;
    }
  }
  return best;
}

let loading;
export const artPath = 'assets/umma/';
async function fetchSheet() {
  try {
    const small = TIER.name === 'phone' || TIER.name === 'slow';
    return await texture(artPath + (small ? 'walls-small.webp' : 'walls.webp'), (map) => {
      map.name = 'UMMA collection';
      map.colorSpace = THREE.SRGBColorSpace;
      map.flipY = false;
      map.anisotropy = 4;
    });
  } catch {
    return null;
  }
}
export function preparePrints() {
  return (loading ??= fetchSheet());
}

// All the visible reproductions are one draw. Keep frames and labels
// even on a failed fetch. A later visit can try the sheet again.
export function installPrints(group) {
  const m = metalwork();
  for (const { w, h, x, y, z, nx, nz, rect } of collection) {
    const pt = (u, v) => [x + nx * 0.09 + nz * u, y + v, z + nz * 0.09 - nx * u];
    m.face(pt(-w / 2, -h / 2), pt(w / 2, -h / 2), pt(w / 2, h / 2), pt(-w / 2, h / 2), 0xffffff, {}, rect);
  }
  const mat = new THREE.MeshBasicMaterial();
  const prints = new THREE.Mesh(m.geometry({ normals: false }), mat);
  prints.position.y = FLOOR;
  prints.name = 'UMMA collection';
  prints.userData.terrain = 'set';
  prints.visible = false;
  group.add(prints);
  let alive = true;
  preparePrints().then((map) => {
    if (!alive || !map) return;
    mat.map = map;
    mat.needsUpdate = true;
    prints.visible = true;
  });
  prints.geometry.addEventListener('dispose', () => {
    alive = false;
    mat.map?.dispose();
    mat.dispose();
    const request = loading;
    request?.then((map) => {
      if (!map && loading === request) loading = undefined;
    });
  });
}

// Recessed mats on works on paper, silk borders and rollers on scrolls,
// stepped gilt mouldings on paintings. All dimensions are in metres.
export function frameWorks({ m, art, box, sign, light }) {
  for (const p of collection) {
    const { x, y, z, nx, nz, style, id, level } = p;
    const w = p.w / 2,
      h = p.h / 2;
    const point = (u, v, d) => [x + nx * d + nz * u, y + v, z + nz * d - nx * u];
    function piece(u, v, U, V, d, D, c) {
      const [a, b, k] = point(u, v, d),
        [A, B, K] = point(U, V, D);
      box(Math.min(a, A), Math.min(k, K), Math.max(a, A), Math.max(k, K), b, B, c);
    }
    function mould(a, b, t, d, D, colour) {
      piece(-a, -b - t, a, -b, d, D, colour);
      piece(-a, b, a, b + t, d, D, colour);
      for (const k of [-1, 1]) piece(k * a, -b - t, k * (a + t), b + t, d, D, colour);
    }
    const scroll = style === 'scroll',
      mat = style === 'paper',
      mosaic = style === 'mosaic';
    const trim = scroll ? 0.135 : mat ? 0.194 : mosaic ? 0.082 : 0.143;
    piece(
      -w - trim + 0.02,
      -h - trim + 0.02,
      w + trim - 0.02,
      h + trim - 0.02,
      0.017,
      0.086,
      mat ? 0xefe7d9 : scroll ? 0xb2a78a : 0x715443
    );
    if (scroll) {
      piece(-w - 0.115, -h - 0.37, w + 0.115, h + 0.525, 0.02, 0.07, id === 'mandala' ? 0x675a43 : 0xb1a781);
      for (const v of [h + 0.515, -h - 0.37]) {
        m.rod(point(-w - 0.17, v, 0.063), point(w + 0.17, v, 0.063), 0.036, 0x332823);
        for (const s of [-1, 1]) m.rod(point(s * (w + 0.16), v, 0.063), point(s * (w + 0.21), v, 0.063), 0.04, 0x171614);
      }
      for (const s of [-1, 1]) {
        m.rod(point(s * w, h + 0.53, 0.057), point(0, h + 0.736, 0.057), 0.008, 0x453228);
        piece(-w - 0.05, s * h, w + 0.05, s * (h + 0.064), 0.067, 0.086, 0x797052);
      }
      mould(w, h, 0.016, 0.077, 0.098, 0x735e3b);
    } else if (mat) {
      mould(w, h, 0.012, 0.074, 0.1, 0xab9273);
      mould(w + 0.155, h + 0.155, 0.04, 0.01, 0.124, 0x35291d);
    } else if (mosaic) {
      mould(w, h, 0.021, 0.08, 0.132, 0xd9a956);
      mould(w + 0.02, h + 0.02, 0.065, 0.02, 0.113, 0x553521);
    } else {
      let o = 0;
      for (const [t, d, col] of [
        [0.022, 0.133, 0xf7d890],
        [0.027, 0.114, 0x936129],
        [0.05, 0.143, 0xc29045],
        [0.025, 0.164, 0xe5b56e],
        [0.02, 0.126, 0x55341a]
      ]) {
        mould(w + o, h + o, t, 0.016, d, col);
        o += t;
      }
    }
    // Place the label on the wall, to the right of the moulding.
    const [lx, , lz] = point(w + trim + 0.33, 0, 0.019);
    const cy = level + 1.31;
    sign(lx, cy, lz, nx, nz, 0.425, 0.16, art.labels[id]);
    // Track lights follow the works when an exhibition moves.
    const top = level === UPPER ? (z < 455 ? 13.44 : 11.72) : UPPER - 0.45;
    const n = p.w > 4 ? 3 : p.w > 2.15 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const side = ((i - (n - 1) / 2) * p.w) / n;
      const a = point(side, top - y, 1.39),
        b = point(side, top - y - 0.29, 1.39);
      m.rod(a, b, 0.022, 0x3b3830);
      m.rod(point(side, top - y - 0.19, 1.42), point(side, top - y - 0.51, 1.25), 0.109, 0x373832, {}, 10);
      m.rod(point(side, top - y - 0.505, 1.252), point(side, top - y - 0.522, 1.244), 0.088, 0xffecc2, light, 10);
    }
  }
}
