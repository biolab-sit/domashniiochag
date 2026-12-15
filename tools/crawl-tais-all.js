// Полный обход публичного каталога «Таис» через AJAX-ленту.
// Сохраняет артикул, название, миниатюру и ссылку в JSONL.
// Запуск: node tools/crawl-tais-all.js <outFile> [maxPage]
const fs = require('fs');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const BASE = 'https://tais-kuban.ru';
const OUT = process.argv[2];
const MAX = Number(process.argv[3] || 450);

function decode(s) {
  return String(s || '')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&laquo;/g, '«').replace(/&raquo;/g, '»')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
function parse(html) {
  const out = [];
  for (const b of String(html).split('<div class="product"').slice(1)) {
    const href = (b.match(/class="product__thumb"\s+href="([^"]+)"/) || b.match(/href="([^"]+)"[^>]*class="product__thumb"/) || [])[1];
    const titleM = b.match(/class="product__title"[^>]*title="([^"]*)"/) || b.match(/<a class="product__title"[^>]*>([\s\S]*?)<\/a>/);
    const artM = b.match(/class="product__article"><span>Артикул:\s*<\/span>([\s\S]*?)<\/div>/);
    const imgM = b.match(/class="product__thumb"[\s\S]{0,300}?<img\s+src="([^"]+)"/) || b.match(/<img\s+src="([^"]+)"[^>]*alt="[^"]*"/);
    if (!href || !artM) continue;
    out.push({
      article: decode(artM[1]),
      title: decode(titleM ? titleM[1] : ''),
      img: imgM ? decode(imgM[1]) : '',
      href: href.startsWith('http') ? href : BASE + href,
    });
  }
  return out;
}
async function fetchPage(page) {
  const u = BASE + '/ajax/catalog/showmore/?page=' + page + '&onpage=80&demand=&url=%2F&view=block&q=&status_2=&sort=&category=';
  for (let a = 0; a < 4; a++) {
    try {
      const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'ru-RU,ru;q=0.9', 'X-Requested-With': 'XMLHttpRequest', Referer: BASE + '/' } });
      if (r.status === 429 || r.status >= 500) { await new Promise(z => setTimeout(z, 2000)); continue; }
      const text = new TextDecoder('windows-1251').decode(Buffer.from(await r.arrayBuffer()));
      const j = JSON.parse(text);
      if (!j.success) return null;
      return j.html || '';
    } catch (e) {
      await new Promise(z => setTimeout(z, 900));
    }
  }
  return null;
}

(async () => {
  const out = fs.openSync(OUT, 'w');
  let page = 0;
  let written = 0;
  let emptyStreak = 0;
  const seen = new Set();
  const queue = [];
  for (let i = 1; i <= MAX; i++) queue.push(i);
  let done = 0;
  async function worker() {
    while (queue.length) {
      const p = queue.shift();
      const html = await fetchPage(p);
      done++;
      if (html === null) continue;
      const items = parse(html);
      if (!items.length) { emptyStreak++; }
      else emptyStreak = 0;
      for (const it of items) {
        const key = it.article.toLowerCase() + '|' + it.href;
        if (seen.has(key)) continue;
        seen.add(key);
        fs.writeSync(out, JSON.stringify(it) + '\n');
        written++;
      }
      if (done % 25 === 0) console.error('pages', done, '/', MAX, 'items', written);
      await new Promise(z => setTimeout(z, 80));
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  fs.closeSync(out);
  console.log(JSON.stringify({ pages: done, items: written }));
})();
