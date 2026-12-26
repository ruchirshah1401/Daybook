/* Builds www/ (used by the Android app and the browser version) from web/ and src/.
   `--release` also writes site/: the browser version, plus the update file the phone app looks for. */
import { build } from 'esbuild';
import { cpSync, rmSync, readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join, relative } from 'node:path';
const root = new URL('..', import.meta.url).pathname, W = join(root, 'www'), NATIVE = JSON.parse(readFileSync(join(root, 'package.json'))).nativeVersion;
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; }).sort();
rmSync(W, { recursive: true, force: true }); cpSync(join(root, 'web'), W, { recursive: true });
mkdirSync(join(W, 'fonts'), { recursive: true });
const F = join(root, 'node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-');
for (const s of ['latin', 'latin-ext']) cpSync(F + s + '-wght-normal.woff2', join(W, 'fonts', s + '.woff2'));
writeFileSync(join(W, 'fonts/fonts.css'), [['latin-ext', 'U+0100-02BA,U+1E00-1E9F,U+20A0-20AB,U+20AD-20C0'], ['latin', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212']]
  .map(([s, u]) => `@font-face{font-family:"Hanken Grotesk";font-weight:100 900;font-display:swap;src:url(${s}.woff2) format("woff2");unicode-range:${u}}`).join('\n'));
let h = readFileSync(join(W, 'index.html'), 'utf8').replace(/<link rel="preconnect"[\s\S]*?onload="this.media='all'">/, '<link rel="stylesheet" href="fonts/fonts.css">\n<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon.png"><meta name="theme-color" content="#35203f">')
  .replace(/<script type="application\/json" id="claude-artifacts-manifest">.*?<\/script>\n/, '').replace(/<meta name="claude:search".*?>\n/, '').replace('<script src="js/core.js">', '<script src="js/cloud.js"></script>\n<script src="js/core.js">');
if (/googleapis|claude-artifacts/.test(h) || !h.includes('js/cloud.js')) throw new Error('index.html changed shape; update scripts/build.mjs');
writeFileSync(join(W, 'index.html'), h);
cpSync(join(root, 'assets/icon.png'), join(W, 'icon.png'));
writeFileSync(join(W, 'manifest.webmanifest'), JSON.stringify({ name: 'Daybook', short_name: 'Daybook', start_url: './', display: 'standalone', background_color: '#35203f', theme_color: '#35203f', icons: [{ src: 'icon.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] }));
const hash = createHash('sha256'); for (const f of [...walk(W), ...walk(join(root, 'src')), join(root, 'app.config.json'), join(root, 'package-lock.json')]) hash.update(relative(root, f)).update(readFileSync(f));
const id = hash.digest('hex').slice(0, 12);
await build({ entryPoints: [join(root, 'src/app.js')], bundle: true, format: 'iife', target: 'chrome100', minify: true, define: { BUILD: JSON.stringify(id) }, loader: { '.json': 'json' }, outfile: join(W, 'js/cloud.js'), legalComments: 'none' });
if (process.argv.includes('--release')) {
  const S = join(root, 'site'), zip = `bundle-${id}.zip`; rmSync(S, { recursive: true, force: true }); cpSync(W, S, { recursive: true });
  execFileSync('zip', ['-qrX', join(S, zip), '.'], { cwd: W });
  writeFileSync(join(S, 'update.json'), JSON.stringify({ id, native: NATIVE, file: zip, sha256: createHash('sha256').update(readFileSync(join(S, zip))).digest('hex') }));
  const files = ['./', ...walk(W).map(f => relative(W, f))];
  writeFileSync(join(S, 'sw.js'), `/* keeps the browser version working offline: always opens the saved files; a new version replaces them in the background */
const N='daybook-${id}',F=${JSON.stringify(files)};
addEventListener('install',e=>e.waitUntil(caches.open(N).then(c=>c.addAll(F)).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('daybook-')&&x!==N).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(registration.scope))return;e.respondWith(caches.open(N).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)));});
`);
}
console.log('built', id);
