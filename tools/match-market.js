// Ищет недостающие товары в поиске Яндекс.Маркета и сохраняет кандидатов
// (название, описание, картинка, ссылка) для последующей строгой проверки.
// Запуск: node tools/match-market.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const OUT = 'C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\market-candidates.jsonl';
const ERR_OUT = 'C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\market-errors.json';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const sb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'products.data.js'), 'utf8'), sb);
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'photos.data.js'), 'utf8'), sb);
const products = sb.window.DOMA_PRODUCTS;
const photos = sb.window.DOMA_PHOTOS;

// ---------- нормализация и сходство ----------
const STOP = new Set(['для', 'и', 'в', 'на', 'с', 'из', 'по', 'со', 'от', 'до', 'или', 'к', 'как', 'под', 'при', 'без',
  'п', 'у', 'шт', 'кор', 'уп', 'арт', 'тм', 'см', 'мм', 'мл', 'л', 'г', 'кг', 'гр', 'вт', 'в', 'к', 'м', 'сек', 'гц', 'мач', 'мкм', 'бар',
  'new', 'серия', 'серии', 'цвет', 'цвета', 'н', 'р', 'цв', 'набор', 'из', 'предметов', 'предмета', 'предм', 'комплекте', 'компл']);
const PACK = /^(?:кор|шт|уп|п\/у|цена|арт|в\s*комп|компл|за\s*\d|по\s*\d)/i;

function cleanQuery(title) {
  let t = String(title || '');
  t = t.replace(/\(([^()]*)\)/g, (m, inner) => {
    if (PACK.test(inner.trim()) || /^[\d\s.,\/xх*+=№-]+$/i.test(inner.trim())) return ' ';
    return ' (' + inner.replace(/\s+/g, ' ').trim() + ') ';
  });
  t = t.replace(/\bп\/у\b/gi, ' ');
  t = t.replace(/\b\d+\/\d+(?:\/\d+)?\b/g, ' ');
  t = t.replace(/(^|\s)[xх]\d+\b/gi, ' ');
  t = t.replace(/[«»"“”]/g, ' ');
  t = t.replace(/\s+/g, ' ').trim();
  return t.slice(0, 130);
}

function normText(s) {
  return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim();
}
function stem(w) {
  if (w.length <= 4) return w;
  const suf = ['иями', 'ями', 'ами', 'ого', 'его', 'ому', 'ему', 'ыми', 'ими', 'ией', 'ией', 'ая', 'яя', 'ое', 'ее', 'ые', 'ие', 'ой', 'ей', 'ий', 'ый', 'ую', 'юю', 'ов', 'ев', 'ей', 'ам', 'ям', 'ах', 'ях', 'ом', 'ем', 'ы', 'и', 'а', 'я', 'о', 'е', 'у', 'ю', 'ь', 'й'];
  for (const s of suf) {
    if (w.length - s.length >= 4 && w.endsWith(s)) return w.slice(0, -s.length);
  }
  return w;
}
function tokSet(s) {
  const words = normText(s).split(' ').filter(Boolean);
  const out = new Set();
  for (let w of words) {
    if (STOP.has(w)) continue;
    if (/^\d+$/.test(w)) continue;
    if (w.length < 2) continue;
    if (/^(?:п|н|р|т|у)$/.test(w)) continue;
    out.add(stem(w));
  }
  return out;
}
function diceSets(A, B) {
  if (!A.size || !B.size) return { score: 0, cover: 0, precision: 0, common: [] };
  let inter = 0;
  const common = [];
  for (const w of A) if (B.has(w)) { inter++; common.push(w); }
  const cover = inter / A.size;
  const precision = inter / B.size;
  const score = (2 * inter) / (A.size + B.size);
  return { score, cover, precision, common };
}
function alnum(s) {
  return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]/g, '');
}
function extractModels(sku, title) {
  const models = [];
  const add = m => {
    const raw = String(m || '').trim().replace(/^[«»"“”(),;:.]+|[«»"“”(),;:.]+$/g, '');
    if (!raw) return;
    const low = raw.toLowerCase();
    if (low.length < 3 || low.length > 24) return;
    if (!/[a-z]/i.test(raw) || !/\d/.test(raw)) return;
    if (!/[A-Z]/.test(raw) && raw !== sku) return; // из названия берём только с заглавными латинскими
    if (/^(?:d|h|l|w)\d+/i.test(raw)) return;
    const k = alnum(raw);
    if (!k || k.length < 3) return;
    if (models.some(x => alnum(x) === k)) return;
    models.push(raw);
  };
  const skillTokens = String(sku || '').trim().split(/\s+/).filter(Boolean);
  for (const tok of skillTokens) {
    if (/^[оo]\d+$/i.test(tok)) continue;
    if (/[a-z]/i.test(tok) && /\d/.test(tok)) add(tok);
  }
  const re = /\b[A-Za-z][A-Za-z0-9]*(?:[-/][A-Za-z0-9]+)*\b/g;
  let m;
  const raw = String(title || '');
  while ((m = re.exec(raw))) {
    const tok = m[0];
    if (/[A-Z]/.test(tok) && /\d/.test(tok)) add(tok);
  }
  // также слитные модели вида XT1234 (заглавные латинские+цифры)
  models.sort((a, b) => alnum(b).length - alnum(a).length);
  return models;
}

// ---------- запрос к Маркету ----------
function extractMarketItems(h) {
  const key = '"inlineJsonLd":false,"items":[';
  let idx = h.indexOf(key);
  if (idx >= 0) idx += '"inlineJsonLd":false,"items":'.length;
  else {
    const s = h.indexOf('SearchSchemaOrg');
    if (s < 0) return null;
    idx = h.indexOf('"items":[', s);
    if (idx < 0) return null;
    idx += '"items":'.length;
  }
  if (h[idx] !== '[') return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = idx; i < h.length; i++) {
    const ch = h[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
    } else {
      if (ch === '"') inStr = true;
      else if (ch === '[') depth++;
      else if (ch === ']') {
        depth--;
        if (depth === 0) {
          try { return JSON.parse(h.slice(idx, i + 1)); } catch (e) { return null; }
        }
      }
    }
  }
  return null;
}

async function fetchMarket(q) {
  for (let a = 0; a < 3; a++) {
    try {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 35000);
      const r = await fetch('https://market.yandex.ru/search?text=' + encodeURIComponent(q), {
        headers: { 'User-Agent': UA, 'Accept-Language': 'ru-RU,ru;q=0.9', 'Accept': 'text/html,application/xhtml+xml' },
        signal: ctrl.signal
      });
      clearTimeout(to);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const h = await r.text();
      const items = extractMarketItems(h);
      if (!items) throw new Error('no-items-json len=' + h.length);
      return items;
    } catch (e) {
      await new Promise(z => setTimeout(z, 1200 + a * 1500));
    }
  }
  return null;
}

// ---------- цели ----------
const doneIds = new Set();
if (fs.existsSync(OUT)) {
  for (const line of fs.readFileSync(OUT, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { const j = JSON.parse(line); if (j && j.id) doneIds.add(j.id); } catch (e) {}
  }
}
const targets = [];
for (const p of products) {
  if (photos[p.id]) continue;
  if (doneIds.has(p.id)) continue;
  const q = cleanQuery(p.title);
  const words = q.replace(/[^A-Za-zА-Яа-яЁё0-9]+/g, ' ').trim().split(/\s+/).filter(w => w.length >= 2);
  if (!q || words.length < 1) continue;
  targets.push({ p, q, models: extractModels(p.sku, p.title) });
}
console.error('targets', targets.length, 'already done', doneIds.size);

let done = 0, ok = 0, empty = 0, err = 0;
const errors = [];
let writeQueue = [];

function scoreItems(item, items) {
  const ourSet = tokSet(item.p.title);
  const ourModels = item.models;
  const out = [];
  for (const it of items) {
    const name = String(it.name || '');
    const desc = String(it.description || '');
    const candText = name + ' ' + desc;
    const candAlnum = alnum(candText);
    let modelHit = null;
    let modelRequired = ourModels.length > 0;
    if (modelRequired) {
      const mainModel = ourModels[0];
      modelHit = candAlnum.includes(alnum(mainModel));
    }
    const d = diceSets(ourSet, tokSet(candText));
    let score = d.score;
    if (modelRequired && !modelHit) score = Math.min(score, 0.25);
    if (modelRequired && modelHit) score = score + 0.12;
    // лёгкий бонус/штраф за числа: если в названии кандидата есть числа, отсутствующие у нас, — штраф.
    out.push({
      productId: it.productId, sku: it.sku, name, desc: desc.slice(0, 220),
      image: it.image, url: it.url || '', price: it.price || 0,
      score: Number(Math.max(0, Math.min(1, score)).toFixed(3)),
      rawScore: Number(d.score.toFixed(3)),
      cover: Number(d.cover.toFixed(3)), precision: Number(d.precision.toFixed(3)),
      modelHit, modelMain: ourModels[0] || '',
      common: d.common.slice(0, 8)
    });
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, 5);
}

(async () => {
  let next = 0;
  const workers = 3;
  async function worker() {
    while (true) {
      const i = next++;
      if (i >= targets.length) break;
      const item = targets[i];
      const items = await fetchMarket(item.q);
      if (items === null) {
        errors.push({ id: item.p.id, sku: item.p.sku, title: item.p.title, q: item.q, reason: 'fetch' });
        err++;
      } else {
        const scored = scoreItems(item, items);
        const rec = {
          id: item.p.id, sku: item.p.sku, title: item.p.title, q: item.q, models: item.models,
          found: items.length, top: scored
        };
        writeQueue.push(JSON.stringify(rec) + '\n');
        ok++; if (!items.length) empty++;
      }
      done++;
      if (writeQueue.length >= 10) {
        fs.appendFileSync(OUT, writeQueue.join(''), 'utf8');
        writeQueue = [];
      }
      if (done % 25 === 0) {
        console.error('progress', done, '/', targets.length, 'ok', ok, 'empty', empty, 'err', err);
        fs.writeFileSync(ERR_OUT, JSON.stringify(errors, null, 2), 'utf8');
      }
      await new Promise(z => setTimeout(z, 350 + Math.floor(Math.random() * 350)));
    }
  }
  await Promise.all(Array.from({ length: workers }, () => worker()));
  if (writeQueue.length) fs.appendFileSync(OUT, writeQueue.join(''), 'utf8');
  fs.writeFileSync(ERR_OUT, JSON.stringify(errors, null, 2), 'utf8');
  console.log(JSON.stringify({ targets: targets.length, ok, empty, err }));
})();
