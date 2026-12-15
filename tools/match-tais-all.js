// Сопоставляет товары витрины с карточками полного каталога «Таис» по артикулу.
// Пишет tools/photo-map.json (id, sku, title, their title, img, sim) для загрузчика.
// Запуск: node tools/match-tais-all.js <catalog.jsonl>
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = 'C:\\Users\\user\\Documents\\domashniy-ochag';
const SRC = process.argv[2];

const sb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'products.data.js'), 'utf8'), sb);
const products = sb.window.DOMA_PRODUCTS;

const sb2 = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'photos.data.js'), 'utf8'), sb2);
const have = new Set(Object.keys(sb2.window.DOMA_PHOTOS).map(Number));

function normSku(s) {
  return String(s || '').toLowerCase().replace(/ё/g, 'е')
    .replace(/[«»"'`*]+/g, '')
    .replace(/[,\s]+/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^[.\-–—]+|[.\-–—]+$/g, '');
}
function normText(s) {
  return String(s || '').toLowerCase().replace(/ё/g, 'е')
    .replace(/[«»"'`]/g, ' ').replace(/[^a-zа-я0-9.,xх+\-/]+/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
const words = s => normText(s).split(' ').filter(w => w.length >= 4 && !/^\d/.test(w));
function sim(a, b) {
  const wa = words(a), wb = new Set(words(b));
  if (!wa.length || !wb.size) return 0;
  let n = 0;
  for (const w of wa) if (wb.has(w)) n++;
  return n / wa.length;
}

const bySku = new Map();
for (const line of fs.readFileSync(SRC, 'utf8').split('\n')) {
  if (!line.trim()) continue;
  let it;
  try { it = JSON.parse(line); } catch (e) { continue; }
  if (!it.article || !it.img) continue;
  const k = normSku(it.article);
  if (!bySku.has(k)) bySku.set(k, []);
  bySku.get(k).push(it);
}

const matched = [];
const stats = { total: products.length, withoutPhoto: 0, exactSku: 0, accepted: 0, lowSim: 0, already: 0 };
for (const p of products) {
  if (have.has(p.id)) { stats.already++; continue; }
  stats.withoutPhoto++;
  const cands = bySku.get(normSku(p.sku));
  if (!cands || !cands.length) continue;
  stats.exactSku++;
  let best = null;
  for (const c of cands) {
    const s = sim(p.title, c.title);
    // Пустой заголовок в карточке поставщика — не помеха: артикул и фото на месте.
    const eff = c.title ? s : 1;
    if (!best || eff > best.sim) best = { ...c, sim: +eff.toFixed(3), titleEmpty: !c.title };
  }
  // Точный артикул считаем надёжным; слабое совпадение названия выносим на проверку.
  const weak = best.sim < 0.34;
  matched.push({ id: p.id, sku: p.sku, title: p.title, their: best.title, img: best.img, href: best.href, sim: best.sim, weak });
  stats.accepted++;
  if (weak) stats.lowSim++;
}

// Мёрж с уже загруженными фото (Таис + Galamart): новые дополняют карту.
// Слабые совпадения не подключаем до ручной проверки.
const oldMap = JSON.parse(fs.readFileSync(path.join(__dirname, 'photo-map.json'), 'utf8'));
const oldIds = new Set(oldMap.map(r => r.id));
const strong = matched.filter(r => !r.weak);
const merged = oldMap.concat(strong.filter(r => !oldIds.has(r.id)));
fs.writeFileSync(path.join(__dirname, 'photo-map.json'), JSON.stringify(merged, null, 1), 'utf8');
fs.writeFileSync('C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\tais-all-matched.json', JSON.stringify(matched, null, 1), 'utf8');
fs.writeFileSync('C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\tais-all-weak.json', JSON.stringify(matched.filter(r => r.weak), null, 1), 'utf8');
console.log(JSON.stringify({ ...stats, strong: strong.length, merged: merged.length }));
