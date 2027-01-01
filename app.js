/* ===========================================
   «Домашний очаг» — демонстрационный магазин
   Данные: products.data.js (из assortment.csv)
   Корзина/заказы/профиль/отзывы — localStorage
   =========================================== */

(function () {
  'use strict';

  // ---------- Utilities ----------
  const fmtPrice = (n) => new Intl.NumberFormat('ru-RU').format(Math.round(Number(n) || 0)) + ' \u20BD';
  const $ = (id) => document.getElementById(id);
  const qs = (sel, root = document) => root.querySelector(sel);
  const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const uid = () => 'ORD-' + Date.now().toString().slice(-8) + '-' + Math.floor(Math.random() * 900 + 100);
  const todayStr = () => new Date().toLocaleDateString('ru-RU');

  function load(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value ?? fallback;
    } catch {
      return fallback;
    }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage disabled */ }
  }
  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function plural(n, one, few, many) {
    const abs = Math.abs(n) % 100;
    const last = abs % 10;
    if (abs > 10 && abs < 20) return many;
    if (last > 1 && last < 5) return few;
    if (last === 1) return one;
    return many;
  }
  function showToast(message) {
    const toast = $('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => toast.classList.remove('show'), 2400);
  }

  // ---------- Catalog data ----------
  // Поиск: лёгкий русский стемминг + префиксное сравнение, чтобы «кастрюлю»,
  // «тарелок», «сковородка» и «микроволновка» находили нужные товары.
  const SEARCH_STOP = new Set([
    'для', 'и', 'в', 'во', 'на', 'с', 'со', 'из', 'по', 'от', 'до', 'или', 'к', 'ко', 'как',
    'под', 'при', 'без', 'а', 'но', 'же', 'ли', 'бы', 'не', 'что', 'это', 'у', 'о', 'об', 'за',
    'над', 'то', 'все', 'мне', 'меня', 'мой', 'моя', 'мои', 'твой', 'свой', 'шт', 'уп', 'арт'
  ]);
  const SEARCH_SUFFIXES = [
    'иями', 'ями', 'ами', 'ого', 'его', 'ому', 'ему', 'ыми', 'ими', 'ией', 'иях', 'иям',
    'ием', 'ая', 'яя', 'ое', 'ее', 'ые', 'ие', 'ой', 'ей', 'ий', 'ый', 'ую', 'юю',
    'ов', 'ев', 'ам', 'ям', 'ах', 'ях', 'ом', 'ем', 'ию', 'ия', 'ие', 'ии', 'ью', 'ья', 'ье',
    'ы', 'и', 'а', 'я', 'о', 'е', 'у', 'ю', 'ь', 'й'
  ];
  function normalizeSearch(value) {
    return String(value ?? '').toLowerCase().replace(/ё/g, 'е');
  }
  function stemSearchWord(word) {
    if (word.length <= 3) return word;
    let stem = word;
    for (const suffix of SEARCH_SUFFIXES) {
      if (stem.length - suffix.length >= 3 && stem.endsWith(suffix)) {
        stem = stem.slice(0, -suffix.length);
        break;
      }
    }
    // беглые гласные: «чашек» → «чаш», «тарелок» → «тарел»
    if (stem.length >= 5 && (stem.endsWith('ок') || stem.endsWith('ек'))) stem = stem.slice(0, -2);
    return stem;
  }
  function tokenizeSearch(value) {
    const normalized = normalizeSearch(value).replace(/[^a-zа-я0-9]+/g, ' ').trim();
    return normalized ? normalized.split(' ') : [];
  }
  function buildSearchIndex(product) {
    const searchText = normalizeSearch([product.title, product.brand, product.category, product.subcategory, product.sku, product.variantLabel].join(' '));
    const tokens = tokenizeSearch(searchText);
    const stems = new Map();
    for (const token of tokens) {
      if (SEARCH_STOP.has(token) || token.length < 2) continue;
      const isRaw = /[0-9]/.test(token) || /[a-z]/.test(token);
      const stem = isRaw ? token : stemSearchWord(token);
      if (!stems.has(stem)) stems.set(stem, { stem, short: !isRaw && stem.length < token.length });
    }
    const compact = searchText.replace(/[^a-zа-я0-9]/g, '');
    const skuCompactRaw = normalizeSearch(product.sku).replace(/[^a-zа-я0-9]/g, '');
    const skuCompact = skuCompactRaw.replace(/^[оo](?=\d)/, '');
    return {
      searchText,
      searchTokens: Array.from(new Set(tokens)),
      searchCompact: compact,
      skuCompact,
      skuNumeric: /^\d+$/.test(skuCompact) ? skuCompact : '',
      searchStems: Array.from(stems.values())
    };
  }
  function parseSearchQuery(value) {
    const rawChecks = [];
    const wordStems = [];
    for (const token of tokenizeSearch(value)) {
      if (SEARCH_STOP.has(token)) continue;
      if (/[0-9]/.test(token) || /[a-z]/.test(token)) rawChecks.push(token);
      else if (token.length >= 2) wordStems.push(stemSearchWord(token));
    }
    const normalized = normalizeSearch(value).trim();
    return {
      normalized,
      compact: normalized.replace(/[^a-zа-я0-9]/g, ''),
      rawChecks,
      wordStems,
      hasCriteria: rawChecks.length > 0 || wordStems.length > 0
    };
  }
  function rawSearchMatches(product, token) {
    const numeric = /^\d+$/.test(token);
    if (numeric) {
      if (product.skuNumeric && product.skuNumeric.includes(token)) return true;
      for (const t of product.searchTokens) if (t.startsWith(token)) return true;
      return false;
    }
    if (/^[a-z0-9]+$/.test(token) && /\d/.test(token)) {
      // Артикул/модель без дефисов: «ct0014» находит «CT-0014».
      if (product.searchCompact.includes(token)) return true;
    }
    for (const t of product.searchTokens) if (t.startsWith(token)) return true;
    return false;
  }
  function isExactSkuMatch(product, queryInfo) {
    return !!queryInfo.compact && queryInfo.compact.length >= 3 && product.skuCompact === queryInfo.compact;
  }
  function commonPrefixLength(a, b) {
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    return i;
  }
  function searchStemMatches(stems, queryStem) {
    const queryKey = queryStem.slice(0, 6);
    for (const entry of stems) {
      const stem = entry.stem;
      if (stem === queryStem) return true;
      const stemKey = stem.slice(0, 6);
      if (stemKey.startsWith(queryKey)) return true;
      // Обратное направление — только для усечённых форм вроде «тарелок» → «тарел»,
      // чтобы запрос «тарелка» находил «тарелок», но «микроволновка» не цепляла «микро».
      if (entry.short && stem.length >= 5 && queryStem.startsWith(stemKey) && commonPrefixLength(stemKey, queryKey) >= 5) return true;
    }
    return false;
  }
  function matchesSearch(product, queryInfo) {
    if (!queryInfo.normalized) return true;
    if (!queryInfo.hasCriteria) return product.searchText.includes(queryInfo.normalized);
    for (const check of queryInfo.rawChecks) {
      if (!rawSearchMatches(product, check)) return false;
    }
    for (const stem of queryInfo.wordStems) {
      if (!searchStemMatches(product.searchStems, stem)) return false;
    }
    return true;
  }

  const IMAGE_NAMES = window.DOMA_IMAGES || [];
  const PHOTOS = window.DOMA_PHOTOS || {};
  const PRODUCTS = (window.DOMA_PRODUCTS || []).map(p => {
    const indexed = buildSearchIndex(p);
    return {
      ...p,
      photo: PHOTOS[p.id] ? 'assets/photos/' + PHOTOS[p.id] : '',
      image: PHOTOS[p.id] ? 'assets/photos/' + PHOTOS[p.id] : 'assets/products/' + (IMAGE_NAMES[p.img] || 'table') + '.svg',
      searchText: indexed.searchText,
      searchTokens: indexed.searchTokens,
      searchCompact: indexed.searchCompact,
      skuCompact: indexed.skuCompact,
      skuNumeric: indexed.skuNumeric,
      searchStems: indexed.searchStems
    };
  });
  const PRODUCT_BY_ID = new Map(PRODUCTS.map(p => [p.id, p]));

  const TAXONOMY = Array.isArray(window.DOMA_TAXONOMY) ? window.DOMA_TAXONOMY : [];
  const CATEGORY_META = new Map(TAXONOMY.map(c => [c.name, c]));
  const ORDER = TAXONOMY.map(c => c.name);
  for (const p of PRODUCTS) {
    if (p.category && !ORDER.includes(p.category)) ORDER.push(p.category);
  }
  const CATEGORY_ORDER = ORDER.filter(cat => PRODUCTS.some(p => p.category === cat));
  const CATEGORIES = CATEGORY_ORDER;

  const SUBCATEGORY_MAP = new Map();
  const CATEGORY_COUNTS = new Map();
  const SUBCATEGORY_COUNTS = new Map();
  for (const p of PRODUCTS) {
    if (!p.category) continue;
    CATEGORY_COUNTS.set(p.category, (CATEGORY_COUNTS.get(p.category) || 0) + 1);
    if (p.subcategory) {
      const subKey = p.category + '||' + p.subcategory;
      SUBCATEGORY_COUNTS.set(subKey, (SUBCATEGORY_COUNTS.get(subKey) || 0) + 1);
    }
  }
  for (const cat of CATEGORIES) {
    const meta = CATEGORY_META.get(cat);
    const ordered = meta && Array.isArray(meta.subs) ? meta.subs.slice() : [];
    for (const p of PRODUCTS) {
      if (p.category === cat && p.subcategory && !ordered.includes(p.subcategory)) {
        ordered.push(p.subcategory);
      }
    }
    SUBCATEGORY_MAP.set(cat, ordered.filter(sub => (SUBCATEGORY_COUNTS.get(cat + '||' + sub) || 0) > 0));
  }

  // Группы одинаковых товаров разных размеров / вариантов
  const GROUP_MEMBERS = new Map();
  for (const p of PRODUCTS) {
    if (!p.groupId) continue;
    if (!GROUP_MEMBERS.has(p.groupId)) GROUP_MEMBERS.set(p.groupId, []);
    GROUP_MEMBERS.get(p.groupId).push(p);
  }
  function variantSort(a, b) {
    const na = parseFloat(String(a.variantLabel || '').replace(',', '.'));
    const nb = parseFloat(String(b.variantLabel || '').replace(',', '.'));
    const sa = Number.isFinite(na) ? na : Number.MAX_SAFE_INTEGER;
    const sb = Number.isFinite(nb) ? nb : Number.MAX_SAFE_INTEGER;
    if (sa !== sb) return sa - sb;
    return String(a.variantLabel || '').localeCompare(String(b.variantLabel || ''), 'ru') ||
      a.title.localeCompare(b.title, 'ru') || a.id - b.id;
  }
  for (const list of GROUP_MEMBERS.values()) list.sort(variantSort);

  const QUICK_CATEGORIES = [
    'Посуда и сервировка',
    'Кастрюли и сковороды',
    'Кухонные принадлежности',
    'Крупная техника',
    'Техника для дома'
  ];

  // ---------- State ----------
  const state = {
    view: 'home',
    category: 'all',
    subcategory: 'all',
    query: '',
    minPrice: null,
    maxPrice: null,
    inStockOnly: false,
    sort: 'popular',
    page: 1,
    perPage: 12,
    activeProductId: null,
    megaCategory: QUICK_CATEGORIES.find(cat => CATEGORIES.includes(cat)) || CATEGORIES[0] || '',
    cart: load('demo_cart', []),
    orders: load('demo_orders', []),
    profile: load('demo_profile', { name: '', phone: '', email: '', address: '' }),
    reviews: load('demo_reviews', {}),
    favorites: load('demo_favorites', [])
  };

  function saveCart() { save('demo_cart', state.cart); }
  function saveOrders() { save('demo_orders', state.orders); }
  function saveProfile() { save('demo_profile', state.profile); }
  function saveReviews() { save('demo_reviews', state.reviews); }
  function saveFavorites() { save('demo_favorites', state.favorites); }

  // ---------- Derived ----------
  function getProduct(id) { return PRODUCT_BY_ID.get(Number(id)); }
  function groupMembersOf(product) {
    if (!product) return [];
    if (product.groupId && GROUP_MEMBERS.has(product.groupId)) return GROUP_MEMBERS.get(product.groupId);
    return [product];
  }
  function priceRange(list) {
    const prices = list.map(item => Number(item.price) || 0).filter(price => price > 0);
    if (!prices.length) return { min: 0, max: 0, from: false };
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    return { min, max, from: min !== max };
  }
  function pickRepresentative(members) {
    return members.slice().sort((a, b) => {
      const sa = (a.stock > 0 ? 0 : 2) + (a.photo ? 0 : 1);
      const sb = (b.stock > 0 ? 0 : 2) + (b.photo ? 0 : 1);
      if (sa !== sb) return sa - sb;
      const pa = a.price > 0 ? a.price : Number.MAX_SAFE_INTEGER;
      const pb = b.price > 0 ? b.price : Number.MAX_SAFE_INTEGER;
      if (pa !== pb) return pa - pb;
      return a.id - b.id;
    })[0];
  }
  function makeCardItem(product, matched = null) {
    const members = groupMembersOf(product);
    const matchedList = matched && matched.length ? matched : [product];
    return { product, matched: matchedList, members, prices: priceRange(matchedList) };
  }
  function collapseProducts(list) {
    const buckets = new Map();
    for (const p of list) {
      const key = p.groupId ? 'g' + p.groupId : 'p' + p.id;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(p);
    }
    const items = [];
    for (const matched of buckets.values()) {
      const product = pickRepresentative(matched);
      const members = groupMembersOf(product);
      items.push({ product, matched, members, prices: priceRange(matched) });
    }
    return items;
  }

  function displayTitle(product) {
    if (!product) return '';
    const title = String(product.title || '');
    const label = String(product.variantLabel || '');
    if (!label || title.toLowerCase().includes(label.toLowerCase())) return title;
    return `${title} (${label})`;
  }

  function cartCount() { return state.cart.reduce((sum, item) => sum + item.qty, 0); }
  function cartItemsDetailed() {
    return state.cart.map(item => {
      const product = getProduct(item.id);
      if (!product) return null;
      const qty = Math.max(1, Math.min(item.qty, product.stock || 1));
      return { ...product, qty, lineTotal: product.price * qty };
    }).filter(Boolean);
  }
  function cartTotal() { return cartItemsDetailed().reduce((sum, item) => sum + item.lineTotal, 0); }

  function getReviews(productId) {
    return (state.reviews[productId] || []).slice().reverse();
  }
  function getRatingInfo(product) {
    const list = state.reviews[product.id] || [];
    if (!list.length) return { rating: 0, count: 0 };
    const sum = list.reduce((total, review) => total + (Number(review.rating) || 0), 0);
    return { rating: Math.round((sum / list.length) * 10) / 10, count: list.length };
  }

  function sortPopular(a, b) {
    // В демо сначала показываем товары с реальными фотографиями, внутри — кураторский порядок.
    const pa = a.photo ? 0 : 1;
    const pb = b.photo ? 0 : 1;
    if (pa !== pb) return pa - pb;
    const fa = a.featured || 9999;
    const fb = b.featured || 9999;
    if (fa !== fb) return fa - fb;
    if (b.stock !== a.stock) return b.stock - a.stock;
    return a.title.localeCompare(b.title, 'ru');
  }

  function getFilteredProducts() {
    let list = PRODUCTS.slice();
    const queryInfo = parseSearchQuery(state.query);
    if (queryInfo.normalized) list = list.filter(p => matchesSearch(p, queryInfo));
    if (state.category !== 'all') list = list.filter(p => p.category === state.category);
    if (state.category !== 'all' && state.subcategory !== 'all') {
      list = list.filter(p => p.subcategory === state.subcategory);
    }
    if (state.minPrice !== null && state.minPrice !== '') {
      list = list.filter(p => p.price >= Number(state.minPrice));
    }
    if (state.maxPrice !== null && state.maxPrice !== '') {
      list = list.filter(p => p.price <= Number(state.maxPrice));
    }
    if (state.inStockOnly) list = list.filter(p => p.stock > 0);

    const items = collapseProducts(list);
    switch (state.sort) {
      case 'price-asc':
        items.sort((a, b) => (a.prices.min || Infinity) - (b.prices.min || Infinity) || a.product.title.localeCompare(b.product.title, 'ru'));
        break;
      case 'price-desc':
        items.sort((a, b) => (b.prices.max || 0) - (a.prices.max || 0) || a.product.title.localeCompare(b.product.title, 'ru'));
        break;
      case 'name':
        items.sort((a, b) => a.product.title.localeCompare(b.product.title, 'ru'));
        break;
      case 'stock':
        items.sort((a, b) => b.product.stock - a.product.stock || a.product.title.localeCompare(b.product.title, 'ru'));
        break;
      case 'new':
        items.sort((a, b) => b.product.id - a.product.id);
        break;
      default:
        if (queryInfo.normalized) {
          items.sort((a, b) => {
            const ea = isExactSkuMatch(a.product, queryInfo) ? 0 : 1;
            const eb = isExactSkuMatch(b.product, queryInfo) ? 0 : 1;
            return ea - eb || sortPopular(a.product, b.product);
          });
        } else {
          items.sort((a, b) => sortPopular(a.product, b.product));
        }
    }
    return items;
  }

  // ---------- Navigation ----------
  const views = ['home', 'product', 'cart', 'checkout', 'success', 'account', 'info'];

  function showView(name, options = {}) {
    state.view = name;
    views.forEach(view => {
      const el = $('view-' + view);
      if (el) el.classList.toggle('active', view === name);
    });
    if (!options.keepScroll) window.scrollTo({ top: 0, behavior: 'smooth' });
    closeMobileMenus();
    render();
  }

  function closeMegaMenu() {
    const catnav = qs('.catnav');
    const mega = $('megaMenu');
    const toggle = $('megaToggle');
    if (catnav) catnav.classList.remove('mega-open');
    if (mega) mega.classList.remove('open');
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
  }

  function closeMobileMenus() {
    const filters = $('filtersPanel');
    const overlay = $('drawerOverlay');
    const catnav = qs('.catnav');
    if (filters) filters.classList.remove('open');
    if (overlay) overlay.classList.remove('show');
    if (catnav) catnav.classList.remove('open');
    const burger = $('burgerBtn');
    if (burger) burger.setAttribute('aria-expanded', 'false');
    closeMegaMenu();
  }

  function goHome() {
    state.activeProductId = null;
    showView('home');
  }
  function goCart() { showView('cart'); }
  function goCheckout() {
    if (state.cart.length === 0) {
      showToast('Корзина пуста');
      goCart();
      return;
    }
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

  function scrollToCatalog() {
    const section = $('catalogSection');
    if (!section) return;
    const header = qs('.header');
    const offset = (header ? header.offsetHeight : 120) + 12;
    const top = section.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  // ---------- Category navigation / mega menu ----------
  function orderedTopCategories() {
    const ordered = [];
    for (const cat of QUICK_CATEGORIES) {
      if (CATEGORIES.includes(cat) && !ordered.includes(cat)) ordered.push(cat);
    }
    for (const cat of CATEGORIES) {
      if (!ordered.includes(cat)) ordered.push(cat);
    }
    return ordered;
  }

  function renderCategoryNav() {
    const nav = $('categoryNav');
    if (nav) {
      nav.innerHTML = orderedTopCategories().map((category, index) => {
        const active = state.category === category ? ' active' : '';
        const extra = index >= 5 ? ' catnav-extra' : '';
        return `<button type="button" class="catnav-link${active}${extra}" data-cat="${escapeHtml(category)}">${escapeHtml(category)}</button>`;
      }).join('');
    }

    const mega = $('megaMenu');
    if (mega) {
      const current = CATEGORIES.includes(state.megaCategory) ? state.megaCategory : CATEGORIES[0];
      state.megaCategory = current;
      mega.innerHTML = `
        <div class="mega-shell">
          <nav class="mega-cats" aria-label="Разделы каталога">
            ${CATEGORIES.map(category => {
              const meta = CATEGORY_META.get(category) || {};
              const icon = meta.icon || 'basket';
              const count = CATEGORY_COUNTS.get(category) || 0;
              const isCurrent = category === current;
              return `<button type="button" class="mega-cat-btn${isCurrent ? ' active' : ''}" data-mega-cat-btn="${escapeHtml(category)}" aria-pressed="${isCurrent}">
                <span class="mega-cat-icon"><img src="assets/products/${escapeHtml(icon)}.svg" alt="" loading="lazy"></span>
                <span class="mega-cat-name">${escapeHtml(category)}</span>
                <span class="mega-cat-count">${count}</span>
                <svg class="mega-cat-chevron" width="12" height="8" viewBox="0 0 12 8" fill="none" aria-hidden="true"><path d="M1 1.5L6 6.5L11 1.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </button>`;
            }).join('')}
          </nav>
          <div class="mega-detail" id="megaDetail"></div>
        </div>`;
    }
    renderMegaDetail();
  }

  function setMegaCategory(category) {
    if (!CATEGORIES.includes(category) || state.megaCategory === category) return;
    state.megaCategory = category;
    const mega = $('megaMenu');
    if (mega) {
      qsa('[data-mega-cat-btn]', mega).forEach(btn => {
        const active = btn.getAttribute('data-mega-cat-btn') === category;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }
    renderMegaDetail();
  }

  function renderMegaDetail() {
    const detail = $('megaDetail');
    if (!detail) return;
    const category = state.megaCategory;
    if (!category || !CATEGORIES.includes(category)) {
      detail.innerHTML = '';
      return;
    }
    const meta = CATEGORY_META.get(category) || {};
    const subs = SUBCATEGORY_MAP.get(category) || [];
    const count = CATEGORY_COUNTS.get(category) || 0;
    const icon = meta.icon || 'basket';
    detail.innerHTML = `
      <div class="mega-detail-head">
        <span class="mega-detail-icon"><img src="assets/products/${escapeHtml(icon)}.svg" alt="" loading="lazy"></span>
        <div>
          <div class="mega-detail-title">${escapeHtml(category)}</div>
          <div class="mega-detail-count">${count} ${plural(count, 'товар', 'товара', 'товаров')}</div>
        </div>
      </div>
      <div class="mega-subs">
        ${subs.length ? subs.map(sub => {
          const subCount = SUBCATEGORY_COUNTS.get(category + '||' + sub) || 0;
          const subActive = state.category === category && state.subcategory === sub;
          return `<button type="button" class="mega-sub${subActive ? ' active' : ''}" data-cat="${escapeHtml(category)}" data-sub="${escapeHtml(sub)}">${escapeHtml(sub)} <span>${subCount}</span></button>`;
        }).join('') : '<span class="mega-subs-empty">Подразделы не заданы</span>'}
      </div>
      <button type="button" class="mega-all-btn${state.category === category && state.subcategory === 'all' ? ' active' : ''}" data-cat="${escapeHtml(category)}" data-sub="all">Все товары раздела <span>${count}</span></button>`;
  }

  function syncCategorySelect() {
    const select = $('filterCategory');
    if (!select) return;
    select.innerHTML = '<option value="all">Все категории</option>' +
      CATEGORIES.map(category => `<option value="${escapeHtml(category)}">${escapeHtml(category)} (${CATEGORY_COUNTS.get(category) || 0})</option>`).join('');
    select.value = CATEGORIES.includes(state.category) ? state.category : 'all';
    if (select.value === 'all' && state.category !== 'all') state.category = 'all';
  }

  function syncSubcategorySelect() {
    const select = $('filterSubcategory');
    if (!select) return;
    if (state.category === 'all' || !CATEGORIES.includes(state.category)) {
      let html = '<option value="all">Все подразделы</option>';
      for (const category of CATEGORIES) {
        const subs = SUBCATEGORY_MAP.get(category) || [];
        if (!subs.length) continue;
        html += `<optgroup label="${escapeHtml(category)}">` +
          subs.map(sub => `<option value="${escapeHtml(category)}|||${escapeHtml(sub)}">${escapeHtml(sub)} (${SUBCATEGORY_COUNTS.get(category + '||' + sub) || 0})</option>`).join('') +
          '</optgroup>';
      }
      select.innerHTML = html;
      select.value = 'all';
    } else {
      const subs = SUBCATEGORY_MAP.get(state.category) || [];
      select.innerHTML = '<option value="all">Все подразделы</option>' +
        subs.map(sub => `<option value="${escapeHtml(sub)}">${escapeHtml(sub)} (${SUBCATEGORY_COUNTS.get(state.category + '||' + sub) || 0})</option>`).join('');
      select.value = subs.includes(state.subcategory) ? state.subcategory : 'all';
      if (select.value === 'all' && state.subcategory !== 'all') state.subcategory = 'all';
    }
  }

  function renderSubcategoryChips() {
    const root = $('subcategoryChips');
    if (!root) return;
    if (state.category === 'all' || !CATEGORIES.includes(state.category) || state.query.trim()) {
      root.innerHTML = '';
      root.style.display = 'none';
      return;
    }
    const subs = SUBCATEGORY_MAP.get(state.category) || [];
    if (!subs.length) {
      root.innerHTML = '';
      root.style.display = 'none';
      return;
    }
    root.style.display = '';
    root.innerHTML =
      `<button type="button" class="subchip ${state.subcategory === 'all' ? 'active' : ''}" data-sub-chip="all">Все <span>${CATEGORY_COUNTS.get(state.category) || 0}</span></button>` +
      subs.map(sub => {
        const count = SUBCATEGORY_COUNTS.get(state.category + '||' + sub) || 0;
        const active = state.subcategory === sub ? 'active' : '';
        return `<button type="button" class="subchip ${active}" data-sub-chip="${escapeHtml(sub)}">${escapeHtml(sub)} <span>${count}</span></button>`;
      }).join('');
  }

  function chooseCategory(category, subcategory = 'all') {
    if (category === 'all' || !CATEGORIES.includes(category)) {
      state.category = 'all';
      state.subcategory = 'all';
    } else {
      state.category = category;
      state.subcategory = subcategory && subcategory !== 'all' ? subcategory : 'all';
    }
    state.page = 1;
    if (state.query.trim()) {
      state.query = '';
      const input = $('searchInput');
      if (input) input.value = '';
    }
    syncCategorySelect();
    syncSubcategorySelect();
    renderSubcategoryChips();
    renderCategoryNav();
    if (state.view !== 'home') {
      showView('home');
    } else {
      renderProducts();
    }
    scrollToCatalog();
    closeMobileMenus();
  }

  function chooseSubcategory(subcategory) {
    if (state.category === 'all') return;
    state.subcategory = subcategory || 'all';
    if (state.subcategory !== 'all' && !(SUBCATEGORY_MAP.get(state.category) || []).includes(state.subcategory)) {
      state.subcategory = 'all';
    }
    state.page = 1;
    syncSubcategorySelect();
    renderSubcategoryChips();
    renderCategoryNav();
    renderProducts();
    scrollToCatalog();
  }

  // ---------- Product grid ----------
  function productCardHTML(item) {
    const product = item && item.product ? item.product : item;
    const members = item && item.members ? item.members : groupMembersOf(product);
    const prices = item && item.prices ? item.prices : priceRange([product]);
    const isGroup = members.length > 1;
    const inCart = state.cart.some(entry => entry.id === product.id);
    const isFavorite = state.favorites.includes(product.id);
    const rating = getRatingInfo(product);
    const price = prices.min > 0
      ? (prices.from ? 'от ' + fmtPrice(prices.min) : fmtPrice(prices.min))
      : 'Цена по запросу';
    const allOut = members.every(member => (Number(member.stock) || 0) <= 0);
    const badges = [];
    if (isGroup) {
      badges.push(`<span class="pbadge pbadge-variants">${members.length} ${plural(members.length, 'вариант', 'варианта', 'вариантов')}</span>`);
    }
    if (allOut) {
      badges.push('<span class="pbadge pbadge-out">Нет в наличии</span>');
    }
    const ratingHTML = rating.count
      ? `<span class="rating"><span class="star">★</span> ${rating.rating.toFixed(1)} <span class="reviews-count">(${rating.count})</span></span>`
      : '';
    const metaParts = [];
    if (product.brand && product.brand !== 'Домашний очаг') metaParts.push(escapeHtml(product.brand));
    if (product.sku) metaParts.push('Арт. ' + escapeHtml(product.sku));
    const metaHTML = rating.count || metaParts.length
      ? `<div class="product-meta">${ratingHTML}<span class="product-sku">${metaParts.join(' · ')}</span></div>`
      : '';
    const variantLabels = isGroup
      ? members.map(member => member.variantLabel).filter(Boolean).join(' · ')
      : '';
    const variantsHint = isGroup && variantLabels
      ? `<div class="product-variants-hint" title="${escapeHtml(variantLabels)}">${escapeHtml(variantLabels)}</div>`
      : '';
    const categoryLine = product.subcategory
      ? `${product.category} · ${product.subcategory}`
      : product.category;

    let action;
    if (isGroup) {
      action = `<button type="button" class="btn-cart btn-cart-variants" data-open-product="${product.id}">Выбрать вариант</button>`;
    } else if (product.stock <= 0) {
      action = '<button type="button" class="btn-cart" disabled>Нет в наличии</button>';
    } else if (product.price <= 0) {
      action = `<button type="button" class="btn-cart" data-ask-price="${product.id}">Уточнить цену</button>`;
    } else {
      action = `<button type="button" class="btn-cart ${inCart ? 'in-cart' : ''}" data-add-cart="${product.id}">${inCart ? 'В корзине' : 'В корзину'}</button>`;
    }

    return `
      <article class="product-card" data-product-id="${product.id}">
        <div class="product-media">
          <a class="product-media-link" href="#" data-open-product="${product.id}" aria-label="${escapeHtml(product.title)}">
            <img class="product-img${product.photo ? ' product-img--photo' : ''}" src="${product.image}" alt="${escapeHtml(product.title)}" loading="lazy">
          </a>
          ${badges.length ? `<div class="pbadges">${badges.join('')}</div>` : ''}
          <button type="button" class="fav-btn ${isFavorite ? 'active' : ''}" data-fav="${product.id}" aria-label="${isFavorite ? 'Убрать из избранного' : 'В избранное'}">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 21s-7-4.4-9.3-8.1C.5 9.5 1.3 6.1 4 4.2c2.1-1.5 5-1.2 6.8.6L12 6l1.2-1.2c1.8-1.8 4.7-2.1 6.8-.6 2.7 1.9 3.5 5.3 1.3 8.7C19 16.6 12 21 12 21z" stroke="currentColor" stroke-width="1.7"/></svg>
          </button>
        </div>
        <div class="product-body">
          <div class="product-category" title="${escapeHtml(categoryLine)}">${escapeHtml(categoryLine)}</div>
          <h3 class="product-title"><a href="#" data-open-product="${product.id}">${escapeHtml(product.title)}</a></h3>
          <div class="product-price-row"><span class="price-current">${price}</span></div>
          ${variantsHint}
          ${metaHTML}
          <div class="product-actions">${action}</div>
        </div>
      </article>`;
  }

  function renderProducts() {
    renderSubcategoryChips();
    const all = getFilteredProducts();
    const total = all.length;
    const totalPages = Math.max(1, Math.ceil(total / state.perPage));
    if (state.page > totalPages) state.page = totalPages;
    const start = (state.page - 1) * state.perPage;
    const pageItems = all.slice(start, start + state.perPage);

    $('productCount').textContent = total;
    const countWord = $('productCountWord');
    if (countWord) countWord.textContent = plural(total, 'товар', 'товара', 'товаров');
    const title = $('catalogTitle');
    if (state.query.trim()) {
      title.textContent = `Результаты по запросу «${state.query.trim()}»`;
    } else if (state.category !== 'all') {
      title.textContent = state.subcategory !== 'all'
        ? `${state.category} · ${state.subcategory}`
        : state.category;
    } else {
      title.textContent = 'Витрина магазина';
    }

    const grid = $('productsGrid');
    if (!pageItems.length) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <div class="empty-icon">⌕</div>
          <h3>Ничего не найдено</h3>
          <p>Попробуйте изменить запрос или сбросить фильтры.</p>
          <button type="button" class="btn btn-primary" id="emptyResetBtn">Сбросить фильтры</button>
        </div>`;
      $('pagination').innerHTML = '';
      const reset = $('emptyResetBtn');
      if (reset) reset.addEventListener('click', resetFilters);
      return;
    }

    grid.innerHTML = pageItems.map(productCardHTML).join('');
    renderPagination(totalPages);
  }

  function renderPagination(totalPages) {
    const el = $('pagination');
    const info = `<span class="page-info">Страница ${state.page} из ${totalPages}</span>`;
    if (totalPages <= 1) {
      el.innerHTML = info;
      return;
    }
    const pages = [];
    const add = (page) => { if (page >= 1 && page <= totalPages && !pages.includes(page)) pages.push(page); };
    add(1);
    for (let i = state.page - 2; i <= state.page + 2; i++) add(i);
    add(totalPages);
    pages.sort((a, b) => a - b);

    let html = `<button type="button" class="page-btn" data-page="${state.page - 1}" ${state.page === 1 ? 'disabled' : ''} aria-label="Назад">‹</button>`;
    let previous = 0;
    pages.forEach(page => {
      if (page - previous > 1) html += '<span class="page-dots">…</span>';
      html += `<button type="button" class="page-btn ${page === state.page ? 'active' : ''}" data-page="${page}">${page}</button>`;
      previous = page;
    });
    html += `<button type="button" class="page-btn" data-page="${state.page + 1}" ${state.page === totalPages ? 'disabled' : ''} aria-label="Вперёд">›</button>`;
    html += info;
    el.innerHTML = html;
  }

  // ---------- Product page ----------
  function renderProductPage() {
    const product = getProduct(state.activeProductId);
    const root = $('productPage');
    if (!product) {
      goHome();
      return;
    }

    const members = groupMembersOf(product).slice().sort(variantSort);
    const rating = getRatingInfo(product);
    const reviews = getReviews(product.id);
    const isFavorite = state.favorites.includes(product.id);
    const price = product.price > 0 ? fmtPrice(product.price) : 'Цена по запросу';
    const availability = product.stock > 0
      ? `В наличии: ${product.stock} ${escapeHtml(product.unit)}`
      : 'Нет в наличии';
    const specs = [
      ['Артикул', product.sku || '—'],
      ['Категория', product.category],
      ['Подраздел', product.subcategory || '—'],
      ['Бренд', product.brand],
      ['Единица измерения', product.unit],
      ['Наличие', product.stock > 0 ? `${product.stock} ${product.unit}` : 'Нет в наличии']
    ];
    const reviewSummary = rating.count
      ? `${rating.rating.toFixed(1)} <span class="star">★</span> · ${rating.count} ${plural(rating.count, 'отзыв', 'отзыва', 'отзывов')}`
      : 'Пока нет отзывов';
    const reviewsHTML = reviews.length
      ? reviews.map(review => `
          <div class="review-card">
            <div class="review-top">
              <div class="review-author">
                <div class="review-avatar">${escapeHtml((review.name || 'Г').charAt(0).toUpperCase())}</div>
                <div>
                  <span class="review-name">${escapeHtml(review.name || 'Покупатель')}</span>
                  <div class="review-date">${escapeHtml(review.date || '')}</div>
                </div>
              </div>
              <div class="review-stars" aria-label="Оценка ${Number(review.rating) || 0} из 5">${'★'.repeat(Number(review.rating) || 0)}${'☆'.repeat(5 - (Number(review.rating) || 0))}</div>
            </div>
            <p class="review-text">${escapeHtml(review.text)}</p>
          </div>`).join('')
      : '<p class="muted">Пока никто не оставил отзыв. Будьте первым.</p>';

    const groupIds = new Set(members.map(member => member.id));
    const related = collapseProducts(
      PRODUCTS.filter(item => item.category === product.category && !groupIds.has(item.id))
    ).sort((a, b) => sortPopular(a.product, b.product)).slice(0, 4);

    const variantHTML = members.length > 1 ? `
      <div class="product-variants">
        <div class="product-variants-head">
          <span class="product-variants-label">${plural(members.length, 'Вариант', 'Варианты', 'Варианты')} · ${members.length} ${plural(members.length, 'размер', 'размера', 'размеров')}</span>
          <span class="product-variants-current">Выбран: ${escapeHtml(product.variantLabel || '')}</span>
        </div>
        <div class="variant-options">
          ${members.map(member => {
            const active = member.id === product.id;
            const memberPrice = member.price > 0 ? fmtPrice(member.price) : 'Цена по запросу';
            const out = (Number(member.stock) || 0) <= 0;
            return `<button type="button" class="variant-option ${active ? 'active' : ''} ${out ? 'is-out' : ''}" data-select-variant="${member.id}" aria-pressed="${active}">
              <span class="variant-option-label">${escapeHtml(member.variantLabel || member.title)}</span>
              <span class="variant-option-price">${memberPrice}${out ? ' · нет в наличии' : ''}</span>
            </button>`;
          }).join('')}
        </div>
      </div>` : '';

    const buyHTML = product.stock > 0 && product.price > 0
      ? `<div class="product-buy">
           <div class="qty-control">
             <button type="button" class="qty-btn" data-product-dec aria-label="Уменьшить">−</button>
             <input type="number" class="qty-input" id="productQty" value="1" min="1" max="${product.stock}" aria-label="Количество">
             <button type="button" class="qty-btn" data-product-inc aria-label="Увеличить">+</button>
           </div>
           <button type="button" class="btn btn-primary btn-lg" data-add-cart="${product.id}" data-qty-source="productQty">В корзину</button>
         </div>`
      : product.stock > 0
        ? `<button type="button" class="btn btn-primary btn-lg" data-ask-price="${product.id}">Уточнить цену</button>`
        : '<button type="button" class="btn btn-primary btn-lg" disabled>Нет в наличии</button>';

    root.innerHTML = `
      <div class="product-detail">
        <div class="product-gallery">
          <div class="product-gallery-main">
            <img class="${product.photo ? 'is-photo' : ''}" src="${product.image}" alt="${escapeHtml(product.title)}">
          </div>
        </div>
        <div class="product-info">
          <div class="product-eyebrow">${escapeHtml(product.category)}${product.subcategory ? ' · ' + escapeHtml(product.subcategory) : ''}</div>
          <h1 class="product-title-lg">${escapeHtml(product.title)}</h1>
          ${variantHTML}
          <div class="product-price-row">
            <span class="price-current price-lg">${price}</span>
          </div>
          <p class="product-availability ${product.stock > 0 ? 'in' : 'out'}">${availability}</p>
          <p class="product-sku-line">${product.sku ? 'Артикул: ' + escapeHtml(product.sku) : ''}${product.brand && product.brand !== 'Домашний очаг' ? ' · ' + escapeHtml(product.brand) : ''}</p>
          ${buyHTML}
          <div class="product-delivery-note">
            <span>Самовывоз и доставка по Абхазии</span>
            <span>Оплата при получении</span>
          </div>
          <button type="button" class="fav-link ${isFavorite ? 'active' : ''}" data-fav="${product.id}">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 21s-7-4.4-9.3-8.1C.5 9.5 1.3 6.1 4 4.2c2.1-1.5 5-1.2 6.8.6L12 6l1.2-1.2c1.8-1.8 4.7-2.1 6.8-.6 2.7 1.9 3.5 5.3 1.3 8.7C19 16.6 12 21 12 21z" stroke="currentColor" stroke-width="1.7"/></svg>
            ${isFavorite ? 'В избранном' : 'Добавить в избранное'}
          </button>

          <div class="product-specs">
            <h3>Характеристики</h3>
            ${specs.map(([name, value]) => `<div class="spec-row"><span>${escapeHtml(name)}</span><strong>${escapeHtml(value)}</strong></div>`).join('')}
          </div>
        </div>
      </div>

      <section class="reviews-section">
        <div class="reviews-head">
          <div>
            <p class="section-kicker">Отзывы</p>
            <h2>Отзывы покупателей</h2>
          </div>
          <div class="reviews-summary">${reviewSummary}</div>
        </div>
        <div class="review-list">${reviewsHTML}</div>
        <form class="review-form" id="reviewForm">
          <h3>Оставить отзыв</h3>
          <div class="form-grid">
            <label class="field">
              <span>Ваше имя</span>
              <input type="text" id="reviewName" value="${escapeHtml(state.profile.name || '')}" placeholder="Как к вам обращаться">
            </label>
            <label class="field">
              <span>Оценка</span>
              <select id="reviewRating">
                <option value="5">5 — отлично</option>
                <option value="4">4 — хорошо</option>
                <option value="3">3 — нормально</option>
                <option value="2">2 — плохо</option>
                <option value="1">1 — очень плохо</option>
              </select>
            </label>
            <label class="field field-full">
              <span>Отзыв *</span>
              <textarea id="reviewText" rows="3" required placeholder="Расскажите о товаре"></textarea>
            </label>
          </div>
          <button type="submit" class="btn btn-primary">Отправить отзыв</button>
        </form>
      </section>

      ${related.length ? `
        <section class="related-section">
          <div class="section-head">
            <div>
              <p class="section-kicker">Смотрите также</p>
              <h2>Похожие товары</h2>
            </div>
          </div>
          <div class="products-grid products-grid-related">${related.map(productCardHTML).join('')}</div>
        </section>` : ''}
    `;
  }

  // ---------- Cart ----------
  function addToCart(productId, qty = 1) {
    const product = getProduct(productId);
    if (!product || product.stock <= 0) {
      showToast('Товар недоступен');
      return;
    }
    if (product.price <= 0) {
      showToast('Цену этого товара нужно уточнить');
      return;
    }
    const amount = Math.max(1, Math.floor(Number(qty) || 1));
    const existing = state.cart.find(item => item.id === product.id);
    if (existing) {
      existing.qty = Math.min(product.stock, existing.qty + amount);
      showToast('Количество обновлено в корзине');
    } else {
      state.cart.push({ id: product.id, qty: Math.min(product.stock, amount) });
      showToast('Товар добавлен в корзину');
    }
    saveCart();
    renderCartBadge();
  }

  function setCartQty(productId, qty) {
    const item = state.cart.find(entry => entry.id === productId);
    const product = getProduct(productId);
    if (!item || !product) return;
    item.qty = Math.max(1, Math.min(product.stock || 1, qty));
    saveCart();
    renderCartBadge();
    renderCart();
    if (state.view === 'checkout') renderCheckout();
  }

  function removeFromCart(productId) {
    state.cart = state.cart.filter(item => item.id !== productId);
    saveCart();
    renderCartBadge();
    renderCart();
    if (state.view === 'checkout') renderCheckout();
  }

  function renderCartBadge() {
    const badge = $('cartBadge');
    if (!badge) return;
    const count = cartCount();
    badge.textContent = count;
    badge.style.display = count > 0 ? '' : 'none';
    badge.classList.remove('pop');
    void badge.offsetWidth;
    if (count > 0) badge.classList.add('pop');
  }

  function renderCart() {
    const root = $('cartLayout');
    const items = cartItemsDetailed();
    if (!items.length) {
      root.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">⌂</div>
          <h3>В корзине пока пусто</h3>
          <p>Загляните в каталог — выберите нужные товары для дома.</p>
          <button type="button" class="btn btn-primary" id="emptyCartToCatalog">Перейти в каталог</button>
        </div>`;
      const button = $('emptyCartToCatalog');
      if (button) button.addEventListener('click', () => { goHome(); scrollToCatalog(); });
      return;
    }

    const count = cartCount();
    const total = cartTotal();
    root.innerHTML = `
      <div class="cart-list">
        ${items.map(item => `
          <div class="cart-item">
            <a class="cart-item-img" href="#" data-open-product="${item.id}">
              <img src="${item.image}" alt="${escapeHtml(item.title)}">
            </a>
            <div class="cart-item-main">
              <a class="cart-item-title" href="#" data-open-product="${item.id}">${escapeHtml(displayTitle(item))}</a>
              <div class="cart-item-meta">${escapeHtml(item.category)}${item.subcategory ? ' · ' + escapeHtml(item.subcategory) : ''}${item.sku ? ' · Арт. ' + escapeHtml(item.sku) : ''}</div>
              <div class="cart-item-controls">
                <div class="qty-control">
                  <button type="button" class="qty-btn" data-cart-dec="${item.id}" aria-label="Уменьшить">−</button>
                  <span class="qty-val">${item.qty}</span>
                  <button type="button" class="qty-btn" data-cart-inc="${item.id}" aria-label="Увеличить">+</button>
                </div>
                <button type="button" class="cart-remove" data-cart-remove="${item.id}">Удалить</button>
              </div>
            </div>
            <div class="cart-item-price">
              <span class="cart-item-sum-label">Сумма</span>
              <span class="price-current">${fmtPrice(item.lineTotal)}</span>
              ${item.qty > 1 ? `<span class="muted cart-item-unit">${fmtPrice(item.price)} за ${escapeHtml(item.unit)}</span>` : ''}
            </div>
          </div>`).join('')}
      </div>
      <div class="summary-card">
        <h3>Итого</h3>
        <div class="summary-lines">
          <div class="summary-line"><span>Товары (${count})</span><span>${fmtPrice(total)}</span></div>
          <div class="summary-line"><span>Доставка</span><span>Рассчитывается</span></div>
        </div>
        <div class="summary-total"><span>К оплате</span><span>${fmtPrice(total)}</span></div>
        <button type="button" class="btn btn-primary btn-full" id="goCheckoutBtn">Перейти к оформлению</button>
        <p class="summary-note">Оплата при получении — наличными или картой при самовывозе или доставке.</p>
      </div>`;

    const checkoutButton = $('goCheckoutBtn');
    if (checkoutButton) checkoutButton.addEventListener('click', goCheckout);
  }

  // ---------- Checkout ----------
  function renderCheckout() {
    const items = cartItemsDetailed();
    const total = cartTotal();
    const wrap = $('checkoutItems');
    if (!wrap) return;
    if (!items.length) {
      wrap.innerHTML = '<p class="muted">Корзина пуста. Добавьте товары перед оформлением.</p>';
    } else {
      wrap.innerHTML = items.map(item => `
        <div class="checkout-item">
          <div>
            <div class="checkout-item-name">${escapeHtml(displayTitle(item))}</div>
            <div class="checkout-item-qty">${item.qty} ${escapeHtml(item.unit)}</div>
          </div>
          <div class="checkout-item-price">${fmtPrice(item.lineTotal)}</div>
        </div>`).join('');
    }
    $('checkoutSubtotal').textContent = fmtPrice(total);
    $('checkoutTotal').textContent = fmtPrice(total);
    syncDeliveryUI();
  }

  function syncDeliveryUI() {
    const delivery = (qs('input[name="delivery"]:checked') || {}).value || 'pickup';
    const addressField = $('addressField');
    if (addressField) addressField.style.display = delivery === 'delivery' ? '' : 'none';
    const deliveryLine = $('checkoutDelivery');
    if (deliveryLine) deliveryLine.textContent = delivery === 'delivery' ? 'Рассчитывается' : 'Бесплатно';
  }

  function placeOrder() {
    const name = $('cName').value.trim();
    const phone = $('cPhone').value.trim();
    const email = $('cEmail').value.trim();
    const delivery = (qs('input[name="delivery"]:checked') || {}).value || 'pickup';
    const address = $('cAddress').value.trim();
    const comment = $('cComment').value.trim();
    const error = $('checkoutError');

    const showError = (message) => {
      error.textContent = message;
      error.classList.add('show');
    };
    error.classList.remove('show');
    error.textContent = '';

    if (!name) return showError('Укажите имя.');
    if (!phone) return showError('Укажите телефон для связи.');
    if (delivery === 'delivery' && !address) return showError('Укажите адрес доставки.');
    const items = cartItemsDetailed();
    if (!items.length) return showError('Корзина пуста.');

    const order = {
      id: uid(),
      date: todayStr(),
      status: 'Оформлен (демо)',
      payment: 'При получении',
      delivery: delivery === 'delivery' ? 'Доставка' : 'Самовывоз',
      address: delivery === 'delivery' ? address : 'Пункт самовывоза (уточняется)',
      name,
      phone,
      email,
      comment,
      total: cartTotal(),
      items: items.map(item => ({ id: item.id, title: displayTitle(item), price: item.price, qty: item.qty }))
    };

    state.orders.unshift(order);
    saveOrders();

    state.profile.name = name || state.profile.name;
    state.profile.phone = phone || state.profile.phone;
    state.profile.email = email || state.profile.email;
    if (delivery === 'delivery' && address) state.profile.address = address;
    saveProfile();

    state.cart = [];
    saveCart();
    renderCartBadge();

    $('successOrderInfo').innerHTML = `
      <p><strong>Номер заказа:</strong> ${escapeHtml(order.id)}</p>
      <p><strong>Дата:</strong> ${escapeHtml(order.date)}</p>
      <p><strong>Статус:</strong> ${escapeHtml(order.status)}</p>
      <p><strong>Оплата:</strong> ${escapeHtml(order.payment)}</p>
      <p><strong>Получение:</strong> ${escapeHtml(order.delivery)}</p>
      <p><strong>Сумма:</strong> ${fmtPrice(order.total)}</p>
      <p><strong>Состав:</strong> ${escapeHtml(order.items.map(item => item.title + ' × ' + item.qty).join(', '))}</p>`;
    showView('success');
  }

  // ---------- Account ----------
  function renderAccount() {
    $('accName').value = state.profile.name || '';
    $('accPhone').value = state.profile.phone || '';
    $('accEmail').value = state.profile.email || '';
    $('accAddress').value = state.profile.address || '';
    const displayName = state.profile.name || 'Гость';
    $('accountNameDisplay').textContent = displayName;
    $('accountPhoneDisplay').textContent = state.profile.phone || 'Войдите, чтобы видеть заказы';
    $('accountAvatar').textContent = displayName.charAt(0).toUpperCase();
    renderOrders();
    renderMyReviews();
    renderFavorites();
  }

  function setAccountTab(tab) {
    qsa('.account-menu-item').forEach(button => {
      button.classList.toggle('active', button.getAttribute('data-account-tab') === tab);
    });
    qsa('.account-tab').forEach(panel => {
      panel.classList.toggle('active', panel.id === 'account-tab-' + tab);
    });
  }

  function renderOrders() {
    const root = $('ordersList');
    if (!state.orders.length) {
      root.innerHTML = '<p class="muted">У вас пока нет заказов. Оформите первый заказ в каталоге.</p>';
      return;
    }
    root.innerHTML = state.orders.map(order => `
      <div class="order-card">
        <div class="order-top">
          <div>
            <div class="order-num">Заказ ${escapeHtml(order.id)}</div>
            <div class="order-meta">${escapeHtml(order.date)} · ${escapeHtml(order.delivery)} · ${escapeHtml(order.payment)}</div>
          </div>
          <span class="order-status">${escapeHtml(order.status)}</span>
        </div>
        <div class="order-items-line">${escapeHtml(order.items.map(item => item.title + ' × ' + item.qty).join(', '))}</div>
        <div class="order-total">${fmtPrice(order.total)}</div>
      </div>`).join('');
  }

  function renderMyReviews() {
    const root = $('myReviewsList');
    const entries = [];
    Object.keys(state.reviews).forEach(productId => {
      const product = getProduct(productId);
      (state.reviews[productId] || []).forEach(review => {
        entries.push({ ...review, productTitle: product ? product.title : 'Товар', productId });
      });
    });
    if (!entries.length) {
      root.innerHTML = '<p class="muted">Вы ещё не оставляли отзывов. Оставить отзыв можно на странице товара.</p>';
      return;
    }
    entries.reverse();
    root.innerHTML = '<div class="review-list">' + entries.map(review => `
      <div class="review-card">
        <div class="review-top">
          <div class="review-author">
            <div class="review-avatar">${escapeHtml((review.name || 'Г').charAt(0).toUpperCase())}</div>
            <div>
              <span class="review-name">${escapeHtml(review.productTitle)}</span>
              <div class="review-date">${escapeHtml(review.date || '')}</div>
            </div>
          </div>
          <div class="review-stars">${'★'.repeat(Number(review.rating) || 0)}${'☆'.repeat(5 - (Number(review.rating) || 0))}</div>
        </div>
        <p class="review-text">${escapeHtml(review.text)}</p>
      </div>`).join('') + '</div>';
  }

  function renderFavorites() {
    const root = $('favoritesList');
    if (!root) return;
    const items = state.favorites.map(getProduct).filter(Boolean);
    if (!items.length) {
      root.innerHTML = '<p class="muted">В избранном пока пусто. Нажмите на сердечко в карточке товара.</p>';
      return;
    }
    root.innerHTML = `<div class="products-grid products-grid-favorites">${items.map(product => productCardHTML(makeCardItem(product))).join('')}</div>`;
  }

  // ---------- Info ----------
  function showInfo(kind) {
    const title = $('infoTitle');
    const content = $('infoContent');
    if (kind === 'delivery') {
      title.textContent = 'Доставка и оплата';
      content.innerHTML = `
        <h3>Получение заказа</h3>
        <ul class="info-list">
          <li><strong>Самовывоз</strong> — бесплатно. Адрес и время выдачи уточняются после подтверждения заказа.</li>
          <li><strong>Доставка</strong> — возможна. Стоимость и сроки зависят от адреса и состава заказа.</li>
        </ul>
        <h3>Оплата</h3>
        <ul class="info-list">
          <li><strong>При получении</strong> — наличными или картой при самовывозе или доставке.</li>
        </ul>
        <p class="muted">Демонстрационный режим: заказ подтверждается менеджером, оплата при получении.</p>`;
    } else {
      title.textContent = 'Контакты';
      content.innerHTML = `
        <h3>Связаться с нами</h3>
        <p><strong>Телефон:</strong> уточняется</p>
        <p><strong>Email:</strong> уточняется</p>
        <p><strong>Мессенджер:</strong> WhatsApp / Telegram (уточняется)</p>
        <h3>Самовывоз</h3>
        <p>Адрес пункта выдачи: уточняется.</p>
        <p>График работы: уточняется.</p>
        <p class="muted">Регион: Абхазия. Оплата при получении, в рублях.</p>`;
    }
    showView('info');
  }

  // ---------- Favorites ----------
  function toggleFavorite(productId) {
    const id = Number(productId);
    const index = state.favorites.indexOf(id);
    if (index >= 0) {
      state.favorites.splice(index, 1);
      showToast('Удалено из избранного');
    } else {
      state.favorites.push(id);
      showToast('Добавлено в избранное');
    }
    saveFavorites();
    if (state.view === 'home') renderProducts();
    else if (state.view === 'product') renderProductPage();
    else if (state.view === 'account') renderFavorites();
  }

  // ---------- Events ----------
  function bindEvents() {
    document.addEventListener('click', (event) => {
      if (!event.target.closest('.catnav') && !event.target.closest('#burgerBtn')) {
        closeMegaMenu();
        const catnav = qs('.catnav');
        if (catnav && catnav.classList.contains('open')) {
          catnav.classList.remove('open');
          const burger = $('burgerBtn');
          if (burger) burger.setAttribute('aria-expanded', 'false');
        }
      }

      const megaCatBtn = event.target.closest('[data-mega-cat-btn]');
      if (megaCatBtn) {
        event.preventDefault();
        chooseCategory(megaCatBtn.getAttribute('data-mega-cat-btn'), 'all');
        return;
      }

      const subChip = event.target.closest('[data-sub-chip]');
      if (subChip) {
        event.preventDefault();
        chooseSubcategory(subChip.getAttribute('data-sub-chip'));
        return;
      }

      const nav = event.target.closest('[data-nav]');
      if (nav) {
        event.preventDefault();
        const destination = nav.getAttribute('data-nav');
        if (destination === 'home') { goHome(); scrollToCatalog(); }
        else if (destination === 'cart') goCart();
        else if (destination === 'account') goAccount('profile');
        else if (destination === 'orders') goAccount('orders');
        else if (destination === 'delivery') showInfo('delivery');
        else if (destination === 'contacts') showInfo('contacts');
        return;
      }

      const categoryButton = event.target.closest('[data-cat]');
      if (categoryButton) {
        event.preventDefault();
        chooseCategory(categoryButton.getAttribute('data-cat'), categoryButton.getAttribute('data-sub') || 'all');
        return;
      }

      const aboutLink = event.target.closest('[data-about]');
      if (aboutLink) {
        event.preventDefault();
        const about = $('aboutSection');
        if (state.view !== 'home') showView('home');
        if (about) {
          const header = qs('.header');
          const offset = (header ? header.offsetHeight : 120) + 12;
          const top = about.getBoundingClientRect().top + window.scrollY - offset;
          window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        }
        return;
      }

      const tile = event.target.closest('[data-tile-cat]');
      if (tile) {
        event.preventDefault();
        chooseCategory(tile.getAttribute('data-tile-cat'), 'all');
        return;
      }

      const selectVariant = event.target.closest('[data-select-variant]');
      if (selectVariant) {
        event.preventDefault();
        const id = Number(selectVariant.getAttribute('data-select-variant'));
        if (PRODUCT_BY_ID.has(id)) {
          state.activeProductId = id;
          renderProductPage();
        }
        return;
      }

      const favorite = event.target.closest('[data-fav]');
      if (favorite) {
        event.preventDefault();
        toggleFavorite(favorite.getAttribute('data-fav'));
        return;
      }

      const openProduct = event.target.closest('[data-open-product]');
      if (openProduct) {
        event.preventDefault();
        goProduct(openProduct.getAttribute('data-open-product'));
        return;
      }

      const addButton = event.target.closest('[data-add-cart]');
      if (addButton) {
        event.preventDefault();
        const source = addButton.getAttribute('data-qty-source');
        const qty = source && $(source) ? Number($(source).value) : 1;
        addToCart(addButton.getAttribute('data-add-cart'), qty);
        if (state.view === 'home') renderProducts();
        if (state.view === 'product') {
          const label = addButton.textContent;
          addButton.textContent = 'Добавлено';
          setTimeout(() => { addButton.textContent = label; }, 1500);
        }
        return;
      }

      const askPrice = event.target.closest('[data-ask-price]');
      if (askPrice) {
        event.preventDefault();
        showToast('Цену уточним после подтверждения наличия');
        return;
      }

      const pageButton = event.target.closest('[data-page]');
      if (pageButton && !pageButton.disabled) {
        const page = Number(pageButton.getAttribute('data-page'));
        if (page >= 1) {
          state.page = page;
          renderProducts();
          scrollToCatalog();
        }
        return;
      }

      const dec = event.target.closest('[data-cart-dec]');
      if (dec) {
        const id = Number(dec.getAttribute('data-cart-dec'));
        const item = state.cart.find(entry => entry.id === id);
        if (item) setCartQty(id, item.qty - 1);
        return;
      }
      const inc = event.target.closest('[data-cart-inc]');
      if (inc) {
        const id = Number(inc.getAttribute('data-cart-inc'));
        const item = state.cart.find(entry => entry.id === id);
        if (item) setCartQty(id, item.qty + 1);
        return;
      }
      const remove = event.target.closest('[data-cart-remove]');
      if (remove) {
        removeFromCart(Number(remove.getAttribute('data-cart-remove')));
        return;
      }

      const productDec = event.target.closest('[data-product-dec]');
      if (productDec) {
        const input = $('productQty');
        if (input) input.value = Math.max(1, Number(input.value) - 1);
        return;
      }
      const productInc = event.target.closest('[data-product-inc]');
      if (productInc) {
        const input = $('productQty');
        if (input) input.value = Math.min(Number(input.max) || 99, Number(input.value) + 1);
        return;
      }
    });

    document.addEventListener('submit', (event) => {
      if (event.target.id === 'reviewForm') {
        event.preventDefault();
        const product = getProduct(state.activeProductId);
        if (!product) return;
        const text = $('reviewText').value.trim();
        if (!text) {
          showToast('Напишите текст отзыва');
          return;
        }
        const name = $('reviewName').value.trim() || state.profile.name || 'Покупатель';
        const rating = Number($('reviewRating').value) || 5;
        if (!state.reviews[product.id]) state.reviews[product.id] = [];
        state.reviews[product.id].push({ name, rating, text, date: todayStr() });
        saveReviews();
        renderProductPage();
        showToast('Спасибо за отзыв!');
        return;
      }
      if (event.target.id === 'checkoutForm') {
        event.preventDefault();
        placeOrder();
        return;
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        closeMobileMenus();
      }
    });

    const doSearch = () => {
      state.query = $('searchInput').value.trim();
      state.category = 'all';
      state.subcategory = 'all';
      state.page = 1;
      syncCategorySelect();
      syncSubcategorySelect();
      renderCategoryNav();
      showView('home');
      scrollToCatalog();
    };
    $('searchBtn').addEventListener('click', doSearch);
    $('searchInput').addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        doSearch();
      }
    });

    const megaToggle = $('megaToggle');
    if (megaToggle) {
      megaToggle.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        const catnav = qs('.catnav');
        const mega = $('megaMenu');
        if (!mega) return;
        const open = !(catnav && catnav.classList.contains('mega-open'));
        if (open && CATEGORIES.includes(state.category)) {
          setMegaCategory(state.category);
        }
        if (catnav) catnav.classList.toggle('mega-open', open);
        mega.classList.toggle('open', open);
        megaToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }

    const mega = $('megaMenu');
    if (mega) {
      mega.addEventListener('mouseover', (event) => {
        if (!window.matchMedia('(min-width: 861px)').matches) return;
        const btn = event.target.closest('[data-mega-cat-btn]');
        if (btn) setMegaCategory(btn.getAttribute('data-mega-cat-btn'));
      });
      mega.addEventListener('focusin', (event) => {
        const btn = event.target.closest('[data-mega-cat-btn]');
        if (btn) setMegaCategory(btn.getAttribute('data-mega-cat-btn'));
      });
    }

    $('catalogToggle').addEventListener('click', () => {
      showView('home');
      scrollToCatalog();
    });
    $('heroCatalogBtn').addEventListener('click', () => {
      showView('home');
      scrollToCatalog();
    });
    const aboutButton = $('aboutCatalogBtn');
    if (aboutButton) aboutButton.addEventListener('click', () => {
      showView('home');
      scrollToCatalog();
    });
    $('burgerBtn').addEventListener('click', (event) => {
      event.preventDefault();
      const catnav = qs('.catnav');
      if (!catnav) return;
      const opened = catnav.classList.toggle('open');
      $('burgerBtn').setAttribute('aria-expanded', opened ? 'true' : 'false');
      if (opened) closeMegaMenu();
    });

    $('applyFiltersBtn').addEventListener('click', () => {
      applyFiltersFromUI();
      closeMobileMenus();
      renderProducts();
      scrollToCatalog();
    });
    $('resetFilters').addEventListener('click', () => {
      resetFilters();
      closeMobileMenus();
    });
    $('sortSelect').addEventListener('change', () => {
      state.sort = $('sortSelect').value;
      state.page = 1;
      renderProducts();
    });
    $('filterCategory').addEventListener('change', () => {
      state.category = $('filterCategory').value || 'all';
      if (!CATEGORIES.includes(state.category)) state.category = 'all';
      state.subcategory = 'all';
      state.page = 1;
      syncSubcategorySelect();
      renderSubcategoryChips();
      renderCategoryNav();
      renderProducts();
    });
    const subSelect = $('filterSubcategory');
    if (subSelect) {
      subSelect.addEventListener('change', () => {
        if (state.category === 'all') {
          const value = subSelect.value || 'all';
          if (value !== 'all' && value.includes('|||')) {
            const parts = value.split('|||');
            state.category = parts[0];
            state.subcategory = parts[1] || 'all';
            state.page = 1;
            syncCategorySelect();
            syncSubcategorySelect();
            renderSubcategoryChips();
            renderCategoryNav();
            renderProducts();
            scrollToCatalog();
          } else {
            state.subcategory = 'all';
            state.page = 1;
            renderProducts();
          }
        } else {
          state.subcategory = subSelect.value || 'all';
          state.page = 1;
          renderSubcategoryChips();
          renderCategoryNav();
          renderProducts();
        }
      });
    }

    $('mobileFiltersBtn').addEventListener('click', openFiltersDrawer);
    $('drawerOverlay').addEventListener('click', closeMobileMenus);

    $('backToCart').addEventListener('click', (event) => { event.preventDefault(); goCart(); });
    $('backToCatalog').addEventListener('click', (event) => { event.preventDefault(); goHome(); scrollToCatalog(); });
    qsa('input[name="delivery"]').forEach(radio => radio.addEventListener('change', syncDeliveryUI));

    $('successHomeBtn').addEventListener('click', () => { goHome(); scrollToCatalog(); });
    $('successOrdersBtn').addEventListener('click', () => goAccount('orders'));

    qsa('.account-menu-item').forEach(button => {
      button.addEventListener('click', () => setAccountTab(button.getAttribute('data-account-tab')));
    });
    $('saveProfileBtn').addEventListener('click', () => {
      state.profile.name = $('accName').value.trim();
      state.profile.phone = $('accPhone').value.trim();
      state.profile.email = $('accEmail').value.trim();
      state.profile.address = $('accAddress').value.trim();
      saveProfile();
      renderAccount();
      const message = $('profileSavedMsg');
      message.style.display = 'block';
      setTimeout(() => { message.style.display = 'none'; }, 2500);
    });
  }

  function applyFiltersFromUI() {
    const categoryValue = $('filterCategory').value || 'all';
    const subValue = $('filterSubcategory') ? $('filterSubcategory').value || 'all' : 'all';
    if (categoryValue === 'all') {
      if (subValue !== 'all' && subValue.includes('|||')) {
        const [category, subcategory] = subValue.split('|||');
        state.category = category;
        state.subcategory = subcategory || 'all';
      } else {
        state.category = 'all';
        state.subcategory = 'all';
      }
    } else {
      state.category = categoryValue;
      state.subcategory = subValue && subValue !== 'all' ? subValue : 'all';
    }
    state.minPrice = $('priceMin').value === '' ? null : Number($('priceMin').value);
    state.maxPrice = $('priceMax').value === '' ? null : Number($('priceMax').value);
    state.inStockOnly = $('filterInStock').checked;
    state.page = 1;
    syncCategorySelect();
    syncSubcategorySelect();
    renderSubcategoryChips();
    renderCategoryNav();
  }

  function resetFilters() {
    state.category = 'all';
    state.subcategory = 'all';
    state.query = '';
    state.minPrice = null;
    state.maxPrice = null;
    state.inStockOnly = false;
    state.sort = 'popular';
    state.page = 1;
    $('searchInput').value = '';
    $('filterCategory').value = 'all';
    if ($('filterSubcategory')) $('filterSubcategory').value = 'all';
    $('priceMin').value = '';
    $('priceMax').value = '';
    $('filterInStock').checked = false;
    $('sortSelect').value = 'popular';
    syncCategorySelect();
    syncSubcategorySelect();
    renderSubcategoryChips();
    renderCategoryNav();
    renderProducts();
  }

  function openFiltersDrawer() {
    $('filtersPanel').classList.add('open');
    $('drawerOverlay').classList.add('show');
  }

  // ---------- Render root ----------
  function render() {
    renderCartBadge();
    if (state.view === 'home') {
      renderCategoryNav();
      syncCategorySelect();
      syncSubcategorySelect();
      renderProducts();
    } else if (state.view === 'product') {
      renderCategoryNav();
      renderProductPage();
    } else if (state.view === 'cart') {
      renderCart();
    } else if (state.view === 'checkout') {
      renderCheckout();
      prefillCheckout();
    } else if (state.view === 'account') {
      renderAccount();
    }
  }

  function prefillCheckout() {
    if (state.profile.name && !$('cName').value) $('cName').value = state.profile.name;
    if (state.profile.phone && !$('cPhone').value) $('cPhone').value = state.profile.phone;
    if (state.profile.email && !$('cEmail').value) $('cEmail').value = state.profile.email;
    if (state.profile.address && !$('cAddress').value) $('cAddress').value = state.profile.address;
  }

  // ---------- Init ----------
  function init() {
    if (!PRODUCTS.length) {
      const grid = $('productsGrid');
      if (grid) grid.innerHTML = '<div class="empty-state"><h3>Каталог не загружен</h3><p>Проверьте файл products.data.js.</p></div>';
      return;
    }
    bindEvents();
    syncCategorySelect();
    syncSubcategorySelect();
    renderCategoryNav();
    renderCartBadge();
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
