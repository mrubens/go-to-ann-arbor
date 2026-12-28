// A published copy loads the city's files over HTTPS. A connection can
// drop after the headers, while reading the body. Try again before Lamp
// reports a download failure to the player. Let Lamp handle the last
// attempt, including its special handling for a superseded release.
// Local builds must always go through Lamp for live file changes.
import { asset as lampAsset } from '../lamp-game.js';

export function publishedWeb() {
  return location.protocol === 'https:' && !window.LampNative?.available && !window.lampPreview;
}

// On a first visit, start the next group's downloads while the current
// group builds. Consume each promise once, including any failure. Keep
// decoding, the order of construction and Lamp's live reads unchanged.
const pending = new Map();
export function readAhead(paths, { optional = false } = {}) {
  if (!publishedWeb()) return;
  for (const path of paths) {
    if (pending.has(path)) continue;
    const reading = read(path, optional);
    reading.catch(() => {}); // a failed read is handled by its caller, which may arrive much later
    pending.set(path, reading);
  }
}

export function asset(path) {
  const reading = pending.get(path);
  if (!reading) return read(path);
  pending.delete(path);
  return reading;
}

// A published Lamp release has the build number in the path. Reuse
// packaged map bytes on the next visit, even after their HTTP freshness
// window. A new release gets new URLs. Leave unversioned hosts, live
// feeds and Lamp's local file reads alone.
function fixedMap(path) {
  return location.hostname?.endsWith('.play.lamp.dev') &&
    /^\/w\/[^/]+\/play\/\d+\/(?:index\.html)?$/.test(location.pathname) &&
    /^(?:\.\/)?data\/(?:yards\/)?[\w-]+\.(?:bin\.gz|json(?:\.gz)?)$/.test(path);
}

async function body(response) {
  const bytes = await response.arrayBuffer();
  // HTTP/2 can end early without rejecting. Content-Length refers to
  // encoded bytes, so only compare it for responses the browser left alone.
  const length = response.headers?.get('content-length');
  if (length != null && !response.headers.get('content-encoding') && Number(length) !== bytes.byteLength) {
    throw new Error('Incomplete download');
  }
  return bytes;
}

function unpack(packed) {
  // Some servers set Content-Encoding. The browser already inflated those files.
  const head = new Uint8Array(packed, 0, 2);
  if (head[0] !== 0x1f || head[1] !== 0x8b) return packed;
  return new Response(new Response(packed).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export function unzipped(path) {
  return decoded(path, unpack);
}

export function jsonAsset(path) {
  return decoded(path, async bytes => {
    if (path.endsWith('.gz')) bytes = await unpack(bytes);
    return JSON.parse(new TextDecoder().decode(bytes));
  });
}

async function decoded(path, decode) {
  const bytes = await asset(path);
  if (!bytes) return null;
  try {
    return await decode(bytes);
  } catch (error) {
    // Without Content-Length, an incomplete JSON object or gzip stream
    // may be the first sign of a partial download. Replace it just once.
    if (!publishedWeb() || (path.endsWith('.gz') && typeof DecompressionStream !== 'function')) throw error;
    const response = await fetch(path, { cache: 'reload' });
    if (!response.ok) throw error;
    return decode(await body(response));
  }
}

async function read(path, optional = false) {
  if (publishedWeb()) {
    const options = fixedMap(path) ? { cache: 'force-cache' } : undefined;
    let retry = false;
    for (const delay of [150, 500]) {
      try {
        const response = await fetch(path, retry ? { cache: 'reload' } : options);
        if (response.ok) return await body(response);
        if (response.status < 500 && response.status !== 408 && response.status !== 429) break;
      } catch {
        // Both fetch and arrayBuffer can reject on an interrupted transfer.
      }
      retry = true;
      await new Promise(resolve => setTimeout(resolve, delay));
    }
    // A smaller alternative may be absent on an older host. Only show a
    // load error if the regular asset also fails.
    if (optional) return null;
  }
  return lampAsset(path);
}
