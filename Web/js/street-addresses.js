import { log } from '../lamp-game.js';
import { asset } from './city-asset.js';

// The city's street addresses (build-address-search.py), shared by map searches and the binoculars.
let addressBook = null;
export function loadAddressBook() {
  addressBook ??= (async () => {
    try {
      const packed = await asset('data/address-search.json.gz');
      const head = new Uint8Array(packed, 0, 2);
      const bytes = head[0] === 0x1f && head[1] === 0x8b
        ? await new Response(new Response(packed).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
        : packed;
      const data = JSON.parse(new TextDecoder().decode(bytes));
      data.lower = data.streets.map((n) => n.toLowerCase());
      log(`[map] ${data.a.length / 4} addresses for search`);
      return data;
    } catch (error) {
      console.warn('[map] no addresses:', error);
      return null;
    }
  })();
  return addressBook;
}
