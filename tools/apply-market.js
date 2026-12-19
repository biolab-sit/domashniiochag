// Разбирает кандидатов Яндекс.Маркета (market-candidates.jsonl), строго проверяет
// совпадение с нашими товарами и (в режиме --apply) скачивает фото в WebP.
// Запуск: node tools/apply-market.js --dry   (только анализ и отчёт)
//         node tools/apply-market.js --apply (скачать принятые фото и обновить карту)
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const sharp = require('C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\imgtool\\node_modules\\sharp');

const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'assets', 'photos');
const SRC = 'C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\market-candidates.jsonl';
const MAP_PATH = path.join(__dirname, 'market-map.json');
const REVIEW_TXT = 'C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\market-review.txt';
const BORDER_TXT = 'C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\market-borderline.txt';
const ACCEPT_TXT = 'C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\market-accepted.txt';
const MANUAL_PATH = path.join(__dirname, 'market-manual.json');
const RESULT_PATH = 'C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\market-result.json';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const MODE = process.argv.includes('--apply') ? 'apply' : 'dry';

const sb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'products.data.js'), 'utf8'), sb);
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'photos.data.js'), 'utf8'), sb);
const products = sb.window.DOMA_PRODUCTS;
const photos = sb.window.DOMA_PHOTOS;
const byId = new Map(products.map(p => [p.id, p]));

function alnum(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]/g, ''); }
function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

// ---------- цвета ----------
// ВАЖНО: в JS \b не работает с кириллицей — используем lookahead (?![а-яёa-z]).
const COLOR_STEMS = [
  ['white', /white|(?<![а-яё])бел(?:ый|ая|ое|ые|ую|ого|ом|ым|ой|ых|ыми|еньк\w*)?(?![а-яё])/],
  ['black', /black|ч[её]рн/],
  ['red', /(?<![a-z])red(?![a-z])|красн/],
  ['blue', /(?<![a-z])blue(?![a-z])|(?<![а-яё])син(?:ий|яя|ее|ие|его|ем|ю|им|их|ими|ей|ев\w*)?(?![а-яё])/],
  ['lightblue', /light ?blue|голуб/],
  ['green', /(?<![a-z])green(?![a-z])|зел[её]н/],
  ['grey', /(?<![a-z])gr[ae]y(?![a-z])|(?<![а-яё])сер(?:ый|ая|ое|ые|ого|ом|ым|ой|ых|ыми)?(?![а-яё])/],
  ['beige', /beige|беж[её]?\w*/],
  ['pink', /pink|розов/],
  ['turquoise', /turquoise|бирюз/],
  ['mint', /(?<![a-z])mint(?![a-z])|мятн/],
  ['violet', /violet|purple|фиолет|пурпур|сиренев|лилов/],
  ['lilac', /сиренев|лилов/],
  ['yellow', /yellow|ж[её]лт/],
  ['gold', /gold|золот|золотист/],
  ['silver', /silver|серебр/],
  ['brown', /brown|коричн/],
  ['burgundy', /burgundy|бордо|бордов/],
  ['graphite', /graphite|графит/],
  ['orange', /orange|оранж/],
  ['copper', /copper|медн(?:ый|ая|ое|ые|ого|ом)?(?![а-яё])/],
  ['transparent', /transparent|прозрачн|бесцветн|неокраш/],
  ['multi', /разноцвет|мультиколор|multicolor|multi-color/],
];
function colorsIn(t) { t = String(t || '').toLowerCase().replace(/ё/g, 'е'); const s = new Set(); for (const [n, re] of COLOR_STEMS) if (re.test(t)) s.add(n); return s; }
function colorCompatible(ourText, candText) {
  const a = colorsIn(ourText), b = colorsIn(candText);
  if (!a.size || !b.size) return true;
  if (a.has('multi') || b.has('multi')) return true;
  for (const c of a) if (b.has(c)) return true;
  const near = [['blue', 'lightblue'], ['grey', 'silver'], ['grey', 'graphite'], ['brown', 'beige'], ['gold', 'copper'], ['pink', 'lilac'], ['violet', 'lilac']];
  for (const [x, y] of near) if ((a.has(x) && b.has(y)) || (a.has(y) && b.has(x))) return true;
  return false;
}

// ---------- бренды ----------
const SKIP_BRAND = new Set(['led', 'usb', 'abs', 'pp', 'pvc', 'eva', 'crv', 'inox', 'max', 'mix', 'pro', 'mini', 'slim', 'kit', 'soft', 'touch',
  'gold', 'grey', 'black', 'white', 'red', 'blue', 'green', 'pink', 'gray', 'beige', 'silver', 'wood', 'steel', 'glass', 'home', 'office',
  'basic', 'lux', 'new', 'classic', 'style', 'active', 'sport', 'travel', 'premium', 'extra', 'total', 'super', 'ultra', 'mega', 'plus',
  'collection', 'time', 'love', 'best', 'gift', 'happy', 'family', 'friends', 'beauty', 'baby', 'kids', 'fishing', 'tools', 'color', 'colors',
  'with', 'and', 'the', 'set', 'line', 'light', 'lamp', 'fan', 'heat', 'cold', 'fresh', 'clean', 'power', 'energy']);
const GENERIC_WORDS = new Set([...SKIP_BRAND, 'для', 'and', 'the', 'with', 'decor', 'design', 'plus', 'pro', 'max', 'mini', 'premium', 'classic',
  'home', 'kitchen', 'bath', 'garden', 'car', 'auto', 'sport', 'travel', 'style', 'fashion', 'smart', 'digital', 'electric', 'automatic',
  'stainless', 'steel', 'plastic', 'glass', 'ceramic', 'wood', 'stone', 'cotton', 'bamboo', 'silicone', 'leather', 'paper', 'metal',
  'white', 'black', 'red', 'blue', 'green', 'grey', 'gray', 'pink', 'beige', 'brown', 'yellow', 'orange', 'violet', 'purple', 'silver', 'gold']);
function latinBrandTokens(title) {
  const out = [];
  const raw = String(title || '');
  for (const m of raw.matchAll(/[A-Za-z][A-Za-z0-9]{1,}/g)) {
    const w = m[0];
    const low = w.toLowerCase();
    if (GENERIC_WORDS.has(low)) continue;
    const i = m.index;
    const prev = raw[i - 1] || '';
    const next = raw[i + w.length] || '';
    if (/\d/.test(prev) || /\d/.test(next) || prev === '-' || prev === '_' || next === '-' || next === '/') continue;
    // короткие токены берём только если написаны целиком заглавными (NG, BY) или длиной >= 3
    if (w.length < 3 && w !== w.toUpperCase()) continue;
    if (!out.includes(low)) out.push(low);
  }
  return out;
}

// ---------- коды/модели ----------
function skuTokens(sku) {
  const raw = String(sku || '').toLowerCase().replace(/ё/g, 'е').trim();
  if (!raw) return [];
  const parts = [];
  for (let t of raw.split(/[\s,;]+/)) {
    const mO = t.match(/^[оo](\d{6})$/);
    if (mO) {
      const d = mO[1];
      parts.push(t, d, d.slice(0, 3) + '-' + d.slice(3));
      continue;
    }
    t = t.replace(/^[оo](?=\d)/, '');
    if (t.includes('/')) {
      if (t.length <= 15) parts.push(t);
      for (const p of t.split('/')) parts.push(p);
    } else parts.push(t);
  }
  const out = [];
  for (let t of parts) {
    t = t.replace(/^[^a-zа-я0-9]+|[^a-zа-я0-9]+$/g, '');
    if (!t || !/\d/.test(t)) continue;
    // отбрасываем размеры/единицы измерения вида "45см", "30вт", "500мл"
    if (/^\d+(?:[.,]\d+)?(?:см|мм|м|л|мл|кг|г|гр|вт|w|шт|мкм|гц|мач|в)$/i.test(t)) continue;
    const k = alnum(t);
    if (k.length < 3 || k.length > 14) continue;
    if (/^\d+$/.test(k) && k.length < 4) continue;
    if (out.some(x => x.t === t)) continue;
    out.push({ t, k, pureDigits: /^\d+$/.test(k) });
  }
  return out;
}
function translitRu(s) {
  const map = { 'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'e', 'ж': 'zh', 'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'kh', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'shch', 'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya' };
  return String(s || '').toLowerCase().replace(/[а-яё]/g, ch => map[ch] !== undefined ? map[ch] : ch);
}
function slugOk(name, url) {
  const m = String(url || '').match(/\/card\/([^/]+)(?:\/|$)/);
  if (!m) return true;
  const slug = m[1];
  if (!slug || /^\d+$/.test(slug)) return true;
  const slugTokens = slug.split('-').filter(x => /^[a-z]{3,}$/.test(x));
  if (!slugTokens.length) return true;
  const nameTok = translitRu(name).split(/[^a-z0-9]+/).filter(x => x.length >= 3 && !/^\d+$/.test(x));
  const rawLatin = String(name || '').toLowerCase().split(/[^a-z0-9]+/).filter(x => x.length >= 3);
  const all = nameTok.concat(rawLatin);
  for (const st of slugTokens) {
    if (all.some(nt => nt === st || (st.length >= 4 && nt.startsWith(st)) || (nt.length >= 4 && st.startsWith(nt.slice(0, Math.min(nt.length, 5)))))) return true;
  }
  // допускаем транслит-варианты (y/j, kh/h, ts/c, yu/iu, ya/ia) через грубое сравнение скелетов
  const skel = w => w.replace(/kh/g, 'h').replace(/ts/g, 'c').replace(/yu/g, 'u').replace(/ya/g, 'a').replace(/y/g, 'i').replace(/j/g, 'i').replace(/ph/g, 'f').replace(/v/g, 'v').replace(/e/g, 'i').replace(/o/g, 'a').replace(/z/g, 's').replace(/k/g, 'c').replace(/w/g, 'v');
  for (const st of slugTokens) {
    const ss = skel(st);
    if (all.some(nt => { const ns = skel(nt); return ns.length >= 4 && ss.length >= 4 && (ns.startsWith(ss.slice(0, 4)) || ss.startsWith(ns.slice(0, 4))); })) return true;
  }
  return false;
}
function tokenInText(tok, textLower) {
  const chunks = tok.t.split(/[^a-zа-я0-9]+/).filter(Boolean);
  if (!chunks.length) return false;
  const pat = chunks.map(escRe).join('[\\s\\-/–]*');
  let re;
  if (tok.pureDigits) re = new RegExp('(?<![0-9a-zа-я])' + pat + '(?![0-9a-zа-я])(?![-/][a-zа-я])', 'i');
  else re = new RegExp('(?<![0-9a-zа-я])' + pat + '(?![0-9a-zа-я])', 'i');
  return re.test(textLower);
}
function modelInText(model, textLower) {
  const chunks = String(model).toLowerCase().replace(/ё/g, 'е').split(/[^a-zа-я0-9]+/).filter(Boolean);
  if (!chunks.length || alnum(model).length < 3) return false;
  const pat = chunks.map(escRe).join('[\\s\\-/–]*');
  const re = new RegExp('(?<![0-9a-zа-я])' + pat + '(?![0-9a-zа-я])', 'i');
  return re.test(textLower);
}
const STANDARD_CODE = /^(?:e\d{2}|ip\d+|lr\d{2}|bl\d|pk\d|aa+|aaa+|usb|led|smd|gu\d+(?:\.\d+)?|mr\d+|t\d|r7s|s\d{2}|g\d{1,2}|h\d{1,2}|a\d{2}|st\d{2}|d\d|w\d|l\d|h\d)$/i;
function extractModels(sku, title) {
  const models = [];
  const add = m => {
    const raw = String(m || '').trim();
    if (raw.length < 4 || raw.length > 44) return;
    const low = raw.toLowerCase();
    if (!/[a-z]/.test(low) || !/\d/.test(low)) return;
    if (/^(?:d|h|l|w)\d+$/i.test(low)) return;
    const k = alnum(low);
    if (k.length < 4) return;
    if (STANDARD_CODE.test(low.replace(/[-/]/g, ''))) return;
    if (models.some(x => alnum(x) === k)) return;
    models.push(raw);
  };
  const skuTokensRaw = String(sku || '').split(/[\s,;]+/).filter(Boolean);
  for (let tok of skuTokensRaw) {
    if (/^[оo]\d+$/i.test(tok)) continue;
    tok = tok.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '');
    if (/[a-z]/i.test(tok) && /\d/.test(tok) && /[A-Za-z]/.test(tok)) add(tok);
  }
  const rawTitle = String(title || '');
  // слитные/дефисные модели: GLDEN-WA60-14..., CT-0039, LFL-3001, G104
  for (const m of rawTitle.matchAll(/\b[A-Z][A-Z0-9]*(?:[-/][A-Z0-9]+)*\b/g)) {
    const tok = m[0];
    if (/\d/.test(tok)) add(tok);
  }
  // модели с пробелом между буквами и цифрами: "GL 0351", "EN 503"
  for (const m of rawTitle.matchAll(/\b[A-Z]{1,4}[- ]\d{2,5}(?:[-/][A-Z0-9]+)*\b/g)) add(m[0]);
  models.sort((a, b) => alnum(b).length - alnum(a).length);
  return models;
}

// ---------- числовые конфликты ----------
function cleanOurTitle(title) {
  return String(title || '')
    .replace(/\([^()]*\)/g, ' ')
    .replace(/\b\d+\/\d+(?:\/\d+)?\b/g, ' ')
    .replace(/(^|\s)[xх]\d+\b/gi, ' ')
    .replace(/\s+/g, ' ').trim();
}
const NUM_END = '(?![а-яёa-z0-9])';
function volumeSet(text) {
  const out = new Set();
  const low = String(text || '').toLowerCase().replace(/(\d),(\d)/g, '$1.$2');
  for (const m of low.matchAll(new RegExp('(\\d+(?:\\.\\d+)?)\\s*(мл|л)' + NUM_END, 'g'))) {
    let v = Number(m[1]);
    if (m[2] === 'мл') v = v / 1000;
    if (v > 0) out.add(v.toFixed(3));
  }
  return out;
}
function weightSet(text) {
  const out = new Set();
  const low = String(text || '').toLowerCase().replace(/(\d),(\d)/g, '$1.$2');
  for (const m of low.matchAll(new RegExp('(\\d+(?:\\.\\d+)?)\\s*(кг|гр|г)' + NUM_END, 'g'))) {
    let v = Number(m[1]);
    if (m[2] === 'кг') v *= 1000;
    if (v > 0) out.add(String(Math.round(v)));
  }
  return out;
}
function countSet(text) {
  const out = new Set();
  const low = String(text || '').toLowerCase();
  for (const m of low.matchAll(new RegExp('(\\d+)\\s*(?:шт|штук[аи]?|предмет[аов]*|пр\\.)' + NUM_END, 'g'))) out.add(String(Number(m[1])));
  return out;
}
function powerSet(text) {
  const out = new Set();
  const low = String(text || '').toLowerCase().replace(/(\d),(\d)/g, '$1.$2');
  for (const m of low.matchAll(new RegExp('(\\d+(?:\\.\\d+)?)\\s*(?:вт|w)' + NUM_END, 'g'))) out.add(String(Number(m[1])));
  // кВт → Вт
  for (const m of low.matchAll(new RegExp('(\\d+(?:\\.\\d+)?)\\s*квт' + NUM_END, 'g'))) out.add(String(Math.round(Number(m[1]) * 1000)));
  return out;
}
function mahSet(text) {
  const out = new Set();
  const low = String(text || '').toLowerCase().replace(/(\d),(\d)/g, '$1.$2');
  for (const m of low.matchAll(new RegExp('(\\d+(?:\\.\\d+)?)\\s*(?:мач|mah|а-?ч|ah)' + NUM_END, 'g'))) {
    let v = Number(m[1]);
    if (/а-?ч|ah/.test(m[2])) v *= 1000;
    out.add(String(Math.round(v)));
  }
  return out;
}
function dimSet(text) {
  const out = new Set();
  const low = String(text || '').toLowerCase().replace(/(\d),(\d)/g, '$1.$2').replace(/[xх*×]/g, 'x');
  // цепочки размеров: 26х12х38см, 50 мм х 50 м, 24x37
  const re = /(\d+(?:\.\d+)?)(?:\s*x\s*(\d+(?:\.\d+)?))*(?:\s*x\s*(\d+(?:\.\d+)?))?\s*(см|мм)(?![а-яёa-z])/g;
  // проще: находим числа, и смотрим, что после цепочки стоит см/мм
  for (const m of low.matchAll(/(\d+(?:\.\d+)?)(?:\s*x\s*\d+(?:\.\d+)?)*\s*(см|мм)(?![а-яёa-z])/g)) {
    const chain = m[0].replace(/\s*(см|мм)$/, '');
    const unit = m[2];
    for (const num of chain.split('x')) {
      const v = Number(num.trim());
      if (!isFinite(v)) continue;
      const cm = unit === 'мм' ? v / 10 : v;
      out.add(String(Math.round(cm * 10) / 10));
    }
  }
  return out;
}
function batterySizeSet(text) {
  const out = new Set();
  const t = String(text || '').toLowerCase();
  if (/(?<![a-z])aa(?![a-z])/.test(t)) out.add('aa');
  if (/(?<![a-z])aaa(?![a-z])/.test(t)) out.add('aaa');
  for (const m of t.matchAll(/(?<![\d])(18650|21700|14500|26650|16340|18350|10440|cr123a?)(?![\d])/g)) out.add(m[1].replace(/a$/, ''));
  return out;
}
function setsConflict(a, b) {
  if (!a.size || !b.size) return false;
  for (const x of a) if (b.has(x)) return false;
  return true;
}
function articleCodes(s) {
  const out = [];
  for (const m of String(s || '').toLowerCase().matchAll(/(?<![\d])(\d{2,4})-(\d{2,4})(?![\d])/g)) out.push(m[1] + '-' + m[2]);
  return [...new Set(out)];
}
function hasArticleConflict(ourSku, candName) {
  const ourLower = String(ourSku || '').toLowerCase().trim();
  // наши собственные артикулы-шаблоны + производные от "о123456" → "123-456"
  const mO = ourLower.match(/^[оo](\d{6})$/);
  let ours = articleCodes(ourLower);
  if (mO) ours.push(mO[1].slice(0, 3) + '-' + mO[1].slice(3));
  // если наш SKU просто 6 цифр без префикса, тоже допускаем сравнение с ddd-ddd только если он совпадает
  if ({}.toString.call(ours) === '') {}
  ours = [...new Set(ours)];
  const cand = articleCodes(candName);
  if (!cand.length) return false;
  if (ours.length) return cand.some(c => !ours.includes(c));
  // если у нас 6-значный числовой SKU — кандидат с ddd-ddd другого товара считаем конфликтом
  if (/^\d{6}$/.test(ourLower)) {
    const derived = ourLower.slice(0, 3) + '-' + ourLower.slice(3);
    return cand.some(c => c !== derived);
  }
  return false;
}

function evaluate(rec, p) {
  const ourTitle = p.title;
  const ourText = p.title + ' ' + (p.sku || '');
  const codes = skuTokens(p.sku);
  const ourModels = extractModels(p.sku, p.title);
  const mainModel = ourModels[0] || '';
  const ourBrands = latinBrandTokens(p.title);
  const cleanTitle = cleanOurTitle(p.title);
  const ourVolume = volumeSet(cleanTitle), ourWeight = weightSet(cleanTitle), ourCount = countSet(cleanTitle);
  const ourPower = powerSet(cleanTitle), ourMah = mahSet(cleanTitle), ourDim = dimSet(cleanTitle), ourBat = batterySizeSet(cleanTitle);
  const out = [];
  for (const t of rec.top || []) {
    const candText = t.name + ' ' + (t.desc || '');
    const candRaw = candText.toLowerCase();
    const candAlnum = alnum(candText);
    const candClean = cleanOurTitle(t.name);
    let codeHit = null;
    for (const c of codes) if (tokenInText(c, candRaw)) { codeHit = c.t; break; }
    const modelHit = mainModel ? modelInText(mainModel, candRaw) : false;
    const strongHit = !!(codeHit || (mainModel && modelHit));
    // пересчёт оценки с учётом обязательного наличия модели
    let rawScore = typeof t.rawScore === 'number' ? t.rawScore : t.score;
    let score = rawScore;
    if (mainModel) {
      if (modelHit) score = rawScore + 0.12;
      else score = Math.min(rawScore, 0.25);
    }
    score = Number(Math.max(0, Math.min(1, score)).toFixed(3));
    const colorOk = colorCompatible(ourText, candText);
    const brandMissing = ourBrands.length > 0 && !ourBrands.some(b => candAlnum.includes(b.replace(/[^a-z0-9]/g, '')));
    const articleConflict = hasArticleConflict(p.sku, t.name);
    const volumeConflict = setsConflict(ourVolume, volumeSet(candClean));
    const weightConflict = setsConflict(ourWeight, weightSet(candClean));
    const candCount = countSet(candClean);
    const ourIsSet = /набор|комплект|сет\b|пар[аы]?\b/i.test(ourTitle);
    const countConflict = setsConflict(ourCount, candCount) ||
      (!ourCount.size && !ourIsSet && [...candCount].some(v => Number(v) > 1));
    const powerConflict = setsConflict(ourPower, powerSet(candClean));
    const mahConflict = setsConflict(ourMah, mahSet(candClean));
    const batConflict = setsConflict(ourBat, batterySizeSet(candClean));
    // размеры: если у нас и у кандидата есть размеры в см/мм и ни один не совпал — конфликт
    const dimConflict = setsConflict(ourDim, dimSet(candClean));
    // если наш SKU — чистое число из 5-8 цифр, а в названии кандидата есть другое число той же длины — конфликт
    let numericSkuConflict = false;
    const ourSkuTrim = String(p.sku || '').trim();
    if (/^\d{5,8}$/.test(ourSkuTrim)) {
      const reNum = new RegExp('(?<!\\d)\\d{' + ourSkuTrim.length + '}(?!\\d)', 'g');
      const nums = [...t.name.matchAll(reNum)].map(x => x[0]).filter(n => n !== ourSkuTrim);
      // исключаем числа, являющиеся частью артикула с дефисом (например 302-017)
      const filtered = nums.filter(n => {
        const idx = t.name.indexOf(n);
        const before = t.name[idx - 1] || '', after = t.name[idx + n.length] || '';
        return !(before === '-' || after === '-');
      });
      if (filtered.length) numericSkuConflict = true;
    }
    const slugBad = !slugOk(t.name, t.url);
    const anyConflict = articleConflict || volumeConflict || weightConflict || countConflict || powerConflict || mahConflict || batConflict || dimConflict || numericSkuConflict || slugBad || !colorOk;
    out.push({
      ...t, score, rawScore, codeHit, modelMain: mainModel, modelHit, modelHitStrict: modelHit,
      strongHit, colorOk, brandMissing, articleConflict, volumeConflict, weightConflict, countConflict,
      powerConflict, mahConflict, batConflict, dimConflict, numericSkuConflict, slugBad, anyConflict,
      ourBrands, ourModels
    });
  }
  return out;
}

function decide(p, evals, manual) {
  if (manual.reject && manual.reject.includes(p.id)) return { action: 'reject', reason: 'manual-reject', pick: null };
  const forced = manual.accept && manual.accept.find(x => x.id === p.id);
  if (forced) {
    const cand = evals.find(e => e.image === forced.image || e.productId === String(forced.productId));
    if (cand) return { action: 'accept', reason: 'manual-accept', pick: cand };
  }
  if (!evals.length) return { action: 'none', reason: 'no-candidates', pick: null };
  // 1) Точный артикул / модель (без любых конфликтов атрибутов).
  const strongs = evals.filter(e => e.strongHit && !e.anyConflict).sort((a, b) => b.score - a.score);
  for (const e of strongs) {
    const digitCode = e.codeHit && /^\d+$/.test(e.codeHit);
    const lenCode = e.codeHit ? alnum(e.codeHit).length : 0;
    const minScore = digitCode && lenCode <= 4 ? 0.35 : 0.2;
    if (e.score >= minScore) {
      if (!e.codeHit && e.rawScore < 0.16) continue;
      // модель без кода: требуем достаточно длинную модель и совпадение бренда
      if (!e.codeHit && alnum(e.modelMain).length < 5) continue;
      if (!e.codeHit && e.brandMissing) continue;
      return { action: 'accept', reason: e.codeHit ? 'code' : 'model', pick: e };
    }
  }
  const sorted = [...evals].sort((a, b) => b.score - a.score);
  const best = sorted[0];
  if (!best) return { action: 'none', reason: 'no-candidates', pick: null };
  if (!best.colorOk) return { action: 'reject', reason: 'color', pick: best };
  if (best.articleConflict) return { action: 'reject', reason: 'article', pick: best };
  if (best.volumeConflict) return { action: 'reject', reason: 'volume', pick: best };
  if (best.weightConflict) return { action: 'reject', reason: 'weight', pick: best };
  if (best.countConflict) return { action: 'reject', reason: 'count', pick: best };
  if (best.powerConflict) return { action: 'reject', reason: 'power', pick: best };
  if (best.mahConflict) return { action: 'reject', reason: 'mah', pick: best };
  if (best.batConflict) return { action: 'reject', reason: 'bat', pick: best };
  if (best.dimConflict) return { action: 'reject', reason: 'dim', pick: best };
  if (best.numericSkuConflict) return { action: 'reject', reason: 'numsku', pick: best };
  if (best.slugBad) return { action: 'reject', reason: 'slug', pick: best };
  if (best.brandMissing) return { action: 'reject', reason: 'brand', pick: best };
  if (best.score >= 0.85 && best.rawScore >= 0.8) return { action: 'accept', reason: 'similarity', pick: best };
  if (best.score >= 0.55) return { action: 'borderline', reason: 'low-score', pick: best };
  return { action: 'reject', reason: 'low-score', pick: best };
}

function fmt(p, d, t, extra) {
  return `\n[${p.id}] ${extra || ''} score=${t.score} raw=${t.rawScore} code=${t.codeHit || ''} model=${t.modelMain || ''}/${t.modelHit || false} colorOk=${t.colorOk} article=${t.articleConflict} vol=${t.volumeConflict} wt=${t.weightConflict} cnt=${t.countConflict} pow=${t.powerConflict} mah=${t.mahConflict} bat=${t.batConflict} dim=${t.dimConflict} brandMissing=${t.brandMissing}\nOUR [${p.sku}] ${p.title}\nCAND: ${t.name}\nDESC: ${t.desc || ''}\nURL: ${t.url}\nIMG: ${t.image}\n`;
}

(async () => {
  const lines = fs.existsSync(SRC) ? fs.readFileSync(SRC, 'utf8').split('\n').filter(Boolean) : [];
  const recs = [];
  for (const l of lines) { try { recs.push(JSON.parse(l)); } catch (e) {} }
  const manual = fs.existsSync(MANUAL_PATH) ? JSON.parse(fs.readFileSync(MANUAL_PATH, 'utf8')) : { accept: [], reject: [] };
  const existingMap = fs.existsSync(MAP_PATH) ? JSON.parse(fs.readFileSync(MAP_PATH, 'utf8')) : [];
  const mapById = new Map(existingMap.map(x => [x.id, x]));
  const decisions = [];
  let review = '', border = '';
  const counts = {};
  const acceptedDump = [];
  for (const rec of recs) {
    const p = byId.get(rec.id);
    if (!p) continue;
    if (photos[p.id] && !mapById.has(p.id)) continue;
    const evals = evaluate(rec, p);
    const d = decide(p, evals, manual);
    counts[d.action + ':' + d.reason] = (counts[d.action + ':' + d.reason] || 0) + 1;
    decisions.push({ rec, p, d });
    if (d.action === 'accept' && d.pick) {
      const t = d.pick;
      acceptedDump.push({ id: p.id, sku: p.sku, title: p.title, reason: d.reason, pick: t });
      if (d.reason !== 'code' && d.reason !== 'model') review += fmt(p, d, t, d.reason);
    } else if (d.action === 'borderline' && d.pick) {
      border += fmt(p, d, d.pick, 'borderline');
    }
  }
  fs.writeFileSync(REVIEW_TXT, JSON.stringify(counts, null, 2) + '\n' + review, 'utf8');
  fs.writeFileSync(BORDER_TXT, JSON.stringify(counts, null, 2) + '\n' + border, 'utf8');
  // (выгрузка принятых делается ниже, после дедупликации)
  let accepts = decisions.filter(x => x.d.action === 'accept' && x.d.pick);
  // Один и тот же товар Маркета (productId или картинка) не должен закрывать разные наши товары с разными вариантами.
  {
    const parent = accepts.map((_, i) => i);
    const find = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
    const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[b] = a; };
    const byPid = new Map(), byImg = new Map();
    accepts.forEach((a, i) => {
      const pid = String(a.d.pick.productId || '');
      const img = String(a.d.pick.image || '');
      if (pid) { if (byPid.has(pid)) union(byPid.get(pid), i); else byPid.set(pid, i); }
      if (img) { if (byImg.has(img)) union(byImg.get(img), i); else byImg.set(img, i); }
    });
    const idxGroups = new Map();
    accepts.forEach((_, i) => { const r = find(i); if (!idxGroups.has(r)) idxGroups.set(r, []); idxGroups.get(r).push(accepts[i]); });
    const groups = new Map([...idxGroups.entries()].map(([k, v]) => [String(k), v]));
    const drop = new Set();
    for (const [key, arr] of groups) {
      if (arr.length < 2) continue;
      const candText = (arr[0].d.pick.name + ' ' + (arr[0].d.pick.desc || ''));
      const ourColorSets = arr.map(a => colorsIn(a.p.title + ' ' + (a.p.sku || '')));
      const distinct = new Set(ourColorSets.map(s => [...s].sort().join(',')));
      if (distinct.size > 1) {
        // варианты различаются цветами — оставляем только те, чей цвет есть в карточке
        for (let i = 0; i < arr.length; i++) {
          const a = arr[i];
          if (!colorCompatible(a.p.title + ' ' + (a.p.sku || ''), candText)) drop.add(a.p.id);
        }
        const kept = arr.filter(a => !drop.has(a.p.id));
        if (kept.length > 1) {
          // если цвет в карточке не указан — оставляем только лучший
          if (!colorsIn(candText).size) for (const a of kept.slice(1)) drop.add(a.p.id);
        }
      } else {
        // одинаковые/неразличимые варианты — оставляем лучший
        arr.sort((x, y) => y.d.pick.score - x.d.pick.score);
        for (const a of arr.slice(1)) drop.add(a.p.id);
      }
    }
    if (drop.size) {
      accepts = accepts.filter(a => !drop.has(a.p.id));
      console.error('dedup dropped', drop.size);
    }
  }
  fs.writeFileSync(ACCEPT_TXT, accepts.map(a => {
    const t = a.d.pick;
    return `\n[${a.p.id}] ${a.d.reason} sc=${t.score} raw=${t.rawScore} code=${t.codeHit || ''} model=${t.modelMain || ''}/${t.modelHit || false}\nOUR [${a.p.sku}] ${a.p.title}\nCAND: ${t.name}\nDESC: ${t.desc || ''}\nURL: ${t.url}\nIMG: ${t.image}\n`;
  }).join(''), 'utf8');
  console.error('decisions', JSON.stringify(counts));

  if (MODE === 'dry') {
    fs.writeFileSync(RESULT_PATH, JSON.stringify({ mode: 'dry', counts, acceptedIds: accepts.map(x => x.p.id) }, null, 2), 'utf8');
    console.log(JSON.stringify({ mode: 'dry', accepted: accepts.length, counts }));
    return;
  }

  async function fetchBuf(url) {
    for (let a = 0; a < 4; a++) {
      try {
        const ctrl = new AbortController();
        const to = setTimeout(() => ctrl.abort(), 30000);
        const r = await fetch(url, { headers: { 'User-Agent': UA, 'Referer': 'https://market.yandex.ru/' }, signal: ctrl.signal });
        clearTimeout(to);
        if (r.status === 404) return null;
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return Buffer.from(await r.arrayBuffer());
      } catch (e) { await new Promise(z => setTimeout(z, 700 + a * 800)); }
    }
    return null;
  }
  const queue = accepts.slice();
  const accepted = [], failed = [];
  async function worker() {
    while (queue.length) {
      const item = queue.shift();
      const { p, d } = item;
      const t = d.pick;
      try {
        const buf = await fetchBuf(t.image);
        if (!buf || buf.length < 1000) { failed.push({ id: p.id, reason: 'download', img: t.image }); continue; }
        const dest = path.join(OUT_DIR, p.id + '.webp');
        await sharp(buf, { failOn: 'none' })
          .resize(640, 640, { fit: 'inside', withoutEnlargement: true })
          .flatten({ background: '#ffffff' })
          .webp({ quality: 80, effort: 5 })
          .toFile(dest);
        photos[p.id] = p.id + '.webp';
        const entry = {
          id: p.id, sku: p.sku, title: p.title, page: t.url, pageTitle: t.name,
          img: t.image, price: t.price, productId: t.productId, reason: d.reason,
          codeHit: t.codeHit || '', modelMain: t.modelMain || '', modelHit: t.modelHitStrict || false,
          score: t.score, rawScore: t.rawScore, desc: t.desc || '', download: t.image
        };
        accepted.push(entry);
        mapById.set(p.id, entry);
      } catch (e) {
        failed.push({ id: p.id, reason: String(e && e.message || e) });
      }
      await new Promise(z => setTimeout(z, 60));
    }
  }
  await Promise.all(Array.from({ length: 5 }, () => worker()));
  const all = [...mapById.values()].sort((a, b) => a.id - b.id);
  fs.writeFileSync(MAP_PATH, JSON.stringify(all, null, 2), 'utf8');
  fs.writeFileSync(RESULT_PATH, JSON.stringify({ mode: 'apply', accepted: accepted.length, failed, counts }, null, 2), 'utf8');
  const ids = Object.keys(photos).map(Number).sort((a, b) => a - b);
  const map = {};
  for (const id of ids) map[id] = photos[id];
  fs.writeFileSync(path.join(ROOT, 'photos.data.js'),
    '// Автоматически собрано скриптами tools/fetch-*.js: реальные фото товаров.\n' +
    'window.DOMA_PHOTOS = ' + JSON.stringify(map) + ';\n', 'utf8');
  console.log(JSON.stringify({ mode: 'apply', accepted: accepted.length, failed: failed.length, totalPhotos: ids.length, counts }));
})();
