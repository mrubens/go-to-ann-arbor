// node Assets/Tools/check-passport-avatars.mjs
// Two players can have identical looks and names. Their books must survive
// editing, reordering, storage failures and returning to the same guest.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const {AvatarProfiles, AVATAR_KEY, DEFAULT_LOOK} = await import('../../Web/js/avatar-looks.js');
const {AvatarPassports} = await import('../../Web/js/passport-book.js');

const old = {name:'Sam', look:DEFAULT_LOOK};
const roster = new Map([[AVATAR_KEY, JSON.stringify({v:3, profiles:[old,old], active:1})]]);
let blocked = false;
const storage = {
  getItem:key=>roster.get(key) ?? null,
  setItem:(key,value)=>{ if (blocked) throw Error('Full'); roster.set(key,value); },
  removeItem:key=>roster.delete(key)
};
let disk = {version:1, marks:{old:{day:'2026-12-21',mode:'person'}}, recent:'old', unread:'old'};
const pages = [{id:'parks',entries:['old','new','earlier'].map(id=>({id}))}];
let imports = 0, writes = 0;
function open(profiles) {
  return new AvatarPassports(pages, profiles, {
    load:()=>structuredClone(disk),
    save:(_,value)=>{ if (blocked) return false; ++writes; disk=structuredClone(value); return true; },
    today:()=>'2026-12-22'
  }, book=>{ ++imports; book.stamp('earlier', null, '', true); });
}

const players = new AvatarProfiles(storage, ()=>0);
const shelf = open(players), {book} = shelf;
assert.equal(disk.version,2);
assert.deepEqual(Object.keys(disk.books),['avatar.old-1']);
assert.deepEqual([...book.marks.keys()],['old','earlier']);
assert.equal(book.unread,true);
assert.equal(open(new AvatarProfiles(storage)).book.recent,'old');
assert.equal(imports,1);
players.select(0);
assert.ok(shelf.select());
assert.equal(book,shelf.book);
assert.equal(book.unread,false);
assert.equal(book.marks.size,0);
book.stamp('new','dog');
players.select(1);
shelf.select();
assert.equal(book.unread,true);
assert.equal(book.marks.has('new'),false);
book.opened();
players.save(1,'Rowan',{...DEFAULT_LOOK, bag:'none'});
assert.equal(shelf.select(),false);
players.select(0);
shelf.select();
assert.deepEqual([...book.marks.keys()],['new']);
assert.equal(book.unread,true);
players.select(1);
shelf.select();
assert.equal(book.unread,false);
blocked = true;
assert.equal(players.remove(0),false);
shelf.select();
assert.ok(shelf.books.has('avatar.old-0'));
book.stamp('new','kayak');
book.flush();
assert.ok(book.failed);
blocked = false;
players.select(0);
shelf.select();
assert.equal(book.failed,false);
assert.deepEqual(Object.keys(disk.books),['avatar.old-1']);
const loaded = new AvatarProfiles(storage);
assert.equal(loaded.profiles[0].name,'Rowan');
assert.equal(open(loaded).book.marks.get('new').mode,'kayak');
players.save(-1,'Sam',DEFAULT_LOOK);
shelf.select();
assert.equal(book.marks.size,0);
assert.notEqual(players.passportKey,'avatar.old-0');
players.remove(1);
players.remove(0);
shelf.select();
const guest = players.guest.guestId;
book.stamp('new','person');
players.resetGuest();
shelf.select();
assert.equal(book.marks.size,0);
players.restoreGuest(guest);
shelf.select();
assert.equal(book.recent,'new');
assert.equal(imports,1);

disk = {version:3, future:true};
const before = writes;
const future = open(players).book;
future.stamp('old','person');
future.flush(true);
assert.equal(writes,before);
assert.equal(imports,1);
assert.equal(future.failed,true);
console.log('Avatar passports passed, including migration, duplicate names, guests, deletion and save retry.');
