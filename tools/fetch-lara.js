// Фото посуды LARA с официального сайта lara-posuda.ru (по артикулу LR..).
// Запуск: node tools/fetch-lara.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const sharp = require('C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\imgtool\\node_modules\\sharp');

const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'assets', 'photos');
const MAP_PATH = path.join(__dirname, 'lara-map.json');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const sb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'products.data.js'), 'utf8'), sb);
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'photos.data.js'), 'utf8'), sb);
const products = sb.window.DOMA_PRODUCTS;
const photos = sb.window.DOMA_PHOTOS;

function norm(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]/g, ''); }
function titleNorm(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim(); }
function tokens(s) { return titleNorm(s).split(' ').filter(w => w.length >= 2); }
function similarity(a, b) {
  const A = new Set(tokens(a)), B = new Set(tokens(b));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return (2 * inter) / (A.size + B.size);
}
function artRe(art) {
  const parts = String(art || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp('(^|[^a-z0-9])' + parts.join('[-_ ]?') + '(?![0-9])', 'i');
}
async function fetchText(url) {
  for (let a = 0; a < 3; a++) {
    try {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 30000);
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ru-RU,ru;q=0.9' }, signal: ctrl.signal });
      clearTimeout(to);
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.text();
    } catch (e) { await new Promise(z => setTimeout(z, 500 + a * 500)); }
  }
  return null;
}
async function fetchBuf(url, referer) {
  for (let a = 0; a < 3; a++) {
    try {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 30000);
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Referer': referer || 'https://lara-posuda.ru/' }, signal: ctrl.signal });
      clearTimeout(to);
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { await new Promise(z => setTimeout(z, 500 + a * 500)); }
  }
  return null;
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const sm = await fetchText('https://lara-posuda.ru/sitemap.xml');
  const locs = sm ? [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]) : [];
  const productUrls = [...new Set(locs.map(u => u.split('?')[0]).filter(u => /\/product\/[^/]+\/?$/.test(u)))];
  console.error('lara sitemap', locs.length, 'product urls', productUrls.length);

  const targets = products.filter(p => (/lara|\bLR\d/i.test(p.title) || /^LR\d/i.test(p.sku)) && (!photos[p.id] || true));
  const existingMap = fs.existsSync(MAP_PATH) ? JSON.parse(fs.readFileSync(MAP_PATH, 'utf8')) : [];
  const mapById = new Map(existingMap.map(x => [x.id, x]));
  // Проверяем ранее принятые записи строгим совпадением артикула, ошибочные удаляем.
  for (const e of [...mapById.values()]) {
    const slide = decodeURIComponent(String(e.page || '').split('/').filter(Boolean).pop() || '');
    const mT = String(e.title || '').match(/\bLR\d{2}[-–]\d+(?:[-–]\d+)*/i);
    const art = (e.sku && /^LR/i.test(e.sku) ? e.sku : (mT ? mT[0] : '')).replace(/[–—]/g, '-');
    const ok = art && (artRe(art).test(slide) || artRe(art).test(String(e.pageTitle || '')));
    if (!ok) {
      mapById.delete(e.id);
      if (photos[e.id]) { delete photos[e.id]; try { fs.unlinkSync(path.join(OUT_DIR, e.id + '.webp')); } catch (err) {} }
    }
  }
  const mapIds = new Set(mapById.keys());

  // Кандидаты по артикулу в slug
  const byId = new Map();
  const unmatched = [];
  for (const p of targets) {
    if (photos[p.id] && mapById.has(p.id)) continue;
    const sku = String(p.sku || '').trim();
    const mTitle = p.title.match(/\bLR\d{2}[-–]\d+(?:[-–]\d+)*/i);
    const art = (mTitle ? mTitle[0] : sku).replace(/[–—]/g, '-');
    if (!art) { unmatched.push({ id: p.id, sku, title: p.title, reason: 'noart' }); continue; }
    const urls = productUrls.filter(u => artRe(art).test(decodeURIComponent(u.split('/').filter(Boolean).pop())));
    if (!urls.length) { unmatched.push({ id: p.id, sku, art, title: p.title, reason: 'nourl' }); continue; }
    byId.set(p.id, { p, art, urls });
  }
  console.error('targets', targets.length, 'candidates', byId.size, 'unmatched', unmatched.length);

  const accepted = [];
  const rejected = [];
  const pageCache = new Map();
  async function getPage(url, art) {
    if (pageCache.has(url)) return pageCache.get(url);
    const html = await fetchText(url);
    let res = null;
    if (html) {
      const title = ((html.match(/<title>([^<]+)<\/title>/) || [])[1] || '').replace(/&#8211;/g, '–').replace(/&[a-z]+;/gi, ' ').trim();
      const og = (html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i) || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) || [])[1] || '';
      const imgs = [...new Set([...html.matchAll(/https:\/\/lara-posuda\.ru\/wp-content\/uploads\/[^"'\s<>]+\.(?:jpe?g|png|webp)/gi)].map(m => m[0]))].slice(0, 10);
      const h1 = ((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      res = { title, h1, og, imgs, hasArt: artRe(art).test(title + ' ' + h1) || new RegExp('Артикул[^A-Za-z0-9]{0,10}' + artRe(art).source, 'i').test(html) };
    }
    pageCache.set(url, res);
    return res;
  }

  const queue = [...byId.values()];
  const workers = 4;
  async function worker() {
    while (queue.length) {
      const item = queue.shift();
      const { p, art, urls } = item;
      let chosen = null;
      for (const u of urls) {
        const page = await getPage(u, art);
        if (!page) continue;
        const pageText = page.h1 + ' ' + page.title;
        const sim = similarity(p.title, pageText);
        // проверяем артикул на странице (нормализованно, без разделителей)
        if (!page.hasArt) continue;
        if (sim < 0.15 && norm(pageText).indexOf(norm(art)) === -1) continue;
        const img = page.og || page.imgs.find(x => !/logo|icon|banner/i.test(x)) || '';
        if (!img) continue;
        chosen = { page, url: u, sim, img };
        break;
      }
      if (chosen) {
        const buf = await fetchBuf(chosen.img, chosen.url);
        if (buf && buf.length > 1000) {
          const dest = path.join(OUT_DIR, p.id + '.webp');
          try {
            await sharp(buf, { failOn: 'none' })
              .resize(640, 640, { fit: 'inside', withoutEnlargement: true })
              .flatten({ background: '#ffffff' })
              .webp({ quality: 80, effort: 5 })
              .toFile(dest);
            photos[p.id] = p.id + '.webp';
            const entry = {
              id: p.id, sku: p.sku, title: p.title, page: chosen.url,
              pageTitle: chosen.page.h1 || chosen.page.title, img: chosen.img, sim: Number(chosen.sim.toFixed(3)), download: chosen.img
            };
            accepted.push(entry);
            mapById.set(p.id, entry);
          } catch (e) { rejected.push({ id: p.id, sku: p.sku, reason: 'sharp', err: String(e && e.message || e) }); }
        } else rejected.push({ id: p.id, sku: p.sku, reason: 'download', img: chosen.img });
      } else {
        rejected.push({ id: p.id, sku: p.sku, title: p.title, art, urls, reason: 'nomatch' });
      }
      await new Promise(z => setTimeout(z, 70));
    }
  }
  await Promise.all(Array.from({ length: workers }, () => worker()));
  const all = [...mapById.values()].sort((a, b) => a.id - b.id);
  fs.writeFileSync(MAP_PATH, JSON.stringify(all, null, 2), 'utf8');
  fs.writeFileSync('C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\lara-result.json', JSON.stringify({ accepted, rejected, unmatched }, null, 2), 'utf8');
  const ids = Object.keys(photos).map(Number).sort((a, b) => a - b);
  const map = {};
  for (const id of ids) map[id] = photos[id];
  fs.writeFileSync(path.join(ROOT, 'photos.data.js'),
    '// Автоматически собрано скриптами tools/fetch-*.js: реальные фото товаров.\n' +
    'window.DOMA_PHOTOS = ' + JSON.stringify(map) + ';\n', 'utf8');
  console.log(JSON.stringify({ targets: targets.length, accepted: accepted.length, rejected: rejected.length, unmatched: unmatched.length, totalPhotos: ids.length }));
})();
