/* Automatic backups: one copy a day, made the first time Daybook is used that day, so it holds the tasks as they were
   before that day's changes. Copies are never touched by sync. A `place` is {name, list(), read(id), write(id, text), remove(id)}. */
const DAYS = 14, MONTHS = 6, PART = 200000;
/* the newest 14, plus the first copy of each of the last 6 months */
export function expired(ids) {
  const s = [...ids].sort().reverse(), keep = new Set(s.slice(0, DAYS)), first = {};
  for (const d of s) first[d.slice(0, 7)] = d;
  Object.keys(first).sort().reverse().slice(0, MONTHS).forEach(m => keep.add(first[m]));
  return s.filter(d => !keep.has(d));
}
export const pack = Store => JSON.stringify({ app: 'daybook', v: 1, data: Object.fromEntries(Store.COLS.map(c => [c, Object.fromEntries(Store.S[c])])) });
/* what bringing a copy back would change: items deleted since, or everything as it was then */
export function changes(text, Store, all) {
  const o = JSON.parse(text), ops = [];
  if (o.app !== 'daybook') throw new Error('not a backup');
  for (const c of Store.COLS) for (const [id, v] of Object.entries((o.data || {})[c] || {})) {
    const now = Store.S[c].get(id), gone = !v.del && (!now || now.del);
    if (all ? JSON.stringify(now) !== JSON.stringify(v) : gone && c !== 'meta') ops.push({ c, id, set: v });
  }
  return ops;
}
export async function daily(place, today, Store) {
  if (!Store.S.tasks.size && !Store.S.lists.size) return false; // an empty Daybook must never push out a good copy
  const have = await place.list(); if (have.includes(today)) return false;
  await place.write(today, pack(Store)); for (const d of expired([...have, today])) await place.remove(d);
  return true;
}
/* the online place: long copies are split, because one Firestore document holds at most 1 MB; the first part is written last, so a half-sent copy is never listed */
export function online(db) {
  const all = () => db.list('backups'), key = (d, i) => 'backups/' + d + (i ? '~' + i : '');
  return {
    name: 'online',
    list: async () => (await all()).map(x => x.id).filter(x => !x.includes('~')),
    read: async d => { const m = new Map((await all()).map(x => [x.id, x.data])), h = m.get(d); let s = h.text; for (let i = 1; i < h.parts; i++) s += m.get(d + '~' + i).text; return s; },
    write: async (d, text) => { const n = Math.ceil(text.length / PART); for (let i = n - 1; i >= 0; i--) await db.doc(key(d, i)).set({ text: text.slice(i * PART, (i + 1) * PART), parts: n }); },
    remove: async d => { for (const x of await all()) if (x.id === d || x.id.startsWith(d + '~')) await db.doc('backups/' + x.id).delete(); }
  };
}
/* the phone: private app files, plus a visible copy in Documents/Daybook that outlives the app when Android allows it */
export function phone(FS, Dir, encoding) {
  const file = d => 'backups/daybook-backup-' + d + '.json', open = d => 'Daybook/daybook-backup-' + d + '.json', at = d => ({ path: file(d), directory: Dir.Data });
  return {
    name: 'phone',
    list: async () => { try { return (await FS.readdir({ path: 'backups', directory: Dir.Data })).files.map(f => /(\d{4}-\d\d-\d\d)\.json$/.exec(f.name || f)).filter(Boolean).map(m => m[1]); } catch { return []; } },
    read: async d => (await FS.readFile({ ...at(d), encoding })).data,
    write: async (d, data) => { await FS.writeFile({ ...at(d), data, encoding, recursive: true }); await FS.writeFile({ path: open(d), directory: Dir.Documents, data, encoding, recursive: true }).catch(() => { }); },
    remove: async d => { await FS.deleteFile(at(d)); await FS.deleteFile({ path: open(d), directory: Dir.Documents }).catch(() => { }); }
  };
}
