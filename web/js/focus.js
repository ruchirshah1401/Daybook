/* Daybook focus: Pomodoro and stopwatch. The running timer lives in this browser, so it survives a reload; finished sessions are synced. */
const Focus = (() => {
  let F = lsGet('focus', null) || { mode: 'pomo', phase: 'work', run: false, start: 0, ms: 0, n: 0, task: null }, ctx = null, node = null, noise = null;
  const save = () => lsSet('focus', F), len = () => { const s = Store.settings(); return F.mode === 'watch' ? 0 : s[F.phase] * 6e4; };
  const gone = () => F.ms + (F.run ? Date.now() - F.start : 0), left = () => Math.max(0, len() - gone());
  const mmss = ms => { const s = Math.round(ms / 1000), h = Math.floor(s / 3600); return (h ? h + ':' + C.pad(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + C.pad(s % 60); };
  const shown = () => mmss(F.mode === 'watch' ? gone() : Math.ceil(left() / 1000) * 1000);
  const audio = () => { try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch { } return ctx; };
  function beep() {
    if (!Store.settings().sound || !audio()) return;
    [660, 880, 990].forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * .22; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.18, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .5); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .55); });
  }
  /* background sound made on the fly: white, brown (deep rumble) or rain */
  function setNoise(k) {
    if (node) { try { node.stop(); } catch { } node = null; } noise = noise === k ? null : k; if (!noise || !audio()) { render(); return; }
    const b = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = b.getChannelData(0); let l = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (noise === 'White noise') d[i] = w * .22; else { l = (l + .02 * w) / 1.02; d[i] = noise === 'Deep rumble' ? l * 3 : l * 1.2 + (Math.random() < .0009 ? w * .5 : 0) + w * .05; } }
    node = ctx.createBufferSource(); node.buffer = b; node.loop = true; const g = ctx.createGain(); g.gain.value = .5; node.connect(g).connect(ctx.destination); node.start(); render();
  }
  function log(ms) {
    const m = Math.round(ms / 6e3) / 10; if (m < 1) return; const at = Date.now(), id = C.iso(new Date()).slice(0, 7), e = { s: { [at]: { m, t: F.task || null, k: F.mode } } };
    Store.commit([S.focus.has(id) ? { c: 'focus', id, up: e } : { c: 'focus', id, set: e }], null, true);
  }
  function next(skip) {
    const s = Store.settings();
    if (F.phase === 'work') { if (!skip) { F.n++; log(len()); } else log(gone()); F.phase = F.n && F.n % s.every === 0 && !skip ? 'long' : 'short'; } else F.phase = 'work';
    F.ms = 0; F.run = !!s.auto && !skip; F.start = Date.now(); save(); render();
  }
  function tick() {
    if (F.run && F.mode === 'pomo' && left() <= 0) { const w = F.phase === 'work'; next(false); beep(); App.alert(w ? 'Focus round finished. Time for a break.' : 'Break over. Ready to focus?', [['Open timer', () => App.go('focus')]]); }
    const t = document.getElementById('ftime'), a = document.getElementById('farc'), p = document.getElementById('fpill');
    if (t) t.textContent = shown(); if (a) a.setAttribute('stroke-dashoffset', arc()); if (p) { p.hidden = !(F.run || F.ms) || U.view === 'focus'; p.lastChild.textContent = shown(); }
    const ti = F.run ? shown() + ' Daybook' : 'Daybook task manager'; if (document.title !== ti) document.title = ti;
  }
  const R = 2 * Math.PI * 104, arc = () => F.mode === 'watch' ? R * (1 - (gone() % 36e5) / 36e5) : R * (1 - left() / (len() || 1));
  const render = () => { if (U.view === 'focus') App.view(); else tick(); };
  const act = {
    ftoggle() { audio(); if (F.run) { F.ms = gone(); F.run = false; } else { F.start = Date.now(); F.run = true; } save(); render(); },
    fskip() { next(true); }, freset() { F.ms = 0; F.run = false; save(); render(); },
    fstop() { log(gone()); F.ms = 0; F.run = false; save(); App.toast('Session saved'); render(); },
    fmode(el) { if ((F.run || F.ms) && F.mode === 'watch') log(gone()); F = { ...F, mode: el.dataset.m, phase: 'work', run: false, ms: 0 }; save(); render(); },
    fnoise(el) { setNoise(el.dataset.k); },
    ftask(el) { App.pickTask(el, id => { F.task = id; save(); render(); }); },
    fdel(el) { const at = +el.dataset.at, id = C.iso(new Date(at)).slice(0, 7); Store.commit([{ c: 'focus', id, up: { s: { [at]: null } } }], 'Session removed'); }
  };
  const start = id => { F = { ...F, task: id, mode: 'pomo', phase: 'work', ms: 0, run: true, start: Date.now() }; audio(); save(); App.go('focus'); };
  function view() {
    const t = F.task && Model.task(F.task), L = Model.focusLog(), td = C.today(), tm = L.filter(x => C.iso(new Date(x.at)) === td).reduce((a, x) => a + x.m, 0), w = F.mode === 'watch';
    return `<div class="fx"><section><div style="text-align:center"><span class="seg"><button data-act="fmode" data-m="pomo" aria-pressed="${!w}">Pomodoro</button><button data-act="fmode" data-m="watch" aria-pressed="${w}">Stopwatch</button></span></div>
      <div class="ring"><svg viewBox="0 0 240 240"><circle cx="120" cy="120" r="104" fill="none" stroke="var(--soft)" stroke-width="13"/><circle id="farc" cx="120" cy="120" r="104" fill="none" stroke="${F.phase === 'work' ? 'var(--acc)' : 'var(--ok)'}" stroke-width="13" stroke-linecap="round" transform="rotate(-90 120 120)" stroke-dasharray="${R}" stroke-dashoffset="${arc()}"/></svg><div class="tm"><b id="ftime">${shown()}</b><span class="mute">${w ? 'Stopwatch' : { work: 'Focus, round ' + (F.n + 1), short: 'Short break', long: 'Long break' }[F.phase]}</span></div></div>
      <div class="ctr"><button class="btn" data-act="ftoggle">${F.run ? 'Pause' : F.ms ? 'Resume' : 'Start'}</button>${w ? `<button class="btn q" data-act="fstop"${gone() ? '' : ' disabled'}>Finish and save</button>` : `<button class="btn q" data-act="fskip">${F.phase === 'work' ? 'End round' : 'Skip break'}</button>`}<button class="btn g" data-act="freset">Reset</button></div>
      <div class="ctr" style="margin-top:18px"><button class="chip ${t ? 'on' : ''}" data-act="ftask">${ic('done')}${t ? esc(t.t.slice(0, 40)) : 'Choose a task to focus on'}</button></div>
      <div class="ctr" style="margin-top:12px">${['Rain', 'Deep rumble', 'White noise'].map(k => `<button class="chip ${noise === k ? 'on' : ''}" data-act="fnoise" data-k="${k}" aria-pressed="${noise === k}">${k}</button>`).join('')}</div></section>
      <section><h2>${tm ? C.fmtDur(Math.round(tm)) + ' focused today' : 'No focus sessions today'}</h2><div class="rowl">${L.slice(0, 12).map(x => { const k = x.t && Model.task(x.t), d = new Date(x.at); return `<div><span class="grow">${k ? esc(k.t) : 'Focus session'}<br><span class="mute sm">${C.fmtDate(C.iso(d))}, ${C.fmtTime(C.pad(d.getHours()) + ':' + C.pad(d.getMinutes()))}</span></span><b class="num">${C.fmtDur(Math.max(1, Math.round(x.m)))}</b><button class="ib" data-act="fdel" data-at="${x.at}" aria-label="Remove session">${ic('x')}</button></div>`; }).join('') || '<p class="mute" style="padding:12px 0">Rounds you finish are listed here and counted in Statistics.</p>'}</div></section></div>`;
  }
  setInterval(tick, 500);
  return { view, act, start, beep, tick };
})();
