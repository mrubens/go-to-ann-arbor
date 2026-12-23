import { calendarTime, detroitInstant, detroitParts, gameMoment, isoDay, two } from './game-clock.js';
import { calendarWeather } from './calendar-weather.js';
import { sunTimes } from './lighting.js';
import { onThisDay, seasonTips } from './ann-arbor-events.js';
import { XBOX } from './device-tier.js';

const clock = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Detroit', hour: 'numeric', minute: '2-digit' });
const label = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Detroit', month: 'short', day: 'numeric' });
const full = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', dateStyle: 'full' });
const shortTime = ms => clock.format(ms).replace(/\s/g, ' ');
const dayString = ms => new Date(ms).toISOString().slice(0, 10);
const HM = ms => { const p = detroitParts(ms); return two(p.hour) + ':' + two(p.minute); };
const textFor = w => w ? `${w.text} · ${w.tempF}°F · ${w.source}` : 'Weather unavailable · Clear sky';
const byId = id => document.getElementById(id);

export function describeCalendar(timeId, weather, pending) {
  const b = byId('time-calendar'), ms = calendarTime();
  const active = ms != null && timeId === 'now';
  b.classList.toggle('active', active);
  const date = ms == null ? '' : label.format(ms);
  const temp = weather?.tempF != null ? ' · ' + weather.tempF + '°' : '';
  const caption = active ? date + ' · ' + shortTime(ms) + temp : '';
  b.querySelector('.seg-label').textContent = caption;
  const detail = active ? date + ' · ' + shortTime(ms) + ' · ' + (pending ? 'Checking weather' : textFor(weather)) : date;
  b.title = ['Choose date and time in Ann Arbor', detail].filter(Boolean).join(' · ');
  b.setAttribute('aria-label', b.title);
}

// `choose` sets the date and time; `visit` then goes to an event's place.
export function createCalendar(choose, visit) {
  const pop = byId('calendar-popover'), days = byId('cal-days'), input = byId('cal-time');
  const year = byId('cal-year'), month = byId('cal-month'), list = byId('cal-list');
  const status = byId('cal-weather'), apply = byId('cal-apply');
  const min = 1940, max = Math.max(2100, detroitParts().year + 10);
  for (let i = min; i <= max; i++) year.add(new Option(String(i)));
  for (let i = 0; i < 12; i++) {
    const name = new Date(2000, i, 1).toLocaleString('en-US', { month: 'long' });
    month.add(new Option(name, String(i + 1)));
  }
  let date, ms, timer, lookup, result, version = 0, selected;
  const changeTime = () => {
    clearTimeout(timer);
    const ticket = ++version;
    ms = detroitInstant(date, input.value);
    lookup = null;
    result = undefined;
    apply.disabled = ms == null;
    for (const row of list.children) row.classList.toggle('chosen', row.dataset.time === input.value);
    if (ms == null) {
      status.textContent = input.value ? 'Clocks skip this hour in Ann Arbor' : 'Choose a time';
      return;
    }
    status.textContent = 'Checking weather…';
    timer = setTimeout(() => {
      lookup = calendarWeather(ms);
      lookup.then(w => {
        if (version !== ticket) return;
        result = w;
        status.textContent = textFor(w);
      });
    }, 280);
  };

  function pick(ymd, focus = false) {
    const [y, m] = ymd.split('-').map(Number);
    if (y < min || y > max) return;
    date = ymd;
    year.value = String(y); month.value = String(m);
    byId('cal-prev').disabled = y === min && m === 1;
    byId('cal-next').disabled = y === max && m === 12;
    const today = isoDay(detroitParts(Date.now()));
    const start = Date.UTC(y, m - 1, 1), offset = new Date(start).getUTCDay();
    const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
    days.replaceChildren();
    days.setAttribute('aria-label', month.selectedOptions[0].text + ' ' + y);
    for (let i = 0; i < 7 * Math.ceil((count + offset) / 7); i++) {
      const t = start + (i - offset) * 864e5, key = dayString(t);
      const b = document.createElement('button'), events = onThisDay(key);
      b.type = 'button';
      b.textContent = String(+key.slice(8));
      b.dataset.date = key;
      b.disabled = +key.slice(0, 4) < min || +key.slice(0, 4) > max;
      b.classList.toggle('other', i < offset || i >= offset + count);
      if (today === key) b.setAttribute('aria-current', 'date');
      b.tabIndex = key === date ? 0 : -1;
      b.setAttribute('aria-pressed', String(key === date));
      b.setAttribute('aria-label', [full.format(t), ...events.map(e => e.title)].join(', '));
      if (key === date) selected = b;
      if (events.length) {
        b.title = events.map(e => e.title).join(' · ');
        const dots = document.createElement('span');
        for (const type of new Set(events.map(e => e.type))) {
          const dot = document.createElement('i');
          dot.dataset.type = type;
          dots.append(dot);
        }
        b.append(dots);
      }
      days.append(b);
    }
    if (focus) selected.focus({ preventScroll: true });
    list.replaceChildren();
    const { set } = sunTimes(detroitInstant(date, '12:00'));
    const events = onThisDay(date);
    const tips = seasonTips(date, set).filter(tip=>!XBOX || tip.type!=='birds');
    for (const event of [...events, ...tips.slice(0, Math.max(0, 2 - events.length))]) {
      const row = document.createElement('button');
      row.type = 'button';
      row.dataset.time = event.time;
      row.innerHTML = '<i></i><span><strong></strong><small></small></span><time></time>';
      row.firstChild.dataset.type = event.type;
      row.querySelector('strong').textContent = event.title;
      row.querySelector('small').textContent = event.place;
      row.lastChild.textContent = event.when || shortTime(detroitInstant(date, event.time));
      row.title = 'Go there, ' + label.format(detroitInstant(date, event.time)) + ' at ' + shortTime(detroitInstant(date, event.time));
      row.addEventListener('click', () => {
        input.value = event.time;
        changeTime();
        const at = ms;
        if (at == null) return;
        apply.onclick();
        visit(event, at);
      });
      list.append(row);
    }
    changeTime();
  }

  function shift(y, m, delta) {
    const d = Math.min(+date.slice(8), new Date(Date.UTC(y, m + delta, 0)).getUTCDate());
    pick(dayString(Date.UTC(y, m + delta - 1, d)));
  }
  const move = delta => shift(+year.value, +month.value, delta);
  month.onchange = year.onchange = () => move(0);
  byId('cal-prev').onclick = () => move(-1);
  byId('cal-next').onclick = () => move(1);
  byId('cal-today').onclick = () => pick(isoDay(detroitParts(Date.now())));
  days.onclick = e => { const day = e.target.closest('button'); if (day) pick(day.dataset.date, true); };
  days.addEventListener('keydown', e => {
    const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (n) { e.preventDefault(); pick(dayString(Date.parse(date) + n * 864e5), true); }
    if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault(); move(e.key === 'PageUp' ? -1 : 1); selected.focus({ preventScroll: true });
    }
  });
  pop.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter' && e.target === input) { e.preventDefault(); apply.click(); }
  });
  pop.addEventListener('beforetoggle', e => {
    clearTimeout(timer); ++version;
    if (e.newState !== 'open') return;
    input.value = HM(gameMoment());
    pick(isoDay(detroitParts()));
    pop.scrollTop = 0;
  });
  input.addEventListener('input', () => changeTime());
  apply.onclick = () => {
    if (ms == null) return;
    pop.hidePopover();
    choose(ms, lookup || calendarWeather(ms), result);
  };
  byId('cal-live').onclick = () => { pop.hidePopover(); choose(null); };
}
