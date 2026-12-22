// Secondary arrivals on foot. Keep the main landmark at the board.
export const jumpBike = { kind:'bmx', hex:0xea6127, x:347, z:-1975.65, yaw:Math.atan2(1,.056), y:0 };
export const northLine = {x:jumpBike.x,z:jumpBike.z,slope:.056,width:1.65,crests:[[361,.48],[378,.565],[396,.615]]};
export const southBandemer = [
  { names:['Bandemer Dirt Jumps','Dirt Jumps','Bandemer BMX','BMX Jumps'], x:345.9, z:-1974.8, heading:jumpBike.yaw },
  { names:['Beal Community Boathouse','Ann Arbor Rowing Club','Bandemer Boathouse','Boathouse'],
    x:297.2, z:-1867, heading:Math.atan2(-7.4,-17) }
];

// The B2B and the two fairways along it share the same opening
// in the canopy layer. Restore the thin line of trunks between them
// and the edge of the wood on the opposite side of each fairway.
export const bandemerEdges = [
  [285,-2346], [289,-2335], [293,-2329], [296,-2322], [301,-2312], [302,-2306], [307,-2297], [314,-2292],
  [304,-2366], [310,-2356], [311,-2348], [314,-2343], [318,-2338], [319,-2331], [322,-2324], [325,-2317],
  [337,-2153], [336,-2145], [334,-2137], [333,-2125], [331,-2117], [328,-2106], [326,-2099], [322,-2089],
  [350,-2150], [355,-2145], [350,-2135], [348,-2123], [349,-2115], [344,-2106], [343,-2096], [342,-2085]
];

// The blue tee on six runs straight through the city's bin point.
export function bandemerBin(x,z) {
  return Math.hypot(x-414.3,z+2165)<.15 ? [414.3,-2165,408.8,-2171,5.94] : null;
}
