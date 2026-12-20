// node tools/test-admin.mjs <outdir> : сервер і адмін-панель від першого запуску до замовлення.
// Дані тесту лежать у тимчасовій теці; наприкінці сайт перезбирається зі справжнього data/content.json.
import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os'; import http from 'node:http';
import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module'; import { spawn, execFileSync } from 'node:child_process';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..'), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'ns-shots-'));
fs.mkdirSync(out, { recursive: true });
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-data-'));
const puppeteer = (await import(new URL('file:///' + createRequire(path.join(here, 'render/x.js')).resolve('puppeteer-core').replaceAll('\\', '/')))).default;

const srv = spawn(process.execPath, [path.join(root, 'server/server.mjs')], { env: { ...process.env, NS_DATA: data, PORT: '0' } });
let log = ''; srv.stderr.on('data', d => { log += d; });
const base = await new Promise((ok, no) => { srv.stdout.on('data', d => { log += d; const m = /http:\/\/localhost:(\d+)/.exec(log); if (m) ok(`http://localhost:${m[1]}`); }); srv.on('exit', () => no(new Error(log))); });

let fails = 0; const ok = (n, v, extra = '') => { if (!v) fails++; console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : extra); };
const status = (p, headers = {}, method = 'GET', body) => new Promise((done, no) => { const u = new URL(base); const r = http.request({ host: '127.0.0.1', port: u.port, path: p, method, headers: { host: u.host, ...headers } }, res => { res.resume(); done(res.statusCode); }); r.on('error', no); r.end(body); });
const post = async (url, body, headers = {}) => { const r = await fetch(base + url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }); return { s: r.status, d: await r.json() }; };

let b;
try {
  ok('панель без входу не віддає дані', await status('/api/admin/data') === 401);
  for (const p of ['/data/auth.json', '/..%2fdata/orders.json', '/%2e%2e/server/server.mjs', '/admin/..%2f..%2fserver/server.mjs', '/..%5c..%5cpackage.json', '/admin/%2e%2e%5cREADME.md']) ok('файл поза сайтом недоступний ' + p, await status(p) === 404);
  ok('чужий Host відхилено', await status('/', { host: 'evil.example' }) === 421);

  b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--disable-gpu', '--hide-scrollbars'] });
  const admin = await b.newPage(); await admin.setViewport({ width: 1440, height: 900 });
  const shopCtx = await b.createBrowserContext(), shop = await shopCtx.newPage(); await shop.setViewport({ width: 1440, height: 900 });
  for (const p of [admin, shop]) { p.on('pageerror', e => { fails++; console.log('PAGEERROR', e.message); }); p.on('console', m => { if (/Content Security Policy/.test(m.text())) { fails++; console.log('CSP', m.text()); } }); }
  const shot = (p, n) => p.screenshot({ path: path.join(out, n + '.png'), fullPage: true });
  const has = async (p, t) => { try { await p.waitForFunction(t => document.body.innerText.includes(t), { timeout: 8000 }, t); return true; } catch { return false; } };
  const click = (p, s) => p.$eval(s, e => e.click());
  const byText = (p, tag, t) => p.evaluate((tag, t) => { const e = [...document.querySelectorAll(tag)].find(x => x.textContent.trim() === t); if (!e) throw new Error('немає ' + t); e.click(); }, tag, t);
  // чекаємо саме на нове повідомлення, а не на те, що ще не зникло
  const save = async p => { await p.$eval('#toast', e => { e.hidden = true; e.textContent = ''; }); await click(p, '#savebtn'); };
  const fill = (p, s, v) => p.$eval(s, (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);

  // перший запуск
  await admin.goto(base + '/admin'); await admin.waitForSelector('#pw'); await shot(admin, 'a-setup');
  await admin.type('#pw', 'maister-2026'); await admin.type('.gate label:nth-of-type(2) input', 'інший-пароль'); await click(admin, '.gate button');
  ok('різні паролі не приймаються', await has(admin, 'Паролі не збігаються'));
  await fill(admin, '.gate label:nth-of-type(2) input', 'maister-2026'); await click(admin, '.gate button');
  ok('пароль створено, порожній список', await has(admin, 'Замовлень ще немає'));
  ok('пароль не зберігається відкритим', !fs.readFileSync(path.join(data, 'auth.json'), 'utf8').includes('maister'));
  ok('другий перший пароль неможливий', (await post('/api/admin/setup', { password: 'hijack-12345' })).s === 409);
  await shot(admin, 'a-empty');

  // покупець замовляє на сайті
  await shop.goto(base + '/pavuk.html'); await click(shop, '#size-L'); await click(shop, '#buy [type=submit]');
  await shop.goto(base + '/cart.html');
  for (const [i, v] of [['o-name', 'Олена Коваль'], ['o-tel', '067 123 45 67'], ['o-mail', 'olena@example.com'], ['o-city', 'Полтава'], ['o-addr', 'Відділення 12']]) await shop.type('#' + i, v);
  await click(shop, '#order [type=submit]');
  ok('сайт показує номер із сервера', await has(shop, '№ 1001') && await has(shop, 'прийнято'));
  const saved = () => JSON.parse(fs.readFileSync(path.join(data, 'orders.json'), 'utf8')).list;
  const first = saved()[0];
  ok('замовлення записане з ціною сервера', first.items[0].size === 'L' && first.total === first.goods + first.delivery && first.goods === first.items[0].price);

  await shop.goto(base + '/index.html'); await shop.type('#s-name', 'Кав’ярня «Ранок»'); await shop.type('#s-contact', '@ranok_cafe'); await shop.type('#s-city', 'Харків'); await click(shop, '#sketch [type=submit]');
  ok('заявка на ескіз прийнята', await has(shop, 'Заявку № 1 прийнято'));

  // перевірки на сервері
  const item = { id: 'kish', size: 0, fin: first.items[0].fin, k: 2700, dim: 'none', q: 2, price: 1 };
  item.fin = (await (await fetch(base + '/data.js')).text()).match(/"kish":\{.*?"sizes"/s) ? 'x' : item.fin;
  const cust = { name: '=HYPERLINK("x") <img src=x onerror=alert(1)>', tel: '+380501112233', mail: 'a@b.ua', city: 'Львів', addr: '' };
  ok('вигадане оздоблення відхилено', (await post('/api/orders', { items: [item], ship: 'self', customer: cust })).s === 400);
  const cartFin = first.items[0].fin;
  ok('поганий телефон відхилено', (await post('/api/orders', { items: [{ ...first.items[0], size: 2 }], ship: 'self', customer: { ...cust, tel: '123' } })).s === 400);
  const forged = await post('/api/orders', { items: [{ id: 'pavuk', size: 0, fin: cartFin, k: 2700, dim: 'none', q: 1, price: 1 }], ship: 'self', total: 1, customer: cust });
  ok('ціну з браузера проігноровано', forged.s === 201 && forged.d.total > 1000, JSON.stringify(forged));
  ok('кутові дужки прибрано', !saved()[0].customer.name.includes('<'));
  ok('запит з чужого сайту відхилено', (await post('/api/orders', {}, { origin: 'https://evil.example' })).s === 403);
  ok('форма без JSON відхилена', await status('/api/orders', { 'content-type': 'text/plain' }, 'POST', '{}') === 415);

  // замовлення в панелі
  await byText(admin, 'button', 'Оновити'); ok('замовлення в панелі', await has(admin, 'Олена Коваль'));
  ok('лічильник нових', (await admin.$eval('a.nav[href="#orders"] .badge', e => e.textContent)) === '2');
  await byText(admin, 'tr.row button', '1001'); await admin.waitForSelector('.panel select');
  await admin.select('.panel select', 'confirmed'); ok('статус змінено', await has(admin, 'Статус змінено'));
  await admin.type('.panel textarea', 'Подзвонити після 18:00'); await byText(admin, 'button', 'Зберегти нотатку'); ok('нотатку збережено', await has(admin, 'Нотатку збережено'));
  const after = saved().find(o => o.id === 1001); ok('зміни на диску', after.status === 'confirmed' && after.comment.includes('18:00') && after.history.length === 2);
  await shot(admin, 'a-orders');
  const csv = await admin.evaluate(async () => (await fetch('/api/admin/orders.csv')).text());
  ok('CSV із замовленнями, формули знешкоджені', csv.includes('Олена Коваль') && csv.includes(`"'=HYPERLINK`));
  await fill(admin, '.filters input', 'полтава'); ok('пошук', (await admin.$$('tr.row')).length === 1); await fill(admin, '.filters input', '');
  await byText(admin, 'tr.row button', '1002'); await byText(admin, 'button', 'Видалити запис'); ok('видалення питає ще раз', saved().length === 2);
  await byText(admin, 'button', 'Натисніть ще раз, щоб видалити назавжди'); ok('видалено', await has(admin, 'Видалено') && saved().length === 1);
  await click(admin, 'a.nav[href="#requests"]'); ok('заявка в панелі', await has(admin, '@ranok_cafe')); await click(admin, 'tr.row'); await shot(admin, 'a-requests');

  // товари й тексти
  const page = async p => (await fetch(base + '/' + p)).text();
  await click(admin, 'a.nav[href="#products"]'); await admin.waitForSelector('[data-keep=vishlek]'); await shot(admin, 'a-products');
  await click(admin, '[data-keep=vishlek]');
  await click(admin, 'a.link[href="#products/pavuk"]'); await admin.waitForSelector('[data-keep="Ціна S"]');
  await fill(admin, '[data-keep="Ціна S"]', '12345'); await fill(admin, '[data-keep="Назва"]', 'Павук <b>"2"'); await shot(admin, 'a-product');
  await save(admin); ok('збережено', await has(admin, 'Збережено, сайт оновлено'));
  const pv = await page('pavuk.html');
  ok('нова ціна на сайті', /12(\u00a0|&nbsp;| )345/.test(pv)); ok('розмітку в назві прибрано', !pv.includes('<b>"') && pv.includes('Павук b’2’'));
  ok('прихована модель зникла', await status('/hlek.html') === 404 && !(await page('catalog.html')).includes('hlek.html') && !(await page('data.js')).includes('"hlek"'));
  ok('лічильник моделей', (await page('catalog.html')).includes('11 моделей'));
  ok('приховану модель не замовити', (await post('/api/orders', { items: [{ id: 'hlek', size: 0, fin: 'x', k: 2700, dim: 'none', q: 1 }], ship: 'self', customer: cust })).s === 400);
  await click(admin, 'a.nav[href="#site"]'); await admin.waitForSelector('[data-keep="Телефон майстерні"]');
  await fill(admin, '[data-keep="Телефон майстерні"]', '+38 057 111 22 33'); await fill(admin, '[data-keep="Прототип"]', '3000'); await shot(admin, 'a-site');
  await save(admin); ok('збережено налаштування', await has(admin, 'Збережено, сайт оновлено'));
  const idx = await page('index.html'); ok('телефон і ціна прототипу на сайті', idx.includes('+38 057 111 22 33') && /3(\u00a0|&nbsp;| )000/.test(idx) && !idx.includes('{прототип}'));
  await byText(admin, 'button', 'Повернути попереднє збереження'); ok('повернення версії', await has(admin, 'Повернуто попередню версію') && !(await page('index.html')).includes('111 22 33'));
  await fill(admin, '[data-keep="Прототип"]', ''); await save(admin); ok('порожнє число не зберігається', await has(admin, 'ціле число'));
  await byText(admin, 'button', 'Відкинути зміни');
  await save(admin); await fill(admin, '[data-keep="Прототип"]', '3100'); await save(admin); ok('ще одне збереження', await has(admin, 'Збережено, сайт оновлено'));
  await click(admin, 'a.nav[href="#account"]'); await byText(admin, 'button', 'Повернути початковий вміст'); await byText(admin, 'button', 'Натисніть ще раз, щоб скинути');
  ok('початковий вміст повернуто', await has(admin, 'Повернуто початковий вміст') && await status('/hlek.html') === 200);

  // вузький екран і темна тема
  await click(admin, 'a.nav[href="#orders"]'); await byText(admin, 'button', 'Темна тема'); await byText(admin, 'tr.row button', '1001'); await shot(admin, 'a-dark');
  await admin.setViewport({ width: 375, height: 800 });
  for (const h of ['orders', 'products', 'products/pavuk', 'site', 'account']) { await admin.evaluate(h => { location.hash = h; }, h); await new Promise(r => setTimeout(r, 200)); const w = await admin.evaluate(() => document.documentElement.scrollWidth); ok('без горизонтальної прокрутки 375px ' + h, w <= 375, w); }
  await admin.evaluate(() => { location.hash = 'orders'; }); await new Promise(r => setTimeout(r, 200)); await shot(admin, 'a-mobile');
  await admin.setViewport({ width: 1440, height: 900 });

  // вихід і вхід
  await byText(admin, 'button', 'Вийти'); await admin.waitForSelector('#pw'); ok('після виходу даних немає', await admin.evaluate(async () => (await fetch('/api/admin/data')).status) === 401);
  await admin.type('#pw', 'wrong-password'); await click(admin, '.gate button'); ok('неправильний пароль', await has(admin, 'Неправильний пароль'));
  await fill(admin, '#pw', 'maister-2026'); await click(admin, '.gate button'); ok('вхід', await has(admin, 'Олена Коваль'));
  let codes = []; for (let i = 0; i < 6; i++) codes.push((await post('/api/admin/login', { password: 'guess' + i })).s); ok('перебір паролів зупиняється', codes.includes(429), codes.join());
} catch (e) { fails++; console.log(e); } finally {
  await b?.close(); srv.kill();
  execFileSync(process.execPath, [path.join(root, 'src/build.mjs')]);
  fs.rmSync(data, { recursive: true, force: true });
}
if (fails) console.log(log);
console.log(fails ? `${fails} FAILED` : 'ALL PASSED', '\nзнімки:', out); process.exitCode = fails ? 1 : 0;
