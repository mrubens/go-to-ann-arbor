import { colorPicker, showColor, customHex, GEAR_COLORS } from './avatar-colors.js';
import { DOG_EYE_SHAPES, DOG_EYES, BOOT_COLORS, DOG_GLASSES, DOG_HELMETS, JACKETS, jacketDye, dogDye, leadColor, dogLegs, breeds, starterDog, normalizeDog, COATS, COLLARS, LEASH_COLORS, MARKINGS } from './dog-looks.js';

const first = ['Abby', 'Dolly'];
const starters = [...first.map(name => breeds[starterDog(name).index]), ...breeds.filter(b => !first.includes(b.dogName))];
const sliders = { size: ['Size',55,100], build: ['Build',-100,100], legs: ['Leg length',-100,100],
  ears: ['Ear length',-20,20], fluff: ['Fluff',-100,100] };
const options = {
  home: ['Companion', [[false,'Bring along'],[true,'Stay home']]],
  sex: ['Sex', [['female','Female'],['male','Male']]],
  toy: ['Fetch toy', [['ball','Tennis ball'],['disc','Frisbee']]],
  coat: ['Fur color', COATS], markings: ['Markings',MARKINGS.map(m => [m,m])], collar: ['Collar', COLLARS],
  leashColor: ['Leash color', LEASH_COLORS],
  eyeShape: ['Eye shape', DOG_EYE_SHAPES],
  splitEyes: ['Eyes', [[false,'Matching'],[true,'Split eyes']]],
  eyeColor: ['Eye color', DOG_EYES], rightEyeColor: ['Right eye', DOG_EYES],
  bootColor: ['Boot color', BOOT_COLORS], clipColor: ['Barrette color', GEAR_COLORS],
  jacket: ['Jacket', JACKETS], jacketColor: ['Jacket color', GEAR_COLORS],
  eyewear: ['Glasses', DOG_GLASSES], frameColor: ['Frame color', GEAR_COLORS],
  helmet: ['Helmet', DOG_HELMETS], helmetColor: ['Helmet color', GEAR_COLORS]
};

// Only known palette entries and template names become markup. Editable names
// are assigned as plain input values and never used as selectors.
function field(key) {
  const color = key === 'coat' || key === 'collar' || key.endsWith('Color');
  const [title,items] = options[key] || sliders[key];
  const head = '<div class="av-row"><span>' + title + '</span><span class="av-value"></span>' + (color ? colorPicker(title) : '') + '</div>';
  if (sliders[key]) {
    const [,min,max] = sliders[key];
    return `<label class="av-field" data-pet="${key}">${head}
      <input class="av-range" type="range" aria-label="${title}" min="${min}" max="${max}"></label>`;
  }
  const buttons = items.map(([id,label],i) => {
    const text = color ? id : label;
    const chip = color && label ? '#' + label.toString(16).padStart(6,'0') : 'conic-gradient(#d1a275,#472e25,#faf9ee,#d1a275)';
    return `<button type="button" data-pick="${i}" title="${key === 'eyewear' && id === 'ride' ? 'Doggles on bikes and motorcycles' : text}" aria-label="${text}">${color ? '<span style="background:'+chip+'"></span>' : text}</button>`;
  }).join('');
  return `<div class="av-field" data-pet="${key}" role="group" aria-label="${title}">${head}
    <div class="av-options${color ? ' av-colors' : ''}" style="--cols:${items.length}">${buttons}</div></div>`;
}

export function dogPanel() {
  return `<div id="av-dog-picker">
    <div class="av-row"><span>Choose a starting look</span><button type="button" data-dog-back>Back</button></div>
    <button type="button" data-solo><svg class="icon" aria-hidden="true"><use href="#i-walk"/></svg>No dog</button>
    <div id="av-dogs" role="group" aria-label="Starting dogs"></div>
  </div>
  <div id="av-dog-edit" hidden>
    <div class="av-dog-summary">
      <label>Dog name<input id="av-dog-name" type="text" maxlength="24" autocomplete="off" spellcheck="false" enterkeyhint="done"></label>
      <button type="button" data-change-dog>Change dog</button>
    </div>
    ${field('home')}${field('toy')}${field('sex')}${field('size')}${field('build')}${field('legs')}
    ${field('coat')}${field('markings')}
    ${field('ears')}${field('fluff')}
    ${field('eyeShape')}${field('splitEyes')}${field('eyeColor')}${field('rightEyeColor')}
    ${field('collar')}${field('leashColor')}
    ${field('jacket')}${field('jacketColor')}
    ${field('eyewear')}${field('frameColor')}${field('helmet')}${field('helmetColor')}
    <div class="av-field" id="av-dog-gear"><div class="av-row">Accessories</div>
      <div class="av-options" style="--cols:2"><button type="button" data-gear="boots">Boots</button>
        <button type="button" data-gear="clips">Barrettes</button></div>
    </div>
    ${field('bootColor')}${field('clipColor')}
    <button type="button" data-solo>Remove dog</button>
  </div>`;
}

export function dogEditor(panel, portraits, photos, change, endEdit) {
  const picker = panel.querySelector('#av-dog-picker'), form = panel.querySelector('#av-dog-edit');
  const grid = panel.querySelector('#av-dogs'), name = panel.querySelector('#av-dog-name');
  const rows = form.querySelectorAll('[data-pet]');
  let dog, choosing = false;
  function showPicker(browse) {
    choosing = browse;
    picker.hidden = !!dog && !choosing;
    form.hidden = !picker.hidden;
    panel.scrollTop = 0;
    if (picker.hidden) return;
    picker.querySelector('[data-dog-back]').hidden = !dog;
    picker.querySelector('[data-solo]').setAttribute('aria-pressed', !dog);
    if (!grid.childElementCount) for (const b of starters) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.starterDog = b.dogName;
      let picture = photos.get(b);
      if (!picture) {
        picture = document.createElement('canvas');
        picture.width = picture.height = 144;
        picture.setAttribute('aria-hidden','true');
        portraits.push({ breed: b, picture });
      }
      const label = document.createElement('span');
      label.textContent = b.dogName;
      button.append(picture,label);
      grid.append(button);
    }
    for (const b of grid.children) b.setAttribute('aria-pressed', b.dataset.starterDog === dog?.base);
  }

  panel.onclick = e => {
    e.stopPropagation();
    const button = e.target.closest('button');
    if (!button) return;
    const data = button.dataset;
    if ('changeDog' in data || 'dogBack' in data) {
      showPicker('changeDog' in data);
      (choosing ? grid.querySelector('[aria-pressed="true"]') : form.querySelector('button')).focus();
    } else if ('solo' in data) {
      choosing = false;
      if (dog) change(null);
    } else if (data.starterDog) {
      choosing = false;
      if (dog?.base === data.starterDog) return showPicker(false);
      const next = normalizeDog({ base:data.starterDog, home:dog?.home, toy:dog?.toy });
      if (dog && dog.name !== dog.base && dog.name) next.name = dog.name;
      change(next);
      form.querySelector('button').focus({preventScroll:true});
    } else if (data.gear) {
      change({ ...dog, [data.gear]: !dog[data.gear] });
    } else if (data.pick !== undefined) {
      const key = button.closest('[data-pet]').dataset.pet;
      const value = options[key][1][data.pick][0];
      if (value === dog[key]) return;
      const next = { ...dog,[key]: value };
      if (key === 'jacket' && dog.jacketColor === jacketDye(dog.jacket)) next.jacketColor = jacketDye(value);
      change(next);
    }
  };
  panel.oninput = e => {
    e.stopPropagation();
    const key = e.target === name ? 'name' : e.target.closest('[data-pet]').dataset.pet;
    change({ ...dog,[key]: key === 'name' ? name.value : e.target.type === 'color' ? e.target.value : e.target.valueAsNumber },key);
  };
  name.onfocus = () => name.select();
  name.onblur = endEdit;
  return value => {
    const changed = dog?.base !== value?.base;
    dog = value;
    if (changed || (!dog && !grid.childElementCount)) showPicker(false);
    if (!dog) return;
    if (name.value !== dog.name) name.value = dog.name;
    name.placeholder = dog.base;
    for (const row of rows) {
      const key = row.dataset.pet, v = dog[key], text = row.querySelector('.av-value');
      if (sliders[key]) {
        const input = row.querySelector('input');
        input.value = v;
        const fill = (v-input.min)*100/(input.max-input.min), base = input.min<0 ? 50 : 0;
        input.style.setProperty('--from',Math.min(base,fill)+'%');
        input.style.setProperty('--to',Math.max(base,fill)+'%');
        const label = key === 'size' ? Math.round(v*(.62+.389*(dogLegs(starterDog(dog.base),dog.legs)-1)))+' cm' : (v>0 ? '+' : '')+v;
        input.setAttribute('aria-valuetext',label);
        text.textContent = label;
      } else {
        for (const b of row.querySelectorAll('button')) b.setAttribute('aria-pressed',options[key][1][b.dataset.pick][0] === v);
        row.hidden = (key === 'jacketColor' && dog.jacket === 'none') ||
          (key === 'frameColor' && dog.eyewear === 'none') || (key === 'helmetColor' && dog.helmet === 'none') ||
          (key === 'bootColor' && !dog.boots) || (key === 'clipColor' && !dog.clips) ||
          (key === 'rightEyeColor' && !dog.splitEyes);
        if (key === 'eyeColor') {
          const label = dog.splitEyes ? 'Left eye' : 'Eye color';
          row.setAttribute('aria-label',label);
          row.querySelector('.av-row span').textContent = label;
          const picker = row.querySelector('.av-custom');
          picker.title = dog.splitEyes ? 'Custom left eye color' : 'Custom eye color';
          picker.querySelector('input').setAttribute('aria-label',picker.title);
        }
        if (row.querySelector('.av-custom')) {
          const breed = starterDog(dog.base);
          const fallback = key === 'leashColor' ? dogDye(COLLARS,dog.collar,leadColor(breed)) :
            key === 'collar' ? leadColor(breed) : breed.coat;
          showColor(row,customHex(v),dogDye(options[key][1],v,fallback),v);
        }
      }
    }
    for (const b of form.querySelectorAll('[data-gear]')) b.setAttribute('aria-pressed',dog[b.dataset.gear]);
  };
}
