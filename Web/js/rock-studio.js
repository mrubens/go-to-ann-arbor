import * as THREE from 'three/webgpu';
import { BUTTON, input } from '../lamp-game.js';
import { ROCK } from './rock-surface.js';
import { PAINT, BRUSH } from './rock-paint.js';

const stage = `
  <div class="rk-field"></div>
  <div class="rk-cursor" hidden></div>
  <header>
    <div class="rk-name">The Rock<span>Hill &amp; Washtenaw</span></div>
    <div class="rk-tools">
      <button aria-label="Undo" title="Undo [Z]" data-action="undo">
        <svg viewBox="0 0 24 24"><path d="M10 4L4 10l6 6M4 10h10q6 0 6 6v3"/></svg>
      </button>
      <button aria-label="Redo" title="Redo [Y]" data-action="redo">
        <svg viewBox="0 0 24 24"><path d="M14 4l6 6-6 6M20 10H10q-6 0-6 6v3"/></svg>
      </button>
      <button aria-label="Take a photo" title="Take a photo [J]" data-action="photo">
        <svg viewBox="0 0 24 24"><use href="#i-shutter"/></svg>
      </button>
      <button data-action="done" title="Back to the game [F]">Done</button>
    </div>
  </header>
  <button class="rk-turn rk-left" data-action="left" aria-label="Move left around the Rock" title="Move left [A]">
    <svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>
  </button>
  <button class="rk-turn rk-right" data-action="right" aria-label="Move right around the Rock" title="Move right [D]">
    <svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>
  </button>
  <footer>
    <span class="rk-message" role="status"></span>
    <div class="rk-strip">
      <div role="group" class="rk-inks" aria-label="Paint color">
        ${PAINT.map(([label, hex], i) => `<button aria-label="${label}" title="${label} [${i + 1}]" data-ink="${i}"><i style="background:${hex}"></i></button>`).join('')}
      </div>
      <div class="rk-extras">
        <div role="group" class="rk-width" aria-label="Brush size">
          ${['Fine', 'Medium', 'Wide'].map((label, i) => `<button aria-label="${label} brush" title="${label} brush" data-tip="${i}"><i style="width:${[6, 13, 23][i]}px"></i></button>`).join('')}
        </div>
        <button class="rk-fill" data-action="coat" title="Paint the whole rock with this color [C]">
          <svg viewBox="0 0 24 24"><path d="M2.4 13l9.4-9.4 8.3 8.4-9.4 9.4zM4 12h16M6 2l7.5 7.5M19.5 15.2c-3.5 4.7-1.9 6.5 0 6.5s3.6-1.8 0-6.5z"/></svg>
          New coat
        </button>
      </div>
    </div>
    <span class="rk-help"></span>
  </footer>`;

const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const wrap = (x, n) => (x + n) % n;
const dead = (n) => (Math.abs(n) > 0.16 ? n : 0);

// This editor looks into the live city. The pointer is a ray into the stone,
// and moving around it changes only the camera, never the drawing.
export function openRockStudio(site, cm, cs, photo, onClose) {
  const { layers, rock, ground } = site;
  const p = cm.entities.person,
    cam = cs.camera;
  const root = document.createElement('dialog');
  root.id = 'rock-studio';
  root.setAttribute('aria-label', 'Paint The Rock');
  root.innerHTML = stage;
  const q = (s) => root.querySelector(s);
  const field = q('.rk-field'),
    cursor = q('.rk-cursor'),
    message = q('.rk-message'),
    help = q('.rk-help');
  const palette = [...root.querySelectorAll('[data-ink]')],
    brushes = [...root.querySelectorAll('[data-tip]')];
  const controller = new AbortController(),
    { signal } = controller;
  const ray = new THREE.Raycaster(),
    pos = new THREE.Vector2(),
    keys = new Set();
  const header = q('header'),
    footer = q('footer');
  let ink = 2,
    tip = 1;
  let lastPad = null,
    lastHeld = false,
    drag = null;
  let yaw = Math.atan2(p.position.x - ROCK.x, p.position.z - ROCK.z);
  let target = yaw,
    elevation = 0.145;
  let x = innerWidth / 2,
    y = innerHeight / 2;
  let width = innerWidth,
    height = innerHeight,
    top = 68,
    bottom = 107;
  let lastSave = -Infinity,
    note = 0,
    closing = false;
  let idle = 0;
  function layout() {
    const rect = field.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    top = header.getBoundingClientRect().bottom + 8;
    bottom = height - q('.rk-strip').getBoundingClientRect().top + 10;
    x = width / 2;
    y = height / 2;
  }
  // Project sample points from the real geometry into camera space to
  // frame the stone, keeping both edges of the painting clear of the UI.
  const verts = rock.geometry.attributes.position;
  function view(dt, eye, look) {
    const turn = 1 - Math.exp(-12 * dt);
    yaw += (target - yaw) * turn;
    const a = yaw - ROCK.yaw,
      u = Math.cos(a),
      v = Math.sin(a),
      s = Math.sin(elevation),
      c = Math.cos(elevation);
    const portrait = height > width && width <= 710;
    const center = 0.89,
      tan = Math.tan((cam.fov * Math.PI) / 360);
    const tx = tan * cam.aspect * Math.max(0.55, 1 - (portrait ? 26 : 116) / width);
    const high = tan * Math.max(0.24, 1 - (2 * top) / height),
      low = tan * Math.max(0.19, 1 - (2 * bottom) / height);
    let dist = 2.05;
    for (let i = 0; i < verts.count; i += 11) {
      const X = verts.getX(i),
        Z = verts.getZ(i),
        Y = verts.getY(i) - center;
      const front = v * X + u * Z,
        depth = s * Y + c * front,
        lift = c * Y - s * front;
      dist = Math.max(dist, depth + Math.abs(u * X - v * Z) / tx, depth + (lift > 0 ? lift / high : -lift / low));
    }
    dist *= 1.025;
    eye.set(ROCK.x + Math.sin(yaw) * c * dist, ground + center + s * dist, ROCK.z + Math.cos(yaw) * c * dist);
    look.set(ROCK.x, ground + center, ROCK.z);
    return 'cut';
  }
  const action = (k) => q('[data-action="' + k + '"]');
  function controls() {
    palette.forEach((a, i) => a.setAttribute('aria-pressed', String(i === ink)));
    brushes.forEach((a, i) => a.setAttribute('aria-pressed', String(i === tip)));
    action('undo').disabled = !layers.history.length;
    action('redo').disabled = !layers.redoStack.length;
    root.style.setProperty('--rk-ink', PAINT[ink][1]);
  }
  function say(text) {
    message.textContent = text;
    clearTimeout(note);
    note = setTimeout(() => {
      message.textContent = '';
    }, 2600);
  }
  function end() {
    if (layers.line) {
      layers.end();
      controls();
      idle = 0.55;
    }
    if (drag && field.hasPointerCapture(drag.id)) field.releasePointerCapture(drag.id);
    drag = null;
  }
  function clear() {
    end();
    keys.clear();
    lastPad = null;
    lastHeld = false;
  }
  function save() {
    idle = 0;
    if (!layers.store() && performance.now() - lastSave > 5000) {
      lastSave = performance.now();
      say('Paint will last for this visit');
    }
  }
  function close() {
    if (closing) return;
    closing = true;
    clear();
    const stored = layers.store();
    clearTimeout(note);
    controller.abort();
    if (cs.override === view) cs.override = null;
    cs.followEntity = null;
    cm.observing = false;
    document.body.classList.remove('painting-rock');
    root.close();
    root.remove();
    onClose(stored);
  }
  function choose(i, s) {
    end();
    ink = wrap(i, PAINT.length);
    tip = wrap(s, BRUSH.length);
    controls();
    if (!cursor.hidden) aim(false);
  }
  function command(name) {
    end();
    switch (name) {
      case 'left':
        target -= Math.PI / 4;
        break;
      case 'right':
        target += Math.PI / 4;
        break;
      case 'undo':
        layers.undo();
        idle = 0.35;
        break;
      case 'redo':
        layers.redo();
        idle = 0.35;
        break;
      case 'coat':
        layers.coat(ink);
        idle = 0.55;
        break;
      case 'done':
        close();
        return;
      case 'photo':
        clear();
        save();
        photo();
        return;
    }
    controls();
  }
  function aim(paint) {
    if (locked()) return false;
    pos.set((2 * x) / width - 1, 1 - (2 * y) / height);
    cam.updateMatrixWorld();
    ray.setFromCamera(pos, cam);
    const hit = ray.intersectObject(rock, false)[0];
    field.classList.toggle('over-rock', !!hit);
    cursor.hidden = !hit;
    if (!hit) {
      if (paint && layers.line) {
        layers.end();
        controls();
      }
      return false;
    }
    const size = clamp((height * BRUSH[tip]) / (hit.distance * Math.tan((cam.fov * Math.PI) / 360)), 5, 180);
    cursor.style.width = size + 'px';
    cursor.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%,-50%)';
    if (paint) {
      const fresh = !layers.line;
      if (layers.stroke(ink, tip, hit.uv.x, 1 - hit.uv.y) === false) say('No more room. Undo a stroke or start a new coat.');
      if (fresh) controls();
      idle = 0.55;
    }
    return true;
  }
  const locked = () => closing || !width || !height || document.querySelector('#photo-review');
  palette.forEach((b, i) => (b.onclick = () => choose(i, tip)));
  brushes.forEach((b, i) => (b.onclick = () => choose(ink, i)));
  root.querySelectorAll('[data-action]').forEach((b) => (b.onclick = () => command(b.dataset.action)));
  field.oncontextmenu = (e) => e.preventDefault();
  field.onpointerdown = (e) => {
    if (drag || locked() || (e.button !== 0 && e.button !== 2)) return;
    e.preventDefault();
    field.setPointerCapture(e.pointerId);
    x = e.clientX;
    y = e.clientY;
    const orbit = e.button === 2 || !aim(true);
    drag = { id: e.pointerId, orbit };
  };
  field.onpointermove = (e) => {
    if (locked() || (drag && drag.id !== e.pointerId)) return;
    if (drag?.orbit) {
      target += ((x - e.clientX) * 4) / width;
      elevation = clamp(elevation + (e.clientY - y) / height, 0.045, 0.68);
      cursor.hidden = true;
    }
    x = e.clientX;
    y = e.clientY;
    if (!drag?.orbit) aim(!!drag);
  };
  field.onpointerleave = () => {
    if (!drag) cursor.hidden = true;
  };
  field.onlostpointercapture = end;
  field.onpointercancel = end;
  field.onpointerup = (e) => {
    if (drag?.id === e.pointerId) end();
    if (e.pointerType === 'touch') cursor.hidden = true;
  };
  root.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  root.onclose = close;

  function hints(kind) {
    help.textContent =
      kind === 'controller'
        ? 'Left stick aim  ·  A paint  ·  LB / RB color  ·  ↑ / ↓ size  ·  X undo  ·  R3 new coat  ·  B done'
        : kind === 'touch'
          ? 'Drag on the rock to paint. Swipe the background to turn.'
          : 'Drag to paint  ·  1–8 color  ·  [ ] size  ·  A D turn  ·  J photo';
  }
  const capture = { capture: true, signal };
  window.addEventListener(
    'keydown',
    (e) => {
      if (locked()) return;
      e.stopImmediatePropagation();
      const k = e.code;
      if (k === 'Tab' || k === 'Enter' || e.altKey || ((e.metaKey || e.ctrlKey) && k !== 'KeyZ' && k !== 'KeyY')) return;
      e.preventDefault();
      if (e.repeat) return;
      keys.add(k);
      const number = Number(k.slice(5));
      if (k.startsWith('Digit') && number >= 1 && number <= PAINT.length) choose(number - 1, tip);
      switch (k) {
        case 'Escape':
        case 'KeyF':
          close();
          break;
        case 'KeyJ':
          command('photo');
          break;
        case 'KeyZ':
          command(e.shiftKey ? 'redo' : 'undo');
          break;
        case 'KeyY':
          command('redo');
          break;
        case 'BracketLeft':
          choose(ink, tip - 1);
          break;
        case 'BracketRight':
          choose(ink, tip + 1);
          break;
        case 'KeyC':
          command('coat');
          break;
        case 'Space':
          if (!drag) {
            aim(true);
            lastHeld = true;
          }
          break;
      }
    },
    capture
  );
  // Let go of any movement keys held on the way in, including in Lamp.
  window.addEventListener(
    'keyup',
    (e) => {
      if (!keys.delete(e.code)) return;
      if (e.code === 'Space' && !drag) {
        end();
        lastHeld = false;
      }
      e.stopImmediatePropagation();
    },
    capture
  );
  window.addEventListener(
    'resize',
    () => {
      clear();
      layout();
      cursor.hidden = true;
    },
    { signal }
  );
  window.addEventListener(
    'blur',
    () => {
      clear();
      save();
    },
    { signal }
  );
  window.addEventListener('pagehide', save, { signal });
  const held = (k) => Number(keys.has(k));
  let kind = input().kind,
    ignore = 0;
  function step(dt, pad) {
    if (closing) return;
    if (cm.activeMode !== 'person' || p.fallen || !site.near(p.position) || cs.override !== view) return close();
    if (idle > 0 && !layers.line && (idle -= dt) <= 0) save();
    const now = input().kind;
    if (now !== kind) hints((kind = now));
    const buttons = pad?.down || 0;
    if (lastPad === null) ignore = buttons;
    ignore &= buttons;
    const down = buttons & ~ignore,
      pressed = down & ~lastPad;
    lastPad = down;
    if (pressed & (BUTTON.B | BUTTON.MENU)) return close();
    if (pressed & BUTTON.VIEW) return command('photo');
    if (pressed & BUTTON.X) command('undo');
    if (pressed & BUTTON.Y) command('redo');
    if (pressed & BUTTON.RSTICK) command('coat');
    if (pressed & BUTTON.LB) choose(ink - 1, tip);
    if (pressed & BUTTON.RB) choose(ink + 1, tip);
    if (pressed & BUTTON.UP) choose(ink, tip + 1);
    if (pressed & BUTTON.DOWN) choose(ink, tip - 1);
    if (pressed & BUTTON.LEFT) command('left');
    if (pressed & BUTTON.RIGHT) command('right');
    if (drag) return;
    const ax = dead(pad?.lx) + held('ArrowRight') - held('ArrowLeft');
    const ay = -dead(pad?.ly) + held('ArrowDown') - held('ArrowUp');
    const turn = dead(pad?.rx) + held('KeyD') - held('KeyA');
    const lift = dead(pad?.ry);
    const painting = !!(down & BUTTON.A) || keys.has('Space');
    if (lastHeld && !painting) end();
    lastHeld = painting;
    target += turn * dt * 1.65;
    elevation = clamp(elevation + lift * dt * 0.7, 0.045, 0.68);
    if (ax || ay || painting || (!cursor.hidden && (turn || lift || Math.abs(yaw - target) > 0.002))) {
      const scale = dt * Math.min(width, height) * (painting ? 0.41 : 0.78);
      x = clamp(x + ax * scale, 0, width);
      y = clamp(y + ay * scale, 0, height);
      aim(painting);
    }
  }

  document.body.append(root);
  root.showModal();
  document.body.classList.add('painting-rock');
  controls();
  hints(kind);
  layout();
  cs.override = view;
  cm.observing = true;
  return { step, close };
}
