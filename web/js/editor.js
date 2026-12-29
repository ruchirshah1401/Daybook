/* Daybook editor: a description made of text and list rows (tick boxes, bullets, numbers), saved as Markdown lines.
   With {only:true} it is a plain set of rows, used for subtasks in the add box. */
const Editor = (() => {
  const LINE = /^(\s*)(?:[-*] \[( |x|X)\](?: |$)|([-*])\s+|(\d{1,2})[.)]\s+)(.*)$/;
  function parse(md) {
    const B = [];
    String(md || '').split('\n').forEach(l => {
      const m = LINE.exec(l), last = B[B.length - 1];
      if (m) B.push({ k: m[2] != null ? 'check' : m[3] ? 'ul' : 'ol', d: /x/i.test(m[2] || ''), lv: Math.min(3, Math.floor(m[1].length / 2)), t: m[5] });
      else if (last && last.k === 'text') last.t += '\n' + l; else B.push({ k: 'text', t: l });
    });
    return B;
  }
  const number = (B, i) => { let n = 1; for (let j = i - 1; j >= 0 && B[j].k !== 'text'; j--) { if (B[j].lv < B[i].lv) break; if (B[j].lv === B[i].lv) { if (B[j].k !== 'ol') break; n++; } } return n; };
  const toMd = B => B.map((b, i) => b.k === 'text' ? b.t : '  '.repeat(b.lv || 0) + (b.k === 'check' ? `- [${b.d ? 'x' : ' '}] ` : b.k === 'ul' ? '- ' : number(B, i) + '. ') + b.t).join('\n').replace(/\s+$/, '');

  const row = x => typeof x === 'string' ? { k: 'sub', t: x } : { k: 'sub', t: x.t, fu: x.fu || null };
  function make(host, md, o = {}) {
    let B = o.only ? (o.rows || []).map(row) : parse(md), cur = 0, pos = 0;
    const grow = t => { t.style.height = 'auto'; if (t.scrollHeight) t.style.height = t.scrollHeight + 'px'; };
    const changed = now => { if (o.onChange) o.onChange(!!now); };
    const area = i => host.querySelector(`[data-i="${i}"] textarea`);
    const focus = (i, p) => { const a = area(i); if (a) { a.focus(); const q = p == null ? a.value.length : p; a.setSelectionRange(q, q); } };
    function tidy() { // neighbouring text rows become one, and the caret follows
      for (let i = 1; i < B.length; i++) if (B[i].k === 'text' && B[i - 1].k === 'text') { if (cur === i) pos += B[i - 1].t.length + 1; if (cur >= i) cur--; B[i - 1].t += '\n' + B[i].t; B.splice(i, 1); i--; }
      if (!B.length && !o.only) B = [{ k: 'text', t: '' }];
    }
    function draw(refocus) {
      tidy(); const solo = B.length === 1;
      host.innerHTML = B.map((b, i) => b.k === 'text' ? `<div class="et" data-i="${i}"><textarea rows="1" aria-label="Description"${solo ? ` placeholder="${esc(o.ph || 'Description')}"` : ''}></textarea></div>`
        : `<div class="ei ${b.d ? 'dd' : ''}" data-i="${i}" style="--lv:${b.lv || 0}">${b.k === 'check' ? `<input type="checkbox" aria-label="Done"${b.d ? ' checked' : ''}>` : b.k === 'sub' ? '<i class="ci"></i>' : `<span class="mk">${b.k === 'ul' ? '•' : number(B, i) + '.'}</span>`}<textarea rows="1" enterkeyhint="enter" aria-label="${b.k === 'sub' ? 'Subtask' : 'List item'}" placeholder="${b.k === 'sub' ? 'Subtask' : 'List item'}"></textarea>${o.onFu ? `<button type="button" class="ib fub ${b.fu ? 'on' : ''}" data-e="fu" aria-label="${b.fu ? esc('Follow-up: ' + Model.fuText(b.fu)) : 'Follow up on this subtask'}" title="Follow-up">${ic('fu')}${b.fu ? `<small>${b.fu.n}${b.fu.u}</small>` : ''}</button>` : ''}${o.onSub && b.k !== 'sub' ? `<button type="button" class="ib" data-e="sub" aria-label="Make this a subtask" title="Make this a subtask">${ic('sub')}</button>` : ''}<button type="button" class="ib" data-e="del" aria-label="Remove" title="Remove">${ic('x')}</button>${o.onMv && B.length > 1 ? `<button type="button" class="grip" data-e="mv" aria-label="Move this subtask" title="Drag to move, or tap for choices">${ic('grip')}</button>` : ''}</div>`).join('');
      B.forEach((b, i) => { const a = area(i); a.value = b.t; grow(a); }); if (refocus) focus(cur, pos);
    }
    const at = e => { const r = e.target.closest('[data-i]'); return r ? +r.dataset.i : -1; };
    host.oninput = e => {
      const i = at(e), b = B[i], a = e.target; if (!b || a.tagName !== 'TEXTAREA') return; cur = i; pos = a.selectionStart; b.t = a.value;
      if (b.k === 'text') { // "- ", "[] " or "1. " at the start of a line turns that line into a list row
        const s = a.value.lastIndexOf('\n', pos - 1) + 1, m = /^(?:(\[ ?\]|[-*] \[ ?\])|([-*])|\d{1,2}[.)])\s$/.exec(a.value.slice(s, pos));
        if (m) { split(i, s, s, m[1] ? 'check' : m[2] ? 'ul' : 'ol', pos - s); return changed(); }
      } else if (a.value.includes('\n')) { // Enter, or several lines pasted
        const parts = a.value.split('\n'); if (parts.every(x => !x.trim())) { if (o.only) { B.splice(i, 1); draw(); changed(); if (o.onEnd) o.onEnd(); return; } B[i] = { k: 'text', t: '' }; pos = 0; draw(true); return changed(); }
        const clean = parts.map(x => x.replace(/^\s*(?:[-*•]|\d{1,2}[.)])\s+(?:\[[ xX]?\]\s+)?/, '')), line = a.value.slice(0, pos).split('\n').length - 1; B.splice(i, 1, ...clean.map((t, j) => ({ ...b, d: j ? false : b.d, fu: j ? null : b.fu, t }))); cur = i + line; pos = line ? pos - a.value.slice(0, pos).lastIndexOf('\n') - 1 : pos; pos = Math.max(0, Math.min(pos, clean[line].length)); draw(true); return changed();
      } else if (b.k === 'ul' && /^\[ ?\]\s/.test(b.t)) { b.k = 'check'; b.t = b.t.replace(/^\[ ?\]\s/, ''); pos = 0; draw(true); return changed(); }
      grow(a); changed();
    };
    /* turns the lines of text row i between s and e into list rows; `eat` drops a typed marker */
    function split(i, s, e, k, eat = 0) {
      const v = B[i].t, z = v.indexOf('\n', e) < 0 ? v.length : v.indexOf('\n', e), a = v.slice(0, s).replace(/\n$/, ''), mid = v.slice(s + eat, z).split('\n'), tail = v.slice(z + 1), n = [];
      if (s > 0) n.push({ k: 'text', t: a }); const at0 = i + n.length; mid.forEach(t => n.push({ k, t, d: false, lv: 0 })); if (z < v.length) n.push({ k: 'text', t: tail }); B.splice(i, 1, ...n); cur = at0 + mid.length - 1; pos = eat ? 0 : mid[mid.length - 1].length; draw(true);
    }
    host.onkeydown = e => {
      const i = at(e), b = B[i], a = e.target; if (!b || a.tagName !== 'TEXTAREA') return; const st = a.selectionStart, none = st === a.selectionEnd;
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && o.onSave) { e.preventDefault(); return o.onSave(); }
      if (e.key === 'Backspace' && none && st === 0) {
        if (b.k === 'sub') { if (b.t) return; e.preventDefault(); B.splice(i, 1); cur = Math.max(0, i - 1); pos = null; draw(B.length > 0); if (!B.length && o.onEnd) o.onEnd(); return changed(); }
        if (b.k !== 'text') { e.preventDefault(); if (b.lv) b.lv--; else B[i] = { k: 'text', t: b.t }; cur = i; pos = 0; draw(true); return changed(); }
        if (i > 0) { e.preventDefault(); const p = B[i - 1], j = b.t.indexOf('\n'), first = j < 0 ? b.t : b.t.slice(0, j); cur = i - 1; pos = p.t.length; p.t += first; if (j < 0) B.splice(i, 1); else b.t = b.t.slice(j + 1); draw(true); return changed(); }
      }
      if (e.key === 'Tab' && b.k !== 'text' && b.k !== 'sub') { e.preventDefault(); b.lv = Math.max(0, Math.min(3, (b.lv || 0) + (e.shiftKey ? -1 : 1))); cur = i; pos = st; draw(true); return changed(); }
      if (e.key === 'ArrowUp' && none && st === 0 && i) { e.preventDefault(); focus(i - 1); } if (e.key === 'ArrowDown' && none && st === a.value.length && i < B.length - 1) { e.preventDefault(); focus(i + 1, 0); }
    };
    host.onfocusin = null; host.addEventListener('focusin', e => { const i = at(e); if (i >= 0) cur = i; });
    host.onchange = e => { if (e.target.type !== 'checkbox') return; const i = at(e); B[i].d = e.target.checked; e.target.closest('.ei').classList.toggle('dd', B[i].d); changed(true); };
    host.onclick = e => {
      const x = e.target.closest('[data-e]'); if (x) { const i = at(e), b = B[i]; if (x.dataset.e === 'fu') return o.onFu(x, b.fu, v => { b.fu = v; draw(); changed(); }); if (x.dataset.e === 'mv') { if (Date.now() - slid > 250) o.onMv(x, i, B.length, (n, after) => move(i, n, after)); return; } B.splice(i, 1); draw(); if (x.dataset.e === 'sub') o.onSub(b.t, b.d); else changed(true); return; }
      if (e.target === host && !o.only) { if (B[B.length - 1].k !== 'text') { B.push({ k: 'text', t: '' }); cur = B.length - 1; pos = 0; draw(true); } else focus(B.length - 1); }
    };
    /* reordering: row i goes next to row n; dragged from its grip, or picked from a menu */
    let slid = 0;
    function move(i, n, after) { const b = B[i]; if (!b || i === n) return; const near = B[n]; B.splice(i, 1); B.splice(B.indexOf(near) + (after ? 1 : 0), 0, b); cur = B.indexOf(b); draw(); changed(); }
    host.onpointerdown = e => {
      const g = e.target.closest('.grip'); if (!g || e.button) return; const i = at(e), el = g.closest('.ei'), box = host.closest('dialog'), y0 = e.clientY, s0 = box ? box.scrollTop : 0; let on = false, to = null, y = y0, tm = 0;
      const rows = () => [...host.querySelectorAll('.ei')], clear = () => rows().forEach(r => r.classList.remove('insa', 'insb'));
      const show = () => { // where the row would land
        el.style.transform = `translateY(${y - y0 + (box ? box.scrollTop - s0 : 0)}px)`; clear(); const L = rows().filter(r => r !== el); let t = L.find(r => { const q = r.getBoundingClientRect(); return y < q.top + q.height / 2; }); const after = !t; if (after) t = L[L.length - 1]; t.classList.add(after ? 'insa' : 'insb'); to = [+t.dataset.i, after];
      };
      const edge = () => { tm = requestAnimationFrame(edge); if (!box) return; const q = box.getBoundingClientRect(), was = box.scrollTop; if (y > Math.min(q.bottom, innerHeight) - 70) box.scrollTop += 6; else if (y < q.top + 40) box.scrollTop -= 6; if (box.scrollTop !== was) show(); };
      g.setPointerCapture(e.pointerId);
      g.onpointermove = v => { y = v.clientY; if (!on) { if (Math.abs(y - y0) < 6) return; on = true; el.classList.add('lift'); edge(); } show(); };
      const end = ok => { g.onpointermove = g.onpointerup = g.onpointercancel = null; cancelAnimationFrame(tm); if (!on) return; slid = Date.now(); clear(); el.classList.remove('lift'); el.style.transform = ''; if (ok && to) move(i, ...to); };
      g.onpointerup = () => end(true); g.onpointercancel = () => end(false);
    };
    /* toolbar: k is check, ul or ol; pressing the same one again returns the row to text */
    function type(k) {
      const a = area(cur), b = B[cur]; if (!b) { cur = B.length - 1; return type(k); }
      if (b.k === 'text') { const live = a && document.activeElement === a, s0 = live ? a.selectionStart : b.t.length, e0 = live ? a.selectionEnd : b.t.length; split(cur, b.t.lastIndexOf('\n', s0 - 1) + 1, e0, k); }
      else { pos = a ? a.selectionStart : b.t.length; if (b.k === k) B[cur] = { k: 'text', t: b.t }; else b.k = k; draw(true); }
      changed();
    }
    draw();
    return { get: () => o.only ? B.map(b => b.t.trim()).filter(Boolean) : toMd(B), rows: () => B.filter(b => b.t.trim()).map(b => ({ t: b.t.trim(), fu: b.fu || null })), add(t = '') { B.push({ k: 'sub', t }); cur = B.length - 1; pos = null; draw(true); }, type, focus: () => focus(0), set(v) { B = o.only ? (v || []).map(row) : parse(v); cur = 0; draw(); } };
  }
  const tools = `<div class="chips tools">${[['check', 'habits', 'Checklist'], ['ul', 'all', 'Bullets'], ['ol', 'num', 'Numbers']].map(([k, i, l]) => `<button type="button" class="chip" data-act="edtype" data-k="${k}">${ic(i)}${l}</button>`).join('')}`;
  return { make, tools, parse, toMd };
})();
// toolbar presses must not take the caret (or the phone keyboard) away from the row being edited
addEventListener('mousedown', e => { if (e.target.closest('.tools,.ei .grip')) e.preventDefault(); });
