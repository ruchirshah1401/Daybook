/* Two devices against the real Firebase emulators. Run inside `firebase emulators:exec --project demo-daybook`; PW is the path to Playwright. */
const { chromium } = require(process.env.PW), fs = require('fs'), path = require('path'), http = require('http'), root = path.join(__dirname, '../www');
const CFG = { firebase: { apiKey: 'demo', projectId: 'demo-daybook', emulator: '127.0.0.1' }, updates: null }; let fails = 0;
const ok = (n, c, x = '') => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : x); };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' }[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(0);
(async () => {
  const post = (u, b) => fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/' + u + '?key=demo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json());
  const me = await post('accounts:signUp', { email: 'a@example.com', password: 'secret123', returnSecureToken: true }), other = await post('accounts:signUp', { email: 'b@example.com', password: 'secret123', returnSecureToken: true });
  const b = await chromium.launch(), url = 'http://127.0.0.1:' + srv.address().port + '/', errs = [];
  const device = async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addInitScript(c => { window.DAYBOOK_CONFIG = c; }, CFG); let down = false;
    // "offline": page files still come from the phone, as in the app; everything else is cut
    await ctx.route(/:(9099|8080)\//, r => down ? r.abort('internetdisconnected') : r.continue());
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(url);
    const d = { p, ctx, net: async up => { down = !up; if (!up) await p.evaluate(() => { Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false }); dispatchEvent(new Event('offline')); }); else await p.evaluate(() => { delete navigator.onLine; dispatchEvent(new Event('online')); }); },
      until: async (f, a, ms = 15000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false), names: () => p.evaluate(() => [...Store.S.tasks.values()].map(t => t.t).sort().join()), st: () => p.evaluate(() => JSON.stringify({ m: Store.mode, u: Store.unsent, n: Store.S.tasks.size })) ,
      add: t => p.evaluate(t => Store.commit([{ c: 'tasks', id: 'x' + t, set: { t, kind: 'task', list: 'inbox', pri: 4, tags: [], rem: [], files: [], cm: [], check: [], due: Core.today(), ord: 1 } }], 'Added'), t),
      login: async () => { await p.click('[data-cloud=in]'); await p.fill('#cl-e', 'a@example.com'); await p.fill('#cl-p', 'secret123'); await Promise.all([p.waitForNavigation(), p.click('#cl-in .btn:not(.q)')]); } };
    return d;
  };
  const has = n => Store.mode === 'db' && Store.S.tasks.size === n && Store.unsent === 0;
  const A = await device(); await A.until(() => Store.mode === 'local'); await A.add('Before'); ok('works before signing in', await A.names() === 'Before'); 
  const rules = t => fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-daybook:securityRules', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: t }] } }) }), real = fs.readFileSync(path.join(__dirname, '../firestore.rules'), 'utf8');
  await rules(real.replace(/if request.*;/, 'if false;')); await A.p.click('[data-cloud=in]'); await A.p.fill('#cl-e', 'a@example.com'); await A.p.fill('#cl-p', 'secret123'); await A.p.click('#cl-in .btn:not(.q)');
  ok('says when the rules are missing, and keeps the tasks', await A.until(() => /Publish the rules/.test(document.querySelector('#cl-m').textContent)) && await A.names() === 'Before'); await A.p.click('#cl-x'); await rules(real); await A.login();
  ok('signs in and goes online', await A.until(() => Store.mode === 'db'), await A.st()); await A.p.click('[data-act=adopt]'); ok('earlier tasks move to the online copy', await A.until(has, 1), await A.st());
  const B = await device(); await B.until(() => Store.mode === 'local'); await B.login(); ok('second device gets them', await B.until(has, 1), await B.st());
  await A.add('FromA'); ok('live between devices', await B.until(has, 2), await B.st());
  await A.net(false); await A.add('OfflineA'); await A.p.evaluate(() => Store.commit([{ c: 'tasks', id: 'xBefore', up: { t: 'Before2', log: { '2026-12-25': 1 } } }], 'e')); await B.add('FromB');
  await B.p.evaluate(() => Store.commit([{ c: 'tasks', id: 'xBefore', up: { pri: 1 } }], 'e')); await A.p.waitForTimeout(400);
  await A.p.addInitScript(() => Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false })); await A.p.goto(url);
  ok('opens fresh offline with everything', await A.until(() => Store.mode !== 'loading' && Store.S.tasks.size === 3), await A.st()); await A.add('OfflineA2'); await A.p.waitForTimeout(300); if (process.argv[2]) await A.p.screenshot({ path: process.argv[2] });
  await A.net(true); ok('catches up when back online', await A.until(has, 5, 40000), await A.st()); ok('other device receives offline edits', await B.until(has, 5), await B.st());
  const m = await B.p.evaluate(() => { const t = Store.S.tasks.get('xBefore'); return t.t + t.pri + t.log['2026-12-25']; }); ok('edits to different fields of one task both survive', m === 'Before211', m);
  ok('nested lists survive', await (async () => { await A.p.evaluate(() => Store.commit([{ c: 'cals', id: 'c1', set: { name: 'n', ev: [['a', [1]], ['b', []]] } }], 'c')); return B.until(() => JSON.stringify((Store.S.cals.get('c1') || {}).ev) === '[["a",[1]],["b",[]]]'); })());
  const T = await A.p.evaluate(() => Core.today()); const docs = () => fetch(`http://127.0.0.1:8080/v1/projects/demo-daybook/databases/(default)/documents/users/${me.localId}/backups`, { headers: { authorization: 'Bearer owner' } }).then(r => r.json()).then(j => (j.documents || []).map(d => d.name.split('/').pop())); let bk = []; for (let i = 0; i < 20 && !bk.length; i++) { bk = await docs(); await A.p.waitForTimeout(250); } ok('one online backup a day', bk.join() === T, bk.join());
  // a long copy made on an earlier day is split, then restored on the other device after both copies lost the tasks
  await A.p.evaluate(() => Store.commit([{ c: 'tasks', id: 'big1', set: { t: 'Big1', desc: 'é'.repeat(150000), kind: 'task' } }, { c: 'tasks', id: 'big2', set: { t: 'Big2', desc: 'y'.repeat(150000), kind: 'task' } }], 'b')); await A.until(has, 7, 20000);
  await fetch(`http://127.0.0.1:8080/v1/projects/demo-daybook/databases/(default)/documents/users/${me.localId}/backups/${T}`, { method: 'DELETE', headers: { authorization: 'Bearer owner' } }); await A.p.reload(); await A.net(true); await A.until(() => Store.mode === 'db'); for (let i = 0; i < 40 && (bk = await docs()).length < 2; i++) await A.p.waitForTimeout(250); await A.p.waitForTimeout(800); bk = await docs(); ok('a long backup is split', bk.length === 2, bk.join());
  await A.p.evaluate(() => Model.purge(['big1', 'xFromB'])); await B.until(has, 5); await B.p.evaluate(() => { location.hash = 'preferences'; }); await B.p.click('[data-cloud=back]'); await B.p.waitForSelector('#bk-gone:not([disabled])'); await B.p.click('#bk-gone');
  ok('deleted tasks come back on both devices', await B.until(has, 7) && await A.until(has, 7) && await A.p.evaluate(() => Store.S.tasks.get('big1').desc === 'é'.repeat(150000)), await A.st());
  await A.p.addInitScript(() => Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false })); await A.p.reload(); await A.until(() => Store.mode === 'db'); await A.add('Stuck'); ok('uploads even if the phone wrongly reports no connection', await B.until(has, 8, 40000), await A.st());
  await B.p.evaluate(() => { location.hash = 'today'; }); await B.p.waitForTimeout(200); await B.p.evaluate(() => { location.hash = 'preferences'; }); ok('Preferences says everything is online', await B.until(() => /Everything on this device is online/.test(document.querySelector('#view').textContent)));
  const read = tok => fetch('http://127.0.0.1:8080/v1/projects/demo-daybook/databases/(default)/documents/users/' + me.localId + '/tasks/xBefore', { headers: tok ? { authorization: 'Bearer ' + tok } : {} }).then(r => r.status);
  ok('only the owner can read', await read(me.idToken) === 200 && await read(other.idToken) === 403 && await read() === 403); ok('no page errors', !errs.length, errs.join('|'));
  console.log(fails + ' failed'); await b.close(); srv.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
