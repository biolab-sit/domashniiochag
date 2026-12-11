/* ===========================================
   Demo store skeleton (no backend)
   - Catalog, filters, search, sort, pagination
   - Product page + reviews (localStorage)
   - Cart (localStorage)
   - Checkout -> demo order (localStorage)
   - Account profile/orders (localStorage)
   =========================================== */

(function () {
  'use strict';

  // ---------- Utilities ----------
  const fmtPrice = (n) => new Intl.NumberFormat('ru-RU').format(n) + ' \u20BD';
  const $ = (id) => document.getElementById(id);
  const qs = (sel, root = document) => root.querySelector(sel);
  const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const uid = () => 'ORD-' + Date.now().toString().slice(-8) + '-' + Math.floor(Math.random() * 900 + 100);
  const todayStr = () => new Date().toLocaleDateString('ru-RU');

  function load(key, fallback) {
    try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; }
  }
  function save(key, value) { localStorage.setItem(key, JSON.stringify(value)); }

  function showToast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  function placeholderImg(label, hue) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="720" viewBox="0 0 600 720">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="hsl(${hue},35%,93%)"/>
          <stop offset="100%" stop-color="hsl(${hue + 25},30%,86%)"/>
        </linearGradient>
      </defs>
      <rect width="600" height="720" fill="url(#g)"/>
      <g fill="hsl(${hue},25%,72%)" opacity="0.9">
        <rect x="150" y="170" rx="24" ry="24" width="300" height="260"/>
        <circle cx="240" cy="260" r="38"/>
        <path d="M170 410l90-90 70 70 50-40 70 60v30H170z"/>
      </g>
      <text x="300" y="560" font-family="Arial,Helvetica,sans-serif" font-size="28" fill="hsl(${hue},20%,45%)" text-anchor="middle">${label}</text>
      <text x="300" y="598" font-family="Arial,Helvetica,sans-serif" font-size="16" fill="hsl(${hue},15%,55%)" text-anchor="middle">фото товара</text>
    </svg>`;
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }

  // ---------- Demo catalog data ----------
  const CATEGORIES = [
    'Электроника',
    'Одежда и обувь',
    'Дом и сад',
    'Красота и здоровье',
    'Детские товары',
    'Спорт и отдых',
    'Продукты',
    'Автотовары'
  ];

  // 24 demo products representing a larger catalog
  const PRODUCTS = [
    { id: 1,  title: 'Смартфон Nova X 128 ГБ, 6.5", 5000 мАч', category: 'Электроника', brand: 'Nova', price: 12990, oldPrice: 15990, rating: 4.7, reviews: 128, stock: 12, tag: 'hit', hue: 10, sku: 'EL-1001', desc: 'Современный смартфон с большим экраном, ёмким аккумулятором и двойной камерой. Подходит для работы и повседневных задач.', specs: { 'Память': '128 ГБ', 'Экран': '6.5"', 'Батарея': '5000 мАч', 'Гарантия': '12 месяцев' } },
    { id: 2,  title: 'Беспроводные наушники AirBeat Pro', category: 'Электроника', brand: 'AirBeat', price: 3490, oldPrice: 4590, rating: 4.6, reviews: 84, stock: 35, tag: 'sale', hue: 18, sku: 'EL-1002', desc: 'Лёгкие беспроводные наушники с чистым звуком и удобным кейсом для зарядки.', specs: { 'Тип': 'TWS', 'Время работы': 'до 20 ч', 'Разъём': 'USB-C', 'Гарантия': '12 месяцев' } },
    { id: 3,  title: 'Умные часы FitLine S', category: 'Электроника', brand: 'FitLine', price: 5990, oldPrice: 0, rating: 4.4, reviews: 41, stock: 18, tag: 'new', hue: 25, sku: 'EL-1003', desc: 'Следите за активностью, сном и уведомлениями. Удобный ремешок и яркий дисплей.', specs: { 'Дисплей': '1.9"', 'Защита': 'IP67', 'Совместимость': 'Android/iOS', 'Гарантия': '12 месяцев' } },
    { id: 4,  title: 'Футболка базовая хлопок, унисекс', category: 'Одежда и обувь', brand: 'BasicWear', price: 990, oldPrice: 1290, rating: 4.8, reviews: 210, stock: 120, tag: 'hit', hue: 8, sku: 'CL-2001', desc: 'Мягкая хлопковая футболка свободного кроя. Базовая вещь на каждый день.', specs: { 'Состав': '100% хлопок', 'Размеры': 'S-XL', 'Уход': 'Стирка 30°C', 'Страна': '—' } },
    { id: 5,  title: 'Кроссовки городские Comfort Walk', category: 'Одежда и обувь', brand: 'Comfort', price: 4490, oldPrice: 5490, rating: 4.5, reviews: 67, stock: 24, tag: 'sale', hue: 20, sku: 'CL-2002', desc: 'Удобные кроссовки для прогулок и города. Лёгкая подошва и дышащий материал.', specs: { 'Материал': 'Текстиль/ЭВА', 'Размеры': '36-44', 'Сезон': 'Демисезон', 'Цвет': 'Серый' } },
    { id: 6,  title: 'Куртка демисезонная лёгкая', category: 'Одежда и обувь', brand: 'Urban', price: 6990, oldPrice: 0, rating: 4.3, reviews: 19, stock: 9, tag: 'new', hue: 28, sku: 'CL-2003', desc: 'Лёгкая куртка на весну и осень. Практичные карманы и комфортная посадка.', specs: { 'Материал': 'Полиэстер', 'Размеры': 'M-XXL', 'Сезон': 'Весна/Осень', 'Утеплитель': 'Без утеплителя' } },
    { id: 7,  title: 'Набор посуды антипригарный, 6 предметов', category: 'Дом и сад', brand: 'HomeChef', price: 7990, oldPrice: 9990, rating: 4.6, reviews: 53, stock: 14, tag: 'sale', hue: 15, sku: 'HM-3001', desc: 'Набор для повседневной готовки: сковорода, ковш и кастрюли с антипригарным покрытием.', specs: { 'Предметов': '6', 'Покрытие': 'Антипригарное', 'Совместимость': 'Газ/электро', 'Материал': 'Алюминий' } },
    { id: 8,  title: 'Плед флисовый 150×200 см', category: 'Дом и сад', brand: ' CozyHome', price: 1890, oldPrice: 0, rating: 4.9, reviews: 96, stock: 40, tag: 'hit', hue: 30, sku: 'HM-3002', desc: 'Мягкий тёплый плед для дома. Приятный к телу и легко стирается.', specs: { 'Размер': '150×200 см', 'Материал': 'Флис', 'Уход': 'Стирка 40°C', 'Цвет': 'Бежевый' } },
    { id: 9,  title: 'Лампа настольная LED', category: 'Дом и сад', brand: 'LightOn', price: 1590, oldPrice: 0, rating: 4.2, reviews: 15, stock: 27, tag: '', hue: 35, sku: 'HM-3003', desc: 'Настольная светодиодная лампа с мягким светом для работы и учёбы.', specs: { 'Мощность': '8 Вт', 'Тип': 'LED', 'Питание': '220 В', 'Цвет': 'Белый' } },
    { id: 10, title: 'Шампунь питательный 400 мл', category: 'Красота и здоровье', brand: 'CareLab', price: 690, oldPrice: 850, rating: 4.5, reviews: 73, stock: 60, tag: 'sale', hue: 12, sku: 'BT-4001', desc: 'Бережно очищает и питает волосы. Подходит для ежедневного использования.', specs: { 'Объём': '400 мл', 'Тип': 'Питательный', 'Для кого': 'Унисекс', 'Страна': '—' } },
    { id: 11, title: 'Электрическая зубная щётка', category: 'Красота и здоровье', brand: 'SmilePro', price: 2990, oldPrice: 0, rating: 4.7, reviews: 58, stock: 22, tag: 'hit', hue: 18, sku: 'BT-4002', desc: 'Эффективная чистка с несколькими режимами. В комплекте насадка и зарядка.', specs: { 'Режимы': '3', 'Питание': 'Аккумулятор', 'В комплекте': 'Насадка, кабель', 'Гарантия': '12 месяцев' } },
    { id: 12, title: 'Крем для рук увлажняющий 75 мл', category: 'Красота и здоровье', brand: 'CareLab', price: 390, oldPrice: 0, rating: 4.4, reviews: 31, stock: 80, tag: '', hue: 5, sku: 'BT-4003', desc: 'Увлажняет и защищает кожу рук, быстро впитывается без липкости.', specs: { 'Объём': '75 мл', 'Тип': 'Увлажняющий', 'Эффект': 'Питание', 'Страна': '—' } },
    { id: 13, title: 'Конструктор развивающий, 120 деталей', category: 'Детские товары', brand: 'KidFun', price: 2490, oldPrice: 2990, rating: 4.8, reviews: 44, stock: 16, tag: 'new', hue: 32, sku: 'KD-5001', desc: 'Яркий конструктор для развития моторики и воображения. Подходит для детей от 5 лет.', specs: { 'Деталей': '120', 'Возраст': '5+', 'Материал': 'Пластик', 'Упаковка': 'Коробка' } },
    { id: 14, title: 'Рюкзак школьный лёгкий', category: 'Детские товары', brand: 'SchoolBag', price: 3290, oldPrice: 0, rating: 4.6, reviews: 27, stock: 20, tag: '', hue: 22, sku: 'KD-5002', desc: 'Лёгкий рюкзак с удобными лямками и несколькими отделениями.', specs: { 'Объём': '18 л', 'Материал': 'Полиэстер', 'Возраст': '7-12 лет', 'Цвет': 'Синий' } },
    { id: 15, title: 'Мяч футбольный размер 5', category: 'Спорт и отдых', brand: 'SportMax', price: 1990, oldPrice: 0, rating: 4.5, reviews: 39, stock: 33, tag: '', hue: 14, sku: 'SP-6001', desc: 'Прочный футбольный мяч для тренировки и игры на улице.', specs: { 'Размер': '5', 'Материал': 'PU', 'Назначение': 'Тренировки', 'Цвет': 'Белый/синий' } },
    { id: 16, title: 'Бутылка для воды спортивная 1 л', category: 'Спорт и отдых', brand: 'Active', price: 890, oldPrice: 1190, rating: 4.3, reviews: 22, stock: 50, tag: 'sale', hue: 24, sku: 'SP-6002', desc: 'Удобная многоразовая бутылка для спорта и прогулок.', specs: { 'Объём': '1 л', 'Материал': 'Пластик', 'Крышка': 'Защёлка', 'BPA Free': 'Да' } },
    { id: 17, title: 'Кофе молотый 250 г', category: 'Продукты', brand: 'Aroma', price: 650, oldPrice: 0, rating: 4.7, reviews: 61, stock: 70, tag: 'hit', hue: 20, sku: 'FD-7001', desc: 'Ароматный молотый кофе для турки и кофеварки. Насыщенный вкус.', specs: { 'Вес': '250 г', 'Обжарка': 'Средняя', 'Помол': 'Средний', 'Упаковка': 'Пакет' } },
    { id: 18, title: 'Чай зелёный листовой 100 г', category: 'Продукты', brand: 'LeafTea', price: 420, oldPrice: 0, rating: 4.4, reviews: 18, stock: 55, tag: '', hue: 28, sku: 'FD-7002', desc: 'Листовой зелёный чай с мягким вкусом и приятным ароматом.', specs: { 'Вес': '100 г', 'Тип': 'Зелёный', 'Форма': 'Листовой', 'Упаковка': 'Пакет' } },
    { id: 19, title: 'Автомобильный держатель для телефона', category: 'Автотовары', brand: 'AutoGrip', price: 790, oldPrice: 990, rating: 4.5, reviews: 52, stock: 45, tag: 'sale', hue: 16, sku: 'AU-8001', desc: 'Надёжный держатель в решётку/на панель. Удобен для навигации.', specs: { 'Крепление': 'Дефлектор', 'Совместимость': '4.7-7"', 'Материал': 'Пластик', 'Поворот': '360°' } },
    { id: 20, title: 'Компрессор автомобильный портативный', category: 'Автотовары', brand: 'AutoAir', price: 3590, oldPrice: 0, rating: 4.6, reviews: 34, stock: 11, tag: 'new', hue: 8, sku: 'AU-8002', desc: 'Компактный компрессор для подкачки шин. Удобно хранить в багажнике.', specs: { 'Питание': '12 В', 'Макс. давление': '10 бар', 'Дисплей': 'Аналоговый', 'Кабель': '3 м' } },
    { id: 21, title: 'Портативная колонка SoundGo', category: 'Электроника', brand: 'SoundGo', price: 2790, oldPrice: 3290, rating: 4.4, reviews: 29, stock: 19, tag: 'sale', hue: 12, sku: 'EL-1004', desc: 'Компактная Bluetooth-колонка с хорошим звуком для дома и поездок.', specs: { 'Связь': 'Bluetooth 5.0', 'Время работы': 'до 10 ч', 'Питание': 'USB-C', 'Влагозащита': 'IPX5' } },
    { id: 22, title: 'Набор полотенец 2 шт, хлопок', category: 'Дом и сад', brand: 'CozyHome', price: 1690, oldPrice: 0, rating: 4.7, reviews: 25, stock: 36, tag: '', hue: 26, sku: 'HM-3004', desc: 'Мягкие хлопковые полотенца, хорошо впитывают влагу.', specs: { 'Размер': '50×90 см', 'Комплект': '2 шт', 'Материал': '100% хлопок', 'Плотность': '450 г/м²' } },
    { id: 23, title: 'Сковорода 24 см с антипригарным покрытием', category: 'Дом и сад', brand: 'HomeChef', price: 2190, oldPrice: 2690, rating: 4.5, reviews: 47, stock: 0, tag: 'sale', hue: 14, sku: 'HM-3005', desc: 'Удобная сковорода для ежедневной готовки. Ручка не нагревается.', specs: { 'Диаметр': '24 см', 'Покрытие': 'Антипригарное', 'Совместимость': 'Газ/электро', 'Материал': 'Алюминий' } },
    { id: 24, title: 'Термокружка 500 мл', category: 'Спорт и отдых', brand: 'Active', price: 1490, oldPrice: 0, rating: 4.8, reviews: 63, stock: 28, tag: 'hit', hue: 18, sku: 'SP-6003', desc: 'Держит тепло и сохраняет температуру напитков в дороге.', specs: { 'Объём': '500 мл', 'Материал': 'Нержавеющая сталь', 'Крышка': 'Клапан', 'Тепло': 'до 6 ч' } }
  ].map(p => ({ ...p, image: placeholderImg(p.category, p.hue) }));

  // ---------- State ----------
  const state = {
    view: 'home',
    category: 'all',
    query: '',
    minPrice: '',
    maxPrice: '',
    inStockOnly: false,
    discountOnly: false,
    minRating: 0,
    sort: 'popular',
    page: 1,
    perPage: 12,
    activeProductId: null,
    cart: load('demo_cart', []),          // [{id, qty}]
    orders: load('demo_orders', []),      // demo orders
    profile: load('demo_profile', { name: '', phone: '', email: '', address: '' }),
    reviews: load('demo_reviews', {})     // { [productId]: [{name,rating,text,date}] }
  };

  function saveCart() { save('demo_cart', state.cart); }
  function saveOrders() { save('demo_orders', state.orders); }
  function saveProfile() { save('demo_profile', state.profile); }
  function saveReviews() { save('demo_reviews', state.reviews); }

  // ---------- Derived ----------
  function getProduct(id) { return PRODUCTS.find(p => p.id === Number(id)); }
  function cartCount() { return state.cart.reduce((s, i) => s + i.qty, 0); }
  function cartItemsDetailed() {
    return state.cart.map(item => {
      const p = getProduct(item.id);
      return p ? { ...p, qty: item.qty, lineTotal: p.price * item.qty } : null;
    }).filter(Boolean);
  }
  function cartTotal() { return cartItemsDetailed().reduce((s, i) => s + i.lineTotal, 0); }

  function getReviews(productId) {
    return (state.reviews[productId] || []).slice().reverse();
  }
  function getRatingInfo(product) {
    const extra = (state.reviews[product.id] || []);
    const count = product.reviews + extra.length;
    if (extra.length === 0) return { rating: product.rating, count };
    const sum = product.rating * product.reviews + extra.reduce((s, r) => s + Number(r.rating), 0);
    return { rating: Math.round((sum / count) * 10) / 10, count };
  }
  // ---------- Navigation / views ----------
  const views = ['home', 'product', 'cart', 'checkout', 'success', 'account', 'info'];

  function showView(name, options = {}) {
    state.view = name;
    views.forEach(v => {
      const el = $('view-' + v);
      if (el) el.classList.toggle('active', v === name);
    });
    if (!options.keepScroll) window.scrollTo({ top: 0, behavior: 'smooth' });
    // close mobile menus
    $('filtersPanel').classList.remove('open');
    $('drawerOverlay').classList.remove('show');
    qs('.catnav').classList.remove('open');
    render();
  }

  function goHome() { state.activeProductId = null; showView('home'); }
  function goCart() { showView('cart'); }
  function goCheckout() {
    if (state.cart.length === 0) { showToast('Корзина пуста'); goCart(); return; }
    showView('checkout');
  }
  function goAccount(tab = 'profile') {
    showView('account');
    setAccountTab(tab);
  }
  function goProduct(id) {
    state.activeProductId = Number(id);
    showView('product');
  }

  // ---------- Category nav ----------
  function renderCategoryNav() {
    const nav = $('categoryNav');
    const cats = ['all', ...CATEGORIES];
    nav.innerHTML = cats.map(c => {
      const label = c === 'all' ? 'Все товары' : c;
      const active = state.category === c ? 'active' : '';
      return `<button class="catnav-link ${active}" data-cat="${escapeHtml(c)}">${escapeHtml(label)}</button>`;
    }).join('') + `<button class="catnav-link sale" data-cat="__sale">Акции</button>`;

    nav.onclick = (e) => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      const cat = btn.getAttribute('data-cat');
      if (cat === '__sale') {
        state.category = 'all';
        state.discountOnly = true;
        $('filterDiscount').checked = true;
      } else {
        state.category = cat;
        $('filterCategory').value = cat;
      }
      state.page = 1;
      showView('home');
      scrollToCatalog();
    };
  }

  function syncCategorySelect() {
    const sel = $('filterCategory');
    const current = sel.value;
    sel.innerHTML = '<option value="all">Все категории</option>' +
      CATEGORIES.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    sel.value = current || state.category || 'all';
  }

  function scrollToCatalog() {
    const el = $('catalogSection');
    if (el) {
      const y = el.getBoundingClientRect().top + window.scrollY - 140;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    }
  }

  // ---------- Filters / search / sort ----------
  function getFilteredProducts() {
    let list = PRODUCTS.slice();
    const q = state.query.trim().toLowerCase();
    if (q) {
      list = list.filter(p =>
        p.title.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    }
    if (state.category && state.category !== 'all') {
      list = list.filter(p => p.category === state.category);
    }
    if (state.minPrice !== '' && state.minPrice !== null) list = list.filter(p => p.price >= Number(state.minPrice));
    if (state.maxPrice !== '' && state.maxPrice !== null) list = list.filter(p => p.price <= Number(state.maxPrice));
    if (state.inStockOnly) list = list.filter(p => p.stock > 0);
    if (state.discountOnly) list = list.filter(p => p.oldPrice && p.oldPrice > p.price);
    if (state.minRating > 0) list = list.filter(p => getRatingInfo(p).rating >= state.minRating);

    switch (state.sort) {
      case 'price-asc': list.sort((a,b) => a.price - b.price); break;
      case 'price-desc': list.sort((a,b) => b.price - a.price); break;
      case 'rating': list.sort((a,b) => getRatingInfo(b).rating - getRatingInfo(a).rating); break;
      case 'new': list.sort((a,b) => (b.tag === 'new') - (a.tag === 'new') || b.id - a.id); break;
      default: // popular
        list.sort((a,b) => (getRatingInfo(b).count - getRatingInfo(a).count) || (b.rating - a.rating));
    }
    return list;
  }

  function renderProducts() {
    const all = getFilteredProducts();
    const total = all.length;
    const perPage = state.perPage;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    if (state.page > totalPages) state.page = totalPages;
    const start = (state.page - 1) * perPage;
    const pageItems = all.slice(start, start + perPage);

    $('productCount').textContent = total;
    const title = $('catalogTitle');
    if (state.query.trim()) title.textContent = `Результаты по запросу «${state.query.trim()}»`;
    else if (state.discountOnly && state.category === 'all') title.textContent = 'Акции и скидки';
    else if (state.category && state.category !== 'all') title.textContent = state.category;
    else title.textContent = 'Популярные товары';

    const grid = $('productsGrid');
    if (pageItems.length === 0) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <div class="empty-icon">🔎</div>
          <h3>Ничего не найдено</h3>
          <p>Попробуйте изменить запрос или сбросить фильтры.</p>
          <button class="btn btn-primary" id="emptyResetBtn">Сбросить фильтры</button>
        </div>`;
      $('pagination').innerHTML = '';
      const er = $('emptyResetBtn');
      if (er) er.onclick = resetFilters;
      return;
    }

    grid.innerHTML = pageItems.map(p => productCardHTML(p)).join('');
    renderPagination(totalPages);
  }

  function productCardHTML(p) {
    const info = getRatingInfo(p);
    const hasDiscount = p.oldPrice && p.oldPrice > p.price;
    const discountPct = hasDiscount ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
    const inCart = state.cart.some(i => i.id === p.id);
    const badge = p.tag === 'hit' ? '<span class="pbadge pbadge-hit">Хит</span>'
      : p.tag === 'new' ? '<span class="pbadge pbadge-new">Новинка</span>'
      : hasDiscount ? `<span class="pbadge pbadge-sale">-${discountPct}%</span>` : '';
    const stock = p.stock > 0
      ? `<span class="product-stock">В наличии</span>`
      : `<span class="product-stock out">Нет в наличии</span>`;

    return `
      <article class="product-card" data-product-id="${p.id}">
        <a class="product-media" href="#" data-open-product="${p.id}" aria-label="${escapeHtml(p.title)}">
          <div class="product-badges">${badge}</div>
          <button class="fav-btn" data-fav="${p.id}" aria-label="В избранное" title="Избранное (демо)">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M12 21s-7-4.4-9.3-8.1C.5 9.5 1.3 6.1 4 4.2c2.1-1.5 5-1.2 6.8.6L12 6l1.2-1.2c1.8-1.8 4.7-2.1 6.8-.6 2.7 1.9 3.5 5.3 1.3 8.7C19 16.6 12 21 12 21z" stroke="currentColor" stroke-width="1.7"/></svg>
          </button>
          <img class="product-img" src="${p.image}" alt="${escapeHtml(p.title)}" loading="lazy">
        </a>
        <div class="product-body">
          <div class="product-price-row">
            <span class="price-current">${fmtPrice(p.price)}</span>
            ${hasDiscount ? `<span class="price-old">${fmtPrice(p.oldPrice)}</span>` : ''}
            ${hasDiscount ? `<span class="price-discount">-${discountPct}%</span>` : ''}
          </div>
          <div class="product-title">
            <a href="#" data-open-product="${p.id}">${escapeHtml(p.title)}</a>
          </div>
          <div class="product-meta">
            <span class="rating"><span class="star">★</span> ${info.rating.toFixed(1)}</span>
            <span class="reviews-count">${info.count} отз.</span>
          </div>
          ${stock}
          <div class="product-actions">
            ${p.stock > 0
              ? `<button class="btn-cart ${inCart ? 'in-cart' : ''}" data-add-cart="${p.id}">${inCart ? 'В корзине' : 'В корзину'}</button>`
              : `<button class="btn-cart" disabled>Нет в наличии</button>`}
          </div>
        </div>
      </article>`;
  }

  function renderPagination(totalPages) {
    const el = $('pagination');
    if (totalPages <= 1) { el.innerHTML = ''; return; }
    let html = '';
    html += `<button class="page-btn" data-page="${state.page - 1}" ${state.page === 1 ? 'disabled' : ''} aria-label="Назад">‹</button>`;
    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || Math.abs(i - state.page) <= 1) {
        html += `<button class="page-btn ${i === state.page ? 'active' : ''}" data-page="${i}">${i}</button>`;
      } else if (Math.abs(i - state.page) === 2) {
        html += `<span class="page-dots">…</span>`;
      }
    }
    html += `<button class="page-btn" data-page="${state.page + 1}" ${state.page === totalPages ? 'disabled' : ''} aria-label="Вперёд">›</button>`;
    el.innerHTML = html;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  // ---------- Cart ----------
  function addToCart(productId, qty = 1) {
    const p = getProduct(productId);
    if (!p || p.stock <= 0) { showToast('Товар недоступен'); return; }
    const existing = state.cart.find(i => i.id === p.id);
    if (existing) { existing.qty += qty; showToast('Количество обновлено в корзине'); }
    else { state.cart.push({ id: p.id, qty }); showToast('Товар добавлен в корзину'); }
    saveCart();
    renderCartBadge();
  }

  function setCartQty(productId, qty) {
    const item = state.cart.find(i => i.id === productId);
    if (!item) return;
    item.qty = Math.max(1, Math.min(99, qty));
    saveCart();
    renderCartBadge();
    renderCart();
    renderCheckout();
  }

  function removeFromCart(productId) {
    state.cart = state.cart.filter(i => i.id !== productId);
    saveCart();
    renderCartBadge();
    renderCart();
    renderCheckout();
  }

  function renderCartBadge() {
    const badge = $('cartBadge');
    const count = cartCount();
    badge.textContent = count;
    badge.setAttribute('data-count', String(count));
    badge.style.display = count > 0 ? '' : 'none';
    badge.classList.remove('pop');
    void badge.offsetWidth;
    if (count > 0) badge.classList.add('pop');
  }

  function renderCart() {
    const root = $('cartLayout');
    const items = cartItemsDetailed();
    if (items.length === 0) {
      root.innerHTML = '<div class="empty-state"><div class="empty-icon">🛒</div><h3>В корзине пока пусто</h3><p>Загляните в каталог — здесь собраны популярные товары.</p><button class="btn btn-primary" id="emptyCartToCatalog">Перейти в каталог</button></div>';
      const b = $('emptyCartToCatalog'); if (b) b.onclick = () => { goHome(); scrollToCatalog(); };
      return;
    }

    const total = cartTotal();
    const count = cartCount();
    root.innerHTML = '<div class="cart-list">' + items.map(item => `
          <div class="cart-item">
            <a class="cart-item-img" href="#" data-open-product="${item.id}">
              <img src="${item.image}" alt="${escapeHtml(item.title)}">
            </a>
            <div class="cart-item-main">
              <a class="cart-item-title" href="#" data-open-product="${item.id}">${escapeHtml(item.title)}</a>
              <div class="cart-item-meta">${escapeHtml(item.category)} · Арт.: ${escapeHtml(item.sku)}</div>
              <div class="cart-item-controls">
                <div class="qty-control">
                  <button class="qty-btn" data-cart-dec="${item.id}" aria-label="Уменьшить">−</button>
                  <span class="qty-val">${item.qty}</span>
                  <button class="qty-btn" data-cart-inc="${item.id}" aria-label="Увеличить">+</button>
                </div>
                <button class="cart-remove" data-cart-remove="${item.id}">Удалить</button>
              </div>
            </div>
            <div class="cart-item-price">
              <span class="cart-item-sum-label">Цена</span>
              <span class="price-current">${fmtPrice(item.lineTotal)}</span>
              ${item.qty > 1 ? '<span class="muted" style="font-size:12px;">' + fmtPrice(item.price) + ' за шт.</span>' : ''}
            </div>
          </div>`).join('') + '</div>' +
      '<div class="summary-card"><h3>Итого</h3><div class="summary-lines">' +
      '<div class="summary-line"><span>Товары (' + count + ')</span><span>' + fmtPrice(total) + '</span></div>' +
      '<div class="summary-line"><span>Скидка</span><span>0 ₽</span></div>' +
      '<div class="summary-line"><span>Доставка</span><span>Рассчитается</span></div></div>' +
      '<div class="summary-total"><span>К оплате</span><span>' + fmtPrice(total) + '</span></div>' +
      '<button class="btn btn-primary" id="goCheckoutBtn">Перейти к оформлению</button>' +
      '<p class="summary-note">Онлайн-оплата (RUB) подключается после выбора платёжного мерчанта. Сейчас — демонстрационный режим.</p></div>';

    const checkoutBtn = $('goCheckoutBtn');
    if (checkoutBtn) checkoutBtn.onclick = goCheckout;
  }

  // ---------- Checkout ----------
  function renderCheckout() {
    const items = cartItemsDetailed();
    const total = cartTotal();
    const wrap = $('checkoutItems');
    if (!wrap) return;
    if (items.length === 0) {
      wrap.innerHTML = '<p class="muted">РљРѕСЂР·РёРЅР° РїСѓСЃС‚Р°. Р”РѕР±Р°РІСЊС‚Рµ С‚РѕРІР°СЂС‹ РїРµСЂРµРґ РѕС„РѕСЂРјР»РµРЅРёРµРј.</p>';
    } else {
      wrap.innerHTML = items.map(item => `
        <div class="checkout-item">
          <div>
            <div class="checkout-item-name">${escapeHtml(item.title)}</div>
            <div class="checkout-item-qty">${item.qty} С€С‚.</div>
          </div>
          <div class="checkout-item-price">${fmtPrice(item.lineTotal)}</div>
        </div>
      `).join('');
    }
    $('checkoutSubtotal').textContent = fmtPrice(total);
    $('checkoutTotal').textContent = fmtPrice(total);
    syncDeliveryUI();
  }

  function syncDeliveryUI() {
    const delivery = (qs('input[name="delivery"]:checked') || {}).value || 'pickup';
    const addr = $('addressField');
    if (addr) addr.style.display = delivery === 'delivery' ? '' : 'none';
    const delLine = $('checkoutDelivery');
    if (delLine) delLine.textContent = delivery === 'delivery' ? 'Р Р°СЃСЃС‡РёС‚С‹РІР°РµС‚СЃСЏ' : 'Р‘РµСЃРїР»Р°С‚РЅРѕ';
  }

  function placeOrder() {
    const name = $('cName').value.trim();
    const phone = $('cPhone').value.trim();
    const email = $('cEmail').value.trim();
    const delivery = (qs('input[name="delivery"]:checked') || {}).value || 'pickup';
    const address = $('cAddress').value.trim();
    const payment = (qs('input[name="payment"]:checked') || {}).value || 'online';
    const comment = $('cComment').value.trim();
    const err = $('checkoutError');

    const showErr = (msg) => { err.textContent = msg; err.classList.add('show'); };
    err.classList.remove('show');
    err.textContent = '';

    if (!name) return showErr('РЈРєР°Р¶РёС‚Рµ РёРјСЏ.');
    if (!phone) return showErr('РЈРєР°Р¶РёС‚Рµ С‚РµР»РµС„РѕРЅ РґР»СЏ СЃРІСЏР·Рё.');
    if (delivery === 'delivery' && !address) return showErr('РЈРєР°Р¶РёС‚Рµ Р°РґСЂРµСЃ РґРѕСЃС‚Р°РІРєРё.');
    const items = cartItemsDetailed();
    if (items.length === 0) return showErr('РљРѕСЂР·РёРЅР° РїСѓСЃС‚Р°.');

    const order = {
      id: uid(),
      date: todayStr(),
      status: payment === 'online' ? 'РћР¶РёРґР°РµС‚ РѕРїР»Р°С‚С‹ (РґРµРјРѕ)' : 'РћС„РѕСЂРјР»РµРЅ (РґРµРјРѕ)',
      payment: payment === 'online' ? 'РћРЅР»Р°Р№РЅ-РѕРїР»Р°С‚Р° (RUB)' : 'РџСЂРё РїРѕР»СѓС‡РµРЅРёРё',
      delivery: delivery === 'delivery' ? 'Р”РѕСЃС‚Р°РІРєР°' : 'РЎР°РјРѕРІС‹РІРѕР·',
      address: delivery === 'delivery' ? address : 'РџСѓРЅРєС‚ СЃР°РјРѕРІС‹РІРѕР·Р° (СѓС‚РѕС‡РЅСЏРµС‚СЃСЏ)',
      name, phone, email, comment,
      total: cartTotal(),
      items: items.map(i => ({ id: i.id, title: i.title, price: i.price, qty: i.qty }))
    };

    state.orders.unshift(order);
    saveOrders();
    // Save profile basics for convenience
    state.profile.name = name || state.profile.name;
    state.profile.phone = phone || state.profile.phone;
    state.profile.email = email || state.profile.email;
    if (delivery === 'delivery' && address) state.profile.address = address;
    saveProfile();

    state.cart = [];
    saveCart();
    renderCartBadge();

    // Show success
    $('successOrderInfo').innerHTML = `
      <p><strong>РќРѕРјРµСЂ Р·Р°РєР°Р·Р°:</strong> ${escapeHtml(order.id)}</p>
      <p><strong>Р”Р°С‚Р°:</strong> ${escapeHtml(order.date)}</p>
      <p><strong>РЎС‚Р°С‚СѓСЃ:</strong> ${escapeHtml(order.status)}</p>
      <p><strong>РћРїР»Р°С‚Р°:</strong> ${escapeHtml(order.payment)}</p>
      <p><strong>РџРѕР»СѓС‡РµРЅРёРµ:</strong> ${escapeHtml(order.delivery)}</p>
      <p><strong>РЎСѓРјРјР°:</strong> ${fmtPrice(order.total)}</p>
      <p><strong>РЎРѕСЃС‚Р°РІ:</strong> ${escapeHtml(order.items.map(i => i.title + ' Г— ' + i.qty).join(', '))}</p>
    `;
    showView('success');
  }

  // ---------- Account ----------
  function renderAccount() {
    // profile fields
    $('accName').value = state.profile.name || '';
    $('accPhone').value = state.profile.phone || '';
    $('accEmail').value = state.profile.email || '';
    $('accAddress').value = state.profile.address || '';
    $('accountNameDisplay').textContent = state.profile.name || 'Р“РѕСЃС‚СЊ';
    $('accountPhoneDisplay').textContent = state.profile.phone || 'Р’РѕР№РґРёС‚Рµ, С‡С‚РѕР±С‹ РІРёРґРµС‚СЊ Р·Р°РєР°Р·С‹';
    renderOrders();
    renderMyReviews();
  }

  function setAccountTab(tab) {
    qsa('.account-menu-item').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-account-tab') === tab);
    });
    qsa('.account-tab').forEach(el => {
      el.classList.toggle('active', el.id === 'account-tab-' + tab);
    });
  }

  function renderOrders() {
    const root = $('ordersList');
    if (!state.orders.length) {
      root.innerHTML = '<p class="muted">РЈ РІР°СЃ РїРѕРєР° РЅРµС‚ Р·Р°РєР°Р·РѕРІ. РћС„РѕСЂРјРёС‚Рµ РїРµСЂРІС‹Р№ Р·Р°РєР°Р· РІ РєР°С‚Р°Р»РѕРіРµ.</p>';
      return;
    }
    root.innerHTML = state.orders.map(o => `
      <div class="order-card">
        <div class="order-top">
          <div>
            <div class="order-num">Р—Р°РєР°Р· ${escapeHtml(o.id)}</div>
            <div class="order-meta">${escapeHtml(o.date)} В· ${escapeHtml(o.delivery)} В· ${escapeHtml(o.payment)}</div>
          </div>
          <span class="order-status ${o.status.includes('РћРїР»Р°С‡РµРЅ') ? 'paid' : ''}">${escapeHtml(o.status)}</span>
        </div>
        <div class="order-items-line">${escapeHtml(o.items.map(i => i.title + ' Г— ' + i.qty).join(', '))}</div>
        <div class="order-total">${fmtPrice(o.total)}</div>
      </div>
    `).join('');
  }

  function renderMyReviews() {
    const root = $('myReviewsList');
    const entries = [];
    Object.keys(state.reviews).forEach(pid => {
      const p = getProduct(pid);
      (state.reviews[pid] || []).forEach(r => {
        entries.push({ ...r, productTitle: p ? p.title : 'РўРѕРІР°СЂ', productId: pid });
      });
    });
    if (!entries.length) {
      root.innerHTML = '<p class="muted">Р’С‹ РµС‰С‘ РЅРµ РѕСЃС‚Р°РІР»СЏР»Рё РѕС‚Р·С‹РІРѕРІ. РћСЃС‚Р°РІРёС‚СЊ РѕС‚Р·С‹РІ РјРѕР¶РЅРѕ РЅР° СЃС‚СЂР°РЅРёС†Рµ С‚РѕРІР°СЂР°.</p>';
      return;
    }
    entries.reverse();
    root.innerHTML = '<div class="review-list">' + entries.map(r => `
      <div class="review-card">
        <div class="review-top">
          <div class="review-author">
            <div class="review-avatar">${escapeHtml((r.name||'Р“').charAt(0).toUpperCase())}</div>
            <span class="review-name">${escapeHtml(r.productTitle)}</span>
          </div>
          <span class="review-date">${escapeHtml(r.date || '')}</span>
        </div>
        <div class="review-stars">${'в…'.repeat(Number(r.rating)||0)}${'в†'.repeat(5 - (Number(r.rating)||0))}</div>
        <p class="review-text">${escapeHtml(r.text)}</p>
      </div>
    `).join('') + '</div>';
  }

  // ---------- Info pages ----------
  function showInfo(kind) {
    const title = $('infoTitle');
    const content = $('infoContent');
    if (kind === 'delivery') {
      title.textContent = 'Р”РѕСЃС‚Р°РІРєР° Рё РѕРїР»Р°С‚Р°';
      content.innerHTML = `
        <h4>РЎРїРѕСЃРѕР±С‹ РїРѕР»СѓС‡РµРЅРёСЏ</h4>
        <ul class="info-list">
          <li><strong>РЎР°РјРѕРІС‹РІРѕР·</strong> вЂ” Р±РµСЃРїР»Р°С‚РЅРѕ. РђРґСЂРµСЃ Рё РІСЂРµРјСЏ РІС‹РґР°С‡Рё СѓС‚РѕС‡РЅСЏСЋС‚СЃСЏ (Р±СѓРґРµС‚ СѓРєР°Р·Р°РЅРѕ РїРѕСЃР»Рµ РїРѕРґС‚РІРµСЂР¶РґРµРЅРёСЏ Р·Р°РєР°Р·Р°).</li>
          <li><strong>Р”РѕСЃС‚Р°РІРєР°</strong> вЂ” РІРѕР·РјРѕР¶РЅР°. РЎС‚РѕРёРјРѕСЃС‚СЊ Рё СЃСЂРѕРєРё Р·Р°РІРёСЃСЏС‚ РѕС‚ Р°РґСЂРµСЃР° Рё СЃРѕСЃС‚Р°РІР° Р·Р°РєР°Р·Р°.</li>
        </ul>
        <h4>РћРїР»Р°С‚Р° (СЂСѓР±Р»Рё)</h4>
        <ul class="info-list">
          <li><strong>РћРЅР»Р°Р№РЅ-РѕРїР»Р°С‚Р°</strong> вЂ” Р±Р°РЅРєРѕРІСЃРєРѕР№ РєР°СЂС‚РѕР№ / С‡РµСЂРµР· РїР»Р°С‚С‘Р¶РЅС‹Р№ СЃРµСЂРІРёСЃ. РРЅС‚РµРіСЂРёСЂСѓРµС‚СЃСЏ РїРѕСЃР»Рµ РїРѕРґРєР»СЋС‡РµРЅРёСЏ РјРµСЂС‡Р°РЅС‚Р° (СЌРєРІР°Р№СЂРёРЅРі РІ RUB).</li>
          <li><strong>РџСЂРё РїРѕР»СѓС‡РµРЅРёРё</strong> вЂ” РЅР°Р»РёС‡РЅС‹РјРё РёР»Рё РєР°СЂС‚РѕР№ (РµСЃР»Рё РґРѕСЃС‚СѓРїРЅРѕ).</li>
        </ul>
        <h4>Р’Р°Р¶РЅРѕ</h4>
        <p>Р­С‚Рѕ РґРµРјРѕРЅСЃС‚СЂР°С†РёРѕРЅРЅС‹Р№ СЃРєРµР»РµС‚ СЃР°Р№С‚Р°. РўРѕС‡РЅС‹Рµ СѓСЃР»РѕРІРёСЏ РґРѕСЃС‚Р°РІРєРё, РѕРїР»Р°С‚С‹ Рё РІРѕР·РІСЂР°С‚Р° СѓРєР°Р·С‹РІР°СЋС‚СЃСЏ РјР°РіР°Р·РёРЅРѕРј РїСЂРё Р·Р°РїСѓСЃРєРµ.</p>
      `;
    } else {
      title.textContent = 'РљРѕРЅС‚Р°РєС‚С‹';
      content.innerHTML = `
        <h4>РЎРІСЏР·Р°С‚СЊСЃСЏ СЃ РЅР°РјРё</h4>
        <p><strong>РўРµР»РµС„РѕРЅ:</strong> +7 (___) ___-__-__</p>
        <p><strong>Email:</strong> info@example.com</p>
        <p><strong>РњРµСЃСЃРµРЅРґР¶РµСЂ:</strong> WhatsApp / Telegram (РґРѕР±Р°РІРёС‚СЊ)</p>
        <h4>РЎР°РјРѕРІС‹РІРѕР·</h4>
        <p>РђРґСЂРµСЃ РїСѓРЅРєС‚Р° СЃР°РјРѕРІС‹РІРѕР·Р°: СѓС‚РѕС‡РЅСЏРµС‚СЃСЏ.</p>
        <p>Р“СЂР°С„РёРє СЂР°Р±РѕС‚С‹: СѓС‚РѕС‡РЅСЏРµС‚СЃСЏ.</p>
        <h4>Р РµРєРІРёР·РёС‚С‹</h4>
        <p class="muted">Р Р°Р·РґРµР» РґР»СЏ СЂРµРєРІРёР·РёС‚РѕРІ РјР°РіР°Р·РёРЅР° (РРџ/РћРћРћ), РєРѕС‚РѕСЂС‹Рµ РѕР±С‹С‡РЅРѕ С‚СЂРµР±СѓСЋС‚СЃСЏ РґР»СЏ РѕРЅР»Р°Р№РЅ-РѕРїР»Р°С‚С‹.</p>
      `;
    }
    showView('info');
  }

  // ---------- Events ----------
  function bindEvents() {
    // Header / nav actions
    document.addEventListener('click', (e) => {
      const nav = e.target.closest('[data-nav]');
      if (nav) {
        e.preventDefault();
        const dest = nav.getAttribute('data-nav');
        if (dest === 'home') { resetToCatalogHome(); goHome(); scrollToCatalog(); }
        else if (dest === 'cart') goCart();
        else if (dest === 'account') goAccount('profile');
        else if (dest === 'orders') goAccount('orders');
        else if (dest === 'delivery') showInfo('delivery');
        else if (dest === 'contacts') showInfo('contacts');
        return;
      }

      const openProduct = e.target.closest('[data-open-product]');
      if (openProduct) {
        e.preventDefault();
        const id = Number(openProduct.getAttribute('data-open-product'));
        goProduct(id);
        return;
      }

      const addBtn = e.target.closest('[data-add-cart]');
      if (addBtn) {
        e.preventDefault();
        const id = Number(addBtn.getAttribute('data-add-cart'));
        addToCart(id, 1);
        renderProducts();
        renderCartBadge();
        return;
      }

      const fav = e.target.closest('[data-fav]');
      if (fav) {
        e.preventDefault();
        showToast('РР·Р±СЂР°РЅРЅРѕРµ вЂ” РґРµРјРѕ (СЂР°Р·РґРµР» РІ СЂР°Р·СЂР°Р±РѕС‚РєРµ).');
        return;
      }

      const pageBtn = e.target.closest('[data-page]');
      if (pageBtn && !pageBtn.disabled) {
        const p = Number(pageBtn.getAttribute('data-page'));
        if (p >= 1) { state.page = p; renderProducts(); scrollToCatalog(); }
        return;
      }

      const dec = e.target.closest('[data-cart-dec]');
      if (dec) { setCartQty(Number(dec.getAttribute('data-cart-dec')), (state.cart.find(i=>i.id===Number(dec.getAttribute('data-cart-dec')))||{qty:1}).qty - 1); return; }
      const inc = e.target.closest('[data-cart-inc]');
      if (inc) { setCartQty(Number(inc.getAttribute('data-cart-inc')), (state.cart.find(i=>i.id===Number(inc.getAttribute('data-cart-inc')))||{qty:1}).qty + 1); return; }
      const rem = e.target.closest('[data-cart-remove]');
      if (rem) { removeFromCart(Number(rem.getAttribute('data-cart-remove'))); return; }
    });

    // Catalog toggle scroll
    $('catalogToggle').addEventListener('click', () => { showView('home'); scrollToCatalog(); });
    $('heroCatalogBtn').addEventListener('click', () => { showView('home'); scrollToCatalog(); });

    // Burger / mobile nav
    $('burgerBtn').addEventListener('click', () => { qs('.catnav').classList.toggle('open'); });

    // Search
    const doSearch = () => {
      state.query = $('searchInput').value.trim();
      state.page = 1;
      showView('home');
      renderProducts();
      scrollToCatalog();
    };
    $('searchBtn').addEventListener('click', doSearch);
    $('searchInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doSearch(); } });

    // Filters
    $('applyFiltersBtn').addEventListener('click', () => {
      applyFiltersFromUI();
      closeFiltersDrawer();
      renderProducts();
      scrollToCatalog();
    });
    $('resetFilters').addEventListener('click', () => { resetFilters(); closeFiltersDrawer(); });
    $('sortSelect').addEventListener('change', () => { state.sort = $('sortSelect').value; state.page = 1; renderProducts(); });
    $('filterCategory').addEventListener('change', () => { state.category = $('filterCategory').value; });

    // Mobile filters drawer
    $('mobileFiltersBtn').addEventListener('click', openFiltersDrawer);
    $('drawerOverlay').addEventListener('click', closeFiltersDrawer);

    // Checkout
    $('backToCart').addEventListener('click', (e) => { e.preventDefault(); goCart(); });
    $('backToCatalog').addEventListener('click', (e) => { e.preventDefault(); goHome(); scrollToCatalog(); });
    $('checkoutForm').addEventListener('submit', (e) => { e.preventDefault(); placeOrder(); });
    qsa('input[name="delivery"]').forEach(r => r.addEventListener('change', syncDeliveryUI));

    // Success
    $('successHomeBtn').addEventListener('click', () => { goHome(); scrollToCatalog(); });
    $('successOrdersBtn').addEventListener('click', () => goAccount('orders'));

    // Account
    qsa('.account-menu-item').forEach(btn => {
      btn.addEventListener('click', () => setAccountTab(btn.getAttribute('data-account-tab')));
    });
    $('saveProfileBtn').addEventListener('click', () => {
      state.profile.name = $('accName').value.trim();
      state.profile.phone = $('accPhone').value.trim();
      state.profile.email = $('accEmail').value.trim();
      state.profile.address = $('accAddress').value.trim();
      saveProfile();
      renderAccount();
      const msg = $('profileSavedMsg');
      msg.style.display = 'block';
      setTimeout(() => { msg.style.display = 'none'; }, 2500);
    });
  }

  function applyFiltersFromUI() {
    state.category = $('filterCategory').value || 'all';
    state.minPrice = $('priceMin').value === '' ? '' : Number($('priceMin').value);
    state.maxPrice = $('priceMax').value === '' ? '' : Number($('priceMax').value);
    state.inStockOnly = $('filterInStock').checked;
    state.discountOnly = $('filterDiscount').checked;
    state.minRating = Number($('filterRating').value || 0);
    state.page = 1;
  }

  function resetFilters() {
    state.category = 'all';
    state.query = '';
    state.minPrice = '';
    state.maxPrice = '';
    state.inStockOnly = false;
    state.discountOnly = false;
    state.minRating = 0;
    state.sort = 'popular';
    state.page = 1;
    $('searchInput').value = '';
    $('filterCategory').value = 'all';
    $('priceMin').value = '';
    $('priceMax').value = '';
    $('filterInStock').checked = false;
    $('filterDiscount').checked = false;
    $('filterRating').value = '0';
    $('sortSelect').value = 'popular';
    renderCategoryNav();
    renderProducts();
  }

  function resetToCatalogHome() {
    // Keep cart/profile/orders; just reset catalog view filters visually if needed
    renderCategoryNav();
  }

  function openFiltersDrawer() {
    $('filtersPanel').classList.add('open');
    $('drawerOverlay').classList.add('show');
  }
  function closeFiltersDrawer() {
    $('filtersPanel').classList.remove('open');
    $('drawerOverlay').classList.remove('show');
  }

  // ---------- Render root ----------
  function render() {
    renderCartBadge();
    renderCategoryNav();
    syncCategorySelect();
    // keep category select in sync
    $('filterCategory').value = state.category || 'all';

    if (state.view === 'home') renderProducts();
    if (state.view === 'product') renderProductPage();
    if (state.view === 'cart') renderCart();
    if (state.view === 'checkout') { renderCheckout(); prefillCheckout(); }
    if (state.view === 'account') renderAccount();
  }

  function prefillCheckout() {
    if (state.profile.name && !$('cName').value) $('cName').value = state.profile.name;
    if (state.profile.phone && !$('cPhone').value) $('cPhone').value = state.profile.phone;
    if (state.profile.email && !$('cEmail').value) $('cEmail').value = state.profile.email;
    if (state.profile.address && !$('cAddress').value) $('cAddress').value = state.profile.address;
  }

  // ---------- Init ----------
  function init() {
    bindEvents();
    syncCategorySelect();
    $('filterCategory').value = state.category;
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();

