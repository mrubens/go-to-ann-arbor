import { number, plates, postcard, printStamp, skyline } from './passport-art.js';
import { travel } from './passport-book.js';
import { calendarTime } from './game-clock.js';

const perSheet = 6;
const dated = mark => mark.earlier ? 'Earlier play' : [
  new Date(mark.day+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}),
  travel[mark.mode]
].filter(Boolean).join(' · ');
const arrow = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10H17M11 4L17 10L11 16"/></svg>';
const bookIcon = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 6Q9 3 2 4V18Q9 17 12 20Q15 17 22 18V4Q15 3 12 6V20"/></svg>';
const bookHTML = `
  <div class="pp-nav">
    <button id="pp-prev" aria-label="Previous page" title="Previous page [PgUp]"><kbd data-pad="LB"></kbd>${arrow}</button>
    <button id="pp-index">${bookIcon} Contents</button>
    <button id="pp-next" aria-label="Next page" title="Next page [PgDn]">${arrow}<kbd data-pad="RB"></kbd></button>
    <button id="pp-exit">Back to map <kbd data-key="Escape" data-pad="B">Esc</kbd></button>
  </div>
  <div class="pp-book">
    <section class="pp-sheet">
      <div class="pp-heading">
        ${skyline}
        <div class="pp-titleline">Ann Arbor Passport</div>
        <h2 id="pp-title"></h2>
        <div class="pp-tally" aria-live="polite" aria-atomic="true"></div>
      </div>
      <div id="pp-contents" hidden></div>
      <div id="pp-grid" role="group" aria-label="Stamps"></div>
      <div class="pp-meta">
        <div aria-live="polite" aria-atomic="true" class="pp-description">
          <strong id="pp-name"></strong>
          <div id="pp-detail"></div>
          <div id="pp-fact"></div>
          <div id="pp-source"></div>
          <button id="pp-replay" type="button" hidden></button>
        </div>
        <div class="pp-tools">
          <button class="pp-inline" id="pp-reveal">Reveal name</button>
          <button class="pp-inline" id="pp-map">Show on map</button>
        </div>
      </div>
    </section>
    ${postcard}
  </div>
  <div class="pp-foot">
    <button id="pp-quiet" aria-pressed="false"><span aria-hidden="true">✓</span> Quiet stamps</button>
    <div id="pp-failure" role="alert" hidden>Stamps saved for this session only</div>
    <div class="pp-label"></div>
    <button id="pp-gap" class="pp-go" hidden>Next clue</button>
    <button id="pp-card" class="pp-go" hidden>Postcard</button>
  </div>`;

function button(parent, cls, label, press) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.setAttribute('aria-label',label);
  b.addEventListener('click',press);
  parent.append(b);
  return b;
}

export class PassportView {
  constructor(book, map, replay) {
    this.book = book;
    this.map = map;
    this.known = new Set();
    this.nav = document.getElementById('open-passport');
    this.imprint = document.getElementById('passport-imprint');
    this.defs = document.createElement('div');
    this.defs.className = 'pp-defs';
    this.defs.innerHTML = plates;
    const root = this.root = document.createElement('dialog');
    root.id = 'a2-passport';
    root.setAttribute('aria-label','Ann Arbor Passport');
    root.innerHTML = bookHTML;
    document.body.append(this.defs,root);
    const q = this.q = s => root.querySelector(s);
    this.abort = new AbortController();
    const listen = (node,event,fn,capture=false) => node.addEventListener(event,fn,{signal:this.abort.signal,capture});
    listen(this.nav,'click',()=>this.open());
    listen(root,'cancel',e=>{e.preventDefault(); this.back();});
    listen(root,'click',e=>{
      if (e.target!==root) return;
      const r = root.getBoundingClientRect();
      if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) this.close();
    });
    listen(window,'keydown',e=>this.handleKey(e),true);
    listen(window,'pagehide',()=>book.flush(true));
    q('#pp-exit').onclick = ()=>this.close();
    q('#pp-prev').onclick = ()=>this.turn(-1);
    q('#pp-next').onclick = ()=>this.turn(1);
    q('#pp-index').onclick = ()=>this.card ? this.flip(false) : this.showContents(!this.index);
    q('#pp-gap').onclick = ()=>{
      const next = book.nextMissing(this.page,this.entry);
      if (next) this.choose(this.page,next);
    };
    q('#pp-card').onclick = ()=>this.flip(!this.card);
    q('#pp-quiet').onclick = ()=>{
      book.setQuiet(!book.quiet);
      this.preferences();
      if (book.quiet) this.dismiss();
    };
    q('#pp-reveal').onclick = ()=>{
      this.known.add(this.entry.id);
      this.draw();
      this.focus(q('#pp-map').hidden ? this.selected : q('#pp-map'));
    };
    q('#pp-replay').onclick = ()=>{
      const {ms}=this.entry.replay;
      replay(calendarTime()===ms ? null : ms);
      this.describe();
    };
    q('#pp-map').onclick = ()=>{
      const target = this.entry;
      this.known.add(target.id);
      this.close();
      this.map.showPassportPlace(target);
    };
    book.receipt = (batch,first)=>{
      if (this.receipt) this.receipt.batch.push(...batch);
      else this.receipt = {batch,first};
    };
  }

  dispose() {
    this.abort.abort();
    this.dismiss();
    this.close();
    this.root.remove();
    this.defs.remove();
    this.book.receipt = null;
  }

  dismiss() {
    this.receipt = null;
    clearTimeout(this.expire);
    this.imprint.replaceChildren();
  }

  showReceipt() {
    const {batch,first} = this.receipt;
    this.dismiss();
    if (this.book.quiet || document.body.classList.contains('hud-minimized') || this.map.isFullMapOpen) return;
    const {page,entry} = batch[0], n = this.book.count(page), total = page.entries.length;
    const el = this.imprint;
    const icon = document.createElement('div');
    icon.className = 'pp-mini';
    printStamp(icon,entry,page.entries.indexOf(entry),this.book.marks.get(entry.id),true,'imprint');
    const description = document.createElement('div');
    const label = document.createElement('strong');
    label.textContent = entry.name+' · ';
    const count = document.createElement('span');
    count.textContent = n+' of '+total+' '+page.many;
    label.append(count);
    description.append(label);
    const note = document.createElement('small');
    const extra = batch.length-1;
    const finished = batch.find(({page:p})=>this.book.count(p)===p.entries.length);
    note.textContent = [finished ? 'Postcard · '+finished.page.name : '', extra ? '+'+extra+' more' : '',
      first ? 'Map → Passport' : ''].filter(Boolean).join(' · ');
    if (note.textContent) description.append(note);
    // Put the animation on a fresh node. Two quick discoveries can
    // replace each other before a browser paints the empty status bar.
    const receipt = document.createElement('div');
    receipt.className = 'pp-receipt';
    receipt.append(icon,description);
    el.append(receipt);
    this.expire = setTimeout(()=>this.dismiss(),2400);
  }

  preferences() {
    this.q('#pp-quiet').setAttribute('aria-pressed',String(this.book.quiet));
    this.q('#pp-failure').hidden = !this.book.failed;
  }

  open() {
    if (this.root.open || !this.map.isFullMapOpen) return;
    this.dismiss();
    this.map.cancelPan();
    this.prior = document.activeElement;
    if (!this.page || this.lastStamp!==this.book.recent) {
      const recent = this.book.index.get(this.book.recent);
      this.page = recent?.page || this.book.pages[0];
      this.entry = recent?.entry || this.page.entries[0];
      this.lastStamp = this.book.recent;
    }
    this.card = this.index = false;
    this.preferences();
    this.draw();
    this.root.showModal();
    this.focus(this.selected);
  }

  focus(node) {
    if (!node) return;
    node.focus({preventScroll:true});
    node.scrollIntoView({block:'nearest',inline:'nearest'});
  }

  close() {
    if (!this.root.open) return;
    this.root.close();
    if (this.map.isFullMapOpen) this.focus(this.prior===document.body ? this.nav : this.prior);
  }

  back() {
    if (this.card) this.flip(false);
    else if (this.index) this.showContents(false);
    else this.close();
  }

  get selected() { return this.q('.pp-stamp[aria-pressed=true]'); }

  showContents(on) {
    this.index = on;
    this.card = false;
    this.draw();
    this.focus(on ? this.q('[aria-current=page]') : this.selected);
  }

  choose(page,entry) {
    this.page = page;
    this.entry = entry;
    this.index = this.card = false;
    this.draw();
    this.focus(this.selected);
  }

  turn(dir) {
    const pages = this.book.pages, n = pages.indexOf(this.page);
    let page = this.page;
    let sheet = Math.floor(page.entries.indexOf(this.entry)/perSheet)+dir;
    if (sheet<0 || sheet*perSheet>=page.entries.length) {
      page = pages[(n+dir+pages.length)%pages.length];
      sheet = dir>0 ? 0 : Math.floor((page.entries.length-1)/perSheet);
    }
    this.choose(page,page.entries[sheet*perSheet]);
  }

  draw() {
    const {book,page,entry,q,index} = this;
    const grid = q('#pp-grid'), list = q('#pp-contents');
    grid.replaceChildren();
    list.replaceChildren();
    q('#pp-seals').replaceChildren();
    q('.pp-sheet').hidden = false;
    q('.pp-card').hidden = true;
    q('#pp-index').setAttribute('aria-pressed',String(index));
    q('#pp-index').lastChild.textContent = index ? ' Stamps' : ' Contents';
    q('#pp-title').textContent = index ? 'Contents' : page.name;
    grid.hidden = q('.pp-meta').hidden = index;
    list.hidden = !index;
    q('#pp-card').hidden = index || book.count(page)!==page.entries.length;
    q('#pp-card').textContent = 'View postcard';
    const total = page.entries.length;
    const start = Math.floor(page.entries.indexOf(entry)/perSheet)*perSheet;
    q('.pp-label').textContent = index ? '' : total>perSheet
      ? (start+1)+'–'+Math.min(total,start+perSheet)+' of '+total
      : 'Page '+number(book.pages.indexOf(page));
    if (index) {
      q('#pp-gap').hidden = true;
      q('.pp-tally').textContent = 'Choose a collection';
      for (const p of book.pages) {
        const n = book.count(p), total = p.entries.length;
        const b = button(list,'pp-list-item',p.name+', '+n+' of '+total,()=>{
          const recent = book.ordered(p).at(-1);
          this.choose(p,p===page ? entry : recent || p.entries[0]);
        });
        if (p===page) b.setAttribute('aria-current','page');
        b.innerHTML = '<span></span><strong></strong><small></small>';
        b.firstChild.textContent = number(book.pages.indexOf(p));
        b.children[1].textContent = p.name;
        b.lastChild.textContent = n===total ? '✓' : n+'/'+total;
      }
      return;
    }
    q('.pp-tally').textContent = book.count(page)+' of '+total+' '+page.many;
    for (let i=start;i<Math.min(start+perSheet,total);i++) {
      const item = page.entries[i], mark = book.marks.get(item.id);
      const shown = mark || this.known.has(item.id);
      const b = button(grid,'pp-stamp',shown ? item.name+(mark ? ', '+dated(mark) : '') : 'Clue '+(i+1),()=>{
        this.entry = item;
        for (const other of grid.children) other.setAttribute('aria-pressed',String(other===b));
        this.describe();
      });
      b.setAttribute('aria-pressed',String(entry===item));
      printStamp(b,item,i,mark,shown);
    }
    this.describe();
  }

  describe() {
    const {q,book,entry,page} = this;
    const mark = book.marks.get(entry.id);
    const known = mark || this.known.has(entry.id);
    q('#pp-name').textContent = known ? entry.name : 'Clue '+number(page.entries.indexOf(entry));
    q('#pp-detail').textContent = mark ? dated(mark) : entry.hint;
    const best = Number.isFinite(mark?.bestIn) ? 'Longest '+mark.bestIn+' in' : '';
    const caught = mark?.firstIn && mark.bestIn!==mark.firstIn ? 'First '+mark.firstIn+' in' : '';
    q('#pp-fact').textContent = mark ? [mark.fact,entry.fact,caught,best].filter(Boolean).join(' · ') : page.guide;
    q('#pp-source').textContent = mark && page.source ? page.source : '';
    const when = entry.replay;
    const shortcut = q('#pp-replay');
    shortcut.hidden = !when || !!mark && page.id==='december' && calendarTime()!==when.ms;
    if (when) {
      const set = calendarTime()===when.ms;
      shortcut.textContent = set ? 'Return to now' : 'Set '+when.label;
      shortcut.title = set ? 'Use the live game clock' : 'Replay in fair weather, then visit the site';
    }
    q('#pp-reveal').hidden = !!known;
    q('#pp-map').hidden = !Number.isFinite(entry.x);
    q('#pp-gap').hidden = page.entries.length<=perSheet || !book.nextMissing(page,entry);
  }

  flip(on) {
    const {book,page,q} = this;
    this.card = on;
    q('.pp-card').hidden = !on;
    q('.pp-sheet').hidden = on;
    q('#pp-index').lastChild.textContent = on ? ' Stamps' : ' Contents';
    q('#pp-card').textContent = on ? 'Back to stamps' : 'View postcard';
    const seals = q('#pp-seals');
    seals.replaceChildren();
    if (!on) {
      q('.pp-label').textContent = this.leafLabel;
      this.focus(this.selected);
      return;
    }
    this.leafLabel = q('.pp-label').textContent;
    q('.pp-label').textContent = 'Page '+number(book.pages.indexOf(page));
    const visits = book.ordered(page);
    const a = visits[0], b = visits.at(-1);
    q('.pp-edition').textContent = page.name+' · All '+visits.length+' '+page.many;
    const earlier = book.marks.get(a.id).earlier;
    q('#pp-line').textContent = earlier
      ? (page.id==='fish' ? 'Eleven kinds of fish in the Huron.' : 'Six firsts in Ann Arbor.')
      : 'From '+(a.label||a.name)+' to '+(b.label||b.name)+'.';
    q('#pp-memory').textContent = book.memory(page,visits) || 'Collected in Ann Arbor · '+dated(book.marks.get(b.id));
    visits.forEach(item=>{
      const stamp = document.createElement('div');
      const mark = book.marks.get(item.id);
      stamp.setAttribute('role','img');
      stamp.setAttribute('aria-label',item.name+', '+dated(mark));
      stamp.title = item.name+' · '+dated(mark);
      seals.append(stamp);
      printStamp(stamp,item,page.entries.indexOf(item),mark,true,'card');
    });
    // Keep focus on a visible control while reading down a long postcard.
    if (this.root.scrollHeight>this.root.clientHeight) this.focus(q('#pp-index'));
    else this.focus(q('#pp-card'));
    this.root.scrollTop = 0;
  }

  handleKey(e) {
    if (!this.map.isFullMapOpen || e.altKey || e.metaKey || e.ctrlKey) return;
    if (!this.root.open) {
      if (e.code!=='KeyP' || e.target?.matches('input,textarea,[contenteditable=true]')) return;
      if (!e.repeat) this.open();
    } else {
      e.stopImmediatePropagation();
      if (e.key==='Tab') return;
      if (e.key.startsWith('Arrow')) this.move(e.key.slice(5));
      else if (e.repeat) { e.preventDefault(); return; }
      else if (e.key==='Escape' || e.code==='KeyP') this.back();
      else if (e.key==='PageUp' || e.key==='PageDown') this.turn(e.key==='PageUp' ? -1 : 1);
      else if (e.key==='Enter' || e.code==='Space') document.activeElement?.click();
      else if (e.code==='KeyM') this.map.toggleFullMap(false);
    }
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  // Spatial navigation works in both orientations, including the two-column
  // phone layout. The native order stays available for Tab and screen readers.
  move(dir) {
    const active = document.activeElement;
    const rect = el=>el.getBoundingClientRect();
    const a = rect(active);
    const horizontal = dir==='Right'||dir==='Left', sign = dir==='Right'||dir==='Down' ? 1 : -1;
    if (this.card && !horizontal) {
      const {root} = this, remaining = root.scrollHeight-root.clientHeight-root.scrollTop;
      if (sign>0 ? remaining>1 : root.scrollTop>1) {
        root.scrollTop += sign*root.clientHeight*.65;
        if (sign>0 && root.scrollHeight-root.clientHeight-root.scrollTop<=1) this.focus(this.q('#pp-card'));
        if (sign<0 && root.scrollTop<=1) this.focus(this.q('#pp-index'));
        return;
      }
    }
    let winner, best = Infinity;
    for (const b of this.root.querySelectorAll('button')) {
      if (b===active || !b.getClientRects().length) continue;
      const r = rect(b);
      const x = r.left+r.width/2-a.left-a.width/2, y = r.top+r.height/2-a.top-a.height/2;
      const forward = sign*(horizontal?x:y), side = Math.abs(horizontal?y:x);
      if (forward<=2) continue;
      const score = forward+side*2;
      if (score<best) {best=score; winner=b;}
    }
    this.focus(winner);
  }

  gamepad(input) {
    if (!this.root.open) {
      if (input.page!==1 || !this.map.isFullMapOpen) return false;
      this.open();
    } else if (input.page) this.turn(input.page);
    else if (input.go) document.activeElement?.click();
    else if (input.search) this.showContents(!this.index);
    else {
      const {x,y} = input.move;
      const edge = input.dx || input.dy, now = performance.now();
      if (!edge && Math.max(Math.abs(x),Math.abs(y))<.55) this.repeat = 0;
      else if (edge || !this.repeat || now>this.repeat) {
        const dx = edge ? input.dx : x, dy = edge ? input.dy : y;
        this.move(Math.abs(dx)>Math.abs(dy) ? (dx>0?'Right':'Left') : (dy>0?'Down':'Up'));
        this.repeat = now+(this.repeat?200:380);
      }
    }
    return true;
  }
}
