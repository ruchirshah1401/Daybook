/* Daybook core: pure functions with no DOM. Dates are local 'YYYY-MM-DD' strings, times 'HH:MM'. */
(function (root) {
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const today = () => iso(new Date());
  const add = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
  const diff = (a, b) => Math.round((D(a) - D(b)) / 864e5);
  const dow = s => D(s).getDay();
  const dim = (y, m) => new Date(y, m + 1, 0).getDate();
  const addMonths = (s, n, day) => {
    const d = D(s), t = new Date(d.getFullYear(), d.getMonth() + n, 1, 12);
    t.setDate(Math.min(day || d.getDate(), dim(t.getFullYear(), t.getMonth())));
    return iso(t);
  };
  const weekStart = (s, ws = 1) => add(s, -((dow(s) - ws + 7) % 7));
  const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const hm = n => { n = ((n % 1440) + 1440) % 1440; return pad(Math.floor(n / 60)) + ':' + pad(n % 60); };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DAYL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmtTime = t => { const [h, m] = t.split(':').map(Number); return (h % 12 || 12) + (m ? ':' + pad(m) : '') + (h < 12 ? ' am' : ' pm'); };
  const fmtDate = (s, now = today()) => {
    const n = diff(s, now), d = D(s);
    if (n === 0) return 'Today'; if (n === 1) return 'Tomorrow'; if (n === -1) return 'Yesterday';
    if (n > 1 && n < 7) return DAYL[d.getDay()];
    return d.getDate() + ' ' + MON[d.getMonth()] + (s.slice(0, 4) === now.slice(0, 4) ? '' : ' ' + d.getFullYear());
  };
  const fmtDur = m => m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '') : m + 'm';

  /* a span in milliseconds, rounded to what matters at that distance */
  const fmtLeft = ms => { const m = Math.max(1, Math.round(Math.abs(ms) / 6e4)); return m >= 2880 ? Math.floor(m / 1440) + ' days' : m >= 1440 ? '1 day' + (m >= 1500 ? ' ' + Math.floor(m / 60 - 24) + 'h' : '') : m >= 600 ? Math.floor(m / 60) + 'h' : m >= 60 ? fmtDur(m) : m + ' min'; };

  /* ---------- recurrence ----------
     rep = {f:'h|d|w|m|y', n, wd:[0-6], md:1-31 or 32=last, nth:1-5 or -1, nwd, from:'due'|'done', until, left} */
  const rep = o => Object.assign({ f: 'd', n: 1, wd: [], md: 0, nth: 0, nwd: 0, from: 'due', until: '', left: 0 }, o);
  const nthDay = (y, m, nth, wd) => {
    if (nth === -1) { const l = dim(y, m), w = new Date(y, m, l, 12).getDay(); return iso(new Date(y, m, l - ((w - wd + 7) % 7), 12)); }
    const f = new Date(y, m, 1, 12).getDay(), day = 1 + ((wd - f + 7) % 7) + (nth - 1) * 7;
    return day > dim(y, m) ? null : iso(new Date(y, m, day, 12));
  };
  const inMonth = (r, y, m, fallback) => {
    if (r.nth) return nthDay(y, m, r.nth, r.nwd);
    return iso(new Date(y, m, Math.min(r.md || fallback, dim(y, m)), 12));
  };
  function firstOcc(r, from) {
    if (r.f === 'w' && r.wd.length) { let d = from; for (let i = 0; i < 7; i++, d = add(d, 1)) if (r.wd.includes(dow(d))) return d; }
    if (r.f === 'm' && (r.md || r.nth)) {
      const d = D(from);
      for (let i = 0; i < 24; i++) { const t = new Date(d.getFullYear(), d.getMonth() + i, 1, 12), x = inMonth(r, t.getFullYear(), t.getMonth(), 1); if (x && x >= from) return x; }
    }
    return from;
  }
  function nextOcc(r, date, ws = 1) {
    const n = Math.max(1, r.n || 1);
    if (r.f === 'd') return add(date, n);
    if (r.f === 'w') {
      if (!r.wd.length) return add(date, 7 * n);
      const s = weekStart(date, ws);
      for (let d = add(date, 1); weekStart(d, ws) === s; d = add(d, 1)) if (r.wd.includes(dow(d))) return d;
      return firstOcc(r, add(s, 7 * n));
    }
    if (r.f === 'm') {
      const d = D(date);
      const same = inMonth(r, d.getFullYear(), d.getMonth(), d.getDate());
      if (same && same > date) return same;
      for (let i = n; i < n * 60; i += n) { const t = new Date(d.getFullYear(), d.getMonth() + i, 1, 12), x = inMonth(r, t.getFullYear(), t.getMonth(), d.getDate()); if (x) return x; }
    }
    if (r.f === 'y') return addMonths(date, 12 * n, r.md || 0);
    return add(date, 1);
  }
  /* every moment after a and up to b (ms) that falls on a schedule's days and times; s = {wd: [0-6] or [] for every day, times: ['HH:MM'], from, until} */
  function slots(s, a, b) {
    const out = [], last = s.until && s.until < iso(new Date(b)) ? s.until : iso(new Date(b)); let d = iso(new Date(a)); if (s.from && s.from > d) d = s.from;
    for (; d <= last; d = add(d, 1)) if (!s.wd.length || s.wd.includes(dow(d))) for (const t of s.times) { const x = D(d).setHours(0, mins(t), 0, 0); if (x > a && x <= b) out.push(x); }
    return out.sort((x, y) => x - y);
  }
  /* Where a repeating task goes once its current date is finished; null when the series is over. */
  function advance(t, now = new Date(), ws = 1) {
    const r = t.rep; if (!r) return null;
    const td = iso(now);
    if (r.left === 1) return null;
    const left = r.left ? r.left - 1 : 0;
    if (r.f === 'h') {
      const cur = r.from === 'done' ? now : new Date(D(t.due || td).setHours(0, t.time ? mins(t.time) : 0, 0, 0));
      let x = new Date(cur); do x = new Date(x.getTime() + r.n * 36e5); while (x <= now);
      return { due: iso(x), time: pad(x.getHours()) + ':' + pad(x.getMinutes()), rep: { ...r, left } };
    }
    let d = nextOcc(r, r.from === 'done' ? td : (t.due || td), ws), guard = 0;
    while (d < td && guard++ < 5000) d = nextOcc(r, d, ws);
    if (r.until && d > r.until) return null;
    const out = { due: d, rep: { ...r, left } };
    if (t.end && t.due) out.end = add(d, diff(t.end, t.due));
    if (t.deadline && t.due) out.deadline = add(d, diff(t.deadline, t.due));
    return out;
  }
  function occurrences(t, from, to, ws = 1) {
    const out = []; if (!t.rep || !t.due || t.rep.f === 'h') return out;
    let d = t.due, g = 0, left = t.rep.left || 1e9;
    while (g++ < 1500 && --left > 0) { d = nextOcc(t.rep, d, ws); if (d > to || (t.rep.until && d > t.rep.until)) break; if (d >= from) out.push(d); }
    return out;
  }
  const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  function repText(r) {
    if (!r) return '';
    const u = { h: 'hour', d: 'day', w: 'week', m: 'month', y: 'year' }[r.f], w = [...r.wd].sort((a, b) => (a || 7) - (b || 7));
    let s = 'Every' + (r.from === 'done' ? '!' : '') + ' ' + (r.n > 1 ? r.n + ' ' + u + 's' : u);
    if (r.f === 'w' && w.length) {
      const k = w.join();
      if (r.n === 1) s = 'Every' + (r.from === 'done' ? '!' : '') + ' ' + (k === '1,2,3,4,5' ? 'weekday' : k === '6,0' ? 'weekend' : w.map(i => DAYS[i]).join(', '));
      else s += ' on ' + w.map(i => DAYS[i]).join(', ');
    }
    if (r.f === 'm') { if (r.nth) s += ' on the ' + (r.nth < 0 ? 'last' : ord(r.nth)) + ' ' + DAYS[r.nwd]; else if (r.md) s += r.md === 32 ? ' on the last day' : ' on the ' + ord(r.md); }
    if (r.until) s += ' until ' + fmtDate(r.until);
    if (r.left) s += ', ' + r.left + ' left';
    return s;
  }

  /* ---------- natural language ---------- */
  const WD = 'mon(?:days?)?|tue(?:s(?:days?)?)?|wed(?:nesdays?)?|thu(?:rs?(?:days?)?)?|fri(?:days?)?|sat(?:urdays?)?|sun(?:days?)?';
  const MO = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
  const wdi = s => ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(s.slice(0, 3).toLowerCase());
  const moi = s => MON.findIndex(m => m.toLowerCase() === s.slice(0, 3).toLowerCase());
  const num = s => /^(an?|one)$/i.test(s) ? 1 : +s;
  const mk = (y, m, d) => (m < 0 || m > 11 || d < 1 || d > dim(y, m)) ? null : iso(new Date(y, m, d, 12));
  const future = (m, d, now) => { const y = +now.slice(0, 4), x = mk(y, m, d); return x && x >= now ? x : mk(y + 1, m, d); };
  const DATES = [
    [`(\\d{4})-(\\d{1,2})-(\\d{1,2})`, m => mk(+m[1], m[2] - 1, +m[3])],
    [`(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?`, (m, n) => m[3] ? mk(m[3].length === 2 ? 2000 + +m[3] : +m[3], m[2] - 1, +m[1]) : (+m[2] < 13 ? future(m[2] - 1, +m[1], n) : null)],
    [`(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MO})(?:,?\\s+(\\d{4}))?`, (m, n) => m[3] ? mk(+m[3], moi(m[2]), +m[1]) : future(moi(m[2]), +m[1], n)],
    [`(${MO})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?`, (m, n) => m[3] ? mk(+m[3], moi(m[1]), +m[2]) : future(moi(m[1]), +m[2], n)],
    [`day after tomorrow`, (m, n) => add(n, 2)],
    [`tomorrow|tmrw?`, (m, n) => add(n, 1)],
    [`today|tod`, (m, n) => n],
    [`tonight`, (m, n) => ({ d: n, t: '20:00' })],
    [`yesterday`, (m, n) => add(n, -1)],
    [`next\\s+(${WD})`, (m, n) => { const s = add(weekStart(n, 1), 7); return add(s, (wdi(m[1]) + 6) % 7); }],
    [`(?:this\\s+)?weekend`, (m, n) => dow(n) === 6 ? n : add(n, (6 - dow(n) + 7) % 7)],
    [`(?:this\\s+)?(${WD})`, (m, n) => add(n, ((wdi(m[1]) - dow(n) + 6) % 7) + 1)],
    [`next week`, (m, n) => add(weekStart(n, 1), 7)],
    [`next month`, (m, n) => addMonths(n.slice(0, 8) + '01', 1)],
    [`next year`, (m, n) => (+n.slice(0, 4) + 1) + '-01-01'],
    [`(?:end of (?:the )?month|eom)`, (m, n) => addMonths(n, 0, 31)],
    [`in\\s+(\\d+|an?|one)\\s+(day|week|month|year)s?`, (m, n) => { const k = num(m[1]); return { day: () => add(n, k), week: () => add(n, 7 * k), month: () => addMonths(n, k), year: () => addMonths(n, 12 * k) }[m[2].toLowerCase()](); }],
    [`in\\s+(\\d+|an?|one)\\s*(minute|min|hour|hr|h|m)s?`, (m, n, now) => { const x = new Date(now.getTime() + num(m[1]) * (/^h/i.test(m[2]) ? 36e5 : 6e4)); return { d: iso(x), t: pad(x.getHours()) + ':' + pad(x.getMinutes()) }; }],
    [`(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)`, (m, n) => { const k = +m[1]; if (k < 1 || k > 31) return null; for (let i = 0; i < 12; i++) { const b = D(n), x = mk(b.getFullYear() + Math.floor((b.getMonth() + i) / 12), (b.getMonth() + i) % 12, k); if (x && x >= n) return x; } return null; }]
  ];
  const PRE = '(^|[\\s,(])', POST = '(?=$|[\\s,.;!?)])';
  const RX = DATES.map(([s, f]) => [new RegExp(PRE + '((?:(?:on|by|due|starting|from)\\s+)?(?:' + s + '))' + POST, 'i'), f]);
  /* finds the first supported date phrase; skip(raw) lets the person dismiss a match */
  function findDate(s, now = new Date(), skip) {
    const n = iso(now);
    for (const [re, f] of RX) {
      const m = re.exec(s); if (!m || (skip && skip(m[2]))) continue;
      const r = f([m[0], ...m.slice(3)], n, now); if (!r) continue;
      return { raw: m[2], i: m.index + m[1].length, date: r.d || r, time: r.t || null };
    }
    return null;
  }
  const toDate = (s, now) => { const r = findDate(String(s).trim(), now); return r ? r.date : null; };
  const h12 = (h, m, ap) => { h = +h; if (h > 23 || +m > 59) return null; if (ap) { if (h < 1 || h > 12) return null; h = h % 12 + (/p/i.test(ap) ? 12 : 0); } return pad(h) + ':' + pad(+m || 0); };

  /* a finish-by moment at the start of s: "fri 5pm", "5pm tomorrow", "28 dec", "6:30 pm" */
  function findDead(s, now) {
    let r = s, date = null, time = null;
    for (let k = 0; k < 2; k++) {
      const m = !time && (/^\s*(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)(?=$|[\s,.;!?)}])/i.exec(r) || /^\s*(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)(?=$|[\s,.;!?)}])/.exec(r)), t = m && h12(m[1], m[2], m[3]);
      if (t) { time = t; r = r.slice(m[0].length); continue; }
      if (date) break; const lead = /^\s*/.exec(r)[0].length, w = r.slice(lead).split(/(\s+)/);
      for (let n = 9; n > 0; n -= 2) { const d = findDate(w.slice(0, n).join(''), now); if (d && d.i === 0) { date = d.date; time = time || d.time; r = r.slice(lead + d.raw.length); break; } }
      if (!date) break;
    }
    return date || time ? { date, time, raw: s.slice(0, s.length - r.length) } : null;
  }

  function parse(text, o = {}) {
    const now = o.now || new Date(), td = iso(now), lists = o.lists || [], ignore = o.ignore || [];
    let s = ' ' + text + ' ';
    const out = { tags: [], tokens: [] };
    const skip = raw => ignore.includes(raw.trim().toLowerCase());
    const cut = (raw, i, kind) => { s = s.slice(0, i) + ' ' + s.slice(i + raw.length); out.tokens.push({ raw: raw.trim(), kind }); };
    const take = (src, kind, fn, flags = 'i') => {
      const m = new RegExp(PRE + '(' + src + ')' + POST, flags).exec(s);
      if (!m || skip(m[2])) return false;
      if (fn([m[2], ...m.slice(3)]) === false) return false;
      cut(m[2], m.index + m[1].length, kind); return true;
    };
    // deadline {25 dec 5pm}, or "finish by fri 5pm"
    const dl = /\{([^}]+)\}/.exec(s);
    if (dl && !skip(dl[0])) { const d = findDead(dl[1], now); if (d) { out.deadline = d.date; out.dlt = d.time; cut(dl[0], dl.index, 'deadline'); } }
    else {
      const m = /(^|[\s,(])((?:finish(?:ed)?\s+by|deadline)\s+)/i.exec(s), i = m && m.index + m[1].length, d = m && s.slice(0, i).trim() && findDead(s.slice(i + m[2].length), now), raw = d && m[2] + d.raw;
      if (d && !skip(raw)) { out.deadline = d.date; out.dlt = d.time; cut(raw, i, 'deadline'); }
    }
    // #list, longest known name first; an unknown word makes a new list
    for (const l of [...lists].sort((a, b) => b.name.length - a.name.length)) {
      const i = s.toLowerCase().indexOf(' #' + l.name.toLowerCase());
      if (i < 0 || !/[\s,]/.test(s[i + 2 + l.name.length] || ' ')) continue;
      const raw = s.slice(i + 1, i + 2 + l.name.length); if (skip(raw)) continue;
      out.list = l.id; cut(raw, i + 1, 'list'); break;
    }
    if (!out.list) take('#([\\p{L}][\\p{L}\\p{N}_-]*)', 'list', m => { out.newList = m[1].replace(/_/g, ' '); }, 'iu');
    const L = lists.find(l => l.id === (out.list || o.list));
    for (const c of (L && L.secs) || []) {
      const i = s.toLowerCase().indexOf(' /' + c.name.toLowerCase()); if (i < 0) continue;
      const raw = s.slice(i + 1, i + 2 + c.name.length); if (skip(raw)) continue;
      out.sec = c.id; cut(raw, i + 1, 'section'); break;
    }
    while (take('@([\\p{L}\\p{N}_-]+)', 'tag', m => { if (!out.tags.includes(m[1])) out.tags.push(m[1]); }, 'iu'));
    take('(?:p|!!)([1-4])', 'priority', m => { out.pri = +m[1]; });
    while (take('!(\\d+)\\s*(m|min|mins|h|hr|hrs|hours?|d|days?)(?:\\s+before)?', 'reminder', m => { (out.rem = out.rem || []).push(+m[1] * (/^h/i.test(m[2]) ? 60 : /^d/i.test(m[2]) ? 1440 : 1)); }));

    // repeats
    const wl = `(?:${WD})(?:\\s*(?:,|and|&|\\s)\\s*(?:${WD}))*`;
    const days = x => [...new Set((x.match(new RegExp('\\b(?:' + WD + ')\\b', 'ig')) || []).map(wdi))];
    const NTH = { first: 1, '1st': 1, second: 2, '2nd': 2, third: 3, '3rd': 3, fourth: 4, '4th': 4, last: -1 };
    const E = '(?:every|each|ev)(!)?\\s+', from = m => m ? 'done' : 'due';
    const UN = { h: 'h', d: 'd', w: 'w', m: 'm', y: 'y', q: 'm' };
    const REPS = [
      [E + `(first|1st|second|2nd|third|3rd|fourth|4th|last)\\s+(${WD})(?:\\s+of\\s+(?:the|each|every)\\s+month)?`, m => rep({ f: 'm', nth: NTH[m[2].toLowerCase()], nwd: wdi(m[3]), from: from(m[1]) })],
      [E + `last day(?:\\s+of\\s+(?:the\\s+)?month)?`, m => rep({ f: 'm', md: 32, from: from(m[1]) })],
      [E + `(?:weekdays?|work\\s?days?)`, m => rep({ f: 'w', wd: [1, 2, 3, 4, 5], from: from(m[1]) })],
      [E + `weekends?`, m => rep({ f: 'w', wd: [6, 0], from: from(m[1]) })],
      [E + `(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MO})`, m => { out.date = future(moi(m[3]), +m[2], td); return rep({ f: 'y', md: +m[2], from: from(m[1]) }); }],
      [E + `(${MO})\\s+(\\d{1,2})(?:st|nd|rd|th)?`, m => { out.date = future(moi(m[2]), +m[3], td); return rep({ f: 'y', md: +m[3], from: from(m[1]) }); }],
      [E + `(?:(other|\\d+)\\s+)?(hours?|days?|weeks?|months?|quarters?|years?)(?:\\s+on\\s+(?:the\\s+)?(?:(${wl})|(\\d{1,2})(?:st|nd|rd|th)|(last day)))?`, m => {
        const n = m[2] ? (/other/i.test(m[2]) ? 2 : +m[2]) : 1, u = m[3][0].toLowerCase();
        return rep({ f: UN[u], n: u === 'q' ? n * 3 : n, wd: m[4] ? days(m[4]) : [], md: m[6] ? 32 : m[5] ? +m[5] : 0, from: from(m[1]) });
      }],
      [E + `(\\d{1,2})(?:st|nd|rd|th)(?:\\s+(?:day\\s+)?of\\s+(?:the|each)\\s+month)?`, m => rep({ f: 'm', md: +m[2], from: from(m[1]) })],
      [E + `(${wl})`, m => rep({ f: 'w', wd: days(m[2]), from: from(m[1]) })],
      [E + `(morning|afternoon|evening|night)`, m => { out.time = { morning: '09:00', afternoon: '14:00', evening: '19:00', night: '21:00' }[m[2].toLowerCase()]; return rep({ from: from(m[1]) }); }],
      [`(hourly|daily|weekly|fortnightly|monthly|quarterly|yearly|annually)`, m => rep({ hourly: { f: 'h' }, daily: { f: 'd' }, weekly: { f: 'w' }, fortnightly: { f: 'w', n: 2 }, monthly: { f: 'm' }, quarterly: { f: 'm', n: 3 }, yearly: { f: 'y' }, annually: { f: 'y' } }[m[1].toLowerCase()])]
    ];
    for (const [src, f] of REPS) if (take(src, 'repeat', m => { out.rep = f(m); })) break;
    if (out.rep) {
      const u = /(?:^|\s)((?:until|till|ending)\s+)(.+)/i.exec(s);
      if (u) { const d = findDate(u[2], now); if (d && d.i === 0 && !skip(u[1] + d.raw)) { out.rep.until = d.date; const raw = u[1] + d.raw; cut(raw, s.indexOf(raw), 'until'); } }
      take('for\\s+(\\d+)\\s+times', 'count', m => { out.rep.left = +m[1]; });
    }
    // time range, duration, time
    take('(?:at\\s+|from\\s+)?(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)?\\s*(?:-|–|to)\\s*(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)', 'time', m => {
      const b = h12(m[4], m[5], m[6]); let a = h12(m[1], m[2], m[3] || m[6]); if (!a || !b) return false;
      if (mins(a) >= mins(b) && !m[3]) a = h12(m[1], m[2], /p/i.test(m[6]) ? 'am' : 'pm');
      out.time = a; out.dur = (mins(b) - mins(a) + 1440) % 1440;
    }) || take('(?:at\\s+|from\\s+)?([01]?\\d|2[0-3]):([0-5]\\d)\\s*(?:-|–|to)\\s*([01]?\\d|2[0-3]):([0-5]\\d)', 'time', m => { out.time = h12(m[1], m[2]); out.dur = (mins(h12(m[3], m[4])) - mins(out.time) + 1440) % 1440; });
    let span = 0;
    take('for\\s+(\\d+(?:\\.\\d+)?)\\s*(h|hrs?|hours?)(?:\\s*(\\d+)\\s*(?:m|mins?|minutes?))?', 'duration', m => { out.dur = Math.round(m[1] * 60) + (+m[3] || 0); })
      || take('for\\s+(\\d+)\\s*(?:m|mins?|minutes?)', 'duration', m => { out.dur = +m[1]; })
      || take('for\\s+(\\d+)\\s+days', 'duration', m => { span = +m[1]; });
    if (!out.time) take('(?:at\\s+)?(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)', 'time', m => { const t = h12(m[1], m[2], m[3]); if (!t) return false; out.time = t; })
      || take('(?:at\\s+)?([01]?\\d|2[0-3]):([0-5]\\d)', 'time', m => { out.time = h12(m[1], m[2]); })
      || take('at\\s+(\\d{1,2})', 'time', m => { const h = +m[1]; if (h > 23) return false; out.time = pad(h > 0 && h < 7 ? h + 12 : h) + ':00'; })
      || take('(?:at\\s+)?(noon|midnight)', 'time', m => { out.time = /noon/i.test(m[1]) ? '12:00' : '00:00'; })
      || take('(?:in the\\s+|this\\s+)(morning|afternoon|evening)', 'time', m => { out.time = { morning: '09:00', afternoon: '14:00', evening: '19:00' }[m[1].toLowerCase()]; });
    if (!out.date) {
      const d = findDate(s, now, skip);
      if (d) { out.date = d.date; if (d.time && !out.time) out.time = d.time; cut(d.raw, d.i, 'date'); }
    }
    if (out.rep) {
      if (!out.date) {
        out.date = firstOcc(out.rep, td);
        if (out.date === td && out.time && mins(out.time) <= now.getHours() * 60 + now.getMinutes()) out.date = nextOcc(out.rep, td);
      }
      if (out.rep.f === 'm' && !out.rep.md && !out.rep.nth) out.rep.md = D(out.date).getDate();
      if (out.rep.f === 'h' && !out.time) out.time = pad(now.getHours()) + ':' + pad(now.getMinutes());
    } else if (out.time && !out.date && !o.date) out.date = mins(out.time) > now.getHours() * 60 + now.getMinutes() ? td : add(td, 1);
    if (out.dlt && !out.deadline) { // only a time was given: the day it starts, or the next time the clock shows it
      const d = out.date || o.date; out.deadline = d ? (out.time && mins(out.dlt) <= mins(out.time) ? add(d, 1) : d) : mins(out.dlt) > now.getHours() * 60 + now.getMinutes() ? td : add(td, 1);
    }
    if (span > 1) { out.date = out.date || td; out.end = add(out.date, span - 1); }
    out.title = s.replace(/\s+/g, ' ').replace(/\s+([,.;!?])/g, '$1').replace(/^[\s,]+|[\s,]+$/g, '');
    return out;
  }

  /* ---------- filter language: today & @work | (p1 & !#Inbox) , overdue ---------- */
  function compile(q, ctx) {
    const terms = []; let buf = '';
    const flush = () => { if (buf.trim()) terms.push({ w: buf.trim() }); buf = ''; };
    for (const c of q) { if ('&|()'.includes(c) || (c === '!' && !buf.trim())) { flush(); terms.push({ op: c }); } else buf += c; }
    flush();
    let i = 0; const peek = () => terms[i] && terms[i].op;
    const or = () => { let a = and(); while (peek() === '|') { i++; const x = a, b = and(); a = t => x(t) || b(t); } return a; };
    const and = () => { let a = not(); while (peek() === '&') { i++; const x = a, b = not(); a = t => x(t) && b(t); } return a; };
    const not = () => { if (peek() === '!') { i++; const a = not(); return t => !a(t); } return atom(); };
    const atom = () => {
      if (peek() === '(') { i++; const a = or(); if (peek() !== ')') throw Error('Missing a closing bracket'); i++; return a; }
      const k = terms[i]; if (!k || k.op) throw Error('Something is missing' + (k ? ' before "' + k.op + '"' : ' at the end')); i++; return term(k.w, ctx);
    };
    const f = or(); if (i < terms.length) throw Error('Didn’t expect "' + (terms[i].op || terms[i].w) + '"'); return f;
  }
  function term(w, ctx) {
    const td = ctx.today || today(), l = w.toLowerCase().trim(); let m;
    const wild = p => new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$', 'i');
    const listName = t => { const x = ctx.lists.find(k => k.id === t.list); return x ? x.name : 'Inbox'; };
    const FIX = {
      'view all': () => true, all: () => true, today: t => t.due === td, tomorrow: t => t.due === add(td, 1), yesterday: t => t.due === add(td, -1),
      overdue: t => !!t.due && (t.end || t.due) < td, od: t => !!t.due && (t.end || t.due) < td,
      'no date': t => !t.due, 'no due date': t => !t.due, 'no time': t => !t.time, recurring: t => !!t.rep, 'no deadline': t => !t.deadline,
      'no priority': t => t.pri === 4, 'no labels': t => !t.tags.length, 'no tags': t => !t.tags.length, subtask: t => !!t.parent, pinned: t => !!t.pin,
      note: t => t.kind === 'note', 'has attachment': t => !!(t.files && t.files.length), 'has comment': t => !!(t.cm && t.cm.length),
      'this week': t => !!t.due && weekStart(t.due) === weekStart(td), 'next week': t => !!t.due && weekStart(t.due) === add(weekStart(td), 7)
    };
    if (FIX[l]) return FIX[l];
    if (m = /^p([1-4])$/.exec(l)) return t => t.pri === +m[1];
    if (m = /^(?:next )?(\d+) days?$/.exec(l)) return t => !!t.due && t.due >= td && t.due < add(td, +m[1]);
    if (w[0] === '@') { const r = wild(w.slice(1)); return t => t.tags.some(x => r.test(x)); }
    if (w.startsWith('##')) { const r = wild(w.slice(2)), ids = new Set(ctx.lists.filter(k => r.test(k.name)).map(k => k.id)); let n; do { n = ids.size; ctx.lists.forEach(k => { if (ids.has(k.parent)) ids.add(k.id); }); } while (ids.size > n); return t => ids.has(t.list); }
    if (w[0] === '#') { const r = wild(w.slice(1)); return t => r.test(listName(t)); }
    if (w[0] === '/') { const r = wild(w.slice(1)); return t => { const x = ctx.lists.find(k => k.id === t.list), c = x && (x.secs || []).find(k => k.id === t.sec); return !!c && r.test(c.name); }; }
    if (m = /^search:\s*(.+)$/.exec(l)) return t => (t.t + ' ' + (t.desc || '')).toLowerCase().includes(m[1]);
    if (m = /^(due|date|deadline|created)(?:\s+(before|after))?:\s*(.+)$/.exec(l)) {
      const d = toDate(m[3], ctx.now); if (!d) throw Error('Can’t read the date "' + m[3] + '"');
      const get = m[1] === 'deadline' ? t => t.deadline : m[1] === 'created' ? t => iso(new Date(t.made)) : t => t.due;
      return t => { const v = get(t); return !!v && (m[2] === 'before' ? v < d : m[2] === 'after' ? v > d : v === d); };
    }
    const d = toDate(l, ctx.now); if (d) return t => t.due === d;
    throw Error('Don’t know "' + w + '"');
  }

  /* ---------- calendar and CSV files ---------- */
  const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  function toRRule(r) {
    if (!r) return '';
    let s = 'FREQ=' + { h: 'HOURLY', d: 'DAILY', w: 'WEEKLY', m: 'MONTHLY', y: 'YEARLY' }[r.f] + (r.n > 1 ? ';INTERVAL=' + r.n : '');
    if (r.f === 'w' && r.wd.length) s += ';BYDAY=' + r.wd.map(i => BY[i]).join(',');
    if (r.f === 'm') s += r.nth ? ';BYDAY=' + r.nth + BY[r.nwd] : r.md ? ';BYMONTHDAY=' + (r.md === 32 ? -1 : r.md) : '';
    if (r.left) s += ';COUNT=' + r.left; else if (r.until) s += ';UNTIL=' + r.until.replace(/-/g, '') + 'T235959';
    return s;
  }
  function fromRRule(s) {
    const o = {}; s.replace(/^RRULE:/i, '').split(';').forEach(p => { const [k, v] = p.split('='); o[(k || '').toUpperCase()] = v || ''; });
    const f = { HOURLY: 'h', DAILY: 'd', WEEKLY: 'w', MONTHLY: 'm', YEARLY: 'y' }[(o.FREQ || '').toUpperCase()]; if (!f) return null;
    const r = rep({ f, n: +o.INTERVAL || 1, left: +o.COUNT || 0 });
    if (o.UNTIL) r.until = o.UNTIL.slice(0, 4) + '-' + o.UNTIL.slice(4, 6) + '-' + o.UNTIL.slice(6, 8);
    const by = (o.BYDAY || '').split(',').map(x => /^(-?\d+)?([A-Z]{2})$/i.exec(x)).filter(Boolean);
    if (f === 'w') r.wd = by.map(x => BY.indexOf(x[2].toUpperCase())).filter(x => x >= 0);
    if (f === 'm' && by[0] && by[0][1]) { r.nth = Math.max(-1, Math.min(5, +by[0][1])); r.nwd = BY.indexOf(by[0][2].toUpperCase()); }
    if (f === 'm' && o.BYMONTHDAY) r.md = +o.BYMONTHDAY < 0 ? 32 : +o.BYMONTHDAY.split(',')[0];
    return r;
  }
  const icsEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
  function toICS(tasks, defRem = 540) {
    const st = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), c = s => s.replace(/-/g, '');
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Daybook//Tasks//EN', 'CALSCALE:GREGORIAN'];
    for (const t of tasks) {
      if (!t.due) continue;
      L.push('BEGIN:VEVENT', 'UID:' + t.id + '@daybook', 'DTSTAMP:' + st, 'SUMMARY:' + icsEsc(t.t));
      if (t.time) {
        const e = mins(t.time) + (t.dur || 30), ed = add(t.due, Math.floor(e / 1440));
        L.push('DTSTART:' + c(t.due) + 'T' + t.time.replace(':', '') + '00', 'DTEND:' + c(ed) + 'T' + hm(e).replace(':', '') + '00');
      } else L.push('DTSTART;VALUE=DATE:' + c(t.due), 'DTEND;VALUE=DATE:' + c(add(t.end || t.due, 1)));
      if (t.desc) L.push('DESCRIPTION:' + icsEsc(t.desc));
      if (t.rep) L.push('RRULE:' + toRRule(t.rep));
      for (const r of (t.rem && t.rem.length ? t.rem : t.time ? [0] : [])) {
        const before = t.time ? r : r - defRem; // all-day reminders count back from the default hour
        L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(t.t), 'TRIGGER:' + (before > 0 ? '-' : '') + 'PT' + Math.abs(before) + 'M', 'END:VALARM');
      }
      L.push('END:VEVENT');
    }
    L.push('END:VCALENDAR');
    return L.map(l => { let o = ''; while (l.length > 70) { o += l.slice(0, 70) + '\r\n '; l = l.slice(70); } return o + l; }).join('\r\n') + '\r\n';
  }
  function fromICS(text) {
    const out = []; let e = null;
    const when = (v, p) => {
      const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?/.exec(v); if (!m) return {};
      if (m[7]) { const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])); return { d: iso(d), t: pad(d.getHours()) + ':' + pad(d.getMinutes()) }; }
      return { d: m[1] + '-' + m[2] + '-' + m[3], t: m[4] ? m[4] + ':' + m[5] : null };
    };
    const un = s => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
    let depth = 0;
    for (const l of text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)) {
      if (l === 'BEGIN:VEVENT') { e = {}; depth = 0; continue; }
      if (!e) continue;
      if (l === 'END:VEVENT') {
        if (e.s && e.s.d) {
          const x = { t: e.t || 'Untitled event', due: e.s.d, time: e.s.t, end: null, dur: null, rep: e.r || null };
          if (e.e && e.e.d) { if (e.s.t) x.dur = Math.max(0, diff(e.e.d, e.s.d) * 1440 + mins(e.e.t || '00:00') - mins(e.s.t)); else if (add(e.e.d, -1) > e.s.d) x.end = add(e.e.d, -1); }
          out.push(x);
        }
        e = null; continue;
      }
      if (l.startsWith('BEGIN:')) { depth++; continue; } if (l.startsWith('END:')) { depth--; continue; } if (depth) continue;
      const i = l.indexOf(':'), k = l.slice(0, i).split(';')[0].toUpperCase(), v = l.slice(i + 1);
      if (k === 'SUMMARY') e.t = un(v); else if (k === 'DTSTART') e.s = when(v); else if (k === 'DTEND') e.e = when(v); else if (k === 'RRULE') e.r = fromRRule(v);
    }
    return out;
  }
  function csvRows(s) {
    const rows = []; let r = [], c = '', q = false; s = s.replace(/^\uFEFF/, '');
    for (let i = 0; i < s.length; i++) {
      const x = s[i];
      if (q) { if (x === '"') { if (s[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; }
      else if (x === '"') q = true; else if (x === ',') { r.push(c); c = ''; }
      else if (x === '\n' || x === '\r') { if (x === '\r' && s[i + 1] === '\n') i++; r.push(c); rows.push(r); r = []; c = ''; } else c += x;
    }
    if (c || r.length) { r.push(c); rows.push(r); } return rows;
  }
  const toCSV = rows => rows.map(r => r.map(c => { c = String(c ?? ''); if (/^[=+@\-]/.test(c)) c = "'" + c; return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(',')).join('\n');
  /* Reads exports from Todoist (one project per file) and TickTick (whole account).
     Returns plain items: {t, desc, listName, secName, pri, tags, due, time, rep, done, depth} */
  function importCSV(text, fileName = '', now = new Date()) {
    const rows = csvRows(text), up = r => r.map(c => c.trim().toLowerCase());
    let h = rows.findIndex(r => up(r).includes('type') && up(r).includes('content'));
    if (h >= 0) {
      const H = up(rows[h]), g = (r, k) => (r[H.indexOf(k)] || '').trim(); let sec = null; const out = [], name = fileName.replace(/\.csv$/i, '').replace(/\s*\[\w+\]$/, '') || 'Imported';
      for (const r of rows.slice(h + 1)) {
        const ty = g(r, 'type').toLowerCase(), c = g(r, 'content');
        if (ty === 'section') { sec = c; continue; }
        if (ty === 'note' && out.length) { (out[out.length - 1].cm = out[out.length - 1].cm || []).push(c); continue; }
        if (ty !== 'task' || !c) continue;
        const tags = []; const t = c.replace(/(^|\s)@([\p{L}\p{N}_-]+)/gu, (m, a, b) => { tags.push(b); return a; }).trim();
        const p = g(r, 'date') ? parse(g(r, 'date'), { now }) : {};
        out.push({ t: t || c, desc: g(r, 'description'), listName: name, secName: sec, pri: Math.min(4, Math.max(1, +g(r, 'priority') || 4)), tags, due: p.date || null, time: p.time || null, dur: p.dur || null, rep: p.rep || null, deadline: toDate(g(r, 'deadline'), now), done: 0, depth: Math.max(0, (+g(r, 'indent') || 1) - 1) });
      }
      return { from: 'Todoist', items: out };
    }
    h = rows.findIndex(r => up(r).includes('list name') && up(r).includes('title'));
    if (h >= 0) {
      const H = up(rows[h]), g = (r, k) => (r[H.indexOf(k)] || '').trim();
      const w = s => { const d = s ? new Date(s.replace(/([+-]\d\d)(\d\d)$/, '$1:$2')) : null; return d && !isNaN(d) ? d : null; };
      return { from: 'TickTick', items: rows.slice(h + 1).filter(r => g(r, 'title')).map(r => {
        const a = w(g(r, 'start date')) || w(g(r, 'due date')), b = w(g(r, 'due date')), all = /true/i.test(g(r, 'is all day')), c = w(g(r, 'completed time'));
        return { t: g(r, 'title'), desc: g(r, 'content'), folder: g(r, 'folder name'), listName: g(r, 'list name') || 'Inbox', secName: g(r, 'column name') || null, pri: { 5: 1, 3: 2, 1: 3 }[g(r, 'priority')] || 4, tags: g(r, 'tags').split(',').map(x => x.trim().replace(/\s+/g, '-')).filter(Boolean), due: a ? iso(a) : null, time: a && !all ? pad(a.getHours()) + ':' + pad(a.getMinutes()) : null, dur: a && b && !all && b > a ? Math.round((b - a) / 6e4) : null, rep: g(r, 'repeat') ? fromRRule(g(r, 'repeat')) : null, done: +g(r, 'status') > 0 ? (c ? +c : Date.now()) : 0, depth: 0, tid: g(r, 'taskid'), pid: g(r, 'parentid') };
      }) };
    }
    return null;
  }

  root.Core = { pad, iso, D, today, add, diff, dow, dim, addMonths, weekStart, mins, hm, uid, DAYS, DAYL, MON, fmtTime, fmtDate, fmtDur, fmtLeft, rep, firstOcc, slots, nextOcc, advance, occurrences, repText, findDate, toDate, parse, compile, toRRule, fromRRule, toICS, fromICS, csvRows, toCSV, importCSV };
  if (typeof module !== 'undefined') module.exports = root.Core;
})(typeof window !== 'undefined' ? window : globalThis);
