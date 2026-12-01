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

function catalogProductPath(item) {
  const sku = item.sku?.trim();
  const brand = catalogSlug(item.brand || '');
  if (!sku || !brand || !isStorefrontProduct(item)) return '';
  const readableSku = /^[A-Za-z0-9._-]+$/.test(sku) ? sku : catalogSlug(sku).toUpperCase();
  return readableSku ? './product-' + brand + '--' + readableSku + '.html' : '';
}

const bohemeProductCopy = new Map([
  ['419','Настенный верхний душ Boheme FUSION. Для этой модели нужен один выход воды.'],
  ['419-2','Настенный верхний душ Boheme FUSION с двумя режимами: верхний душ и каскад. Для подключения нужны два выхода воды.'],
  ['422-SET','Комплект Boheme UNO для ручного душа. В набор входят ручная лейка, штуцер и шланг.'],
  ['625','Излив Boheme FUSION для встроенного душевого комплекта. При подборе смесителя учитывайте излив как отдельный выход воды.'],
  ['627','Встраиваемый однорычажный смеситель Boheme UNO. Для управления несколькими выходами воды подберите отдельный дайвертер.'],
  ['10628','Карниз Boheme MEDICI для шторки ванны. Совместимые крючки продаются отдельно и указаны в блоке «С этим товаром покупают».'],
  ['10458','Карниз Boheme BRILLANTE для шторки ванны. Подходящий крючок можно выбрать в блоке «С этим товаром покупают».'],
]);

function productDescription(item) {
  const sku = item.sku?.trim().toUpperCase() || '';
  const model = sku.replace(/-[A-Z]+$/,'');
  const editorial = item.brand === 'Boheme' && (bohemeProductCopy.get(sku) || bohemeProductCopy.get(model));
  const color = item.color?.trim();
  const material = item.material?.trim();
  const collection = item.collection?.trim();
  const attributes = editorial ? [color && 'отделка ' + color] : [
    collection && 'коллекция ' + collection, color && 'отделка ' + color,
  ];
  if (material) attributes.push('материал ' + material);
  const knownAttributes = attributes.filter(Boolean);
  const dimensions = (item.specs || [])
    .filter(([label,value,unit]) => /^(ширина|высота|глубина|длина|диаметр)$/iu.test(label.trim()) &&
      /^\d+(?:[.,]\d+)?$/.test(String(value).trim()) && Number(String(value).replace(',','.')) > 0 &&
      /^(мм|см|м)$/iu.test(unit?.trim() || ''))
    .map(([label,value,unit]) => label.trim().toLowerCase() + ' ' + value + ' ' + unit);
  const facts = [
    knownAttributes.length && (editorial ? 'Этот вариант' : item.brand || 'Характеристики модели') + ' — ' + knownAttributes.join(', ') + '.',
    dimensions.length && 'Размеры по каталогу: ' + dimensions.join(', ') + '.',
  ].filter(Boolean);
  return [editorial,...facts].filter(Boolean).join(' ');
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

const curtainHookByRail = new Map([
  ['10458', '10459'], // BRILLANTE
  ['10628', '10629'], // MEDICI
]);
const curtainHookSkus = new Set(curtainHookByRail.values());

function isCurtainHook(item) {
  return item.brand === 'Boheme' && curtainHookSkus.has(item.sku?.trim());
}

function isStorefrontProduct(item) {
  const pedestal = isGlowCollection(item) &&
    (/^810-BASE-/i.test(item.sku?.trim() || '') || /^пьедестал(?![\p{L}\p{N}])/iu.test(item.type?.trim() || '') ||
      /^пьедестал(?![\p{L}\p{N}])/iu.test(item.name.trim()));
  return !pedestal && !componentCategory(item) && !isBohemeCleaner(item) && !isNeoArtCaroHandle(item) && !isCurtainHook(item);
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
