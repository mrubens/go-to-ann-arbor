import { BUTTON } from '../lamp-game.js';
import { base64 } from './recorder.js';
import { formats as ratios, photoLayout, photoDate, printPhoto } from './photo-print.js';

const markup = `
  <header>
    <button class="photo-exit" type="button" aria-label="Back to the game" title="Back to the game [Esc]" autofocus>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6"/></svg>
    </button>
    <div class="photo-kind" role="group" aria-label="Format">
      <button type="button" aria-pressed="true">Photo</button>
      <button type="button" aria-pressed="false">Postcard</button>
    </div>
    <div class="photo-actions">
      <button class="photo-share" type="button" title="Share" aria-label="Share" hidden>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V2m-4 4 4-4 4 4M8 10H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-3"/></svg>
      </button>
      <button class="photo-save" type="button" disabled>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>Save
      </button>
    </div>
  </header>
  <div class="photo-stage">
    <canvas role="img" aria-label="Photo preview"></canvas>
    <div class="photo-status" role="status"></div>
  </div>
  <footer>
    <button class="photo-edit" type="button" hidden aria-label="Edit postcard title" title="Edit postcard title">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l4 4M4 20l5-1 12-12-4-4L5 15z"/></svg>
      <span>Title</span>
    </button>
    <div class="photo-sizes" role="group" aria-label="Crop">
      ${ratios.map((r, i) => `<button type="button" aria-pressed="${i === 0}">${r.name}</button>`).join('')}
    </div>
    <div class="photo-dim"></div>
    <form class="photo-title" hidden>
      <input aria-label="Postcard title" enterkeyhint="done" maxlength="52" autocomplete="off" spellcheck="false">
      <button type="submit">Done</button>
    </form>
  </footer>`;

function download(file) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(file);
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function canShare(file) {
  try {
    return navigator.share && navigator.canShare?.({ files: [file] });
  } catch {
    return false;
  }
}

export { captureFrame } from './photo-print.js';

// Only mount this dialog while reviewing a shot. Both preview and final
// JPEG come from one canvas. Resizing the window never retakes the photo.
export function reviewPhoto(frame, label, day, onClose) {
  const root = document.createElement('dialog');
  root.id = 'photo-review';
  root.setAttribute('aria-label', 'Review photo');
  root.innerHTML = markup;
  const q = (sel) => root.querySelector(sel);
  const canvas = q('canvas'),
    exit = q('.photo-exit'),
    status = q('.photo-status');
  const save = q('.photo-save'),
    share = q('.photo-share'),
    size = q('.photo-dim');
  const formats = [...root.querySelectorAll('.photo-kind button')];
  const crops = [...root.querySelectorAll('.photo-sizes button')];
  const date = photoDate(day);
  const edit = q('.photo-edit'),
    form = q('.photo-title'),
    title = q('.photo-title input');
  title.placeholder = label;
  const name = () => title.value.trim().replace(/\s+/g, ' ') || label;
  let previousTitle = '';
  const abort = new AbortController();
  let card = false,
    aspect = 0,
    x = 0.5,
    y = 0.5,
    drag = null,
    box,
    scale;
  let revision = 0,
    raf = 0,
    timer = 0,
    notice = 0,
    file,
    busy = false,
    previous = null;
  function close() {
    if (abort.signal.aborted) return;
    abort.abort();
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    clearTimeout(notice);
    revision++;
    root.close();
    root.remove();
    canvas.width = frame.width = 1;
    file = null;
    onClose();
  }
  function say(message) {
    if (abort.signal.aborted) return;
    clearTimeout(notice);
    status.textContent = message;
    if (message)
      notice = setTimeout(() => {
        status.textContent = '';
      }, 3000);
  }
  function actions() {
    save.disabled = share.disabled = !file || busy;
  }
  function failed() {
    say('Couldn’t prepare this photo. Try a different crop.');
  }
  function encode() {
    const id = revision;
    try {
      canvas.toBlob(
        (blob) => {
          if (id !== revision) return;
          if (!blob || !blob.size) return failed();
          const kind = card ? 'postcard' : 'photo';
          file = new File([blob], 'Ann Arbor ' + kind + ' ' + date + '.jpg', { type: blob.type });
          share.hidden = !canShare(file);
          actions();
        },
        'image/jpeg',
        0.955
      );
    } catch {
      failed();
    }
  }
  function draw() {
    raf = 0;
    const layout = photoLayout(frame, aspect, card, x, y);
    box = layout.box;
    scale = 1 - (layout.margin * 2) / layout.across;
    printPhoto(canvas, frame, layout, name(), date);
    const move = box.w < frame.width || box.h < frame.height;
    canvas.classList.toggle('movable', move);
    canvas.tabIndex = move ? 0 : -1;
    canvas.setAttribute(
      'aria-label',
      (card ? 'Postcard' : 'Photo') + ' of ' + (card ? name() : label) + (move ? '. Use arrow keys to move the crop.' : '')
    );
    size.textContent = canvas.width + ' × ' + canvas.height;
    timer = setTimeout(encode, drag ? 150 : 0);
  }
  function redraw() {
    revision++;
    clearTimeout(timer);
    file = null;
    actions();
    if (!raf) raf = requestAnimationFrame(draw);
  }
  function select(list, index) {
    for (let i = 0; i < list.length; i++) list[i].setAttribute('aria-pressed', String(i === index));
  }
  function editing(on) {
    form.hidden = !on;
    form.closest('footer').classList.toggle('editing', on);
    if (on) {
      previousTitle = title.value;
      title.value = name();
      title.focus();
      title.select();
      say('');
    } else {
      title.blur();
      if (card) edit.focus();
    }
  }
  edit.onclick = () => editing(true);
  form.onsubmit = (e) => {
    e.preventDefault();
    editing(false);
  };
  title.oninput = redraw;
  formats.forEach((button, i) => {
    button.onclick = () => {
      if (card === !!i) return;
      if (!form.hidden) editing(false);
      card = !!i;
      edit.hidden = !card;
      select(formats, i);
      say('');
      redraw();
    };
  });
  crops.forEach((button, i) => {
    button.onclick = () => {
      aspect = i;
      x = y = 0.5;
      select(crops, i);
      redraw();
      say(i ? 'Drag to reframe' : '');
    };
  });
  const unit = (v) => Math.max(0, Math.min(v, 1));
  canvas.onpointerdown = (e) => {
    if (drag || e.button !== 0 || !aspect || !form.hidden) return;
    canvas.setPointerCapture(e.pointerId);
    say('');
    drag = { id: e.pointerId, left: e.clientX, top: e.clientY, x, y };
  };
  canvas.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    const pixels = box.w / (canvas.getBoundingClientRect().width * scale);
    const oldX = x,
      oldY = y;
    if (frame.width > box.w) x = unit(drag.x - ((e.clientX - drag.left) * pixels) / (frame.width - box.w));
    if (frame.height > box.h) y = unit(drag.y - ((e.clientY - drag.top) * pixels) / (frame.height - box.h));
    if (x !== oldX || y !== oldY) redraw();
  };
  canvas.onlostpointercapture = () => {
    drag = null;
  };
  exit.onclick = close;
  root.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  root.onclose = close;
  save.onclick = async () => {
    if (!file || busy) return;
    busy = true;
    actions();
    try {
      if (window.LampNative?.available) {
        const data = await base64(file);
        const result = await window.LampNative.call('savePhoto', { data });
        say(result);
      } else {
        download(file);
        say('Download started');
      }
    } catch {
      say('Couldn’t save. Try again.');
    } finally {
      busy = false;
      actions();
    }
  };
  share.onclick = async () => {
    if (!file || busy) return;
    busy = true;
    actions();
    say('');
    try {
      await navigator.share({ files: [file] });
    } catch (e) {
      if (e.name !== 'AbortError') say('Couldn’t share. Try Save instead.');
    } finally {
      busy = false;
      actions();
    }
  };
  function pan(dx, dy) {
    if (!aspect || (!dx && !dy) || !form.hidden) return;
    const xi = frame.width > box.w ? unit(x + dx) : x;
    const yi = frame.height > box.h ? unit(y + dy) : y;
    if (x === xi && y === yi) return;
    x = xi;
    y = yi;
    say('');
    redraw();
  }
  window.addEventListener(
    'keydown',
    (e) => {
      e.stopImmediatePropagation();
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!form.hidden) {
        if (e.code === 'Escape') {
          e.preventDefault();
          title.value = previousTitle;
          editing(false);
          redraw();
        }
        return;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
      if (e.code.startsWith('Arrow') && aspect) {
        e.preventDefault();
        pan(
          (Number(e.code === 'ArrowRight') - Number(e.code === 'ArrowLeft')) * 0.06,
          (Number(e.code === 'ArrowDown') - Number(e.code === 'ArrowUp')) * 0.06
        );
      }
    },
    { capture: true, signal: abort.signal }
  );
  // Let go of a held O to lower the binoculars behind the review.
  window.addEventListener(
    'keyup',
    (e) => {
      if (e.code !== 'KeyO') e.stopImmediatePropagation();
    },
    { capture: true, signal: abort.signal }
  );
  function pad(bits) {
    const pressed = previous === null ? 0 : bits & ~previous;
    previous = bits;
    if (!pressed) return;
    if (!form.hidden) {
      if (pressed & (BUTTON.A | BUTTON.B)) editing(false);
      return;
    }
    if (pressed & (BUTTON.B | BUTTON.MENU | BUTTON.VIEW)) return close();
    if (pressed & BUTTON.A) save.click();
    if (pressed & BUTTON.X) formats[Number(!card)].click();
    if (pressed & BUTTON.Y) crops[(aspect + 1) % ratios.length].click();
    pan((!!(pressed & BUTTON.RIGHT) - !!(pressed & BUTTON.LEFT)) * 0.1, (!!(pressed & BUTTON.DOWN) - !!(pressed & BUTTON.UP)) * 0.1);
  }
  try {
    document.body.append(root);
    root.showModal();
    draw();
  } catch (e) {
    close();
    throw e;
  }
  return { close, pad };
}
