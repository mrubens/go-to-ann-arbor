import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three/webgpu';
import { STOP_LAMP } from './bus-layout.js';
import { print } from './metalwork.js';

// Keep hospital, campus and transfer point names readable from the
// window seat. Change pages at word breaks, never halfway through a name.
export function stopPages(name) {
  const text = name.replace(/Central Campus Transit Center/g, 'CCTC').toUpperCase();
  if (text.length <= 21 || !text.includes(' ')) return [text];
  const words = text.split(' ');
  let cut = 1,
    score = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ').length,
      b = text.length - a - 1;
    const cost = Math.max(a, b) + (words[i - 1] === '&' ? 4 : 0) - (words[i] === '&' ? 3 : 0);
    if (cost < score) {
      score = cost;
      cut = i;
    }
  }
  return [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
}

// Only the player can see this side of the fascia at reading distance.
// Reuse one panel across the fleet. The red STOP REQUESTED lamp behind
// it has priority from the pull of the cord to arrival.
export function busDisplay(group) {
  const sheet = document.createElement('canvas');
  sheet.width = 512;
  sheet.height = 96;
  const c = sheet.getContext('2d');
  const map = new CanvasTexture(sheet);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const mat = new MeshBasicMaterial({ map });
  mat.color.setScalar(1.89);
  const { x, y, z } = STOP_LAMP;
  const panel = new Mesh(new PlaneGeometry(0.905, 0.164).rotateY(Math.PI).translate(x, y, z - 0.0015), mat);
  panel.name = 'BusNextStop';
  panel.matrixAutoUpdate = panel.visible = false;
  group.add(panel);
  let marker, arrived, start, pages, shown;
  function update(bus, frame, time, requested) {
    const stop = bus.route?.stops[bus.stopIx];
    const at = !!bus.dwellUntil;
    panel.visible = !!stop && !requested;
    if (!panel.visible) return;
    if (stop !== marker || arrived !== at) {
      marker = stop;
      arrived = at;
      pages = stopPages(bus.sched.stopName(stop.stop));
      start = time;
    }
    const last = bus.stopIx + 1 === bus.route.stops.length;
    const intro = at ? 0 : 1.24;
    const hold = pages.length === 1 ? 4.22 : 2.49;
    const elapsed = (time - start) % (intro + hold * pages.length);
    const text = elapsed < intro ? (last ? 'LAST STOP' : 'NEXT STOP') : pages[Math.floor((elapsed - intro) / hold)];
    if (!text) {
      panel.visible = false;
      return;
    }
    panel.matrix.copy(frame);
    panel.matrixWorldNeedsUpdate = true;
    if (shown === text) return;
    shown = text;
    c.fillStyle = '#0c0b0b';
    c.fillRect(0, 0, 512, 96);
    print(c, text, 256, 48, Math.min(482, text.length * 41), 64, '#ffad3c');
    c.fillStyle = '#150c0877';
    for (let x = 0; x < 512; x += 5) c.fillRect(x, 0, 1, 96);
    for (let y = 0; y < 96; y += 5) c.fillRect(0, y, 512, 1);
    map.needsUpdate = true;
  }
  return { panel, update };
}
