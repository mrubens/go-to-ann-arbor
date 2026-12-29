// Reads a .facade file: one thing per line, children indented under their parent, `key=value` settings.
// No dependencies. A line that cannot be read is reported and skipped, so one slip never costs the whole building.
// A problem's `level` is 'error' when its line is left out and 'warning' when it is read with something put right.
// Words are read in lower case, whatever case they are written in; only "quoted text" keeps its capitals.

/** The metres in one of each unit a file may be written in. */
export const UNIT = Object.freeze({ m: 1, cm: 0.01, mm: 0.001, ft: 0.3048, in: 0.0254 });
const UNITS = new Map(Object.entries({ m: 'm', meter: 'm', meters: 'm', metre: 'm', metres: 'm', cm: 'cm', mm: 'mm', ft: 'ft', foot: 'ft', feet: 'ft', in: 'in', inch: 'in', inches: 'in' })); // what a `units` line may say
const QUIET = new Set(['facade', 'note', 'material', 'trim', 'osm', 'source', 'licence', 'license']); // the lines without a measure, which may come before `units` (and a place that says no level=)
const TEXT = new Set(['source', 'licence', 'license']); // the lines whose words are not words of the format: they keep their letters, as text in quotes does
/** Every word and mark a number may carry for its own unit, and the unit each one is: 27ft, 45 cm, 7'6". */
export const UNIT_OF = Object.freeze({ ...Object.fromEntries(UNITS), "'": 'ft', '"': 'in' });
const NAMES = [...UNITS.keys()].sort((a, b) => b.length - a.length).join('|'), unitOf = (w) => (w === "'" ? 'ft' : w === '"' ? 'in' : UNITS.get(w)); // (the longest first, so that `metres` is not read as m and a word)
const NUMBER = new RegExp(`(\\d*\\.?\\d+)(${NAMES}|"|')?`, 'y'), INCHES = /(\d*\.?\d+)(inches|inch|in|")/y, FACTOR = new RegExp(`(\\d*\\.?\\d+)(?![\\d.]|${NAMES}|"|')`, 'y');

/**
 * One measurement in metres: 3.4, 27ft, 7'6", 7ft6in, 45cm, or a sum of them (7ft+27ft). `unit` is what a bare number means.
 * Inches written straight after feet belong to them, and so do those of 7'-6", which is how a drawing writes seven feet six.
 * A percentage comes back as { pct }, for the settings that take a share of a width. NaN when it cannot be read, and when it
 * can be read two ways (7ft-6in: feet and inches, or feet less inches?), which doubt() then puts into words.
 */
export function measure(text, unit = 1) {
  const s = String(text).trim().toLowerCase(); if (!s) return NaN;
  if (/^-?[\d.]+%$/.test(s)) return { pct: parseFloat(s) / 100 };
  let i = 0;
  const at = (re) => { re.lastIndex = i; return re.exec(s); };
  const atom = (deep) => {
    let sign = 1; while (s[i] === '-') { i++; sign = -sign; } // (in a loop: a thousand minus signs are one sign)
    if (s[i] === '(') { if (deep > 20) return NaN; i++; const v = sum(deep + 1); if (s[i] !== ')') return NaN; i++; return sign * v; }
    const n = at(NUMBER); if (!n) return NaN; i += n[0].length; const u = n[2] && unitOf(n[2]); let v = n[1] * (u ? UNIT[u] : unit);
    if (u === 'ft') { const dash = s[i] === '-'; if (dash) i++; const m = at(INCHES);
      if (m && (!dash || (n[2] === "'" && m[2] === '"'))) { v += m[1] * UNIT.in; i += m[0].length; } else if (dash && (m || at(FACTOR))) return NaN; else if (dash) i--; }
    return sign * v;
  };
  const bare = (deep) => { const n = at(FACTOR); if (n) { i += n[0].length; return +n[1]; } return atom(deep); }; // a multiplier has no unit
  const product = (deep) => { let v = atom(deep); while (s[i] === '*' || s[i] === '/') { const op = s[i++], k = bare(deep); v = op === '*' ? v * k : v / k; } return v; };
  const sum = (deep) => { let v = product(deep); while (s[i] === '+' || s[i] === '-') { const op = s[i++], k = product(deep); v = op === '+' ? v + k : v - k; } return v; };
  const v = sum(0); return i === s.length ? v : NaN;
}
/** Why a measure that measure() would not read cannot be read, where that is more than a slip of the pen: in words, with what to write. Null when there is nothing to add. */
export function doubt(text) {
  const s = String(text).trim().toLowerCase(), two = new RegExp(`(\\d*\\.?\\d+)(ft|foot|feet|')-(\\d*\\.?\\d+)(${NAMES}|")?`).exec(s), mark = /(\d*\.?\d+)(ft|foot|feet|')(\d*\.?\d+)(?!["\d.]|in)/.exec(s);
  if (two && (!two[4] || unitOf(two[4]) === 'in') && !(two[2] === "'" && two[4] === '"')) return `${two[0]} can be read two ways, as ${two[1]} feet ${two[3]} inches or as ${two[1]} feet less ${two[3]}${two[4] ? ' inches' : ''}: feet and inches are written ${two[1]}'${two[3]}" or ${two[1]}ft${two[3]}in`;
  if (mark) return `${mark[0]} has feet and then a number without a unit: feet and inches are written ${mark[1]}'${mark[3]}" or ${mark[1]}ft${mark[3]}in`;
  if ((s.match(/\(/g) || []).length > 20) return 'it has more brackets inside one another than are read';
  return null;
}

const clip = (t, most = 0) => { const s = String(t).replace(/([^\w\s])\1{29,}/g, (w, c) => `${c.repeat(8)}…`).replace(/[^\s;:,()]{60,}/g, (w) => `${w.slice(0, 24)}…`); return most && s.length > most ? `${s.slice(0, most)}…` : s; }; // what is said of a file stays readable: a word of sixty letters or more is cut to its first 24

const UNITWORD = new RegExp(`^(${NAMES}|')$`, 'i'), NUMERAL = /^\d*\.?\d+$/, INCH = /^\d*\.?\d+(inches|inch|in|")$/i, FEET = /\d(ft|foot|feet|')$/i; // a unit by itself, a number by itself, inches, and a setting that ends in feet
const TAIL = /(?:[=,x×:+\-*/(~^]|\.\.)\d*\.?\d+$/, MEASURED = new RegExp(`(?:[=,x×:+\\-*/(~^]|\\.\\.)\\d*\\.?\\d+(${NAMES}|'|")$`, 'i'); // a setting that ends in a number, and in a number with its unit

/**
 * The words of a line as they are read, each with where its characters stand in the line: `{ text, at }`, `at` the place in the line of every
 * character of `text`, in order. "Quoted text" stays whole, a comment is left off, and `a=1, 2` and `a=27 ft` are one word, as one setting:
 * so the characters of a word are not always next to one another in the line. For whoever has to find a setting where it stands, to mark it or to
 * write another value there.
 * @param {string} line one line of a file
 * @returns {{text: string, at: number[]}[]}
 */
export function words(line) {
  const split = []; let cur = null, q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"' && (q || !/\d$/.test(cur ? cur.text : ''))) q = !q; // (a " straight after a digit is inches)
    else if (!q && c === '/' && line[i + 1] === '/') break;
    else if (!q && /\s/.test(c)) { if (cur) split.push(cur); cur = null; continue; }
    (cur ??= { text: '', at: [] }).text += c; cur.at.push(i);
  }
  if (cur) split.push(cur);
  const out = split.map((w) => w.text), where = [];
  // A measure copied as its source writes it has spaces in it: 27 ft, 7' 6", 7 ft 6 in, 27 ft x 30 ft. A unit, the inches after
  // feet and the second measure of a size belong to the setting before them, and are read as part of it.
  const joined = [], setting = (t) => t !== undefined && /^[a-z_]+=/i.test(t) && !/#/.test(t), inches = (k) => (INCH.test(out[k] || '') ? 1 : NUMERAL.test(out[k] || '') && /^(in|inch|inches)$/i.test(out[k + 1] || '') ? 2 : 0);
  for (let k = 0; k < out.length; k++) {
    const w = out[k], last = joined.at(-1), end = joined.length - 1, push = () => { joined.push(w); where.push([...split[k].at]); }, put = (n) => { joined[end] = last + out.slice(k, k + n).join(''); for (const o of split.slice(k, k + n)) where[end].push(...o.at); k += n - 1; };
    if (setting(last) && TAIL.test(last) && UNITWORD.test(w)) put(1); // height=10 ft
    else if (setting(last) && FEET.test(last) && inches(k)) put(inches(k)); // x=7' 6", x=7ft 6 in
    else if (setting(last) && FEET.test(last) && w === '-' && inches(k + 1)) put(1 + inches(k + 1)); // x=7' - 6"
    else if (setting(last) && (TAIL.test(last) || MEASURED.test(last)) && /^[x×]$/i.test(w) && /^[\d.]/.test(out[k + 1] || '')) put(2); // size=27 ft x 30 ft
    else if (/,$/.test(last) && /^[a-z_]+=/i.test(w)) { joined[end] = last.slice(0, -1); where[end].pop(); push(); } // a comma left behind a list that is over
    else if (/=$/.test(last) && /^[a-z_]+=/i.test(w)) push(); // a setting with nothing after it, and the next one
    else if (last !== undefined && (/[,=]$/.test(last) || /^[,=]/.test(w))) put(1); else push();
  }
  return joined.map((text, i) => ({ text, at: where[i] }));
}

/**
 * @param {string} text
 * @returns {{units: number, unit: string, items: object[], problems: {line: number, text: string, why: string, level: 'error'|'warning'}[]}} the lines as a tree:
 *   { kind, name, set: {key: value}, flags: [word], guess, line, text, children }; units: metres in a bare number, and unit: its name
 */
export function parse(text) {
  const root = { kind: 'root', children: [], depth: -1 }, stack = [root], problems = []; let units = 1, unit = 'm', said = 0, body = null, photo = -1; // body: the first line with a measure, after which `units` comes too late
  String(text).replace(/\r/g, '').split('\n').forEach((raw, n) => {
    const w = words(raw).map((q) => q.text); if (!w.length || /^```/.test(raw.trim())) return;
    const depth = raw.replace(/\t/g, '  ').match(/^ */)[0].length, item = { kind: w[0].toLowerCase().replace(/:$/, ''), name: null, set: Object.create(null), flags: [], guess: false, line: n + 1, text: raw.trim(), children: [], depth }; // (a setting may be called anything: nothing is inherited)
    const tell = (why, level = 'warning') => problems.push({ line: n + 1, text: clip(raw.trim(), 300), why: clip(why), level }), times = new Map();
    for (const t of w.slice(1)) {
      const eq = t.indexOf('=');
      if (t === '?') item.guess = true;
      else if (eq > 0 && t[0] !== '"') {
        let v = t.slice(eq + 1); const key = t.slice(0, eq).toLowerCase(); if (v.endsWith('?')) { item.guess = true; v = v.slice(0, -1); }
        if (!v) { tell(`${key}= has nothing after it, so it is left out`); continue; }
        times.set(key, (times.get(key) || 0) + 1); item.set[key] = /^".*"$/.test(v) ? v.slice(1, -1) : v.toLowerCase();
      } else if (item.name === null && t[0] === '"') item.name = t.replace(/"/g, '');
      else item.flags.push(t[0] === '"' || TEXT.has(item.kind) ? t : t.toLowerCase());
    }
    for (const [key, k] of times) if (k > 1) tell(`${key}= is given ${k === 2 ? 'twice' : `${k} times`}; the last is used`);
    if (item.kind === 'units') {
      const u = UNITS.get(item.flags[0]), stay = `bare numbers ${said ? 'stay' : 'are read as'} ${{ m: 'metres', cm: 'centimetres', mm: 'millimetres', ft: 'feet', in: 'inches' }[unit]}`;
      if (said) tell(`units is said once, on line ${said}; this line is not read and ${stay}`, 'error');
      else if (!u) tell(`units are m, cm, mm, ft or in; ${item.flags[0] ? `${item.flags[0]} is not one, so` : 'none is given, so'} ${stay}`, 'error');
      else if (body) tell(`units goes at the top, before the first line with a measure (line ${body.line}${body.kind === 'place' ? ', a place, whose level= is one' : ''}); this line is not read and ${stay}`, 'error');
      else { unit = u; units = UNIT[u]; said = n + 1; if (item.flags.length > 1 || times.size || item.name !== null) tell(`a units line says one unit; ${[...(item.name !== null ? [`"${item.name}"`] : []), ...item.flags.slice(1), ...[...times.keys()].map((k) => `${k}=`)].join(' ')} is not read`); }
      return;
    }
    if (item.kind === 'photo') photo = depth; else if (depth <= photo) photo = -1; // (a photo's marks are places in a picture, not measures)
    if (!QUIET.has(item.kind) && !(item.kind === 'place' && item.set.level === undefined) && photo < 0) body ??= item;
    while (stack.at(-1).depth >= depth) stack.pop();
    stack.at(-1).children.push(item); stack.push(item);
  });
  return { units, unit, items: root.children, problems };
}

/** The tree back as text, one thing per line: parse(write(items)) gives the same tree. */
export function write(items, depth = 0) {
  return items.map((it) => [' '.repeat(depth * 2) + [it.kind, ...(it.name !== null ? [`"${it.name}"`] : []), ...it.flags, ...Object.entries(it.set).map(([k, v]) => `${k}=${/\s/.test(v) ? `"${v}"` : v}`), ...(it.guess ? ['?'] : [])].join(' '), ...(it.children.length ? [write(it.children, depth + 1)] : [])].join('\n')).join('\n');
}
