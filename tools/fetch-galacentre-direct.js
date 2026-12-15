// Скачивает фото товаров, найденные в каталоге Гала-Центр по точному артикулу.
// Исходные совпадения — gala-direct-matches.json (собраны tools/match-galacentre-direct.js).
// Запуск: node tools/fetch-galacentre-direct.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const sharp = require('C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\imgtool\\node_modules\\sharp');

const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'assets', 'photos');
const MAP_PATH = path.join(__dirname, 'galacentre-map.json');
const SRC = 'C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\gala-direct-matches.json';
const RESULT_PATH = 'C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\galacentre-result.json';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const sb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'products.data.js'), 'utf8'), sb);
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'photos.data.js'), 'utf8'), sb);
const products = sb.window.DOMA_PRODUCTS;
const photos = sb.window.DOMA_PHOTOS;

async function fetchBuf(url) {
  for (let a = 0; a < 3; a++) {
    try {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 30000);
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Referer': 'https://www.galacentre.ru/' }, signal: ctrl.signal });
      clearTimeout(to);
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { await new Promise(z => setTimeout(z, 500 + a * 600)); }
  }
  return null;
}

// Совпадения с точным артикулом из Гала-Центра. Отбор по совпадению названия:
// порог similarity >= 0.10 (проверено вручную), исключены ложные коллизии артикулов
// и добавлены позиции, где название совпадает по сути при иной формулировке.
const REJECT_IDS = new Set([4492]);
const FORCE_ACCEPT_IDS = new Set([441]);

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const src = JSON.parse(fs.readFileSync(SRC, 'utf8'));
  const existingMap = fs.existsSync(MAP_PATH) ? JSON.parse(fs.readFileSync(MAP_PATH, 'utf8')) : [];
  const mapById = new Map(existingMap.map(x => [x.id, x]));
  const accepted = [], rejected = [];
  const matches = src.matches.filter(m => photos[m.id] === undefined && (FORCE_ACCEPT_IDS.has(m.id) || (m.sim >= 0.10 && !REJECT_IDS.has(m.id)) || (m.sku === '441-016' && m.id === 2506)));
  console.error('gala accepted candidates', matches.length);
  const queue = matches.slice();
  async function worker() {
    while (queue.length) {
      const m = queue.shift();
      const p = products.find(x => x.id === m.id);
      if (!p) continue;
      try {
        const buf = await fetchBuf(m.img);
        if (!buf || buf.length < 1000) { rejected.push({ id: m.id, sku: m.sku, reason: 'download', img: m.img }); continue; }
        const dest = path.join(OUT_DIR, m.id + '.webp');
        await sharp(buf, { failOn: 'none' })
          .resize(640, 640, { fit: 'inside', withoutEnlargement: true })
          .flatten({ background: '#ffffff' })
          .webp({ quality: 80, effort: 5 })
          .toFile(dest);
        photos[m.id] = m.id + '.webp';
        const entry = {
          id: m.id, sku: m.sku, title: m.title,
          page: m.href, pageTitle: m.galaTitle, img: m.img,
          sim: m.sim, download: m.img
        };
        accepted.push(entry);
        mapById.set(m.id, entry);
      } catch (e) {
        rejected.push({ id: m.id, sku: m.sku, reason: String(e && e.message || e) });
      }
      await new Promise(z => setTimeout(z, 70));
    }
  }
  await Promise.all(Array.from({ length: 5 }, () => worker()));
  const all = [...mapById.values()].sort((a, b) => a.id - b.id);
  fs.writeFileSync(MAP_PATH, JSON.stringify(all, null, 2), 'utf8');
  fs.writeFileSync(RESULT_PATH, JSON.stringify({ accepted, rejected }, null, 2), 'utf8');
  const ids = Object.keys(photos).map(Number).sort((a, b) => a - b);
  const map = {};
  for (const id of ids) map[id] = photos[id];
  fs.writeFileSync(path.join(ROOT, 'photos.data.js'),
    '// Автоматически собрано скриптами tools/fetch-*.js: реальные фото товаров.\n' +
    'window.DOMA_PHOTOS = ' + JSON.stringify(map) + ';\n', 'utf8');
  console.log(JSON.stringify({ candidates: matches.length, accepted: accepted.length, rejected: rejected.length, totalPhotos: ids.length }));
}
main();
