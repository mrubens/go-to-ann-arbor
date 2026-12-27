// The shop's own coordinates are metres east and south from the back
// partition at Madison. The service aisle is behind the west counter.
export const ORIGIN_X = -162, ORIGIN_Z = 632, CEILING = 3.08;
export const FRONT = 4.3, TILL = 9.54;

// Slim upper shelf leaves room for the server to lean over the case.
export const ledge = { back: 3.63, front: 3.785, height: 1.32 };

const west = -Math.PI / 2;
export const queue = [
  [FRONT + .48, TILL, west, 'counter', { h: 1.05, visit:'till' }],
  // Leave the aisle in front of every tub open for ordering.
  [FRONT + .52, 1.04, west, 'lean', { visit:'choose' }],
  [FRONT + 1.68, TILL + .34, west - .35, 'stand', { hold: 'donut', visit:'queue' }],
  [FRONT + .94, 12.9, -2.3, 'drink', { hold: 'cone', visit:'regular' }]
];

export const tables = [
  { x: 9.43, z: 4.26, w: 1.12, d: .78 },
  { x: 9.53, z: 7.52, w: 1.12, d: .78 },
  { x: 9.27, z: 15.46, w: .83, d: 1.24, booth: true }
];
export const chairs = tables.flatMap(({ x, z, booth }) => [-1, 1].map(side => booth
  ? { x: x + .695 * side, z, fx: -side, fz: 0, booth }
  : { x: x - .18, z: z + .655 * side, fx: 0, fz: -side }));

// Solids also cast the soft contact shadows baked into the mosaic.
export const fixtures = [
  [3.37, FRONT, .47, 16.32, 1.44],           // counter, including the end gates
  [5.42, 7.48, 15.43, 16.36, 2.23],         // milk and ice cream
  [9.29, 10.47, 9.57, 11.25, 1.95],         // grocery rack
  [9.87, 10.44, 11.32, 11.85, .92],         // bin, clear of the side door
  ...tables.map(({ x, z, w, d }) => [x - w / 2, x + w / 2, z - d / 2, z + d / 2, .76]),
  ...chairs.map(({ x, z, booth }) => booth
    ? [x - .295, x + .295, z - .67, z + .67, 1.1]
    : [x - .21, x + .21, z - .21, z + .21, .87])
];

// The photographed food sheet supplies the first 16 swatches. The
// Superman swirl is painted from the same colours as the actual scoop.
export const SUPERMAN = 16;
export const flavors = [
  // Name, texture swatch, tint
  ['Black Cherry', 7, 0xca8ab6], ['Peppermint', 3, 0xfff8fd], ['Lemon Custard', 11], ['Cookies & Cream', 4], ['Chocolate', 1],
  ['Mint Chocolate Chip', 2], ['Strawberry', 7], ['Rainbow', 9], ['Rum Raisin', 5, 0xdfcaaf], ['Butter Pecan', 5],
  ['French Vanilla', 0, 0xffefbb], ['Cookie Dough', 4, 0xffd9a4], ['Peach', 0, 0xffbc89], ['Moose Tracks', 10], ['Pistachio', 0, 0xb8eb98],
  ['Mackinac Fudge', 10, 0xc17f5c], ['Blue Moon', 6], ['Butter Brickle', 5, 0xf2caa5], ['Coffee', 0, 0xca9267], ['Vanilla', 0],
  ['Chocolate Chip', 4], ['Orange Sherbet', 8], ['Blueberry', 0, 0xc5b0ff], ['Rocky Road', 1, 0xebc0a5], ['Lime Sherbet', 11, 0x96ffbe],
  ['Coconut', 0], ['Cherry Vanilla', 3], ['Caramel', 10, 0xf9bb7a], ['Banana', 11], ['Maple Walnut', 5, 0xdba976],
  ['Superman', SUPERMAN]
];

// Back and front rows as seen from the aisle. Keep the original recipe
// numbers, including the ones used for mix-ins. The middle case fits a
// sixth, slightly narrower can across the back.
const stock = [
  [[0, 1, 2, 3, 4], [5, 6, 7, 8, 9]],
  [[10, 11, 12, 30, 13, 14], [15, 16, 17, 18, 19]],
  [[20, 21, 22, 23, 24], [25, 26, 27, 28, 29]]
];
export const cases = stock.map((shelves, k) => {
  const a = 1.548 + k * 2.516, b = a + 2.506;
  const rows = shelves.map((row, i) => {
    const spacing = (b - a) / row.length;
    return row.map((flavor, j) => ({
      x: i ? 4.061 : 3.632, z: b - (.5 + j) * spacing, flavor,
      scale: Math.min(1, (spacing - .032) / .41)
    }));
  });
  return { a, b, rows, tubs: rows.flat() };
});
