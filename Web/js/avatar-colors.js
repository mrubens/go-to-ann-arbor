// Saves keep the palette id as well as a custom dye. That preserves
// the cut, sole and trim of shoes and the pattern of striped trousers.
export const customHex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null;
export const rgb = hex => parseInt(hex.slice(1),16);
const code = value => '#'+value.toString(16).padStart(6,'0');
export const GEAR_COLORS = [
  ['Ink',0x18191b], ['Pearl',0xe6ecee], ['Poppy',0xd84239], ['Tangerine',0xdd671f],
  ['Gold',0xffcb05], ['Teal',0x128e85], ['Blue',0x3e77d5], ['Violet',0x9157bd], ['Rose',0xf08ba3]
];

// The native picker supports touch and keyboard, including live changes.
// Keep it mounted through preview/undo so an open system picker stays open.
export function colorPicker(title) {
  const label = 'Custom ' + title.toLowerCase() + (/color$/i.test(title) ? '' : ' color');
  return `<label class="av-custom" title="${label}">
    <input type="color" aria-label="${label}">
    <span></span>
  </label>`;
}

export function showColor(row, hex, preset, name) {
  const picker = row.querySelector('.av-custom');
  const value = hex || code(preset);
  const input = picker.querySelector('input');
  if (input.value !== value) input.value = value;
  picker.style.setProperty('--dye',value);
  picker.classList.toggle('chosen',!!hex);
  row.querySelector('.av-value').textContent = hex ? hex.toUpperCase() : name;
}
