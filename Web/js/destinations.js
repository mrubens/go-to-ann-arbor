// Read the actual Teleport menu once. Its buttons already know how to
// arrive on foot at a particular door, start a trail, or keep the car.
import { nameRank, parseQuery } from './map-search.js';

// Other names for a destination, including things you can do there.
// These work on the full map too. Keep street names out of this list.
const aliases = new Map(
  Object.entries({
    burton: ['Burton Tower', 'Carillon', 'Baird Carillon', 'Bells', 'Bell tower'],
    hill: ['Piano', 'Grand piano', 'Concert hall'],
    angell: ['Rooftop observatory', 'Telescope'],
    law: ['Law Quad', 'Law School', 'Law Quadrangle'],
    hatcher: ['Grad Library', 'Graduate Library'],
    shapiro: ['UGLi', 'Undergraduate Library'],
    museum: [
      'UMMNH',
      'University of Michigan Museum of Natural History',
      'Mastodons',
      'Whale skeletons',
      'Fossils',
      'UM Museum of Natural History'
    ],
    ross: ['Winter Garden', 'Business School'],
    union: ['Michigan Union courtyard'],
    league: ['Maizie’s', 'Maizies', 'Ballroom', 'Coffee at the League', 'Fireside lounge', 'Lydia Mendelssohn lobby', 'League café'],
    rackham: ['Rackham Auditorium', 'Slide projector', 'Tree slideshow', 'Lecture hall'],
    umma: [
      'UMMA',
      'Art museum',
      'UM Museum of Art',
      'University of Michigan Museum of Art',
      'Gallery',
      'Ceramics',
      'UMMA café',
      'Coffee at UMMA'
    ],
    stadium: ['Michigan football', 'Big House'],
    crisler: ['Basketball', 'Crisler Arena'],
    yost: ['Ice hockey', 'Yost Arena'],
    fisher: ['Michigan baseball', 'Wilpon baseball'],
    hutchins: ['Michigan softball', 'Wilpon softball'],
    rock: ['Paint the Rock', 'Painting', 'George Washington Park'],
    skatepark: ['Skate park', 'BMX skatepark'],
    arb: ['The Arb', 'Arboretum'],
    cascades: ['Kayak the Cascades', 'Paddle Argo', 'Argo Dam'],
    gallup: ['Gallup livery', 'Kayak rental', 'Canoe rental'],
    b2b: ['B2B Trail', 'Bike trail'],
    b2bargo: ['Border to Border at Argo'],
    bandemer: ['Bandemer disc golf', 'Frisbee golf'],
    doyle: ['Doyle disc golf', 'Frisbee golf 18 holes'],
    'swift-dogs': ['Agility course', 'Dogs'],
    'broadway-dogs': ['Dogs at Broadway'],
    'olson-dogs': ['Dogs at Olson'],
    'golf-university-of-michigan-golf-course': ['UM golf course', 'University of Michigan Golf Course'],
    allmendinger: ['Roundabout'],
    burnspark: ['Warming Hut', 'Pétanque', 'Petanque'],
    amtrak: ['Train station'],
    airport: ['Municipal airport', 'Helicopter'],
    liberty: ['Argus', 'Coffee', 'Café', 'Cafe', 'Farm Stop', 'Espresso'],
    dairy: ['The Dairy', 'Ice cream', 'Donuts', 'Doughnuts', 'Superman ice cream']
  })
);

const fold = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/['’]/g, '')
    .replace(/\bu[\s-]+m\b/g, 'um');

function destination({ key, name, detail, group, entrance, button, point }) {
  const names = aliases.get(key) || [];
  const inside = entrance || ['stadium', 'crisler', 'yost', 'nickels'].includes(key);
  const terms = [...names, detail, group, inside ? 'inside indoors' : ''].map(fold);
  return { key, name, detail, entrance, button, point, names, title: fold(name), terms };
}

// Keep the sign on the door ahead of nicknames and things nearby. For
// example, "Hill" should reach the auditorium before any of the hills.
export function findDestinations(text, destinations) {
  const q = parseQuery(fold(text));
  const matches = [];
  for (const d of destinations) {
    const button = d.button;
    if (button && (button.disabled || button.closest('[hidden]'))) continue;
    // Avoid doubling up every park or pond in a plain place search.
    if (d.point?.art === 'fish' && !q.words.some((w) => w === 'fish' || w.startsWith('fishi'))) continue;
    let rank = nameRank(q, d.title);
    if (rank !== 0) {
      for (const term of d.terms) rank = Math.min(rank, nameRank(q, term) + 1.5);
      if (!Number.isFinite(rank) && nameRank(q, [d.title, ...d.terms].join(' ')) === 2) rank = 5;
    }
    if (Number.isFinite(rank)) matches.push({ d, rank });
  }
  return matches.sort((a, b) => a.rank - b.rank).map((m) => m.d);
}

export function readDestinations(menu, entrances) {
  const entries = [];
  let group;
  for (const button of menu.querySelectorAll('#tp-browse :is(.pop-title, .tp-btn)')) {
    if (button.classList.contains('pop-title')) {
      group = button.textContent.trim();
      continue;
    }
    const { teleport, hangout } = button.dataset;
    const entrance = hangout && entrances.find((e) => e.key === hangout);
    if (!teleport && !entrance?.door) continue;
    const name = button.querySelector('.pop-name').textContent.trim();
    const detail = button.querySelector('.pop-sub').textContent.trim();
    entries.push(destination({ key: teleport || hangout.toLowerCase(), name, detail, group, entrance, button }));
  }
  return entries;
}

// A park may have several different casting spots. Offer those on
// request, without adding a second list of all the parks to Teleport.
export function activities(landmarks) {
  return landmarks
    .filter((p) => p.art === 'fish' || p.art === 'hook')
    .map((point) => {
      const fish = point.art === 'fish';
      return destination({
        key: point.id,
        name: point.name,
        point,
        detail: fish ? 'Fishing · Huron River' : 'Blank Slate Creamery · W Liberty St',
        group: fish ? 'Fish' : 'Hook Game'
      });
    });
}

export function filterTeleport(menu, destinations, { searchMap, shops, visitPoint }) {
  const input = menu.querySelector('#tp-find');
  const list = menu.querySelector('#tp-browse');
  const results = menu.querySelector('#tp-results');
  let selected;

  function select(el) {
    selected?.setAttribute('aria-selected', 'false');
    selected = el;
    if (!el) return input.removeAttribute('aria-activedescendant');
    el.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', el.id);
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function update() {
    const query = input.value.trim();
    select(null);
    results.replaceChildren();
    results.hidden = !query;
    list.classList.toggle('tp-filtered', !!query);
    input.setAttribute('aria-expanded', String(!!query));
    if (!query) return;
    const matches = findDestinations(query, destinations);
    const fronts = shops(query);
    if (!matches.length) matches.push(...fronts);
    else if (fronts[0]?.exact) {
      // A branch across town can share a name with a walk-in. Keep
      // the entrance (or Blank Slate's porch) first in that case.
      const exact = fronts.filter(f => f.exact);
      if (matches.some(d => d.title === fold(query))) matches.push(...exact);
      else if (!matches.some(d => d.point?.art === 'hook')) matches.unshift(...exact);
    }
    // Only the browse list has trip buttons. A result forwards to the
    // original so that special arrivals and seasonal closures still work.
    if (!matches.length) matches.push({ name: 'Search on Map', detail: 'Streets, addresses and other landmarks' });
    for (const { name, detail, button, point } of matches) {
      const row = document.createElement('button');
      row.id = 'tp-hit-' + results.childElementCount;
      row.type = 'button';
      row.className = 'pop-item tp-btn';
      row.tabIndex = -1;
      row.setAttribute('role', 'option');
      row.innerHTML = '<span class="pop-name"></span><span class="pop-sub"></span>';
      row.firstChild.textContent = name;
      row.lastChild.textContent = detail;
      row.addEventListener('click', () => {
        if (point) visitPoint(point);
        else if (!button) searchMap(query);
        else if (!button.closest('[hidden]')) button.click();
      });
      results.append(row);
    }
    select(results.firstElementChild);
  }

  menu.addEventListener('beforetoggle', (e) => {
    if (e.newState !== 'open') return;
    input.value = '';
    update();
  });
  menu.addEventListener('toggle', (e) => {
    if (e.newState !== 'open') return;
    list.scrollTop = 0;
    // A gamepad opens at the first button. On touch let the player
    // browse first, without the keyboard taking half the screen.
    if (
      !document.body.classList.contains('touch-enabled') &&
      !menu.contains(document.activeElement) &&
      document.body.dataset.input !== 'controller'
    )
      input.focus({ preventScroll: true });
  });
  input.addEventListener('input', update);
  input.addEventListener('keydown', (e) => {
    // Keep Space and movement keys in the input, including in Lamp.
    e.stopPropagation();
    if (e.isComposing) return;
    if (e.key === 'Escape' && input.value) {
      e.preventDefault();
      input.value = '';
      update();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) selected?.click();
    } else if (selected && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const next = e.key === 'ArrowDown' ? selected.nextElementSibling : selected.previousElementSibling;
      if (next) select(next);
    }
  });
  return () => {
    if (input.value && menu.matches(':popover-open')) update();
  };
}
