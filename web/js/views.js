/* Daybook views: each returns HTML for the current state. Text from tasks is always escaped. */
const ICON = {
  fu: 'M19.500 12a7.500 7.500 0 11-2.200-5.300M19.500 3.500v4h-4M8.800 12.200l2.300 2.300 4.100-4.500',
  up1: 'M12 19V5M6 11l6-6 6 6', down1: 'M12 5v14M6 13l6 6 6-6',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  num: 'M10 6h10M10 12h10M10 18h10M4 4.500l1.500-1v5M4 15.500c0-1.300 2.300-1.300 2.300 0 0 1-2.300 2-2.300 3.200h2.400',
  menu: 'M4 7h16M4 12h16M4 17h16', plus: 'M12 5v14M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5', x: 'M6 6l12 12M18 6L6 18', search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16.5 16.5L21 21', inbox: 'M4 13l2.5-8h11L20 13v6H4zM4 13h5l1 2.5h4l1-2.5h5',
  today: 'M5 6h14v14H5zM5 10h14M9 3.5V7M15 3.5V7M12 13v3.5', tomorrow: 'M12 3v3M12 18v3M3 12h3M18 12h3M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7z', week: 'M5 6h14v14H5zM5 10h14M9 3.5V7M15 3.5V7M8.5 14h.01M12 14h.01M15.5 14h.01M8.5 17h.01M12 17h.01', all: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  up: 'M5 6h14v14H5zM5 10h14M9 3.5V7M15 3.5V7M8.5 15h7M13 12.8l2.500 2.200-2.500 2.200', matrix: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', timeline: 'M4 6h9M8 12h11M6 18h8', focus: 'M12 7a7 7 0 100 14 7 7 0 000-14zM12 10.5V14l2.5 1.5M9.5 3h5', habits: 'M4 13l4 4 5-6M12 16l1.5 1.5L20 9', stats: 'M5 20v-7M12 20V5M19 20v-10', counts: 'M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9', note: 'M6 3.5h8l4 4v13H6zM9 11h6M9 15h6',
  done: 'M12 4a8 8 0 100 16 8 8 0 000-16zM8.5 12.2l2.4 2.4 4.6-5', wont: 'M12 4a8 8 0 100 16 8 8 0 000-16zM9.5 9.5l5 5M14.5 9.5l-5 5', trash: 'M5 7h14M10 4h4M7 7l1 13h8l1-13M10.5 11v5M13.5 11v5', prefs: 'M5 7h8M17 7h2M5 17h2M11 17h8M15 4.8a2.2 2.2 0 100 4.4 2.2 2.2 0 000-4.4zM9 14.8a2.2 2.2 0 100 4.4 2.2 2.2 0 000-4.4z', dots: 'M6 12h.01M12 12h.01M18 12h.01', flag: 'M6 21V4h11l-2 4 2 4H6', tag: 'M4 4h8l8 8-8 8-8-8zM8 8h.01', clock: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 8v4.5l3 1.5', repeat: 'M5 11V9a3 3 0 013-3h10M15 3l3 3-3 3M19 13v2a3 3 0 01-3 3H6M9 21l-3-3 3-3', bell: 'M6.5 16V11a5.5 5.5 0 0111 0v5l1.5 2H5zM10.5 20.5h3', down: 'M6 9l6 6 6-6', left: 'M14.5 6l-6 6 6 6', right: 'M9.5 6l6 6-6 6', list: 'M4 6h16v12H4zM4 10h16', board: 'M4 5h4.5v14H4zM10 5h4.5v9H10zM16 5h4v11h-4z', sort: 'M7 5v14M4 16l3 3 3-3M14 7h6M14 12h5M14 17h3', pin: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7', clip: 'M18 11l-6.5 6.5a4 4 0 01-5.7-5.7L13 4.7a2.7 2.7 0 013.8 3.8l-7 7a1.3 1.3 0 01-1.9-1.9L14 7.5', chat: 'M4 5h16v11H10l-5 4v-4H4z', sub: 'M6 4v9a3 3 0 003 3h9M15 13l3 3-3 3', filter: 'M4 5h16l-6 7.5V19l-4 1.5v-8z', folder: 'M4 6h6l2 2.5h8V19H4z', star: 'M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7l5.6-.7z', spark: 'M12 3l1.8 5.7L19.5 10.500l-5.700 1.800L12 18l-1.800-5.700L4.500 10.500l5.700-1.800zM19 16v4M17 18h4', mic: 'M12 4a2.500 2.500 0 00-2.500 2.500v5a2.500 2.500 0 005 0v-5A2.500 2.500 0 0012 4zM6.500 11.500a5.500 5.500 0 0011 0M12 17v3.500', undo: 'M8 5L4 9l4 4M4 9h10a5.500 5.500 0 010 11H9', copy: 'M8 8h11v11H8zM5 16V5h11', end: 'M5 5v14M19 5v14M8 12h8M13 9l3 3-3 3'
};
const ic = (n, s = n === 'dots' || n === 'grip' ? ' style="stroke-width:3"' : '') => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"${s}><path d="${ICON[n]}"/></svg>`;
const ib = (n, act, label, x = '') => `<button type="button" class="ib" data-act="${act}" aria-label="${esc(label)}" title="${esc(label)}" ${x}>${ic(n)}</button>`;
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem((window.DAYBOOK_NS || 'daybook-') + k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem((window.DAYBOOK_NS || 'daybook-') + k, JSON.stringify(v)); } catch { } };

const U = { view: 'today', open: null, sel: new Set(), selMode: false, cur: null, cl: lsGet('cl', {}), calMode: lsGet('cal', innerWidth < 820 ? 'month' : 'week'), calDate: C.today(), gt: lsGet('gt', 42), more: 60, range: 'week' };
const drop = o => o ? ` data-drop="${esc(JSON.stringify(o))}"` : '';

const V = {
  rail() {
    const all = Model.tasks(), td = C.today(), arch = Model.archived(), live = all.filter(t => Model.open(t) && !arch.has(t.list) && t.kind !== 'note'), L = Model.lists(), n = f => live.filter(f).length || '';
    const a = (id, icon, name, count, dr, menu) => `<a href="#" data-act="go" data-v="${esc(id)}" class="${U.view === id ? 'on' : ''}"${drop(dr)}${U.view === id ? ' aria-current="page"' : ''}>${icon}<span class="n">${esc(name)}</span><small>${count || ''}</small>${menu ? `<button class="x" data-act="${menu}" data-id="${esc(id.slice(2))}" aria-label="Options for ${esc(name)}">${ic('dots')}</button>` : ''}</a>`;
    const dot = c => `<i class="dot" style="--c:${color(c)}"></i>`;
    const cnt = {}; all.forEach(t => { if (Model.open(t)) cnt[t.list] = (cnt[t.list] || 0) + 1; });
    const li = (l, lv) => { const k = L.filter(x => x.parent === l.id && !x.arch), cl = U.cl['r' + l.id]; return `<div style="padding-left:${lv * 14}px">${a('l-' + l.id, l.folder ? `<button data-act="fold" data-k="r${esc(l.id)}" aria-label="Show or hide ${esc(l.name)}">${ic(cl ? 'right' : 'folder')}</button>` : dot(l.color), l.name, l.folder ? '' : cnt[l.id], l.folder ? null : { list: l.id, sec: null, parent: null }, 'listmenu')}</div>` + (cl ? '' : k.map(x => li(x, lv + 1)).join('')); };
    const roots = L.filter(l => !l.arch && (!l.parent || !L.some(x => x.id === l.parent))), fav = [...L.filter(l => l.fav && !l.arch).map(l => a('l-' + l.id, dot(l.color), l.name, cnt[l.id], { list: l.id })), ...Model.coll('filters').filter(f => f.fav).map(f => a('f-' + f.id, ic('filter'), f.name))].join('');
    const tags = Model.tags(), ar = L.filter(l => l.arch), h = (t, act, lab) => `<h2>${t}${act ? `<button data-act="${act}" aria-label="${lab}" title="${lab}">${ic('plus')}</button>` : ''}</h2>`;
    return `<div class="brand">Daybook ${`<button class="ib" style="color:inherit" data-act="search" aria-label="Search" title="Search (/)">${ic('search')}</button>`}</div>`
      + a('inbox', ic('inbox'), 'Inbox', cnt.inbox, { list: 'inbox', sec: null, parent: null }) + a('today', ic('today'), 'Today', n(t => !!t.due && t.due <= td), { due: td }) + a('tomorrow', ic('tomorrow'), 'Tomorrow', n(t => t.due === C.add(td, 1)), { due: C.add(td, 1) }) + a('week', ic('up'), 'Upcoming') + a('follow', ic('fu'), 'Follow-ups', Model.follows().filter(x => x.s.need).length) + a('deadlines', ic('end'), 'Deadlines', Model.deadlines().filter(x => x.s.missed || x.s.need).length) + a('all', ic('all'), 'All tasks', live.length) + (all.some(t => t.pin && Model.open(t)) ? a('pinned', ic('pin'), 'Pinned') : '')
      + h('Plan') + a('cal', ic('week'), 'Calendar') + a('timeline', ic('timeline'), 'Timeline') + a('matrix', ic('matrix'), 'Priority matrix') + a('focus', ic('focus'), 'Focus') + a('habits', ic('habits'), 'Habits') + a('counts', ic('counts'), 'Countdowns') + a('notes', ic('note'), 'Notes') + a('stats', ic('stats'), 'Statistics')
      + (fav ? h('Favourites') + fav : '') + h('Lists', 'newlist', 'Add list or folder') + (roots.map(l => li(l, 0)).join('') || '<a href="#" data-act="newlist"><span class="n" style="color:var(--railmute)">Add your first list</span></a>')
      + h('Filters', 'newfilter', 'Add filter') + Model.coll('filters').map(f => a('f-' + f.id, ic('filter'), f.name, '', null, 'filtermenu')).join('')
      + (tags.length ? h('Tags') + tags.map(([g, c]) => a('t-' + g, `<i class="dot" style="--c:${Model.tagColor(g)}"></i>`, g, c, null, 'tagmenu')).join('') : '')
      + h('More') + a('templates', ic('copy'), 'Templates') + a('done', ic('done'), 'Completed') + a('wont', ic('wont'), 'Won’t do') + a('trash', ic('trash'), 'Trash') + (ar.length ? ar.map(l => a('l-' + l.id, ic('folder'), l.name + ' (archived)', '', null, 'listmenu')).join('') : '') + a('prefs', ic('prefs'), 'Preferences');
  },
  tabs: () => [['today', 'today', 'Today'], ['week', 'up', 'Upcoming'], ['cal', 'week', 'Calendar'], ['focus', 'focus', 'Focus'], ['habits', 'habits', 'Habits']].map(([v, i, n]) => `<a href="#" data-act="go" data-v="${v}" class="${U.view === v ? 'on' : ''}">${ic(i)}${n}</a>`).join(''),

  meta(t, r) {
    const m = [], td = C.today(), l = Model.list(t.list), kids = Model.kids(t.id).filter(k => !k.del);
    if (t.parent && !r.tasks.some(x => x.id === t.parent)) { const p = Model.task(t.parent); if (p) m.push(`<span>${ic('sub')}${esc(p.t.slice(0, 30))}</span>`); }
    if (t.due) m.push(`<span class="${Model.overdue(t, td) ? 'over' : t.due === td && !t.done ? 'now' : ''}">${ic(t.rep ? 'repeat' : 'today')}${r.id === 'today' && t.due === td && t.time ? '' : esc(C.fmtDate(t.due)) + (t.end ? ' to ' + esc(C.fmtDate(t.end)) : '') + (t.time ? ', ' : '')}${t.time ? C.fmtTime(t.time) : ''}${t.dur ? ' (' + C.fmtDur(t.dur) + ')' : ''}</span>`);
    if (t.deadline) { const s = Model.dlState(t); m.push(`<span class="${t.done ? '' : s.missed ? 'over' : s.need || s.left < 36e5 ? 'soon' : ''}">${ic('end')}${t.done ? 'Deadline ' + esc(V.dlDay(t)) : s.missed ? 'Missed by ' + C.fmtLeft(s.left) : (s.need ? 'Start now, ' : '') + C.fmtLeft(s.left) + ' left'}</span>`); }
    if (kids.length) { const n = `${ic('sub')}${kids.filter(k => k.done).length}/${kids.length}`; m.push(r.id !== 'det' && kids.some(k => r.tasks.some(x => x.id === k.id)) ? `<button data-act="fold" data-k="t${esc(t.id)}" aria-expanded="${!U.cl['t' + t.id]}" aria-label="Show or hide subtasks">${n}${ic(U.cl['t' + t.id] ? 'right' : 'down')}</button>` : `<span>${n}</span>`); }
    const tk = Model.ticks(t); if (tk[1]) m.push(`<span>${ic('habits')}${tk[0]}/${tk[1]}</span>`);
    if (t.pomo) { const f = Model.focusLog().filter(x => x.t === t.id).length; m.push(`<span>${ic('focus')}${f}/${t.pomo}</span>`); }
    if (t.cm && t.cm.length) m.push(`<span>${ic('chat')}${t.cm.length}</span>`); if (t.files && t.files.length) m.push(`<span>${ic('clip')}${t.files.length}</span>`);
    if (((t.rem && t.rem.length) || t.rs) && !t.done) m.push(`<span aria-label="Reminder set">${ic('bell')}</span>`);
    if (Model.fuOn(t) && !t.done) { const s = Model.fuState(t); m.push(`<span class="${s.due ? 'over' : ''}" aria-label="Follow-up">${ic('fu')}${s.due ? 'Check in' : esc(C.fmtDate(t.fu.next))}</span>`); }
    t.tags.forEach(g => m.push(`<span class="tag" style="--c:${Model.tagColor(g)}">@${esc(g)}</span>`));
    if (t.done) m.push(`<span>${t.wont ? 'Won’t do' : 'Done'} ${esc(C.fmtDate(C.iso(new Date(t.done))))}</span>`);
    if (!(r.list && !r.list.folder) && l && r.p.group !== 'list') m.push(`<span><i class="dot" style="--c:${color(l.color)};width:9px;height:9px;margin:0"></i>${esc(l.name)}</span>`);
    return m.length ? `<span class="mt">${m.join('')}</span>` : '';
  },
  row(t, r, lv = 0) {
    const sel = U.sel.has(t.id), trash = r.id === 'trash';
    return `<div class="task pr${t.pri} ${t.done ? 'dn' : ''} ${sel ? 'sel' : ''} ${U.cur === t.id || U.open === t.id ? 'cur' : ''}" data-id="${esc(t.id)}" ${trash ? '' : 'data-drag'} style="--lv:${lv}">`
      + (t.kind === 'note' && !U.selMode ? `<span class="ck">${ic('note')}</span>` : `<button class="ck ${U.selMode ? 'sq' : ''}" role="checkbox" aria-checked="${U.selMode ? sel : !!t.done}" data-act="${U.selMode ? 'pick' : trash ? 'restore' : 'toggle'}" aria-label="${U.selMode ? 'Select' : trash ? 'Restore' : 'Complete'} ${esc(t.t)}"><i>${ic('check')}</i></button>`)
      + `<div class="tt" data-act="${U.selMode ? 'pick' : 'open'}" role="button" tabindex="0"><span class="nm">${t.pin ? ic('pin', ' style="width:15px;height:15px;vertical-align:-2px"') + ' ' : ''}${V.inline(t.t)}</span>${Model.desc(t) && r.p.layout !== 'board' ? `<span class="ds">${esc(Model.desc(t).slice(0, 160).replace(/\*\*|`|^#+ |^> /gm, '').replace(/^\s*[-*] (\[[ xX]\] )?/gm, '• '))}</span>` : ''}${V.meta(t, r)}</div>`
      + (U.selMode ? '' : trash ? `<div class="ra" style="opacity:1"><button class="btn g" data-act="restore">Restore</button><button class="btn d" data-act="purge">Delete</button></div>` : `<div class="ra">${t.done || r.id !== 'det' ? '' : ib('fu', 'fumenu', 'Follow-up', Model.fuOn(t) ? 'aria-pressed="true"' : '')}${t.done ? '' : ib('today', 'when', 'Change date')}${ib('dots', 'more', 'More options', 'data-mo')}</div>`)
      + (U.selMode || trash || t.done || (r.id === 'det' && !r.sort) ? '' : `<button type="button" class="grip" data-act="${r.id === 'det' ? 'kmv' : 'mv'}" aria-label="Move ${esc(t.t)}" title="Drag to move, or tap for choices">${ic('grip')}</button>`) + '</div>';
  },
  inline: s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/(^|\s)(https:\/\/[^\s<]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>'),
  md(s) {
    let out = '', li = null; const close = () => { if (li) { out += `</${li}>`; li = null; } };
    for (const l of String(s || '').split('\n')) {
      let m; if (m = /^\s*[-*]\s+(.*)/.exec(l)) { if (li !== 'ul') { close(); out += '<ul>'; li = 'ul'; } const c = /^\[([ xX])\]\s?(.*)/.exec(m[1]); out += c ? `<li class="tk">${c[1] === ' ' ? '☐' : '☑'} ${V.inline(c[2])}</li>` : `<li>${V.inline(m[1])}</li>`; }
      else if (m = /^\s*\d+[.)]\s+(.*)/.exec(l)) { if (li !== 'ol') { close(); out += '<ol>'; li = 'ol'; } out += `<li>${V.inline(m[1])}</li>`; }
      else { close(); if (m = /^(#{1,3})\s+(.*)/.exec(l)) out += `<h3>${V.inline(m[2])}</h3>`; else if (m = /^>\s?(.*)/.exec(l)) out += `<blockquote>${V.inline(m[1])}</blockquote>`; else out += l.trim() ? `<p>${V.inline(l)}</p>` : '<br>'; }
    } close(); return out;
  },
  tree(ts, r) {
    const ids = new Set(ts.map(t => t.id)), go = (t, lv) => { const k = ts.filter(x => x.parent === t.id), cl = U.cl['t' + t.id]; return V.row(t, r, Math.min(lv, 4)) + (cl ? '' : k.map(x => go(x, lv + 1)).join('')); };
    return ts.filter(t => !t.parent || !ids.has(t.parent)).map(t => go(t, 0)).join('');
  },
  tasks(r) {
    if (r.missing) return `<div class="empty"><h2>This one is gone</h2><p class="mute">It may have been deleted on another device.</p></div>`;
    if (r.error) return `<div class="empty"><h2>This filter can’t run</h2><p>${esc(r.error)}.</p><button class="btn" style="margin-top:14px" data-act="editfilter" data-id="${esc(r.filter.id)}">Fix the filter</button></div>`;
    const G = Model.groups(r), board = r.p.layout === 'board', ro = ['done', 'wont', 'trash'].includes(r.id), many = G.length > 1 || (G[0] && G[0].title);
    const addl = x => (ro || x.od || (!many && !x.tasks.length && !board) || (x.drop === null && x.key !== '-') ? '' : `<button class="addl" data-act="quick" data-base="${esc(JSON.stringify(x.drop && '_tag' in x.drop ? { ...r.base, tags: [...new Set([...(r.base.tags || []), x.drop._tag].filter(Boolean))] } : { ...r.base, ...(x.drop || {}) }))}">${ic('plus')}Add task</button>`);
    const tint = k => { const c = board && Model.colTint(r, k); return c ? ` tint" style="--kc:${c}` : ''; };
    const g = x => {
      const k = r.id + x.key, cl = !board && U.cl[k], title = x.title || (board ? (r.list && r.p.group === 'section' ? 'No section' : 'Tasks') : '');
      return `<section class="grp${tint(x.key)}" data-g="${esc(x.key)}"${drop(x.drop)}>` + (title ? `<div class="gh ${x.pri ? 'pr' + x.pri : ''}"${board ? ' data-col title="Drag to move this column"' : ''}><button class="cl ${x.od ? 'od' : ''}" data-act="${board ? 'noop' : 'fold'}" data-k="${esc(k)}" aria-expanded="${!cl}">${board ? '' : ic('down')}${x.color ? `<i class="dot" style="--c:${color(x.color)}"></i>` : ''}${esc(title)} <small>${x.tasks.filter(t => !(r.extra && r.extra.has(t.id))).length || ''}</small></button><span class="grow"></span>${x.od ? `<button class="btn g" data-act="odtoday">Move to today</button>` : ''}${x.sec ? ib('dots', 'secmenu', 'Section options', `data-id="${esc(x.sec.id)}"`) : board && (G.length > 1 || !ro) ? ib('dots', 'colmenu', 'Column options', `data-k="${esc(x.key)}"`) : ''}</div>` : '')
        + (cl ? '' : Store.settings().add === 'bottom' ? V.tree(x.tasks, r) + addl(x) : addl(x) + V.tree(x.tasks, r)) + '</section>';
    };
    const dn = r.doneT || [], showD = ro || r.p.done, doneH = showD && dn.length ? `<section class="grp${tint('-dn')}">${ro ? '' : `<div class="gh"><button class="cl" data-act="fold" data-k="${r.id}-dn" aria-expanded="${!U.cl[r.id + '-dn']}">${ic('down')}Completed <small>${dn.length}</small></button>${board ? `<span class="grow"></span>${ib('dots', 'dnmenu', 'Column options')}` : ''}</div>`}${U.cl[r.id + '-dn'] ? '' : dn.slice(0, U.more).map(t => V.row(t, r)).join('')}${dn.length > U.more ? `<button class="addl" data-act="moredone">Show ${Math.min(60, dn.length - U.more)} more of ${dn.length}</button>` : ''}</section>` : '';
    if (board) return `<div class="board">${G.map(g).join('')}${r.list && !r.list.folder && r.p.group === 'section' ? `<button class="btn q" data-act="newsec">${ic('plus')}Section</button>` : ''}${doneH}</div>`;
    const none = !r.tasks.length && (!showD || !dn.length);
    return `<div class="col1">` + (none ? V.empty(r) : '') + (none && !G.some(x => x.keep && x.key !== 'td') ? '' : G.map(g).join('')) + (r.list && !r.list.folder && r.p.group === 'section' ? `<button class="addl" data-act="newsec">${ic('plus')}Add section</button>` : '') + doneH
      + (r.id === 'trash' && r.tasks.length ? `<button class="btn d" data-act="emptytrash">Empty trash</button>` : '') + '</div>';
  },
  empty(r) {
    const T = { trash: ['Trash is empty', 'Deleted tasks wait here until you clear them.'], done: ['Nothing completed yet', 'Finished tasks collect here, with the date you did them.'], wont: ['Nothing here', 'Tasks you decide against go here, so your completed count stays honest.'], notes: ['No notes yet', 'Notes hold longer text without a checkbox.'], pinned: ['Nothing pinned', 'Pin a task from its menu.'] }[r.id];
    if (T) return `<div class="empty"><h2>${T[0]}</h2><p class="mute">${T[1]}</p>${r.id === 'notes' ? `<button class="btn" style="margin-top:14px" data-act="newnote">New note</button>` : ''}</div>`;
    if (S.tasks.size && r.id === 'today') return `<div class="empty"><h2>Nothing due today</h2><p class="mute">Pick something from Upcoming, or add a task.</p></div>`;
    if (S.tasks.size) return `<div class="empty"><h2>No tasks here</h2><p class="mute">Add one with the button below, or drag one in.</p></div>`;
    return `<div class="empty"><h2>Write it the way you’d say it</h2><p class="mute">Dates, times, repeats, lists and priorities are picked out as you type. Tap an example to try it.</p><div class="ex">${['Send project status Friday 5pm p1 #Work', 'Study for 1h 30m every weekday 8pm #Study', 'Pay credit card bill every 15th !1d', 'Plan long weekend {31 jan} #Personal @travel'].map(x => `<button data-act="example">${x}</button>`).join('')}</div><p class="mute sm" style="margin-top:16px">Moving from another app? <button class="btn g" data-act="import">Import a Todoist or TickTick file</button></p></div>`;
  },

  /* ---- follow-ups ---- */
  rel: s => C.fmtDate(s).replace(/^(Today|Tomorrow|Yesterday)$/, x => x.toLowerCase()),
  ago: n => n < 1 ? 'today' : n === 1 ? 'yesterday' : n + ' days ago',
  fuWhen: (t, s) => s.ended ? 'The time range has ended' : (s.late > 0 ? 'Check-in was due ' + V.rel(t.fu.next) : s.late === 0 ? 'Check in today' : 'Next check-in ' + V.rel(t.fu.next)) + (t.fu.time && s.late <= 0 ? ' at ' + C.fmtTime(t.fu.time) : ''),
  fuCard({ t, s }) {
    const f = t.fu, kids = Model.kids(t.id).filter(k => !k.del).sort((a, b) => a.ord - b.ord), next = kids.find(k => !k.done), p = t.parent && Model.task(t.parent);
    return `<article class="fc ${s.need ? 'need' : ''}" data-id="${esc(t.id)}"><div class="fb" data-act="open" role="button" tabindex="0"><p class="fw">${V.fuWhen(t, s)}${s.quiet && !(s.last && s.since < 1) ? `<span>No update for ${s.since} days</span>` : ''}</p><h3>${V.inline(t.t)}</h3>`
      + (p ? `<p class="sm mute">${ic('sub')}Part of ${esc(p.t)}</p>` : '')
      + (f.who ? `<p class="sm">${ic('chat')}Waiting on ${esc(f.who)}</p>` : '')
      + (kids.length ? `<p class="sm">${ic('sub')}${kids.filter(k => k.done).length} of ${kids.length} steps done${next ? `. Next: ${esc(next.t)}` : ''}</p>` : '')
      + (s.last && s.last.t ? `<p class="sm mute">${ic('clock')}<span>${esc(s.last.t)} <span class="num">(${V.ago(C.diff(C.today(), C.iso(new Date(s.last.at))))})</span></span></p>` : '')
      + `</div><button class="btn ${s.need ? '' : 'q'}" data-act="checkin">${s.need ? 'Check in' : 'Update'}</button></article>`;
  },
  follow() {
    const all = Model.follows(), w = U.fw || 'all', L = all.filter(x => w === 'all' || !!x.t.fu.who === (w === 'who')), key = x => x.t.fu.next || '0', by = (a, b) => key(a).localeCompare(key(b));
    const closed = Model.tasks().filter(t => !t.del && t.fu && t.fu.closed).sort((a, b) => b.fu.closed - a.fu.closed), need = L.filter(x => x.s.need).sort(by), rest = L.filter(x => !x.s.need).sort(by);
    const sec = (n, xs, none) => xs.length || none ? `<section class="grp"><div class="gh"><b>${n} <small>${xs.length || ''}</small></b></div>${xs.map(V.fuCard).join('') || `<p class="mute" style="padding:12px 0">${none}</p>`}</section>` : '';
    if (!all.length && !closed.length) return `<div class="empty"><h2>See things through to the end</h2><p class="mute">A follow-up keeps coming back until the whole matter is closed. Add a task, tap Follow-up, and choose how often to check on it.</p><button class="btn" style="margin-top:14px" data-act="quick">Add a follow-up</button></div>`;
    return `<div class="col1"><span class="seg" style="margin-bottom:12px">${[['all', 'All'], ['who', 'Waiting on others'], ['me', 'On me']].map(([k, l]) => `<button data-act="fwho" data-w="${k}" aria-pressed="${w === k}">${l}</button>`).join('')}</span>`
      + sec('Check in now', need, L.length ? 'You’re up to date.' : 'Nothing here.') + sec('Coming up', rest)
      + (closed.length ? `<section class="grp"><div class="gh"><button class="cl" data-act="fold" data-k="fuc" aria-expanded="${!!U.cl.fuc}">${ic('down')}Closed <small>${closed.length}</small></button></div>${U.cl.fuc ? closed.slice(0, 50).map(t => `<article class="fc" data-id="${esc(t.id)}"><div class="fb" data-act="open" role="button" tabindex="0"><h3>${V.inline(t.t)}</h3><p class="sm mute">${ic('check')}<span>Closed ${V.rel(C.iso(new Date(t.fu.closed)))}, after ${t.fu.log.length} ${t.fu.log.length === 1 ? 'update' : 'updates'}</span></p></div></article>`).join('') : ''}</section>` : '') + '</div>';
  },
  fuBanner() { const n = Model.follows().filter(x => x.s.need).length; return n ? `<button class="fban" data-act="go" data-v="follow">${ic('fu')}<span class="grow">${n} ${n === 1 ? 'follow-up needs' : 'follow-ups need'} a check-in</span>${ic('right')}</button>` : ''; },
  /* ---- deadlines ---- */
  dlDay: (t, low) => (low ? V.rel : C.fmtDate)(t.deadline) + (t.dlt ? ', ' + C.fmtTime(t.dlt) : ''),
  when(ms) { const d = new Date(ms), i = C.iso(d), h = C.fmtTime(C.pad(d.getHours()) + ':' + C.pad(d.getMinutes())); return i === C.today() ? h : V.rel(i) + ', ' + h; },
  /* what to do about it, in one line, with the time left */
  dlSay(t, s) {
    if (s.missed) return `<b>Missed by ${C.fmtLeft(s.left)}</b>`;
    const left = C.fmtLeft(s.left) + ' left'; if (t.began) return `<b>${left}</b><span>Started ${V.when(t.began)}</span>`;
    return `<b>${s.need ? 'Start now, ' : ''}${left}</b>` + (s.tight ? `<span>It takes ${C.fmtDur(t.dur)}, so time is short</span>` : s.late ? `<span>Planned start is too late</span>` : s.need || s.fit ? '' : s.last ? `<span>Start by ${V.when(s.last)}</span>` : '');
  },
  dlLook: (t, s) => s.missed ? 'miss' : s.need || s.left < 36e5 ? 'need' : '',
  dlBar: s => `<i class="dlb" aria-hidden="true"><i style="width:${Math.max(2, Math.round(s.used * 100))}%"></i></i>`,
  dlMoved: s => s.moved ? `Moved ${s.moved === 1 ? 'once' : s.moved + ' times'}` : '',
  dlFacts: (t, s) => [`Finish by ${V.dlDay(t, 1)}`, s.plan ? `start ${V.when(s.plan)}` : '', t.dur ? `takes ${C.fmtDur(t.dur)}` : ''].filter(Boolean).join(', '),
  dlBtn: (t, s, q = '') => s.missed ? `<button class="btn" data-act="decide">Decide</button>` : t.began ? `<button class="btn" data-act="dldone">Done</button>` : `<button class="btn ${s.need ? '' : q}" data-act="begin">Start</button>`,
  dlCard({ t, s }) { return `<article class="fc dl ${V.dlLook(t, s)}" data-id="${esc(t.id)}"><div class="fb" data-act="open" role="button" tabindex="0"><h3>${V.inline(t.t)}</h3><p class="dls">${V.dlSay(t, s)}</p>${V.dlBar(s)}<p class="sm mute"><span>${esc(V.dlFacts(t, s))}${s.moved ? `. <b>${V.dlMoved(s)}</b>` : ''}</span></p></div>${V.dlBtn(t, s, 'q')}</article>`; },
  deadlines() {
    const L = Model.deadlines(), sec = (n, k) => { const x = L.filter(y => y.s.key === k); return x.length ? `<section class="grp"><div class="gh"><b>${n} <small>${x.length}</small></b></div>${x.map(V.dlCard).join('')}</section>` : ''; };
    const old = Date.now() - 30 * 864e5, dn = Model.tasks().filter(t => t.done > old && !t.wont && !t.del && t.deadline), met = dn.filter(t => t.done <= Model.dlAt(t)).length;
    if (!L.length && !dn.length) return `<div class="empty"><h2>Finish on time</h2><p class="mute">Give a task a finish-by time and say how long it takes. Daybook works out when you must start and tells you before it’s too late.</p><button class="btn" style="margin-top:14px" data-act="newdl">Add a deadline</button></div>`;
    return `<div class="col1">${sec('Missed', 0)}${sec('Start now', 1)}${sec('In progress', 2)}${sec('Coming up', 3)}${L.length ? '' : '<p class="mute" style="padding:12px 0">No open deadlines.</p>'}${dn.length ? `<p class="mute">In the last 30 days you finished ${met} of ${dn.length} on time.</p>` : ''}</div>`;
  },
  dlBanner() {
    const L = Model.deadlines(), a = L.filter(x => x.s.missed).length, b = L.filter(x => x.s.need).length; if (!a && !b) return '';
    return `<button class="fban ${a ? 'miss' : 'need'}" data-act="go" data-v="deadlines">${ic('end')}<span class="grow">${[a && `${a} missed ${a === 1 ? 'deadline' : 'deadlines'}`, b && `${b} to start now`].filter(Boolean).join(', ')}</span>${ic('right')}</button>`;
  },
  dlPanel(t) {
    if (!t.deadline || t.done) return ''; const s = Model.dlState(t), al = Model.dlAlerts(t).filter(x => x.at > Date.now());
    const more = [s.moved ? V.dlMoved(s) : '', t.dlmute ? 'Alerts off' : al.length ? al.length + (al.length === 1 ? ' alert' : ' alerts') + ' to come' : ''].filter(Boolean).join(', ') || 'Alerts';
    return `<div class="sec dl ${V.dlLook(t, s)}" role="group" aria-label="Deadline"><div class="dlr"><div class="grow"><p class="dls">${V.dlSay(t, s)}</p><p class="sm mute">${esc(V.dlFacts(t, s))}</p></div>${V.dlBtn(t, s)}</div>${V.dlBar(s)}`
      + (s.late ? `<p class="sm">You plan to start ${V.when(s.plan)}${s.last ? `, but it needs ${C.fmtDur(t.dur)}. Start by ${V.when(s.last)} instead` : ', which is after the deadline'}.</p>` : '')
      + `<div class="dlr top0"><details class="grow"><summary class="mute sm">${more}</summary>${al.length ? `<ul class="fh">${al.map(x => `<li><b>${V.when(x.at)}</b>${esc(x.msg)}</li>`).join('')}</ul>` : ''}${s.moved ? `<ul class="fh">${[...t.dlog].reverse().map(x => `<li><b>Was ${V.when(x.from)}</b>${esc(x.why || 'No reason given')}</li>`).join('')}</ul>` : ''}<button class="btn g" data-act="dlmute">${t.dlmute ? 'Turn alerts on' : 'Turn alerts off'}</button></details><button class="btn g" data-act="ddead" aria-label="Edit deadline">Edit</button></div></div>`;
  },
  /* the follow-up part of the details panel */
  fuPanel(t) {
    const f = t.fu; if (!f) return ''; const on = Model.fuOn(t) && !t.done, s = on && Model.fuState(t), H = [...f.log].reverse(), day = x => C.fmtDate(C.iso(new Date(x)));
    const li = x => `<li><b>${day(x.at)}</b> ${x.k === 'close' ? 'Closed' + (x.t ? ': ' : '') : ''}${x.t ? esc(x.t) : x.k === 'close' ? '' : 'Checked in'}</li>`;
    return `<div class="sec fup"><h3>Follow-up ${on ? '<button class="btn g" data-act="fuedit">Edit</button>' : ''}</h3>`
      + (on ? `<p class="${s.due ? 'over' : ''}">${V.fuWhen(t, s)} <span class="mute sm">(${Model.fuText(f).replace('Every', 'every')}${f.until ? ' until ' + V.rel(f.until) : ''})</span></p>` : `<p class="mute">${f.closed ? 'Closed ' + V.rel(C.iso(new Date(f.closed))) : 'Follow-up stopped'}</p>`)
      + (f.who ? `<p>Waiting on ${esc(f.who)}</p>` : '') + (f.goal ? `<p>Closed when: ${esc(f.goal)}</p>` : '')
      + (on ? '<div class="ln2"><button class="btn" data-act="checkin">Check in</button><button class="btn q" data-act="fuclose">Close it</button></div>' : '')
      + (H.length ? `<ul class="fh">${H.slice(0, 4).map(li).join('')}</ul>${H.length > 4 ? `<details><summary class="mute sm">${H.length - 4} earlier</summary><ul class="fh">${H.slice(4).map(li).join('')}</ul></details>` : ''}` : '') + '</div>';
  },

  /* ---- calendar ---- */
  ev: (e, x = '') => `<div class="ev ${e.done ? 'done' : ''} ${e.ghost ? 'ghosted' : ''}" style="--c:${e.color};${x}" ${e.id ? `data-id="${esc(e.id)}" data-act="open" ${e.ghost || e.done ? '' : 'data-drag'}` : ''} title="${esc(e.t)}${e.ext ? ' (' + esc(e.ext) + ')' : ''}">${e.time && !x ? `<span class="num">${C.fmtTime(e.time)}</span> ` : ''}${esc(e.t)}`,
  cal() {
    const s = Store.settings(), d = U.calDate, td = C.today(), m = U.calMode;
    if (m === 'month') {
      const first = d.slice(0, 8) + '01', a = C.weekStart(first, s.ws), last = C.addMonths(first, 0, 31), n = Math.ceil((C.diff(last, a) + 1) / 7) * 7, ev = Model.agenda(a, C.add(a, n - 1)), max = innerWidth < 820 ? 3 : Math.max(2, Math.floor((innerHeight - 260) / (n / 7) / 25) - 1);
      return `<div class="mon">${[...Array(7)].map((_, i) => `<b>${C.DAYS[(i + s.ws) % 7]}</b>`).join('')}${[...Array(n)].map((_, i) => { const x = C.add(a, i), e = ev.filter(v => v.d === x); return `<div class="dc ${x.slice(0, 7) !== d.slice(0, 7) ? 'out' : ''} ${x === td ? 'today' : ''}" data-act="dayadd" data-d="${x}"${drop({ due: x })}><button class="dn0" data-act="goday" data-d="${x}" aria-label="Open ${C.fmtDate(x)}">${+x.slice(8)}</button>${e.slice(0, max).map(v => V.ev(v) + '</div>').join('')}${e.length > max ? `<button class="more" data-act="goday" data-d="${x}">${innerWidth < 820 ? '+' + (e.length - max) : e.length - max + ' more'}</button>` : ''}</div>`; }).join('')}</div>`;
    }
    if (m === 'agenda') {
      const ev = Model.agenda(d, C.add(d, 59)), days = [...new Set([d, ...ev.map(e => e.d)])].sort();
      return `<div style="overflow:auto;flex:1;padding-bottom:100px">${days.map(x => `<div class="agd ${x === td ? 'today' : ''}"><div class="d"><b>${+x.slice(8)}</b><span class="mute sm">${C.DAYS[C.dow(x)]}, ${C.MON[+x.slice(5, 7) - 1]}</span></div><div style="display:grid;gap:5px">${ev.filter(e => e.d === x).map(v => V.ev(v) + '</div>').join('') || '<span class="mute">Nothing planned</span>'}</div></div>`).join('')}</div>`;
    }
    const n = { day: 1, '3day': 3, week: 7 }[m], a = m === 'week' ? C.weekStart(d, s.ws) : d, ds = [...Array(n)].map((_, i) => C.add(a, i)), ev = Model.agenda(a, C.add(a, n - 1)), cols = `grid-template-columns:52px repeat(${n},minmax(${n > 3 ? 82 : 60}px,1fr))`;
    const col = x => {
      const L = ev.filter(e => e.d === x && e.time).map(e => ({ ...e, a: C.mins(e.time), b: Math.min(1440, C.mins(e.time) + Math.max(30, e.dur || 30)) })).sort((p, q) => p.a - q.a || q.b - p.b); let cl = [], end = -1, out = '';
      const flush = () => { const w = Math.max(...cl.map(e => e.k)) + 1; cl.forEach(e => out += V.ev(e, `top:${e.a * .8}px;height:${(e.b - e.a) * .8 - 2}px;left:${e.k / w * 100}%;width:calc(${100 / w}% - 3px)`) + `<small>${C.fmtTime(e.time)}${e.dur ? ' to ' + C.fmtTime(C.hm(e.a + e.dur)) : ''}</small>${e.id && !e.ghost && !e.done ? '<i class="rz" data-rz></i>' : ''}</div>`); cl = []; };
      L.forEach(e => { if (e.a >= end && cl.length) flush(); if (!cl.length) end = -1; let k = 0; while (cl.some(q => q.k === k && q.b > e.a)) k++; e.k = k; cl.push(e); end = Math.max(end, e.b); }); if (cl.length) flush(); return out;
    };
    const now = new Date(), un = Model.resolve('all').tasks.filter(t => !t.due).sort((p, q) => p.pri - q.pri);
    return `<div class="calw"><div class="tg" id="tg"><div class="tgh" style="${cols}"><span></span>${ds.map(x => `<div class="hd ${x === td ? 'today' : ''}"><button data-act="goday" data-d="${x}">${C.DAYS[C.dow(x)]}<b>${+x.slice(8)}</b></button></div>`).join('')}<span class="mute" style="font-size:13px;text-align:right;padding:4px 6px">All day</span>${ds.map(x => `<div class="ad" data-act="dayadd" data-d="${x}"${drop({ due: x, time: null })}>${ev.filter(e => e.d === x && !e.time).map(v => V.ev(v) + '</div>').join('')}</div>`).join('')}</div>
      <div class="tgb" style="${cols}"><div class="hr">${[...Array(23)].map((_, i) => `<span style="top:${(i + 1) * 48}px">${C.fmtTime(C.pad(i + 1) + ':00')}</span>`).join('')}</div>${ds.map(x => `<div class="tgc" data-act="slot" data-d="${x}">${x === td ? `<i class="nowl" style="top:${(now.getHours() * 60 + now.getMinutes()) * .8}px"></i>` : ''}${col(x)}</div>`).join('')}</div></div>
      <div class="tray"${drop({ due: null })}><h3>No date yet</h3><p class="mute sm">Drag onto the calendar to plan it.</p>${un.slice(0, 60).map(t => V.ev({ id: t.id, t: t.t, color: color((Model.list(t.list) || {}).color) }) + '</div>').join('') || '<p class="sm" style="margin-top:8px">Every task has a date.</p>'}</div></div>`;
  },
  timeline() {
    const r = Model.resolve('all'), td = C.today(), ts = r.tasks.filter(t => t.due), W = U.gt; if (!ts.length) return `<div class="empty"><h2>No dated tasks to show</h2><p class="mute">Tasks with a date appear as bars. Drag a bar to move it, or its right edge to make it span several days.</p></div>`;
    const min = ts.reduce((m, t) => t.due < m ? t.due : m, td), a = C.add(min < C.add(td, -60) ? C.add(td, -60) : min, -3), max = ts.reduce((m, t) => (t.end || t.due) > m ? t.end || t.due : m, td), n = Math.min(400, Math.max(45, C.diff(max, a) + 14));
    const by = [Model.list('inbox'), ...Model.lists()].map(l => [l, ts.filter(t => t.list === l.id).sort(Model.sorter('date'))]).filter(x => x[1].length);
    return `<div class="gt" id="gt" data-a="${a}"><div class="in" style="--n:${n};--w:${W}px"><i class="tdl" style="left:calc(${C.diff(td, a) + .5}*var(--w) + ${innerWidth < 820 ? 110 : 170}px)"></i><div class="gr h"><div class="lb"></div>${[...Array(n)].map((_, i) => { const x = C.add(a, i), dd = +x.slice(8); return `<div class="c ${x === td ? 'today' : ''}">${W > 30 || dd === 1 || C.dow(x) === 1 ? (dd === 1 || i === 0 ? C.MON[+x.slice(5, 7) - 1] : W > 30 ? C.DAYS[C.dow(x)][0] : '') + '<br>' + dd : ''}</div>`; }).join('')}</div>${by.map(([l, L]) => `<div class="gr l"><div class="lb">${esc(l.name)}</div></div>` + L.map(t => { const s = Math.max(0, C.diff(t.due, a)), e = C.diff(t.end || t.due, a); return e < 0 ? '' : `<div class="gr"><div class="lb">${esc(t.t)}</div><div class="ln"><div class="gb" data-gb="${esc(t.id)}" style="--c:${color(l.color)};left:${s * W}px;width:${Math.max(W, (e - s + 1) * W) - 3}px" title="${esc(t.t)}">${esc(t.t)}<i class="rz"></i></div></div></div>`; }).join('')).join('')}</div></div>`;
  },
  matrix() {
    const r = Model.resolve('all'); r.p = { ...r.p, layout: 'board' };
    return `<div class="mx">${[1, 2, 3, 4].map(p => { const t = r.tasks.filter(x => x.pri === p).sort(Model.sorter('smart')); return `<section class="qd pr${p}"${drop({ pri: p })}><h2>${QUAD[p]}<button class="ib" style="color:inherit" data-act="quick" data-base='{"pri":${p}}' aria-label="Add to ${QUAD[p]}">${ic('plus')}</button></h2><p class="mute sm">${['', 'Urgent and important', 'Important, not urgent', 'Urgent, not important', 'Neither'][p]}</p>${t.slice(0, 80).map(x => V.row(x, r)).join('')}</section>`; }).join('')}</div>`;
  },

  /* ---- habits ---- */
  habits() {
    const td = C.today(), ds = [...Array(7)].map((_, i) => C.add(td, i - 6)), H = Model.coll('habits'), live = H.filter(h => !h.arch), ar = H.filter(h => h.arch);
    if (!H.length) return `<div class="empty"><h2>Build a streak</h2><p class="mute">Track something daily, on chosen weekdays, or a number of times a week. Counts work too, such as 8 glasses of water.</p><button class="btn" style="margin-top:14px" data-act="newhabit">Add a habit</button></div>`;
    return `<div class="hb h"><span class="nm"></span>${ds.map(d => `<span>${C.DAYS[C.dow(d)]}<br>${+d.slice(8)}</span>`).join('')}<span style="text-align:right">Streak</span></div>${live.map(h => `<div class="hb" style="--c:${color(h.color)}"><div class="nm" data-act="habit" data-id="${esc(h.id)}" role="button" tabindex="0"><b>${esc(h.name)}</b><span class="mute sm">${h.per ? h.per + ' times a week' : !h.days || !h.days.length || h.days.length === 7 ? 'Every day' : h.days.map(i => C.DAYS[i]).join(', ')}${h.goal > 1 ? ', ' + h.goal + ' ' + esc(h.unit || 'times') : ''}</span></div>${ds.map(d => { const v = (h.log || {})[d] || 0, g = h.goal || 1; return `<button class="hc ${v >= g ? 'full' : ''} ${Model.hDue(h, d) ? '' : 'offd'}" style="--q:${Math.min(100, v / g * 100)}%" data-act="hlog" data-id="${esc(h.id)}" data-d="${d}" aria-label="${esc(h.name)}, ${C.fmtDate(d)}: ${v} of ${g}"><i>${v >= g ? ic('check', ' style="width:15px;height:15px;stroke-width:3"') : g > 1 && v ? v : ''}</i></button>`; }).join('')}<span class="st">${Model.hStreak(h)}${h.per ? 'w' : 'd'}</span></div>`).join('')}<button class="addl" data-act="newhabit">${ic('plus')}Add habit</button>${ar.length ? `<p class="mute sm" style="margin-top:20px">Archived: ${ar.map(h => `<button class="btn g" data-act="habit" data-id="${esc(h.id)}">${esc(h.name)}</button>`).join('')}</p>` : ''}`;
  },
  counts() {
    const td = C.today(), L = Model.coll('counts').map(c => { let d = c.date; if (c.yearly) while (d < td) d = C.addMonths(d, 12); return { ...c, d, n: C.diff(d, td) }; }).sort((a, b) => (a.n < 0) - (b.n < 0) || Math.abs(a.n) - Math.abs(b.n));
    return `<div class="cd">${L.map(c => `<button style="--c:${color(c.color)}" data-act="count" data-id="${esc(c.id)}"><span>${esc(c.name)}</span><span><b>${Math.abs(c.n)}</b> ${Math.abs(c.n) === 1 ? 'day' : 'days'} ${c.n < 0 ? 'ago' : c.n ? 'to go' : '(today)'}<br><span class="sm">${C.D(c.d).getDate()} ${C.MON[+c.d.slice(5, 7) - 1]} ${c.d.slice(0, 4)}</span></span></button>`).join('')}</div><button class="addl" data-act="count">${ic('plus')}Add countdown</button>`;
  },
  templates() {
    return `<div class="col1"><h2>Your templates</h2><div class="rowl">${Model.coll('templates').map(t => `<div><span class="grow">${esc(t.name)} <span class="mute sm">${t.tasks.length} tasks</span></span><button class="btn q" data-act="usetpl" data-id="${esc(t.id)}">Use</button>${ib('trash', 'deltpl', 'Delete template', `data-id="${esc(t.id)}"`)}</div>`).join('') || '<p class="mute" style="padding:10px 0">Open a list’s menu and choose “Save as template” to keep its structure.</p>'}</div><h2 style="margin-top:28px">Ready-made</h2><div class="rowl">${TPL.map((t, i) => `<div><span class="grow">${t.name} <span class="mute sm">${t.tasks.length} tasks</span></span><button class="btn q" data-act="usetpl" data-i="${i}">Use</button></div>`).join('')}</div></div>`;
  },

  /* ---- statistics ---- */
  stats() {
    const s = Model.stats(), g = Store.settings(), td = C.today(), n = U.range === 'week' ? 7 : 30, ds = [...Array(n)].map((_, i) => C.add(td, i - n + 1)), sum = o => ds.reduce((a, d) => a + (o[d] || 0), 0);
    const bars = (vals, labs, goal) => { const m = Math.max(1, ...vals); return `<div class="bars">${vals.map((v, i) => `<div class="${v ? '' : 'nz'}" title="${esc(labs[i])}: ${v}">${v && vals.length < 15 ? v : ''}<i style="height:${v / m * 82}%"></i></div>`).join('')}</div><div class="bx">${labs.map((l, i) => vals.length < 15 || i % 6 === 0 ? `<span>${esc(l)}</span>`   : '').join('')}</div>`; };
    const lab = ds.map(d => n === 7 ? C.DAYS[C.dow(d)] : +d.slice(8) + ' ' + C.MON[+d.slice(5, 7) - 1]), li = Object.entries(s.list).map(([id, c]) => [Model.list(id) || { name: 'Deleted list' }, c]).sort((a, b) => b[1] - a[1]).slice(0, 7), lm = Math.max(1, ...li.map(x => x[1])), pk = s.hr.indexOf(Math.max(...s.hr)), fw = sum(s.fm);
    return `<div class="st4"><div><b>${s.today}<span class="mute" style="font-size:.5em"> / ${g.goalDay}</span></b>done today</div><div><b>${s.week}<span class="mute" style="font-size:.5em"> / ${g.goalWeek}</span></b>done this week</div><div><b>${s.streak}</b>day goal streak</div><div><b>${s.pts.toLocaleString()}</b>${s.level}${s.next ? `<span class="mute sm">, ${(s.next[0] - s.pts).toLocaleString()} to ${s.next[1]}</span>` : ''}</div></div>
      <div class="ch2"><section><h2>Tasks completed: ${sum(s.by)} in ${n} days</h2>${bars(ds.map(d => s.by[d] || 0), lab)}</section><section><h2>Focus time: ${fw ? C.fmtDur(Math.round(fw)) : 'none yet'} in ${n} days</h2>${bars(ds.map(d => Math.round(s.fm[d] || 0)), lab)}<p class="mute sm">Minutes a day</p></section>
      <section><h2>${s.total > 9 ? 'You finish most around ' + C.fmtTime(C.pad(pk) + ':00') : 'When you finish tasks'}</h2>${bars([...Array(8)].map((_, i) => s.hr[i * 3] + s.hr[i * 3 + 1] + s.hr[i * 3 + 2]), [...Array(8)].map((_, i) => C.fmtTime(C.pad(i * 3) + ':00').replace(' ', '')))}</section><section><h2>Completed by list</h2><div class="hbars">${li.map(([l, c]) => `<span>${esc(l.name)}</span><i style="--c:${color(l.color)};width:${c / lm * 100}%"></i><b class="num">${c}</b>`).join('') || '<span class="mute">Nothing completed yet</span>'}</div>${s.onTime !== null ? `<p style="margin-top:16px">${s.onTime}% of dated tasks were finished on time.</p>` : ''}</section></div>
      <div class="ln2" style="margin-top:28px"><button class="btn q" data-act="report">Write a summary report</button><button class="btn g" data-act="go" data-v="prefs">Change goals</button></div>`;
  },

  prefs() {
    const s = Store.settings(), o = (v, cur, t) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}>${t}</option>`, num = (k, l, a, b) => `<label class="fl">${l}<input type="number" id="pf-${k}" data-set="${k}" min="${a}" max="${b}" value="${s[k]}" inputmode="numeric"></label>`, tog = (k, l) => `<label class="ln2"><input type="checkbox" id="pf-${k}" data-set="${k}"${s[k] ? ' checked' : ''}>${l}</label>`;
    return `<div class="pf"><section><h2>Look</h2><div class="chips">${['berry', 'ink', 'blue', 'teal', 'green', 'orange'].map(a => `<button class="chip ${s.accent === a ? 'on' : ''}" data-act="accent" data-a="${a}">${a[0].toUpperCase() + a.slice(1)}</button>`).join('')}</div><div class="f2"><label class="fl">Open on<select id="pf-start" data-set="start">${['today', 'inbox', 'week', 'follow', 'cal', 'matrix', 'all'].map(v => o(v, s.start, Model.NAMES[v])).join('')}</select></label><label class="fl">Week starts on<select id="pf-ws" data-set="ws" data-n>${[1, 0, 6].map(v => o(v, s.ws, C.DAYL[v])).join('')}</select></label><label class="fl">Add new tasks to<select id="pf-add" data-set="add">${o('top', s.add, 'Top of the list')}${o('bottom', s.add, 'Bottom of the list')}</select></label></div></section>
      <section><h2>Goals</h2><div class="f2">${num('goalDay', 'Tasks a day', 1, 99)}${num('goalWeek', 'Tasks a week', 1, 500)}</div><div><p class="mute sm" style="margin-bottom:6px">Days off don’t break your streak</p><div class="chips">${C.DAYS.map((d, i) => `<button class="chip ${s.off.includes(i) ? 'on' : ''}" data-act="off" data-i="${i}" aria-pressed="${s.off.includes(i)}">${d}</button>`).join('')}</div></div></section>
      <section><h2>Focus timer</h2><div class="f2">${num('work', 'Focus minutes', 1, 180)}${num('short', 'Short break', 1, 60)}${num('long', 'Long break', 1, 90)}${num('every', 'Long break after', 2, 12)}</div>${tog('auto', 'Start the next round by itself')}${tog('sound', 'Play a sound for timers and reminders')}</section>
      <section><h2>Reminders</h2><p>${window.DAYBOOK_APP && DAYBOOK_APP.native ? 'Your phone alerts you even when Daybook is closed or offline.' : 'Daybook can alert you only while it’s open. For alerts when it’s closed, add dated tasks to your phone’s calendar, or install the desktop app and leave it running.'}</p><label class="fl" style="max-width:220px">Time for all-day reminders<input type="time" id="pf-allday" data-set="allday" value="${s.allday}"></label><div class="ln2"><button class="btn q" data-act="ics">Download calendar file (.ics)</button><button class="btn q" id="desk" data-act="desk" hidden>Install desktop app</button></div></section>
      ${window.DAYBOOK_APP ? DAYBOOK_APP.settings() : ''}<section><h2>Your data</h2><div class="ln2"><button class="btn q" data-act="import">Import a file</button><button class="btn q" data-act="backup">Download backup</button><button class="btn q" data-act="csv">Export as CSV</button><button class="btn d" data-act="cleardone">Delete old completed tasks</button></div>${Model.coll('cals').map(c => `<div class="ln2"><i class="dot" style="--c:${color(c.color)}"></i>${esc(c.name)} <span class="mute sm">${(c.ev || []).length} events</span><button class="btn g" data-act="caloff" data-id="${esc(c.id)}">${c.off ? 'Show' : 'Hide'}</button><button class="btn d" data-act="caldel" data-id="${esc(c.id)}">Remove</button></div>`).join('')}</section>
      <section><h2>Help</h2><div class="ln2"><button class="btn q" data-act="keys">Keyboard shortcuts</button><button class="btn q" data-act="syntax">What I can type</button></div></section></div>`;
  }
};

const TPL = [
  { name: 'Weekly review', color: '#0b7a80', secs: ['Look back', 'Look ahead'], tasks: [['Clear the Inbox', 0], ['Review what got done', 0], ['Reschedule or drop overdue tasks', 0], ['Check next week’s calendar', 1], ['Choose three priorities for the week', 1], ['Block time for each priority', 1]] },
  { name: 'Job handover', color: '#c26a00', secs: ['Document', 'Transfer', 'Close out'], tasks: [['List every responsibility and its next owner', 0], ['Write up open items and their status', 0], ['Record key contacts', 0], ['Hold walkthrough sessions', 1], ['Hand over files and shared folders', 1], ['Introduce the new owner to contacts', 1], ['Return equipment', 2], ['Confirm final settlement and documents', 2]] },
  { name: 'Exam study plan', color: '#2463c9', secs: ['Set up', 'Study', 'Revise'], tasks: [['Note exam date and registration deadline', 0], ['Split the syllabus into weekly topics', 0], ['First pass through all topics', 1], ['Practice questions by topic', 1], ['Full mock exam', 2], ['Review weak areas from the mock', 2]] },
  { name: 'Trip', color: '#6a4bc4', secs: ['Book', 'Prepare', 'Pack'], tasks: [['Tickets', 0], ['Stay', 0], ['Check passport and visa validity', 1], ['Travel insurance', 1], ['Currency and cards', 1], ['Documents', 2], ['Chargers and adapter', 2], ['Medicines', 2]] },
  { name: 'Meeting', color: '#b01e62', secs: ['Before', 'After'], tasks: [['Agree the goal and agenda', 0], ['Send material in advance', 0], ['Send notes and decisions', 1], ['Add follow-up tasks', 1]] }
];
