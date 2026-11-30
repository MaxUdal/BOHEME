const partnerColumns = [
  'артикул', 'название', 'разделы', 'детальная картинка', 'цвет', 'категория', 'вид',
  'бренд', 'коллекция', 'основной материал', 'схема', 'дополнительные фотографии',
  'инструкция по установке', 'видео', 'вес (грамм)', 'ширина (мм)', 'длина (мм)', 'высота (мм)', 'ррц',
];

function mediaLinks(value) {
  const links = new Set();
  for (const part of value.split(/(?=https:\/\/)/i)) {
    try {
      const url = new URL(part.trim().replace(/[,;\s]+$/, ''));
      if (url.protocol === 'https:' && !url.username && !url.password) links.add(url.href);
    } catch {}
  }
  return [...links];
}

function supplierFiles(value, extensions) {
  const links = new Set();
  for (const part of value.split(/\s+\/\s+/)) {
    try {
      const url = new URL(part.trim().replace(/\/+$/, ''), 'https://boheme.su');
      if (url.origin === 'https://boheme.su' && !url.username && !url.password &&
          extensions.test(url.pathname)) links.add(url.href);
    } catch {}
  }
  return [...links];
}

function parseCatalog(buffer, directories) {
  const book = XLSX.read(buffer);
  const rows = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], {
    header: 1, defval: '', blankrows: false, raw: false,
  });
  const headers = (rows.shift() || []).map(value => String(value).trim().toLocaleLowerCase('ru'));
  if (!partnerColumns.every(header => headers.includes(header))) {
    throw error('Выгрузка не содержит всех колонок каталога поставщика.',422);
  }
  const stats = { missingBrand: 0, otherBrand: 0 };
  const products = [];
  const seen = new Map();
  const ambiguous = new Set();
  for (const [index, row] of rows.entries()) {
    const read = header => String(row[headers.indexOf(header)] ?? '').trim();
    const brand = read('бренд');
    const directory = directories.find(({name}) => name.toLowerCase() === brand.toLowerCase());
    if (!directory) {
      stats[brand ? 'otherBrand' : 'missingBrand'] += 1;
      continue;
    }
    const categoryName = read('разделы');
    const category = directory?.categories.find(name => name.toLowerCase() === categoryName.toLowerCase());
    const sku = read('артикул');
    const name = read('название');
    const cost = read('ррц').replace(/[\s₽]/g,'').replace(',','.');
    const price = Number(cost);
    const id = JSON.stringify([directory.name.toLowerCase(),sku]);
    if (!name || !sku || !/^\d+(\.\d{1,2})?$/.test(cost) || !Number.isFinite(price)) {
      throw error('Строка ' + (index + 2) + ': проверьте название, цену и артикул.',422);
    }
    if (!category) throw error('Строка ' + (index + 2) + ': проверьте бренд и раздел каталога.',422);
    const [photo = ''] = mediaLinks(read('детальная картинка'));
    const [diagram = ''] = mediaLinks(read('схема'));
    const photos = mediaLinks(read('дополнительные фотографии')).filter(url => url !== photo);
    const item = {
      id, sku, name, brand: directory.name, category, price, photo, diagram, photos,
      instructions:supplierFiles(read('инструкция по установке'),/\.(pdf|png|docx)$/i),
      videos:supplierFiles(read('видео'),/\.(mp4|mov|webm)$/i),
      color: read('цвет'), type: read('вид'), collection: read('коллекция'), material: read('основной материал'),
      specs: [
        ['Вес', read('вес (грамм)'), 'г'], ['Ширина', read('ширина (мм)'), 'мм'],
        ['Длина', read('длина (мм)'), 'мм'], ['Высота', read('высота (мм)'), 'мм'],
      ].filter(([, value]) => value && Number(value) !== 0),
    };
    const key = supplierProductKey(item);
    if (seen.has(key)) {
      if (JSON.stringify(seen.get(key)) !== JSON.stringify(item)) ambiguous.add(key);
      continue;
    }
    seen.set(key,item);
    products.push(item);
  }
  const unique = products.filter(item => !ambiguous.has(supplierProductKey(item)));
  if (!unique.length) throw error('В файле нет товаров Boheme и Armadi Art.',422);
  return {products:unique,stats:{...stats,ambiguous:[...ambiguous]}};
}

function supplierProductKey(item) {
  return JSON.stringify([item.brand.toLowerCase(),item.sku.trim().toUpperCase()]);

}
