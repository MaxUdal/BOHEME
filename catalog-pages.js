const catalogCategorySlugs = new Map([
  ['Смесители','smesiteli'], ['Душевые гарнитуры','dushevye-garnitury'],
  ['Раковины','rakoviny'], ['Мебель','mebel-dlya-vannoy'], ['Санфаянс','sanfayans'],
  ['Зеркала','zerkala'], ['Полотенцесушители','polotentsesushiteli'],
  ['Инсталляция и кнопки','installyatsii-i-knopki'], ['Слив и канализация','sliv-i-kanalizatsiya'],
  ['Аксессуары','aksessuary'],
]);

function catalogSlug(value) {
  const cyrillic = 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя';
  const latin = 'a b v g d e yo zh z i y k l m n o p r s t u f kh ts ch sh shch _ y _ e yu ya'.split(' ');
  return Array.from(value.toLowerCase(),letter => latin[cyrillic.indexOf(letter)] ?? letter)
    .join('').normalize('NFKD').replace(/\p{Mark}/gu,'')
    .replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
}

function catalogPagePath(category, brand = '', collection = '') {
  const section = catalogCategorySlugs.get(category);
  const brandSlug = catalogSlug(brand);
  const collectionSlug = catalogSlug(collection);
  if ((!section && !brandSlug) || (collection && !collectionSlug)) return '';
  if (collectionSlug) return './collection-' + [section,brandSlug,collectionSlug].join('--') + '.html';
  return './catalog-' + [section,brandSlug].filter(Boolean).join('-') + '.html';
}

const componentCategories = {
  'крышка': 'Санфаянс',
  'ножки': 'Мебель',
  'полотенцедержатель': 'Полотенцесушители',
};
function componentCategory(item) {
  const prefix = item.name.trim().toLowerCase().match(/^(крышка|ножки|полотенцедержатель)(?![\p{L}\p{N}])/u);
  return prefix ? componentCategories[prefix[1]] : '';
}

function isGlowCollection(item) {
  return item.brand === 'Boheme' && item.category === 'Раковины' &&
    item.collection?.trim().toLowerCase() === 'glow';
}

function isBohemeCleaner(item) {
  return item.brand === 'Boheme' &&
    /^чистящее средство boheme для деликатных покрытий$/iu.test(item.name.trim().replace(/\s+/g,' '));
}

function isNeoArtCaroHandle(item) {
  return item.brand === 'Armadi Art' && item.sku?.trim().toUpperCase() === '887-CR';
}

function isStorefrontProduct(item) {
  const pedestal = isGlowCollection(item) &&
    (/^810-BASE-/i.test(item.sku?.trim() || '') || /^пьедестал(?![\p{L}\p{N}])/iu.test(item.type?.trim() || '') ||
      /^пьедестал(?![\p{L}\p{N}])/iu.test(item.name.trim()));
  return !pedestal && !componentCategory(item) && !isBohemeCleaner(item) && !isNeoArtCaroHandle(item);
}

function glowSetOrder(first,second) {
  const isSet = item => /^комплект(?![\p{L}\p{N}])/iu.test(item.name.trim());
  return Number(isSet(second)) - Number(isSet(first));
}


function hasCatalogPrice(price) {
  return Number.isFinite(price) && price > 0 && Math.round(price) !== 1;
}

function formatCatalogPrice(price, formatter) {
  return hasCatalogPrice(price) ? formatter.format(price) + ' / шт.' : 'Цена за 1 шт. по запросу';
}
