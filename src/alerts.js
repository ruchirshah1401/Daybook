/* Works out which phone alerts should be waiting, from the tasks, follow-ups and habits. Pure, so it can be tested. */
/* Android allows an app 500 waiting alarms. Schedules are planned AHEAD, and topped up each time the app is opened. */
const DAY = 864e5, MAX = 300, AHEAD = 28 * DAY;
export const idOf = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return (h & 0x7ffffffe) + 1; };
export function plan({ Model, C, allday, now = Date.now() }) {
  const out = [], at = (iso, time) => C.D(iso).setHours(0, C.mins(time || allday), 0, 0);
  const add = (key, when, title, body, task) => { if (when > now) out.push({ id: idOf(key + when), at: when, title, body, task }); };
  Model.deadlines().forEach(({ t }) => Model.dlAlerts(t).forEach(x => add('d' + t.id + x.k, x.at, t.t, x.msg, t.id)));
  Model.tasks().forEach(t => {
    if (!Model.open(t)) return;
    if (t.due) (t.rem || []).forEach(m => { const x = at(t.due, t.time) - m * 6e4, day = C.fmtDate(t.due, C.iso(new Date(x))); add('t' + t.id + m, x, t.t, t.time ? day + ', ' + C.fmtTime(t.time) : day, t.id); });
    Model.rsSlots(t, now, now + AHEAD).forEach(x => add('s' + t.id, x, t.t, 'Reminder', t.id));
  });
  Model.follows().forEach(({ t }) => Model.fuSlots(t, now, Math.max(now + AHEAD, t.fu.next ? at(t.fu.next, t.fu.time) : 0), allday).forEach(x => add('f' + t.id, x, 'Follow up: ' + t.t, 'Time to check in', t.id)));
  Model.coll('habits').forEach(h => {
    if (h.arch || !h.time) return;
    for (let i = 0; i < 7; i++) { const d = C.iso(new Date(now + i * DAY)); if (Model.hDue(h, d) && !Model.hDone(h, d)) add('h' + h.id + d, at(d, h.time), h.name, 'Habit'); }
  });
  return out.sort((a, b) => a.at - b.at).slice(0, MAX);
}
