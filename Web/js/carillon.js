// A first-person view of the real cabin mesh. Project the end of each
// baton onto the transparent dialog. The same button handles a pointer,
// a screen reader or its letter on a physical keyboard.
import { Vector3 } from 'three/webgpu';
import { BELFRY, FLOOR, X, Z } from './burton-site.js';
import { batons, stops } from './burton-keys.js';
import { manualBells } from './burton-bells.js';

export function createCarillon(onActive, audio, cameras) {
  const root = document.getElementById('carillon');
  const rack = root.querySelector('.batons');
  const lower = root.querySelector('.lower'),
    higher = root.querySelector('.higher');
  const panel = root.querySelector('.register');
  const sound = root.querySelector('.bells-sound');
  const exit = root.querySelector('.bells-exit');
  const events = new AbortController();
  const listen = (el, n, f, capture = false) => el.addEventListener(n, f, { signal: events.signal, capture });
  const voices = manualBells(audio);
  const point = new Vector3();
  const touches = new Map();
  let action,
    buttons = [],
    zones = [],
    octave = 1,
    selected = 0,
    repeat = 0,
    centre,
    aspect;
  function soundLabel() {
    const on = audio.enabled && audio.supported;
    sound.disabled = !audio.supported;
    sound.setAttribute('aria-label', !audio.supported ? 'Sound unavailable' : on ? 'Mute sound' : 'Enable sound');
    sound.querySelector('use').setAttribute('href', on ? '#i-sound' : '#i-sound-off');
  }
  function toggleSound() {
    if (!audio.supported) return;
    if (audio.enabled) voices.stop(0.009);
    audio.setEnabled(!audio.enabled);
    soundLabel();
  }
  function select(i) {
    buttons[selected]?.element.classList.remove('selected');
    selected = i;
    buttons[i].element.classList.add('selected');
  }
  function hit(i, force = 1) {
    if (!action || !zones[i]) return;
    const { key } = zones[i];
    if (i < buttons.length) select(i);
    action.play(key.id);
    voices.strike(key.pitch, force);
  }
  function bank(n) {
    if (n < 0 || n >= stops.length) return;
    octave = n;
    const { keys } = stops[n];
    lower.disabled = n === 0;
    higher.disabled = n === stops.length - 1;
    panel.textContent = 'Bells ' + (keys[0].id + 1) + ' – ' + (keys.at(-1).id + 1);
    touches.clear();
    buttons = keys.map((key, i) => {
      const element = document.createElement('button');
      const index = key.u - keys[0].u;
      const label = key.low ? 'ASDFGHJK'[index] : 'WERTYUI'[Math.floor(index)];
      element.type = 'button';
      element.dataset.baton = i;
      element.setAttribute('aria-label', 'Bell ' + (key.id + 1) + ' · ' + key.note);
      element.setAttribute('aria-keyshortcuts', label);
      const cap = document.createElement('span');
      cap.dataset.letter = label;
      cap.dataset.note = key.note;
      element.appendChild(cap);
      return { key, code: 'Key' + label, element };
    });
    // A wide screen also shows handles just outside this octave.
    // Let a player strike those without shifting the keyboard focus.
    zones = buttons.slice();
    for (const key of batons) {
      if (keys.includes(key)) continue;
      const element = document.createElement('div');
      element.dataset.baton = zones.length;
      element.setAttribute('aria-hidden', 'true');
      const cap = document.createElement('span');
      cap.dataset.letter = cap.dataset.note = key.note;
      element.appendChild(cap);
      zones.push({ key, element });
    }
    rack.replaceChildren(...zones.map((b) => b.element));
    select(0);
    aspect = 0;
  }
  function layout(camera) {
    aspect = camera.aspect;
    for (const zone of zones) {
      const { key, element } = zone;
      point.set(X + key.x, FLOOR + BELFRY + key.y, Z + key.z).project(camera);
      const px = (zone.px = point.x),
        py = (zone.py = point.y);
      point.set(X + key.x + 0.069, FLOOR + BELFRY + key.y, Z + key.z).project(camera);
      const width = (point.x - px) * 50;
      const visible = Math.abs(px) < 1 + width / 100;
      if (element.hidden === visible) element.hidden = !visible;
      if (!visible) continue;
      // Each tap may land anywhere along the handle. The buttons
      // of adjacent ranks meet halfway up, even after a rotation.
      const h = Math.abs(py) * 50;
      element.style.width = width + '%';
      element.style.height = 'calc(' + h + '% + 26px)';
      element.style.left = (px + 1) * 50 + '%';
      element.style.top = py > 0 ? 'calc(' + (1 - py) * 50 + '% - 26px)' : '50%';
      element.firstChild.style.top = py > 0 ? '26px' : 'calc(100% - 26px)';
    }
  }
  // Follow the moving tip in the same frame as its wooden handle.
  // Hit areas stay still to keep a finger from triggering a neighbour.
  function motion(key, y, z, angle) {
    const zone = zones.find((b) => b.key === key);
    const cap = zone.element.firstChild;
    cap.classList.toggle('pressed', angle > 0.006);
    if (!angle || zone.element.hidden) {
      cap.style.transform = '';
      return;
    }
    point.set(X + key.x, FLOOR + BELFRY + y, Z + z).project(cameras.camera);
    cap.style.transform = 'translate(' + (point.x - zone.px) * 50 + 'vw,' + (zone.py - point.y) * 50 + 'vh)';
  }
  // Look down over the bench. Hold eight natural keys within reach on
  // portrait phones and leave room for both ranks in a wide viewport.
  function aim(dt) {
    if (!action) return;
    const camera = cameras.camera,
      target = stops[octave].x;
    const pan = centre !== target;
    centre += (target - centre) * (1 - Math.exp(-dt * 24));
    if (Math.abs(target - centre) < 0.0003) centre = target;
    camera.position.set(X + centre, FLOOR + BELFRY + 1.52, Z - 2.29);
    camera.lookAt(X + centre, FLOOR + BELFRY + 0.91, Z - 3.073);
    camera.fov = (Math.atan(Math.max(0.268, 0.33 / camera.aspect)) * 360) / Math.PI;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    if (aspect !== camera.aspect || pan) layout(camera);
    action.step(dt, motion);
  }
  function close() {
    if (!action) return;
    action.step(1);
    action = null;
    touches.clear();
    voices.stop();
    root.close();
    document.body.classList.remove('playing-bells');
    cameras.projectFov();
    onActive(false);
  }
  function open(keys) {
    if (!keys || action) return;
    action = keys;
    onActive(true);
    soundLabel();
    bank(octave);
    centre = stops[octave].x;
    repeat = 0;
    document.body.classList.add('playing-bells');
    root.showModal();
    aim(0);
  }
  listen(exit, 'click', close);
  listen(sound, 'click', toggleSound);
  listen(lower, 'click', () => bank(octave - 1));
  listen(higher, 'click', () => bank(octave + 1));
  listen(root, 'cancel', (e) => {
    e.preventDefault();
    close();
  });
  listen(document, 'visibilitychange', () => {
    if (action && document.hidden) voices.stop(0.01);
  });
  listen(
    window,
    'keydown',
    (e) => {
      if (!action) return;
      e.stopImmediatePropagation();
      if (e.altKey || e.ctrlKey || e.metaKey || e.code === 'Tab') return;
      const i = buttons.findIndex((b) => b.code === e.code);
      if (i === -1 && (e.code === 'Space' || e.code === 'Enter')) return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'Escape') close();
      else if (e.code === 'ArrowLeft') bank(octave - 1);
      else if (e.code === 'ArrowRight') bank(octave + 1);
      else if (e.code === 'KeyN') toggleSound();
      else if (i >= 0) hit(i, e.shiftKey ? 0.59 : 1);
    },
    true
  );
  function touch(e) {
    const target = document.elementFromPoint(e.clientX, e.clientY);
    const i = target?.dataset.baton;
    if (i != null && touches.get(e.pointerId) !== i) hit(+i, e.pointerType === 'pen' ? 0.54 + 0.62 * e.pressure : 1);
    touches.set(e.pointerId, i);
  }
  listen(rack, 'pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    rack.setPointerCapture(e.pointerId);
    touch(e);
  });
  listen(rack, 'pointermove', (e) => {
    if (touches.has(e.pointerId)) touch(e);
  });
  listen(rack, 'lostpointercapture', (e) => touches.delete(e.pointerId));
  listen(rack, 'click', (e) => {
    if (!e.detail && e.target.dataset.baton != null) hit(+e.target.dataset.baton);
  });
  return {
    open,
    close,
    aim,
    get active() {
      return !!action;
    },
    gamepad(input, dt) {
      if (input.mark) return close();
      const x = input.move.x || input.pan.x;
      if (input.page) return bank(octave + Math.sign(input.page));
      repeat = Math.max(0, repeat - dt);
      if (Math.abs(x) < 0.48) repeat = 0;
      if (input.dx || (Math.abs(x) > 0.49 && !repeat)) {
        const k = selected + (input.dx || Math.sign(x));
        if (k >= 0 && k < buttons.length) select(k);
        repeat = 0.19;
      }
      if (input.go) hit(selected);
    },
    dispose() {
      close();
      events.abort();
    }
  };
}
