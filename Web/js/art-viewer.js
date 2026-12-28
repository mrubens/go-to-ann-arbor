// Give the work the full screen. A crop of the already-loaded gallery
// sheet stays in place while the selected reproduction decodes, or if
// the player goes offline. Nothing else in the exhibition is fetched.
import { artPath, preparePrints } from './umma-art.js';

import { turntable } from './umma-turntable.js';

export function artworkFor(entity, walkIns, camera) {
  const { x, y, z } = entity.position;
  const room = walkIns?.roomAt(x, y, z);
  return room?.shop.sp.artworkAt?.(entity, camera);
}

const clamp = (n, r) => Math.min(r, Math.max(-r, n));
const maxZoom = 5;
export function createArtViewer(onActive) {
  const dialog = document.getElementById('art-viewer');
  const stage = dialog.querySelector('.art-stage');
  const content = dialog.querySelector('.art-image');
  const heading = dialog.querySelector('#art-title');
  const credit = dialog.querySelector('.art-credit');
  const note = dialog.querySelector('.art-note');
  const minus = dialog.querySelector('.art-smaller');
  const plus = dialog.querySelector('.art-larger');
  const fit = dialog.querySelector('.art-fit');
  const exit = dialog.querySelector('.art-back');
  const events = new AbortController();
  const listen = (el, name, fn, capture = false) => el.addEventListener(name, fn, { signal: events.signal, capture });

  let rotary;
  let revision = 0,
    work = null,
    box,
    width = 1,
    height = 1,
    zoom = 1,
    dx = 0,
    dy = 0;
  const fingers = new Map();

  function move(x, y) {
    dx = clamp(x, Math.max(0, (width * zoom - box.width) / 2));
    dy = clamp(y, Math.max(0, (height * zoom - box.height) / 2));
    content.style.transform = 'translate3d(' + dx + 'px,' + dy + 'px,0) scale(' + zoom + ')';
  }
  // Keep the pixel under the mouse or between two fingers stationary.
  function enlarge(to, u = 0, v = 0, panX = 0, panY = 0) {
    const next = Math.max(1, Math.min(maxZoom, to));
    const scale = next / zoom;
    zoom = next;
    minus.disabled = fit.disabled = zoom === 1;
    plus.disabled = zoom === maxZoom;
    stage.classList.toggle('zoomed', zoom > 1);
    move((dx - u) * scale + u + panX, (dy - v) * scale + v + panY);
  }
  function resize() {
    if (!work) return;
    const bounds = stage.getBoundingClientRect();
    if (box && bounds.width === box.width && bounds.height === box.height && bounds.top === box.top && bounds.left === box.left)
      return;
    box = bounds;
    fingers.clear();
    const ratio = work.w / work.h;
    const inset = Math.min(52, Math.min(box.width, box.height) * 0.072);
    width = Math.max(1, Math.min(box.width - inset, (box.height - inset) * ratio));
    height = width / ratio;
    content.style.width = width + 'px';
    content.style.height = height + 'px';
    enlarge(1);
  }
  const observer = new ResizeObserver(resize);
  function close() {
    if (!work) return;
    rotary?.dispose();
    rotary = null;
    work = null;
    box = null;
    ++revision;
    fingers.clear();
    observer.disconnect();
    dialog.close();
    content.replaceChildren();
    onActive(false);
  }
  function open(p) {
    if (work) return;
    const current = ++revision;
    work = p;
    heading.textContent = p.title;
    credit.textContent = p.artist + ' · ' + p.date;
    note.textContent = p.medium + ' · ' + (p.source || 'UMMA');
    stage.classList.toggle('rotary', !!p.paint);
    if (p.paint) {
      const canvas = document.createElement('canvas');
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', p.title);
      content.replaceChildren(canvas);
      rotary = turntable(p, canvas);
      note.textContent += ' · Drag to rotate';
    } else loadPrint(p, current);
    onActive(true);
    dialog.showModal();
    resize();
    observer.observe(stage);
  }
  function loadPrint(p, current) {
    const img = new Image();
    img.alt = p.title;
    img.draggable = false;
    img.decoding = 'async';
    img.onload = () => {
      if (current === revision) content.replaceChildren(img);
    };
    const preview = document.createElement('canvas');
    preview.setAttribute('aria-hidden', 'true');
    content.replaceChildren(preview);
    let missed = false;
    img.onerror = () => {
      if (current === revision && missed) content.textContent = 'Image unavailable';
    };
    img.src = artPath + p.id + '.webp';
    preparePrints().then((sheet) => {
      if (current !== revision || !preview.isConnected) return;
      if (!sheet?.image) {
        missed = true;
        if (img.complete && !img.naturalWidth) content.textContent = 'Image unavailable';
        return;
      }
      const image = sheet.image;
      const [u, v, w, h] = p.rect;
      preview.width = Math.round(w * image.width);
      preview.height = Math.round(h * image.height);
      preview
        .getContext('2d')
        .drawImage(
          image,
          u * image.width,
          v * image.height,
          w * image.width,
          h * image.height,
          0,
          0,
          preview.width,
          preview.height
        );
    });
  }

  function drag(u, v) {
    if (rotary && zoom === 1) rotary.turn((u / width) * 0.43);
    else move(dx + u, dy + v);
  }
  listen(dialog, 'cancel', (e) => {
    e.preventDefault();
    close();
  });
  listen(exit, 'click', close);
  listen(fit, 'click', () => enlarge(1));
  listen(minus, 'click', () => enlarge(zoom / 1.5));
  listen(plus, 'click', () => enlarge(zoom * 1.5));
  // A HUD button blurs after a mouse click. The next key can then target
  // the document body, even with a modal open. Intercept it before the
  // game's movement, map and travel shortcuts.
  listen(
    window,
    'keydown',
    (e) => {
      if (!work) return;
      e.stopImmediatePropagation();
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      switch (e.code) {
        case 'Escape':
        case 'KeyF':
          if (!e.repeat) close();
          break;
        case 'Equal':
        case 'NumpadAdd':
          enlarge(zoom * 1.25);
          break;
        case 'Minus':
        case 'NumpadSubtract':
          enlarge(zoom / 1.25);
          break;
        case 'Digit0':
        case 'Numpad0':
          enlarge(1);
          break;
        case 'ArrowLeft':
          drag(60, 0);
          break;
        case 'ArrowRight':
          drag(-60, 0);
          break;
        case 'ArrowUp':
          move(dx, dy + 60);
          break;
        case 'ArrowDown':
          move(dx, dy - 60);
          break;
        default:
          return;
      }
      e.preventDefault();
    },
    true
  );
  const local = (e) => ({ x: e.clientX - box.x - box.width / 2, y: e.clientY - box.y - box.height / 2 });
  listen(stage, 'wheel', (e) => {
    e.preventDefault();
    const { x, y } = local(e);
    const wheel = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? box.height : 1);
    enlarge(zoom * Math.exp(-wheel * 0.0025), x, y);
  });
  listen(stage, 'dblclick', (e) => {
    const { x, y } = local(e);
    enlarge(zoom > 1 ? 1 : 2.4, x, y);
  });
  listen(stage, 'pointerdown', (e) => {
    if (e.button || fingers.size >= 2) return;
    stage.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, local(e));
  });
  listen(stage, 'lostpointercapture', (e) => fingers.delete(e.pointerId));
  listen(stage, 'pointermove', (e) => {
    const prev = fingers.get(e.pointerId);
    if (!prev) return;
    const pt = local(e);
    const u = pt.x - prev.x,
      v = pt.y - prev.y;
    if (fingers.size === 1) drag(u, v);
    else {
      for (const other of fingers.values())
        if (other !== prev) {
          const distance = (a) => Math.max(12, Math.hypot(a.x - other.x, a.y - other.y));
          enlarge((zoom * distance(pt)) / distance(prev), (other.x + prev.x) / 2, (other.y + prev.y) / 2, u / 2, v / 2);
        }
    }
    fingers.set(e.pointerId, pt);
  });

  return {
    open,
    close,
    get active() {
      return !!work;
    },
    gamepad(input, dt) {
      if (input.mark) return close();
      if (input.go) return enlarge(zoom > 1 ? 1 : 2.4);
      const { x, y } = input.pan.x || input.pan.y ? input.pan : input.move;
      if (x || y || input.zoom) {
        const step = Math.min(dt, 0.06);
        if (!input.zoom && rotary && zoom === 1) return rotary.turn(-x * step * 0.26);
        enlarge(zoom * Math.exp(step * input.zoom * 1.86), 0, 0, -x * step * box.width, -y * step * box.height);
      }
    },
    dispose() {
      close();
      events.abort();
      observer.disconnect();
    }
  };
}
