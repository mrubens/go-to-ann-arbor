// Fill the window at its own aspect ratio. Cap the pixel budget at
// 1920 × 1080 scaled by the quality preset, or the display size if smaller.
import { log } from '../lamp-game.js';
import { TIER } from './device-tier.js';

const STAGE_W = 1920, STAGE_H = 1080;
// Desktop uses FidelityFX Super Resolution to upscale the city to the
// canvas. Phones draw directly to the canvas to save two render targets.
export const RENDER_SCALE = TIER.name !== 'phone' ? 0.75 : 1;

// the window's size and the size drawn at, for its shape
export function stageSize() {
  const cssW = Math.max(1, window.innerWidth), cssH = Math.max(1, window.innerHeight), aspect = cssW / cssH;
  // (the canvas a third bigger than the tier's drawing where that's smaller than the full stage, so the city's own
  // drawing stays its size)
  const scale = Math.min(1, (TIER.scale || 1) / RENDER_SCALE), dpr = window.devicePixelRatio || 1;
  const budget = Math.min(STAGE_W * STAGE_H * scale * scale, cssW * cssH * dpr * dpr);
  return { w: Math.max(1, Math.round(Math.sqrt(budget * aspect))), h: Math.max(1, Math.round(Math.sqrt(budget / aspect))), cssW, cssH, aspect };
}

// Sizes the renderer's canvas to the window (fill) and calls `onSize(w, h)` now and on each resize, for the cameras.
// The canvas fills the window by its style; the drawing behind it is `stageSize()`.
export function fillWindow(renderer, onSize) {
  let last = '';
  const apply = () => {
    const s = stageSize();
    renderer.setPixelRatio(1);
    renderer.setSize(s.w, s.h, false);
    renderer.domElement.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block';
    const key = `${s.w}x${s.h}@${s.cssW}x${s.cssH}`;
    if (key !== last) {
      last = key;
      log(`[stage] drawn at ${s.w}x${s.h} (${(s.w * s.h / 1e6).toFixed(2)}M pixels) for a ${s.cssW}x${s.cssH} window, ${s.aspect.toFixed(2)}:1`);
    }
    onSize(s.w, s.h);
  };
  apply();
  window.addEventListener('resize', apply);
  return () => window.removeEventListener('resize', apply);
}
