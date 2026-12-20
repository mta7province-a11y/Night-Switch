// node tools/shot.mjs <outdir> <spec> ...   spec: page.html|width|height|full(0/1)|light(0/1)|js to run before the shot|suffix
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const here = path.dirname(fileURLToPath(import.meta.url)), site = path.join(here, '../site');
const puppeteer = (await import(new URL('file:///' + createRequire(path.join(here, 'render/x.js')).resolve('puppeteer-core').replaceAll('\\', '/')))).default;
const T = { html: 'text/html', css: 'text/css', js: 'text/javascript', webp: 'image/webp', svg: 'image/svg+xml', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(site, u === '/' ? 'index.html' : u); if (!f.startsWith(site) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', T[f.split('.').pop()] || ''); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
await new Promise(r => srv.once('listening', r));
const [out, ...specs] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--disable-gpu', '--hide-scrollbars'] });
for (const s of specs) {
  const [pg, w, h, full, light, js, suf = ''] = s.split('|'), c = await b.createBrowserContext(), p = await c.newPage();
  p.on('pageerror', e => console.log(pg, 'ERROR', String(e.stack).slice(0, 400)));
  p.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && console.log(pg, 'console', m.text().slice(0, 300)));
  await p.setViewport({ width: +w, height: +h }); await p.evaluateOnNewDocument(l => { if (!localStorage.getItem('ns-light')) localStorage.setItem('ns-light', l ? 'on' : 'off'); }, light === '1');
  await p.goto(`http://127.0.0.1:${srv.address().port}/${pg}`, { waitUntil: 'networkidle0' });
  if (js) { const v = await p.evaluate(`(async()=>{const wait=t=>new Promise(r=>setTimeout(r,t));${js}})()`); if (v !== undefined) console.log(pg, w, JSON.stringify(v)); }
  if (full === '1') await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } scrollTo(0, 0); });
  await new Promise(r => setTimeout(r, 700));
  const o = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, bad: [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('svg,.lamp,.vh,[hidden]')).slice(0, 4).map(e => e.tagName + '.' + e.className) }));
  if (o.sw > o.iw || o.bad.length) console.log(pg, w, 'OVERFLOW', JSON.stringify(o));
  await p.screenshot({ path: path.join(out, `${pg.replace(/\.html.*/, '')}-${w}${light === '1' ? '-n' : ''}${suf}.png`), fullPage: full === '1' }); await c.close();
}
await b.close(); srv.close();
