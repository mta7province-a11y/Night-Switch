// Night Switch. Один файл без бібліотек. Сторінки працюють і без нього, крім кошика та розрахунків.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement, NS = window.NS, nb = '\u00a0';
  const sp = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, nb), grn = n => sp(n) + nb + 'грн';
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); return true; } catch { return false; } } };
  const el = (t, o = {}, ...c) => { const e = Object.assign(document.createElement(t), o); e.append(...c); return e; };
  const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c;

  // ---------------------------------------------------------- світло
  const isOn = () => root.dataset.light === 'on';
  document.addEventListener('error', e => { if (e.target.matches?.('.lamp img:not(.on)')) e.target.closest('.lamp').classList.add('fail'); }, true);
  function addNight(img) {
    const box = img.closest('.lamp'); if (!box || box.querySelector('img.on')) return;
    const src = $('source', box), n = new Image(); n.className = 'on'; n.alt = ''; n.decoding = 'async';
    n.onload = () => requestAnimationFrame(() => n.classList.add('ok'));
    if (!box.closest('.hero') && !box.matches('.main')) n.loading = 'lazy';
    n.sizes = img.sizes; const d = src && matchMedia(src.media).matches ? src.dataset.on : img.dataset.on;
    if (d.includes(' ')) n.srcset = d; else n.src = d;
    if (box.dataset.k) n.style.filter = box.dataset.k; box.append(n);
  }
  const lightAll = () => $$('img[data-on]').forEach(addNight);
  function labels() {
    const on = isOn();
    $$('.sw').forEach(b => {
      b.setAttribute('aria-checked', on); const t = $('em', b); if (!t) return;
      if (b.hasAttribute('data-long')) t.textContent = on ? 'Вимкнути світло' : 'Увімкнути світло';
      if (b.hasAttribute('data-long2')) t.textContent = on ? 'Вимкнути' : 'Увімкнути';
    });
    $('meta[name=theme-color]').content = on ? '#2B2A26' : '#F4EFE1';
  }
  function setLight(on) { if (on) { root.dataset.light = 'on'; lightAll(); } else delete root.dataset.light; store.set('ns-light', on ? 'on' : 'off'); labels(); }
  document.addEventListener('click', e => { if (e.target.closest('.sw')) setLight(!isOn()); });
  $$('.sw').forEach(b => b.addEventListener('pointerenter', () => { const h = $('.hero img[data-on], .main img[data-on]'); if (h) addNight(h); }, { once: true }));
  if (isOn()) lightAll(); labels();

  // прозора шапка лише над першим екраном
  const over = $('.bar.over'), hero = $('.hero');
  if (over && hero) new IntersectionObserver(([x]) => over.classList.toggle('over', x.isIntersecting), { rootMargin: '-76px 0px 0px' }).observe(hero);

  // ---------------------------------------------------------- меню
  const mega = $('#mega'), openers = $$('[aria-controls=mega]');
  const menu = v => { mega.hidden = !v; openers.forEach(b => b.setAttribute('aria-expanded', v)); };
  openers.forEach(b => b.addEventListener('click', () => menu(mega.hidden)));
  document.addEventListener('click', e => { if (!mega.hidden && (!e.target.closest('.bar') || e.target.closest('.mega a'))) menu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !mega.hidden) { menu(false); openers.find(b => b.offsetParent)?.focus(); } });

  // ---------------------------------------------------------- кошик: дані
  let mem = store.get('ns-cart-v1', []); if (!Array.isArray(mem)) mem = [];
  mem = mem.filter(i => NS.p[i.id]?.sizes[i.size] && NS.fin[i.fin] && NS.dim[i.dim] && i.q > 0);
  const count = () => $$('[data-count]').forEach(b => { b.textContent = mem.reduce((s, i) => s + i.q, 0); });
  const save = () => { const ok = store.set('ns-cart-v1', mem); count(); return ok; };
  const price = i => NS.p[i.id].sizes[i.size][3] + NS.dim[i.dim][1];
  count();

  let toastT;
  function toast(text, act) {
    $('.toast')?.remove(); const t = el('div', { className: 'toast' }); t.setAttribute('role', 'status'); t.append(el('span', { textContent: text }), act);
    if ($('.buybar') && getComputedStyle($('.buybar')).display !== 'none') t.style.bottom = '84px';
    document.body.append(t); clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 7000);
  }

  // ---------------------------------------------------------- оздоблення в картках
  document.addEventListener('click', e => {
    const b = e.target.closest('.dots button'); if (!b) return;
    const c = b.closest('.card'), id = c.dataset.id, f = b.dataset.fin, box = $('.lamp', c), img = $('img:not(.on)', box);
    $$('.dots button', c).forEach(x => x.setAttribute('aria-pressed', x === b));
    const set = s => [360, 720].map(w => `img/p-${id}-${f}-${s}-${w}.webp ${w}w`).join(', ');
    box.classList.remove('fail'); img.srcset = set('off'); img.src = `img/p-${id}-${f}-off-720.webp`; img.dataset.on = set('on');
    img.alt = `${NS.type[NS.p[id].type]} «${NS.p[id].name}», ${NS.fin[f][0].toLowerCase()}`;
    $('img.on', box)?.remove(); if (isOn()) addNight(img);
  });

  // ---------------------------------------------------------- розрахунок світла
  const calc = $('#calc');
  if (calc) {
    const what = { 150: 'на столах', 300: 'на стійці', 500: 'на робочому столі', 200: 'на підлозі' }, place = { 150: 'stil', 300: 'bar', 500: 'robota', 200: 'hol' };
    const run = () => {
      const lux = calc.zone.value, a = +$('#area').value, h = +$('#ceil').value;
      $('#area-o').textContent = a + ' м²'; $('#ceil-o').textContent = h.toFixed(1).replace('.', ',') + ' м';
      const util = +calc.wall.value * (1 - Math.max(0, h - 3) * .06), need = Math.round(lux * a / util / 100) * 100;
      $('#lm').textContent = sp(need); $('#lm-t').textContent = `люменів: це ${lux} лк ${what[lux]}`;
      const list = Object.entries(NS.p).filter(([, p]) => p.place.includes(place[lux])).map(([id, p]) => {
        const o = p.sizes.map((s, i) => ({ s, i, n: Math.ceil(need / s[4] * .95) })).filter(x => x.s[2] < h * 100 - 190); if (!o.length) return null;
        const b = o.reduce((m, x) => x.n * x.s[3] < m.n * m.s[3] ? x : m); return { id, p, ...b, cost: b.n * b.s[3] };
      }).filter(Boolean).sort((x, y) => x.cost - y.cost).slice(0, 4);
      $('#recs').replaceChildren(...list.map(x => { const l = el('a', { href: x.id + '.html' }); l.innerHTML = x.p.sil; l.append(el('span', {}, el('b', { textContent: x.p.name }), el('br'), el('span', { className: 'note', textContent: `${x.n} шт., розмір ${x.s[0]}, ${x.s[1]} см` })), el('span', { className: 'price num', textContent: grn(x.cost) })); return l; }));
    };
    calc.addEventListener('input', run); calc.addEventListener('submit', e => e.preventDefault()); run();
  }

  // ---------------------------------------------------------- фільтри каталогу
  const fl = $('#filters');
  if (fl) {
    const list = $('#list'), cards = $$('.card', list), q = $('#q'), max = $('#max'), sort = $('#sort'), groups = ['misce', 'typ', 'mat'];
    const fromHash = () => { const [g, v] = location.hash.slice(1).split('-'); const i = v && document.getElementById(`${g}-${v}`); if (i && fl.contains(i)) { fl.reset(); i.checked = true; } };
    const run = () => {
      const on = Object.fromEntries(groups.map(g => [g, $$(`[name=${g}]:checked`, fl).map(i => i.value)])), t = q.value.trim().toLowerCase(), top = +max.value;
      $('#max-o').textContent = grn(top); let n = 0;
      cards.forEach(c => {
        const d = c.dataset, ok = groups.every(g => !on[g].length || on[g].some(v => d[g].split(' ').includes(v))) && +d.price <= top && (!$('#fast').checked || +d.weeks <= 4) && (!$('#re70').checked || +d.re > 70) && c.textContent.toLowerCase().includes(t);
        c.hidden = !ok; n += ok;
      });
      const s = sort.value.replace('-', ''), dir = sort.value[0] === '-' ? -1 : 1;
      list.append(...[...cards].sort((a, b) => s ? dir * (a.dataset[s] - b.dataset[s]) : 0));
      $('#count').textContent = `${n} ${plural(n, 'модель', 'моделі', 'моделей')}`; $('#empty').hidden = n > 0; list.hidden = !n;
      const chip = (text, off) => { const b = el('button', { type: 'button', textContent: text, onclick: () => { off(); run(); ($('#chips button') || sort).focus(); } }); b.setAttribute('aria-label', `Прибрати фільтр: ${text}`); return b; };
      const ch = $$('input:checked', fl).map(i => chip(i.parentElement.firstChild.nextSibling.textContent.trim(), () => { i.checked = false; }));
      if (t) ch.push(chip(`«${q.value.trim()}»`, () => { q.value = ''; })); if (top < +max.max) ch.push(chip(`до ${grn(top)}`, () => { max.value = max.max; }));
      if (ch.length > 1) ch.push(chip('Скинути все', () => fl.reset())); $('#chips').replaceChildren(...ch);
    };
    fl.addEventListener('input', run); sort.addEventListener('change', run); fl.addEventListener('submit', e => e.preventDefault());
    $('[data-reset]').addEventListener('click', () => { fl.reset(); run(); sort.focus(); });
    const sf = $('.show-f'); sf.addEventListener('click', () => sf.setAttribute('aria-expanded', fl.classList.toggle('open')));
    addEventListener('hashchange', () => { fromHash(); run(); }); fromHash(); run();
  }

  // ---------------------------------------------------------- картка товару
  const buy = $('#buy');
  const dated = d => { const t = new Date(); t.setDate(t.getDate() + d); return [t.getDate(), t.getMonth() + 1].map(x => String(x).padStart(2, '0')).join('.') + '.' + t.getFullYear(); };
  $$('[data-date]').forEach(x => { x.textContent = dated(+x.dataset.date); });
  if (buy) {
    const id = $('[data-product]').dataset.product, p = NS.p[id], gal = $('.gal'), main = $('#main-pic'), img = $('img', main); let view = 'p', qty = 1;
    const O = n => $(`[data-o=${n}]`), sz = () => p.sizes[+buy.size.value];
    function show() {
      const f = buy.fin.value; gal.classList.toggle('plan', view === 'plan'); if (view === 'plan') return draw();
      // деталь знято лише вдень і в основному оздобленні, тому для інших наближаємо загальний кадр
      const base = $$('[name=fin]', buy)[0].value, crop = view === 'd' && (f !== base || isOn());
      const n = view === 's' ? `s-${p.scene}` : view === 'd' && !crop ? `d-${id}-${f}` : `p-${id}-${f}`, w = view === 's' ? 1080 : 720;
      main.classList.toggle('dark', view === 'd' && !crop); main.classList.remove('fail'); main.style.setProperty('--z', crop ? 1 : 0);
      img.src = `img/${n}-off-${w}.webp`; img.dataset.on = `img/${n}-on-${w}.webp`; $('img.on', main)?.remove(); if (isOn() && !(view === 'd' && !crop)) addNight(img);
      $$('img', main).forEach(i => { i.style.transform = crop ? 'scale(1.9)' : ''; });
    }
    function draw() {
      const c = +$('#ceil').value * 100, g = +$('#gap').value, [, w, h] = sz(), T = 75, W = 420, tw = Math.max(90, Math.min(w * 1.15, 260)), y = c - T - g - h, vb = Math.max(...p.sh.match(/-?\d+(\.\d+)?/g).map(Number), 70) > 100 ? 135 : 100;
      const mx = W / 2, bad = y < 8, k = w / 100, col = 'var(--fg)', t = (x, yy, s, a = 'start') => `<text x="${x}" y="${yy}" text-anchor="${a}" style="font-size:${c / 34}px">${s}</text>`;
      $('#draw').innerHTML = `<svg viewBox="-20 -14 ${W + 40} ${c + 30}" fill="none" stroke="${col}" stroke-width="1.4"><path d="M-20 0H${W + 20}M-20 ${c}H${W + 20}" stroke-width="2.4"/><path d="M${mx} 0V${Math.max(y, 0)}"/><g transform="translate(${mx - w / 2} ${Math.max(y, 0)}) scale(${k} ${h / { pavuk: 114, hrebin: 40, resheto: 40, hlek: 102, kish: 74, dzvin: 76, obruch: 68, snip: 125, zhorna: 43, pysanka: 135, yarus: 64, strikha: 58 }[id]})"><path d="${p.sh}" vector-effect="non-scaling-stroke"/></g>
      <path d="M${mx - tw / 2} ${c - T}H${mx + tw / 2}M${mx} ${c - T}V${c}M${mx - 24} ${c}H${mx + 24}" stroke-width="3"/><g transform="translate(${W - 22} ${c - 172})"><circle cx="0" cy="12" r="11"/><path d="M-19 66c0-28 6-38 19-38s19 10 19 38l-4 46h-5l-3 60H-7l-3-60h-5z"/></g>
      <path d="M${mx - w / 2 - 14} ${Math.max(y, 0)}v${h}M${mx + tw / 2 + 12} ${c - T - g}V${c - T}M0 0V${c}" stroke-width=".9" stroke-dasharray="4 4"/><g fill="${col}" stroke="none">${t(mx - w / 2 - 20, Math.max(y, 0) + h / 2, h + ' см', 'end')}${t(mx + tw / 2 + 18, c - T - g / 2, g + ' см')}${t(8, c / 2 + 70, 'стеля ' + String(c / 100).replace('.', ',') + ' м')}${t(mx, Math.max(y, 0) + h + c / 26, w + ' см', 'middle')}</g></svg>`;
      return bad;
    }
    function upd() {
      const s = sz(), dim = NS.dim[buy.dim.value], total = (s[3] + dim[1]) * qty, c = +$('#ceil').value * 100, g = +$('#gap').value, drop = Math.round(c - 75 - g - s[2]), ok = drop >= 8;
      $$('[data-total]').forEach(x => { x.textContent = grn(total); });
      O('fin').textContent = NS.fin[buy.fin.value][0]; O('size').textContent = `${s[0]}, ${s[1]} см`; O('k').textContent = buy.k.value + ' K'; O('dim').textContent = dim[0]; O('drop').textContent = ok ? drop + ' см' : 'завелика для стелі';
      $('#ceil-o').textContent = (c / 100).toFixed(1).replace('.', ',') + ' м'; $('#gap-o').textContent = g + ' см';
      const np = $('#drop-note'); np.textContent = !ok ? 'Світильник не вміщується між стелею і столом. Оберіть менший розмір або зменшіть відстань до столу.' : g < 60 ? 'Нижче 60 см лампа перекриває обличчя людини навпроти.' : g > 100 ? 'Вище 100 см світло ширше, але джерело видно з-за столу.' : 'Від 60 до 100 см: світить на стіл і не заважає розмові.';
      np.style.color = ok ? '' : 'var(--err)';
      $('[data-ship]').textContent = total >= NS.shop.freeFrom ? 'Безкоштовно Новою поштою' : `Нова пошта, від ${grn(NS.shop.npBranch)}`;
      $('[data-s=dim]').textContent = `${s[1]} × ${s[2]} см`; $('[data-s=lm]').textContent = sp(s[4]) + ' лм'; $('[data-s=w]').textContent = s[5] + ' Вт'; $('[data-s=kg]').textContent = `близько ${String((p.kg * (s[1] / p.sizes[1][1]) ** 1.5).toFixed(1)).replace('.', ',')} кг`;
      $('#qty').textContent = qty; const k = buy.k.value; main.dataset.k = k === '2700' ? '' : `url(#k${k})`; const n = $('img.on', main); if (n) n.style.filter = main.dataset.k; draw();
      $('img', $('[data-view=p]')).src = `img/p-${id}-${buy.fin.value}-off-360.webp`;
    }
    const to = v => { view = v; $$('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v)); show(); };
    $$('[data-view]').forEach(b => b.addEventListener('click', () => to(b.dataset.view)));
    buy.addEventListener('input', e => {
      upd(); const n = e.target.name;
      if (n === 'fin') { const t = $('[data-view=p] .lamp'), i = $('img:not(.on)', t); i.removeAttribute('srcset'); i.dataset.on = `img/p-${id}-${buy.fin.value}-on-360.webp`; $('img.on', t)?.remove(); if (isOn()) addNight(i); if (view === 'plan' || view === 's') to('p'); else show(); }
      if (n === 'k') { if (!isOn()) setLight(true); if (view === 'plan') to('p'); }
      if (n === 'ceil' || n === 'gap') to('plan');
    });
    $$('.sw').forEach(b => b.addEventListener('click', () => view === 'd' && setTimeout(show)));
    $$('[data-q]').forEach(b => b.addEventListener('click', () => { qty = Math.min(20, Math.max(1, qty + +b.dataset.q)); upd(); }));
    buy.addEventListener('submit', e => {
      e.preventDefault(); const it = { id, fin: buy.fin.value, size: +buy.size.value, k: +buy.k.value, dim: buy.dim.value, drop: O('drop').textContent, proto: buy.proto.checked, q: qty };
      const key = i => [i.id, i.fin, i.size, i.k, i.dim, i.drop, i.proto].join(), old = mem.find(i => key(i) === key(it)); if (old) old.q = Math.min(20, old.q + qty); else mem.push(it);
      const ok = save(); toast(ok ? `«${p.name}» у кошику` : 'Браузер не зберігає кошик. Вимкніть приватний режим.', el('a', { href: 'cart.html', textContent: 'Відкрити кошик' }));
    });
    upd();
  }

  // ---------------------------------------------------------- відправлення на сервер
  // Без сервера (сайт відкрито з диска або на статичному хостингу) повертає null, і сайт чесно каже, що це прототип.
  async function send(url, body) {
    if (location.protocol === 'file:') return null;
    let r;
    try { r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw new Error('Немає з’єднання з сервером. Перевірте інтернет і спробуйте ще раз.'); }
    if (r.status === 404 || r.status === 405 || r.status === 501) return null;
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'Не вдалося надіслати. Спробуйте ще раз за хвилину.');
    return d;
  }
  const busy = (f, v) => { const b = $('[type=submit]', f); b.disabled = v; };

  // ---------------------------------------------------------- перевірка полів
  const dig = s => s.replace(/\D/g, '');
  const kinds = { tel: v => /^380\d{9}$/.test(dig(v).replace(/^0/, '380')), mail: v => /^\S+@\S+\.\S{2,}$/.test(v), contact: v => /^@\w{4,}$/.test(v) || kinds.tel(v), code: v => [8, 10].includes(dig(v).length) };
  const valid = i => { const v = i.value.trim(), hid = i.closest('[hidden]'); return !!hid || (!v ? !i.required : !i.dataset.kind || kinds[i.dataset.kind](v)); };
  const mark = i => { const ok = valid(i); i.closest('.f').classList.toggle('bad', !ok); i.setAttribute('aria-invalid', !ok); return ok; };
  function form(f, done) {
    if (!f) return; const ins = $$('.f input,.f textarea,.f select', f), key = 'ns-draft-' + f.id;
    try { const d = JSON.parse(sessionStorage.getItem(key) || '{}'); ins.forEach(i => { if (d[i.id]) i.value = d[i.id]; }); } catch { /* чернетка не обов’язкова */ }
    ins.forEach(i => { i.addEventListener('blur', () => i.value && mark(i)); i.addEventListener('input', () => { if (i.closest('.bad')) mark(i); try { sessionStorage.setItem(key, JSON.stringify(Object.fromEntries(ins.map(x => [x.id, x.value])))); } catch { /* */ } }); });
    f.addEventListener('submit', e => { e.preventDefault(); const bad = ins.filter(i => !mark(i)); if (!bad.length) { try { sessionStorage.removeItem(key); } catch { /* */ } } done(bad); });
  }
  form($('#sketch'), async bad => {
    if (bad.length) return bad[0].focus();
    const f = $('#sketch'), err = $('#sketch-err'), val = i => $('#' + i).value.trim(); err.hidden = true; busy(f, true);
    try {
      const res = await send('api/requests', { name: val('s-name'), contact: val('s-contact'), city: val('s-city'), place: val('s-place'), text: val('s-text') });
      if (res) { $('#sketch-title').textContent = `Заявку № ${res.id} прийнято`; $('#sketch-text').textContent = 'Майстер відповість протягом робочого дня й попросить фото залу.'; }
      f.hidden = true; const d = $('#sketch-done'); d.hidden = false; d.focus();
    } catch (e) { err.textContent = e.message; err.hidden = false; } finally { busy(f, false); }
  });
  $('[data-again]')?.addEventListener('click', () => { $('#sketch').reset(); $('#sketch').hidden = false; $('#sketch-done').hidden = true; $('#s-name').focus(); });

  // ---------------------------------------------------------- кошик: сторінка
  const items = $('#items');
  if (items) {
    const order = $('#order'); let sum = 0;
    const draw = () => {
      $('#cart-empty').hidden = !!mem.length; $('#cart-full').hidden = !mem.length; if (!mem.length) { if (isOn()) lightAll(); return; }
      items.replaceChildren(...mem.map((i, n) => {
        const p = NS.p[i.id], s = p.sizes[i.size], a = el('article', { className: 'item' }), box = el('a', { className: 'lamp', href: i.id + '.html' }); box.tabIndex = -1; box.setAttribute('aria-hidden', 'true');
        const im = el('img', { src: `img/p-${i.id}-${i.fin}-off-360.webp`, alt: '', width: 360, height: 450 }); im.dataset.on = `img/p-${i.id}-${i.fin}-on-360.webp`; box.append(im);
        const Q = d => { const b = el('button', { type: 'button', textContent: d < 0 ? '−' : '+', disabled: d > 0 ? i.q >= 20 : i.q <= 1, onclick: () => { i.q += d; save(); draw(); $$('.item')[n]?.querySelectorAll('.qty button')[d < 0 ? 0 : 1].focus(); } }); b.setAttribute('aria-label', (d < 0 ? 'Менше, ' : 'Більше, ') + p.name); return b; };
        const rm = el('button', { type: 'button', className: 'txt', textContent: 'Прибрати', onclick: () => { mem.splice(n, 1); save(); draw(); const u = el('button', { type: 'button', textContent: 'Повернути', onclick: () => { mem.splice(n, 0, i); save(); draw(); $('.toast')?.remove(); } }); toast(`«${p.name}» прибрано`, u); u.focus(); } });
        a.append(box, el('h3', {}, el('a', { href: i.id + '.html', textContent: p.name })), el('span', { className: 'price num', textContent: grn(price(i) * i.q) }),
          el('p', { textContent: `${NS.fin[i.fin][0]}, ${s[1]} × ${s[2]} см, ${i.k} K. ${NS.dim[i.dim][0]}. Підвіс: ${i.drop}.` + (i.proto ? ' Спершу прототип.' : '') }),
          el('div', { className: 'row' }, el('div', { className: 'qty' }, Q(-1), el('output', { textContent: i.q }), Q(1)), rm));
        return a;
      }));
      if (isOn()) lightAll(); total();
    };
    const total = () => {
      const goods = mem.reduce((s, i) => s + price(i) * i.q, 0), sh = { np: NS.shop.npBranch, addr: NS.shop.npAddress, self: 0 }[order.ship.value], cost = goods >= NS.shop.freeFrom ? 0 : sh, w = Math.max(...mem.map(i => NS.p[i.id].weeks)), pr = new Set(mem.filter(i => i.proto).map(i => i.id)).size; sum = goods + cost;
      const row = (a, b, c = '') => [el('dt', { textContent: a, className: c }), el('dd', { textContent: b, className: 'num ' + c })], cnt = mem.reduce((s, i) => s + i.q, 0);
      $('#sum').replaceChildren(...row(`${cnt} ${plural(cnt, 'світильник', 'світильники', 'світильників')}`, grn(goods)), ...row(sh ? 'Доставка' : 'Самовивіз', cost ? grn(cost) : 'безкоштовно'), ...(pr ? row('Прототип', 'входить у ціну') : []), ...row('Буде готово', 'до ' + dated(w * 7 + (pr ? 7 : 0))), ...row('Разом', grn(sum), 'tot'), ...row('У т. ч. ПДВ 20%', grn(sum / 6)), ...row('Перший платіж', grn(sum / 2)));
    };
    const sync = () => { const v = order.ship.value, f = $('#o-addr').closest('.f'); f.hidden = v === 'self'; $('label', f).textContent = v === 'np' ? 'Номер відділення' : 'Вулиця, будинок, під’їзд'; const b = $('.biz', order); b.hidden = !$('#biz').checked; $('#o-code').required = $('#biz').checked; if (mem.length) total(); };
    order.addEventListener('change', sync);
    form(order, async bad => {
      const box = $('#errs'); box.hidden = !bad.length;
      if (bad.length) { box.replaceChildren(`Перевірте ${bad.length} ${plural(bad.length, 'поле', 'поля', 'полів')}: `, ...bad.flatMap((i, n) => [n ? ', ' : '', el('a', { href: '#' + i.id, textContent: $('label', i.closest('.f')).textContent, onclick: e => { e.preventDefault(); i.focus(); } })]), '.'); box.focus(); return; }
      const d = $('#cart-done'), city = $('#o-city').value.trim(), tel = $('#o-tel').value.trim();
      const err = $('#order-err'), val = i => $('#' + i).value.trim(); err.hidden = true; busy(order, true);
      let res;
      try {
        res = await send('api/orders', { items: mem, ship: order.ship.value, mount: $('#mount').checked, customer: { name: val('o-name'), tel, mail: val('o-mail'), city, addr: order.ship.value === 'self' ? '' : val('o-addr'), code: $('#biz').checked ? val('o-code') : '', note: val('o-note') } });
      } catch (e) { err.textContent = e.message; err.hidden = false; return; } finally { busy(order, false); }
      if (res) { sum = res.total; $('#o-state').textContent = 'прийнято'; $('#o-note-done').textContent = 'Оплата й доставка на цьому навчальному сайті не виконуються.'; }
      $('#o-num').textContent = '№ ' + (res ? res.id : String(Date.now()).slice(-5));
      $('#o-text').replaceChildren(el('p', { textContent: `Сума ${grn(sum)}, перший платіж ${grn(sum / 2)} після погодження.` }), el('p', { textContent: `Далі майстер ${res ? 'зателефонує' : 'зателефонував би'} на ${tel}, щоб перевірити розміри й дату доставки (${city}).`, style: 'margin-top:8px' }));
      mem = []; save(); $('#cart-full').hidden = true; d.hidden = false; $('.done', d).focus(); scrollTo(0, 0);
    });
    draw(); sync();
  }
  $$('[data-demo-night]').forEach(d => { d.style.cssText = '--bg:#2B2A26;--fg:#F4EFE1;--soft:#BDB6A3;--line:#4D4A41;--raise:#35332E;--sink:#23221E;--act:#E3C770;--act-fg:#2B2A26;--act-h:#EED98F;--link:#E3C770;--err:#F0A08F;color-scheme:dark'; });
  $$('[data-demo-night]').forEach(d => { const a = d.previousElementSibling; if (a) a.style.cssText = '--bg:#F4EFE1;--fg:#2B2A26;--soft:#5E5A4E;--line:#CFC7B2;--raise:#FBF8EF;--sink:#E9E2CF;--act:#4E6E58;--act-fg:#F4EFE1;--act-h:#3F5B48;--link:#3F5B48;--err:#9A3324;color-scheme:light'; });
})();
