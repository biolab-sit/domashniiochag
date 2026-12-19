const fs = require('fs');
const path = require('path');
const { CATEGORIES, classify } = require('./taxonomy');

const root = path.join(__dirname, '..');
const csvPath = path.join(root, 'assortment.csv');
const outPath = path.join(root, 'products.data.js');

let raw = fs.readFileSync(csvPath, 'utf8').replace(/^\uFEFF/, '');

function parseCsv(t) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) {
      if (c === '"') {
        if (t[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else field += c;
    } else {
      if (c === '"') quoted = true;
      else if (c === ';') { row.push(field); field = ''; }
      else if (c === '\n') { row.push(field); field = ''; rows.push(row); row = []; }
      else if (c !== '\r') field += c;
    }
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const rows = parseCsv(raw);
const header = rows.shift().map(x => x.trim().toLowerCase());
const idx = {
  title: header.findIndex(h => h.includes('наимен')),
  stock: header.findIndex(h => h.includes('остат')),
  price: header.findIndex(h => h.includes('рознич') || h.includes('цена')),
  unit: header.findIndex(h => h.includes('ед')),
  sku: header.findIndex(h => h.includes('артик'))
};

function num(value) {
  if (value == null) return 0;
  const cleaned = String(value).replace(/\s|\u00a0/g, '').replace(',', '.').replace(/[^0-9.\-]/g, '');
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function cleanTitle(t) {
  return String(t || '')
    .replace(/^\s+/, '')
    .replace(/^[\s.,;:/\-–—"']+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const brandStop = new Set([
  'Набор','НАБОР','Контейнер','Кашпо','Чайник','Форма','Кружка','Нож','Вешалка','Сковорода','Утюг','Кастрюля','Н-р','Ваза','Стакан','Крышка','Элемент','Фонарь','Белье','Бельё','Подставка','Блендер','Коврик','Доска','ДОСКА','Фен','Сушилка','Миска','Ведро','Салатник','Весы','Корзина','Блюдо','БЛЮДО','Крючок','Чехол','Лента','Таз','Кувшин','Лампа','Банка','Щетка','Аккумулятор','Казан','Емкость','ЕМКОСТЬ','Тарелка','Свеча','Губка','Корзинка','Насадка','Пакет','Пакеты','Пылесос','Решетка','Сито','Турка','Ящик','Кофемолка','Лейка','Плитка','Удлинитель','Часы','Щипцы','Зеркало','Переходник','Пленка','Салфетка','Сахарница','Бокал','Держатель','Кронштейн','Масленка','Патрон','Подсвечник','Вентилятор','Диффузор','Замок','Коробка','Морозильный','Ножницы','Пепельница','Прищепки','Салфетница','Ложка','Кружки','Тарелки','Ножи','Формы','Контейнеры','Наборы','Сковороды','Кастрюли'
]);

function extractBrand(title) {
  const m = title.match(/^([A-Za-zА-Яа-яЁё][A-Za-zА-Яа-яЁё0-9&.\-]{1,22})\b/);
  if (!m) return 'Домашний очаг';
  const first = m[1].replace(/[.,]$/g, '');
  if (brandStop.has(first)) return 'Домашний очаг';
  const latin = /^[A-Za-z]/.test(first);
  const upperCyr = /^[А-ЯЁ]{2,}$/.test(first);
  if (latin || upperCyr) return first;
  if (['Идиллия','Бордо','Гладкий','Нежность','Медовый','Кристалл','Следопыт','Ромашка','Лаванда','Мята','Хром','Грей','Рио','Осло','Стокгольм','Туле','Велюр','Жемчуг','Сапфир','Рубин','Классика','Энергия'].includes(first)) return first;
  return 'Домашний очаг';
}

const imageKeys = [
  'plates','bowls','glasses','cups','teapot','pan','pots','utensils','cutlery','storage','baking','textile','kettle','table','board','colander','napkins','wine',
  'cleaning','tools','bulbs','garden','towels','soap','stationery','auto','appliance','mirror','vase','toys','disposable','candle','basket'
];
const imageIndex = Object.fromEntries(imageKeys.map((k, i) => [k, i]));

function imagesFor(category, title) {
  const t = title.toLowerCase();
  switch (category) {
    case 'Крупная техника':
      return ['appliance','kettle'];
    case 'Посуда и сервировка':
      if (t.includes('чайник') || t.includes('кофейн')) return ['teapot','kettle'];
      if (t.includes('бокал') || t.includes('рюмк') || t.includes('фужер') || t.includes('вино') || t.includes('штоф') || t.includes('декантер')) return ['wine','glasses'];
      if (t.includes('стакан') || t.includes('стопк')) return ['glasses','wine'];
      if (t.includes('чашк') || t.includes('кружк')) return ['cups','teapot'];
      if (t.includes('салатник') || t.includes('миска') || t.includes('пиала')) return ['bowls','plates'];
      if (t.includes('блюдо') || t.includes('селедочн') || t.includes('тарелк')) return ['plates','table'];
      return ['table','plates','bowls','cups'];
    case 'Кастрюли и сковороды':
      return t.includes('сковород') || t.includes('вок') || t.includes('казан') || t.includes('жаровн') ? ['pan','pots'] : ['pots','pan','baking'];
    case 'Кухонные принадлежности':
      if (t.includes('доск')) return ['board','utensils'];
      if (t.includes('дуршлаг') || t.includes('сито')) return ['colander','utensils'];
      if (t.includes('форм') || t.includes('выпеч') || t.includes('запек') || t.includes('противень')) return ['baking','utensils'];
      if (t.includes('ложк') || t.includes('вилк') || t.includes('прибор') || t.includes('нож') || t.includes('щипц')) return ['cutlery','utensils'];
      return ['utensils','board','cutlery','baking'];
    case 'Хранение и порядок':
      if (t.includes('корзин')) return ['basket','storage'];
      return ['storage','basket','toys'];
    case 'Текстиль и уют':
      if (t.includes('полотенц')) return ['towels','textile'];
      if (t.includes('салфетк') || t.includes('скатерт') || t.includes('клеенк')) return ['napkins','textile','table'];
      if (t.includes('коврик') || t.includes('плед') || t.includes('покрывал')) return ['textile','towels'];
      return ['textile','towels','napkins'];
    case 'Уборка и гигиена':
      if (t.includes('мыло') || t.includes('дозатор') || t.includes('ванн')) return ['soap','cleaning'];
      if (t.includes('полотенц')) return ['towels','textile'];
      return ['cleaning','soap'];
    case 'Красота и здоровье':
      return ['soap','towels'];
    case 'Инструменты и крепёж':
      return ['tools','board'];
    case 'Электрика и свет':
      if (t.includes('ламп') || t.includes('светильник') || t.includes('люстр') || t.includes('торшер') || t.includes('лент')) return ['bulbs','appliance'];
      return ['bulbs','tools'];
    case 'Сад и растения':
      if (t.includes('шланг') || t.includes('лейк')) return ['garden','tools'];
      return ['garden','vase'];
    case 'Техника для дома':
      if (t.includes('чайник')) return ['kettle','appliance'];
      return ['appliance','kettle'];
    case 'Канцелярия и творчество':
      if (t.includes('игруш') || t.includes('шахмат')) return ['toys','stationery'];
      return ['stationery','toys'];
    case 'Игрушки и детские товары':
      return ['toys','stationery'];
    case 'Одежда и аксессуары':
      return ['textile','towels'];
    case 'Авто и отдых':
      if (t.includes('мангал') || t.includes('шампур') || t.includes('пикник')) return ['disposable','basket','auto'];
      return ['auto','basket','disposable'];
    case 'Декор и интерьер':
      if (t.includes('свеч') || t.includes('подсвечник')) return ['candle','vase'];
      if (t.includes('зеркало')) return ['mirror','vase'];
      return ['vase','mirror','candle'];
    case 'Зоотовары':
      return ['basket','toys'];
    default:
      return ['basket','table','storage','utensils'];
  }
}

function hashCode(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0);
}

const featuredPatterns = [
  'Идиллия Тарелка плоская d25',
  'Corvus Кастрюля 4,25',
  'Caffe Espresso',
  'Сковорода LARA GREBLON',
  'Бордо Салатник 21х16',
  'Чайник завар. 1,0л',
  'ALLEGRA Бокалы',
  'Нежность" Контейнер 1,2л',
  'Полотенце махр.',
  'Bake Enjoy Форма круг',
  'Набор сомелье',
  'Корзинка д/хранен',
  'Цветочная композиция',
  'Плед',
  'Декоративный стеклянный подсвечник',
  'BY COLLECTION Доска разделочная',
  'Corvus Ковш 0,55',
  'стаканов 2шт 350мл',
  'Бордо Блюдо глубокое',
  'Ваза на ножке "Цветок" d15',
  'Швабра микрофиб.2-х стор',
  'Smartbuy one tools Двусторонная отвертка',
  'BY Светильник настольный',
  'Brayer, BR1055, Чайник электрический',
  'Camelion M147-SL',
  'NEW GALAXY Ароматизатор',
  'Тетрадь 96л.',
  'Салфетка'
];

// Служебные строки из выгрузки: не показываем в каталоге, но id-счётчик
// продолжаем вести по тем же правилам, чтобы не сломать привязку фото.
const SERVICE_RE = /^(излишки|корректировка документов.*|крах ссд|распродажа по \d+ руб\.?)$/i;

const products = [];
let id = 0;
const counts = {};
const subCounts = {};
const brandCounts = {};
const featuredUsed = new Set();

for (const r of rows) {
  const title = cleanTitle(r[idx.title]);
  if (!title || title.length < 3) continue;
  if (/^(итого|всего)$/i.test(title)) continue;

  const price = Math.round(num(r[idx.price]));
  const stockNum = num(r[idx.stock]);
  const stock = Math.max(0, Math.floor(stockNum));
  if (price <= 0 && stock <= 0) continue;

  id += 1;
  if (SERVICE_RE.test(title)) continue;

  const { category, subcategory } = classify(title);
  const brand = extractBrand(title);
  const sku = String(r[idx.sku] || '').trim();
  const unit = String(r[idx.unit] || '').trim() || 'шт';
  const hash = hashCode(title + '|' + id);

  const imgs = imagesFor(category, title);
  const img = imageIndex[imgs[hash % imgs.length]];

  let featured = 0;
  for (let p = 0; p < featuredPatterns.length; p++) {
    if (featuredUsed.has(p)) continue;
    if (title.toLowerCase().includes(featuredPatterns[p].toLowerCase()) && stock >= 1 && price >= 50) {
      featuredUsed.add(p);
      featured = p + 1;
      break;
    }
  }

  products.push({
    id, title, brand, category, subcategory,
    price, stock, unit, sku,
    img, featured
  });

  counts[category] = (counts[category] || 0) + 1;
  const subKey = category + ' / ' + subcategory;
  subCounts[subKey] = (subCounts[subKey] || 0) + 1;
  brandCounts[brand] = (brandCounts[brand] || 0) + 1;
}

// ---------- Группировка одинаковых товаров разных размеров ----------
// Из заголовка выделяем размерные токены (объём, диаметр, габариты, вес и т.п.),
// а остальной текст считаем «базой» товара. Совпадающая база + бренд + раздел
// + подраздел дают группу вариантов. Цвета, наборы, модели и бренды остаются в базе.
const NUM_RE = '\\d+(?:[.,]\\d+)?';
const UNIT_RE = '(?:мл|мкф|мм|см|кг|гр|л|м|г|вт|w|в|v|mah|дюйм[а-я]*|"|”|″)';
const PRE_RE = '(?<![a-zа-я0-9])';
const SIZE_RE = new RegExp(
  '(?:' + PRE_RE + '[dhl]\\s*=?\\s*' + NUM_RE + '(?:\\s*[хx*×]\\s*' + NUM_RE + ')*\\s*' + UNIT_RE + '(?![а-яa-z]))' +
  '|(?:' + PRE_RE + NUM_RE + '(?:\\s*' + UNIT_RE + ')?(?:\\s*[хx*×]\\s*' + NUM_RE + '(?:\\s*' + UNIT_RE + ')?){1,3}\\s*' + UNIT_RE + '(?![а-яa-z]))' +
  '|(?:' + PRE_RE + NUM_RE + '\\s*' + UNIT_RE + '(?![а-яa-z]))',
  'gi'
);

function sizeInfo(title) {
  const matches = [];
  SIZE_RE.lastIndex = 0;
  let m;
  while ((m = SIZE_RE.exec(title))) {
    const token = m[0].replace(/\s+/g, ' ').trim().toLowerCase();
    if (token) matches.push(token);
    if (m[0].length === 0) SIZE_RE.lastIndex++;
  }
  let labels = [];
  for (const token of matches) {
    if (!labels.includes(token)) labels.push(token);
  }
  if (labels.length > 1) labels = labels.filter(token => !/^\d+(?:[.,]\d+)?"$/.test(token));
  const base = title
    .replace(SIZE_RE, ' # ')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return { base, label: labels.join(' · ') };
}

function canonicalLabel(label) {
  return label
    .replace(/(\d),(\d+)/g, '$1.$2')
    .replace(/(\d+)\.0+(?=\s*(?:мл|л|мм|см|м|кг|гр|г|вт|w|в|v|mah))/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

const variantCandidates = new Map();
for (const p of products) {
  if (/гастроемкост|распродаж|брусок для заточки/i.test(p.title)) continue;
  const info = sizeInfo(p.title);
  if (!info.base || !info.label) continue;
  // Не группируем то, что не имеет буквенного названия после удаления размеров.
  if (!/[а-яa-z]{2}/.test(info.base)) continue;
  const key = [p.brand, p.category, p.subcategory, info.base].join('|');
  if (!variantCandidates.has(key)) variantCandidates.set(key, []);
  variantCandidates.get(key).push({ product: p, label: info.label });
}

let groupId = 0;
let groupedProducts = 0;
let groupCount = 0;
const groupReport = [];
for (const [, list] of variantCandidates) {
  if (list.length < 2 || list.length > 40) continue;
  const labels = list.map(x => x.label);
  if (new Set(labels.map(canonicalLabel)).size !== labels.length) continue;
  groupId += 1;
  groupCount += 1;
  groupedProducts += list.length;
  for (const { product, label } of list) {
    product.groupId = groupId;
    product.variantLabel = label;
  }
  groupReport.push({ groupId, size: list.length, key: [list[0].product.brand, list[0].product.category, list[0].product.subcategory, sizeInfo(list[0].product.title).base].join('|'), items: list.map(x => ({ id: x.product.id, sku: x.product.sku, label: x.label, title: x.product.title, price: x.product.price, stock: x.product.stock })) });
}

const imagesList = imageKeys.map(k => k);
const taxonomyOut = CATEGORIES.map(c => ({ name: c.name, icon: c.icon, subs: c.subs }));
const fileHeader = '/* Сгенерировано из assortment.csv — не редактировать вручную. */\n';
const content = fileHeader +
  'window.DOMA_IMAGES = ' + JSON.stringify(imagesList) + ';\n' +
  'window.DOMA_TAXONOMY = ' + JSON.stringify(taxonomyOut) + ';\n' +
  'window.DOMA_PRODUCTS = ' + JSON.stringify(products) + ';\n';

fs.writeFileSync(outPath, content, 'utf8');

const summaryLines = [];
summaryLines.push('products ' + products.length);
summaryLines.push('groups ' + groupCount + ', grouped products ' + groupedProducts);
Object.entries(counts).sort((a, b) => b[1] - a[1]).forEach(([c, v]) => summaryLines.push('cat ' + v + ' ' + c));
featuredPatterns.forEach((pat, i) => {
  const n = products.filter(p => p.title.toLowerCase().includes(pat.toLowerCase()) && p.stock >= 1 && p.price >= 50).length;
  summaryLines.push('pattern ' + (i + 1) + ' matches ' + n + ' :: ' + encodeURIComponent(pat));
});
products.filter(p => p.featured).sort((a, b) => a.featured - b.featured).forEach(p => summaryLines.push('featured ' + p.featured + ' | ' + p.id + ' | ' + p.price + ' | ' + p.stock + ' | ' + p.category + ' | ' + p.title));
fs.writeFileSync(path.join(__dirname, 'summary.txt'), summaryLines.join('\n'), 'utf8');
fs.writeFileSync(path.join(__dirname, 'variant-groups.json'), JSON.stringify(groupReport, null, 1), 'utf8');

console.log('products ' + products.length);
console.log('size ' + (Buffer.byteLength(content) / 1024).toFixed(0) + ' KB');
console.log('categories ' + Object.keys(counts).length);
console.log('groups ' + groupCount + ' / products ' + groupedProducts);
console.log('featured ' + products.filter(p => p.featured).length);
