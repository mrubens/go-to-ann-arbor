// How much of the city a device is given. The whole city laid on its hills holds about 3 GB, which a Mac with memory to
// spare holds ('full'), drawing the ground and houses within 1.5 km. A phone or tablet's browser is ended by the system well before that, so there
// ('phone') only the ground and the houses around the player are built, and filled in as they move (terrain.js,
// buildings.js: `STREAM`), with the far trees, houses and street details cut, no shadows or glow, a smaller drawing and
// fewer cars and people. A Mac with 16 GB or less ('light') streams the same way over a wider area and keeps the look.
// Preview a preset with ?tier=phone, ?tier=slow, ?tier=light or ?tier=full.
import { log, load } from '../lamp-game.js';

const TIERS = {
  // the ground and houses within 1.5 km built, the rest as the player comes near: built whole, the city's ground drew
  // ~14M triangles of hills out to the horizon every frame and held a Mac with any GPU near 30 frames a second
  full: { name: 'full', stream: 1500, warmReach: 1900, shadows: true, bloom: true, ao: true, antialias: true, scale: 1, traffic: 1, people: 1, farCut: 1, outskirts: true },
  // the ground and houses within 950 m built, the rest as the player comes near
  light: { name: 'light', stream: 950, warmReach: 1250, shadows: true, bloom: true, ao: true, antialias: true, scale: 0.85, traffic: 0.75, people: 0.75, farCut: 0.75, outskirts: true },
  // Keep 350 m around the player in memory and release each tile
  // 80 m farther out. Spread uploads over frames for mobile browsers.
  phone: { name: 'phone', stream: 350, keepBeyond: 80, ground: 0.35, shadows: false, groundShade: true, far: 9000, landmarkReach: 700, spreadLoads: true, warmReach: 400, shadowTile: 768, shadowFar: 110, bloom: false, antialias: false, scale: 0.55, traffic: 0.15, people: 0.1, farCut: 0.2, outskirts: true },
  // a slower computer (a few cores, little memory, a laptop's built-in graphics, or one whose frames took too long to
  // work out last time): the city within 750 m, let go of 200 m beyond, no sun shadows (soft blobs on the ground instead) or glow,
  // drawn at 1536x864, under half the cars and people, and less drawn far off
  slow: { name: 'slow', stream: 750, keepBeyond: 200, ground: 0.2, shadows: false, groundShade: true, spreadLoads: true, warmReach: 600, landmarkReach: 1400, bloom: false, antialias: false, scale: 0.8, traffic: 0.4, people: 0.3, farCut: 0.45, outskirts: true }
};

// A phone or a tablet: an iPad says it's a Mac, but has a touch screen
export const TOUCH_DEVICE = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
  || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
export const FIREFOX = /Firefox\//i.test(navigator.userAgent);

// The player's own choice of quality (the toolbar's Quality list, main.js), kept in this browser: 'auto' (chosen here
// below), 'full' or 'lighter'. Phones always use their own memory budget.
export const QUALITY_KEY = 'annArborQuality';
export const QUALITY_CHOOSABLE = !TOUCH_DEVICE;
export function qualityChoice() {
  if (!QUALITY_CHOOSABLE) return 'auto';
  try {
    const v = localStorage.getItem(QUALITY_KEY);
    return v === 'full' || v === 'lighter' ? v : 'auto';
  } catch { return 'auto'; }
}
export function setQualityChoice(v) {
  try {
    if (v === 'full' || v === 'lighter') localStorage.setItem(QUALITY_KEY, v);
    else localStorage.removeItem(QUALITY_KEY);
    return true;
  } catch { return false; }
}

// The tier in use, chosen as this module loads (before anything that imports it builds the city): read by everything
// that builds it, at the top of its module too
export const TIER = { ...TIERS.full };
// Clustered street, shop and car lights run on full. Water reflections
// also work on light and only read the screen near visible water.
export const richLights = () => TIER.name === 'full' && !!TIER.ao;

// Resize a large sign or mural for a phone while keeping its UVs.
export function phoneCanvas(canvas, k = 0.5) {
  if (TIER.name !== 'phone') return canvas;
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(canvas.width * k));
  out.height = Math.max(1, Math.round(canvas.height * k));
  const c = out.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.drawImage(canvas, 0, 0, out.width, out.height);
  canvas.width = canvas.height = 0;
  return out;
}

// A texture of such a picture, whose picture is let go once it's on the GPU, on a phone: it's never painted again, and
// its canvas held as much memory again in the page
export function uploadOnce(tex) {
  if (TIER.name !== 'phone') return tex;
  const image = tex.image, was = tex.onUpdate;
  tex.onUpdate = (t) => {
    was?.(t);
    if (t.image === image && image?.width > 1) {
      t.userData.uploadedPixels = image.width * image.height;
      image.width = image.height = 1;
    }
  };
  return tex;
}

async function chooseTier() {
  let name = TOUCH_DEVICE ? 'phone' : 'light';
  let memory = null;
  // the app on a Mac knows how much memory it has; a standalone browser defaults to 'light' (full visuals, 950 m streaming)
  if (!TOUCH_DEVICE && window.LampNative?.available) {
    memory = await window.LampNative.call('memory').catch(() => null);
    name = (typeof memory === 'number' && memory > 17) ? 'full' : 'light';
  }
  // a slower computer gets the lighter city (a Mac's own memory or the browser's hints, its graphics, or a frame's own
  // work that took too long last time: main.js saves `slowWork`). The mark saved before as `slowDevice` judged by
  // frames a second, which a 30 Hz screen holds down on any Mac, so it's no longer read.
  let why = null;
  const chosen = qualityChoice();
  if (chosen !== 'auto') {
    // the player's own choice, over everything worked out below (but a `?tier=` in the address still wins)
    name = chosen === 'full' ? 'full' : 'slow';
    why = `chosen: ${chosen}`;
  } else if (!TOUCH_DEVICE) {
    // (the mark lapses after a week, and main.js clears it when the lighter city runs with plenty to spare; one saved
    // on 'full' steps down to 'light' first, one saved on 'light' to 'slow')
    const slowWork = load('slowWork');
    const marked = slowWork && Date.now() - (slowWork.at || 0) < 7 * 864e5;
    if (marked && (slowWork.from ?? 'full') === 'full' && name === 'full') { name = 'light'; log(`[tier] light: ${slowWork.ms ?? '?'} ms of work a frame last time`); }
    else if (marked) why = `${slowWork.ms ?? '?'} ms of work a frame last time`;
    else if (typeof memory === 'number' && memory <= 8.5) why = `${Math.round(memory)} GB`;
    else if (navigator.deviceMemory && navigator.deviceMemory <= 4) why = `${navigator.deviceMemory} GB`;
    else if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) why = `${navigator.hardwareConcurrency} cores`;
    else {
      // (the graphics asked for only when nothing above decided: it makes a throwaway context)
      const gpu = gpuName();
      if (/Intel|SwiftShader|llvmpipe|Software|Basic Render|Mali|Adreno|PowerVR/i.test(gpu)) why = gpu;
    }
    if (why) name = 'slow';
  }
  const asked = new URLSearchParams(location.search).get('tier');
  const override = Object.hasOwn(TIERS, asked);
  if (override) name = asked;
  // TIER starts as the full preset. Only full and light opt into the AO pass.
  Object.assign(TIER, { ao: false }, TIERS[name]);
  // Firefox's macOS WebGL2 backend stalls heavily on 4x MSAA RGBA16F offscreen blits + 11-pass HDR bloom
  if (FIREFOX && !override) {
    Object.assign(TIER, { bloom: false, ao: false, antialias: false, scale: Math.min(TIER.scale, 0.75), farCut: Math.min(TIER.farCut, 0.65) });
  }
  log(`[tier] ${name}${why ? ` (${why})` : ''}${memory ? ` (${Math.round(memory)} GB)` : ''}${TOUCH_DEVICE ? ', a touch device' : ''}${FIREFOX ? ', firefox' : ''}`);
  return TIER;
}
// the graphics the browser draws with, from a throwaway context, or ''
function gpuName() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if (!gl) return 'Software (no WebGL)';
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    // (an Apple GPU, Apple's own or one the browser names only as Apple, is never slow here)
    return /Apple/i.test(name) ? '' : String(name || '');
  } catch { return ''; }
}
await chooseTier();
export const MOBILE = TIER.name === 'phone';
