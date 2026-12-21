// World metres, east and south from Main & Liberty. Trace the two pale
// gravel lanes, surfacing, tree line and worn edges in the 2026 spring
// orthophoto. The small parcel across Baldwin isn't the main playing field.
// https://a2maps.a2gov.org/a2arcgis/rest/services/CachedAerials/2026Color/MapServer
// https://www.a2gov.org/parks-and-recreation/parks-and-places/burns-park/
export const burnsPlay = (x,z) => Math.abs(x-1603)<.5 && Math.abs(z-1446.4)<.5;
export const burnsHoops = (x,z) => Math.abs(x-1702.1)<.5 && Math.abs(z-1451.8)<.5;

// The circular west pad and the east sand box are distinct. Leave
// the concrete fork coming from Wells clear between the structures.
export const burnsMulch = [
  1595.3,1445.3, 1598.7,1442.6, 1601.5,1439.6, 1605,1436.6, 1609.1,1435.1,
  1612.8,1435.3, 1617,1436.7, 1620.6,1439.4, 1622.9,1442.8, 1623.8,1446.7,
  1623.6,1450.7, 1622.5,1454.7, 1620.1,1458.4, 1616.3,1461.9, 1612.1,1463.7,
  1606.2,1464.2, 1601.5,1463.2, 1597.6,1461.4, 1595.2,1459, 1593.9,1455.9,
  1593.5,1451.5, 1594,1448.3
];
export const burnsSwings = [
  [1610.4,1454.6,.54], [1614.5,1457.06,.54]
];

export const boules = [
  [1770.96,1458.32,8.13,14.52,-.54],
  [1782.65,1468.58,8.13,14.52,-.54]
];
// Follow the actual Wells approach, then meet the hut's entrance pad.
export function burnsWalk(t) {
  if (t[2] !== 1741.4 || t[3] !== 1415.3) return t;
  return [...t.slice(0,-2), 1726.64,1457.1, 1727.08,1458.6, 1728.1,1459.62, 1731.14,1460.01];
}
export const courtPad = [1715.7,1595.96,64.15,34.65,-.032];
// The drive is a loop, with a grass island by the south doors.
export const wellsDrive = [
  [1754.4,1430,6.1,29,0], [1754.05,1448.5,8.3,9.6,.084],
  [1749.4,1460.7,5.8,25,.107], [1759.7,1455,5.8,16,-.53],
  [1762.4,1465.7,6.4,11,.39], [1758.4,1471.8,5.6,14,.91],
  [1750.6,1474,6.1,11,-.53]
];

// The planting plans show a teardrop by the stagger in the pétanque
// lanes, and a much longer, three-sided basin around the tennis fence.
// Ann Arbor rain garden maintenance manual, Burns Park, pp. 53–56.
export const burnsBeds = [
  [[1768.4,1466.7],[1770.6,1466.4],[1773,1469.5],[1776.4,1475.1],[1773,1474.2],
    [1768.1,1472.2],[1766.4,1470.8],[1766.6,1468.4]],
  [[1683,1579.8],[1683.4,1603],[1685,1613.3],[1708,1614.9],[1706.8,1620.3],
    [1690.4,1619.8],[1681,1618],[1676,1613],[1678.1,1608.5],[1681,1596],
    [1678.6,1588.4]],
  [[1712.5,1614.5],[1749.5,1612.5],[1749.4,1599.2],[1753,1604.3],
    [1752,1615.1],[1743,1617.1],[1729,1618.5],[1714,1619.4]],
  [[1748.9,1578.7],[1752.4,1578.2],[1754.4,1581.6],[1752.6,1587],[1751.5,1592.4],[1748.5,1593.4]]
];

export const burnsDiamonds = [
  {
    park:'Burns', mapped:[1680.58,1492.27], plate:[1676.55,1494.56,-.777], base:18.29, pitch:14.02,
    screen:[[1672.75,1489.2],[1678.1,1489.2],[1682.2,1493.25],[1682.2,1498.55]],
    bench:[1663,1486.7,.006,3.28],
    edge:[[1646.4,1499.1],[1652,1493.5],[1663.3,1490],[1671.2,1490.5],[1677.5,1490],
      [1681.2,1494.2],[1681,1500.2],[1681.9,1507.3],[1680.7,1516.5],[1676.7,1523.2],
      [1670.2,1526.8],[1660.1,1527.4],[1651.9,1524.1],[1647.4,1518.8],[1645.2,1511.5]]
  },
  {
    park:'Burns', mapped:[1778.1,1552.2], plate:[1776.85,1551.24,-2.343], base:18.29, pitch:14.02,
    screen:[[1773,1556.6],[1778.3,1556.8],[1782.55,1552.5],[1782.7,1547]],
    bench:[1770.65,1566.4,3.12,3.1],
    edge:[[1760.7,1542.2],[1765.3,1536.9],[1771.5,1534.6],[1777.9,1535.8],
      [1781.8,1540.8],[1781.7,1551.6],[1777.7,1555.5],[1767.4,1555.5],[1762,1552.5]]
  }
];

// Keep the bin beside the bench at the Senior Center, off the entry walk.
export function burnsBin(x,z) {
  return Math.abs(x-1795.5)<.11 && Math.abs(z-1604)<.11 ? [x,z,1791.37,1604.32,4.07] : null;
}

// Several mapped points are the same benches as the modelled team seats.
export function burnsFixture(x,z) {
  return (Math.abs(x-1668.3)<.4 && Math.abs(z-1599.5)<.4) ||
    (Math.abs(x-1663.1)<.4 && Math.abs(z-1486.8)<.4) ||
    (Math.abs(x-1770.7)<.4 && Math.abs(z-1567.7)<.4);
}
