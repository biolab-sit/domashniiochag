// Скачивает оригиналы фотографий из каталога поставщика (без водяных знаков),
// приводит их к 640 px и сохраняет в assets/photos/*.webp.
// Запуск: node tools/fetch-photos.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const sharp = require('C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\imgtool\\node_modules\\sharp');

const ROOT = 'C:\\Users\\user\\Documents\\domashniy-ochag';
const OUT_DIR = path.join(ROOT, 'assets', 'photos');
const SRC = path.join(__dirname, 'photo-map.json');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

fs.mkdirSync(OUT_DIR, { recursive: true });
const rows = JSON.parse(fs.readFileSync(SRC, 'utf8'));

const byImage = new Map();
for (const r of rows) {
  const key = r.img;
  if (!byImage.has(key)) byImage.set(key, []);
  byImage.get(key).push(r.id);
}

function originalUrls(thumb) {
  const base = 'https://tais-kuban.ru' + String(thumb).replace(/_150x145\.(?:jpe?g|png)$/i, '');
  const list = [base, base + '.jpeg'];
  if (/\.(?:jpe?g|png)$/i.test(base)) list.push(base.replace(/\.(?:jpe?g|png)$/i, '') + '.jpeg');
  return [...new Set(list)];
}

const tasks = [...byImage.entries()].map(([img, ids]) => ({ img, ids, file: ids[0] + '.webp' }));
const photos = {};
// Сохраняем уже сгенерированные фото (в том числе из Galamart), чтобы пересборка карты их не потеряла.
const oldMapFile = path.join(ROOT, 'photos.data.js');
if (fs.existsSync(oldMapFile)) {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(oldMapFile, 'utf8'), sb);
  for (const [id, file] of Object.entries(sb.window.DOMA_PHOTOS || {})) {
    const p = path.join(OUT_DIR, file);
    if (fs.existsSync(p) && fs.statSync(p).size > 3000) photos[id] = file;
  }
}
const failed = [];
let done = 0;

async function one(task) {
  const dest = path.join(OUT_DIR, task.file);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 3000) {
    for (const id of task.ids) photos[id] = task.file;
    return;
  }
  const urls = originalUrls(task.img);
  let buf = null;
  let usedUrl = urls[0];
  for (const url of urls) {
    for (let a = 0; a < 2; a++) {
      try {
        const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ru-RU,ru;q=0.9', 'Referer': 'https://tais-kuban.ru/' } });
        if (!r.ok) { if (r.status === 404) break; throw new Error('HTTP ' + r.status); }
        buf = Buffer.from(await r.arrayBuffer());
        usedUrl = url;
        break;
      } catch (e) {
        await new Promise(z => setTimeout(z, 700));
      }
    }
    if (buf && buf.length > 2000) break;
  }
  if (!buf || buf.length < 2000) { failed.push({ ids: task.ids, url: urls[0] }); return; }
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50;
  if (!isJpeg && !isPng) { failed.push({ ids: task.ids, url: usedUrl, reason: 'not-image' }); return; }
  try {
    await sharp(buf, { failOn: 'none' })
      .resize(640, 640, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .webp({ quality: 80, effort: 5 })
      .toFile(path.join(OUT_DIR, task.file));
    for (const id of task.ids) photos[id] = task.file;
  } catch (e) {
    failed.push({ ids: task.ids, url: usedUrl, reason: String(e && e.message || e) });
  }
}

(async () => {
  const queue = tasks.slice();
  async function worker() {
    while (queue.length) {
      const t = queue.shift();
      await one(t);
      done++;
      if (done % 25 === 0) console.error('done', done, '/', tasks.length, 'failed', failed.length);
      await new Promise(z => setTimeout(z, 60));
    }
  }
  await Promise.all([worker(), worker(), worker(), worker(), worker()]);
  const ids = Object.keys(photos).map(Number).sort((a, b) => a - b);
  const map = {};
  for (const id of ids) map[id] = photos[id];
  fs.writeFileSync(path.join(ROOT, 'photos.data.js'),
    '// Автоматически собрано tools/fetch-photos.js: реальные фото товаров.\n' +
    'window.DOMA_PHOTOS = ' + JSON.stringify(map) + ';\n', 'utf8');
  fs.writeFileSync('C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\photo-failed.json', JSON.stringify(failed, null, 2), 'utf8');
  console.log(JSON.stringify({ files: tasks.length, photos: ids.length, failed: failed.length }));
})();
