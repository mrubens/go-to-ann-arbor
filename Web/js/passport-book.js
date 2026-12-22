// One souvenir per discovery across every avatar and travel mode. The
// insertion order, unlike the calendar, only goes forward. Never renumber
// old pages when adding an edition or refreshing a survey.
const validDay = day => typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day) &&
  Number.isFinite(Date.parse(day)) && new Date(day).toISOString().startsWith(day);
const object = value => value && typeof value === 'object' && !Array.isArray(value);

export class PassportBook {
  constructor(pages, {load, save, today}) {
    this.pages = pages;
    this.index = new Map();
    for (const page of pages) {
      for (const entry of page.entries) {
        if (this.index.has(entry.id)) throw Error('Repeated passport stamp: ' + entry.id);
        this.index.set(entry.id, {page, entry});
      }
    }
    this.today = today;
    this.save = save;
    const data = load('passport');
    this.newer = data?.version > 1;
    this.imported = new Set(Array.isArray(data?.imported) ? data.imported.filter(s=>typeof s==='string') : []);
    this.quiet = data?.quiet === true;
    this.marks = new Map();
    this.pending = [];
    this.dirty = false;
    this.failed = false;
    if (object(data?.marks)) {
      for (const [id, mark] of Object.entries(data.marks)) {
        if (object(mark) && (mark.earlier === true || validDay(mark.day))) this.marks.set(id,mark);
      }
    }
    const known = Array.from(this.marks.keys()).reverse().filter(id => this.index.has(id));
    this.recent = this.index.has(data?.recent) && this.marks.has(data.recent) ? data.recent :
      known.find(id=>!this.marks.get(id).earlier) ?? known.at(-1);
    this.introduced = known.some(id=>!this.marks.get(id).earlier);
  }

  importOnce(page, read) {
    if (this.newer || this.imported.has(page.id)) return;
    read();
    this.imported.add(page.id);
    this.dirty = true;
  }

  count(page) {
    return page.entries.reduce((n,e) => n + Number(this.marks.has(e.id)), 0);
  }

  ordered(page) {
    const list = [];
    for (const id of this.marks.keys()) {
      const item = this.index.get(id);
      if (item?.page === page) list.push(item.entry);
    }
    return list;
  }

  nextMissing(page, entry) {
    const {entries} = page;
    const start = entries.indexOf(entry);
    for (let i = 1; i < entries.length; i++) {
      const next = entries[(start+i)%entries.length];
      if (!this.marks.has(next.id)) return next;
    }
    return null;
  }

  memory(page, visits) {
    if (page.id==='fish') {
      let best = 0, species;
      for (const entry of visits) {
        const length = this.marks.get(entry.id).bestIn;
        if (Number.isFinite(length) && length>best) { best=length; species=entry.name; }
      }
      return species ? 'Longest catch · '+species+', '+best+' in' : '';
    }
    const modes = new Map();
    for (const item of visits) {
      const mode = this.marks.get(item.id).mode;
      if (Object.hasOwn(travel,mode)) modes.set(mode,(modes.get(mode)||0)+1);
    }
    const how = item => {
      const mode = this.marks.get(item.id).mode;
      return modes.has(mode) && travel[mode].toLowerCase();
    };
    const start = how(visits[0]), end = how(visits.at(-1));
    if (!start || !end) return '';
    if (modes.size===1) return 'All '+start+'.';
    if (start!==end && visits.length<=6) return 'First stop '+start+', last stop '+end+'.';
    return [...modes].map(([mode,n])=>n+' '+travel[mode].toLowerCase()).join(' · ');
  }

  // Grant an experience when the game commits it, never from the view.
  stamp(id, mode, fact = '', earlier = false) {
    const item = this.index.get(id);
    if (!item || this.marks.has(id)) return false;
    const mark = earlier ? {earlier:true} : {day:this.today(), mode};
    if (fact) mark.fact = fact;
    this.marks.set(id,mark);
    this.dirty = true;
    if (!earlier) {
      if (!this.pending.length) this.recent = id;
      this.pending.push(item);
    } else this.recent ??= id;
    return true;
  }

  setQuiet(on) {
    this.quiet = on;
    this.dirty = true;
    this.flush();
  }

  // Coalesce a visit, a scored activity and a field-guide entry on the same
  // frame. A storage failure leaves this session intact. Retry on the next
  // award, preference change or page hide, without spinning on a full store.
  flush(retry = false) {
    if (!this.dirty && !(retry && this.failed)) return;
    this.dirty = false;
    let ok = false;
    if (!this.newer) {
      try {
        ok = this.save('passport', {version:1, quiet:this.quiet, imported:[...this.imported], recent:this.recent,
          marks:Object.fromEntries(this.marks)}) !== false;
      } catch { /* Storage unavailable. */ }
    }
    this.failed = !ok;
    if (this.pending.length) {
      const batch = this.pending.splice(0);
      if (!this.quiet) this.receipt?.(batch,!this.introduced);
      this.introduced = true;
    }
  }
}

export const travel = {
  person:'On foot', dog:'On four paws', car:'By car', cyclist:'By bike',
  kayak:'By water', helicopter:'By air', motorcycle:'On two wheels', bus:'By bus', train:'By train'
};

export function travelMode(cm) {
  const e = cm.getActiveEntity();
  if (e.onBus) return 'bus';
  if (e.train) return 'train';
  if (cm.pedalBike || cm.activeMode==='car' && e.bmx) return 'cyclist';
  if (cm.activeMode==='car' && e.bike) return 'motorcycle';
  return cm.activeMode;
}
