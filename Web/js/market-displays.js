// Small print and soft goods for the stalls. Original artwork, with
// product categories from the city's Ann Arbor Farmers Market listing.
// https://www.a2gov.org/parks-and-recreation/parks-and-places/ann-arbor-farmers-market/vendors-and-products/
import { timber, ink } from './park-model.js';
import { print } from './metalwork.js';
import { darker, flat } from './market-produce.js';
import { TIER, XBOX } from './device-tier.js';

const compact = TIER.name === 'phone' || XBOX;
const cloth = { rough: 0.94, metal: 0 };
const steel = { rough: 0.5, metal: 0.55 };
const linens = [0x375269, 0x9b4534, 0xd7ba8c, 0x557358, 0x79394b, 0xeee0c0];
const harvest = {
  spring: ['greens', 'plants', 'flowers', 'bread', 'honey', 'asparagus', 'greens', 'plants', 'maple'],
  summer: ['tomatoes', 'flowers', 'bread', 'greens', 'honey', 'peaches', 'squash'],
  fall: ['pumpkins', 'apples', 'bread', 'honey', 'flowers', 'squash', 'apples', 'cider', 'greens', 'pumpkins'],
  winter: ['apples', 'bread', 'honey', 'greens', 'squash', 'bread', 'apples', 'maple', 'cider', 'bread']
};
const signs = {
  greens: ['Greens', 'KALE   •   LETTUCE   •   HERBS', '#39543e'],
  asparagus: ['Asparagus', 'FRESH CUT   /   BY THE BUNCH', '#5a663b'],
  flowers: ['Cut Flowers', 'MIXED BOUQUETS', '#8f3644'],
  bread: ['Fresh Bread', 'SOURDOUGH   •   RYE', '#754731'],
  honey: ['Local Honey', 'RAW   •   UNFILTERED', '#925212'],
  tomatoes: ['Tomatoes', 'HEIRLOOM VARIETIES', '#963829'],
  peaches: ['Peaches', 'MICHIGAN GROWN', '#a24928'],
  squash: ['Squash', 'FROM THE FIELD', '#4e6946'],
  pumpkins: ['Pumpkins', 'PIE   •   CARVING', '#974024'],
  apples: ['Apples', 'BY THE PECK', '#812d29'],
  plants: ['Herb Starts', 'BASIL   •   MINT   •   THYME', '#2c5752'],
  cider: ['Apple Cider', 'FRESH PRESSED', '#8c3a2b'],
  maple: ['Maple Syrup', 'PURE MICHIGAN MAPLE', '#693e30']
};

export function marketSigns(site) {
  const signsByCrop = {};
  const cards = {
    greens: 'Kale',
    asparagus: 'By the bunch',
    flowers: 'Bouquets',
    bread: 'Country rye',
    honey: 'Wildflower',
    tomatoes: 'Heirlooms',
    peaches: 'By the quart',
    squash: 'By the lb',
    pumpkins: 'Pie size',
    apples: 'Half peck',
    plants: 'Basil',
    cider: 'Half gallon',
    maple: 'Amber'
  };
  for (const crop of Object.keys(signs)) {
    const tag = site.art.tile(160, 92, (ctx, w, h) => {
      ctx.fillStyle = '#20302c';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#b6c5a3';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.rotate(-0.019);
      print(
        ctx,
        cards[crop],
        w * 0.49,
        h * 0.52,
        Math.min(w * 0.85, cards[crop].length * 19),
        h * 0.51,
        '#fff5d6',
        'bold 68px "Chalkboard SE", cursive'
      );
    });
    signsByCrop[crop] = { tag };
  }
  // Cotton banners with a pair of block-printed sprigs and a stitched border.
  for (const [crop, [name, caption, bg]] of Object.entries(signs)) {
    const style = Object.keys(signs).indexOf(crop);
    const face =
      style % 3 === 0 ? 'italic bold 78px Georgia' : style % 3 === 1 ? 'bold 76px Georgia' : 'bold 74px Arial';
    signsByCrop[crop].banner = site.art.tile(336, 106, (ctx, w, h) => {
      const cream = '#fff5d7',
        paper = style % 4 === 1 || crop === 'peaches';
      const dark = paper ? cream : bg,
        bright = paper ? bg : cream,
        gold = paper ? '#795231' : '#efcf97';
      ctx.fillStyle = dark;
      ctx.fillRect(0, 0, w, h);
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = gold;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      print(ctx, style % 3 === 2 ? name.toUpperCase() : name, w * 0.5, h * 0.39, w * 0.675, h * 0.38, bright, face);
      print(ctx, caption, w * 0.5, h * 0.744, Math.min(w * 0.63, caption.length * 7.2), h * 0.119, gold);
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.translate(w * 0.5 + s * w * 0.397, h * 0.49);
        if (crop === 'peaches' || crop === 'apples' || crop === 'tomatoes') {
          ctx.fillStyle = crop === 'peaches' ? '#ee9041' : '#ed5639';
          ctx.beginPath();
          ctx.ellipse(-6, 3, 11, 15, 0.24, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = crop === 'peaches' ? '#e57c32' : '#d64332';
          ctx.beginPath();
          ctx.ellipse(5, 3, 11, 16, -0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#5b7b3f';
          ctx.beginPath();
          ctx.ellipse(7, -15, 11, 5, -0.54, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          continue;
        }
        ctx.rotate(-s * 0.24);
        ctx.fillStyle = gold;
        ctx.fillRect(-1, -18, 2, 42);
        for (let j = 0; j < 3; j++)
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.ellipse(5.2 * side, 8 - j * 11, 3.5, 7.2, 0.75 * side, 0, Math.PI * 2);
            ctx.fill();
          }
        ctx.beginPath();
        ctx.ellipse(0, -21, 3.8, 6.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });
  }
  return signsByCrop;
}

function clothFront(site, f, width, id, hue) {
  const n = compact ? 18 : 46;
  const depth = [0.28, 0.54, 0.38, 0.62, 0.48][id % 5];
  const folds = Array.from({ length: n + 1 }, (_, j) => {
    const x = (j / n - 0.5) * width;
    const ripple = Math.sin(j * 1.23 + id) * 0.023 + Math.sin(j * 2.29) * 0.017;
    const bottom = 0.807 - depth + 0.039 * Math.cos(x * 3 + id) + 0.33 * ripple;
    return { x, ripple, bottom };
  });
  function drop(t) {
    return folds.map(({ x, ripple, bottom }) =>
      f.point(x, 0.8 + (0.8 - bottom) * (t - 1), 0.47 + ripple * (1 - t) + 0.013 * (1 - t))
    );
  }
  const hem = drop(0),
    edge = drop(0.059),
    top = drop(1);
  const band = id % 3 === 2 ? darker(hue, 0.61) : 0xe1cda6;
  site.b.skin([hem, edge], band, cloth, false);
  site.b.skin([edge, drop(0.85), top], [darker(hue, 0.8), hue, darker(hue, 0.64)], cloth, false);
  // Turn both ends around the corner to the nearest leg.
  for (const i of [0, n]) {
    const q = folds[i];
    const r = f.point(q.x, q.bottom + 0.062, -0.31);
    const t = f.point(q.x, 0.8, -0.31);
    const side = [hem[i], r, t, top[i]];
    site.b.face(...(i === 0 ? side : side.reverse()), hue, cloth);
  }
}

function rail(f, u, w, y, sign) {
  const z = -0.397;
  for (const side of [-1, 1]) {
    const x = u + (side * w) / 2;
    f.rod([x, 0.765, z], [x, y + 0.035, z], 0.016, 0x5b6261, steel, 6);
    f.box(0.074, 0.094, 0.096, x, 0.795, z, 0x393f3d, steel);
  }
  f.rod([u - w / 2, y, z], [u + w / 2, y, z], 0.021, 0xab8859, timber, 6);
  // A little weight in the centre of the banner. Slice the artwork
  // along the same curve so the lettering stays on the fabric.
  const [x0, v0, tw, th] = sign,
    length = w - 0.04;
  const p = (t, v) => [
    u + length * (t - 0.5),
    y - v - 0.04 * Math.sin(t * Math.PI),
    z + 0.022 + 0.022 * Math.sin(t * 7)
  ];
  for (let i = 0; i < 6; i++) {
    const a = i / 6,
      b = (i + 1) / 6,
      h = length * 0.298;
    f.face(p(a, h), p(b, h), p(b, 0), p(a, 0), 0xffffff, ink, [x0 + a * tw, v0, tw / 6, th]);
  }
}

function card(f, x, y, z, tag) {
  f.rod([x, y - 0.247, z - 0.03], [x, y, z], 0.013, 0xbc9566, timber, 4);
  const p = (u, v, d) => [x + u, y + v, z - 0.21 * v + d];
  for (const [w, h, d, hex, finish, art] of [
    [0.245, 0.138, 0.021, 0xcda87a, timber],
    [0.228, 0.12, 0.024, 0xffffff, ink, tag]
  ]) {
    f.face(p(-w, -h, d), p(w, -h, d), p(w, h, d), p(-w, h, d), hex, finish, art);
  }
  f.box(0.048, 0.031, 0.033, x, y + 0.129, z - 0.002, 0xb7a784, steel);
}

function cooler(f, u, color) {
  const base = Math.max(f.level(u - 0.3, 0), f.level(u + 0.3, 0));
  f.box(0.713, 0.373, 0.48, u, base + 0.189, 0, color);
  f.box(0.746, 0.061, 0.506, u, base + 0.395, 0, 0xf3efe1);
  f.box(0.29, 0.092, 0.025, u, base + 0.23, 0.238, 0xe6e3d4);
  f.box(0.224, 0.048, 0.027, u, base + 0.211, 0.245, color);
}

export function dressStall(site, stall, season, art) {
  const { x, z, angle, width, id, index } = stall,
    f = site.frame(x, z, angle);
  const menu = harvest[season],
    crop = menu[(id * (menu.length % 3 ? 3 : 5) + index) % menu.length];
  const hue = linens[(id * 7 + index) % linens.length];
  const wood = [0x916744, 0x9b7347, 0xb28551][id % 3];
  const half = width * 0.42;
  for (const u of [-half, half])
    for (const v of [-0.31, 0.31]) {
      const foot = f.level(u, v);
      f.box(0.059, 0.79 - foot, 0.057, u, (0.79 + foot) * 0.5, v, 0x625e55, steel);
      f.box(0.07, 0.052, 0.07, u, foot + 0.023, v, 0x353334, cloth);
      if (id % 3 !== 0) f.rod([u, 0.34, v], [u * 0.69, 0.75, v], 0.017, 0x776c58, steel, 4);
    }
  const linen = id % 4 !== 3;
  f.box(width, 0.089, 0.925, 0, 0.766, 0, linen ? hue : wood, linen ? cloth : timber);
  if (linen) clothFront(site, f, width, id, hue);
  if (id % 4 !== 1) {
    const u = (id % 2 ? -1 : 1) * Math.min(half - 0.45, id % 2 ? 1.28 : 1.17);
    const base = f.level(u, 0) + 0.016;
    for (let j = 0; j < 2 + (id % 2); j++) flat(f, u, base + j * 0.188, 0, wood, 0.181);
    if (!linen) cooler(f, -u, hue);
  } else cooler(f, 0.37, hue);

  const { tag, banner } = art[crop];
  card(f, (id % 5 - 2) * Math.min(0.72, width / 4 - 0.15), 1.039, 0.408, tag);
  if ((id * 7 + index) % 5 < 3) {
    rail(f, ((id % 3) - 1) * Math.min(0.63, width / 2 - 1.36), 2.12 + 0.128 * (id % 4), 2.74 + 0.068 * (id % 3), banner);
  } else if (linen) {
    f.face(
      [-0.69, 0.432, 0.524],
      [0.69, 0.432, 0.524],
      [0.69, 0.837, 0.524],
      [-0.69, 0.837, 0.524],
      0xffffff,
      ink,
      banner
    );
    for (const u of [-0.676, 0.676]) f.box(0.019, 0.039, 0.089, u, 0.82, 0.488, 0x857960, steel);
  }
  return crop;
}
