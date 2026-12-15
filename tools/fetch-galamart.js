// Докачивает фото товаров, у которых нет снимка в каталоге «Таис», из карточек Galamart.
// Запуск: node tools/fetch-galamart.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const sharp = require('C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\imgtool\\node_modules\\sharp');

const ROOT = 'C:\\Users\\user\\Documents\\domashniy-ochag';
const OUT_DIR = path.join(ROOT, 'assets', 'photos');
const SRC = 'C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\galamart-extra.json';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const rows = JSON.parse(fs.readFileSync(SRC, 'utf8'));

// Уже существующая карта, чтобы не перезаписывать фото из «Таис».
const sb = { window: {} };
function loadExisting() {
  const p = path.join(ROOT, 'photos.data.js');
  if (!fs.existsSync(p)) return {};
  vm.runInNewContext(fs.readFileSync(p, 'utf8'), sb);
  return sb.window.DOMA_PHOTOS || {};
}
const photos = loadExisting();
const existing = new Set(Object.keys(photos).map(Number));
const todo = rows.filter(r => !existing.has(r.id));

fs.mkdirSync(OUT_DIR, { recursive: true });
let done = 0;
const failed = [];

async function getPage(url) {
  for (let a = 0; a < 3; a++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ru-RU,ru;q=0.9' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.text();
    } catch (e) {
      await new Promise(z => setTimeout(z, 800));
    }
  }
  return null;
}

function ogImage(html) {
  const m = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
    || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  return m && m[1];
}

async function one(row) {
  const html = await getPage(row.url);
  if (!html) { failed.push({ id: row.id, url: row.url, reason: 'page' }); return; }
  const img = ogImage(html);
  if (!img) { failed.push({ id: row.id, url: row.url, reason: 'no-image' }); return; }
  let buf = null;
  for (let a = 0; a < 3; a++) {
    try {
      const res = await fetch(img, { headers: { 'User-Agent': UA, 'Referer': row.url } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      buf = Buffer.from(await res.arrayBuffer());
      break;
    } catch (e) {
      await new Promise(z => setTimeout(z, 700));
    }
  }
  if (!buf || buf.length < 1500) { failed.push({ id: row.id, url: img, reason: 'download' }); return; }
  try {
    await sharp(buf, { failOn: 'none' })
      .resize(640, 640, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .webp({ quality: 80, effort: 5 })
      .toFile(path.join(OUT_DIR, row.id + '.webp'));
    photos[row.id] = row.id + '.webp';
  } catch (e) {
    failed.push({ id: row.id, url: img, reason: String(e && e.message || e) });
  }
}

(async () => {
  const queue = todo.slice();
  async function worker() {
    while (queue.length) {
      const t = queue.shift();
      await one(t);
      done++;
      if (done % 10 === 0) console.error('done', done, '/', todo.length, 'failed', failed.length);
      await new Promise(z => setTimeout(z, 120));
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  const ids = Object.keys(photos).map(Number).sort((a, b) => a - b);
  const map = {};
  for (const id of ids) map[id] = photos[id];
  fs.writeFileSync(path.join(ROOT, 'photos.data.js'),
    '// Автоматически собрано tools/fetch-photos.js и tools/fetch-galamart.js.\n' +
    'window.DOMA_PHOTOS = ' + JSON.stringify(map) + ';\n', 'utf8');
  fs.writeFileSync('C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\galamart-failed.json', JSON.stringify(failed, null, 2), 'utf8');
  console.log(JSON.stringify({ todo: todo.length, photos: ids.length, failed: failed.length }));
})();
