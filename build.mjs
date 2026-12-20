// node src/build.mjs  → готовий статичний сайт у ./site (зображення кладе туди tools/render/post.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FIN, MAT, TYPE, TYPE1, PLACE, MGROUP, MASTER, PRODUCTS, CITY, FAQ, DIM, PROTO, SHOP, grn } from './data.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, 'site');
fs.mkdirSync(path.join(out, 'img'), { recursive: true });
fs.cpSync(path.join(root, 'src/assets'), out, { recursive: true });

const P = id => PRODUCTS.find(p => p.id === id);
// приховані моделі не потрапляють ні в каталог, ні в меню, а їхні сторінки прибираються
const SHOWN = PRODUCTS.filter(p => !p.hidden), shown = id => SHOWN.some(p => p.id === id);
for (const p of PRODUCTS) if (p.hidden) fs.rmSync(path.join(out, p.id + '.html'), { force: true });
const count = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'модель' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? 'моделі' : 'моделей'}`;
const maxPrice = Math.max(40000, ...SHOWN.map(p => Math.ceil(p.sizes[0][3] / 1000) * 1000));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const num = n => String(n).replace('.', ',');
const weeks = n => `${n} ${n < 5 ? 'тижні' : 'тижнів'}`;
const sil = p => `<svg class="sil" viewBox="0 0 100 ${Math.max(...p.sh.match(/-?\d+(\.\d+)?/g).map(Number), 70) > 100 ? 135 : 100}" aria-hidden="true"><path d="${p.sh}"/></svg>`;

/** Пара «вимкнено / увімкнено». Нічний кадр завантажується лише тоді, коли світло ввімкнули. */
function lamp(name, widths, alt, { sizes = '100vw', eager = false, cls = '', w = 720, h = 900, attr = '' } = {}) {
  const set = s => widths.map(x => `img/${name}-${s}-${x}.webp ${x}w`).join(', '), big = widths.at(-1);
  return `<span class="lamp ${cls}" ${attr}><img src="img/${name}-off-${big}.webp" srcset="${set('off')}" sizes="${sizes}" width="${w}" height="${h}" alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" data-on="${set('on')}"></span>`;
}
const pic = (p, f, o = {}) => lamp(`p-${p.id}-${f}`, [360, 720], `${TYPE1[p.type]} «${p.name}», ${FIN[f][0].toLowerCase()}`, o);

const card = (p, { big = false, sizes = '(max-width:860px) 46vw, 24vw' } = {}) => `<li class="card${big ? ' big' : ''}" data-id="${p.id}" data-typ="${p.type}" data-misce="${p.place.join(' ')}" data-mat="${p.mg}" data-price="${p.sizes[0][3]}" data-weeks="${p.weeks}" data-re="${p.re}">
${pic(p, p.fin[0], { sizes: big ? '(max-width:860px) 94vw, 48vw' : sizes })}
<h3><a href="${p.id}.html">${p.name}</a></h3>
<div class="meta"><span>${TYPE1[p.type]}, ${p.sizes[0][1]}–${p.sizes[2][1]} см</span><span class="price">від ${grn(p.sizes[0][3])}</span></div>
<div class="dots" role="group" aria-label="Оздоблення">${p.fin.map((f, i) => `<button type="button" data-fin="${f}" aria-pressed="${!i}" aria-label="${FIN[f][0]}" title="${FIN[f][0]}"><span style="--c:${FIN[f][1]}"></span></button>`).join('')}</div></li>`;

const sw = (label = 'Світло', id = '') => `<button class="sw" type="button" role="switch" aria-checked="false" ${id}><i></i><em style="font-style:normal" data-t="${label}">${label}</em></button>`;

const header = (cur, over) => `<a class="skip" href="#main">До вмісту</a>
<header class="bar${over ? ' over' : ''}"><div>
<nav aria-label="Головна навігація"><button class="burger" type="button" aria-expanded="false" aria-controls="mega">Меню</button><button class="cat-b" type="button" aria-expanded="false" aria-controls="mega"${cur === 'cat' ? ' aria-current="true"' : ''}>Каталог</button><a href="index.html#eskiz">На замовлення</a><a href="index.html#prototyp">Прототип</a><a href="index.html#materialy">Матеріали</a><a href="index.html#dostavka">Доставка</a></nav>
<a class="logo" href="index.html" aria-label="Night Switch, на головну">Night Switch</a>
<div class="end">${sw()}<a class="cart" href="cart.html"${cur === 'cart' ? ' aria-current="page"' : ''}>Кошик<b data-count aria-live="polite">0</b></a></div></div>
<div class="mega" id="mega" hidden>
<div><p>За типом</p>${Object.entries(TYPE).map(([k, v]) => `<a href="catalog.html#typ-${k}">${v}</a>`).join('')}<a href="catalog.html">Усі моделі (${SHOWN.length})</a></div>
<div><p>За місцем</p>${Object.entries(PLACE).map(([k, v]) => `<a href="catalog.html#misce-${k}">${v}</a>`).join('')}</div>
<div class="only-m"><p>Майстерня</p><a href="index.html#eskiz">На замовлення</a><a href="index.html#prototyp">Прототип</a><a href="index.html#materialy">Матеріали</a><a href="index.html#dostavka">Доставка</a></div>
<div class="forms">${SHOWN.map(p => `<a href="${p.id}.html">${sil(p)}${p.name}</a>`).join('')}</div></div>
</header>`;

const footer = `<footer><div class="wrap"><div class="cols">
<div><p class="logo">Night Switch</p><p>Майстерня люстр на замовлення, Харків.<br>Відповідаємо ${esc(SHOP.hours)}.</p></div>
<div><h2>Каталог</h2><ul>${Object.entries(TYPE).map(([k, v]) => `<li><a href="catalog.html#typ-${k}">${v}</a></li>`).join('')}</ul></div>
<div><h2>Покупцям</h2><ul><li><a href="index.html#dostavka">Доставка і монтаж</a></li><li><a href="index.html#pytannia">Питання</a></li><li><a href="index.html#materialy">Матеріали</a></li><li><a href="ui-kit.html">UI-кіт</a></li></ul></div>
<div><h2>Зв’язок</h2><ul><li>${esc(SHOP.phone)}</li><li>Telegram: канал Night Switch</li><li>Instagram: роботи й процес</li><li>Також на Rozetka і Prom.ua</li></ul></div></div>
<p class="concept">Навчальний концепт за вигаданим брифом. Люстри на зображеннях змодельовано, ціни, імена й показники умовні, замовлення не виконуються й не оплачуються.</p></div></footer>`;

function page(file, title, desc, body, { cur = '', over = false, cls = '', after = '' } = {}) {
  fs.writeFileSync(path.join(out, file), `<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<meta name="description" content="${esc(desc)}">
<meta name="claude:search" content="${esc(desc)} Інтернет-магазин люстр ручної роботи Night Switch: вимикач у шапці вмикає світло на всіх зображеннях і переводить сайт у нічну тему.">
<meta name="theme-color" content="#F4EFE1">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="preload" href="fonts/literata-cyrillic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="app.css">
<script>try{if(localStorage.getItem('ns-light')==='on')document.documentElement.dataset.light='on'}catch(e){}</script>
</head>
<body class="${cls}">
${header(cur, over)}
<main id="main">
${body}
</main>
${footer}
${after}<script src="data.js" defer></script>
<script src="app.js" defer></script>
</body>
</html>
`);
}

const field = (id, label, input, { hint = '', er = '', cls = '' } = {}) => `<div class="f ${cls}"><label for="${id}">${label}</label>${input.replace('<', '<').replace(/^<(\w+)/, `<$1 id="${id}" name="${id}" aria-describedby="${id}-h"`)}<span id="${id}-h">${hint ? `<span class="hint">${hint}</span>` : ''}<span class="er">${er}</span></span></div>`;
const seg = (name, legend, opts, sel = 0) => `<fieldset><legend>${legend}</legend><div class="seg">${opts.map(([v, t], i) => `<label><input type="radio" name="${name}" value="${v}" id="${name}-${v}"${i === sel ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`;

// ================================================================== головна
const heroPic = `<span class="lamp"><picture><source media="(max-width:860px)" srcset="img/s-herom-off-760.webp" data-on="img/s-herom-on-760.webp"><img src="img/s-hero-off-2000.webp" srcset="img/s-hero-off-1000.webp 1000w, img/s-hero-off-2000.webp 2000w" sizes="100vw" width="2000" height="1126" alt="Зал кав’ярні: люстра «Павук» із латунних трубок над круглим столом" fetchpriority="high" data-on="img/s-hero-on-1000.webp 1000w, img/s-hero-on-2000.webp 2000w"></picture></span>`;
const STEPS = [
  ['Ескіз', '3 дні', 'Надсилаєте фото залу й розміри. Отримуєте малюнок у масштабі та ціну. Безкоштовно.'],
  ['Зразки матеріалів', '2 дні', 'Привозимо або надсилаємо шість пластин. Дивитеся на них при своєму світлі й обираєте оздоблення.'],
  ['Прототип у вашому залі', '7 днів', 'Каркас у повний розмір із тими самими лампами. Вмикаємо ввечері, коли зал працює. Можна змінити розмір, висоту й температуру світла.', 1],
  ['Виготовлення', '3–6 тижнів', 'Починаємо після вашого «так». Щоп’ятниці надсилаємо фото з майстерні.'],
  ['Монтаж', '1 день', 'Приїжджаємо до відкриття або після закриття. Забираємо пакування і прототип.'],
];
const ROOMS = [
  ['bar', 'hrebin', 'Бар із довгою стійкою', 'Світло потрібне на стільниці, а не в очах гостей. Трубки закінчуються на 85 см вище за стійку.', [['Площа', '34 м²'], ['На стійці', '310 лк'], ['Світло', '2700 K']]],
  ['studio', 'resheto', 'Стіл дизайн-студії', 'На столі ноутбуки та друк, тому бліки заважають найбільше. Сітка ховає джерело під будь-яким кутом.', [['Площа', '22 м²'], ['На столі', '520 лк'], ['Світло', '4000 K']]],
  ['table', 'hlek', 'Столик біля вікна', 'Три плафони на різній висоті збирають погляд над одним столом і не перекривають вікно.', [['Площа', '12 м²'], ['На столі', '160 лк'], ['Світло', '2700 K']]],
];
const matRow = k => { const m = MAT[k]; return `<tr><td><span class="m"><img src="img/m-${m.img}-320.webp" width="72" height="72" loading="lazy" alt="">${m.n}</span></td><td data-l="Звідки">${m.from}</td><td data-l="Вторинне"><span><span class="num">${m.v}%</span><span class="share" style="--v:${m.v}%"><i></i></span></span></td><td data-l="Після служби">${m.after}</td><td data-l="Обмеження" class="soft">${m.no}</td></tr>`; };
const sample = P('pavuk');

const home = ['pavuk', 'kish', 'yarus', 'dzvin', 'obruch', 'pysanka', 'zhorna', 'snip', 'strikha'].filter(shown).map(P), rest = SHOWN.filter(p => !home.includes(p));
page('index.html', 'Night Switch: люстри на замовлення', 'Харківська майстерня люстр для кав’ярень і студій. Показуємо зразки матеріалів і вмикаємо прототип у вашому залі ще до виготовлення.', `
<section class="hero">${heroPic}
<div class="in"><h1>Люстра, якої немає в каталогах</h1>
<p>Робимо світильники на замовлення для кав’ярень і студій. Прототип вмикаємо у вашому залі ще до виготовлення.</p>
<div class="go"><a class="btn" href="#eskiz">Замовити ескіз</a><a class="btn line" href="catalog.html">Дивитися каталог</a></div>
${sw('Увімкнути світло', 'data-long')}</div></section>

<section id="formy"><div class="wrap">
<div class="head"><h2>${SHOWN.length === 12 ? 'Дванадцять форм' : 'Форми'}, з яких ми починаємо</h2><p>Кожну можна замовити як є або змінити розмір, метал, деревину й висоту підвісу. Увімкніть світло, щоб побачити їх увечері.</p></div>
<ul class="grid">${home.map((p, i) => card(p, { big: !i })).join('')}</ul>
<div class="more"><p>${rest.length ? `У каталозі ще ${rest.map(p => `«${p.name}»`).join(', ')}.` : 'Фільтри в каталозі допоможуть обрати за місцем і ціною.'}</p><a class="btn" href="catalog.html">Увесь каталог</a></div>
</div></section>

<section class="calc" id="rozrakhunok"><div class="wrap two">
<form id="calc" novalidate><h2>Скільки світла потрібно вашому залу</h2>
${seg('zone', 'Що там відбувається', [['150', 'Столики кав’ярні'], ['300', 'Барна стійка'], ['500', 'Робота за столом'], ['200', 'Вхід і хол']])}
<div class="rng"><label for="area">Площа зони</label><output for="area" id="area-o">24 м²</output><input type="range" id="area" min="4" max="120" step="2" value="24"></div>
<div class="rng"><label for="ceil">Висота стелі</label><output for="ceil" id="ceil-o">3,2 м</output><input type="range" id="ceil" min="2.4" max="6" step="0.1" value="3.2"></div>
${seg('wall', 'Стіни', [['0.5', 'Світлі'], ['0.4', 'Темні']])}</form>
<div class="res"><div><output class="big num" id="lm">7 200</output><p id="lm-t">люменів: це 150 лк на столах</p></div>
<h3>Чим це освітити</h3><div class="recs" id="recs"></div>
<p class="note">Попередній розрахунок за середньою освітленістю, із запасом на старіння ламп. Точний робимо разом з ескізом.</p></div>
</div></section>

<section id="prototyp"><div class="wrap">
<div class="head"><h2>Спершу вмикаємо, потім виготовляємо</h2><p>Фото не показує, як світло лягає на ваш стіл. Тому до початку роботи ви тримаєте матеріали в руках і бачите прототип увімкненим.</p></div>
<div class="proto"><figure>${lamp('s-bench', [540, 1080], 'Верстак майстерні: зразки матеріалів і прототип люстри на підвісі', { sizes: '(max-width:860px) 94vw, 56vw', w: 1080, h: 810 })}<figcaption>Верстак перед виїздом: шість зразків, плафон і каркас-прототип. Вимикач у шапці працює і тут.</figcaption></figure>
<div><ol class="steps">${STEPS.map(s => `<li${s[3] ? ' class="key"' : ''}><h3>${s[0]}</h3><span>${s[1]}</span><p>${s[2]}</p></li>`).join('')}</ol>
<p style="margin-top:20px">Прототип коштує <span class="num">${grn(PROTO)}</span>. Якщо замовляєте люстру, ця сума входить у її ціну.</p></div></div>
</div></section>

<section id="materialy"><div class="wrap">
<div class="head"><h2>З чого зроблено і чого ми ще не вміємо</h2><p>Ми перейшли на матеріали, що переробляються. Не все вдалося, тому поруч із часткою вторинної сировини пишемо й обмеження.</p></div>
<table class="mats stack"><thead><tr><th>Матеріал</th><th>Звідки беремо</th><th>Вторинне</th><th>Що буде після служби</th><th>Обмеження</th></tr></thead><tbody>${['alu', 'brass', 'glass', 'paper', 'linen', 'ash'].map(matRow).join('')}</tbody></table>
<div class="not"><h3 style="font-size:26px;line-height:1.25">Що поки лишається новим</h3><ul>
<li><b>LED-модулі та драйвери</b>Купуємо нові. Коли відслужать, забираємо назад і здаємо на утилізацію електроніки.</li>
<li><b>Кабель</b>ПВХ-ізоляція, переробити її ми не можемо. Надлишок довжини лишаємо в ковпаку, щоб не різати.</li>
<li><b>Сталевий підвіс</b>Первинна сталь. За навантаження над головами людей не беремо невідомий брухт.</li>
<li><b>Докази</b>Частки рахуємо за накладними постачальників. Незалежного сертифіката в нас немає.</li></ul></div>
</div></section>

<section id="zaly"><div class="wrap">
<div class="head"><h2>Три зали й три різні задачі</h2><p>Типові приміщення, для яких найчастіше потрібне окреме світло, і як ми його будуємо.</p></div>
<ul class="rooms">${ROOMS.filter(r => shown(r[1])).map(([s, id, t, d, dl]) => `<li>${lamp('s-' + s, [540, 1080], `${t}: світильник «${P(id).name}»`, { sizes: '(max-width:860px) 94vw, 32vw', w: 1080, h: 1350 })}<h3>${t}</h3><p>${d}</p><dl>${dl.map(x => `<dt>${x[0]}</dt><dd>${x[1]}</dd>`).join('')}<dt>Модель</dt><dd><a href="${id}.html">«${P(id).name}»</a></dd></dl></li>`).join('')}</ul>
</div></section>

<section id="maistry"><div class="wrap pass">
<div class="plate" role="img" aria-label="Зразок латунної таблички з паспортом виробу"><b>Павук № 214</b><dl><dt>Зібрала</dt><dd>${MASTER.marta[0]}</dd><dt>Скло</dt><dd>${MASTER.inna[0]}</dd><dt>Дата</dt><dd>28.11.2026</dd><dt>Маса</dt><dd>${num(sample.kg)} кг, з них ${sample.re}% вторинної сировини</dd><dt>Розбирання</dt><dd>18 гвинтів М3, ключ у ковпаку</dd></dl></div>
<div><h2>На кожній люстрі є ім’я того, хто її зробив</h2><p style="margin-top:16px">Латунна табличка захована в стельовому ковпаку. За номером піднімаємо креслення й робимо запасну деталь, навіть якщо модель уже зняли.</p>
<ul class="who">${Object.values(MASTER).map(m => `<li><div><b>${m[0]}</b><span class="note">${m[1]}</span></div><p>${m[2]}</p></li>`).join('')}</ul></div>
</div></section>

<section id="dostavka" style="padding-top:0"><div class="wrap">
<div class="head"><h2>Доставка по всій Україні</h2><p>Люстра їде в дерев’яному ящику, закріплена за каркас. Якщо щось пошкодять у дорозі, переробляємо за свій рахунок.</p></div>
<div class="proto"><table class="stack"><thead><tr><th>Місто</th><th>У дорозі</th><th>Хто монтує</th><th>Монтаж</th></tr></thead><tbody>${CITY.map(c => `<tr><td>${esc(c[0])}</td><td data-l="У дорозі">${esc(c[1])}</td><td data-l="Хто монтує">${esc(c[2])}</td><td data-l="Монтаж"><span>${esc(c[3])}</span></td></tr>`).join('')}</tbody></table>
<div class="facts"><div><h3>Перевізник</h3><p>Нова пошта: ${grn(SHOP.npBranch)} у відділення, ${grn(SHOP.npAddress)} на адресу. Від ${grn(SHOP.freeFrom)} доставка безкоштовна.</p></div><div><h3>Графік</h3><p>Відправляємо щодня з понеділка до п’ятниці. Дату монтажу погоджуємо за тиждень.</p></div><div><h3>Гарантія</h3><p>Три роки на світло, п’ять на корпус. Запасні частини тримаємо десять років.</p></div><div><h3>Підтримка</h3><p>Telegram або телефон, ${esc(SHOP.hours)}. Відповідає майстер, а не бот.</p></div></div></div>
</div></section>

<section class="sketch" id="eskiz"><div class="wrap two">
<div><h2>Розкажіть про зал, ми намалюємо люстру</h2><p style="margin-top:16px">Вистачить трьох відповідей. Ескіз у масштабі й ціну надішлемо за три робочі дні, безкоштовно.</p>
<p style="margin-top:16px" class="soft">Фото залу попросимо в повідомленні, коли відповімо. Найкраще зробити два: вдень і ввечері.</p></div>
<div><form id="sketch" novalidate>
${field('s-name', 'Як до вас звертатися', '<input autocomplete="name" required>', { er: 'Напишіть ім’я, щоб ми знали, до кого звертатися.' })}
${field('s-contact', 'Телефон або Telegram', '<input autocomplete="tel" required data-kind="contact">', { hint: '+380… або @нікнейм', er: 'Введіть номер у форматі +380 67 123 45 67 або нік, що починається з @.' })}
${field('s-city', 'Місто', '<input autocomplete="address-level2" required>', { er: 'Вкажіть місто, від нього залежить монтаж.' })}
${field('s-place', 'Приміщення', `<select><option>Кав’ярня або ресторан</option><option>Студія чи офіс</option><option>Магазин або шоурум</option><option>Житло</option></select>`)}
${field('s-text', 'Що важливо врахувати', '<textarea rows="4"></textarea>', { hint: 'Розміри, висота стелі, модель з каталогу, дата відкриття', cls: 'full' })}
<div class="full"><p class="alert" id="sketch-err" role="alert" hidden style="margin-bottom:12px"></p><button class="btn" type="submit">Замовити ескіз</button></div></form>
<div class="done" id="sketch-done" tabindex="-1" hidden><h3 id="sketch-title">Заявку заповнено</h3><p id="sketch-text">Далі майстер відповів би вам протягом робочого дня й попросив фото залу. Це прототип сайту, тому дані нікуди не надіслано.</p><button class="txt" type="button" data-again>Заповнити ще одну</button></div></div>
</div></section>

<section id="pytannia"><div class="wrap two"><h2>Питання, які ставлять до замовлення</h2><div class="faq">${FAQ.map(q => `<details><summary>${esc(q[0])}</summary><p>${esc(q[1]).replaceAll('{прототип}', grn(PROTO))}</p></details>`).join('')}</div></div></section>`, { over: true });

// ================================================================== каталог
const cnt = (a, k) => SHOWN.filter(p => [].concat(p[a]).includes(k)).length;
const group = (n, legend, o, a) => `<fieldset><legend>${legend}</legend>${Object.entries(o).map(([k, v]) => `<label class="ck"><input type="checkbox" name="${n}" value="${k}" id="${n}-${k}">${v}<small>${cnt(a, k)}</small></label>`).join('')}</fieldset>`;
page('catalog.html', 'Каталог люстр і світильників, Night Switch', 'Моделі люстр, підвісів, лінійних світильників і кластерів. Фільтри за місцем, матеріалом, ціною, терміном і часткою вторинної сировини.', `
<section class="page"><div class="wrap"><nav class="crumbs" aria-label="Шлях"><a href="index.html">Головна</a><span>Каталог</span></nav>
<div class="head"><h1>Каталог</h1><p>Усі моделі робимо під замовлення. Ціна вказана за найменший розмір, з ПДВ. Оздоблення можна перемкнути просто в картці.</p></div>
<div class="cat"><form class="filters" id="filters">
<div class="f"><label for="q">Пошук за назвою</label><input type="search" id="q" autocomplete="off"></div>
${group('misce', 'Місце', PLACE, 'place')}${group('typ', 'Тип', TYPE, 'type')}${group('mat', 'Основний матеріал', MGROUP, 'mg')}
<div class="rng"><label for="max">Ціна до</label><output id="max-o" for="max">${grn(maxPrice)}</output><input type="range" id="max" min="8000" max="${maxPrice}" step="1000" value="${maxPrice}"></div>
<fieldset><legend>Умови</legend><label class="ck"><input type="checkbox" id="fast" name="fast" value="1">Готова за 4 тижні або швидше</label><label class="ck"><input type="checkbox" id="re70" name="re70" value="1">Понад 70% вторинної сировини</label></fieldset></form>
<div><div class="tools"><output id="count">${count(SHOWN.length)}</output><button class="btn line show-f" type="button" aria-expanded="false" aria-controls="filters">Фільтри</button><div class="f"><label for="sort">Спершу</label><select id="sort"><option value="">у порядку каталогу</option><option value="price">дешевші</option><option value="-price">дорожчі</option><option value="weeks">швидші у виготовленні</option><option value="-re">більше вторинного</option></select></div></div>
<div class="chips" id="chips"></div>
<ul class="grid" id="list">${SHOWN.map(p => card(p, { sizes: '(max-width:860px) 46vw, 27vw' })).join('')}</ul>
<div class="empty" id="empty" hidden><h2>Готової моделі під ці умови немає</h2><p>Саме для цього ми й працюємо. Опишіть зал, і ми намалюємо люстру під нього. Або приберіть частину фільтрів.</p><div class="go"><a class="btn" href="index.html#eskiz">Замовити ескіз</a><button class="btn line" type="button" data-reset>Скинути фільтри</button></div></div></div></div>
</div></section>`, { cur: 'cat' });

// ================================================================== картки товару
const K = [[2700, 'Вечірнє', 'Кав’ярня, ресторан, дім'], [3000, 'Тепле', 'Бар, вітрина, рецепція'], [4000, 'Нейтральне', 'Робота з кольором і папером']];
for (const p of SHOWN) {
  const f0 = p.fin[0], M = p.sizes[1], mine = MASTER[p.who], ship = p.sizes[1][3] >= SHOP.freeFrom;
  const same = SHOWN.filter(x => x !== p).map(x => [x, x.place.filter(y => p.place.includes(y)).length + (x.type === p.type) + (x.mg === p.mg) * .5]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]);
  const thumb = (v, label, inner, on) => `<button type="button" data-view="${v}" aria-pressed="${!!on}" aria-label="${label}">${inner}</button>`;
  page(`${p.id}.html`, `«${p.name}»: ${TYPE1[p.type].toLowerCase()}, Night Switch`, `${TYPE1[p.type]} «${p.name}» на замовлення. ${p.lead} Від ${grn(p.sizes[0][3]).replace(/\u00a0/g, ' ')} з ПДВ, термін ${weeks(p.weeks)}.`, `
<section class="page"><div class="wrap"><nav class="crumbs" aria-label="Шлях"><a href="index.html">Головна</a><a href="catalog.html">Каталог</a><a href="catalog.html#typ-${p.type}">${TYPE[p.type]}</a><span>${p.name}</span></nav>
<div class="pdp" data-product="${p.id}">
<div class="gal"><div class="thumbs">${thumb('p', 'Загальний вигляд', lamp(`p-${p.id}-${f0}`, [360], '', { sizes: '84px' }), 1)}${thumb('d', 'Деталь зблизька', `<span class="lamp dark"><img src="img/d-${p.id}-${f0}-off-720.webp" width="720" height="900" loading="lazy" alt=""></span>`)}${p.scene ? thumb('s', 'В інтер’єрі', lamp('s-' + p.scene, [540], '', { sizes: '84px', w: 1080, h: 1350 })) : ''}${thumb('plan', 'Креслення в масштабі', '<span class="pico">Розміри</span>')}</div>
<div class="main lamp" id="main-pic"><img src="img/p-${p.id}-${f0}-off-720.webp" width="720" height="900" alt="${TYPE1[p.type]} «${p.name}», ${FIN[f0][0].toLowerCase()}" fetchpriority="high" data-on="img/p-${p.id}-${f0}-on-720.webp">${sw('Увімкнути', 'data-long2')}</div>
<div class="draw" id="draw" role="img" aria-label="Креслення світильника над столом у масштабі"></div></div>
<form class="buy" id="buy"><h1>${p.name}</h1><div class="top"><span class="note" style="font-size:16px">${TYPE1[p.type]} на замовлення</span><span class="price num" data-total>${grn(M[3])}</span></div>
<p class="lead">${p.lead}</p>
<div class="cfg">
<details open><summary>Оздоблення<output data-o="fin">${FIN[f0][0]}</output></summary><div class="b fins">${p.fin.map((f, i) => `<label><input type="radio" name="fin" value="${f}" id="fin-${f}"${i ? '' : ' checked'}><span style="--c:${FIN[f][1]}"></span>${FIN[f][0]}</label>`).join('')}</div></details>
<details open><summary>Розмір<output data-o="size">${M[0]}, ${M[1]} см</output></summary><div class="b opts">${p.sizes.map((s, i) => `<label><input type="radio" name="size" value="${i}" id="size-${s[0]}"${i === 1 ? ' checked' : ''}><span>${s[0]}, ${s[1]} × ${s[2]} см</span><span class="num">${grn(s[3])}</span><small>${grn(s[4]).replace('грн', 'лм')}, ${s[5]} Вт</small></label>`).join('')}</div></details>
<details><summary>Температура світла<output data-o="k">2700 K</output></summary><div class="b opts">${K.map((k, i) => `<label><input type="radio" name="k" value="${k[0]}" id="k-${k[0]}"${i ? '' : ' checked'}><span>${k[1]}</span><span class="num">${k[0]} K</span><small>${k[2]}</small></label>`).join('')}</div></details>
<details><summary>Висота підвісу<output data-o="drop"></output></summary><div class="b"><div class="rng"><label for="ceil">Висота вашої стелі</label><output id="ceil-o" for="ceil">3,2 м</output><input type="range" id="ceil" name="ceil" min="2.4" max="6" step="0.1" value="3.2"></div><div class="rng"><label for="gap">Від столу до низу світильника</label><output id="gap-o" for="gap">75 см</output><input type="range" id="gap" name="gap" min="50" max="140" step="5" value="75"></div><p class="note" id="drop-note"></p></div></details>
<details><summary>Керування<output data-o="dim">${DIM.none[0]}</output></summary><div class="b opts">${Object.entries(DIM).map(([k, v], i) => `<label><input type="radio" name="dim" value="${k}" id="dim-${k}"${i ? '' : ' checked'}><span>${v[0]}</span><span class="num">${v[1] ? '+' + grn(v[1]) : 'у ціні'}</span></label>`).join('')}</div></details></div>
<label class="ck" style="margin-top:14px"><input type="checkbox" name="proto" id="proto" value="1"><span>Спершу привезти прототип, ${grn(PROTO)}. Сума входить у ціну люстри.</span></label>
<div class="buyrow"><div class="qty"><button type="button" data-q="-1" aria-label="Менше">−</button><output id="qty" aria-label="Кількість">1</output><button type="button" data-q="1" aria-label="Більше">+</button></div><button class="btn" type="submit">Додати в кошик</button></div>
<dl class="ship"><dt>Виготовлення</dt><dd>${weeks(p.weeks)}, відправимо до <span data-date="${p.weeks * 7}"></span></dd><dt>Доставка</dt><dd data-ship>${ship ? 'Безкоштовно Новою поштою' : `Нова пошта, від ${grn(SHOP.npBranch)}`}</dd><dt>Майстер</dt><dd>${mine[0]}</dd><dt>Гарантія</dt><dd>3 роки на світло, 5 на корпус</dd></dl></form></div>
</div></section>
<section class="root"><div class="wrap two"><div><h2>Звідки форма</h2><p style="margin-top:18px">${p.root}</p></div>${sil(p)}</div></section>
<section><div class="wrap spec"><div><h2 style="margin-bottom:20px">Характеристики</h2><table><tbody>
<tr><th scope="row">Ширина × висота</th><td data-s="dim"></td></tr><tr><th scope="row">Світловий потік</th><td data-s="lm"></td></tr><tr><th scope="row">Потужність</th><td data-s="w"></td></tr>
<tr><th scope="row">Передача кольору</th><td>CRI 95</td></tr><tr><th scope="row">Живлення</th><td>180–250 В, 50 Гц</td></tr><tr><th scope="row">Захист</th><td>IP20, для сухих приміщень</td></tr><tr><th scope="row">Маса</th><td data-s="kg"></td></tr><tr><th scope="row">Кріплення</th><td>${p.kg > 4 ? 'Анкер М8 у бетон або закладна' : 'Гачок або анкер М6'}</td></tr></tbody></table></div>
<div class="comp"><h2 style="margin-bottom:20px">Склад за масою</h2><table class="stack"><thead><tr><th>Деталь</th><th>Матеріал</th><th>Маса</th><th>Вторинне</th></tr></thead><tbody>${p.parts.map(x => `<tr><td>${x[0]}</td><td data-l="Матеріал">${MAT[x[1]].n}</td><td data-l="Маса" class="num">${num(x[2])} кг</td><td data-l="Вторинне"><span><span class="num">${MAT[x[1]].v}%</span><span class="share" style="--v:${MAT[x[1]].v}%"><i></i></span></span></td></tr>`).join('')}</tbody></table>
<p style="margin-top:18px">Разом ${num(p.kg)} кг у розмірі M, з них <b>${p.re}% вторинної сировини</b>. Світло, кабель і підвіс нові. <a href="index.html#materialy">Чому так</a></p></div></div></section>
<section style="padding-top:0"><div class="wrap"><h2 style="margin-bottom:28px">Також для таких місць</h2><ul class="grid">${same.map(x => card(x)).join('')}</ul></div></section>`, {
    cur: 'cat', after: `<div class="buybar"><span class="price num" data-total>${grn(M[3])}</span><button class="btn" type="submit" form="buy">Додати в кошик</button></div>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="k3000"><feColorMatrix values="1 0 0 0 0 0 1.12 0 0 0 0 0 1.42 0 0 0 0 0 1 0"/></filter><filter id="k4000"><feColorMatrix values=".96 0 0 0 0 0 1.16 0 0 0 0 0 1.75 0 0 0 0 0 1 0"/></filter></svg>\n`,
  });
}

// ================================================================== кошик
page('cart.html', 'Кошик, Night Switch', 'Ваше замовлення: світильники з обраними параметрами, доставка, монтаж і передоплата.', `
<section class="page"><div class="wrap"><nav class="crumbs" aria-label="Шлях"><a href="index.html">Головна</a><span>Кошик</span></nav>
<noscript><p class="alert">Для кошика потрібен JavaScript. Замовити можна й телефоном: ${esc(SHOP.phone)}.</p></noscript>
<div id="cart-empty" hidden><div class="empty-room"><div><h1>У кошику ще темно</h1><p>Оберіть світильник, і він з’явиться тут разом із розміром, оздобленням і терміном виготовлення.</p><a class="btn" href="catalog.html">Перейти в каталог</a><a href="index.html#eskiz">Або замовити ескіз</a></div>${lamp('p-dzvin-zel', [360, 720], 'Підвіс «Дзвін»', { sizes: '(max-width:860px) 100vw, 50vw' })}</div></div>
<div id="cart-full" hidden><h1 style="margin:6px 0 28px">Кошик</h1><div class="cartgrid"><div><div id="items"></div>
<div class="check"><h2>Оформлення</h2><div class="alert" id="errs" tabindex="-1" role="alert" hidden style="margin-top:20px"></div><form id="order" novalidate>
${field('o-name', 'Ім’я та прізвище', '<input autocomplete="name" required>', { er: 'Вкажіть ім’я та прізвище отримувача.' })}
${field('o-tel', 'Телефон', '<input type="tel" inputmode="tel" autocomplete="tel" required data-kind="tel">', { hint: '+380 67 123 45 67', er: 'У номері має бути 12 цифр: +380 і ще дев’ять.' })}
${field('o-mail', 'Електронна пошта', '<input type="email" autocomplete="email" required data-kind="mail">', { hint: 'Надішлемо рахунок і креслення', er: 'Перевірте адресу: потрібні знак @ і домен, наприклад name@ukr.net.' })}
${field('o-city', 'Місто або громада', '<input autocomplete="address-level2" required>', { er: 'Вкажіть, куди доставити.' })}
<div class="full">${seg('ship', 'Доставка', [['np', 'У відділення Нової пошти'], ['addr', 'На адресу'], ['self', 'Заберу з майстерні в Харкові']])}</div>
${field('o-addr', 'Номер відділення', '<input required>', { er: 'Вкажіть номер відділення або адресу.', cls: 'full' })}
<label class="ck full"><input type="checkbox" id="mount" name="mount"><span>Потрібен монтаж. Вартість залежить від міста, назвемо після дзвінка.</span></label>
<label class="ck full"><input type="checkbox" id="biz" name="biz"><span>Рахунок для ФОП або ТОВ</span></label>
${field('o-code', 'ЄДРПОУ або РНОКПП', '<input inputmode="numeric" data-kind="code">', { er: 'ЄДРПОУ має 8 цифр, РНОКПП має 10.', cls: 'biz' }).replace('class="f biz"', 'class="f biz" hidden')}
${field('o-note', 'Коментар', '<textarea rows="3"></textarea>', { hint: 'Зручний час для дзвінка, особливості під’їзду', cls: 'full' })}
<div class="full"><p class="alert" id="order-err" role="alert" hidden style="margin-bottom:12px"></p><button class="btn" type="submit">Оформити замовлення</button><p class="note" style="margin-top:12px">Зараз нічого не сплачуєте. Спершу майстер зателефонує й підтвердить розміри.</p></div></form></div></div>
<aside class="sum" aria-label="Підсумок"><h2 style="font-size:26px">Підсумок</h2><dl id="sum"></dl><p class="note">Ціни з ПДВ. Половину сплачуєте після погодження, половину перед відправленням.</p></aside></div></div>
<div id="cart-done" hidden><div class="done" tabindex="-1" style="max-width:760px;margin-top:12px"><h1 style="font-size:clamp(34px,4vw,54px);margin-bottom:16px">Замовлення <span id="o-num" class="num"></span> <span id="o-state">складено</span></h1><div id="o-text"></div><p class="note" id="o-note-done" style="margin-top:20px">Це прототип сайту: замовлення збережено лише на цій сторінці й нікуди не надіслано.</p><a class="btn" style="margin-top:20px" href="catalog.html">Повернутися в каталог</a></div></div>
</div></section>`, { cur: 'cart' });

// ================================================================== 404
page('404.html', 'Сторінку не знайдено, Night Switch', 'Такої сторінки немає.', `<section class="page"><div class="wrap"><div class="empty-room" style="margin-top:12px"><div><h1>Тут світла немає</h1><p>Такої сторінки не існує або адресу змінили. Увімкніть лампу чи поверніться туди, де вже світло.</p><a class="btn" href="catalog.html">Перейти в каталог</a><a href="index.html">На головну</a></div>${lamp('p-zhorna-alu', [360, 720], 'Підвіс «Жорна»', { sizes: '(max-width:860px) 100vw, 50vw' })}</div></div></section>`);

// ================================================================== UI-кіт
const modes = h => `<div class="modes"><div>${h}</div><div data-demo-night>${h.replace(/ (id|for|name|aria-describedby)="([^"]+)"/g, ' $1="n-$2"')}</div></div>`;
const bad = s => s.replace('class="f ', 'class="f bad ').replace('<input', '<input aria-invalid="true"');
page('ui-kit.html', 'UI-кіт Night Switch', 'Бібліотека елементів Night Switch: кольори, шрифти, кнопки, поля, картки, помилки й порожні стани в денній та нічній темах.', `
<section class="page" style="border:0"><div class="wrap"><div class="head" style="margin-top:24px"><h1>UI-кіт</h1><p>Одна система для двох станів: вдень колір дії зелений, увечері солом’яний. Перемикає їх той самий вимикач, що й люстри на зображеннях.</p></div></div></section>
<section><div class="wrap"><h2>Кольори</h2><div class="pal"><div style="background:#F4EFE1;color:#2B2A26;box-shadow:inset 0 0 0 1px #CFC7B2">Штукатурка #F4EFE1<br>Тло вдень, текст уночі</div><div style="background:#2B2A26;color:#F4EFE1">Ніч #2B2A26<br>Текст удень, тло вночі<br>Контраст 12,5</div><div style="background:#4E6E58;color:#F4EFE1">Пляшкове скло #4E6E58<br>Дія вдень<br>Контраст 4,9</div><div style="background:#E3C770;color:#2B2A26">Солома #E3C770<br>Дія вночі, на світлому тлі не для тексту<br>Контраст 8,7</div></div></div></section>
<section><div class="wrap"><h2>Шрифти</h2><div class="two"><div><h3>Literata: заголовки й текст</h3><p style="font-size:68px;line-height:1.05;font-weight:350;letter-spacing:-.02em">Світло над столом</p><p style="font-size:42px;line-height:1.1;font-weight:350;margin-top:18px">Заголовок розділу 42</p><p style="font-size:21px;font-weight:450;margin-top:14px">Назва моделі 21</p><p style="margin-top:8px">Основний текст 17 на 27. Рядок до 64 знаків, щоб очі не губили початок.</p></div><div><h3>Inter: навігація, ціни, поля</h3><p class="sans" style="font-size:26px">48 900 грн</p><p class="sans" style="margin-top:10px">Кнопки й опції 16</p><p class="sans" style="font-size:15px;font-weight:350;margin-top:8px">Навігація 15, тонке накреслення 350</p><p class="note" style="margin-top:8px">Примітка 14, дрібніше не використовуємо</p><h3 style="margin-top:28px">Формати</h3><p>1 249,99 грн, 28.11.2026, 1 234,5, 100 × 115 см, 2700 K</p></div></div></div></section>
<section><div class="wrap"><h2>Вимикач і кнопки</h2>${modes(`<div class="rowx">${sw()}<span class="note">Керує всім сайтом, стан запам’ятовується</span></div><div class="rowx"><button class="btn" type="button">Додати в кошик</button><button class="btn line" type="button">Фільтри</button><button class="btn" type="button" disabled>Немає в продажу</button></div><div class="rowx"><button class="txt" type="button">Скинути фільтри</button><div class="chips" style="margin:0"><button type="button">Над баром</button><button type="button">Дерево</button></div></div>`)}</div></section>
<section><div class="wrap"><h2>Поля</h2>${modes(field('k1', 'Місто', '<input value="Полтава">', { hint: 'Від нього залежить монтаж', cls: 'x' }) + bad(field('k2', 'Телефон', '<input value="+380 67 123">', { er: 'У номері має бути 12 цифр: +380 і ще дев’ять.', cls: 'x' })) + field('k3', 'Приміщення', '<select><option>Кав’ярня</option><option>Студія</option></select>') + seg('k4', 'Стіни', [['a', 'Світлі'], ['b', 'Темні']]) + '<label class="ck"><input type="checkbox" checked id="k5">Рахунок для ФОП або ТОВ</label>')}</div></section>
<section><div class="wrap"><h2>Картка моделі</h2><ul class="grid">${['pavuk', 'kish', 'hlek', 'strikha'].filter(shown).map(i => card(P(i))).join('')}</ul></div></section>
<section><div class="wrap two"><div><h2>Розкривний список</h2><div class="faq"><details open><summary>Розмір</summary><p>Обране значення видно праворуч, навіть коли пункт згорнуто.</p></details><details><summary>Керування</summary><p>Без димера, димер на стіні або DALI.</p></details></div></div><div><h2>Частка вторинного</h2><p>Смуга завжди стоїть поруч із числом.</p>${[92, 70, 0].map(v => `<p class="sans" style="margin-top:16px">${v}%<span class="share" style="--v:${v}%"><i></i></span></p>`).join('')}</div></div></section>
<section><div class="wrap"><h2>Помилки та порожні стани</h2><div class="two"><div style="display:grid;gap:16px;align-content:start"><div class="alert">Не вистачає двох полів: <a href="#k2">Телефон</a>, <a href="#k3">Приміщення</a>.</div><div class="toast" style="position:static;translate:none;justify-self:start"><span>«Павук» у кошику</span><a href="cart.html">Відкрити кошик</a></div><span class="lamp fail dark" style="aspect-ratio:16/9"></span></div><div class="empty"><h3>Готової моделі під ці умови немає</h3><p>Порожній результат веде до ескізу, бо це основна послуга майстерні.</p><button class="btn" type="button">Замовити ескіз</button></div></div><p style="margin-top:24px">Живі приклади: <a href="cart.html">порожній кошик</a>, <a href="404.html">сторінка 404</a>.</p></div></section>
<section><div class="wrap"><h2>Форми світильників</h2><div class="rowx" style="gap:34px">${SHOWN.map(p => `<span style="display:grid;gap:10px;justify-items:center;font:15px var(--sans)">${sil(p)}${p.name}</span>`).join('')}</div></div></section>
<section><div class="wrap"><h2>Сітка й відступи</h2><table class="stack"><thead><tr><th>Ширина екрана</th><th>Колонки карток</th><th>Навігація</th><th>Конфігуратор</th></tr></thead><tbody><tr><td>від 1181 px</td><td data-l="Картки">4</td><td data-l="Навігація">Повна, панель каталогу</td><td data-l="Конфігуратор">Праворуч від галереї</td></tr><tr><td>861–1180 px</td><td data-l="Картки">3</td><td data-l="Навігація">Кнопка «Меню»</td><td data-l="Конфігуратор">Праворуч від галереї</td></tr><tr><td>до 860 px</td><td data-l="Картки">2</td><td data-l="Навігація">Кнопка «Меню»</td><td data-l="Конфігуратор">Під галереєю, ціна закріплена внизу</td></tr></tbody></table><div class="rowx" style="align-items:end;margin-top:28px">${[4, 8, 12, 16, 24, 32, 48, 72].map(s => `<span class="note" style="display:grid;gap:6px;justify-items:center"><i style="width:${s}px;height:${s}px;background:var(--act)"></i>${s}</span>`).join('')}</div></div></section>`, { cls: 'kit' });

// ================================================================== дані для скрипта
fs.writeFileSync(path.join(out, 'data.js'), `window.NS=${JSON.stringify({
  fin: FIN, dim: DIM, proto: PROTO, type: TYPE1, shop: SHOP,
  p: Object.fromEntries(SHOWN.map(p => [p.id, { name: p.name, type: p.type, place: p.place, sizes: p.sizes, kg: p.kg, weeks: p.weeks, sh: p.sh, scene: p.scene, sil: sil(p) }])),
})};\n`);
fs.writeFileSync(path.join(out, 'icon.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#2B2A26"/><rect x="8" y="5" width="16" height="22" rx="2.5" fill="#F4EFE1"/><path d="M8 16h16v8.500a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 8 24.500z" fill="#E3C770"/></svg>');
console.log('built', fs.readdirSync(out).filter(f => f.endsWith('.html')).length, 'pages;', SHOWN.map(p => p.id + ' ' + p.re + '%').join(', '));
