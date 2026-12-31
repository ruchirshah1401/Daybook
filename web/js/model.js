/* Daybook model: what each view contains, and the operations that change tasks. */
const C = window.Core, S = Store.S;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PRI = { 1: 'High', 2: 'Medium', 3: 'Low', 4: 'None' };
const QUAD = { 1: 'Do now', 2: 'Schedule', 3: 'Delegate or do quickly', 4: 'Later or drop' };
const COLORS = ['#c0392b', '#c26a00', '#a08000', '#2e8b57', '#0b7a80', '#2463c9', '#6a4bc4', '#b01e62', '#8a5a44', '#6d6072'];
const CNAMES = ['Red', 'Orange', 'Mustard', 'Green', 'Teal', 'Blue', 'Purple', 'Pink', 'Brown', 'Grey'];
const color = c => /^#[0-9a-f]{3,8}$/i.test(c || '') ? c : '#96899c';

/* results kept until the stored data next changes */
const memo = f => { let at = -1, v; return () => { if (at !== Store.rev) { at = Store.rev; v = f(); } return v; }; };
const allTasks = memo(() => [...S.tasks].map(([id, t]) => ({ tags: [], pri: 4, list: 'inbox', ord: 0, rem: [], ...t, id })));
const byParent = memo(() => { const m = new Map(); allTasks().forEach(t => { if (t.parent) m.has(t.parent) ? m.get(t.parent).push(t) : m.set(t.parent, [t]); }); return m; });

const Model = {
  tasks: () => [...allTasks()],
  kids: id => byParent().get(id) || [],
  task(id) { const t = S.tasks.get(id); return t ? { tags: [], pri: 4, list: 'inbox', ord: 0, rem: [], ...t, id } : null; },
  list(id) { const l = S.lists.get(id); return id === 'inbox' || !id ? { name: 'Inbox', color: '#96899c', ...(l || {}), id: 'inbox' } : l ? { secs: [], ...l, id } : null; },
  lists: () => [...S.lists].filter(([id]) => id !== 'inbox').map(([id, l]) => ({ secs: [], ...l, id })).sort((a, b) => (a.ord || 0) - (b.ord || 0)),
  coll: c => [...S[c]].map(([id, x]) => ({ ...x, id })).sort((a, b) => (a.ord || 0) - (b.ord || 0)),
  open: t => !t.done && !t.del,
  /* description text; checklist items saved by the first version are shown as list rows in it */
  desc: t => [t.desc, ...(t.check || []).map(c => `- [${c.d ? 'x' : ' '}] ${c.t}`)].filter(Boolean).join('\n'),
  ticks(t) { const m = [...Model.desc(t).matchAll(/^\s*[-*] \[([ xX])\]/gm)]; return [m.filter(x => x[1] !== ' ').length, m.length]; },
  children: (id, all) => all.filter(t => t.parent === id),
  descend(id, all) { const out = []; const go = p => all.filter(t => t.parent === p).forEach(t => { out.push(t); go(t.id); }); go(id); return out; },
  tags() { const n = {}; Model.tasks().forEach(t => { if (!t.del) t.tags.forEach(g => { n[g] = (n[g] || 0) + (t.done ? 0 : 1); }); }); return Object.entries(n).sort((a, b) => a[0].localeCompare(b[0])); },
  tagColor: g => color(Store.settings().tagc[g] || '#0b7a80'),
  archived() { const a = new Set(), L = Model.lists(); L.forEach(l => { if (l.arch) a.add(l.id); }); let n; do { n = a.size; L.forEach(l => { if (a.has(l.parent)) a.add(l.id); }); } while (a.size > n); return a; },
  overdue(t, td = C.today()) { if (!t.due || t.done) return false; const e = t.end || t.due; return e < td || (e === td && !!t.time && C.mins(t.time) + (t.dur || 0) < new Date().getHours() * 60 + new Date().getMinutes()); },
  nextOrd: () => Math.max(0, ...[...S.tasks.values()].map(t => t.ord || 0)) + 1024,

  /* order values for n new main tasks, kept in the sequence typed, at the end chosen in Preferences */
  newOrds(n = 1) {
    if (Store.settings().add === 'bottom') { const a = Model.nextOrd(); return Array.from({ length: n }, (_, i) => a + i * 1024); }
    const a = Math.min(0, ...[...S.tasks.values()].map(t => t.ord || 0)); return Array.from({ length: n }, (_, i) => a - (n - i) * 1024);
  },

  make(o) {
    return { t: '', desc: '', list: 'inbox', sec: null, parent: null, pri: 4, tags: [], due: null, time: null, dur: null, end: null, deadline: null, rep: null, rem: [], rs: null, done: 0, wont: false, del: 0, pin: false, kind: 'task', check: [], cm: [], files: [], pomo: 0, fu: null, dlt: null, dlat: Date.now(), dlog: [], began: 0, ord: Model.nextOrd(), made: Date.now(), ...o };
  },
  /* turns a parsed quick-add line into operations; creates the list when its name is new */
  fromParse(p, base = {}, extra = {}) {
    const ops = []; let list = p.list || base.list || 'inbox';
    if (p.newList) { list = C.uid(); ops.push({ c: 'lists', id: list, set: { name: p.newList, color: COLORS[S.lists.size % COLORS.length], ord: Date.now(), secs: [] } }); }
    const id = C.uid(), o = {
      ...base, t: p.title || 'Untitled', list, sec: p.sec || (list === (base.list || 'inbox') ? base.sec || null : null), pri: p.pri || base.pri || 4, tags: [...new Set([...(base.tags || []), ...p.tags])],
      due: p.date || base.due || null, time: p.time || base.time || null, dur: p.dur || base.dur || null, end: p.end || null, deadline: p.deadline || base.deadline || null, dlt: p.deadline ? p.dlt || null : base.dlt || null, rep: p.rep || null, rem: p.rem || base.rem || [], ...extra
    };
    ops.push({ c: 'tasks', id, set: Model.make(o) }); return { ops, id };
  },

  /* ---- reminder schedule: task.rs = {wd, times, from, until} (see C.slots), separate from task.rem, which counts back from the due date ---- */
  rsText(r) {
    const at = ' at ' + r.times.map(C.fmtTime).join(', '); if (r.from && r.from === r.until) return C.fmtDate(r.from) + at;
    return C.repText(C.rep(r.wd.length ? { f: 'w', wd: r.wd } : {})) + at + (r.from && r.from > C.today() ? ' from ' + C.fmtDate(r.from) : '') + (r.until ? (r.until < C.today() ? ', ended ' : ' until ') + C.fmtDate(r.until) : '');
  },
  /* a repeating task stays quiet between being ticked and its next date, and a moment task.rem already covers isn't repeated */
  rsSlots(t, a, b) { const r = t.rs; if (!r || !Model.open(t) || t.kind === 'note') return [];
    const due = t.due && C.D(t.due).setHours(0, C.mins(t.time || Store.settings().allday), 0, 0); return C.slots(t.rep && t.due && t.due > (r.from || '') ? { ...r, from: t.due } : r, a, b).filter(x => !due || !t.rem.some(m => due - m * 6e4 === x)); },

  /* ---- follow-ups: task.fu = {n, u: d|w|m, wd: days of the week when u is w, time, next, until, who, goal, at, log: [{at, k: note|close, t, next}], closed, off} ---- */
  fuOn: t => !!t.fu && !t.fu.closed && !t.fu.off,
  fuText: f => C.repText(C.rep({ f: f.u, n: f.n, wd: f.wd || [] })) + (f.time ? ' at ' + C.fmtTime(f.time) : ''),
  /* the check-in after `from`; the last one falls on the end of the range, and null means the range is over */
  fuNext(f, from = C.today()) { const d = f.u === 'w' && f.wd && f.wd.length ? C.nextOcc(C.rep({ f: 'w', n: f.n, wd: f.wd }), from, Store.settings().ws) : f.u === 'm' ? C.addMonths(from, f.n) : C.add(from, f.n * (f.u === 'w' ? 7 : 1)); return f.until && d > f.until ? (from < f.until ? f.until : null) : d; },
  /* the first check-in can still be today when today is on the schedule and its time hasn't passed */
  fuFirst(f) { const td = C.today(); return (f.time || f.wd.length) && f.n === 1 && (f.wd.length ? f.wd.includes(C.dow(td)) : f.u === 'd') && C.D(td).setHours(0, C.mins(f.time || Store.settings().allday), 0, 0) > Date.now() ? td : Model.fuNext(f); },
  /* when to alert after a and up to b (ms); one with chosen days or a time keeps alerting on schedule until there is a check-in */
  fuSlots(t, a, b, allday) {
    const f = t.fu, out = [], end = C.iso(new Date(b)), again = f.time || (f.wd && f.wd.length);
    for (let d = f.next, i = 0; d && d <= end && i < 5000; d = again ? Model.fuNext(f, d) : null, i++) { const x = C.D(d).setHours(0, C.mins(f.time || allday), 0, 0); if (x > a && x <= b) out.push(x); }
    return out;
  },
  fuNew(o, old) { const f = { n: o.n || 1, u: o.u || 'w', wd: o.wd || [], time: o.time || null, until: o.until || null, who: o.who || '', goal: o.goal || '', at: (old && !old.closed && !old.off && old.at) || Date.now(), log: (old && old.log) || [], closed: 0, off: false }; f.next = o.next || Model.fuFirst(f) || f.until; return f; },
  fuClose: (t, note = '') => Model.fuOn(t) ? { fu: { ...t.fu, closed: Date.now(), next: null, log: [...t.fu.log, { at: Date.now(), k: 'close', t: note }] } } : {},
  fuReopen: t => t.fu && t.fu.closed ? { fu: { ...t.fu, closed: 0, until: null, at: Date.now(), next: Model.fuNext({ ...t.fu, until: null }) } } : {},
  fuState(t) {
    const f = t.fu, td = C.today(), last = f.log[f.log.length - 1], since = C.diff(td, C.iso(new Date(last ? Math.max(last.at, f.at) : f.at))), ended = !f.next, late = ended ? 0 : C.diff(td, f.next), due = ended || late >= 0, quiet = since >= Math.max(7, 1.5 * f.n * { d: 1, w: 7, m: 30 }[f.u]);
    return { last, since, ended, late, due, quiet, need: due || quiet };
  },
  /* open steps that sit above any of these in the same task and aren't being ticked with them */
  earlier(ids) {
    const set = new Set(ids), out = new Map();
    ids.forEach(id => { const t = Model.task(id); if (t && !t.done && t.parent && !set.has(t.parent)) Model.kids(t.parent).forEach(k => { if (Model.open(k) && k.kind !== 'note' && k.ord < t.ord && !set.has(k.id)) out.set(k.id, k); }); });
    return [...out.values()].sort((a, b) => a.ord - b.ord);
  },
  follows() { const arch = Model.archived(); return Model.tasks().filter(t => Model.open(t) && t.kind !== 'note' && Model.fuOn(t) && !arch.has(t.list)).map(t => ({ t, s: Model.fuState(t) })); },
  checkIn(t, note, next, doneIds = []) {
    const f = t.fu, ops = [{ c: 'tasks', id: t.id, up: { fu: { ...f, next, until: f.until && next > f.until ? null : f.until, log: [...f.log, { at: Date.now(), k: 'note', t: note, next }] } } }];
    doneIds.forEach(id => { const k = Model.task(id); if (k && !k.done) ops.push(...Model.complete(k).ops.filter(o => !ops.some(x => x.id === o.id))); });
    Store.commit(ops, 'Check-in saved. Next: ' + C.fmtDate(next));
  },

  /* ---- deadlines: deadline (day) + dlt (time, or null for the end of that day), dur (how long it takes), began (when work started),
     dlat (when this deadline was set), dlog [{at, from, why}] (one entry each time it was pushed back), dlmute (no alerts) ---- */
  dlAt: t => t.deadline ? C.D(t.deadline).setHours(0, t.dlt ? C.mins(t.dlt) : 1439, 0, 0) : 0,
  /* the latest moment to start, counting back only through 8 am to 10 pm so nobody is told to start at 3 am */
  startBy(at, dur) {
    let t = at, need = dur * 6e4;
    for (let i = 0; i < 60; i++) { const d = new Date(t), a = new Date(d).setHours(8, 0, 0, 0), e = Math.min(t, new Date(d).setHours(22, 0, 0, 0)); if (e - a >= need) return e - need; if (e > a) need -= e - a; t = C.D(C.add(C.iso(d), -1)).setHours(22, 0, 0, 0); }
    return t;
  },
  dlState(t, now = Date.now()) {
    const at = Model.dlAt(t), left = at - now, last = t.dur ? Model.startBy(at, t.dur * 1.25) : 0, // a quarter extra, because work runs over
      hard = t.dur ? Model.startBy(at, t.dur) : at - 1, plan = t.due && t.time ? C.D(t.due).setHours(0, C.mins(t.time), 0, 0) : 0, from = Math.min(t.dlat || t.made || now, now), missed = left <= 0, fit = !!plan && plan <= hard; // fit: the planned start leaves enough time
    const need = !missed && !t.began && (fit ? now >= plan : last && now >= last), late = !missed && !t.began && plan > now && !fit;
    return { at, left, last, plan, fit, missed, need: !!need, late: !!late, tight: !missed && !t.began && !!t.dur && left < t.dur * 6e4, used: missed ? 1 : Math.max(0, Math.min(1, (now - from) / Math.max(1, at - from))), moved: (t.dlog || []).length, key: missed ? 0 : need ? 1 : t.began ? 2 : 3 };
  },
  deadlines() { const arch = Model.archived(); return Model.tasks().filter(t => Model.open(t) && t.kind !== 'note' && t.deadline && !arch.has(t.list)).map(t => ({ t, s: Model.dlState(t) })).sort((a, b) => a.s.key - b.s.key || a.s.at - b.s.at); },
  /* the alerts a deadline brings: one when it is time to start, one when it is missed */
  dlAlerts(t) {
    if (!t.deadline || !Model.open(t) || t.dlmute) return []; const s = Model.dlState(t), out = [], from = t.dlat || t.made || 0, day = (n, time) => C.D(C.add(t.deadline, n)).setHours(0, C.mins(time), 0, 0), all = Store.settings().allday;
    const put = (k, at, msg) => { if (at > from && !out.some(x => Math.abs(x.at - at) < 6e5)) out.push({ k, at, msg }); };
    if (t.dlt) put('now', s.at, 'Time’s up. Finish it, move it or drop it');
    if (!t.began) {
      if (s.plan && s.plan < s.at && !(t.rem || []).includes(0)) put('go', s.plan, 'Time to start');
      if (s.last && !s.fit) put('last', s.last, `Start now to finish on time. It takes ${C.fmtDur(t.dur)}`);
    }
    if (!t.dlt) put('late', day(1, all), 'The deadline has passed. Finish it, move it or drop it');
    return out.sort((a, b) => a.at - b.at);
  },
  /* v: {deadline, dlt, dur, due, time, why}. A later deadline counts as a move. */
  setDeadline(t, v) {
    const { why, ...up } = v, was = Model.dlAt(t), at = Model.dlAt(up); if ((up.due || null) === (t.due || null)) delete up.due;
    if (!at) Object.assign(up, { dlog: [], dlmute: false }); else if (at !== was) { up.dlat = Date.now(); if (was && at > was) up.dlog = [...(t.dlog || []), { at: Date.now(), from: was, why: why || '' }]; }
    Model.patch([t.id], up, !at ? (was ? 'Deadline removed' : 'Saved') : !was ? 'Deadline set' : at > was ? 'Deadline moved' : 'Deadline saved');
  },

  complete(t, wont = false, note = '') {
    const all = Model.tasks(), now = Date.now(), ops = [], ws = Store.settings().ws;
    if (t.rep && !wont) {
      const nx = C.advance(t, new Date(), ws);
      if (nx) {
        const { id, ...body } = t;
        ops.push({ c: 'tasks', id: C.uid(), set: { ...body, rep: null, done: now, of: t.id, parent: null, pin: false, cm: [], files: [], ...Model.fuClose(t, note) } });
        ops.push({ c: 'tasks', id: t.id, up: { ...nx, began: 0, dlog: [], dlat: now, ...(Model.fuOn(t) ? { fu: { ...t.fu, at: now, log: [], next: Model.fuNext(t.fu) || t.fu.next } } : {}), check: [], desc: Model.desc(t).replace(/^(\s*[-*] )\[[xX]\]/gm, '$1[ ]') } });
        Model.descend(t.id, all).forEach(k => { if (k.done && !k.del) ops.push({ c: 'tasks', id: k.id, up: { done: 0, ...Model.fuReopen(k) } }); });
        return { ops, label: 'Done. Next: ' + C.fmtDate(nx.due) + (nx.time ? ', ' + C.fmtTime(nx.time) : '') };
      }
    }
    ops.push({ c: 'tasks', id: t.id, up: { done: now, wont, ...Model.fuClose(t, note) } });
    Model.descend(t.id, all).forEach(k => { if (Model.open(k)) ops.push({ c: 'tasks', id: k.id, up: { done: now, wont, ...Model.fuClose(k) } }); });
    return { ops, label: (wont ? 'Marked won’t do' : Model.fuOn(t) ? 'Closed' : 'Completed') + ': ' + t.t + (t.deadline && !wont && now < Model.dlAt(t) ? `, ${C.fmtLeft(Model.dlAt(t) - now)} early` : '') };
  },
  /* unticking the newest finished copy of a repeating task puts the series back a step instead of leaving two; null when the series has moved on */
  stepBack(c) {
    const s = c.of && Model.task(c.of); if (!s || !Model.open(s) || !s.rep || Model.tasks().some(x => x.of === c.of && x.done > c.done && !x.del)) return null;
    const rep = { ...s.rep, left: s.rep.left ? s.rep.left + 1 : 0 }, nx = C.advance({ ...c, rep }, new Date(c.done), Store.settings().ws); if (!nx || nx.due !== s.due || (nx.time && nx.time !== s.time)) return null;
    const up = { due: c.due, time: c.time, end: c.end, deadline: c.deadline, rep }, plain = Model.desc(c).replace(/^(\s*[-*] )\[[xX]\]/gm, '$1[ ]');
    if (Model.desc(s) === plain) Object.assign(up, { desc: Model.desc(c), check: [] });
    if (c.fu && Model.fuOn(s) && !s.fu.log.length) up.fu = { ...c.fu, closed: 0, next: s.fu.next, log: c.fu.log.filter(x => x.k !== 'close' || x.at < c.fu.closed) };
    return [{ c: 'tasks', id: s.id, up }, { c: 'tasks', id: c.id, del: true }];
  },
  toggle(ids) {
    const ts = ids.map(Model.task).filter(Boolean); if (!ts.length) return;
    const reopen = ts.every(t => t.done), all = Model.tasks(), ops = []; let label = '';
    ts.forEach(t => { if (reopen) { const back = Model.stepBack(t); if (back) return ops.push(...back); ops.push({ c: 'tasks', id: t.id, up: { done: 0, wont: false, ...Model.fuReopen(t) } }); Model.descend(t.id, all).forEach(k => { if (k.done === t.done && !k.del) ops.push({ c: 'tasks', id: k.id, up: { done: 0, wont: false, ...Model.fuReopen(k) } }); }); } // subtasks ticked along with it come back too
      else if (!t.done) { const r = Model.complete(t); ops.push(...r.ops); label = r.label; } });
    const seen = new Map(); ops.forEach(o => seen.set(o.id, o));
    Store.commit([...seen.values()], reopen ? 'Reopened' : ts.length > 1 ? ts.length + ' tasks completed' : label);
  },
  patch(ids, up, label, quiet, extra = []) {
    const all = up.list ? Model.tasks() : null, ops = [...extra];
    ids.forEach(id => {
      const t = Model.task(id); if (!t) return; const u = { ...up };
      if ('due' in u && u.due && t.end && t.due && !('end' in u)) u.end = C.add(u.due, C.diff(t.end, t.due));
      if ('due' in u && !u.due) Object.assign(u, { time: null, end: null, rep: null, dur: ('deadline' in u ? u.deadline : t.deadline) ? ('dur' in u ? u.dur : t.dur) : null });
      if (u.list && u.list !== t.list) { if (!('sec' in u)) u.sec = null; if (!('parent' in u)) u.parent = null; Model.descend(id, all).forEach(k => ops.push({ c: 'tasks', id: k.id, up: { list: u.list, sec: null } })); }
      ops.push({ c: 'tasks', id, up: u });
    });
    Store.commit(ops, label, quiet);
  },
  trash(ids) { const all = Model.tasks(), now = Date.now(), set = new Set(ids); ids.forEach(i => Model.descend(i, all).forEach(k => set.add(k.id))); Store.commit([...set].map(id => ({ c: 'tasks', id, up: { del: now } })), set.size > 1 ? set.size + ' tasks moved to trash' : 'Moved to trash'); },
  purge(ids) { Store.commit(ids.map(id => ({ c: 'tasks', id, del: true })), ids.length + (ids.length === 1 ? ' task' : ' tasks') + ' deleted for good'); },
  duplicate(id) {
    const all = Model.tasks(), ops = []; const go = (t, parent, top) => { const n = C.uid(), { id: _, ...b } = t; ops.push({ c: 'tasks', id: n, set: { ...b, parent, t: top ? t.t + ' (copy)' : t.t, done: 0, made: Date.now(), ord: (t.ord || 0) + .5, cm: [], began: 0, dlog: [], dlat: Date.now(), fu: Model.fuOn(t) ? Model.fuNew(t.fu) : null } }); Model.children(t.id, all).filter(Model.open).forEach(k => go(k, n)); };
    const t = Model.task(id); go(t, t.parent, true); Store.commit(ops, 'Duplicated');
  },

  /* ---- views ---- */
  NAMES: { inbox: 'Inbox', today: 'Today', tomorrow: 'Tomorrow', week: 'Upcoming', follow: 'Follow-ups', deadlines: 'Deadlines', all: 'All tasks', pinned: 'Pinned', notes: 'Notes', done: 'Completed', wont: 'Won’t do', trash: 'Trash', cal: 'Calendar', matrix: 'Priority matrix', timeline: 'Timeline', focus: 'Focus', habits: 'Habits', stats: 'Statistics', counts: 'Countdowns', prefs: 'Preferences', templates: 'Templates' },
  resolve(v) {
    const all = Model.tasks(), td = C.today(), arch = Model.archived(), live = all.filter(t => !t.del && !arch.has(t.list)), out = { id: v, title: Model.NAMES[v] || 'Not found', base: {}, group: 'none', all, p: {} };
    const both = f => { const m = live.filter(f); out.tasks = m.filter(t => !t.done); out.doneT = m.filter(t => t.done).sort((a, b) => b.done - a.done); };
    if (v === 'today') { both(t => t.kind !== 'note' && ((t.done && C.iso(new Date(t.done)) === td) || (!t.done && ((!!t.due && t.due <= td) || (t.deadline && (t.deadline <= td || (t.dur && !t.began && C.iso(new Date(Model.dlState(t).last)) <= td))))))); out.group = 'date'; out.base = { due: td }; }
    else if (v === 'tomorrow') { both(t => t.due === C.add(td, 1)); out.base = { due: C.add(td, 1) }; }
    else if (v === 'week') { both(t => !!t.due && !t.done); out.group = 'date'; out.base = { due: td }; }
    else if (v === 'all') { both(t => t.kind !== 'note'); out.group = 'list'; }
    else if (v === 'pinned') both(t => t.pin);
    else if (v === 'notes') both(t => t.kind === 'note');
    else if (v === 'done') { out.tasks = []; out.doneT = live.filter(t => t.done && !t.wont).sort((a, b) => b.done - a.done); }
    else if (v === 'wont') { out.tasks = []; out.doneT = live.filter(t => t.done && t.wont).sort((a, b) => b.done - a.done); }
    else if (v === 'trash') { out.tasks = all.filter(t => t.del).sort((a, b) => b.del - a.del); out.doneT = []; }
    else if (v === 'inbox' || v.startsWith('l-')) {
      const l = Model.list(v === 'inbox' ? 'inbox' : v.slice(2)); if (!l) { out.missing = true; out.tasks = []; out.doneT = []; return out; }
      const kids = l.folder ? new Set(Model.lists().filter(x => x.parent === l.id).map(x => x.id)) : null;
      const m = all.filter(t => !t.del && (kids ? kids.has(t.list) : t.list === l.id)); out.tasks = m.filter(t => !t.done); out.doneT = m.filter(t => t.done).sort((a, b) => b.done - a.done);
      Object.assign(out, { title: l.name, list: l, group: kids ? 'list' : 'section', base: kids ? {} : { list: l.id } });
    } else if (v.startsWith('t-')) { const g = v.slice(2); both(t => t.tags.includes(g)); Object.assign(out, { title: '@' + g, tag: g, base: { tags: [g] } }); }
    else if (v.startsWith('f-')) {
      const f = S.filters.get(v.slice(2)); if (!f) { out.missing = true; out.tasks = []; out.doneT = []; return out; }
      Object.assign(out, { title: f.name, filter: { ...f, id: v.slice(2) } });
      try { const parts = f.q.split(',').map(q => C.compile(q, { lists: Model.lists() })); both(t => parts.some(p => p(t))); if (parts.length > 1) { out.parts = f.q.split(',').map((q, i) => ({ title: q.trim(), f: parts[i] })); out.group = 'parts'; } }
      catch (e) { out.error = e.message; out.tasks = []; out.doneT = []; }
    } else { out.tasks = live.filter(t => !t.done); out.doneT = live.filter(t => t.done); }
    // undated subtasks come along with a dated parent, without adding to the count
    out.extra = new Set(); out.main = out.tasks.length;
    if (['today', 'tomorrow', 'week'].includes(v)) { const ids = new Set(out.tasks.map(t => t.id)); out.tasks.slice().forEach(p => Model.descend(p.id, live).forEach(k => { if (!k.done && !k.due && !ids.has(k.id)) { ids.add(k.id); out.extra.add(k.id); out.tasks.push(k); } })); }
    const p = Store.settings().v[v] || {}; out.p = { layout: 'list', done: v === 'today', sort: 'manual', ...p, group: p.group || out.group };
    return out;
  },
  sorter(k) {
    const due = t => (t.due || '9999') + (t.time || '99:99');
    return { manual: (a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || a.ord - b.ord, smart: (a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || due(a).localeCompare(due(b)) || a.pri - b.pri || a.ord - b.ord, date: (a, b) => due(a).localeCompare(due(b)) || a.ord - b.ord, pri: (a, b) => a.pri - b.pri || due(a).localeCompare(due(b)), name: (a, b) => a.t.localeCompare(b.t), made: (a, b) => b.made - a.made, deadline: (a, b) => ((a.deadline || '9999') + (a.dlt || '99')).localeCompare((b.deadline || '9999') + (b.dlt || '99')) }[k] || ((a, b) => a.ord - b.ord);
  },
  /* column order is saved per view and per grouping; day columns are remembered by position (d0 is today) */
  colKey: (g, k) => g === 'date' && /^\d{4}-/.test(k) ? 'd' + C.diff(k, C.today()) : k,
  settingsOp: up => ({ c: 'meta', id: 'settings', [S.meta.has('settings') ? 'up' : 'set']: up }),
  moveCol(r, key, target, after) {
    const g = r.p.group, saved = (r.p.cols || {})[g] || [], arr = [...saved]; key = Model.colKey(g, key); target = Model.colKey(g, target);
    Model.groups(r, true).forEach(x => { const k = Model.colKey(g, x.key); if (!arr.includes(k)) arr.push(k); });
    const was = arr.join(); arr.splice(arr.indexOf(key), 1); arr.splice(arr.indexOf(target) + (after ? 1 : 0), 0, key); if (arr.join() === was || key === target) return;
    const ops = [Model.settingsOp({ v: { [r.id]: { cols: { [g]: arr } } } })];
    if (g === 'section' && r.list && r.list.secs) ops.push({ c: 'lists', id: r.list.id, up: { secs: [...r.list.secs].sort((a, b) => arr.indexOf(a.id) - arr.indexOf(b.id)) } });
    Store.commit(ops, 'Column moved');
  },
  /* board colours, saved per view and grouping: all is the whole board, k_… one column, 'none' keeps one column plain on a coloured board */
  colTint(r, key) { const m = (r.p.colc || {})[r.p.group] || {}, c = key !== '*' && m['k_' + Model.colKey(r.p.group, key)] || m.all; return /^#[0-9a-f]{6}$/i.test(c || '') ? c : ''; },
  setTint(r, key, c) {
    const g = r.p.group, m = (r.p.colc || {})[g] || {}, up = {};
    if (key === '*') { Object.keys(m).forEach(k => up[k] = ''); up.all = c; } else up['k_' + Model.colKey(g, key)] = c || (m.all ? 'none' : '');
    Store.commit([Model.settingsOp({ v: { [r.id]: { colc: { [g]: up } } } })], key === '*' ? 'Board colour changed' : 'Column colour changed');
  },
  /* fixes a sorted (or tied) view into the order on screen with one task moved, and switches it to "My order" */
  resequence(r, id, near, after) {
    const seq = [], seen = new Set([id]); Model.groups(r).forEach(x => x.tasks.forEach(t => { if (!seen.has(t.id)) { seen.add(t.id); seq.push(t); } }));
    const me = Model.task(id); seq.splice(seq.findIndex(t => t.id === near) + (after ? 1 : 0), 0, me);
    const v = seq.map(t => t.ord).sort((a, b) => a - b); for (let i = 1; i < v.length; i++) if (v[i] <= v[i - 1]) v[i] = v[i - 1] + 1;
    const extra = seq.map((t, i) => t.id !== id && t.ord !== v[i] ? { c: 'tasks', id: t.id, up: { ord: v[i] } } : null).filter(Boolean);
    if (r.p.sort !== 'manual' || !r.p.free) extra.push(Model.settingsOp({ v: { [r.id]: { sort: 'manual', free: true } } }));
    return { ord: v[seq.indexOf(me)], extra };
  },

  /* puts an open subtask before or after another one of the same task */
  moveKid(id, near, after) {
    const me = Model.task(id), was = Model.kids(me.parent).filter(Model.open).sort((a, b) => a.ord - b.ord), seq = was.filter(t => t.id !== id), at = seq.findIndex(t => t.id === near); if (at < 0) return;
    const i = at + (after ? 1 : 0), a = seq[i - 1], b = seq[i]; seq.splice(i, 0, me); if (seq.every((t, n) => t.id === was[n].id)) return;
    let ord = a && b ? (a.ord + b.ord) / 2 : a ? a.ord + 1024 : b.ord - 1024, extra = [];
    if (a && b && !(ord > a.ord && ord < b.ord)) { // no room between them, so the whole set is numbered again
      const v = seq.map(t => t.ord).sort((x, y) => x - y); for (let n = 1; n < v.length; n++) if (v[n] <= v[n - 1]) v[n] = v[n - 1] + 1;
      ord = v[i]; extra = seq.map((t, n) => t.id !== id && t.ord !== v[n] ? { c: 'tasks', id: t.id, up: { ord: v[n] } } : null).filter(Boolean);
    }
    Model.patch([id], { ord }, 'Subtask moved', false, extra);
  },
  /* tasks that can trade places with t inside one group: same parent, same pinned state, not done */
  peers(t, ts) { const has = new Set(ts.map(x => x.id)), up = x => has.has(x.parent) ? x.parent : null; return ts.filter(x => !x.done && up(x) === up(t) && !!x.pin === !!t.pin); },
  /* splits a view into groups; `drop` is the change applied to a task dropped there */
  groups(r, full) {
    const td = C.today(), ts = [...r.tasks].sort(Model.sorter(r.p.sort)), g = r.p.group, G = [];
    const put = (key, title, f, drop, x = {}) => G.push({ key, title, drop, tasks: ts.filter(t => !(r.extra && r.extra.has(t.id)) && f(t)), ...x });
    if (g === 'section' && r.list) {
      put('-', '', t => !t.sec || !(r.list.secs || []).some(s => s.id === t.sec), { sec: null, list: r.list.id });
      (r.list.secs || []).forEach(s => put(s.id, s.name, t => t.sec === s.id, { sec: s.id, list: r.list.id }, { sec: s, keep: true }));
    } else if (g === 'date') {
      put('od', 'Overdue', t => !!t.due && (t.end || t.due) < td, null, { od: true });
      if (r.id === 'today') put('td', 'Today', t => !(t.due && (t.end || t.due) < td), { due: td }, { keep: true });
      else {
        const days = r.id === 'week' ? 14 : 7;
        for (let i = 0; i < days; i++) { const d = C.add(td, i); put(d, C.fmtDate(d) + (i < 7 ? ', ' + C.D(d).getDate() + ' ' + C.MON[C.D(d).getMonth()] : ''), t => t.due === d || (i === 0 && !!t.due && t.due < td && (t.end || t.due) >= td), { due: d }, { keep: r.id === 'week' && i < 7 }); }
        put('later', 'Later', t => !!t.due && t.due >= C.add(td, days), null); if (r.id !== 'week') put('no', 'No date', t => !t.due, { due: null });
      }
    } else if (g === 'pri') [1, 2, 3, 4].forEach(p => put('p' + p, p < 4 ? PRI[p] + ' priority' : 'No priority', t => t.pri === p, { pri: p }, { pri: p }));
    else if (g === 'list') [Model.list('inbox'), ...Model.lists().filter(l => !l.folder)].forEach(l => put(l.id, l.name, t => t.list === l.id, { list: l.id, sec: null }, { color: l.color }));
    else if (g === 'tag') { [...new Set(ts.flatMap(t => t.tags))].sort().forEach(x => put(x, '@' + x, t => t.tags.includes(x), { _tag: x })); put('no', 'No tags', t => !t.tags.length, { _tag: null }); }
    else if (g === 'parts' && r.parts) r.parts.forEach((p, i) => put('q' + i, p.title, p.f, null, { keep: true }));
    else put('-', '', () => true, r.list ? { list: r.list.id } : null);
    const board = r.p.layout === 'board', cols = (r.p.cols || {})[g];
    if (cols && (board || g === 'section')) { const at = x => { if (!board && x.key === '-') return -1; const i = cols.indexOf(Model.colKey(g, x.key)); return i < 0 ? 1e6 : i; }; G.sort((a, b) => at(a) - at(b)); }
    if (r.extra && r.extra.size) G.forEach(x => { for (let i = 0; i < x.tasks.length; i++) ts.forEach(t => { if (r.extra.has(t.id) && t.parent === x.tasks[i].id && !x.tasks.includes(t)) x.tasks.push(t); }); });
    if (full) return G;
    if (r.p.sort === 'manual' && !board && !r.p.free) G.forEach(x => { if (g === 'date' && (x.key === 'od' || x.key === 'later')) x.tasks.sort(Model.sorter('date')); });
    return G.filter(x => x.tasks.length || x.keep || (x.key === '-' && G.length === 1) || (board && x.drop));
  },

  /* everything that belongs on the calendar between two dates */
  agenda(from, to) {
    const arch = Model.archived(), out = []; const push = (d, x) => { if (d >= from && d <= to) out.push({ d, ...x }); };
    Model.tasks().forEach(t => {
      if (t.del || t.wont || arch.has(t.list)) return; const l = Model.list(t.list) || {}; if (t.deadline && !t.done) push(t.deadline, { id: t.id, t: 'Deadline: ' + t.t, time: t.dlt, color: '#c0392b', ghost: true, pri: 0 }); if (!t.due) return; const b = { id: t.id, t: t.t, time: t.time, dur: t.dur, color: color(l.color), done: !!t.done, pri: t.pri };
      if (t.end && t.end > t.due) for (let d = t.due < from ? from : t.due; d <= t.end && d <= to; d = C.add(d, 1)) push(d, { ...b, time: null }); else push(t.due, b);
      if (!t.done) C.occurrences(t, from, to, Store.settings().ws).forEach(d => push(d, { ...b, ghost: true }));
    });
    Model.coll('cals').forEach(c => { if (c.off) return; (c.ev || []).forEach(e => { const b = { t: e.t, time: e.time, dur: e.dur, color: color(c.color), ext: c.name }; for (let d = e.due; d <= (e.end || e.due) && d <= to; d = C.add(d, 1)) push(d, b); C.occurrences(e, from, to).forEach(d => push(d, b)); }); });
    Model.coll('counts').forEach(c => { let d = c.date; if (c.yearly) while (d < from) d = C.addMonths(d, 12); push(d, { t: c.name, color: color(c.color), count: c.id }); });
    return out.sort((a, b) => (a.time || '').localeCompare(b.time || '') || (a.pri || 5) - (b.pri || 5));
  },

  /* ---- habits ---- */
  hDue: (h, d) => h.per ? true : (h.days && h.days.length ? h.days.includes(C.dow(d)) : true),
  hDone: (h, d) => ((h.log || {})[d] || 0) >= (h.goal || 1),
  hStreak(h) {
    const td = C.today(); let n = 0;
    if (h.per) { let w = C.weekStart(td, Store.settings().ws), k = x => { let c = 0; for (let i = 0; i < 7; i++) if (Model.hDone(h, C.add(x, i))) c++; return c; }; if (k(w) >= h.per) n++; for (w = C.add(w, -7); k(w) >= h.per && n < 500; w = C.add(w, -7)) n++; return n; }
    let d = td; if (!Model.hDone(h, d)) d = C.add(d, -1);
    for (let i = 0; i < 3000; i++, d = C.add(d, -1)) { if (Model.hDone(h, d)) n++; else if (Model.hDue(h, d)) break; if (h.made && d < C.iso(new Date(h.made)) && !Model.hDone(h, d)) break; }
    return n;
  },

  /* ---- numbers ---- */
  focusLog() { const o = []; S.focus.forEach(m => { for (const k in m.s || {}) if (m.s[k]) o.push({ at: +k, ...m.s[k] }); }); return o.sort((a, b) => b.at - a.at); },
  stats() {
    const s = Store.settings(), td = C.today(), by = {}, hr = Array(24).fill(0), list = {}; let pts = 0, onTime = 0, dated = 0;
    const dn = Model.tasks().filter(t => t.done && !t.wont && !t.del && t.kind !== 'note');
    dn.forEach(t => { const d = new Date(t.done), k = C.iso(d); by[k] = (by[k] || 0) + 1; hr[d.getHours()]++; list[t.list] = (list[t.list] || 0) + 1; const ok = !t.due || k <= (t.end || t.due); if (t.due) { dated++; if (ok) onTime++; } pts += 5 + (t.due && ok ? 2 : 0) + (t.pri === 1 ? 3 : t.pri === 2 ? 1 : 0); });
    const fl = Model.focusLog(), fm = {}; fl.forEach(f => { const k = C.iso(new Date(f.at)); fm[k] = (fm[k] || 0) + f.m; }); pts += Math.floor(fl.reduce((a, f) => a + f.m, 0) / 10);
    let streak = 0, d = td; if ((by[d] || 0) < s.goalDay) d = C.add(d, -1); for (let i = 0; i < 2000; i++, d = C.add(d, -1)) { if ((by[d] || 0) >= s.goalDay) streak++; else if (!s.off.includes(C.dow(d))) break; }
    const ws = C.weekStart(td, s.ws); let week = 0; for (let i = 0; i < 7; i++) week += by[C.add(ws, i)] || 0;
    const LV = [[0, 'Beginner'], [100, 'Steady'], [500, 'Organised'], [1500, 'Reliable'], [4000, 'Expert'], [10000, 'Master'], [25000, 'Grandmaster']]; const li = LV.findLastIndex(x => pts >= x[0]);
    return { by, hr, list, pts, level: LV[li][1], next: LV[li + 1], streak, week, today: by[td] || 0, total: dn.length, onTime: dated ? Math.round(onTime / dated * 100) : null, fm, fl, dn };
  }
};
