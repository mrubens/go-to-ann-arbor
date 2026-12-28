// Reads a .facade file: one thing per line, children indented under their parent, `key=value` settings.
// No dependencies. A line that cannot be read is reported and skipped, so one slip never costs the whole building.

const UNIT = { m: 1, cm: 0.01, mm: 0.001, ft: 0.3048, in: 0.0254 };

/**
 * One measurement in metres: 3.4, 27ft, 7'6", 45cm, or a sum of them (7ft+27ft). `unit` is what a bare number means.
 * A percentage comes back as { pct }, for the settings that take a share of a width. NaN when it cannot be read.
 */
export function measure(text, unit = 1) {
  const s = String(text).trim(); if (!s) return NaN;
  if (/^-?[\d.]+%$/.test(s)) return { pct: parseFloat(s) / 100 };
  let i = 0;
  const atom = () => {
    if (s[i] === '-') { i++; return -atom(); }
    if (s[i] === '(') { i++; const v = sum(); if (s[i] !== ')') return NaN; i++; return v; }
    const f = /^(\d+(?:\.\d+)?)'(?:(\d+(?:\.\d+)?)")?/.exec(s.slice(i)); if (f) { i += f[0].length; return f[1] * UNIT.ft + (f[2] || 0) * UNIT.in; }
    const n = /^(\d*\.?\d+)(mm|cm|m|ft|in|")?/.exec(s.slice(i)); if (!n) return NaN;
    i += n[0].length; return n[1] * (n[2] ? (n[2] === '"' ? UNIT.in : UNIT[n[2]]) : unit);
  };
  const bare = () => { const n = /^(\d*\.?\d+)(?![\d.]|mm|cm|m|ft|in|"|')/.exec(s.slice(i)); if (n) { i += n[0].length; return +n[1]; } return atom(); }; // a multiplier has no unit
  const product = () => { let v = atom(); while (s[i] === '*' || s[i] === '/') { const op = s[i++], k = bare(); v = op === '*' ? v * k : v / k; } return v; };
  const sum = () => { let v = product(); while (s[i] === '+' || s[i] === '-') { const op = s[i++], k = product(); v = op === '+' ? v + k : v - k; } return v; };
  const v = sum(); return i === s.length ? v : NaN;
}

/** Split a line into words, keeping "quoted text" whole and joining `a=1, 2` back into one setting. */
function words(line) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"' && (q || !/\d$/.test(cur))) { q = !q; cur += c; continue; } // (a " straight after a digit is inches)
    if (!q && c === '/' && line[i + 1] === '/' ) break;
    if (!q && /\s/.test(c)) { if (cur) out.push(cur); cur = ''; continue; }
    cur += c;
  }
  if (cur) out.push(cur);
  const joined = [];
  for (const w of out) {
    const last = joined.at(-1);
    if (/,$/.test(last) && /^[a-z_]+=/i.test(w)) { joined[joined.length - 1] = last.slice(0, -1); joined.push(w); } // a comma left behind a list that is over
    else if (last !== undefined && (/[,=]$/.test(last) || /^[,=]/.test(w))) joined[joined.length - 1] = last + w; else joined.push(w);
  }
  return joined;
}

/**
 * @param {string} text
 * @returns {{units: number, items: object[], problems: {line: number, text: string, why: string}[]}} the lines as a tree:
 *   { kind, name, set: {key: value}, flags: [word], guess, line, text, children }
 */
export function parse(text) {
  const root = { kind: 'root', children: [], depth: -1 }, stack = [root], problems = []; let units = 1;
  String(text).replace(/\r/g, '').split('\n').forEach((raw, n) => {
    const w = words(raw); if (!w.length || /^```/.test(raw.trim())) return;
    const depth = raw.replace(/\t/g, '  ').match(/^ */)[0].length, item = { kind: w[0].toLowerCase().replace(/:$/, ''), name: null, set: {}, flags: [], guess: false, line: n + 1, text: raw.trim(), children: [], depth };
    for (const t of w.slice(1)) {
      const eq = t.indexOf('=');
      if (t === '?') item.guess = true;
      else if (eq > 0 && t[0] !== '"') { let v = t.slice(eq + 1); if (v.endsWith('?')) { item.guess = true; v = v.slice(0, -1); } item.set[t.slice(0, eq).toLowerCase()] = v.replace(/^"(.*)"$/, '$1'); }
      else if (item.name === null && t[0] === '"') item.name = t.replace(/"/g, '');
      else item.flags.push(t);
    }
    if (item.kind === 'units') { const u = UNIT[item.flags[0]]; if (u) units = u; else problems.push({ line: n + 1, text: raw.trim(), why: 'units are m or ft' }); return; }
    while (stack.at(-1).depth >= depth) stack.pop();
    stack.at(-1).children.push(item); stack.push(item);
  });
  return { units, items: root.children, problems };
}

/** The tree back as text, one thing per line: parse(write(items)) gives the same tree. */
export function write(items, depth = 0) {
  return items.map((it) => [' '.repeat(depth * 2) + [it.kind, ...(it.name !== null ? [`"${it.name}"`] : []), ...it.flags, ...Object.entries(it.set).map(([k, v]) => `${k}=${/\s/.test(v) ? `"${v}"` : v}`), ...(it.guess ? ['?'] : [])].join(' '), ...(it.children.length ? [write(it.children, depth + 1)] : [])].join('\n')).join('\n');
}
