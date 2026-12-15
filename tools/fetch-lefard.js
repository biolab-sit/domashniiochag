// Фото товаров Lefard / Agness с официального сайта lefard.ru (по артикулу).
// Запуск: node tools/fetch-lefard.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const sharp = require('C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\imgtool\\node_modules\\sharp');

const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'assets', 'photos');
const MAP_PATH = path.join(__dirname, 'lefard-map.json');
const RESULT_PATH = 'C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\lefard-result.json';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const sb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'products.data.js'), 'utf8'), sb);
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'photos.data.js'), 'utf8'), sb);
const products = sb.window.DOMA_PRODUCTS;
const photos = sb.window.DOMA_PHOTOS;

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
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Referer': referer || 'https://lefard.ru/' }, signal: ctrl.signal });
      clearTimeout(to);
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { await new Promise(z => setTimeout(z, 500 + a * 500)); }
  }
  return null;
}
function parseSearchUrls(html) {
  const urls = [];
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const j = JSON.parse(m[1]);
      if (j && j['@type'] === 'ItemList' && Array.isArray(j.itemListElement)) {
        for (const it of j.itemListElement) {
          if (it && it.url) urls.push({ url: 'https://lefard.ru' + (String(it.url).startsWith('http') ? '' : it.url), name: it.name || '' });
        }
      }
    } catch (e) {}
  }
  const seen = new Set();
  return urls.filter(x => { const k = x.url.split('?')[0]; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 6);
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const existingMap = fs.existsSync(MAP_PATH) ? JSON.parse(fs.readFileSync(MAP_PATH, 'utf8')) : [];
  const mapById = new Map(existingMap.map(x => [x.id, x]));
  // Удаляем ранее ошибочно принятые записи (артикул основной карточки не совпал с нашим SKU).
  for (const e of [...mapById.values()]) {
    const mainSku = (e.skuOnPage && e.skuOnPage[0]) || '';
    if (!e.sku || norm(mainSku) !== norm(e.sku)) {
      mapById.delete(e.id);
      if (photos[e.id]) { delete photos[e.id]; try { fs.unlinkSync(path.join(OUT_DIR, e.id + '.webp')); } catch (err) {} }
    }
  }
  const targets = products.filter(p => !photos[p.id] && (
    /lefard|agness|il raccolto|honey bee/i.test(p.title) ||
    /^490-\d{3}$/.test(String(p.sku || '').trim()) ||
    (/\b\d{3}-\d{3}\b/.test(String(p.sku || '')) && /\bLefard\b/i.test(p.title))
  ));
  console.error('lefard targets', targets.length);

  const accepted = [], rejected = [];
  const productCache = new Map();
  async function getProduct(url) {
    const key = url.split('?')[0];
    if (productCache.has(key)) return productCache.get(key);
    const html = await fetchText(key);
    let res = null;
    if (html) {
      const title = ((html.match(/<title>([^<]+)<\/title>/) || [])[1] || '').replace(/&#[^;]+;/g, ' ').replace(/&[a-z]+;/gi, ' ').trim();
      let prod = null;
      for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
        try {
          const j = JSON.parse(m[1]);
          if (j && j['@type'] === 'Product') { prod = j; break; }
        } catch (e) {}
      }
      if (!prod) { productCache.set(key, null); return null; }
      const img0 = Array.isArray(prod.image) ? prod.image[0] : prod.image;
      const sku = String(prod.sku || (prod.offers && prod.offers.sku) || '').trim();
      res = {
        title, og: img0 || (html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i) || [])[1] || '',
        name: String(prod.name || title), skus: sku ? [sku] : [], names: prod.name ? [String(prod.name)] : [], key
      };
    }
    productCache.set(key, res);
    return res;
  }

  const queue = targets.slice();
  const workers = 5;
  async function worker() {
    while (queue.length) {
      const p = queue.shift();
      try {
        const skuRaw = String(p.sku || '').trim();
        const wantArt = norm(skuRaw);
        if (!wantArt) { rejected.push({ id: p.id, sku: p.sku, title: p.title, reason: 'noskuours' }); continue; }
        const queries = [];
        if (/\d/.test(skuRaw) && /[-–]/.test(skuRaw)) queries.push(skuRaw.replace(/[–—]/g, '-'));
        const mArt = p.title.match(/\b\d{2,3}-\d{3,4}(?:-[A-Za-z0-9]+)?\b/);
        if (mArt && !queries.includes(mArt[0])) queries.push(mArt[0]);
        queries.push(p.title.replace(/LEFARD|AGNESS|IL RACCOLTO/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 80));
        let best = null;
        for (const q of queries.slice(0, 2)) {
          const html = await fetchText('https://lefard.ru/search?query=' + encodeURIComponent(q));
          if (!html) continue;
          const urls = parseSearchUrls(html);
          for (const u of urls.slice(0, 4)) {
            const prod = await getProduct(u.url);
            if (!prod || !prod.og) continue;
            if (!prod.skus.some(s => norm(s) === wantArt)) continue;
            const sim = similarity(p.title, prod.name + ' ' + prod.title);
            if (sim < 0.15) continue;
            if (!best || sim > best.sim) best = { ...prod, sim, url: prod.key, query: q };
          }
          if (best) break;
        }
        if (!best) { rejected.push({ id: p.id, sku: p.sku, title: p.title, reason: 'nosku' }); continue; }
        const buf = await fetchBuf(best.og, best.url);
        if (!buf || buf.length < 1000) { rejected.push({ id: p.id, sku: p.sku, title: p.title, reason: 'download', img: best.og }); continue; }
        const dest = path.join(OUT_DIR, p.id + '.webp');
        await sharp(buf, { failOn: 'none' })
          .resize(640, 640, { fit: 'inside', withoutEnlargement: true })
          .flatten({ background: '#ffffff' })
          .webp({ quality: 80, effort: 5 })
          .toFile(dest);
        photos[p.id] = p.id + '.webp';
        const entry = {
          id: p.id, sku: p.sku, title: p.title, page: best.url,
          pageTitle: best.name || best.title, img: best.og,
          skuOnPage: best.skus.slice(0, 3), sim: Number(best.sim.toFixed(3)), download: best.og
        };
        accepted.push(entry);
        mapById.set(p.id, entry);
      } catch (e) {
        rejected.push({ id: p.id, sku: p.sku, reason: String(e && e.message || e) });
      }
      await new Promise(z => setTimeout(z, 70 + Math.floor(Math.random() * 50)));
    }
  }
  await Promise.all(Array.from({ length: workers }, () => worker()));
  const all = [...mapById.values()].sort((a, b) => a.id - b.id);
  fs.writeFileSync(MAP_PATH, JSON.stringify(all, null, 2), 'utf8');
  fs.writeFileSync(RESULT_PATH, JSON.stringify({ accepted, rejected }, null, 2), 'utf8');
  const ids = Object.keys(photos).map(Number).sort((a, b) => a - b);
  const map = {};
  for (const id of ids) map[id] = photos[id];
  fs.writeFileSync(path.join(ROOT, 'photos.data.js'),
    '// Автоматически собрано скриптами tools/fetch-*.js: реальные фото товаров.\n' +
    'window.DOMA_PHOTOS = ' + JSON.stringify(map) + ';\n', 'utf8');
  console.log(JSON.stringify({ targets: targets.length, accepted: accepted.length, rejected: rejected.length, totalPhotos: ids.length }));
})();
