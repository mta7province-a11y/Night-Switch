// node tools/test-flow.mjs <base-url> <outdir> : проходить шлях покупця й перевіряє стани
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs';
const here = path.dirname(fileURLToPath(import.meta.url)), site = path.join(here, '../site'), out = process.argv[2];
const puppeteer = (await import(new URL('file:///' + createRequire(path.join(here, 'render/x.js')).resolve('puppeteer-core').replaceAll('\\', '/')))).default;
const T = { html: 'text/html', css: 'text/css', js: 'text/javascript', webp: 'image/webp', svg: 'image/svg+xml', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(site, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', T[f.split('.').pop()] || ''); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
await new Promise(r => srv.once('listening', r)); const U = p => `http://127.0.0.1:${srv.address().port}/${p}`;
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--disable-gpu', '--hide-scrollbars'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 }); let fails = 0;
p.on('pageerror', e => { fails++; console.log('PAGEERROR', e.message); });
const ok = (n, v) => { if (!v) fails++; console.log(v ? 'ok  ' : 'FAIL', n); };
const tx = s => p.$eval(s, e => e.textContent), vis = s => p.$eval(s, e => !!e.offsetParent), ck = s => p.$eval(s, e => e.click()), shot = n => p.screenshot({ path: path.join(out, n + '.png'), fullPage: true });
await p.goto(U('pavuk.html')); await ck('#size-L'); await ck('#proto'); await ck('[data-q="1"]'); ok('ціна L ×2 = 135 000', (await tx('[data-total]')).replace(/\D/g, '') === '135000');
await ck('#dim-dali'); ok('DALI +3 600 ×2 = 142 200', (await tx('[data-total]')).replace(/\D/g, '') === '142200');
await p.$eval('#ceil', e => { e.value = 3; e.dispatchEvent(new Event('input', { bubbles: true })); }); ok('L не вміщується під 3,0 м', (await tx('[data-o=drop]')).includes('завелика')); await p.$eval('#ceil', e => { e.value = 4.2; e.dispatchEvent(new Event('input', { bubbles: true })); }); ok('під 4,2 м вміщується', (await tx('[data-o=drop]')) === '110 см');
await ck('#buy [type=submit]'); ok('лічильник 2', (await tx('[data-count]')) === '2');
await p.goto(U('dzvin.html')); await ck('#size-S'); await ck('#buy [type=submit]'); await p.goto(U('cart.html'));
ok('дві позиції', (await p.$$('.item')).length === 2); ok('доставка безкоштовна', (await tx('#sum')).includes('безкоштовно')); await ck('.item:nth-child(2) .txt'); ok('видалено', (await p.$$('.item')).length === 1); await ck('.toast button'); ok('повернуто', (await p.$$('.item')).length === 2);
await shot('cart'); await ck('#biz'); await ck('#order [type=submit]'); ok('помилки показано', await vis('#errs')); console.log('   ', await tx('#errs')); ok('фокус на підсумку помилок', await p.evaluate(() => document.activeElement.id === 'errs')); await shot('cart-err');
for (const [i, v] of [['o-name', 'Олена Тест'], ['o-tel', '067 123 45 67'], ['o-mail', 'olena@example.com'], ['o-city', 'Полтава'], ['o-addr', '12'], ['o-code', '12345678']]) await p.type('#' + i, v);
ok('помилки зникають', (await p.$$('#order .bad')).length === 0); await p.reload(); ok('чернетка відновлена', (await p.$eval('#o-city', e => e.value)) === 'Полтава');
await ck('#order [type=submit]'); ok('замовлення складено', await vis('#cart-done')); ok('кошик порожній', (await tx('[data-count]')) === '0'); await shot('cart-done');
await p.goto(U('index.html')); await p.focus('.hero .sw'); await p.keyboard.press('Space'); ok('вимикач з клавіатури', await p.evaluate(() => document.documentElement.dataset.light === 'on')); await p.goto(U('catalog.html')); ok('світло пам’ятається', await p.evaluate(() => document.documentElement.dataset.light === 'on'));
await p.type('#q', 'гле'); ok('пошук', (await tx('#count')) === '1 модель');
await p.goto(U('index.html')); await ck('#sketch [type=submit]'); ok('ескіз: 3 помилки', (await p.$$('#sketch .bad')).length === 3); await p.type('#s-name', 'Олена'); await p.type('#s-contact', '@olena_test'); await p.type('#s-city', 'Київ'); await ck('#sketch [type=submit]'); ok('ескіз прийнято', await vis('#sketch-done'));
await p.focus('.cat-b'); await p.keyboard.press('Enter'); ok('меню відкрите', await vis('#mega')); await p.keyboard.press('Escape'); ok('Esc закриває, фокус на кнопці', !(await vis('#mega')) && await p.evaluate(() => document.activeElement.className === 'cat-b'));
// посилання
let dead = 0; for (const f of fs.readdirSync(site).filter(f => f.endsWith('.html'))) { const h = fs.readFileSync(path.join(site, f), 'utf8'); for (const m of h.matchAll(/(?:href|src)="([^"#:]+)(#[^"]*)?"/g)) if (!fs.existsSync(path.join(site, m[1]))) { dead++; if (dead < 8) console.log('   немає', f, m[1]); } for (const m of h.matchAll(/href="([\w-]*\.?h?t?m?l?)#([\w-]+)"/g)) { const t = m[1] || f, g = fs.readFileSync(path.join(site, t), 'utf8'); if (!g.includes(`id="${m[2]}"`)) { dead++; console.log('   немає якоря', f, m[0]); } } }
ok('усі файли й якорі на місці', !dead); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); srv.close();
