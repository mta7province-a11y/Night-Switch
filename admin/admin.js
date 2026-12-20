// Панель майстерні. Усе, що прийшло від покупців, виводиться лише як текст.
const $ = s => document.querySelector(s), app = $('#app');
const grn = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0') + '\u00a0грн';
const when = s => new Date(s).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const ORDER = { new: 'Нове', confirmed: 'Погоджено', proto: 'Прототип', making: 'У виробництві', shipped: 'Відправлено', done: 'Виконано', canceled: 'Скасовано' };
const REQ = { new: 'Нова', contacted: 'Зв’язалися', sketched: 'Ескіз надіслано', closed: 'Закрито' };
const SHIP = { np: 'Нова пошта, відділення', addr: 'Нова пошта, адреса', self: 'Самовивіз' };

/** h('tag.class', {attrs}, ...children) */
function h(tag, a = {}, ...kids) {
  const [name, ...cls] = tag.split('.'), e = document.createElement(name); if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(a)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter(x => x !== null && x !== undefined && x !== false)); return e;
}

let toastT;
function toast(text, bad) { const t = $('#toast'); t.textContent = text; t.className = 'toast' + (bad ? ' bad' : ''); t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, bad ? 7000 : 3000); }

async function call(method, url, body) {
  let r; try { r = await fetch(url, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body && JSON.stringify(body) }); }
  catch { throw new Error('Сервер не відповідає. Перевірте, чи він запущений.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { if (r.status === 401 && !url.endsWith('/login')) { S.data = null; gate(false, 'Сеанс закінчився, увійдіть ще раз.'); } throw new Error(d.error || `Помилка ${r.status}`); }
  return d;
}
const guard = fn => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message, true); } };

// ------------------------------------------------------------------ вхід
function gate(setup, message = '') {
  const pw = h('input', { type: 'password', id: 'pw', required: true, autocomplete: setup ? 'new-password' : 'current-password', minLength: setup ? 8 : 0 });
  const again = setup && h('input', { type: 'password', required: true, autocomplete: 'new-password' });
  const err = h('p.err', { role: 'alert' }, message);
  app.replaceChildren(h('div.gate', {}, h('form', {
    onsubmit: async e => {
      e.preventDefault(); err.textContent = '';
      if (setup && pw.value !== again.value) { err.textContent = 'Паролі не збігаються.'; return; }
      try { await call('POST', `/api/admin/${setup ? 'setup' : 'login'}`, { password: pw.value }); await refresh(); } catch (x) { err.textContent = x.message; }
    },
  }, h('h1', {}, 'Night Switch'), h('p.soft', {}, setup ? 'Перший запуск. Створіть пароль для панелі майстерні, щонайменше 8 знаків.' : 'Панель майстерні. Замовлення, заявки, товари й тексти сайту.'),
  h('label.f', {}, h('span', {}, setup ? 'Новий пароль' : 'Пароль'), pw), setup && h('label.f', {}, h('span', {}, 'Повторіть пароль'), again), err, h('button.btn', { type: 'submit' }, setup ? 'Створити пароль' : 'Увійти'))));
  pw.focus();
}

// ------------------------------------------------------------------ стан
const S = { data: null, draft: null, dirty: false, sel: {}, q: {}, status: {} };
async function refresh() {
  S.data = await call('GET', '/api/admin/data');
  if (!S.dirty) S.draft = structuredClone(S.data.content);
  render();
}
const route = () => { const [page = 'orders', id] = location.hash.slice(1).split('/'); return { page: ['orders', 'requests', 'products', 'site', 'account'].includes(page) ? page : 'orders', id }; };
const markDirty = () => { S.dirty = true; const b = $('#savebtn'); if (b) b.disabled = false; const t = $('#savestate'); if (t) t.textContent = 'Є незбережені зміни'; };
addEventListener('beforeunload', e => { if (S.dirty) e.preventDefault(); });
addEventListener('hashchange', () => S.data && render());

function shell(page, ...content) {
  const fresh = list => list.filter(x => x.status === 'new').length;
  const nav = (p, label, n) => h('a.nav', { href: '#' + p, 'aria-current': page === p ? 'page' : null }, label, n ? h('span.badge', {}, String(n)) : null);
  const dark = document.documentElement.dataset.light === 'on';
  app.replaceChildren(h('div.shell', {},
    h('nav.side', { 'aria-label': 'Розділи панелі' }, h('div.logo', {}, 'Night Switch'),
      nav('orders', 'Замовлення', fresh(S.data.orders)), nav('requests', 'Заявки на ескіз', fresh(S.data.requests)), nav('products', 'Товари'), nav('site', 'Сайт і доставка'), nav('account', 'Доступ'),
      h('div.foot', {},
        h('a.btn.line', { href: '/', target: '_blank', rel: 'noopener' }, 'Відкрити сайт'),
        h('button.btn.line', { type: 'button', onclick: () => { const on = !dark; if (on) document.documentElement.dataset.light = 'on'; else delete document.documentElement.dataset.light; try { localStorage.setItem('ns-light', on ? 'on' : 'off'); } catch { /* */ } render(); } }, dark ? 'Світла тема' : 'Темна тема'),
        h('button.btn.line', { type: 'button', onclick: guard(async () => { await call('POST', '/api/admin/logout', {}); S.data = null; S.dirty = false; gate(false); }) }, 'Вийти'))),
    h('main', { id: 'main' }, ...content)));
}
function render() {
  const { page, id } = route(), focus = document.activeElement?.dataset?.keep, pos = document.activeElement?.selectionStart;
  ({ orders: () => records('orders'), requests: () => records('requests'), products: () => id ? productForm(id) : products(), site: siteForm, account })[page]();
  if (focus) { const e = document.querySelector(`[data-keep="${focus}"]`); e?.focus(); if (e?.setSelectionRange && pos != null) e.setSelectionRange(pos, pos); }
}

// ------------------------------------------------------------------ замовлення й заявки
function records(kind) {
  const isOrder = kind === 'orders', list = S.data[kind], names = isOrder ? ORDER : REQ;
  const q = (S.q[kind] || '').toLowerCase(), st = S.status[kind] || '';
  const who = x => isOrder ? x.customer : x;
  const shown = list.filter(x => (!st || x.status === st) && (!q || [x.id, who(x).name, who(x).tel, who(x).contact, who(x).city, who(x).mail].join(' ').toLowerCase().includes(q)));
  const sel = list.find(x => x.id === S.sel[kind]);
  const active = list.filter(x => !['done', 'canceled', 'closed'].includes(x.status));
  const month = new Date().toISOString().slice(0, 7);
  const stats = isOrder
    ? [['Нові', list.filter(x => x.status === 'new').length], ['У роботі', active.filter(x => x.status !== 'new').length], ['Сума відкритих', grn(active.reduce((s, x) => s + x.total, 0))], ['Замовлень цього місяця', list.filter(x => x.at.startsWith(month)).length]]
    : [['Нові', list.filter(x => x.status === 'new').length], ['Чекають на ескіз', list.filter(x => x.status === 'contacted').length], ['Ескіз надіслано', list.filter(x => x.status === 'sketched').length], ['Усього заявок', list.length]];
  const pick = x => { S.sel[kind] = x.id; render(); $('.panel')?.scrollIntoView({ block: 'nearest' }); };

  const table = !shown.length
    ? h('div.empty', {}, h('h3', {}, list.length ? 'Нічого не знайдено' : isOrder ? 'Замовлень ще немає' : 'Заявок ще немає'), h('p.soft', {}, list.length ? 'Змініть пошук або статус.' : 'Вони з’являться тут, щойно хтось надішле форму на сайті.'),
      !list.length && h('a.btn', { href: isOrder ? '/catalog.html' : '/index.html#eskiz', target: '_blank', rel: 'noopener' }, 'Перевірити на сайті'))
    : h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, '№'), h('th.opt', {}, 'Дата'), h('th', {}, 'Покупець'), h('th.opt', {}, isOrder ? 'Склад' : 'Приміщення'), h('th', {}, isOrder ? 'Сума' : 'Місто'), h('th', {}, 'Статус'))),
      h('tbody', {}, shown.map(x => h('tr.row' + (x === sel ? '.sel' : ''), { onclick: () => pick(x) },
        h('td', {}, h('button.link', { type: 'button', 'data-keep': 'r' + x.id }, String(x.id))), h('td.opt.num', {}, when(x.at)), h('td', {}, who(x).name, h('div.soft', {}, isOrder ? x.customer.tel : x.contact)),
        h('td.opt', {}, isOrder ? x.items.map(i => `${i.name} ${i.size}${i.q > 1 ? ' ×' + i.q : ''}`).join(', ') : x.place), h(isOrder ? 'td.num' : 'td', {}, isOrder ? grn(x.total) : x.city), h('td', {}, h('span.tag.' + x.status, {}, names[x.status]))))));

  shell(kind,
    h('div.head', {}, h('h1', {}, isOrder ? 'Замовлення' : 'Заявки на ескіз'), h('span.sp'), h('button.btn.line', { type: 'button', onclick: guard(refresh) }, 'Оновити'), isOrder && list.length ? h('a.btn.line', { href: '/api/admin/orders.csv' }, 'Завантажити CSV') : null),
    h('div.stats', {}, stats.map(([a, b]) => h('div.stat', {}, h('span.soft', {}, a), h('b.num', {}, String(b))))),
    h('div.filters', {},
      h('input', { type: 'search', placeholder: 'Пошук: ім’я, телефон, місто, №', 'aria-label': 'Пошук', value: S.q[kind] || '', 'data-keep': 'q', oninput: e => { S.q[kind] = e.target.value; render(); } }),
      h('select', { 'aria-label': 'Статус', 'data-keep': 'st', onchange: e => { S.status[kind] = e.target.value; render(); } }, h('option', { value: '' }, 'Усі статуси'), Object.entries(names).map(([v, t]) => h('option', { value: v, selected: v === st }, t)))),
    h('div.split' + (sel ? '' : '.solo'), {}, h('div.box', {}, table), sel && detail(kind, sel)));
}

function detail(kind, x) {
  const isOrder = kind === 'orders', names = isOrder ? ORDER : REQ, c = isOrder ? x.customer : x;
  const patch = guard(async (b, done) => { const n = await call('PATCH', `/api/admin/${kind}/${x.id}`, b); Object.assign(x, n); toast(done); render(); });
  const comment = h('textarea', { value: x.comment, 'aria-label': 'Нотатка майстра', 'data-keep': 'note' + x.id, maxLength: 2000 });
  const rows = (list) => h('dl', {}, list.filter(r => r[1]).flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, b)]));
  const tel = v => /^@/.test(v) ? h('a', { href: 'https://t.me/' + encodeURIComponent(v.slice(1)), target: '_blank', rel: 'noopener noreferrer' }, v) : h('a', { href: 'tel:' + v.replace(/[^\d+]/g, '') }, v);
  let armed = false;
  return h('aside.panel', { 'aria-label': 'Подробиці' },
    h('div.head', { style: 'margin:0' }, h('h2', {}, `${isOrder ? 'Замовлення' : 'Заявка'} № ${x.id}`), h('span.sp'), h('button.btn.line', { type: 'button', onclick: () => { S.sel[kind] = null; render(); } }, 'Закрити')),
    h('label.f', {}, h('span', {}, 'Статус'), h('select', { 'data-keep': 'status', onchange: e => patch({ status: e.target.value }, 'Статус змінено') }, Object.entries(names).map(([v, t]) => h('option', { value: v, selected: v === x.status }, t)))),
    isOrder
      ? rows([['Покупець', c.name], ['Телефон', tel(c.tel)], ['Пошта', h('a', { href: 'mailto:' + encodeURIComponent(c.mail).replace('%40', '@') }, c.mail)], ['Місто', c.city], ['Доставка', SHIP[x.ship]], ['Адреса', c.addr], ['Монтаж', x.mount && 'потрібен'], ['ЄДРПОУ', c.code], ['Коментар', c.note]])
      : rows([['Ім’я', x.name], ['Контакт', tel(x.contact)], ['Місто', x.city], ['Приміщення', x.place], ['Повідомлення', x.text]]),
    isOrder && h('div.lines', {}, x.items.map(i => h('div', {}, h('img', { src: `/img/p-${i.id}-${i.fin}-off-360.webp`, alt: '' }),
      h('span', {}, `${i.name} ${i.size}`, h('small', {}, `${i.finName}, ${i.w} × ${i.h} см, ${i.k} K, ${i.dimName}${i.drop ? ', підвіс ' + i.drop : ''}${i.proto ? ', спершу прототип' : ''}`)),
      h('span.num', {}, `${i.q} × ${grn(i.price)}`)))),
    isOrder && h('div', {}, h('div.total', {}, h('span', {}, 'Разом'), h('b.num', {}, grn(x.total))), h('p.soft', {}, `Доставка ${x.delivery ? grn(x.delivery) : 'безкоштовно'}, перший платіж ${grn(x.total / 2)}`)),
    h('label.f', {}, h('span', {}, 'Нотатка майстра, покупець її не бачить'), comment),
    h('button.btn', { type: 'button', onclick: () => patch({ comment: comment.value }, 'Нотатку збережено') }, 'Зберегти нотатку'),
    h('div.log', {}, x.history.map(([s, t]) => h('span', {}, `${when(t)}: ${names[s]}`))),
    h('button.btn.danger', { type: 'button', onclick: async e => {
      if (!armed) { armed = true; e.target.textContent = 'Натисніть ще раз, щоб видалити назавжди'; return; }
      await guard(async () => { await call('DELETE', `/api/admin/${kind}/${x.id}`); S.sel[kind] = null; S.data[kind] = S.data[kind].filter(y => y !== x); toast('Видалено'); render(); })();
    } }, 'Видалити запис'));
}

// ------------------------------------------------------------------ редагування вмісту
const input = (obj, key, label, { type = 'text', area = false, ...a } = {}) => {
  const num = type === 'number';
  const e = h(area ? 'textarea' : 'input', { ...(area ? {} : { type }), ...a, value: String(obj[key]), 'data-keep': label, oninput: ev => { obj[key] = num ? (ev.target.value === '' ? null : Number(ev.target.value)) : ev.target.value; markDirty(); } });
  return h('label.f', {}, h('span', {}, label), e);
};
const saveBar = () => h('div.save', {},
  h('button.btn', { type: 'button', id: 'savebtn', disabled: !S.dirty, onclick: guard(async e => {
    const b = e.target; b.disabled = true; b.textContent = 'Перебудовуємо сайт…';
    try { await call('PUT', '/api/admin/content', S.draft); S.dirty = false; await refresh(); toast('Збережено, сайт оновлено'); }
    catch (x) { b.disabled = false; b.textContent = 'Зберегти й оновити сайт'; throw x; }
  }) }, 'Зберегти й оновити сайт'),
  h('button.btn.line', { type: 'button', onclick: () => { S.dirty = false; S.draft = structuredClone(S.data.content); render(); } }, 'Відкинути зміни'),
  S.data.undo && h('button.btn.line', { type: 'button', onclick: guard(async () => { await call('POST', '/api/admin/content/undo', {}); S.dirty = false; await refresh(); toast('Повернуто попередню версію'); }) }, 'Повернути попереднє збереження'),
  h('span.soft', { id: 'savestate' }, S.dirty ? 'Є незбережені зміни' : 'Усе збережено'));

function products() {
  const d = S.draft.products;
  shell('products', h('div.head', {}, h('h1', {}, 'Товари'), h('span.soft', {}, 'Натисніть модель, щоб змінити тексти, розміри й ціни')),
    h('div.box', {}, h('table', {}, h('thead', {}, h('tr', {}, h('th.opt', {}, ''), h('th', {}, 'Модель'), h('th', {}, 'S'), h('th.opt', {}, 'M'), h('th.opt', {}, 'L'), h('th.opt', {}, 'Тижнів'), h('th', {}, 'На сайті'))),
      h('tbody', {}, S.data.meta.map(m => {
        const p = d[m.id];
        return h('tr.row', { onclick: e => { if (!e.target.closest('.ck')) location.hash = 'products/' + m.id; } },
          h('td.opt', {}, h('img.thumb', { src: `/img/p-${m.id}-${m.fin}-off-360.webp`, alt: '' })), h('td', {}, h('a.link', { href: '#products/' + m.id }, p.name), h('div.soft', {}, `${m.type}, ${m.who}`)),
          h('td.num', {}, grn(p.sizes[0][2])), h('td.opt.num', {}, grn(p.sizes[1][2])), h('td.opt.num', {}, grn(p.sizes[2][2])), h('td.opt', {}, String(p.weeks)),
          h('td', {}, h('label.ck', {}, h('input', { type: 'checkbox', checked: !p.hidden, 'data-keep': 'vis' + m.id, onchange: e => { p.hidden = !e.target.checked; markDirty(); } }), 'так')));
      })))), saveBar());
}

function productForm(id) {
  const p = S.draft.products[id], m = S.data.meta.find(x => x.id === id);
  if (!p) return products();
  const cell = (row, i, label) => h('td', {}, h('input', { type: 'number', min: 1, value: String(row[i] ?? ''), 'aria-label': label, 'data-keep': label, oninput: e => { row[i] = e.target.value === '' ? null : Number(e.target.value); markDirty(); } }));
  shell('products',
    h('div.head', {}, h('a.btn.line', { href: '#products' }, 'До списку'), h('h1', {}, p.name), h('span.sp'), !p.hidden && h('a.btn.line', { href: `/${id}.html`, target: '_blank', rel: 'noopener' }, 'Сторінка на сайті')),
    h('div.card', {}, h('div.cols', {}, input(p, 'name', 'Назва', { maxLength: 40 }), input(p, 'weeks', 'Виготовлення, тижнів', { type: 'number', min: 1, max: 30 }),
      h('label.ck', {}, h('input', { type: 'checkbox', checked: !p.hidden, onchange: e => { p.hidden = !e.target.checked; markDirty(); render(); } }), 'Показувати на сайті')),
      input(p, 'lead', 'Короткий опис', { area: true, maxLength: 400 }), input(p, 'root', 'Звідки форма', { area: true, maxLength: 500 })),
    h('div.card', {}, h('h2', {}, 'Розміри й ціни'), h('div.box', {}, h('table.sizes', {}, h('thead', {}, h('tr', {}, ['Розмір', 'Ширина, см', 'Висота, см', 'Ціна з ПДВ, грн', 'Люмени', 'Вати'].map(t => h('th', {}, t)))),
      h('tbody', {}, p.sizes.map((s, i) => h('tr', {}, h('td', {}, 'SML'[i]), ['Ширина', 'Висота', 'Ціна', 'Люмени', 'Вати'].map((n, k) => cell(s, k, `${n} ${'SML'[i]}`)))))))),
    h('p.soft', {}, 'Фото й варіанти оздоблення тут не змінюються: для них потрібен новий рендер.'),
    saveBar());
}

function repeater(rows, labels, cls, blank, long = []) {
  return h('div.rep' + cls, {}, rows.map((r, n) => h('div.r', {}, r.map((v, i) => h(long.includes(i) ? 'textarea' : 'input', { value: v, 'aria-label': `${labels[i]}, рядок ${n + 1}`, placeholder: labels[i], 'data-keep': `${labels[i]}${n}`, oninput: e => { r[i] = e.target.value; markDirty(); } })),
    h('button.btn.line', { type: 'button', 'aria-label': `Прибрати рядок ${n + 1}`, onclick: () => { rows.splice(n, 1); markDirty(); render(); } }, 'Прибрати'))),
  h('div', {}, h('button.btn.line', { type: 'button', onclick: () => { rows.push([...blank]); markDirty(); render(); } }, 'Додати рядок')));
}
function siteForm() {
  const d = S.draft, num = { type: 'number', min: 0 };
  shell('site', h('div.head', {}, h('h1', {}, 'Сайт і доставка')),
    h('div.card', {}, h('h2', {}, 'Контакти'), h('div.cols', {}, input(d.shop, 'phone', 'Телефон майстерні'), input(d.shop, 'hours', 'Графік, після слова «Відповідаємо»'))),
    h('div.card', {}, h('h2', {}, 'Ціни послуг і доставки, грн'), h('div.cols', {}, input(d, 'proto', 'Прототип', num), input(d.dim, 'triac', 'Димер на стіні, доплата', num), input(d.dim, 'dali', 'DALI, доплата', num), input(d.shop, 'npBranch', 'Нова пошта, відділення', num), input(d.shop, 'npAddress', 'Нова пошта, адреса', num), input(d.shop, 'freeFrom', 'Безкоштовна доставка від', num))),
    h('div.card', {}, h('h2', {}, 'Міста'), repeater(d.city, ['Місто', 'У дорозі', 'Хто монтує', 'Монтаж'], '', ['', '', '', ''])),
    h('div.card', {}, h('h2', {}, 'Питання й відповіді'), h('p.soft', {}, 'Напишіть {прототип}, і замість цього стане поточна ціна прототипу.'), repeater(d.faq, ['Питання', 'Відповідь'], '.faq', ['', ''], [0, 1])),
    saveBar());
}

function account() {
  const old = h('input', { type: 'password', autocomplete: 'current-password', required: true }), nw = h('input', { type: 'password', autocomplete: 'new-password', required: true, minLength: 8 });
  let armed = false;
  shell('account', h('div.head', {}, h('h1', {}, 'Доступ')),
    h('form.card', { style: 'max-width:440px', onsubmit: guard(async e => { e.preventDefault(); await call('POST', '/api/admin/password', { old: old.value, password: nw.value }); old.value = nw.value = ''; toast('Пароль змінено, інші сеанси завершено'); }) },
      h('h2', {}, 'Змінити пароль'), h('label.f', {}, h('span', {}, 'Поточний пароль'), old), h('label.f', {}, h('span', {}, 'Новий пароль, щонайменше 8 знаків'), nw), h('button.btn', { type: 'submit' }, 'Змінити пароль')),
    h('div.card', { style: 'max-width:440px' }, h('h2', {}, 'Початковий вміст'), h('p.soft', {}, 'Скасовує всі зміни товарів і текстів, зроблені в панелі. Замовлення й заявки лишаються.'),
      h('button.btn.danger', { type: 'button', disabled: !S.data.edited, onclick: async e => {
        if (!armed) { armed = true; e.target.textContent = 'Натисніть ще раз, щоб скинути'; return; }
        await guard(async () => { await call('DELETE', '/api/admin/content'); S.dirty = false; await refresh(); toast('Повернуто початковий вміст'); })();
      } }, 'Повернути початковий вміст')));
}

// ------------------------------------------------------------------ старт
try { if (localStorage.getItem('ns-light') === 'on') document.documentElement.dataset.light = 'on'; } catch { /* */ }
guard(async () => { const s = await call('GET', '/api/admin/session'); if (s.in) await refresh(); else gate(s.setup); })();
// нові замовлення підтягуються самі, поки нічого не редагують
setInterval(() => { const p = route().page; if (S.data && !S.dirty && (p === 'orders' || p === 'requests') && !document.hidden && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) refresh().catch(() => {}); }, 20000);
