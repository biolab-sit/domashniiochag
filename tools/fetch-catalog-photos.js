// Собирает карточки товаров (артикул, название, фото) из публичного каталога
// оптового поставщика «Таис» (tais-kuban.ru) для сопоставления с прайсом.
// Скрипт вежливо листает категории: не более 4 параллельных запросов.
const fs = require('fs');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const BASE = 'https://tais-kuban.ru';

const dirsFile = process.argv[2];
const outFile = process.argv[3];
const dirs = JSON.parse(fs.readFileSync(dirsFile, 'utf8')).all.map(x => x[0]);
const seen = new Set();
const lines = [];

function decode(s) {
  return String(s || '')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&laquo;/g, '«').replace(/&raquo;/g, '»')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function get(url, referer) {
  for (let a = 0; a < 4; a++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ru-RU,ru;q=0.9', 'X-Requested-With': 'XMLHttpRequest', Referer: referer } });
      if (r.status === 429 || r.status >= 500) { await sleep(2500); continue; }
      const buf = Buffer.from(await r.arrayBuffer());
      const text = new TextDecoder('windows-1251').decode(buf);
      return JSON.parse(text);
    } catch (e) { await sleep(900); }
  }
  return null;
}

function parse(html, dir) {
  const out = [];
  const blocks = html.split('<div class="product"').slice(1);
  for (const b of blocks) {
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
      cat: dir
    });
  }
  return out;
}

async function crawlDir(dir) {
  const referer = BASE + dir;
  const items = [];
  for (let page = 1; page <= 60; page++) {
    const u = BASE + '/ajax/catalog/showmore/?page=' + page + '&onpage=80&demand=&url=' + encodeURIComponent(dir) + '&view=block&q=&status_2=&sort=&category=';
    const j = await get(u, referer);
    if (!j || !j.success || !j.html) break;
    const got = parse(j.html, dir);
    if (!got.length) break;
    items.push(...got);
    await sleep(60);
  }
  return items;
}

(async () => {
  const queue = dirs.slice();
  let dirsDone = 0;
  const out = fs.openSync(outFile, 'w');
  async function worker() {
    while (queue.length) {
      const dir = queue.shift();
      let items = [];
      try { items = await crawlDir(dir); } catch (e) {}
      for (const it of items) {
        const key = it.article.toLowerCase() + '|' + it.href;
        if (seen.has(key)) continue;
        seen.add(key);
        lines.push(it);
        fs.writeSync(out, JSON.stringify(it) + '\n');
      }
      dirsDone++;
      if (dirsDone % 25 === 0) console.error('dirs', dirsDone, '/', dirs.length, 'items', lines.length);
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  fs.closeSync(out);
  console.log('done dirs', dirsDone, 'items', lines.length);
})();
