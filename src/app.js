/* Everything the phone app and the browser version add around Daybook. Runs before Daybook's own scripts. */
import { Capacitor } from '@capacitor/core';
import { App as Phone } from '@capacitor/app';
import { LocalNotifications as LN } from '@capacitor/local-notifications';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { LiveUpdate } from '@capawesome/capacitor-live-update';
import { connect } from './cloud.js';
import { plan } from './alerts.js';
import { daily, changes, online, phone } from './backups.js';
import CONFIG from '../app.config.json';

const native = Capacitor.isNativePlatform(), cfg = window.DAYBOOK_CONFIG || CONFIG, cloud = connect(cfg.firebase);

const downloads = {
  async save({ filename, data }) {
    if (native) { const { uri } = await Filesystem.writeFile({ path: filename, data, directory: Directory.Cache, encoding: Encoding.UTF8 }); await Share.share({ title: filename, files: [uri] }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
  }
};
window.claude = { use: async n => n === 'db' ? cloud.ready : n === 'downloads' ? downloads : null };

let known = false; cloud.ready.then(() => { known = true; });
const status = () => { const n = Store.unsent; return n ? `<b>${n} ${n === 1 ? 'change is' : 'changes are'} waiting to upload.</b> Stay online with Daybook open for a minute.` : Store.mode === 'db' && !Store.offline ? '<b>Everything on this device is online.</b>' : 'Not connected to the online copy right now.'; };
const btn = (k, t) => `<button class="btn q" data-cloud="${k}">${t}</button>`;
window.DAYBOOK_APP = {
  native,
  // tasks are here from before, but the sign-in is gone: say so, because nothing can upload until they sign in again
  signedOut: () => cfg.firebase && known && !cloud.user && Store.mode !== 'local' && Store.mode !== 'loading' ? `You’re signed out, so changes are only on this device. ${btn('in', 'Sign in to sync')}` : '',
  local: () => cfg.firebase ? `Your tasks are saved on this device only. ${btn('in', 'Sign in to sync')}` : '',
  settings: () => sync() + `<section><h2>Automatic backups</h2><p>Daybook keeps a copy from each day you use it${native ? ', on this phone' + (cloud.user ? ' and online' : '') : cloud.user ? ', online' : ' once you sign in'}. Bring back something deleted by mistake, even after it’s gone from the trash.</p><div class="ln2">${btn('back', 'Restore from a backup')}</div></section>` + (native ? `<section><h2>App updates</h2><p>${updatesFrom() ? 'New versions download by themselves and start the next time you open Daybook.' : 'Not set up yet.'}</p><div class="ln2">${btn('upd', 'Set update address')}</div></section>` : '')
};
const sync = () => !cfg.firebase ? '<section><h2>Sync</h2><p>The online copy isn’t set up yet. Everything is saved on this device.</p></section>'
    : `<section><h2>Sync</h2>${cloud.user ? `<p>A full copy is on this device and online, signed in as <span id="cl-who"></span>.</p><p>${status()}</p><div class="ln2">${btn('out', 'Sign out')}</div>` : `<p>Your tasks are saved on this device only.</p><div class="ln2">${btn('in', 'Sign in to sync')}</div>`}</section>`;

function signIn() {
  const d = document.createElement('dialog'); d.id = 'cl-in'; d.setAttribute('aria-label', 'Sign in');
  d.innerHTML = '<form class="pf"><h2>Sign in to sync</h2><label class="fl">Email<input type="email" id="cl-e" autocomplete="username" required></label><label class="fl">Password<input type="password" id="cl-p" autocomplete="current-password" required></label><p class="mute" id="cl-m" role="alert"></p><div class="end"><button type="button" class="btn q" id="cl-x">Cancel</button> <button class="btn">Sign in</button></div></form>';
  document.body.append(d); const q = s => d.querySelector(s); d.onclose = () => d.remove(); q('#cl-x').onclick = () => d.close();
  q('form').onsubmit = async e => {
    e.preventDefault(); q('#cl-m').textContent = 'Signing in…';
    try { await cloud.signIn(q('#cl-e').value.trim(), q('#cl-p').value); location.reload(); }
    catch (x) { q('#cl-m').textContent = x.code === 'rules' ? 'Your password is right, but the database refused access. Publish the rules in Firestore’s Rules tab, wait a minute, then try again.' : /network/.test(x.code) ? 'You need internet to sign in the first time.' : /too-many/.test(x.code) ? 'Too many tries. Wait a few minutes.' : 'That email and password don’t match.'; }
  };
  d.showModal();
}
async function signOut() {
  if (Store.unsent) { App.toast('Connect to the internet first, so your unsent changes aren’t lost.'); return; }
  await cloud.signOut(); Store.forget(); location.reload();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-cloud]'); if (b) ({ in: signIn, out: signOut, back: restore, upd: setUpdates })[b.dataset.cloud](); });
new MutationObserver(() => { const w = document.getElementById('cl-who'); if (w && cloud.user && !w.textContent) w.textContent = cloud.user.email; }).observe(document.documentElement, { childList: true, subtree: true });

/* automatic backups */
const mine = native ? phone(Filesystem, Directory, Encoding.UTF8) : null, made = {}; let saving = false;
const places = async () => { const db = await cloud.ready; return [mine, db && online(db)].filter(Boolean); };
async function backUp() {
  if (saving || Store.mode === 'loading') return; saving = true; const today = Core.today();
  try {
    for (const p of [mine, Store.mode === 'db' && !Store.offline && online(await cloud.ready)].filter(Boolean)) {
      if (made[p.name] === today) continue;
      try { await daily(p, today, Store); if (Store.S.tasks.size || Store.S.lists.size) made[p.name] = today; } catch (e) { console.warn('backup', p.name, e); }
    }
  } finally { saving = false; }
}
async function restore() {
  const d = document.createElement('dialog'); d.id = 'bk'; d.setAttribute('aria-label', 'Restore from a backup');
  d.innerHTML = '<form class="pf"><h2>Restore from a backup</h2><p class="mute" id="bk-m" role="status">Looking for backups…</p><label class="fl" hidden>Copy from<select id="bk-d"></select></label><div class="ln2" id="bk-b" hidden><button type="button" class="btn" id="bk-gone">Bring back deleted items</button><button type="button" class="btn q" id="bk-all">Put everything back as it was</button></div><div class="end"><button type="button" class="btn q" id="bk-x">Close</button></div></form>';
  document.body.append(d); const q = s => d.querySelector(s), say = t => { q('#bk-m').textContent = t; }; d.onclose = () => d.remove(); q('#bk-x').onclick = () => d.close(); q('form').onsubmit = e => e.preventDefault(); d.showModal();
  const from = new Map(); let missed = false; // the phone's copy wins when both places have the same day
  for (const p of await places()) try { for (const x of await p.list()) if (!from.has(x)) from.set(x, p); } catch { missed = true; }
  const none = missed ? 'The online backups can’t be reached right now. ' : '';
  if (!from.size) return say(none || 'There are no backups yet. The first is made the next time you use Daybook with tasks in it.');
  q('#bk-d').append(...[...from.keys()].sort().reverse().map(x => new Option(Core.D(x).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }) + (from.get(x).name === 'phone' ? ', on this phone' : ', online'), x))); q('.fl').hidden = q('#bk-b').hidden = false;
  let ops = {}, turn = 0;
  const look = async () => {
    const n = ++turn, x = q('#bk-d').value; q('#bk-gone').disabled = q('#bk-all').disabled = true; say('Reading that copy…');
    try {
      const text = await from.get(x).read(x); if (n !== turn) return; ops = { gone: changes(text, Store, false), all: changes(text, Store, true) };
      say(none + (ops.gone.length ? `${ops.gone.length} ${ops.gone.length === 1 ? 'item' : 'items'} in this copy ${ops.gone.length === 1 ? 'has' : 'have'} been deleted since. ` : 'Nothing in this copy has been deleted since. ') + (ops.all.length > ops.gone.length ? 'Putting everything back also undoes later edits to the items in it. Newer items stay.' : ''));
      q('#bk-gone').disabled = !ops.gone.length; q('#bk-all').disabled = !ops.all.length;
    } catch { if (n === turn) say('That copy couldn’t be read. Try another day.'); }
  };
  const put = k => { Store.commit(ops[k], 'Restored ' + ops[k].length + (ops[k].length === 1 ? ' item' : ' items')); d.close(); };
  q('#bk-gone').onclick = () => put('gone'); q('#bk-all').onclick = () => put('all'); q('#bk-d').onchange = look; await look();
}

/* phone alerts: the waiting set is replaced whenever the tasks change */
let timer = 0, busy = false, asked = false;
async function alerts() {
  const S = Store; if (S.mode === 'loading' || busy) return; busy = true;
  try {
    const want = plan({ Model: Model, C: window.Core, allday: S.settings().allday }); let p = await LN.checkPermissions();
    if (want.length && p.display !== 'granted' && !asked) { asked = true; p = await LN.requestPermissions(); }
    if (p.display !== 'granted') return;
    const have = (await LN.getPending()).notifications, ids = new Set(want.map(w => w.id)), old = have.filter(n => !ids.has(n.id)).map(n => ({ id: n.id }));
    if (old.length) await LN.cancel({ notifications: old });
    const same = new Map(have.map(n => [n.id, n.title + '|' + n.body])), add = want.filter(w => same.get(w.id) !== w.title + '|' + w.body);
    if (add.length) await LN.schedule({ notifications: add.map(w => ({ id: w.id, title: w.title, body: w.body, channelId: 'reminders', schedule: { at: new Date(w.at), allowWhileIdle: true }, extra: { task: w.task || '' } })) });
  } catch (e) { console.warn('alerts', e); } finally { busy = false; }
}
const soon = () => { backUp(); clearTimeout(timer); timer = setTimeout(alerts, 1500); };

/* where updates come from: built in, or pasted once in Preferences. Only a GitHub Pages address is accepted, because updates replace the app's code. */
const UPD = 'daybook-updates', pages = s => { try { const u = new URL(/^https:/.test(s) ? s : 'https://' + s); return u.protocol === 'https:' && /^[a-z0-9-]+\.github\.io$/.test(u.hostname) ? new URL('update.json', u.href.replace(/(update\.json)?\/*$/, '/')).href : null; } catch { return null; } };
const updatesFrom = () => { try { return cfg.updates || localStorage.getItem(UPD); } catch { return cfg.updates; } };
function setUpdates() {
  const d = document.createElement('dialog'); d.setAttribute('aria-label', 'Update address');
  d.innerHTML = '<form class="pf"><h2>Update address</h2><label class="fl">Address ending in github.io/daybook<input id="up-a" inputmode="url" autocapitalize="off" autocomplete="off"></label><p class="mute" id="up-m" role="alert"></p><div class="end"><button type="button" class="btn q" id="up-x">Cancel</button> <button class="btn">Save</button></div></form>';
  document.body.append(d); const q = s => d.querySelector(s); q('#up-a').value = (updatesFrom() || '').replace(/update\.json$/, ''); d.onclose = () => d.remove(); q('#up-x').onclick = () => d.close();
  q('form').onsubmit = async e => {
    e.preventDefault(); const u = pages(q('#up-a').value.trim()); if (!u) { q('#up-m').textContent = 'That isn’t a github.io address.'; return; }
    try { if (!(await (await fetch(u, { cache: 'no-store' })).json()).id) throw 0; localStorage.setItem(UPD, u); d.close(); App.toast('Updates are on.', [], 4000); update(); } catch { q('#up-m').textContent = 'No Daybook updates were found there. Check the address and your connection.'; }
  };
  d.showModal();
}

/* a newer Daybook is fetched in the background and used from the next start */
async function update() {
  const from = updatesFrom(); if (!from) return;
  try {
    const m = await (await fetch(from, { cache: 'no-store' })).json(), { versionCode } = await LiveUpdate.getVersionCode();
    if (+versionCode < (m.native || 1)) { App.toast('A new version of the app file is ready to install.', [], 8000); return; }
    const { bundleIds } = await LiveUpdate.getDownloadedBundles(), { bundleId: cur } = await LiveUpdate.getCurrentBundle();
    if (m.id === (cur || BUILD)) return;
    if (!bundleIds.includes(m.id)) await LiveUpdate.downloadBundle({ bundleId: m.id, url: new URL(m.file, from).href, checksum: m.sha256 });
    await LiveUpdate.setNextBundle({ bundleId: m.id });
  } catch (e) { console.warn('update', e); }
}

addEventListener('DOMContentLoaded', async () => {
  if (!native) { Store.subscribe(backUp); if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { }); return; }
  LiveUpdate.ready().catch(() => { });
  await LN.createChannel({ id: 'reminders', name: 'Reminders and follow-ups', importance: 4 }).catch(() => { });
  Store.subscribe(soon); soon(); update();
  LN.addListener('localNotificationActionPerformed', ({ notification: n }) => { const id = n.extra && n.extra.task; if (id && Model.task(id)) App.open(id); });
  Phone.addListener('resume', () => { soon(); update(); });
  Phone.addListener('pause', () => { clearTimeout(timer); alerts(); });
  Phone.addListener('backButton', () => {
    const d = [...document.querySelectorAll('dialog[open]')].pop(); if (d) return d.close();
    if (!App.back()) Phone.minimizeApp();
  });
});
