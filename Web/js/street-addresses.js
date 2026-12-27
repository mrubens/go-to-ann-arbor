import { log } from '../lamp-game.js';
import { jsonAsset } from './city-asset.js';

// The city's street addresses (build-address-search.py), shared by map searches and the binoculars.
let addressBook = null;
export function loadAddressBook() {
  addressBook ??= (async () => {
    try {
      const data = await jsonAsset('data/address-search.json.gz');
      if (!data) return null;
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
