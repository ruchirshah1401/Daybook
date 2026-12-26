/* Daybook store: synced documents with instant local updates, undo, and a browser-only fallback.
   Modes: loading, warm (showing the copy kept from the last visit; edits wait in `pending` until the synced data answers), db, local, dead.
   Collections: tasks, lists, filters, habits, counts (countdowns), focus (one doc per month), templates, cals (imported calendars), meta. */
const Store = (() => {
  const C = window.Core, COLS = ['tasks', 'lists', 'filters', 'habits', 'counts', 'focus', 'templates', 'cals', 'meta'];
  const S = {}, loaded = {}, last = {}, busy = new Map(), subs = new Set(), NS = window.DAYBOOK_NS || 'daybook-', LS = NS + 'local-v1', CACHE = NS + 'cache-v1', PEND = NS + 'pending-v1';
  COLS.forEach(c => S[c] = new Map());
  let db = null, mode = 'loading', stale = false, undo = [], timer = 0, pending = [], ctimer = 0, rev = 0, cut = false, held = false, sent = 0, ptimer = 0, taken = false, revive = null, ended = false;
  const ME = C.uid(); // each open tab keeps its own unsent changes
  const emit = () => { rev++; keep(); subs.forEach(f => f()); };
  const plain = x => x && typeof x === 'object' && !Array.isArray(x);
  const merge = (a, b) => { const o = { ...a }; for (const k in b) if (b[k] !== undefined) o[k] = plain(b[k]) && plain(o[k]) ? merge(o[k], b[k]) : b[k]; return o; };
  const clean = o => JSON.parse(JSON.stringify(o));

  const local = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch { return {}; } };
  const saveLocal = () => { try { const o = {}; COLS.forEach(c => o[c] = Object.fromEntries(S[c])); localStorage.setItem(LS, JSON.stringify(o)); } catch { } };

  /* the copy that lets the next visit draw at once, before the synced data arrives */
  function saveCache() { clearTimeout(ctimer); ctimer = 0; if (mode !== 'db') return; try { const o = {}; COLS.forEach(c => o[c] = Object.fromEntries(S[c])); localStorage.setItem(CACHE, JSON.stringify(o)); } catch { try { localStorage.removeItem(CACHE); } catch { } } }
  function keep() { if (mode === 'db' && !ctimer) ctimer = setTimeout(saveCache, 1500); }
  /* unsent changes: edits made before the synced data answered, and writes that haven't got through */
  const readPending = () => { try { const v = JSON.parse(localStorage.getItem(PEND)); return !v ? {} : Array.isArray(v) ? { old: v } : v; } catch { return {}; } };
  const asOp = (k, n) => { const i = k.indexOf('/'), o = { c: k.slice(0, i), id: k.slice(i + 1) }; return n.op === 'delete' ? { ...o, del: true } : n.op === 'set' ? { ...o, set: n.data } : { ...o, up: n.data }; };
  function savePending() {
    clearTimeout(ptimer); ptimer = 0; const own = pending.map(p => p.ops); busy.forEach((job, k) => { const n = job.cur && job.next ? fold(job.cur, job.next) : job.cur || job.next; if (n) own.push([asOp(k, n)]); });
    try { const all = readPending(); if (own.length) all[ME] = own; else delete all[ME]; if (Object.keys(all).length) localStorage.setItem(PEND, JSON.stringify(all)); else localStorage.removeItem(PEND); } catch { }
  }
  function laterPending() { if (!ptimer) ptimer = setTimeout(savePending, 40); }
  function takePending() { if (taken) return; taken = true; const v = Object.values(readPending()).flat(); if (!v.length) return; pending = v.map(ops => ({ ops, u: null })); try { localStorage.setItem(PEND, JSON.stringify({ [ME]: v })); } catch { } }
  function prime() {
    let o = null; try { o = JSON.parse(localStorage.getItem(CACHE)); } catch { } if (!o || !o.tasks || mode !== 'loading') return;
    COLS.forEach(c => { S[c] = new Map(Object.entries(o[c] || {})); });
    takePending();
    mode = 'warm'; COLS.forEach(overlay); rev++;
  }
  /* waiting edits, shown on top of whatever has arrived so far */
  function overlay(col) { pending.forEach(p => p.ops.forEach(o => { if (o.c !== col) return; const was = S[col].get(o.id); if (o.del) S[col].delete(o.id); else if (o.set) S[col].set(o.id, o.set); else if (was) S[col].set(o.id, merge(was, o.up)); })); }
  /* first full answer from the synced data: send the waiting edits, fitted to what is stored now */
  function goLive() {
    takePending(); const wait = pending; pending = []; mode = 'db'; cut = false; COLS.forEach(snap); let lost = 0;
    wait.forEach(p => {
      const ops = p.ops.map(o => {
        const has = S[o.c].has(o.id); if (o.set && has) return { c: o.c, id: o.id, up: o.set };
        if (o.up && !has) { if (o.c === 'meta' || o.c === 'focus') return { c: o.c, id: o.id, set: o.up }; lost++; return null; } return o.del && !has ? null : o;
      }).filter(Boolean), inv = apply(ops); if (p.u) p.u.inv = inv;
    });
    savePending(); if (lost) Store.onError({ code: 'gone' });
  }

  function snap(col) {
    const s = last[col]; if (!s) return;
    const m = new Map(); s.docs.forEach(d => m.set(d.id, d.data()));
    for (const k of busy.keys()) { const [c, id] = k.split('/'); if (c === col) { if (S[c].has(id)) m.set(id, S[c].get(id)); else m.delete(id); } }
    S[col] = m;
  }
  /* one write at a time per document; edits made meanwhile are folded together.
     A write that can't get through stays in `busy`, is kept on the device, and is tried again until it does. */
  const fold = (a, b) => a && b.op === 'update' && a.op !== 'delete' ? { op: a.op, data: merge(a.data, b.data) } : b;
  const FINAL = ['invalid_argument', 'quota_exceeded', 'transform_error'], GONE = ['revoked', 'not_granted', 'capability_disabled', 'capability_removed'];
  const wakers = new Set(), wake = () => { wakers.forEach(f => f()); wakers.clear(); };
  const rest = ms => new Promise(r => { const f = () => { clearTimeout(t); wakers.delete(f); r(); }, t = setTimeout(f, ms); wakers.add(f); });
  const down = x => { if (cut !== x) { cut = x; emit(); } };
  // a phone can go on reporting "no connection" after it has one, so that report only delays a write, never blocks it
  async function push(col, id, op, data) {
    const k = col + '/' + id, q = busy.get(k), add = { op, data };
    if (q) { q.next = fold(q.next, add); laterPending(); return; }
    const job = { cur: null, next: add }; busy.set(k, job); laterPending(); const ref = db.doc(k); let tries = 0;
    while (job.next) {
      const n = job.cur = job.cur ? fold(job.cur, job.next) : job.next; job.next = null; let slow = 0;
      try {
        if (navigator.onLine === false && tries < 3) throw { code: 'unavailable' };
        slow = setTimeout(() => down(true), 8000);
        await (n.op === 'delete' ? ref.delete() : n.op === 'set' ? ref.set(clean(n.data)) : ref.update(clean(n.data)));
        clearTimeout(slow); job.cur = null; tries = 0; sent++; down(false);
      } catch (e) {
        clearTimeout(slow); const code = e && e.code;
        if (FINAL.includes(code)) { job.cur = null; Store.onError(e); continue; }
        if (GONE.includes(code)) { job.next = job.next ? fold(n, job.next) : n; job.cur = null; laterPending(); down(true); return; } // kept for the next visit
        if (code !== 'resource_exhausted') down(true); held = true; laterPending(); emit();
        await rest(Math.min(30000, 1500 * 2 ** tries++) + Math.random() * 1000); if (!job.next) { job.next = n; job.cur = null; }
      }
    }
    busy.delete(k); laterPending(); if (!busy.size) { if (held) Store.onSynced(sent); held = false; sent = 0; }
    clearTimeout(timer); timer = setTimeout(() => { if (!busy.size) { COLS.forEach(snap); emit(); } }, 2500);
  }
  addEventListener('online', () => { wake(); if (revive) revive(); emit(); }); addEventListener('offline', emit); document.addEventListener('visibilitychange', () => { if (document.hidden) stash(); else { wake(); if (revive) revive(); } }); addEventListener('pagehide', () => stash());
  /* the phone may close a hidden page without warning, so nothing is left waiting on a timer */
  function stash() { savePending(); if (ctimer) saveCache(); }

  function apply(ops) {
    const inv = [];
    for (const o of ops) {
      const was = S[o.c].get(o.id); inv.push({ c: o.c, id: o.id, was, keys: o.c === 'tasks' && was && o.up ? Object.keys(o.up) : null });
      if (o.del) S[o.c].delete(o.id); else S[o.c].set(o.id, o.set ? clean(o.set) : merge(was || {}, o.up));
      if (mode === 'db') { if (o.del) push(o.c, o.id, 'delete'); else if (o.set || !was) push(o.c, o.id, 'set', S[o.c].get(o.id)); else push(o.c, o.id, 'update', o.up); }
    }
    return inv.reverse();
  }
  /* ops: [{c:'tasks', id, set:{…}} | {…, up:{…}} | {…, del:true}] */
  function commit(ops, label, quiet) {
    ops = ops.filter(Boolean); if (!ops.length) return;
    if (mode === 'loading') { Store.onError({ code: 'loading' }); return; }
    const u = quiet ? null : { inv: null, label }, inv = apply(ops); if (u) { u.inv = inv; undo.push(u); if (undo.length > 60) undo.shift(); }
    if (mode === 'local') saveLocal(); if (mode === 'warm' || mode === 'dead') { pending.push({ ops: clean(ops), u }); savePending(); }
    emit(); if (u) Store.onLabel(label);
  }
  /* the change that takes one item back; for a task only the fields that were changed, so later typing in it survives */
  const back = i => {
    if (!i.was) return { c: i.c, id: i.id, del: true }; if (!i.keys || !S[i.c].has(i.id)) return { c: i.c, id: i.id, set: i.was };
    const up = {}; i.keys.forEach(k => { up[k] = i.was[k] ?? null; }); return { c: i.c, id: i.id, up };
  };
  function undoLast() {
    const u = undo.pop(); if (!u) return false; const w = pending.findIndex(p => p.u === u);
    if (w >= 0) { pending.splice(w, 1); savePending(); u.inv.forEach(i => { const o = back(i); if (o.del) S[i.c].delete(i.id); else S[i.c].set(i.id, o.set || merge(S[i.c].get(i.id), o.up)); }); emit(); return u.label || 'last change'; }
    commit(u.inv.map(back), null, true); return u.label || 'last change';
  }

  async function start() {
    let ok = false;
    try { db = window.claude && window.claude.use ? await window.claude.use('db') : null; } catch { db = null; }
    if (!db && mode === 'warm') { cut = true; emit(); return; } // the kept copy stays usable; changes wait for the next visit
    if (!db) { const o = local(); COLS.forEach(c => { S[c] = new Map(Object.entries(o[c] || {})); loaded[c] = true; }); mode = 'local'; emit(); return; }
    listen();
  }
  /* Listens to every collection. A listener that ends because the connection failed is replaced once it can be reached
     again; edits made in between wait in `pending` and are sent by goLive. */
  function listen(tries = 0) {
    let ok = false, over = false, skips = 0; const offs = []; COLS.forEach(c => { loaded[c] = false; });
    const slow = setTimeout(() => { if (!ok) { stale = true; emit(); } }, 10000);
    const fail = e => {
      if (over) return; over = true; clearTimeout(slow); offs.forEach(f => { try { f(); } catch { } });
      mode = 'dead'; stale = true; emit(); if (GONE.includes(e && e.code)) { ended = true; return; }
      const again = () => { if (revive !== again || (navigator.onLine === false && skips++ < 3)) return; revive = null; clearInterval(t); listen(ok ? 0 : tries + 1); }, t = setInterval(again, Math.min(60000, 5000 * 2 ** tries)); revive = again; emit();
    };
    COLS.forEach(c => { if (over) return; const off = db.collection(c).onSnapshot(s => {
      if (over || (mode !== 'db' && mode !== 'loading' && s.metadata.fromCache)) return; // the kept copy is already on screen
      last[c] = s; snap(c); if (mode === 'warm' || mode === 'dead') overlay(c); if (!s.metadata.fromCache) loaded[c] = true;
      if (!ok && COLS.every(x => loaded[x])) { ok = true; stale = false; clearTimeout(slow); goLive(); }
      emit();
    }, fail); if (over) { try { off(); } catch { } } else offs.push(off); });
  }
  /* tasks typed while signed out stay in the browser until moved across */
  const stranded = () => mode === 'db' ? Object.values(local().tasks || {}).length : 0;
  function adopt() {
    const o = local(), ops = [];
    COLS.forEach(c => { if (c !== 'meta') for (const id in o[c] || {}) if (!S[c].has(id)) ops.push({ c, id, set: o[c][id] }); });
    commit(ops, 'Moved ' + ops.length + ' items into your synced Daybook'); try { localStorage.removeItem(LS); } catch { }
  }

  const DEF = { goalDay: 5, goalWeek: 25, ws: 1, work: 25, short: 5, long: 15, every: 4, auto: false, accent: 'berry', start: 'today', add: 'top', allday: '09:00', off: [0, 6], sound: true, v: {}, tagc: {} };
  const settings = () => ({ ...DEF, ...(S.meta.get('settings') || {}) });
  const setSettings = up => { commit([S.meta.has('settings') ? { c: 'meta', id: 'settings', up } : { c: 'meta', id: 'settings', set: up }], null, true); };

  /* signing out of the phone app: drops this device's copy, once everything has been sent */
  function forget() { clearTimeout(ctimer); clearTimeout(ptimer); ctimer = ptimer = 0; mode = 'loading'; pending = []; busy.clear(); try { localStorage.removeItem(CACHE); localStorage.removeItem(PEND); } catch { } }

  return {
    forget, S, COLS, start, prime, saveCache, get rev() { return rev; }, commit, undoLast, settings, setSettings, stranded, adopt, subscribe: f => subs.add(f),
    get mode() { return mode; }, get stale() { return stale; }, get canUndo() { return undo.length > 0; }, get saving() { return busy.size > 0; },
    get offline() { return mode !== 'local' && (cut || navigator.onLine === false); }, get linked() { return !!db; }, get retrying() { return mode === 'dead' && !ended; },
    get unsent() { const k = new Set(busy.keys()); pending.forEach(p => p.ops.forEach(o => k.add(o.c + '/' + o.id))); return [...k].filter(x => !x.startsWith('meta/')).length; },
    onError() { }, onLabel() { }, onSynced() { }
  };
})();
