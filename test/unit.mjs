import assert from 'node:assert'; import { readFileSync } from 'node:fs'; import vm from 'node:vm';
import { enc, dec, leaves } from '../src/codec.js'; import { plan } from '../src/alerts.js';
const v = { a: [[1, [2]], { b: [[3]] }], c: null, d: { e: {} } };
assert.deepEqual(dec(enc(v)), v); assert(!JSON.stringify(enc(v)).includes('[['));
assert.deepEqual(leaves({ log: { '2026-12-25': 1 }, t: 'x', rem: [0] }), [[['log', '2026-12-25'], 1], [['t'], 'x'], [['rem'], [0]]]);
const w = { document: { addEventListener() { }, documentElement: { dataset: {} } }, localStorage: { getItem: () => null, setItem() { }, removeItem() { } }, navigator: {}, addEventListener() { }, setTimeout, clearTimeout, setInterval, clearInterval, console, crypto, Intl }; w.window = w; vm.createContext(w);
for (const f of ['core', 'store', 'model']) vm.runInContext(readFileSync(new URL(`../web/js/${f}.js`, import.meta.url), 'utf8'), w);
const { Model, Store, Core: C } = vm.runInContext('({Model,Store,Core:window.Core})', w), base = { kind: 'task', rem: [], tags: [], files: [], cm: [], check: [], list: 'inbox', pri: 0 };
const now = C.D('2026-12-25').setHours(10, 0, 0, 0), put = (id, t) => Store.S.tasks.set(id, { ...base, t: id, ...t });
put('timed', { due: '2026-12-25', time: '11:00', rem: [0, 30] }); put('past', { due: '2026-12-25', time: '09:00', rem: [0] }); put('done', { due: '2026-12-26', rem: [0], done: now }); put('allday', { due: '2026-12-26', rem: [0] });
put('follow', { fu: { n: 1, u: 'w', at: now, log: [], next: '2026-12-27' } });
const p = plan({ Model, C, allday: '09:00', now }), hrs = p.map(x => x.title + '@' + (x.at - now) / 36e5);
assert.deepEqual(hrs.filter(x => !/^Follow/.test(x)), ['timed@0.5', 'timed@1', 'allday@23']); assert(hrs.includes('Follow up: follow@47'), hrs.join()); assert.equal(new Set(p.map(x => x.id)).size, p.length);
console.log('unit tests passed');
import { expired, changes, daily, pack } from '../src/backups.js';
const days = Array.from({ length: 300 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10)), left = days.filter(d => !expired(days).includes(d));
assert.equal(left.length, 14 + 6 - (left.slice(-14).some(d => d.endsWith('-01')) ? 1 : 0)); assert.equal(left.at(-1), days.at(-1)); assert(left.includes('2026-06-01'));
const F = { COLS: ['tasks', 'lists', 'meta'], S: { tasks: new Map([['a', { t: 'A' }], ['b', { t: 'B' }], ['c', { t: 'C' }], ['old', { t: 'O', del: 5 }]]), lists: new Map([['l', { name: 'L' }]]), meta: new Map([['settings', { ws: 1 }]]) } }, mem = new Map();
const place = { list: async () => [...mem.keys()], write: async (d, t) => mem.set(d, t), remove: async d => mem.delete(d) };
assert.equal(await daily(place, '2026-12-26', F), true); const txt = pack(F); F.S.tasks.delete('a'); F.S.tasks.set('b', { t: 'B', del: 9 }); F.S.tasks.set('c', { t: 'C2' }); F.S.lists.delete('l'); F.S.meta.clear();
assert.equal(await daily(place, '2026-12-26', F), false); assert.equal(mem.get('2026-12-26'), txt);
assert.deepEqual(changes(txt, F, false).map(o => o.id), ['a', 'b', 'l']); assert.deepEqual(changes(txt, F, true).map(o => o.id), ['a', 'b', 'c', 'l', 'settings']);
F.S.tasks.clear(); assert.equal(await daily(place, '2026-12-27', F), false); assert.equal(mem.size, 1);
console.log('backup tests passed');

/* deadlines */
const N = new Date(2026, 11, 25, 10, 0), dp = (s, o) => { const r = C.parse(s, { now: N, ...o }); return [r.title, r.date || null, r.time || null, r.deadline || null, r.dlt || null]; };
assert.deepEqual(dp('Write report 3pm finish by 6pm'), ['Write report', '2026-12-25', '15:00', '2026-12-25', '18:00']);
assert.deepEqual(dp('Send papers finish by tomorrow 5pm'), ['Send papers', null, null, '2026-12-26', '17:00']); assert.deepEqual(dp('Send papers finish by 5:30 pm on 28 dec'), ['Send papers', null, null, '2026-12-28', '17:30']);
assert.deepEqual(dp('Tax {31 dec}'), ['Tax', null, null, '2026-12-31', null]); assert.deepEqual(dp('Send papers finish by 9am'), ['Send papers', null, null, '2026-12-26', '09:00']);
assert.deepEqual(dp('Ask about the deadline extension'), ['Ask about the deadline extension', null, null, null, null]); assert.deepEqual(dp('Finish by myself'), ['Finish by myself', null, null, null, null]);
const T = (d, h, m = 0) => C.D(d).setHours(h, m, 0, 0), D1 = '2026-12-25', D2 = '2026-12-26';
assert.equal(Model.startBy(T(D1, 17), 120), T(D1, 15)); assert.equal(Model.startBy(T(D2, 9), 180), T(D1, 20)); assert.equal(Model.startBy(T(D1, 23, 59), 60), T(D1, 21)); assert.equal(Model.startBy(T(D2, 7), 60), T(D1, 21));
const dl = x => ({ ...base, id: 'x', t: 'x', deadline: D1, dlt: '17:00', dur: 120, dlat: T('2026-12-23', 9), dlog: [], ...x }), st = (x, h) => { const s = Model.dlState(dl(x), T(D1, h)); return [s.missed, s.need, s.late, s.tight]; };
assert.deepEqual(st({}, 14), [false, false, false, false]); assert.deepEqual(st({}, 15), [false, true, false, false]); assert.deepEqual(st({}, 16), [false, true, false, true]); assert.deepEqual(st({}, 18), [true, false, false, false]);
assert.deepEqual(st({ due: D1, time: '16:00' }, 10), [false, false, true, false]); assert.deepEqual(st({ began: 1 }, 16), [false, false, false, false]);
assert.deepEqual(Model.dlAlerts(dl({ due: D1, time: '13:00' })).map(x => x.k), ['go', 'now']); assert.deepEqual(Model.dlAlerts(dl({ began: 1, dlt: null })).map(x => x.k), ['late']);
assert.deepEqual(Model.dlAlerts(dl({ due: D1, time: '16:30' })).map(x => x.k), ['last', 'go', 'now']);
assert.equal(Model.dlAlerts(dl({ done: 1 })).length, 0); assert.equal(Model.dlAlerts(dl({ dlmute: true })).length, 0);
put('dlx', { deadline: D1, dlt: '17:00', dur: 120, dlat: T('2026-12-23', 9) }); Object.defineProperty(Store, 'rev', { get: () => 5e5, configurable: true });
assert.deepEqual(plan({ Model, C, allday: '09:00', now }).filter(x => x.task === 'dlx').map(x => (x.at - now) / 36e5), [4.5, 7]); Store.S.tasks.delete('dlx');
console.log('deadline tests passed');

/* custom schedules: 2026-12-25 is a Friday */
{
  let rev = 1e6; Object.defineProperty(Store, 'rev', { get: () => rev });
  const T = Store.S.tasks, put = (id, t) => { T.set(id, { ...base, t: id, ...t }); rev++; }, day = x => C.iso(new Date(x)) + ' ' + new Date(x).getHours(), run = (from = now) => plan({ Model, C, allday: '09:00', now: from }).map(x => day(x.at)); T.clear();
  const week = { wd: [1, 2, 3, 4, 5], times: ['09:00'], from: null, until: null };
  put('r', { rs: week }); let r = run(); assert.deepEqual(r.slice(0, 5), ['2026-12-28 9', '2026-12-29 9', '2026-12-30 9', '2026-12-31 9', '2027-01-01 9']); assert.equal(r.length, 20); assert.equal(Model.rsText(week), 'Every weekday at 9 am');
  put('r', { rs: { ...week, times: ['09:00', '17:30'], until: '2026-12-28' } }); assert.deepEqual(run(), ['2026-12-25 17', '2026-12-28 9', '2026-12-28 17']);
  put('r', { rs: { wd: [], times: ['20:00'], from: '2026-12-27', until: '2026-12-27' } }); assert.deepEqual(run(), ['2026-12-27 20']);
  put('r', { rs: week, due: '2026-12-30', rem: [0] }); assert.equal(run().filter(x => x === '2026-12-30 9').length, 1); put('r', { rs: week, due: '2026-12-30', rep: C.rep({}) }); assert.equal(run()[0], '2026-12-30 9');
  put('r', { rs: week, done: now }); assert.deepEqual(run(), []); T.clear();
  const fu = { n: 1, u: 'w', wd: [1, 2, 3, 4, 5], time: '09:00', at: now, log: [], next: '2026-12-28', until: '2026-12-30' };
  put('f', { fu }); assert.deepEqual(run(), ['2026-12-28 9', '2026-12-29 9', '2026-12-30 9']); assert.deepEqual(run(C.D('2026-12-29').setHours(8)), ['2026-12-29 9', '2026-12-30 9']);
  assert.equal(Model.fuNext(fu, '2026-12-28'), '2026-12-29'); assert.equal(Model.fuNext({ ...fu, until: null }, '2027-01-01'), '2027-01-04'); assert.equal(Model.fuText(fu), 'Every weekday at 9 am'); assert.equal(Model.fuText({ n: 2, u: 'w' }), 'Every 2 weeks');
  put('f', { fu: { n: 1, u: 'd', at: now, log: [], next: '2026-12-27' } }); assert.deepEqual(run(), ['2026-12-27 9']); T.clear();
  assert.equal(Model.fuText({ n: 1, u: 'w', wd: [2, 4] }), 'Every Tue, Thu'); put('f', { fu: { ...fu, wd: [2, 4], time: null, next: '2026-12-29', until: null } }); assert.deepEqual(run().slice(0, 3), ['2026-12-29 9', '2026-12-31 9', '2027-01-05 9']); T.clear();
  console.log('schedule tests passed');
}
