// Night Switch: сервер сайту й адмін-панелі. Без сторонніх бібліотек.
//   node server/server.mjs [--open]        http://localhost:4173  і  http://localhost:4173/admin
// Дані покупців лежать у data/ і ніколи не віддаються як файли.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(ROOT, 'site'), ADMIN = path.join(ROOT, 'admin');
const DATA = process.env.NS_DATA || path.join(ROOT, 'data');
const PORT = +(process.env.PORT || 4173), HOST = '127.0.0.1'; // лише цей комп’ютер: пароль і дані покупців не йдуть мережею
fs.mkdirSync(DATA, { recursive: true });

// ------------------------------------------------------------------ файли з даними
const file = n => path.join(DATA, n);
function load(n, def) {
  try { return JSON.parse(fs.readFileSync(file(n), 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return def; throw new Error(`Пошкоджено ${file(n)}: ${e.message}`); }
}
function store(n, v) { const tmp = file(n + '.tmp'); fs.writeFileSync(tmp, JSON.stringify(v, null, 1)); fs.renameSync(tmp, file(n)); }

// data.mjs читає content.json під час імпорту, тому після кожної зміни імпортуємо його заново
let shop;
async function reload() { shop = await import(pathToFileURL(path.join(ROOT, 'src/data.mjs')).href + '?v=' + Date.now()); }
const build = () => new Promise((ok, no) => execFile(process.execPath, [path.join(ROOT, 'src/build.mjs')], { env: process.env }, (e, out, err) => e ? no(new Error(err || e.message)) : ok(out)));

// ------------------------------------------------------------------ перевірка введеного
class Bad extends Error { constructor(m, status = 400) { super(m); this.status = status; } }
const text = (v, name, max, { empty = false } = {}) => {
  if (typeof v !== 'string') throw new Bad(`Поле «${name}» має бути текстом.`);
  const s = v.replace(/[<>\u0000-\u0008\u000b-\u001f]/g, '').trim();
  if (!s && !empty) throw new Bad(`Заповніть поле «${name}».`);
  if (s.length > max) throw new Bad(`Поле «${name}» задовге: не більше ${max} знаків.`);
  return s;
};
const int = (v, name, min, max) => { if (!Number.isInteger(v) || v < min || v > max) throw new Bad(`«${name}»: ціле число від ${min} до ${max}.`); return v; };
const oneOf = (v, list, name) => { if (!list.includes(v)) throw new Bad(`Невідоме значення поля «${name}».`); return v; };
const digits = s => s.replace(/\D/g, '');
const isTel = s => /^380\d{9}$/.test(digits(s).replace(/^0/, '380'));

export const ORDER_STATUS = ['new', 'confirmed', 'proto', 'making', 'shipped', 'done', 'canceled'];
export const REQUEST_STATUS = ['new', 'contacted', 'sketched', 'closed'];

/** Ціни рахує сервер за власними даними: тому, що прислав браузер, довіряти не можна. */
function makeOrder(b) {
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 40) throw new Bad('Кошик порожній або завеликий.');
  const items = b.items.map(i => {
    const p = shop.PRODUCTS.find(x => x.id === i?.id && !x.hidden); if (!p) throw new Bad('Однієї з моделей більше немає в каталозі. Оновіть кошик.');
    const s = p.sizes[int(i.size, 'Розмір', 0, 2)], fin = oneOf(i.fin, p.fin, 'Оздоблення'), dim = oneOf(i.dim, Object.keys(shop.DIM), 'Керування');
    return { id: p.id, name: p.name, fin, finName: shop.FIN[fin][0], size: s[0], w: s[1], h: s[2], k: oneOf(i.k, [2700, 3000, 4000], 'Температура'), dim, dimName: shop.DIM[dim][0], drop: text(i.drop ?? '', 'Підвіс', 40, { empty: true }), proto: !!i.proto, q: int(i.q, 'Кількість', 1, 20), price: s[3] + shop.DIM[dim][1] };
  });
  const c = b.customer ?? {}, ship = oneOf(b.ship, ['np', 'addr', 'self'], 'Доставка');
  const customer = { name: text(c.name, 'Ім’я', 120), tel: text(c.tel, 'Телефон', 30), mail: text(c.mail, 'Пошта', 120), city: text(c.city, 'Місто', 120), addr: text(c.addr ?? '', 'Адреса', 200, { empty: ship === 'self' }), code: text(c.code ?? '', 'ЄДРПОУ', 12, { empty: true }), note: text(c.note ?? '', 'Коментар', 1000, { empty: true }) };
  if (!isTel(customer.tel)) throw new Bad('Перевірте номер телефону.');
  if (!/^\S+@\S+\.\S{2,}$/.test(customer.mail)) throw new Bad('Перевірте електронну пошту.');
  const goods = items.reduce((s, i) => s + i.price * i.q, 0);
  const delivery = goods >= shop.SHOP.freeFrom ? 0 : { np: shop.SHOP.npBranch, addr: shop.SHOP.npAddress, self: 0 }[ship];
  return { customer, items, ship, mount: !!b.mount, goods, delivery, total: goods + delivery };
}
function makeRequest(b) {
  const r = { name: text(b.name, 'Ім’я', 120), contact: text(b.contact, 'Контакт', 60), city: text(b.city, 'Місто', 120), place: text(b.place ?? '', 'Приміщення', 80, { empty: true }), text: text(b.text ?? '', 'Повідомлення', 2000, { empty: true }) };
  if (!/^@\w{4,}$/.test(r.contact) && !isTel(r.contact)) throw new Bad('Вкажіть номер телефону або нік Telegram, що починається з @.');
  return r;
}
function append(name, rec) {
  const d = load(name, { next: name === 'orders.json' ? 1001 : 1, list: [] });
  if (d.list.length >= 5000) throw new Bad('Забагато записів. Зверніться телефоном.', 503);
  const now = new Date().toISOString(); d.list.unshift({ id: d.next++, at: now, status: 'new', comment: '', history: [['new', now]], ...rec }); store(name, d); return d.list[0];
}

/** Усе, що можна редагувати з панелі, в одному об’єкті. */
const content = () => ({
  products: Object.fromEntries(shop.PRODUCTS.map(p => [p.id, { name: p.name, lead: p.lead, root: p.root, weeks: p.weeks, hidden: !!p.hidden, sizes: p.sizes.map(s => s.slice(1)) }])),
  proto: shop.PROTO, dim: { triac: shop.DIM.triac[1], dali: shop.DIM.dali[1] }, shop: { ...shop.SHOP }, city: shop.CITY.map(r => [...r]), faq: shop.FAQ.map(r => [...r]),
});
function checkContent(b) {
  const out = { products: {} };
  for (const p of shop.PRODUCTS) {
    const x = b.products?.[p.id]; if (!x) throw new Bad(`Немає даних моделі «${p.name}».`);
    const n = text(x.name, 'Назва', 40).replace(/["']/g, '’'), sizes = x.sizes;
    if (!Array.isArray(sizes) || sizes.length !== 3) throw new Bad(`«${n}»: потрібні три розміри.`);
    out.products[p.id] = {
      name: n, lead: text(x.lead, `${n}: опис`, 400), root: text(x.root, `${n}: звідки форма`, 500), weeks: int(x.weeks, `${n}: тижнів`, 1, 30), hidden: !!x.hidden,
      sizes: sizes.map((s, i) => { const t = `${n}, розмір ${'SML'[i]}`; return [int(s?.[0], `${t}: ширина, см`, 5, 600), int(s?.[1], `${t}: висота, см`, 5, 600), int(s?.[2], `${t}: ціна, грн`, 100, 10000000), int(s?.[3], `${t}: люмени`, 10, 200000), int(s?.[4], `${t}: вати`, 1, 3000)]; }),
    };
  }
  if (Object.values(out.products).filter(p => !p.hidden).length < 4) throw new Bad('На сайті мають лишитися щонайменше чотири моделі.');
  out.proto = int(b.proto, 'Ціна прототипу', 0, 1000000);
  out.dim = { triac: int(b.dim?.triac, 'Димер на стіні', 0, 1000000), dali: int(b.dim?.dali, 'DALI', 0, 1000000) };
  const s = b.shop ?? {};
  out.shop = { phone: text(s.phone, 'Телефон майстерні', 30), hours: text(s.hours, 'Графік', 80), npBranch: int(s.npBranch, 'Доставка у відділення', 0, 100000), npAddress: int(s.npAddress, 'Доставка на адресу', 0, 100000), freeFrom: int(s.freeFrom, 'Безкоштовна доставка від', 0, 100000000) };
  const rows = (v, name, cols, min, max, len) => { if (!Array.isArray(v) || v.length < min || v.length > max) throw new Bad(`«${name}»: від ${min} до ${max} рядків.`); return v.map(r => { if (!Array.isArray(r) || r.length !== cols) throw new Bad(`«${name}»: неповний рядок.`); return r.map((c, i) => text(c, name, len[i])); }); };
  out.city = rows(b.city, 'Міста', 4, 1, 30, [60, 30, 100, 40]);
  out.faq = rows(b.faq, 'Питання', 2, 1, 30, [160, 800]);
  return out;
}

let saving = false;
async function saveContent(next) {
  if (saving) throw new Bad('Попереднє збереження ще триває.', 409);
  saving = true;
  const prev = load('content.json', null);
  try {
    if (next) store('content.json', next); else fs.rmSync(file('content.json'), { force: true });
    await reload(); await build();
    store('content.prev.json', prev ?? {});
  } catch (e) {
    if (prev) store('content.json', prev); else fs.rmSync(file('content.json'), { force: true });
    await reload(); await build().catch(() => {});
    console.error(e); throw new Bad('Не вдалося перебудувати сайт, зміни скасовано. Подробиці в консолі сервера.', 500);
  } finally { saving = false; }
}

// ------------------------------------------------------------------ вхід
const sessions = new Map(), HOURS = 8;
const hash = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString('hex');
function setPassword(pw) {
  if (typeof pw !== 'string' || pw.length < 8 || pw.length > 200) throw new Bad('Пароль має містити щонайменше 8 знаків.');
  const salt = crypto.randomBytes(16).toString('hex'); store('auth.json', { salt, hash: hash(pw, salt) });
}
const checkPassword = pw => { const a = load('auth.json', null); return !!a && typeof pw === 'string' && pw.length <= 200 && crypto.timingSafeEqual(Buffer.from(hash(pw, a.salt), 'hex'), Buffer.from(a.hash, 'hex')); };
const token = req => /(?:^|;\s*)ns_admin=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];
function authed(req) { const t = token(req), until = t && sessions.get(t); if (!until) return false; if (until < Date.now()) { sessions.delete(t); return false; } return true; }
function open(res) { const t = crypto.randomBytes(32).toString('hex'); sessions.set(t, Date.now() + HOURS * 36e5); res.setHeader('set-cookie', `ns_admin=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${HOURS * 3600}`); }

const hits = new Map();
function limit(req, key, max) {
  const k = key + req.socket.remoteAddress, now = Date.now(), a = (hits.get(k) || []).filter(t => now - t < 60000);
  if (a.length >= max) throw new Bad('Забагато спроб. Зачекайте хвилину.', 429);
  a.push(now); hits.set(k, a);
}

// ------------------------------------------------------------------ HTTP
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json', svg: 'image/svg+xml', webp: 'image/webp', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8' };
const json = (res, code, v) => { res.writeHead(code, { 'content-type': TYPES.json, 'cache-control': 'no-store' }); res.end(JSON.stringify(v)); };
function body(req) {
  if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new Bad('Очікується JSON.', 415);
  return new Promise((ok, no) => {
    const chunks = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > 256 * 1024) { no(new Bad('Завеликий запит.', 413)); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { const v = JSON.parse(Buffer.concat(chunks).toString('utf8')); if (!v || typeof v !== 'object') throw 0; ok(v); } catch { no(new Bad('Пошкоджений запит.')); } });
    req.on('error', no);
  });
}
function serve(res, base, rel, status = 200) {
  const f = path.resolve(base, '.' + path.sep + rel);
  if (!f.startsWith(base + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return false;
  const ext = f.split('.').pop();
  res.writeHead(status, { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': ext === 'webp' || ext === 'woff2' ? 'max-age=86400' : 'no-cache', 'x-content-type-options': 'nosniff' });
  fs.createReadStream(f).pipe(res); return true;
}
const csvCell = v => { let s = String(v ?? ''); if (/^[=@\t\r]/.test(s) || /^[+-](?![\d\s()-]*$)/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };

async function api(req, res, url) {
  const p = url.pathname, m = req.method;
  if (m !== 'GET' && req.headers.origin && req.headers.origin.replace(/^https?:\/\//, '') !== req.headers.host) throw new Bad('Запит з чужого сайту відхилено.', 403);

  // відкрита частина: сайт надсилає замовлення й заявки
  if (p === '/api/orders' && m === 'POST') { limit(req, 'order', 10); const o = append('orders.json', makeOrder(await body(req))); console.log(`нове замовлення № ${o.id}`); return json(res, 201, { id: o.id, total: o.total }); }
  if (p === '/api/requests' && m === 'POST') { limit(req, 'request', 10); const r = append('requests.json', makeRequest(await body(req))); console.log(`нова заявка на ескіз № ${r.id}`); return json(res, 201, { id: r.id }); }

  // вхід
  if (p === '/api/admin/session' && m === 'GET') return json(res, 200, { setup: !load('auth.json', null), in: authed(req) });
  if (p === '/api/admin/setup' && m === 'POST') {
    if (load('auth.json', null)) throw new Bad('Пароль уже створено.', 409);
    setPassword((await body(req)).password); open(res); return json(res, 201, {});
  }
  if (p === '/api/admin/login' && m === 'POST') { limit(req, 'login', 6); if (!checkPassword((await body(req)).password)) throw new Bad('Неправильний пароль.', 401); open(res); return json(res, 200, {}); }

  if (!p.startsWith('/api/admin/')) throw new Bad('Немає такої адреси.', 404);
  if (!authed(req)) throw new Bad('Увійдіть ще раз.', 401);
  if (p === '/api/admin/logout' && m === 'POST') { sessions.delete(token(req)); res.setHeader('set-cookie', 'ns_admin=; Path=/; Max-Age=0'); return json(res, 200, {}); }
  if (p === '/api/admin/password' && m === 'POST') {
    limit(req, 'login', 6); const b = await body(req); if (!checkPassword(b.old)) throw new Bad('Поточний пароль неправильний.', 403);
    setPassword(b.password); sessions.clear(); open(res); return json(res, 200, {});
  }
  if (p === '/api/admin/data' && m === 'GET') return json(res, 200, {
    orders: load('orders.json', { list: [] }).list, requests: load('requests.json', { list: [] }).list, content: content(),
    edited: fs.existsSync(file('content.json')), undo: fs.existsSync(file('content.prev.json')),
    meta: shop.PRODUCTS.map(x => ({ id: x.id, fin: x.fin[0], type: shop.TYPE1[x.type], who: shop.MASTER[x.who][0] })),
  });
  if (p === '/api/admin/content' && m === 'PUT') { await saveContent(checkContent(await body(req))); return json(res, 200, {}); }
  if (p === '/api/admin/content' && m === 'DELETE') { await saveContent(null); return json(res, 200, {}); }
  if (p === '/api/admin/content/undo' && m === 'POST') { const prev = load('content.prev.json', null); if (!prev) throw new Bad('Немає попередньої версії.', 409); await saveContent(prev); return json(res, 200, {}); }

  const rec = /^\/api\/admin\/(orders|requests)\/(\d+)$/.exec(p);
  if (rec) {
    const name = rec[1] + '.json', d = load(name, { list: [] }), i = d.list.findIndex(x => x.id === +rec[2]); if (i < 0) throw new Bad('Запис не знайдено.', 404);
    if (m === 'PATCH') {
      const b = await body(req), x = d.list[i];
      if (b.status !== undefined && b.status !== x.status) { x.status = oneOf(b.status, rec[1] === 'orders' ? ORDER_STATUS : REQUEST_STATUS, 'Статус'); x.history.push([x.status, new Date().toISOString()]); }
      if (b.comment !== undefined) x.comment = text(b.comment, 'Нотатка', 2000, { empty: true });
      store(name, d); return json(res, 200, x);
    }
    if (m === 'DELETE') { d.list.splice(i, 1); store(name, d); return json(res, 200, {}); }
  }
  if (p === '/api/admin/orders.csv' && m === 'GET') {
    const rows = [['№', 'Дата', 'Статус', 'Ім’я', 'Телефон', 'Пошта', 'Місто', 'Адреса', 'Склад', 'Доставка', 'Разом', 'Нотатка'],
      ...load('orders.json', { list: [] }).list.map(o => [o.id, new Date(o.at).toLocaleString('uk-UA'), o.status, o.customer.name, o.customer.tel, o.customer.mail, o.customer.city, o.customer.addr, o.items.map(i => `${i.name} ${i.size} ×${i.q}`).join(', '), o.delivery, o.total, o.comment])];
    res.writeHead(200, { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="night-switch-orders.csv"', 'cache-control': 'no-store' });
    return res.end('\ufeff' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'));
  }
  throw new Bad('Немає такої адреси.', 404);
}

const server = http.createServer(async (req, res) => {
  try {
    // захист від підміни DNS: локальний сервер відповідає лише на локальні імена
    const host = String(req.headers.host || '').replace(/:\d+$/, '');
    if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) throw new Bad('Чужа адреса.', 421);
    res.setHeader('x-frame-options', 'DENY'); res.setHeader('referrer-policy', 'same-origin');
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new Bad('Метод не підтримується.', 405);
    let rel; try { rel = decodeURIComponent(url.pathname).replace(/^\/+/, ''); } catch { throw new Bad('Пошкоджена адреса.'); }
    if (rel === 'admin') { res.writeHead(301, { location: '/admin/' }); return res.end(); }
    if (rel.startsWith('admin/')) {
      res.setHeader('content-security-policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
      if (serve(res, ADMIN, rel.slice(6) || 'index.html')) return;
    } else if (serve(res, SITE, rel || 'index.html')) return;
    if (!serve(res, SITE, '404.html', 404)) throw new Bad('Не знайдено.', 404);
  } catch (e) {
    if (!(e instanceof Bad)) console.error(e);
    if (!res.headersSent) json(res, e.status || 500, { error: e instanceof Bad ? e.message : 'Помилка сервера.' }); else res.end();
  }
});

await reload();
await build();
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Порт ${PORT} зайнятий: сервер уже запущено? Або задайте інший: set PORT=4174` : e); process.exit(1); });
server.listen(PORT, HOST, () => {
  const u = `http://localhost:${server.address().port}`;
  console.log(`Сайт:          ${u}\nАдмін-панель:  ${u}/admin\nЗупинити: Ctrl+C`);
  if (process.argv.includes('--open') && process.platform === 'win32') spawn('cmd', ['/c', 'start', '', u + '/admin'], { stdio: 'ignore', detached: true }).unref();
});
