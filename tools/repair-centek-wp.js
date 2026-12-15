// Добор/исправление фото Centek через официальный WordPress REST API centek.ru.
// Учитывает цвет варианта (white/black/blue/...) и убирает чужие цвета.
// Запуск: node tools/repair-centek-wp.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const sharp = require('C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\imgtool\\node_modules\\sharp');

const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'assets', 'photos');
const MAP_PATH = path.join(__dirname, 'centek-map.json');
const AUDIT_PATH = 'C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\centek-audit.json';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const sb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'products.data.js'), 'utf8'), sb);
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'photos.data.js'), 'utf8'), sb);
const products = sb.window.DOMA_PRODUCTS;
const photos = sb.window.DOMA_PHOTOS;
const centekMap = JSON.parse(fs.readFileSync(MAP_PATH, 'utf8'));
const audit = JSON.parse(fs.readFileSync(AUDIT_PATH, 'utf8'));
const conflictIds = new Set(audit.conflicts.map(x => x.id));

function norm(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-z0-9]/g, ''); }
function titleNorm(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim(); }
function tokens(s) { return titleNorm(s).split(' ').filter(w => w.length >= 2); }
function similarity(a, b) {
  const A = new Set(tokens(a)), B = new Set(tokens(b));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return (2 * inter) / (A.size + B.size);
}
const COLOR_STEMS = [
  ['white', /white|бел(?:ый|ая|ое|ые|ую|ого|ом)?\b/i],
  ['black', /black|ч[её]рн/i],
  ['red', /red|красн/i],
  ['blue', /blue|син(?:ий|яя|ее|ие|его|ем|ю)?\b/i],
  ['lightblue', /голуб|skyblue|голубика/i],
  ['green', /green|зел[её]н/i],
  ['grey', /gr[ae]y|сер(?:ый|ая|ое|ые|ого|ом)?\b/i],
  ['beige', /beige|беж/i],
  ['pink', /pink|розов/i],
  ['turquoise', /turquoise|бирюз/i],
  ['mint', /mint|мят(?:а|ный|ная|ное|ные)?\b/i],
  ['violet', /violet|purple|фиолет|пурпур/i],
  ['yellow', /yellow|ж[её]лт/i],
  ['gold', /gold|золот/i],
  ['silver', /silver|серебр/i],
  ['brown', /brown|коричн/i],
  ['burgundy', /burgundy|бордо/i],
  ['graphite', /graphite|графит/i],
  ['steel', /steel|сталь|стальн/i],
  ['orange', /orange|оранж/i],
  ['salad', /салат/i],
];
function colorsIn(t) { t = String(t || '').toLowerCase().replace(/ё/g, 'е'); const s = new Set(); for (const [n, re] of COLOR_STEMS) if (re.test(t)) s.add(n); return s; }
function colorCompatible(ourText, candText) {
  const a = colorsIn(ourText), b = colorsIn(candText);
  if (!a.size || !b.size) return true;
  for (const c of a) if (b.has(c)) return true;
  return false;
}
const ACCESSORY = /фильтр|мешок|мешки|пылесборник|насадк|корзин|крышк|щ[её]тк|венчик|труб|шланг|решетк|реш[её]тк|креплен|диск|сменн|запчаст|детал|крюк|держател|подставк|лоток|блендерн|чоппер|капучинатор|т[её]рк|дозатор|форсунк|распылител|пульт|батаре|аккумулятор|картридж|ремень|ножк|колес|пакет|книга|руководство/i;

async function fetchJson(url) {
  for (let a = 0; a < 4; a++) {
    try {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 30000);
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'application/json' }, signal: ctrl.signal });
      clearTimeout(to);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) { await new Promise(z => setTimeout(z, 800 + a * 700)); }
  }
  return null;
}
async function fetchBuf(url, referer) {
  for (let a = 0; a < 3; a++) {
    try {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 30000);
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Referer': referer || 'https://centek.ru/' }, signal: ctrl.signal });
      clearTimeout(to);
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { await new Promise(z => setTimeout(z, 500 + a * 600)); }
  }
  return null;
}

const modelOf = p => {
  const mm = p.title.match(/\bCT[- ]?[A-Za-z0-9]+(?:[./-][A-Za-z0-9]+)*/i) || p.sku.match(/\bCT[- ]?[A-Za-z0-9]+(?:[./-][A-Za-z0-9]+)*/i);
  return mm ? mm[0] : null;
};

const mapById = new Map(centekMap.map(x => [x.id, x]));
const targets = products.filter(p => (/centek|\bCT-/i.test(p.title) || mapById.has(p.id)) && (!photos[p.id] || conflictIds.has(p.id) || mapById.has(p.id)));
// Реально интересуют: отсутствующие фото и конфликтные; уже принятые без конфликта не трогаем.
const todo = [];
const skipped = [];
for (const p of products) {
  if (!/centek|\bCT-/i.test(p.title)) continue;
  if (!photos[p.id] && !mapById.has(p.id)) todo.push(p);
  else if (conflictIds.has(p.id)) todo.push(p);
  else if (mapById.has(p.id) && !photos[p.id]) todo.push(p);
}
console.error('todo', todo.length);

const apiCache = new Map();
async function searchModel(model) {
  const key = model.toUpperCase();
  if (apiCache.has(key)) return apiCache.get(key);
  const url = 'https://centek.ru/wp-json/wp/v2/product?search=' + encodeURIComponent(model) + '&per_page=100&_fields=id,link,slug,title,yoast_head_json';
  const j = await fetchJson(url);
  const items = Array.isArray(j) ? j.map(x => ({
    id: x.id, slug: x.slug || '', link: x.link || '',
    title: (x.title && x.title.rendered ? x.title.rendered : '').replace(/&#\d+;/g, ' ').replace(/&[a-z]+;/gi, ' '),
    og: (x.yoast_head_json && x.yoast_head_json.og_image && x.yoast_head_json.og_image[0] && x.yoast_head_json.og_image[0].url) || ''
  })) : null;
  apiCache.set(key, items);
  return items;
}

const acceptedNew = [];
const removed = [];
const rejected = [];
let done = 0;

const queue = todo.slice();
async function worker() {
  while (queue.length) {
    const p = queue.shift();
    try {
      const model = modelOf(p);
      const base = model ? norm(model) : '';
      if (!base) { rejected.push({ id: p.id, sku: p.sku, title: p.title, reason: 'nomodel' }); }
      else {
        const items = await searchModel(model);
        if (!items) { rejected.push({ id: p.id, sku: p.sku, reason: 'api' }); }
        else {
          const cands = items.filter(it => norm(it.slug + ' ' + it.title).includes(base) || norm(it.slug).startsWith(base));
          const ourHead = p.title.slice(0, (p.title.match(new RegExp(model.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')) || { index: p.title.length }).index);
          const ourAcc = (ourHead.match(ACCESSORY) || [])[0];
          const ranked = [];
          for (const c of cands) {
            const cText = c.title + ' ' + c.slug;
            if (!colorCompatible(p.sku + ' ' + p.title, cText)) continue;
            const cAcc = (c.title.match(ACCESSORY) || [])[0];
            if (ourAcc && !cAcc && !norm(cText).includes(norm(ourAcc))) continue;
            if (!c.og) continue;
            const sim = similarity(p.title, c.title);
            if (sim < 0.18) continue;
            ranked.push({ ...c, sim });
          }
          ranked.sort((a, b) => b.sim - a.sim);
          if (ranked.length) {
            const best = ranked[0];
            const buf = await fetchBuf(best.og, best.link);
            if (buf && buf.length > 1500) {
              const dest = path.join(OUT_DIR, p.id + '.webp');
              await sharp(buf, { failOn: 'none' })
                .resize(640, 640, { fit: 'inside', withoutEnlargement: true })
                .flatten({ background: '#ffffff' })
                .webp({ quality: 80, effort: 5 })
                .toFile(dest);
              photos[p.id] = p.id + '.webp';
              const entry = {
                id: p.id, sku: p.sku, title: p.title,
                page: best.link, pageTitle: best.title + ' - Официальный сайт Centek',
                img: best.og, sim: Number(best.sim.toFixed(3)), download: best.og
              };
              mapById.set(p.id, entry);
              acceptedNew.push(entry);
              await new Promise(z => setTimeout(z, 60));
            } else {
              rejected.push({ id: p.id, sku: p.sku, title: p.title, reason: 'download', img: best.og });
            }
          } else {
            // Нет подходящего варианта: если раньше была ошибочная картинка из centek-map — убираем.
            const old = mapById.get(p.id);
            if (old) {
              mapById.delete(p.id);
              if (photos[p.id]) { delete photos[p.id]; try { fs.unlinkSync(path.join(OUT_DIR, p.id + '.webp')); } catch (e) {} }
              removed.push({ id: p.id, sku: p.sku, title: p.title, oldPage: old.page, oldPageTitle: old.pageTitle });
            }
            rejected.push({ id: p.id, sku: p.sku, title: p.title, reason: 'nocand', cands: cands.slice(0, 5).map(c => ({ title: c.title, slug: c.slug, og: c.og })) });
          }
        }
      }
    } catch (e) {
      rejected.push({ id: p.id, sku: p.sku, reason: String(e && e.message || e) });
    }
    done++;
    if (done % 10 === 0) {
      console.error('progress', done, '/', todo.length, 'new', acceptedNew.length, 'removed', removed.length, 'rej', rejected.length);
    }
  }
}
(async () => {
  await Promise.all(Array.from({ length: 5 }, () => worker()));
  const all = [...mapById.values()].sort((a, b) => a.id - b.id);
  fs.writeFileSync(MAP_PATH, JSON.stringify(all, null, 2), 'utf8');
  fs.writeFileSync('C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\centek-wp-result.json', JSON.stringify({ new: acceptedNew, removed, rejected }, null, 2), 'utf8');
  const ids = Object.keys(photos).map(Number).sort((a, b) => a - b);
  const map = {};
  for (const id of ids) map[id] = photos[id];
  fs.writeFileSync(path.join(ROOT, 'photos.data.js'),
    '// Автоматически собрано скриптами tools/fetch-*.js: реальные фото товаров.\n' +
    'window.DOMA_PHOTOS = ' + JSON.stringify(map) + ';\n', 'utf8');
  console.log(JSON.stringify({ todo: todo.length, new: acceptedNew.length, removed: removed.length, rejected: rejected.length, totalPhotos: ids.length }));
})();
