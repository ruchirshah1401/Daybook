/* Daybook motion: changes only what differs on screen, then glides tasks from where they were to where they are now. */
const Motion = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), EASE = 'cubic-bezier(.2,.8,.2,1)', live = new Map();
  let origin = null, skip = false, going = [];
  const off = () => calm.matches;

  /* ---- drawing: makes `el` match the HTML while keeping the elements that stay ---- */
  const key = n => n.nodeType === 1 && n.dataset ? n.dataset.id || n.dataset.g || n.dataset.gb || n.dataset.v || '' : '', full = n => { const k = key(n); return k && n.nodeName + ':' + k; };
  function patch(m, n) {
    if (m.nodeType !== 1) { if (m.nodeValue !== n.nodeValue) m.nodeValue = n.nodeValue; return; }
    if (m.nodeName === 'CLAUDE-SHARE' || m.isEqualNode(n)) return;
    for (const a of [...m.attributes]) if (!n.hasAttribute(a.name)) m.removeAttribute(a.name);
    for (const a of n.attributes) if (m.getAttribute(a.name) !== a.value) m.setAttribute(a.name, a.value);
    children(m, n);
  }
  function children(a, b) {
    const next = [...b.childNodes], want = new Set(next.map(full).filter(Boolean)), old = new Map();
    for (const n of a.childNodes) { const k = full(n); if (k && !old.has(k)) old.set(k, n); }
    let cur = a.firstChild; const clear = () => { while (cur && full(cur) && !want.has(full(cur))) { const x = cur; cur = cur.nextSibling; x.remove(); } };
    for (const n of next) {
      clear(); const k = full(n), m = k ? old.get(k) : cur && !full(cur) && cur.nodeName === n.nodeName ? cur : null;
      if (!m) { a.insertBefore(n, cur); continue; }
      if (k) old.delete(k); if (m === cur) cur = cur.nextSibling; else a.insertBefore(m, cur); patch(m, n);
    }
    while (cur) { const x = cur; cur = cur.nextSibling; x.remove(); }
  }
  function put(el, html) {
    if (el._h === html) return; const t = document.createElement('template'); t.innerHTML = html; children(el, t.content); el._h = html;
  }

  /* ---- movement: positions before and after a redraw ---- */
  const parts = el => { const L = el.querySelectorAll('.task,.grp>.gh,.grp>.addl'); return L.length > 400 ? [] : L; };
  const name = e => e.dataset.id || (e.className.split(' ')[0] + (e.parentNode.dataset.g || ''));
  function look(el) { const m = new Map(); if (off() || skip) return m; parts(el).forEach(e => m.set(name(e), e.getBoundingClientRect())); return m; }
  function run(e, frames, ms) {
    const a = e.animate(frames, { duration: ms, easing: EASE }); live.set(e, a); const end = () => { if (live.get(e) === a) live.delete(e); }; a.onfinish = end; a.oncancel = end;
  }
  function settle(el, was) {
    if (!was.size) return; live.forEach(a => a.cancel());
    const seen = q => q.bottom > 0 && q.top < innerHeight && q.right > 0 && q.left < innerWidth, L = [...parts(el)].map(e => [e, e.getBoundingClientRect()]);
    L.forEach(([e, q]) => {
      const k = name(e), held = origin && origin.id === k, p = held ? origin.q : was.get(k);
      if (!p) { if (e.dataset.id && seen(q)) run(e, [{ opacity: 0, transform: 'translateY(-8px) scale(.98)' }, { opacity: 1, transform: 'none' }], 220); return; }
      const x = p.left - q.left, y = p.top - q.top; if (Math.abs(x) + Math.abs(y) < 1 || !(seen(p) || seen(q))) return;
      const z = held ? { zIndex: 5 } : {}; run(e, [{ transform: `translate(${x}px,${y}px)`, ...z }, { transform: 'none', ...z }], held ? 200 : 280);
    });
  }
  const enter = el => { if (!off()) el.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: EASE }); };
  /* a ticked task pops, and fades when this view hides finished tasks; returns how long that takes */
  function tick(box, row, gone) {
    box.setAttribute('aria-checked', 'true'); row.classList.add('tick');
    if (gone) going.push(row.animate([{ opacity: 1 }, { opacity: 1, offset: .5 }, { opacity: 0 }], { duration: 300, fill: 'forwards' })); return gone ? 300 : 240;
  }
  function done() { origin = null; skip = false; going.forEach(a => a.cancel()); going = []; }
  const leave = e => { if (off() || !e.isConnected) return e.remove(); e.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(10px)' }], { duration: 160, fill: 'forwards' }).onfinish = () => e.remove(); };

  return { off, put, look, settle, enter, tick, done, leave, from(id, q) { origin = { id, q }; }, still() { skip = true; } };
})();
