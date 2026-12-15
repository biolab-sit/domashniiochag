// Подбирает фото товаров из открытого каталога Гала-Центр по точному артикулу.
// Поиск Гала-Центра отдаёт карточки с артикулом, названием и ссылкой на оригинал фото.
// Запуск: node tools/match-galacentre-direct.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const OUT = 'C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\gala-direct-matches.json';
const PROGRESS = 'C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\gala-direct-progress.json';

const sb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'products.data.js'), 'utf8'), sb);
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'photos.data.js'), 'utf8'), sb);
const products = sb.window.DOMA_PRODUCTS;
const photos = sb.window.DOMA_PHOTOS;

function norm(s) {
  return String(s || '')
    .toLowerCase().replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9]/g, '');
}
function titleNorm(s) {
  return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim();
}
function tokens(s) {
  return titleNorm(s).split(' ').filter(w => w.length >= 2);
}
function similarity(a, b) {
  const A = new Set(tokens(a));
  const B = new Set(tokens(b));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  // Симметричное сходство: штрафует и пропуски, и лишние слова.
  return (2 * inter) / (A.size + B.size);
}
function articleQueries(sku) {
  const raw = String(sku || '').trim();
  const cleaned = raw.replace(/^[оo](?=\d)/i, '').replace(/\s+/g, '');
  const out = [];
  const add = q => { if (q && !out.includes(q)) out.push(q); };
  if (/^\d{6}$/.test(cleaned)) {
    add(cleaned.slice(0, 3) + '-' + cleaned.slice(3));
    add(cleaned);
  } else if (/^\d{3}-\d{3}$/.test(cleaned)) {
    add(cleaned);
    add(cleaned.replace('-', ''));
  } else if (/^\d{7}$/.test(cleaned)) {
    add(cleaned);
    add(cleaned.slice(0, 3) + '-' + cleaned.slice(3));
  }
  return out;
}

function parseCards(html) {
  const cards = [];
  const re = /<div class="catalog-item catalog_item[\s\S]*?(?=<div class="catalog-item catalog_item|<\/div>\s*<\/div>\s*<div class="clr|<div class="pages|$)/g;
  // Надёжнее резать по маркеру catalog_item_<id>.
  const parts = html.split(/(?=<div class="catalog-item catalog_item)/);
  for (const part of parts.slice(1)) {
    const idm = part.match(/id="catalog_item_(\d+)"/);
    if (!idm) continue;
    const art = (part.match(/class="arcl">([^<]+)</) || [])[1] || '';
    const href = (part.match(/<a href="(\/[^"#?]+\/\d+\.php)"/) || [])[1] || '';
    const title = ((part.match(/<p>\s*<a [^>]*>([\s\S]*?)<\/a>/) || [])[1] || '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#039;/g, "'").replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const big = (part.match(/data-bigimage="([^"]+)"/) || [])[1] || '';
    if (art || title) cards.push({ gid: idm[1], art, href, title, big });
  }
  return cards;
}

async function fetchText(url) {
  for (let a = 0; a < 3; a++) {
    try {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 25000);
      const r = await fetch(url, {
        headers: { 'User-Agent': UA, 'Accept-Language': 'ru-RU,ru;q=0.9', 'Accept': 'text/html,application/xhtml+xml' },
        signal: ctrl.signal
      });
      clearTimeout(to);
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.text();
    } catch (e) {
      await new Promise(z => setTimeout(z, 600 + a * 700));
    }
  }
  return null;
}

const target = products.filter(p => !photos[p.id]).map(p => ({ p, queries: articleQueries(p.sku) })).filter(x => x.queries.length);
console.error('targets', target.length, 'missing', products.filter(p => !photos[p.id]).length);

const matches = [];
const misses = [];
const errors = [];
let done = 0;
let dirty = 0;
function save() {
  fs.writeFileSync(OUT, JSON.stringify({ total: target.length, done, matches, misses, errors }, null, 2), 'utf8');
}

const queue = target.slice();
const cache = new Map();
async function search(q) {
  if (cache.has(q)) return cache.get(q);
  const html = await fetchText('https://www.galacentre.ru/search/?q=' + encodeURIComponent(q));
  const cards = html ? parseCards(html) : null;
  const res = cards === null ? { err: true, cards: [] } : { err: false, cards };
  cache.set(q, res);
  return res;
}

async function one(item) {
  const { p, queries } = item;
  let found = null;
  for (const q of queries) {
    const res = await search(q);
    if (res.err) { errors.push({ id: p.id, sku: p.sku, q, reason: 'fetch' }); continue; }
    const want = norm(p.sku);
    const exact = res.cards.filter(c => norm(c.art) === want);
    if (exact.length) {
      // Выбираем наиболее похожее по названию; при равенстве — первого.
      exact.sort((a, b) => similarity(p.title, b.title) - similarity(p.title, a.title));
      found = { ...exact[0], query: q };
      break;
    }
  }
  if (found) {
    const sim = similarity(p.title, found.title);
    matches.push({
      id: p.id, sku: p.sku, title: p.title,
      gid: found.gid, art: found.art, galaTitle: found.title,
      href: found.href ? 'https://www.galacentre.ru' + found.href : '',
      img: found.big, sim: Number(sim.toFixed(3))
    });
  } else {
    misses.push({ id: p.id, sku: p.sku, title: p.title });
  }
}

(async () => {
  let next = 0;
  const workers = 6;
  async function worker() {
    while (true) {
      const i = next++;
      if (i >= queue.length) break;
      const item = queue[i];
      try { await one(item); }
      catch (e) { errors.push({ id: item.p.id, sku: item.p.sku, reason: String(e && e.message || e) }); }
      done++;
      if (done % 25 === 0) {
        console.error('progress', done, '/', queue.length, 'matches', matches.length, 'misses', misses.length, 'errors', errors.length);
        save();
      }
      await new Promise(z => setTimeout(z, 90 + Math.floor(Math.random() * 60)));
    }
  }
  await Promise.all(Array.from({ length: workers }, () => worker()));
  save();
  console.log(JSON.stringify({ targets: target.length, matches: matches.length, misses: misses.length, errors: errors.length }));
})();
