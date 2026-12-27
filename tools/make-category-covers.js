/*
  Конвертер фотореалистичных обложек разделов для главной страницы.
  Исходники лежат в assets/categories/src/*.png|jpg, результат — 800×600 WebP
  в assets/categories/*.webp.

  Запуск: node tools/make-category-covers.js
*/
const fs = require('fs');
const path = require('path');
const sharp = require('C:\\Users\\user\\AppData\\Local\\Temp\\opencode\\imgtool\\node_modules\\sharp');

const root = path.join(__dirname, '..');
const outDir = path.join(root, 'assets', 'categories');
const srcDir = path.join(outDir, 'src');

const covers = [
  ['krupnaya-tehnika', 'Крупная техника'],
  ['tehnika-dlya-doma', 'Техника для дома'],
  ['posuda', 'Посуда и сервировка'],
  ['kastryuli-skovorody', 'Кастрюли и сковороды'],
  ['kuhonnye-prinadlezhnosti', 'Кухонные принадлежности'],
  ['hranenie', 'Хранение и порядок'],
  ['tekstil', 'Текстиль и уют'],
  ['dekor', 'Декор и интерьер'],
  ['elektrika', 'Электрика и свет'],
  ['instrumenty', 'Инструменты и крепёж'],
  ['krasota', 'Красота и здоровье'],
  ['uborka', 'Уборка и гигиена']
];

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  let done = 0;
  let missing = 0;
  for (const [name, title] of covers) {
    const candidates = ['.png', '.jpg', '.jpeg', '.webp'].map(ext => path.join(srcDir, name + ext));
    const src = candidates.find(file => fs.existsSync(file));
    if (!src) {
      console.log('MISSING', name, title);
      missing++;
      continue;
    }
    const dest = path.join(outDir, name + '.webp');
    await sharp(src, { failOn: 'none' })
      .rotate()
      .resize(800, 600, { fit: 'cover', position: 'centre' })
      .webp({ quality: 84, effort: 5 })
      .toFile(dest);
    const kb = Math.round(fs.statSync(dest).size / 1024);
    console.log('OK', name, '->', path.basename(dest), kb + ' KB');
    done++;
  }
  console.log('done', done, 'missing', missing);
  if (missing) process.exitCode = 1;
})().catch(err => { console.error(err); process.exit(1); });
