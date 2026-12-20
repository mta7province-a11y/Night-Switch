// node tools/test-file.mjs : сайт має працювати, якщо відкрити його з диска без сервера
import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { createRequire } from 'node:module';
const here = path.dirname(fileURLToPath(import.meta.url)), U = p => pathToFileURL(path.join(here, '../site', p)).href;
const puppeteer = (await import(pathToFileURL(createRequire(path.join(here, 'render/x.js')).resolve('puppeteer-core')).href)).default;
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--disable-gpu'] }), p = await b.newPage();
p.on('pageerror', e => console.log('PAGEERROR', e.message)); p.on('requestfailed', r => console.log('не завантажено', r.url().slice(-60), r.failure().errorText));
await p.setViewport({ width: 1440, height: 900 }); await p.goto(U('index.html'), { waitUntil: 'networkidle0' });
console.log('шрифти', await p.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family).join(', ')));
await p.$eval('.hero .sw', e => e.click()); await p.goto(U('kish.html')); await p.$eval('#buy [type=submit]', e => e.click()); await p.goto(U('cart.html'));
console.log('кошик', await p.$$eval('.item', e => e.length), 'світло', await p.evaluate(() => document.documentElement.dataset.light));
for (const w of [320, 360, 390, 768, 1024, 1440, 1920]) { await p.setViewport({ width: w, height: 800 }); for (const f of ['index', 'catalog', 'pavuk', 'cart', 'ui-kit', '404']) { await p.goto(U(f + '.html')); const r = await p.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(), l = document.createRange(); l.selectNodeContents(document.querySelector('.bar .logo')); return [document.documentElement.scrollWidth - innerWidth, Math.round(l.getBoundingClientRect().right - q('.bar .end').left)]; }); if (r[0] > 0 || r[1] > 0) console.log('ЗАШИРОКО', f, w, r); } }
console.log('готово'); await b.close();
