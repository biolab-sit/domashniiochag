const fs = require('fs');
const path = require('path');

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

const categories = [
  'Посуда и сервировка',
  'Кастрюли и сковороды',
  'Кухонные принадлежности',
  'Хранение и порядок',
  'Текстиль и уют',
  'Уборка и гигиена',
  'Инструменты и крепёж',
  'Электрика и свет',
  'Сад и растения',
  'Техника для дома',
  'Канцелярия и творчество',
  'Авто и отдых',
  'Декор и интерьер',
  'Разное'
];

const rules = [
  { name: 'Авто и отдых', k: ['автомобил','авто','шторк','домкрат','трос','руль','шин ','мангал','шампур','уголь','палатк','спальник','термос','туризм','рыбалк','барбекю','пикник','надувн','велосипед','самокат','санки','батут','шезлонг','зонт','ароматизатор'] },
  { name: 'Канцелярия и творчество', k: ['тетрад','ручк','карандаш','блокнот','папк','краск','кист','пластилин','альбом','дневник','файл','маркер','стерк','ластик','линейк','точилка','пенал','картон','гуаш','акварел','творч','клей-карандаш','кнопк','скрепк','дырокол','степлер','конверт','открытк','ежедневник','наклейк','фломастер','бумаг'] },
  { name: 'Техника для дома', k: ['холодильник','морозильн','ларь','микроволнов','мультиварк','кофеварк','блендер','миксер','тостер','утюг','пылесос','вентилятор','обогревател','приемник','телевизор','стиральн','техника','фен','электрочайник','чайник электр','мясорубка электр','соковыжималка','кофемолка','машинка д/стриж','весы торгов','весы электр','выпрямитель','плойка','сушилка д/обуви','мухобойка','швейная'] },
  { name: 'Электрика и свет', k: ['лампочк','лампа','светильник','батарейк','аккумулятор','удлинител','провод','кабел','розетк','выключател','адаптер','зарядн','фонар','гирлянд','электр','патрон','абажур','люстр','торшер','тройник','переходник','кронштейн','стабилизатор','щиток'] },
  { name: 'Инструменты и крепёж', k: ['отвертк','ключ','молоток','плоскогубц','кусачк','пила','напильник','сверл','шуруп','саморез','гвозд','дюбел','замок','петл','рулетк','уровень','стремянк','лестниц','изолент','стяжк','крепеж','гайк','болт','шайб','анкер','инструмент','стаместк','рубанок','точил','метчик','тиск','клеев','клей','клейк','лента','скотч','шпаклевк','герметик','монтажн'] },
  { name: 'Сад и растения', k: ['кашпо','вазон','грунт','удобрен','семена','лейк','садов','растен','цветочн','опрыскиват','теплиц','грабл','секатор','газон','шланг','полив','рассад'] },
  { name: 'Уборка и гигиена', k: ['швабр','щетк','веник','совок','тряпк','микрофибр','губк','мусор','чистящ','моющ','порошок','гель','мыло','освежител','пятновывод','антистатик','перчатк','стирк','отбелив','ватн','диски','бритв','шампун','зубн','крем','дезодорант','расческ','пемза','мочалк','ерш','туалетн','бумаг туалет','горшок дет','ванночк'] },
  { name: 'Текстиль и уют', k: ['полотенц','скатерт','клеенк','штор','покрывал','плед','коврик','постель','наволочк','простын','одеял','подушк','матрас','ткан','портьер','гардин','прихватк','рукавиц','фартук','халат','белье','салфетк'] },
  { name: 'Хранение и порядок', k: ['контейнер','банк','хранен','органайзер','корзин','ящик','вешалк','крючок','полк','держател','подставк','этажерк','сетк','мешок','мешк','вакуумн','обувниц','ключниц','лоток','кассет','распределител','чехол','пакет','сумка','короб','емкость','таз','ведро','прищепк'] },
  { name: 'Кастрюли и сковороды', k: ['кастрюл','сковород','сотейник','ковш','вок','жаровн','утятниц','казан','пароварк','котел','противень','дуршлаг','сито','чугун','крышк'] },
  { name: 'Кухонные принадлежности', k: ['нож','доск','лопатк','половник','шумовк','венчик','терк','открывашк','штопор','ножниц','выпечк','запекан','скалк','мерн','весы','таймер','овощечистк','пресс','мясорубк','кондитер','силикон','фольг','пленк','пергамент','пакет д/запек','кухонн','кулинар','соковыжималк','яблокорезк','косточкоотдел','консервн','поварск','ложк','вилк','прибор','щипц','картофелемялк','мельниц','турка','форма','крышк'] },
  { name: 'Посуда и сервировка', k: ['тарелк','блюдо','блюдц','салатник','менажн','селедочн','чашк','кружк','стакан','бокал','рюмк','фужер','стопк','пиал','графин','кувшин','чайник','кофейн','сахарниц','молочник','соусник','супниц','сервиз','поднос','масленк','сырниц','салфетниц','пепельниц','яйцо','набор посуд','посуда'] },
  { name: 'Декор и интерьер', k: ['ваза','картина','свеч','рамк','зеркало','статуэтк','часы','декор','постер','искусственн','панно','шкатулк','подсвечник','фоторамк','обои','диффузор','попурри'] }
];

function classify(title) {
  const t = ' ' + title.toLowerCase().replace(/ё/g, 'е') + ' ';
  if (/горшок\s+дет|детск\w*\s+горшок/.test(t)) return 'Уборка и гигиена';
  if (/клей-карандаш|клей\s+канц/.test(t)) return 'Канцелярия и творчество';
  if (/клейк\w*\s+лент|лента\s+клейк|изолент|скотч/.test(t)) return 'Инструменты и крепёж';
  if (/салфетк\w*\s+микрофибр|микрофибр\w*\s+салфетк/.test(t)) return 'Уборка и гигиена';
  if (/салфетк/.test(t)) return 'Текстиль и уют';
  if (/часы/.test(t)) return 'Декор и интерьер';
  if (/зеркал/.test(t)) return 'Декор и интерьер';
  if (/ваз[аеуы]/.test(t) || /подсвечник/.test(t) || /свеч/.test(t)) return 'Декор и интерьер';
  if (/светильник|люстр|торшер|лампочк|бра\s/.test(t)) return 'Электрика и свет';
  if (/доск\w*\s+раздел|раздел\w*\s+доск|терк[а-я]*|овощерезк|ножеточк|кухонн\w*\s+нож/.test(t)) return 'Кухонные принадлежности';
  if (/ковш|кастрюл|сковород|сотейник|казан|вок|жаровн|утятниц|пароварк/.test(t)) return 'Кастрюли и сковороды';
  if (/^крышк|^\s*крышк/.test(t)) {
    if (/хранен|банк|контейнер/.test(t)) return 'Хранение и порядок';
    return 'Кастрюли и сковороды';
  }
  let best = 'Разное', bestScore = 0, bestIdx = 99;
  rules.forEach((rule, ri) => {
    let score = 0;
    for (const k of rule.k) {
      if (t.includes(k)) score += Math.max(1, Math.min(3, Math.round(k.length / 4)));
    }
    if (score > bestScore) { bestScore = score; best = rule.name; bestIdx = ri; }
  });
  return bestScore >= 1 ? best : 'Разное';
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
    case 'Посуда и сервировка':
      if (t.includes('чайник') || t.includes('кофейн')) return ['teapot','kettle'];
      if (t.includes('бокал') || t.includes('рюмк') || t.includes('фужер') || t.includes('вино')) return ['wine','glasses'];
      if (t.includes('стакан')) return ['glasses','wine'];
      if (t.includes('чашк') || t.includes('кружк')) return ['cups','teapot'];
      if (t.includes('салатник') || t.includes('менажн')) return ['bowls','plates'];
      if (t.includes('блюдо') || t.includes('селедочн')) return ['plates','bowls'];
      if (t.includes('тарелк')) return ['plates','table'];
      return ['table','plates','bowls','cups'];
    case 'Кастрюли и сковороды':
      return t.includes('сковород') || t.includes('вок') ? ['pan','pots'] : ['pots','pan','baking'];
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
    case 'Инструменты и крепёж':
      return ['tools','board'];
    case 'Электрика и свет':
      if (t.includes('ламп') || t.includes('светильник') || t.includes('люстр') || t.includes('торшер')) return ['bulbs','appliance'];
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
    case 'Авто и отдых':
      if (t.includes('мангал') || t.includes('шампур') || t.includes('пикник')) return ['disposable','basket','auto'];
      return ['auto','basket','disposable'];
    case 'Декор и интерьер':
      if (t.includes('свеч') || t.includes('подсвечник')) return ['candle','vase'];
      if (t.includes('зеркало')) return ['mirror','vase'];
      return ['vase','mirror','candle'];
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

const products = [];
let id = 0;
const counts = {};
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
  const category = classify(title);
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
    id, title, brand, category,
    price, stock, unit, sku,
    img, featured
  });

  counts[category] = (counts[category] || 0) + 1;
  brandCounts[brand] = (brandCounts[brand] || 0) + 1;
}

const imagesList = imageKeys.map(k => k);
const fileHeader = '/* Сгенерировано из assortment.csv — не редактировать вручную. */\n';
const content = fileHeader +
  'window.DOMA_IMAGES = ' + JSON.stringify(imagesList) + ';\n' +
  'window.DOMA_PRODUCTS = ' + JSON.stringify(products) + ';\n';

fs.writeFileSync(outPath, content, 'utf8');

const summaryLines = [];
summaryLines.push('products ' + products.length);
Object.entries(counts).sort((a, b) => b[1] - a[1]).forEach(([c, v]) => summaryLines.push('cat ' + v + ' ' + c));
featuredPatterns.forEach((pat, i) => {
  const n = products.filter(p => p.title.toLowerCase().includes(pat.toLowerCase()) && p.stock >= 1 && p.price >= 50).length;
  summaryLines.push('pattern ' + (i + 1) + ' matches ' + n + ' :: ' + encodeURIComponent(pat));
});
products.filter(p => p.featured).sort((a, b) => a.featured - b.featured).forEach(p => summaryLines.push('featured ' + p.featured + ' | ' + p.id + ' | ' + p.price + ' | ' + p.stock + ' | ' + p.category + ' | ' + p.title));
fs.writeFileSync(path.join(__dirname, 'summary.txt'), summaryLines.join('\n'), 'utf8');

console.log('products ' + products.length);
console.log('size ' + (Buffer.byteLength(content) / 1024).toFixed(0) + ' KB');
console.log('categories ' + Object.keys(counts).length);
console.log('featured ' + products.filter(p => p.featured).length);
