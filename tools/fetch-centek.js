// Фото бытовой техники Centek с официального сайта centek.ru (по модели CT-...).
// Запуск: node tools/fetch-centek.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const sharp = require('C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\imgtool\\node_modules\\sharp');

const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'assets', 'photos');
const MAP_OUT = path.join(__dirname, 'centek-map.json');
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
async function fetchBuf(url, opts = {}) {
  for (let a = 0; a < 3; a++) {
    try {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 30000);
      const r = await fetch(url, {
        headers: { 'User-Agent': UA, 'Accept-Language': 'ru-RU,ru;q=0.9', ...(opts.headers || {}) },
        signal: ctrl.signal
      });
      clearTimeout(to);
      if (r.status === 404) return { status: 404, buf: null };
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return { status: r.status, buf: Buffer.from(await r.arrayBuffer()), type: r.headers.get('content-type') || '' };
    } catch (e) {
      await new Promise(z => setTimeout(z, 500 + a * 600));
    }
  }
  return null;
}
async function fetchText(url) {
  const r = await fetchBuf(url);
  return r && r.buf ? r.buf.toString('utf8') : null;
}

const ACCESSORY = /фильтр|мешок|мешки|пылесборник|насадк|корзин|крышк|щ[её]тк|венчик|труб|шланг|решетк|реш[её]тк|креплен|диск|сменн|запчаст|детал|крюк|держател|подставк|лоток|блендерн|чоппер|капучинатор|т[её]рк|дозатор|форсунк|распылител|пульт|батаре|аккумулятор|картридж|ремень|ножк|колес|пакет|книга|руководство/i;
const COLOR_STEMS = [
  ['white', /white|бел(?:ый|ая|ое|ые|ую|ого|ом)?\b/i],
  ['black', /black|ч[её]рн/i],
  ['red', /red|красн/i],
  ['blue', /blue|син(?:ий|яя|ее|ие|его|ем|ю)?\b/i],
  ['lightblue', /голуб|skyblue/i],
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
function colorsIn(text) {
  const t = String(text || '').toLowerCase().replace(/ё/g, 'е');
  const out = new Set();
  for (const [name, re] of COLOR_STEMS) if (re.test(t)) out.add(name);
  return out;
}
function colorsConflict(ours, official) {
  const a = colorsIn(ours), b = colorsIn(official);
  if (!a.size || !b.size) return false;
  for (const c of a) if (b.has(c)) return false;
  // Синонимы blue/lightblue считаем близкими только при совпадении; иначе конфликт.
  return true;
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  // 1. Собираем sitemap официального сайта.
  const urls = [];
  for (const sm of ['https://centek.ru/product-sitemap.xml', 'https://centek.ru/product-sitemap2.xml']) {
    const t = await fetchText(sm);
    if (t) for (const m of t.matchAll(/<loc>([^<]+)<\/loc>/g)) urls.push(m[1]);
  }
  const items = urls.map(u => ({ u, slug: norm(decodeURIComponent(u.split('/').filter(Boolean).pop() || '')) }));
  const models = new Map();
  for (const it of items) {
    const m = it.slug.match(/ct[a-z0-9]+/);
    if (m) {
      if (!models.has(m[0])) models.set(m[0], []);
      models.get(m[0]).push(it);
    }
  }
  console.error('centek sitemap', urls.length, 'models', models.size);

  const candidates = [];
  const rejected = [];
  for (const p of products) {
    if (photos[p.id]) continue;
    if (!/centek|\bCT-/i.test(p.title)) continue;
    const mm = p.title.match(/\bCT[-\s]?[A-Za-z0-9]+(?:[./-][A-Za-z0-9]+)*/i);
    if (!mm) continue;
    const base = norm(mm[0]);
    let cands = models.get(base) || [];
    if (!cands.length) {
      const prefixes = [...models.keys()].filter(k => base.startsWith(k) || k.startsWith(base)).sort((a, b) => b.length - a.length);
      if (prefixes.length) cands = models.get(prefixes[0]) || [];
    }
    if (!cands.length) continue;
    if (cands.length > 1) {
      const extra = (p.title.slice(mm.index + mm[0].length).match(/[A-Za-zА-Яа-я]{3,}/g) || []).map(norm).filter(Boolean);
      const best = cands.find(c => extra.some(w => c.slug.includes(w)));
      if (best) cands = [best];
    }
    candidates.push({ p, model: mm[0], cands });
  }
  console.error('centek candidates', candidates.length);

  // 2. Уникальные страницы, скачиваем HTML и проверяем соответствие.
  const pageCache = new Map();
  async function getPage(url) {
    if (pageCache.has(url)) return pageCache.get(url);
    const html = await fetchText(url);
    let res = null;
    if (html) {
      const title = ((html.match(/<title>([^<]+)<\/title>/) || [])[1] || '').trim();
      const og = (html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) || [])[1] || '';
      const imgs = [...new Set([...html.matchAll(/https?:\/\/centek\.ru\/wp-content\/uploads\/[^"'\s<>]+\.(?:jpe?g|png|webp)/gi)].map(m => m[0]))];
      res = { title, og, imgs };
    }
    pageCache.set(url, res);
    return res;
  }

  const existingAccepted = fs.existsSync(MAP_OUT) ? JSON.parse(fs.readFileSync(MAP_OUT, 'utf8')) : [];
  const existingById = new Map(existingAccepted.map(x => [x.id, x]));
  const queue = candidates.slice();
  const newlyAccepted = [];
  async function worker() {
    while (queue.length) {
      const { p, model, cands } = queue.shift();
      let chosen = null;
      const modelMatch = p.title.match(/\bCT[-\s]?[A-Za-z0-9]+(?:[./-][A-Za-z0-9]+)*/i);
      const ourHead = p.title.slice(0, modelMatch ? modelMatch.index : 30);
      const ourAcc = (ourHead.match(ACCESSORY) || [])[0];
      for (const c of cands) {
        const page = await getPage(c.u);
        if (!page) continue;
        const sim = similarity(p.title, page.title);
        const offAcc = (page.title.match(ACCESSORY) || [])[0];
        const pageText = (page.title + ' ' + c.slug + ' ' + page.og).toLowerCase();
        // Если товар — аксессуар, а официальная страница про сам прибор — не берём.
        if (ourAcc && !offAcc && !pageText.includes(ourAcc.toLowerCase())) {
          rejected.push({ id: p.id, sku: p.sku, title: p.title, pageTitle: page.title, url: c.u, reason: 'accessory' });
          continue;
        }
        // Не подменяем цвет: если у нас указан цвет, а на официальной странице другой.
        if (colorsConflict(p.sku + ' ' + p.title, page.title + ' ' + c.slug)) {
          rejected.push({ id: p.id, sku: p.sku, title: p.title, pageTitle: page.title, url: c.u, reason: 'color' });
          continue;
        }
        if (!page.og) continue;
        if (sim < 0.18) {
          rejected.push({ id: p.id, sku: p.sku, title: p.title, pageTitle: page.title, url: c.u, reason: 'sim', sim: Number(sim.toFixed(3)) });
          continue;
        }
        chosen = { page, url: c.u, sim, img: page.og };
        break;
      }
      if (chosen) {
        newlyAccepted.push({
          id: p.id, sku: p.sku, title: p.title,
          page: chosen.url, pageTitle: chosen.page.title,
          img: chosen.img, sim: Number(chosen.sim.toFixed(3))
        });
        // 3. Скачиваем фото и конвертируем.
        const dest = path.join(OUT_DIR, p.id + '.webp');
        let buf = null;
        const tries = [chosen.img];
        // Запасной вариант — первая картинка из галереи (обычно без -600x600).
        for (const im of chosen.page.imgs.slice(0, 6)) {
          if (!/-600x600|favicon|logo/i.test(im) && !tries.includes(im)) tries.push(im);
        }
        for (const im of tries) {
          const r = await fetchBuf(im, { headers: { 'Referer': chosen.url } });
          if (r && r.buf && r.buf.length > 1500) { buf = r.buf; chosen.download = im; break; }
        }
        if (buf) {
          try {
            await sharp(buf, { failOn: 'none' })
              .resize(640, 640, { fit: 'inside', withoutEnlargement: true })
              .flatten({ background: '#ffffff' })
              .webp({ quality: 80, effort: 5 })
              .toFile(dest);
            photos[p.id] = p.id + '.webp';
            newlyAccepted[newlyAccepted.length - 1].download = chosen.download;
          } catch (e) {
            rejected.push({ id: p.id, reason: 'sharp', err: String(e && e.message || e) });
          }
        } else {
          rejected.push({ id: p.id, reason: 'download', img: chosen.img });
        }
      }
      await new Promise(z => setTimeout(z, 80 + Math.floor(Math.random() * 60)));
    }
  }
  // Прогресс/сохранение по ходу работы
  const totalCand = candidates.length;
  let left = totalCand;
  await Promise.all(Array.from({ length: 6 }, () => worker()));
  // 4. Сохраняем карту и пересобираем photos.data.js.
  const allAccepted = [...existingAccepted, ...newlyAccepted];
  allAccepted.sort((a, b) => a.id - b.id);
  fs.writeFileSync(MAP_OUT, JSON.stringify(allAccepted, null, 2), 'utf8');
  fs.writeFileSync('C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\centek-rejected.json', JSON.stringify(rejected, null, 2), 'utf8');
  const ids = Object.keys(photos).map(Number).sort((a, b) => a - b);
  const map = {};
  for (const id of ids) map[id] = photos[id];
  fs.writeFileSync(path.join(ROOT, 'photos.data.js'),
    '// Автоматически собрано скриптами tools/fetch-*.js: реальные фото товаров.\n' +
    'window.DOMA_PHOTOS = ' + JSON.stringify(map) + ';\n', 'utf8');
  console.log(JSON.stringify({ candidates: totalCand, newlyAccepted: newlyAccepted.length, rejected: rejected.length, totalPhotos: ids.length }));
})();
