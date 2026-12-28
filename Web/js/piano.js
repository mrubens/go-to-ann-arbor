import { Vector3 } from 'three/webgpu';
import { CENTRE, FLOOR, STAGE } from './hill-site.js';
import { BACK, WIDTH, keys, octaves } from './piano-keys.js';
import { pianoSound } from './piano-sound.js';

export function createPiano(onActive, audio, cameras) {
  const root = document.getElementById('piano');
  const el = (s) => root.querySelector(s);
  const rack = el('.piano-keys'),
    pedal = el('.pedal'),
    soft = el('.soft'),
    mute = el('.piano-sound');
  const lower = el('.lower'),
    higher = el('.higher'),
    register = el('.range span');
  const events = new AbortController();
  const listen = (target, type, handler, capture = false) =>
    target.addEventListener(type, handler, { capture, signal: events.signal });
  const piano = pianoSound(audio);
  const pos = new Vector3();
  const fingers = new Map(),
    bindings = new Map(),
    shifts = new Set();
  let action,
    zones,
    octave = 4,
    centre,
    aspect,
    selection,
    repeat;
  let latched = false,
    space = false,
    quiet = false,
    syncPad = false;

  function soundLabel() {
    mute.disabled = !audio.supported;
    const on = audio.supported && audio.enabled;
    mute.setAttribute('aria-label', !audio.supported ? 'Sound unavailable' : on ? 'Mute sound' : 'Enable sound');
    mute.querySelector('use').setAttribute('href', on ? '#i-sound' : '#i-sound-off');
  }
  function toggleSound() {
    if (!audio.supported) return;
    if (audio.enabled) piano.stop(0.01);
    audio.setEnabled(!audio.enabled);
    soundLabel();
    if (audio.enabled) warm();
  }
  function pedals() {
    pedal.setAttribute('aria-pressed', latched || space);
    soft.setAttribute('aria-pressed', quiet || shifts.size > 0);
    piano.sustain(latched || space);
  }

  // Track each physical key and pointer separately. Two fingers can
  // share a note and lifting one must not damp the other.
  function lift(id) {
    const key = fingers.get(id);
    if (!key) return;
    fingers.delete(id);
    for (const other of fingers.values()) if (other === key) return;
    action.up(key);
    piano.lift(key.pitch);
  }
  function play(id, key, force = 1) {
    if (!action || fingers.get(id) === key) return;
    lift(id);
    if (!key) return;
    let held = false;
    for (const other of fingers.values()) if (other === key) held = true;
    fingers.set(id, key);
    if (held) return;
    action.down(key);
    piano.strike(key.pitch, (quiet || shifts.size ? 0.57 : 1) * force);
  }
  function releaseAll() {
    if (!action) return;
    fingers.clear();
    shifts.clear();
    space = latched = quiet = false;
    piano.stop(0.012);
    pedals();
    action.reset();
    for (const zone of zones) paint(zone.key, 0);
  }
  function warm() {
    piano.warm();
    pedals();
  }
  function select(index) {
    if (index < 0 || index >= octaves[octave].controls.length) return;
    selection = index;
    const selected = octaves[octave].controls[index].key;
    for (const z of zones) z.button.classList.toggle('selected', z.key === selected);
  }
  function bank(n) {
    const stop = octaves[n];
    if (!stop) return;
    for (const finger of fingers.keys()) lift(finger);
    octave = n;
    lower.disabled = !octaves[n - 1];
    higher.disabled = !octaves[n + 1];
    register.textContent = stop.label;
    bindings.clear();
    for (const { key, button, cap } of zones) {
      const shortcut = stop.controls.find((c) => c.key === key);
      button.tabIndex = shortcut ? 0 : -1;
      button.classList.toggle('mapped', !!shortcut);
      cap.dataset.letter = shortcut?.letter || key.name;
      if (shortcut) {
        bindings.set('Key' + shortcut.letter, key);
        button.setAttribute('aria-keyshortcuts', shortcut.letter);
      } else button.removeAttribute('aria-keyshortcuts');
    }
    select(0);
    warm();
  }

  // Transparent hit areas track the real key faces. The nearer end
  // appears wider in perspective. Black keys are on top of naturals,
  // with a little extra width for a fingertip.
  function layout(camera) {
    const project = (x, y, z) => pos.set(CENTRE + x, FLOOR + y, z).project(camera);
    for (const { key, button, cap } of zones) {
      const { front, top, z, black } = key;
      const half = WIDTH * (black ? 0.335 : 0.5);
      const left = (project(front, top, z - half).x + 1) * 50;
      const bottom = (1 - pos.y) * 50;
      const right = (project(front, top, z + half).x + 1) * 50;
      const farLeft = (project(BACK, top, z - half).x + 1) * 50;
      const y = (1 - pos.y) * 50;
      const farRight = (project(BACK, top, z + half).x + 1) * 50;
      const l = Math.min(left, farLeft),
        r = Math.max(right, farRight),
        w = r - l;
      button.hidden = r < 0 || l > 100;
      if (button.hidden) continue;
      const style = button.style;
      style.left = l + '%';
      style.top = y + '%';
      style.width = w + '%';
      style.height = bottom - y + '%';
      const edge = (x) => ((x - l) * 100) / w + '%';
      style.clipPath = 'polygon(' + edge(farLeft) + ' 0,' + edge(farRight) + ' 0,' + edge(right) + ' 100%,' + edge(left) + ' 100%)';
      const tip = project(front + (black ? 0.021 : 0.03), top, z);
      cap.style.left = edge((tip.x + 1) * 50);
      cap.style.top = (((1 - tip.y) * 50 - y) * 100) / (bottom - y) + '%';
    }
  }
  function paint(key, depth) {
    const zone = zones[key.id];
    zone.button.classList.toggle('pressed', depth > 0.045);
    zone.cap.style.marginTop = depth * (key.black ? 4 : 3) + '%';
  }
  function aim(dt) {
    if (!action) return;
    const camera = cameras.camera,
      target = octaves[octave].z;
    const pan = target !== centre;
    centre += (target - centre) * (1 - Math.exp(-dt * 24));
    if (Math.abs(centre - target) < 0.0001) centre = target;
    const x = CENTRE - 4.67,
      y = FLOOR + STAGE + 0.748;
    camera.position.set(x - 0.33, y + 0.56, centre);
    camera.lookAt(x, y, centre);
    camera.fov = (Math.atan((Math.max(0.3, 0.25 / camera.aspect) * 0.5) / Math.hypot(0.33, 0.56)) * 360) / Math.PI;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    if (aspect !== camera.aspect || pan) layout(camera);
    aspect = camera.aspect;
    action.step(dt, paint);
  }
  function open(keysAction) {
    if (!keysAction || action) return;
    action = keysAction;
    onActive(true);
    zones = keys.map((key) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', key.note);
      button.dataset.key = key.id;
      button.className = key.black ? 'black' : 'white';
      const cap = document.createElement('span');
      cap.dataset.note = key.name === 'C' ? key.note : key.name;
      button.appendChild(cap);
      return { key, button, cap };
    });
    rack.replaceChildren(...zones.map((z) => z.button));
    soundLabel();
    bank(octave);
    centre = octaves[octave].z;
    aspect = repeat = 0;
    syncPad = false;
    document.body.classList.add('playing-piano');
    root.showModal();
    aim(0);
  }
  function close() {
    if (!action) return;
    releaseAll();
    piano.dispose();
    action = null;
    zones = null;
    rack.replaceChildren();
    root.close();
    document.body.classList.remove('playing-piano');
    cameras.projectFov();
    onActive(false);
  }

  listen(el('.piano-exit'), 'click', close);
  listen(mute, 'click', toggleSound);
  listen(lower, 'click', () => bank(octave - 1));
  listen(higher, 'click', () => bank(octave + 1));
  listen(pedal, 'click', () => {
    latched = !latched;
    pedals();
  });
  function toggleSoft() {
    quiet = !quiet;
    pedals();
  }
  listen(soft, 'click', toggleSoft);
  listen(root, 'cancel', (e) => {
    e.preventDefault();
    close();
  });
  listen(window, 'blur', releaseAll);
  // Lamp keeps a virtual first pad even when a physical pad leaves.
  // A button held to wake a controller must not strike a note.
  function changePad() {
    if (!action) return;
    lift('pad');
    repeat = 0;
    syncPad = true;
  }
  listen(window, 'gamepaddisconnected', changePad);
  listen(window, 'gamepadconnected', changePad);
  listen(document, 'visibilitychange', () => {
    if (document.hidden) releaseAll();
  });
  listen(
    window,
    'keydown',
    (e) => {
      if (!action) return;
      e.stopImmediatePropagation();
      if (e.altKey || e.ctrlKey || e.metaKey || e.code === 'Tab' || e.code === 'Enter') return;
      e.preventDefault();
      if (e.repeat) return;
      const key = bindings.get(e.code);
      if (key) play(e.code, key);
      else if (e.code === 'Escape') close();
      else if (e.code === 'ArrowLeft') bank(octave - 1);
      else if (e.code === 'ArrowRight') bank(octave + 1);
      else if (e.code === 'KeyN') toggleSound();
      else if (e.code === 'Space') {
        space = true;
        pedals();
      } else if (e.key === 'Shift') {
        shifts.add(e.code);
        pedals();
      }
    },
    true
  );
  listen(
    window,
    'keyup',
    (e) => {
      if (!action) return;
      e.stopImmediatePropagation();
      lift(e.code);
      if (e.code === 'Space') {
        space = false;
        pedals();
      }
      if (shifts.delete(e.code)) pedals();
    },
    true
  );
  function touch(e) {
    const button = document.elementFromPoint(e.clientX, e.clientY);
    const key = rack.contains(button) ? keys[button.dataset.key] : undefined;
    play(e.pointerId, key, e.pointerType === 'pen' ? 0.55 + 0.55 * e.pressure : 1);
  }
  listen(rack, 'pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    rack.setPointerCapture(e.pointerId);
    touch(e);
  });
  listen(rack, 'pointermove', (e) => {
    if (rack.hasPointerCapture(e.pointerId)) touch(e);
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(rack, name, (e) => lift(e.pointerId));
  listen(rack, 'click', (e) => {
    if (e.detail || e.target.dataset.key == null) return;
    play('accessible', keys[e.target.dataset.key]);
    lift('accessible');
  });
  return {
    open,
    close,
    aim,
    get active() {
      return !!action;
    },
    gamepad(input, dt) {
      if (input.dy > 0) toggleSoft();
      if (input.mark) return close();
      if (input.clear) {
        latched = !latched;
        pedals();
      }
      if (!input.holding) {
        lift('pad');
        syncPad = false;
      }
      if (input.page) return bank(octave + Math.sign(input.page));
      const x = input.move.x || input.pan.x;
      repeat = Math.max(0, repeat - dt);
      if (Math.abs(x) < 0.48) repeat = 0;
      if (input.dx || (Math.abs(x) > 0.49 && !repeat)) {
        select(selection + (input.dx || Math.sign(x)));
        repeat = 0.19;
      }
      if (input.go && !syncPad) play('pad', octaves[octave].controls[selection].key);
    },
    dispose() {
      close();
      events.abort();
    }
  };
}
