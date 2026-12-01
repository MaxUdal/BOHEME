const byId = (id) => document.getElementById(id);
const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 0 });
const primaryBrand = 'Boheme';
const brandDirectories = [
  { name: primaryBrand, id: 'boheme', logo: 'boheme-logo.svg', categories: [
    'Аксессуары', 'Смесители', 'Санфаянс', 'Душевые гарнитуры', 'Зеркала',
    'Слив и канализация', 'Инсталляция и кнопки', 'Полотенцесушители', 'Раковины',
  ] },
  { name: 'Armadi Art', id: 'armadi-art', logo: 'armadi-art-logo.png',
    categories: ['Мебель', 'Раковины', 'Зеркала'] },
];
let catalog = { products: [] };
let storefrontProducts = [];
let shuffledCatalogProducts = [];
let components = [];
let catalogMessage = 'Загружаем ассортимент…';
const catalogBatchSize = 24;
let catalogPages = 1;
let catalogColumns = 1;
const cartStorageKey = 'boheme-cart';
const cart = new Map();
try {
  const saved = JSON.parse(localStorage.getItem(cartStorageKey) || '[]');
  for (const [id,quantity] of saved) {
    if (typeof id === 'string' && Number.isSafeInteger(quantity) && quantity > 0) cart.set(id,quantity);
  }
} catch {
  // Cart remains available for the current visit if storage is disabled.
}
function saveCart() {
  try {
    localStorage.setItem(cartStorageKey,JSON.stringify([...cart]));
  } catch {
    // Storage can be unavailable in some browser modes.
  }
}
let consultation = false;
const facetFields = [['color','Все цвета'], ['type','Все виды']];

function addToCart(item) {
  if (!hasCatalogPrice(item.price)) return;
  cart.set(item.id, (cart.get(item.id) || 0) + 1);
  saveCart();
  renderCart();
  toast('Товар добавлен в корзину');
}
const productHash = '#product=';
const initialProductId = document.body.dataset.productId;
const catalogHash = '#catalog?';
const storefrontTitle = document.title;
const landingSelection = document.body.classList.contains('catalogLanding') ? document.body.dataset : null;
const landingTitle = byId('catalogTitle').textContent;
let productDataReady = false;
let catalogReturn = null;
let productActionsObserver;
let productColorVariants = new Map();
let currentProductGallery = null;

const finishSkuCodes = {
  antracite: ['ant', 'an'], capucino: ['cp'], coffee: ['c'],
  grey: ['gr'], luna: ['l'], olive: ['ol'], terracotta: ['t'],
  violet: ['bur', 'vio'], calacatta: ['cal'],
};

function indexProductColorVariants(products) {
  // Boheme displays these smooth GLOW and GLOW SMOKE bowls as one model.
  const glowColorSkus = ['810-GS-BR', '810-G-C', '810-G-GR', '810-GS-L', '810-G-OL', '810-GS-T'];
  const glowColorsBySku = new Map();
  const groups = new Map();
  for (const item of products) {
    const sku = item.sku?.trim().toUpperCase();
    if (item.brand?.trim().toLowerCase() === 'boheme') {
      if (glowColorSkus.includes(sku)) {
        glowColorsBySku.set(sku, item);
        continue;
      }
      if (sku === '810-G-BUR') continue;
    }
    if (!item.sku || !item.color || !item.collection || item.sku.includes('+')) continue;
    const color = item.color.split(' (')[0].trim().toLowerCase();
    const tokens = item.sku.toLowerCase().split(/([-.])/);
    const codes = [color.replace(/\s+/g, ''), ...(Object.hasOwn(finishSkuCodes, color) ? finishSkuCodes[color] : [])];
    const positions = tokens.map((token, i) => i > 0 && i % 2 === 0 && codes.includes(token) ? i : -1)
      .filter(i => i !== -1);
    if (positions.length !== 1) continue;
    tokens[positions[0]] = '';
    const key = JSON.stringify([item.brand, item.category, item.collection, item.type, item.material, tokens.join('')]
      .map(value => String(value || '').trim().toLowerCase()));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const variantsByProduct = new Map();
  for (const group of groups.values()) {
    if (group.length < 2 || new Set(group.map(item => item.color.trim().toLowerCase())).size !== group.length) continue;
    for (const item of group) variantsByProduct.set(item.id, group);
  }
  const glowColors = glowColorSkus.map(sku => glowColorsBySku.get(sku)).filter(Boolean);
  if (glowColors.length > 1) {
    for (const item of glowColors) variantsByProduct.set(item.id, glowColors);
  }
  return variantsByProduct;
}

function productLink(item, label, className) {
  const link = node('a',label,className);
  const hash = productHash + encodeURIComponent(item.id);
  const path = document.body.hasAttribute('data-product-pages') && catalogProductPath(item);
  link.href = path || hash;
  if (!path) link.addEventListener('click',event => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || document.body.classList.contains('productRoute')) return;
    catalogReturn = {hash:window.location.hash,top:window.scrollY};
  });
  return link;
}
function catalogLink(brand, collection = '', category = '') {
  const link = node('a',collection || brand,'productSpecLink');
  const params = new URLSearchParams({brand});
  if (collection) params.set('collection',collection);
  link.href = catalogPagePath(category,brand,collection) || catalogHash + params;
  return link;
}
function syncProductRoute() {
  const hash = window.location.hash;
  const informationPage = {
    '#home':landingSelection || initialProductId ? './' : '',
    '#about':'about.html',
    '#showrooms':'showrooms.html',
    '#warranty':'warranty.html',
    '#service-center':'service-center.html',
    '#showroom-gagarina':'showrooms.html#showroom-gagarina',
    '#showroom-beketova':'showrooms.html#showroom-beketova',
  }[hash];
  if (informationPage) {
    window.location.replace(informationPage);
    return;
  }
  const page = byId('productPage');
  const wasOpen = !page.hidden;
  const directProduct = !hash && initialProductId;
  let legacyId = '';
  if (hash.startsWith(productHash)) {
    try { legacyId = decodeURIComponent(hash.slice(productHash.length)); } catch {}
  }
  const isProduct = Boolean(directProduct) || hash.startsWith(productHash);
  page.hidden = !isProduct;
  document.body.classList.toggle('productRoute',isProduct);
  document.title = storefrontTitle;
  productActionsObserver?.disconnect();
  if (isProduct) {
    const item = catalog.products.find(product => product.id === (directProduct || legacyId));
    if (item && legacyId && document.body.hasAttribute('data-product-pages')) {
      const path = catalogProductPath(item);
      if (path) {
        location.replace(path);
        return;
      }
    }
    if (directProduct && !item) return;
    byId('productBreadcrumbs').hidden = !item;
    if (item) {
      const back = byId('catalogReturn');
      back.hidden = !catalogReturn && !directProduct;
      if (directProduct) {
        back.href = catalogPagePath(item.category) || '/#catalog';
        const previous = document.referrer && new URL(document.referrer);
        if (previous?.origin === location.origin && /^(?:\/|\/index\.html|\/catalog-[^/]+\.html|\/collection-[^/]+\.html)$/.test(previous.pathname)) {
          back.href = previous.pathname + previous.search;
          back.onclick = event => {
            if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || history.length < 2) return;
            event.preventDefault();
            history.back();
          };
        }
      } else if (catalogReturn) back.href = catalogReturn.hash || '#';
      const restoreVariantFocus = document.activeElement?.classList.contains('colorVariant');
      renderProductPage(item);
      if (restoreVariantFocus) page.querySelector('.colorVariant[aria-current="true"]')?.focus({preventScroll:true});
      if (!directProduct) document.title = item.name + ' — Boheme и Armadi Art';
    } else {
      const title = node('h1',productDataReady ? 'Товар не найден' : 'Загружаем карточку…');
      title.id = 'detailTitle';
      byId('productDetail').replaceChildren(title);
    }
    if (!wasOpen) page.scrollIntoView();
  } else if (wasOpen && catalogReturn && hash === catalogReturn.hash) {
    const {top} = catalogReturn;
    catalogReturn = null;
    window.requestAnimationFrame(() => window.scrollTo({top,behavior:'instant'}));
  } else if (hash.startsWith(catalogHash)) {
    const params = new URLSearchParams(hash.slice(catalogHash.length));
    showSelection(params.get('brand') || '', params.get('category') || '', params.get('collection') || '');
  } else if (wasOpen) {
    const target = byId(hash.slice(1) || 'catalog');
    (target || byId('catalog')).scrollIntoView();
  }
  scheduleBanner();
}
let viewerMedia = [];
let viewerIndex = 0;
let touchStart = null;

function showProductMedia(index) {
  viewerIndex = index;
  const {url,label} = viewerMedia[index];
  const image = byId('mediaImage');
  byId('mediaTitle').textContent = label;
  byId('mediaError').hidden = true;
  byId('mediaOriginal').href = url;
  byId('mediaPosition').textContent = (index + 1) + ' из ' + viewerMedia.length;
  image.alt = label;
  image.hidden = false;
  image.src = url;
}
function openProductMedia(media, index) {
  viewerMedia = media;
  byId('mediaNavigation').hidden = media.length < 2;
  byId('mediaPosition').hidden = media.length < 2;
  showProductMedia(index);
  byId('mediaDialog').showModal();
}
const reviewPhotos = [...document.querySelectorAll('.collectionReviewPhoto')];
const reviewMedia = reviewPhotos.map(link => ({url:link.href,label:link.querySelector('img').alt}));
reviewPhotos.forEach((link,index) => {
  link.addEventListener('click',event => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openProductMedia(reviewMedia,index);
  });
});

function stepProductMedia(direction) {
  if (viewerMedia.length < 2) return;
  showProductMedia((viewerIndex + direction + viewerMedia.length) % viewerMedia.length);
}
byId('mediaPrevious').addEventListener('click', () => stepProductMedia(-1));
byId('mediaNext').addEventListener('click', () => stepProductMedia(1));
byId('mediaDialog').addEventListener('keydown', event => {
  if (viewerMedia.length < 2 || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  stepProductMedia(event.key === 'ArrowLeft' ? -1 : 1);
});
const viewerImage = byId('mediaImage');
viewerImage.addEventListener('touchstart', event => {
  touchStart = event.touches.length === 1 ? event.touches[0] : null;
}, {passive:true});
viewerImage.addEventListener('touchend', event => {
  const start = touchStart;
  touchStart = null;
  if (!start || event.touches.length) return;
  const end = event.changedTouches[0];
  const distance = end.clientX - start.clientX;
  if (Math.abs(distance) >= 45 && Math.abs(distance) > Math.abs(end.clientY - start.clientY)) {
    stepProductMedia(distance < 0 ? 1 : -1);
  }
}, {passive:true});
viewerImage.addEventListener('touchcancel', () => { touchStart = null; }, {passive:true});
viewerImage.addEventListener('error', () => {
  viewerImage.hidden = true;
  byId('mediaError').hidden = false;
});

function relatedComponents(item) {
  const collection = item.collection?.trim().toLowerCase();
  if (!collection || componentCategory(item)) return [];
  if (item.category === 'Санфаянс' && item.type?.trim().toLowerCase() !== 'унитаз') return [];

  return components.filter(component =>
    componentCategory(component) === item.category &&
    component.brand === item.brand &&
    component.collection?.trim().toLowerCase() === collection);
}
const accessoryCollections = new Map([
  ['stick',['uno']],
  ['cell',['uno']],
  ['duo',['uno']],
  ['eterna',['uno']],
  ['fusion',['uno','qubic']],
  ['prestige',['uno']],
  ['q',['q','qubic']],
  ['quad',['q','qubic']],
  ['qubic',['qubic']],
  ['solo tech',['uno']],
  ['spectre',['uno']],
  ['stpectre',['uno']],
  ['tech',['uno']],
  ['venturo',['new venturo','q/new venturo']],
  ['zodiac',['uno','q','qubic']],
]);

function matchingGlowPedestals(item) {
  if (item.brand !== 'Boheme' || item.category !== 'Раковины' ||
      item.collection?.trim().toLowerCase() !== 'glow' ||
      /^комплект(?![\p{L}\p{N}])/iu.test(item.name.trim())) return [];
  const sku = item.sku?.trim().toUpperCase();
  const color = item.color?.trim().toLowerCase();
  if (!sku || !color || !/^810-(?:RIB-)?GS?-[A-Z]+$/.test(sku)) return [];

  // The pedestal adds BASE to the bowl's SKU and keeps its finish and texture codes.
  const pedestalSku = sku.replace(/^810-/, '810-BASE-');
  return catalog.products.filter(candidate =>
    candidate.brand === item.brand &&
    candidate.category === item.category &&
    candidate.collection?.trim().toLowerCase() === 'glow' &&
    candidate.color?.trim().toLowerCase() === color &&
    candidate.sku?.trim().toUpperCase() === pedestalSku);
}

function matchingAccessories(item) {
  const hookSku = item.brand === 'Boheme' && curtainHookByRail.get(item.sku?.trim());
  if (hookSku) {
    return catalog.products.filter(candidate =>
      candidate.brand === item.brand && candidate.sku?.trim() === hookSku);
  }
  if (!['Смесители','Душевые гарнитуры'].includes(item.category)) return [];
  const normalize = value => value?.trim().replace(/\s+/g,' ').toLowerCase();
  const collectionKey = value => normalize(value)?.replace(/\s*\/\s*/g,'/');
  if (isBohemeCleaner(item)) return [];
  const collection = collectionKey(item.collection);
  const includeShowerParts = item.category === 'Смесители' && item.brand === 'Boheme' &&
    (collection === 'zodiac' ||
      /^смеситель (?:встроенный stick diamond|автоматический встроенный)(?![\p{L}\p{N}])/u.test(normalize(item.name)));
  const color = normalize(item.color);
  if (!color || (!collection && !includeShowerParts)) return [];
  const collections = accessoryCollections.get(collection) || [collection];
  const byCollection = new Map(collections.map(name => [name,[]]));

  const showerParts = [];
  const zodiacShowerPartSku = /^(?:420-2|422-HND|422-SET|625)-[A-Z]+$/i;
  const showerPartName = /^(?:излив zodiac|лейка верхняя fusion|потолочный душ (?:2-х позиционный|(?:квадратный|круглый) 3-х функциональный))(?![\p{L}\p{N}])/u;
  for (const accessory of catalog.products) {
    if (accessory.id === item.id || accessory.brand !== item.brand || normalize(accessory.color) !== color || isBohemeCleaner(accessory) || isCurtainHook(accessory)) continue;
    if (accessory.category === 'Аксессуары') {
      byCollection.get(collectionKey(accessory.collection))?.push(accessory);
    } else if (includeShowerParts && accessory.category === 'Душевые гарнитуры' &&
        (showerPartName.test(normalize(accessory.name)) ||
          (collection === 'zodiac' && zodiacShowerPartSku.test(accessory.sku?.trim())))) {
      showerParts.push(accessory);
    }
  }
  const priority = accessory => {
    const name = normalize(accessory.name);
    if (name.startsWith('лейка верхняя fusion')) return 0;
    if (name.startsWith('потолочный душ')) return 1;
    return 2;
  };
  showerParts.sort((first,second) => priority(first) - priority(second));
  return [...byCollection.values()].flat().concat(showerParts);
}

function renderProductGallery(item, initialPhoto) {
  const photos = [item.photo, ...(item.photos || [])].filter(Boolean);
  const media = photos.map((url,index) => ({
    url, label: (index === 0 && item.photo ? 'Основное фото' : 'Фото ' + (index + 1)) + ' — ' + item.name,
  }));
  if (item.diagram) media.push({url:item.diagram,label:'Схема — ' + item.name});

  const clips = item.videos ?? [];

  const gallery = node('div',null,'detailGallery');
  const stage = node('div',null,'galleryStage');
  const controls = node('div',null,'galleryChoices');
  controls.setAttribute('role','group');
  controls.setAttribute('aria-label','Фото, видео и схема товара');
  const videoFile = node('a','Открыть исходный видеофайл','productVideoCaption');
  videoFile.target = '_blank';
  videoFile.rel = 'noopener';
  videoFile.hidden = true;
  const placeholder = node('div','Фото отсутствует','productVisual');
  stage.append(placeholder);
  gallery.append(stage,controls,videoFile);

  function select(button, content, videoUrl = '') {
    stage.querySelector('video')?.pause();
    stage.replaceChildren(content);
    videoFile.href = videoUrl;
    videoFile.hidden = !videoUrl;
    for (const choice of controls.querySelectorAll('[aria-pressed]')) {
      choice.setAttribute('aria-pressed',String(choice === button));
    }
  }

  function selectPhoto(index, button) {
    const image = index === 0 && initialPhoto?.getAttribute('src') === media[index].url
      ? initialPhoto : node('img',null,'detailPhoto');
    initialPhoto = null;
    if (image.getAttribute('src') !== media[index].url) image.src = media[index].url;
    image.alt = item.name;
    const enlarge = action(null,() => openProductMedia(media,index),'mediaZoom');
    enlarge.setAttribute('aria-label','Увеличить фото: ' + item.name);
    image.addEventListener('error',() => {
      if (stage.contains(enlarge)) stage.replaceChildren(placeholder);
    });
    enlarge.append(image);
    select(button,enlarge);
  }

  function addThumbnail(url, label, onClick) {
    const button = action(null,onClick,'outline');
    button.setAttribute('aria-label',label);
    const thumb = node('img');
    thumb.alt = '';
    thumb.loading = 'lazy';
    thumb.src = url;
    button.append(thumb);
    controls.append(button);
    return button;
  }

  photos.forEach((url,index) => {
    const button = addThumbnail(url,media[index].label,() => selectPhoto(index,button));
    button.setAttribute('aria-pressed','false');
  });

  if (item.diagram) {
    const index = photos.length;
    const scheme = addThumbnail(item.diagram,'Увеличить схему — ' + item.name,() => {
      stage.querySelector('video')?.pause();
      openProductMedia(media,index);
    });
    scheme.title = 'Схема товара';
    scheme.classList.add('gallerySchemeChoice');
    scheme.append(node('span','Схема'));
  }

  clips.forEach((url,index) => {
    const label = clips.length > 1 ? 'Видео ' + (index + 1) : 'Видео';
    const button = action(label,() => {
      const video = node('video',null,'detailVideo');
      video.controls = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.src = url;
      video.setAttribute('aria-label',label + ' — ' + item.name);
      select(button,video,url);
    },'outline supplierVideoChoice');
    button.setAttribute('aria-pressed','false');
    controls.append(button);
  });

  if (photos.length) selectPhoto(0,controls.firstChild);
  else controls.querySelector('.supplierVideoChoice')?.click();
  controls.hidden = !clips.length && media.length <= 1 && !item.diagram;
  return gallery;
}

function renderProductColors(item) {
  const variants = productColorVariants.get(item.id);
  if (!variants) return null;
  const section = node('div',null,'productColors');
  const label = node('p',null,'productColorLabel');
  label.append('Цвет: ',node('strong',item.color));
  const options = node('div',null,'productColorOptions');
  options.setAttribute('role','group');
  options.setAttribute('aria-label','Варианты цвета');
  for (const variant of variants) {
    const link = productLink(variant,null,'colorVariant');
    link.setAttribute('aria-label',variant.color);
    link.title = variant.color;
    if (variant.id === item.id) link.setAttribute('aria-current','true');
    const fallback = node('span',variant.color,'colorVariantFallback');
    if (variant.photo) {
      const img = node('img');
      img.alt = '';
      img.loading = 'lazy';
      img.addEventListener('error',() => img.replaceWith(fallback),{once:true});
      img.src = variant.photo;
      link.append(img);
    } else link.append(fallback);
    options.append(link);
  }
  section.append(label,options);
  return section;
}

function productPrice(item) {
  return formatCatalogPrice(item.price,money);
}

function productPurchase(item) {
  return hasCatalogPrice(item.price) ? action('В корзину',() => addToCart(item)) :
    action('Уточнить цену',() => openRequest(true,item));
}

function isZodiacConfiguratorModel(item) {
  return item.brand === 'Boheme' && item.category === 'Смесители' &&
    /^132-SYS-[A-Z]+$/i.test(item.sku);
}

function openZodiacConfigurator(initialItem) {
  const desktop = matchMedia('(min-width: 1024px)');
  if (!desktop.matches) return;
  const models = catalog.products.filter(isZodiacConfiguratorModel);
  const dialog = node('dialog',null,'zodiacConfigurator');
  dialog.setAttribute('closedby','any');
  dialog.setAttribute('aria-labelledby','zodiacConfiguratorTitle');
  const close = action('',() => dialog.close(),'requestClose');
  close.setAttribute('aria-label','Закрыть конфигуратор');
  const closeBox = node('div',null,'close');
  closeBox.append(close);
  const heading = node('h2','Комплект Boheme Zodiac');
  heading.id = 'zodiacConfiguratorTitle';
  const description = node('p','Тестовая версия · смеситель 132-SYS с ручным душем');
  const layout = node('div',null,'zodiacConfigLayout');
  const preview = node('ul',null,'zodiacConfigPreview');
  preview.setAttribute('aria-label','Выбранные товары');
  const visual = node('div',null,'zodiacConfigVisual');
  const viewerHost = node('div',null,'zodiacViewer');
  viewerHost.append(node('p','Загружаем 3D-вид…'));
  const viewerHeading = node('h3','Интерактивная схема 3D · Zodiac 132-SYS');
  visual.append(viewerHeading,viewerHost,node('p','3D-модели упрощены. Точный вид выбранных артикулов — на фотографиях ниже.','zodiacViewerCaption'),node('h3','Выбранные товары'),preview);
  let viewer;
  let viewerSelection;
  const controls = node('div',null,'zodiacConfigControls');
  const finish = node('select');
  finish.replaceChildren(...models.map(item => new Option(item.color || item.sku,item.id)));
  finish.value = initialItem.id;
  const finishLabel = node('label','Отделка смесителя');
  finishLabel.append(finish);
  const partsGrid = node('div',null,'zodiacConfigParts');
  controls.append(finishLabel,partsGrid);
  const slots = [
    {id:'upper',label:'Верхний душ',empty:'Без верхнего душа',types:['верхний душ','потолочный душ']},
    {id:'spout',label:'Излив',empty:'Без излива',types:['излив']},
  ];
  const selection = new Map();
  const total = node('p',null,'zodiacConfigTotal');
  total.setAttribute('role','status');
  const help = node('p',null,'zodiacConfigHelp');
  const phone = node('a','Позвонить в магазин','outline');
  phone.href = 'tel:+78314237557';
  phone.hidden = true;
  const quote = node('div',null,'zodiacQuote');
  quote.hidden = true;
  const selectionText = node('textarea');
  selectionText.readOnly = true;
  selectionText.setAttribute('aria-label','Артикулы выбранного комплекта');
  selectionText.rows = 4;
  const copyStatus = node('p');
  copyStatus.setAttribute('role','status');
  const copySelection = action('Скопировать список',async () => {
    try {
      await navigator.clipboard.writeText(selectionText.value);
      copyStatus.textContent = 'Список скопирован.';
    } catch {
      selectionText.focus();
      selectionText.select();
      copyStatus.textContent = 'Список выделен. Скопируйте его обычной командой копирования.';
    }
  },'outline');
  quote.append(selectionText,copySelection,phone,copyStatus);
  let selected = [];
  const submit = action('В корзину',() => {
    if (selected.length === 1 && hasCatalogPrice(selected[0].price)) {
      addToCart(selected[0]);
      dialog.close();
      openRequest(false);
      return;
    }
    phone.hidden = false;
    quote.hidden = false;
    copySelection.focus();
  });
  controls.append(total,help,submit,quote);
  layout.append(visual,controls);
  dialog.append(closeBox,heading,description,layout);

  function renderZodiacSelection() {
    const mixer = models.find(item => item.id === finish.value);
    const parts = matchingAccessories(mixer).filter(item => item.category === 'Душевые гарнитуры');
    const selectedParts = [];
    const groups = slots.map(slot => {
      const options = parts.filter(item => slot.types.includes(item.type?.trim().toLowerCase()));
      const current = options.find(item => item.id === selection.get(slot.id));
      if (current) selectedParts.push(current);
      else selection.delete(slot.id);

      const group = node('section');
      const label = node('h3',slot.label);
      label.id = 'zodiac-option-' + slot.id;
      group.setAttribute('aria-labelledby',label.id);
      group.append(label);
      if (!options.length) {
        group.append(node('p','В этой отделке вариантов нет.','zodiacConfigEmpty'));
        return group;
      }
      const choices = node('div',null,'zodiacConfigChoices');
      for (const item of [null,...options]) {
        const id = item?.id ?? '';
        const choice = action('',() => {
          if (item) selection.set(slot.id,id);
          else selection.delete(slot.id);
          renderZodiacSelection();
          [...partsGrid.querySelectorAll('button')].find(button =>
            button.dataset.slot === slot.id && button.dataset.productId === id)?.focus();
        },'outline zodiacConfigChoice');
        choice.dataset.slot = slot.id;
        choice.dataset.productId = id;
        choice.setAttribute('aria-pressed',String(item ? current === item : !current));
        if (item) {
          const photo = node('span',null,'zodiacConfigPhoto');
          const fallback = node('span','Нет фото','zodiacConfigPhotoFallback');
          photo.append(fallback);
          if (item.photo) {
            const image = node('img');
            image.src = item.photo;
            image.alt = '';
            image.addEventListener('error',() => image.remove(),{once:true});
            photo.append(image);
          }
          choice.append(photo,node('strong',item.name),node('small',item.sku + ' · ' + productPrice(item)));
        } else {
          choice.classList.add('zodiacConfigNoPart');
          choice.textContent = slot.empty;
        }
        choices.append(choice);
      }
      group.append(choices);
      return group;
    });
    partsGrid.replaceChildren(...groups);
    selected = [mixer,...selectedParts];
    const upperPart = selectedParts.find(item => item.id === selection.get('upper'));
    viewerSelection = {sku:mixer.sku,upperSku:upperPart?.sku};
    viewer?.update(viewerSelection);
    preview.replaceChildren(...selected.map(item => {
      const row = node('li');
      if (item.photo) {
        const image = node('img');
        image.src = item.photo;
        image.alt = '';
        image.addEventListener('error',() => image.remove(),{once:true});
        row.append(image);
      }
      const copy = node('div');
      const status = item.inStock ? 'В наличии' :
        item.expectedStock ? 'Ожидается ' + item.expectedStock : 'Наличие уточняется';
      copy.append(node('strong',item.name),node('p','Арт. ' + item.sku + ' · ' + status),
        node('p',productPrice(item)));
      row.append(copy);
      return row;
    }));
    const priced = selected.every(item => hasCatalogPrice(item.price));
    total.textContent = priced ? 'Итого ' + money.format(selected.reduce((sum,item) => sum + item.price,0)) :
      'Цена комплекта по запросу';
    help.textContent = selectedParts.length
      ? 'Подбор выполнен по отделке. Перед покупкой комплектующих уточните совместимость.'
      : 'Ручной душ уже входит в комплект смесителя.';
    submit.textContent = selectedParts.length ? 'Уточнить совместимость' :
      priced ? 'В корзину' : 'Уточнить цену';
    phone.hidden = true;
    quote.hidden = true;
    copyStatus.textContent = '';
    selectionText.value = ['Комплект Boheme Zodiac',...selected.map(item => item.sku + ' — ' + item.name),
      total.textContent].join('\n');
  }
  finish.addEventListener('change',renderZodiacSelection);
  const closeOnCompact = event => { if (!event.matches) dialog.close(); };
  desktop.addEventListener('change',closeOnCompact);
  dialog.addEventListener('close',() => {
    desktop.removeEventListener('change',closeOnCompact);
    viewer?.dispose();
    dialog.remove();
  },{once:true});
  renderZodiacSelection();
  document.body.append(dialog);
  dialog.showModal();
  import('./zodiac-viewer.js?v=3').then(({mountZodiacViewer}) => {
    if (!dialog.open) return;
    viewer = mountZodiacViewer(viewerHost);
    viewer.update(viewerSelection);
  }).catch(() => {
    if (dialog.open) viewerHost.replaceChildren(node('p','3D-вид недоступен в этом браузере. Ниже доступны фото выбранных товаров.'));
  });
}

function renderProductPage(item) {
  const categoryLink = byId('breadcrumbCategory');
  categoryLink.textContent = item.category;
  categoryLink.href = catalogPagePath(item.category) || catalogHash + new URLSearchParams({category:item.category});
  byId('breadcrumbProduct').textContent = item.name;
  const title = node('h1',item.name);
  title.id = 'detailTitle';
  const info = node('div',null,'detailInfo');
  info.append(title);
  if (item.sku) info.append(node('p','Арт. ' + item.sku,'productSku'));
  const description = productDescription(item);
  if (description) info.append(node('p',description,'landingIntro'));
  const colors = renderProductColors(item);
  if (colors) info.append(colors);
  const actions = node('div',null,'detailActions');
  const add = productPurchase(item);
  actions.append(node('strong',productPrice(item)),add);
  const warranty = node('a','Гарантия','productWarranty');
  warranty.href = item.brand === 'Boheme' && item.category === 'Смесители'
    ? 'warranty.html#boheme-faucets'
    : 'warranty.html#warranty-contact';
  const help = node('div',null,'productHelp');
  const availability = item.inStock
    ? node('span','В наличии','productStock')
    : item.expectedStock
      ? node('span','Ожидается ' + item.expectedStock,'productStock expectedStock')
      : action('Уточнить наличие',() => openRequest(true,item),'productConsultation');
  if (item.inStock) availability.title = 'На складе поставщика в Москве';
  if (item.expectedStock) availability.title = 'По данным поставщика';
  help.append(availability,warranty);
  info.append(actions,help);
  if (isZodiacConfiguratorModel(item)) {
    const configure = action('Собрать комплект · тестовая версия',() => openZodiacConfigurator(item),'outline zodiacConfigTrigger');
    configure.setAttribute('aria-haspopup','dialog');
    info.append(configure);
  }
  for (const [index,url] of (item.instructions ?? []).entries()) {
    const suffix = item.instructions.length > 1 ? ' ' + (index + 1) : '';
    const format = new URL(url).pathname.split('.').at(-1).toUpperCase();
    const link = node('a','Инструкция по установке' + suffix + ' · ' + format,'productInstruction');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener';
    info.append(link);
  }
  const layout = node('div',null,'productLayout');
  const mediaKey = JSON.stringify([item.id,item.photo,item.photos,item.diagram,item.videos]);
  if (currentProductGallery?.key !== mediaKey) {
    const initialPhoto = item.id === initialProductId && !currentProductGallery
      ? byId('productDetail').querySelector('.galleryStage .detailPhoto') : null;
    currentProductGallery = {key:mediaKey,node:renderProductGallery(item,initialPhoto)};
  }
  const gallery = currentProductGallery.node;
  const glowPedestals = matchingGlowPedestals(item);
  if (glowPedestals.length === 1) {
    const pedestal = glowPedestals[0];
    const price = hasCatalogPrice(item.price) && hasCatalogPrice(pedestal.price)
      ? money.format(item.price + pedestal.price)
      : 'Цена по запросу';
    const summary = node('p',null,'glowBundlePrice');
    summary.append('Комплект: раковина + пьедестал',node('strong',price));
    info.append(summary);
  }
  const specs = item.specs || [];
  const weightIndex = specs.findIndex(([label]) => label.trim().toLowerCase() === 'вес');
  const split = Math.max(0,weightIndex);
  const fields = [
    ['Бренд',item.brand], ['Артикул',item.sku], ['Цвет',item.color], ['Вид',item.type],
    ['Коллекция',item.collection], ['Материал',item.material], ...specs.slice(0,split),
  ].filter(([,value]) => value);
  const measurements = specs.slice(split).filter(([,value]) => value);
  if (fields.length || measurements.length) {
    function specList(rows) {
      const list = node('dl',null,'productSpecs');
      for (const [label,value,unit] of rows) {
        const content = node('dd');
        if (label === 'Бренд') content.append(catalogLink(item.brand));
        else if (label === 'Коллекция') content.append(catalogLink(item.brand,value,item.category));
        else content.textContent = unit ? value + ' ' + unit : value;
        list.append(node('dt',label),content);
      }
      return list;
    }

    info.append(node('h2','Характеристики'));
    if (fields.length) info.append(specList(fields));
    if (measurements.length) {
      const disclosure = node('details',null,'productSpecsDisclosure');
      const summary = node('summary','Показать все характеристики');
      disclosure.append(summary,specList(measurements));
      disclosure.addEventListener('toggle',() => {
        summary.textContent = disclosure.open ? 'Свернуть характеристики' : 'Показать все характеристики';
      });
      info.append(disclosure);
    }
  }
  layout.append(gallery,info);
  const detail = byId('productDetail');
  detail.replaceChildren(layout);
  const quickPurchase = node('div',null,'mobilePurchase');
  quickPurchase.hidden = true;
  quickPurchase.append(node('strong',productPrice(item)),productPurchase(item));
  detail.append(quickPurchase);
  productActionsObserver = new IntersectionObserver(([entry]) => {
    quickPurchase.hidden = entry.isIntersecting || entry.boundingClientRect.top >= 0;
  });
  productActionsObserver.observe(add);
  const careProducts = ['Смесители','Душевые гарнитуры'].includes(item.category) && !isBohemeCleaner(item)
    ? catalog.products.filter(isBohemeCleaner)
    : [];
  const furnitureHandles = item.brand === 'Armadi Art' && item.category === 'Мебель' &&
    catalogSlug(item.collection || '') === 'neoart' && !isNeoArtCaroHandle(item)
    ? catalog.products.filter(isNeoArtCaroHandle)
    : [];
  for (const [id,title,products] of [
    ['matchingAccessoriesTitle','С этим товаром покупают',[...matchingAccessories(item),...glowPedestals,...careProducts,...furnitureHandles]],
    ['relatedProductsTitle','Сопутствующие товары',relatedComponents(item)],
  ]) {
    if (!products.length) continue;
    const section = node('section',null,'relatedProducts');
    const heading = node('h2',title);
    heading.id = id;
    section.setAttribute('aria-labelledby',id);
    section.append(heading);
    if (id === 'matchingAccessoriesTitle' && !glowPedestals.length && !furnitureHandles.length) {
      for (const [category,listId] of [
        ['Аксессуары','recommendedAccessories'],
        ['Душевые гарнитуры','recommendedShowerParts'],
      ]) {
        const matching = products.filter(product => product.category === category && !isBohemeCleaner(product));
        if (matching.length) section.append(recommendationGroup(category,listId,matching));
      }
      if (careProducts.length) section.append(recommendationGroup('Уход за сантехникой','recommendedCare',careProducts));
    } else {
      const list = node('div',null,'products');
      list.append(...products.map(productTile));
      section.append(list);
    }
    detail.append(section);
  }
}

function recommendationGroup(title,id,products) {
  const group = node('section',null,'recommendationGroup');
  const header = node('div',null,'recommendationGroupHeader');
  const heading = node('h3',title);
  heading.id = id + 'Title';
  group.setAttribute('aria-labelledby',heading.id);
  header.append(heading);

  const list = node('div',null,'products');
  list.id = id;
  list.append(...products.slice(0,4).map(productTile));
  if (products.length > 4) {
    const expandLabel = 'Показать все (' + products.length + ')';
    let expanded = false;
    let extraCards;
    const toggle = action(expandLabel,() => {
      expanded = !expanded;
      toggle.setAttribute('aria-expanded',String(expanded));
      toggle.textContent = expanded ? 'Свернуть' : expandLabel;
      toggle.setAttribute('aria-label',toggle.textContent + ' — ' + title);
      if (expanded) {
        extraCards ||= products.slice(4).map(productTile);
        list.append(...extraCards);
      } else {
        extraCards.forEach(card => card.remove());
      }
    },'outline recommendationToggle');
    toggle.setAttribute('aria-controls',id);
    toggle.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-label',expandLabel + ' — ' + title);
    header.append(toggle);
  }
  group.append(header,list);
  return group;
}

function node(tag, value, className) {
  const element = document.createElement(tag);
  if (value != null) element.textContent = value;
  if (className) element.className = className;
  return element;
}
function action(value, callback, className = 'button') {
  const button = node('button', value, className);
  button.type = 'button';
  button.addEventListener('click', callback);
  return button;
}
function fillSelect(id, label, values) {
  const select = byId(id);
  select.replaceChildren(new Option(label, ''), ...values.map(value => new Option(value, value)));
}
let toastTimer;
function toast(value) {
  const message = byId('toast');
  message.textContent = value;
  message.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { message.hidden = true; }, 1900);
}
function resetCatalogPrice() {
  byId('priceFrom').value = '';
  byId('priceTo').value = '';
}
function setCatalogSelection(brand, category, collection) {
  byId('search').value = '';
  resetCatalogPrice();
  byId('catalogSort').value = '';
  byId('category').value = category;
  refreshCatalog(true,collection,brand);
}
function showSelection(brand, category = '', collection = '') {
  setCatalogSelection(brand,category,collection);
  byId('catalog').scrollIntoView();
}
function initCatalog() {
  const categories = new Set(brandDirectories.flatMap(directory => directory.categories));
  fillSelect('category','Все категории',[...categories]);
  byId('search').value = '';
  byId('brandCards').replaceChildren(...brandDirectories.map(directory => {
    const section = node('section',null,'brandDirectory');
    section.id = directory.id;
    const header = node('h3');
    const logo = node('img');
    logo.src = directory.logo;
    logo.alt = directory.name;
    const homeLink = node('a');
    homeLink.href = './#top';
    homeLink.setAttribute('data-home-link','');
    homeLink.setAttribute('aria-label',directory.name + ' — главная');
    homeLink.append(logo);
    header.append(homeLink);
    const categories = node('ul',null,'brandCategoryList');
    for (const category of directory.categories) {
      const item = node('li');
      const link = node('a',category,'categoryLink');
      link.href = catalogPagePath(category,directory.name);
      item.append(link);
      categories.append(item);
    }
    const fullCatalog = node('a','Весь каталог ' + directory.name,'outline');
    fullCatalog.href = catalogPagePath('',directory.name);
    section.append(header,categories,fullCatalog);
    return section;
  }));
  refreshCatalog(true);
}
function refreshCatalog(resetFacets = false, collection = byId('collection').value, brand = byId('brand').value) {
  catalogPages = 1;
  const fixed = landingSelection && !byId('search').value.trim();
  for (const field of ['category','brand','collection']) {
    byId(field).disabled = Boolean(fixed && landingSelection[field]);
  }
  if (fixed) {
    byId('category').value = landingSelection.category || byId('category').value;
    brand = landingSelection.brand || brand;
    collection = landingSelection.collection || collection;
  }
  const category = byId('category').value;
  for (const tile of byId('shopfrontCategories').children) {
    if (tile.dataset.category === category) tile.setAttribute('aria-current','page');
    else tile.removeAttribute('aria-current');
  }
  const categoryProducts = category
    ? storefrontProducts.filter(item => item.category === category)
    : storefrontProducts;
  const brands = [...new Set(categoryProducts.map(item => item.brand))];
  const brandFilter = byId('brand');
  if (category && brands.length === 1) {
    // A sole brand is a label, so it does not carry a filter into the next category.
    brandFilter.replaceChildren(new Option(brands[0], ''));
  } else {
    fillSelect('brand','Все бренды',brands);
    if (brands.includes(brand)) brandFilter.value = brand;
  }
  const brandProducts = brandFilter.value
    ? categoryProducts.filter(item => item.brand === brandFilter.value)
    : categoryProducts;
  const collections = [...new Set(brandProducts.map(item => item.collection).filter(Boolean))].sort((a,b) => a.localeCompare(b,'ru'));
  fillSelect('collection','Все коллекции',collections);
  const collectionFilter = byId('collection');
  collectionFilter.hidden = collections.length === 0;
  const matchingCollection = fixed && landingSelection.collection
    ? collections.find(value => catalogSlug(value) === catalogSlug(collection))
    : collection;
  if (collections.includes(matchingCollection)) collectionFilter.value = matchingCollection;
  const scope = collectionFilter.value
    ? brandProducts.filter(item => item.collection === collectionFilter.value)
    : brandProducts;
  for (const [field,label] of facetFields) {
    const select = byId(field);
    const previous = resetFacets ? '' : select.value;
    const values = [...new Set(scope.map(item => item[field]).filter(Boolean))].sort((a,b) => a.localeCompare(b,'ru'));
    fillSelect(field,label,values);
    select.hidden = values.length === 0;
    if (values.includes(previous)) select.value = previous;
  }
  renderCatalog();
}
const categoryOrder = [
  'Смесители', 'Душевые гарнитуры', 'Раковины', 'Мебель', 'Санфаянс', 'Зеркала',
  'Полотенцесушители', 'Инсталляция и кнопки', 'Слив и канализация', 'Аксессуары',
];

function catalogOrder(products, field = 'category') {
  const groupOrder = field === 'category' ? categoryOrder : [];
  const groups = new Map(groupOrder.map(key => [key,[]]));
  for (const item of products) {
    const key = item[field];
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(item);
  }
  const queues = [...groups.values()].filter(group => group.length);
  return Array.from({length:Math.max(0,...queues.map(group => group.length))},
    (_,index) => queues.flatMap(group => index < group.length ? [group[index]] : [])).flat();
}
const categoryPhotos = new Map([
  ['Полотенцесушители','category-towel-warmers.png'],
  ['Инсталляция и кнопки','category-installation-buttons.jpg'],
  ['Слив и канализация','category-drainage.webp'],
  ['Аксессуары','category-accessories.jpg'],
  ['Смесители','category-faucets.jpg'],
  ['Душевые гарнитуры','category-showers.jpg'],
  ['Раковины','category-basins.jpg'],
  ['Мебель','category-furniture.jpg'],
  ['Санфаянс','category-sanitaryware.jpg'],
  ['Зеркала','category-mirrors.jpg'],
]);
function renderShopfront() {
  const pick = (brand,category) => storefrontProducts.find(item =>
    item.brand === brand && item.category === category && item.photo);
  const categoryCards = categoryOrder.map(category => {
    const product = pick(primaryBrand,category) || pick('Armadi Art',category);
    const photo = categoryPhotos.get(category) ?? product?.photo;
    const label = category === 'Мебель' ? 'Мебель для ванной' : category;
    const tile = node('a',null,'shopfrontTile');
    tile.href = catalogPagePath(category);
    tile.dataset.category = category;
    const placeholder = node('span',null,'shopfrontTilePlaceholder');
    placeholder.setAttribute('aria-hidden','true');
    if (photo) {
      const image = node('img');
      image.loading = 'lazy';
      image.alt = '';
      image.addEventListener('error',() => image.replaceWith(placeholder),{once:true});
      image.src = photo;
      tile.append(image);
    } else {
      tile.append(placeholder);
    }
    tile.append(node('span',label));
    return tile;
  });
  byId('shopfrontCategories').replaceChildren(...categoryCards);
  byId('shopfront').hidden = storefrontProducts.length === 0;
}

function catalogPageLimit(columns, pages) {
  return Math.ceil(catalogBatchSize / columns) * columns * pages;
}
function catalogPriceRange() {
  const from = byId('priceFrom');
  const to = byId('priceTo');
  const min = from.value === '' ? -Infinity : from.valueAsNumber;
  const max = to.value === '' ? Infinity : to.valueAsNumber;
  const invalid = !from.validity.valid || !to.validity.valid || min > max;
  byId('priceError').hidden = !invalid;
  from.setAttribute('aria-invalid', String(invalid));
  to.setAttribute('aria-invalid', String(invalid));
  return {min, max, invalid};
}

function updatePriceHints(products, keepVisible) {
  let lowest = Infinity;
  let highest = -Infinity;
  for (const {price} of products) {
    if (!hasCatalogPrice(price)) continue;
    const rounded = Math.round(price);
    lowest = Math.min(lowest, rounded);
    highest = Math.max(highest, rounded);
  }
  byId('customPrice').hidden = !keepVisible && lowest >= highest;
  byId('priceFrom').placeholder = Number.isFinite(lowest) ? lowest.toLocaleString('ru') : '';
  byId('priceTo').placeholder = Number.isFinite(highest) ? highest.toLocaleString('ru') : '';
}

function clearCatalogPrice() {
  resetCatalogPrice();
  catalogPages = 1;
  renderCatalog();
  (byId('customPrice').hidden ? byId('search') : byId('priceFrom')).focus({preventScroll:true});
}

function renderActiveFilters(filterPrice) {
  const filterBar = byId('activeFilters');
  const badges = [];
  for (const id of ['category','brand','collection','color','type']) {
    const field = byId(id);
    if (!field.value || field.disabled) continue;
    const label = field.selectedOptions[0].textContent;
    const badge = action(label + ' ×',() => {
      field.value = '';
      field.dispatchEvent(new Event(['color','type'].includes(id) ? 'input' : 'change'));
    },'filterChip');
    badge.setAttribute('aria-label','Снять фильтр: ' + label);
    badges.push(badge);
  }
  if (filterPrice) {
    const label = [
      byId('priceFrom').value && 'от ' + money.format(byId('priceFrom').value),
      byId('priceTo').value && 'до ' + money.format(byId('priceTo').value),
    ].filter(Boolean).join(' ');
    const badge = action(label + ' ×',clearCatalogPrice,'filterChip');
    badge.setAttribute('aria-label','Сбросить цену: ' + label);
    badges.push(badge);
  }
  filterBar.hidden = badges.length === 0;
  filterBar.replaceChildren(...badges);
  byId('filterReset').hidden = badges.length === 0 && !byId('search').value.trim() && byId('priceError').hidden;
}
function renderCatalog() {
  if (landingSelection && !productDataReady && !catalog.products.length) return;
  const query = byId('search').value.trim().toLocaleLowerCase('ru');
  const skuQuery = query.match(/^(?:артикул|арт)(?:\.\s*|\s+|\s*[:№]\s*)(?:[:№]\s*)?([^\s].*)$/)?.[1];
  const search = skuQuery ?? query;
  const selectedBrand = byId('brand').value;
  const category = byId('category').value;
  const collection = byId('collection').value;
  const fixedCollection = !search && landingSelection?.collection;
  const color = byId('color').value;
  const type = byId('type').value;
  const {min, max, invalid} = catalogPriceRange();
  const filterPrice = !invalid && (Number.isFinite(min) || Number.isFinite(max));
  const isGeneralCatalog = !filterPrice && !search && !selectedBrand && !category && !collection && !color && !type;
  const shuffleCategory = Boolean(category && !search);
  let sourceProducts = storefrontProducts;
  if (search) {
    sourceProducts = catalog.products;
  } else if (isGeneralCatalog || shuffleCategory) {
    sourceProducts = shuffledCatalogProducts;
  }
  const candidates = sourceProducts.filter(item => (
    !isCurtainHook(item) &&
    (!selectedBrand || item.brand === selectedBrand) &&
    (!category || item.category === category) &&
    (fixedCollection
      ? catalogSlug(item.collection || '') === catalogSlug(fixedCollection)
      : !collection || item.collection === collection) &&
    (!color || item.color === color) &&
    (!type || item.type === type) &&
    (skuQuery ? item.sku || (isBohemeCleaner(item) ? item.name : '') : item.name + ' ' + item.sku).toLocaleLowerCase('ru').includes(search)
  ));
  updatePriceHints(candidates,filterPrice || invalid);
  const products = filterPrice ? candidates.filter(item => {
    const price = Math.round(item.price);
    return hasCatalogPrice(item.price) && price >= min && price <= max;
  }) : candidates;
  byId('priceReset').hidden = !filterPrice || products.length > 0;
  if (!shuffleCategory) {
    const isExactSku = item => search && item.sku.toLocaleLowerCase('ru') === search ? 1 : 0;
    products.sort((a,b) => isExactSku(b) - isExactSku(a) ||
      Number(b.brand === primaryBrand) - Number(a.brand === primaryBrand));
  }
  byId('empty').hidden = !catalog.products.length || products.length > 0;
  byId('catalogTitle').textContent = landingSelection ? landingTitle : category || 'Каталог';
  const categoryPhoto = byId('catalogCategoryPhoto');
  const categoryPhotoSource = categoryPhotos.get(category);
  categoryPhoto.hidden = !categoryPhotoSource;
  if (categoryPhotoSource) categoryPhoto.src = categoryPhotoSource;
  const count = products.length.toLocaleString('ru');
  byId('catalogStatus').textContent = catalog.products.length ? 'Товаров найдено: ' + count : catalogMessage;
  const grid = byId('products');
  const visibleLimit = catalogPageLimit(catalogColumns,catalogPages);
  byId('moreProducts').hidden = products.length <= visibleLimit;
  let ordered = products;
  const sort = byId('catalogSort').value;
  if (sort) {
    const direction = sort === 'asc' ? 1 : -1;
    ordered.sort((a,b) => {
      const aHasPrice = hasCatalogPrice(a.price);
      const bHasPrice = hasCatalogPrice(b.price);
      if (!aHasPrice || !bHasPrice) return Number(bHasPrice) - Number(aHasPrice);
      return direction * (a.price - b.price);
    });
  } else if (!search && [fixedCollection,collection].some(value => value?.trim().toLowerCase() === 'glow')) {
    ordered.sort(glowSetOrder);
  } else if (filterPrice && !collection) {
    ordered = catalogOrder(products,'collection');
  } else if (!category && !search) {
    ordered = catalogOrder(products);
  }
  grid.replaceChildren(...ordered.slice(0,visibleLimit).map(productTile));
  renderActiveFilters(filterPrice);
}
function productTile(item) {
  const card = node('article', null, 'product');
  const photoLink = productLink(item,null,'productPhotoLink');
  photoLink.setAttribute('aria-label', 'Открыть карточку: ' + item.name);
  const fallback = node('div',item.category,'productVisual');
  if (item.photo) {
    const image = node('img');
    image.alt = '';
    image.loading = 'lazy';
    image.addEventListener('error', () => image.replaceWith(fallback), {once:true});
    image.src = item.photo;
    photoLink.append(image);
  } else {
    photoLink.append(fallback);
  }
  card.append(photoLink);
  const info = node('div', null, 'info');
  const bottom = node('div', null, 'productEnd');
  const add = productPurchase(item);
  if (hasCatalogPrice(item.price)) {
    add.setAttribute('aria-label', 'В корзину: ' + item.name);
    add.classList.add('tileAdd');
    add.textContent = '';
    const icon = byId('basket').querySelector('svg').cloneNode(true);
    icon.classList.add('tileAddIcon');
    add.append(node('span','В корзину','tileAddLabel'),icon);
  }
  bottom.append(node('strong',productPrice(item)),add);
  const heading = node('h3');
  heading.append(productLink(item,item.name,'productTitle'));
  info.append(node('small', [item.brand,item.color].filter(Boolean).join(' · ')),heading);
  if (item.sku) info.append(node('small','Арт. ' + item.sku,'tileSku'));
  info.append(bottom);
  card.append(info);
  return card;
}
function renderCart() {
  let count = 0;
  let total = 0;
  const rows = [];
  const byProductId = new Map(catalog.products.map(item => [item.id,item]));
  for (const [id, quantity] of cart) {
    const item = byProductId.get(id);
    if (!item || !hasCatalogPrice(item.price)) continue;
    count += quantity;
    total += item.price * quantity;
    const row = node('div', null, 'cartRow');
    const controls = node('div', null, 'qty');
    const adjust = (delta,label) => {
      const button = action(delta > 0 ? '+' : '−', () => {
        const next = quantity + delta;
        if (next > 0) cart.set(id,next);
        else cart.delete(id);
        saveCart();
        renderCart();
      }, '');
      button.setAttribute('aria-label',label + ': ' + item.name);
      return button;
    };
    controls.append(adjust(-1,'Уменьшить количество'),node('span',quantity + ' шт.'),adjust(1,'Увеличить количество'));
    row.append(node('span', item.name + ' · ' + productPrice(item)), controls);
    rows.push(row);
  }
  byId('basket').setAttribute('aria-label', count ? 'Корзина, товаров: ' + count : 'Корзина');
  byId('count').textContent = count;
  byId('count').hidden = count === 0;
  byId('cartTitle').textContent = consultation ? 'Заказать звонок' : 'Корзина';
  byId('cartItems').hidden = consultation;
  byId('total').hidden = consultation;
  byId('cartItems').replaceChildren(...rows);
  byId('total').textContent = count ? 'Итого: ' + money.format(total) : 'Корзина пока пуста.';
  byId('request').hidden = count === 0 && !consultation;
  byId('requestStatus').textContent = '';
}
byId('request').addEventListener('submit', (event) => {
  event.preventDefault();
  const fields = new FormData(event.currentTarget);
  const name = fields.get('customer').trim();
  const digits = fields.get('phone').replace(/\D/g,'');
  const status = byId('requestStatus');
  if (!name || digits.length < 10 || digits.length > 15) {
    status.textContent = 'Укажите имя и телефон с 10–15 цифрами.';
    return;
  }
  event.currentTarget.reset();
  status.textContent = 'Форма заполнена верно. Это проверка заявки. Данные менеджеру не отправлены.';
});
function openRequest(isConsultation, item = null) {
  consultation = isConsultation;
  const product = byId('requestProduct');
  product.hidden = !item;
  product.textContent = item ? [item.name,item.sku && 'арт. ' + item.sku].filter(Boolean).join(' · ') : '';
  renderCart();
  byId('cartDialog').showModal();
}
byId('basket').addEventListener('click',() => openRequest(false));
const requestDialog = byId('cartDialog');
let startedOnBackdrop = false;
function isRequestBackdrop(event) {
  const bounds = requestDialog.getBoundingClientRect();
  return event.target === requestDialog && (
    event.clientX < bounds.left || event.clientX >= bounds.right ||
    event.clientY < bounds.top || event.clientY >= bounds.bottom
  );
}
requestDialog.addEventListener('pointerdown', event => {
  startedOnBackdrop = isRequestBackdrop(event);
});
requestDialog.addEventListener('click', event => {
  if (startedOnBackdrop && isRequestBackdrop(event)) requestDialog.close();
  startedOnBackdrop = false;
});

for (const link of document.querySelectorAll('[data-consultation]')) {
  link.addEventListener('click',event => {
    event.preventDefault();
    openRequest(true);
  });
}
byId('search').addEventListener('input',() => {
  if (byId('search').value.trim()) {
    byId('category').value = '';
    if (location.hash.startsWith(catalogHash)) history.replaceState(history.state,'','#catalog');
    refreshCatalog(true,'','');
    return;
  }
  if (landingSelection) refreshCatalog(true);
  else {
    catalogPages = 1;
    renderCatalog();
  }
});
for (const id of ['color','type','priceFrom','priceTo']) byId(id).addEventListener('input',() => {
  catalogPages = 1;
  renderCatalog();
});
byId('category').addEventListener('change',() => refreshCatalog(true,''));
byId('collection').addEventListener('change',() => refreshCatalog(true));
byId('brand').addEventListener('change',() => refreshCatalog(true,''));
byId('catalogSort').addEventListener('change',() => {
  catalogPages = 1;
  renderCatalog();
});
const menuToggle = byId('mobileMenuToggle');
const siteNav = byId('siteNav');
byId('openPdfCatalogs').addEventListener('click',() => byId('pdfCatalogDialog').showModal());
menuToggle.addEventListener('click',() => {
  const open = menuToggle.getAttribute('aria-expanded') !== 'true';
  menuToggle.setAttribute('aria-expanded',String(open));
  siteNav.classList.toggle('is-open',open);
});
siteNav.addEventListener('click',event => {
  if (!event.target.closest('a')) return;
  menuToggle.setAttribute('aria-expanded','false');
  siteNav.classList.remove('is-open');
});
byId('priceReset').addEventListener('click',clearCatalogPrice);
byId('filterReset').addEventListener('click',() => {
  showSelection('');
  byId('search').focus({preventScroll:true});
});
byId('moreProducts').addEventListener('click',() => {
  catalogPages += 1;
  renderCatalog();
});
for (const id of ['allProducts','shopfrontAll']) {
  byId(id).addEventListener('click',() => showSelection(''));
}
initCatalog();
renderCart();

const productGrid = byId('products');
new ResizeObserver(() => {
  if (!productGrid.clientWidth) return;
  const columns = getComputedStyle(productGrid).gridTemplateColumns.trim().split(/\s+/).length;
  if (columns === catalogColumns) return;
  catalogColumns = columns;
  renderCatalog();
}).observe(productGrid);

const reloadStorageKey = 'storefront-reload:' + location.pathname;
let savedPage = null;
if (['reload','back_forward'].includes(performance.getEntriesByType('navigation')[0]?.type)) {
  try {
    savedPage = JSON.parse(sessionStorage.getItem(reloadStorageKey));
  } catch {}
}
const reloadPage = savedPage?.hash === location.hash ? savedPage : null;
const catalogFields = ['search','category','brand','collection','color','type','priceFrom','priceTo','catalogSort'];
const shuffleSeed = reloadPage?.shuffleSeed ?? Math.floor(Math.random() * 2 ** 32);
if (reloadPage) history.scrollRestoration = 'manual';

window.addEventListener('pagehide', () => {
  const catalogTop = byId('catalog').getBoundingClientRect().top;
  const inCatalog = !document.body.classList.contains('productRoute') &&
    catalogTop <= 0 && byId('catalog').getBoundingClientRect().bottom > 0;
  const state = {
    hash: location.hash,
    top: window.scrollY,
    catalogOffset: inCatalog ? -catalogTop : null,
    filters: Object.fromEntries(catalogFields.map(id => [id,byId(id).value])),
    catalogPages,
    catalogReturn,
    shuffleSeed: inCatalog || catalogReturn ? shuffleSeed : null,
  };
  try {
    sessionStorage.setItem(reloadStorageKey,JSON.stringify(state));
  } catch {}
});

function restoreCatalogAfterReload(state) {
  for (const id of ['search','category','priceFrom','priceTo','catalogSort']) {
    byId(id).value = state.filters[id] ?? '';
  }
  // Preserve price presets saved by earlier storefront versions.
  const legacyBounds = {low:['','9999'],mid:['10000','30000'],high:['30001','']};
  const previous = legacyBounds[state.filters.priceRange];
  if (Array.isArray(previous)) {
    [byId('priceFrom').value, byId('priceTo').value] = previous;
  }
  refreshCatalog(true,state.filters.collection,state.filters.brand);
  for (const id of ['color','type']) {
    const value = state.filters[id] ?? '';
    if ([...byId(id).options].some(option => option.value === value)) byId(id).value = value;
  }
  catalogPages = state.catalogPages || 1;
  catalogReturn = state.catalogReturn;
  renderCatalog();
}

async function loadPublishedCatalog() {
  try {
    const response = await fetch('./catalog-2026-09-11.json');
    if (!response.ok) throw new Error('Catalog unavailable');
    catalog = await response.json();
    productColorVariants = indexProductColorVariants(catalog.products);
    // Shuffle once per page load so pagination and resizing keep the same order.
    components = catalog.products.filter(componentCategory);
    storefrontProducts = catalog.products.filter(isStorefrontProduct);
    shuffledCatalogProducts = [...storefrontProducts];
    let random = shuffleSeed;
    for (let index = shuffledCatalogProducts.length - 1; index > 0; index--) {
      random = (Math.imul(1664525, random) + 1013904223) >>> 0;
      const other = Math.floor(random / 2 ** 32 * (index + 1));
      [shuffledCatalogProducts[index], shuffledCatalogProducts[other]] =
        [shuffledCatalogProducts[other], shuffledCatalogProducts[index]];
    }
    renderShopfront();
    renderCart();
  } catch {
    catalogMessage = 'Не удалось загрузить каталог. Обновите страницу.';
    if (landingSelection) return;
  }
  refreshCatalog();
}

const bannerTrack = byId('bannerTrack');
const bannerControls = byId('bannerControls');
const bannerPause = byId('bannerPause');
const bannerCount = bannerTrack.children.length;
const bannerPosition = byId('bannerPosition');
const reducedBannerMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let activeBanner = 0;
let bannerPaused = false;
let bannerTimer;

function scheduleBanner() {
  clearTimeout(bannerTimer);
  if (landingSelection || bannerPaused || reducedBannerMotion.matches || !byId('productPage').hidden || document.hidden || bannerTrack.contains(document.activeElement)) return;
  bannerTimer = setTimeout(() => moveBanner((activeBanner + 1) % bannerCount), 5000);
}
function syncBanner() {
  if (!bannerTrack.clientWidth) return;
  const index = Math.round(bannerTrack.scrollLeft / bannerTrack.clientWidth);
  if (index === activeBanner || index < 0 || index >= bannerCount) return;
  activeBanner = index;
  bannerPosition.textContent = (index + 1) + ' / ' + bannerCount;
}
function moveBanner(index) {
  bannerTrack.scrollTo({
    left: index * bannerTrack.clientWidth,
    behavior: reducedBannerMotion.matches ? 'instant' : 'smooth',
  });
  scheduleBanner();
}
function updateBannerPause() {
  const label = bannerPaused ? 'Возобновить автопрокрутку' : 'Остановить автопрокрутку';
  bannerPause.dataset.paused = String(bannerPaused);
  bannerPause.setAttribute('aria-label', label);
  bannerPause.title = label;
  scheduleBanner();
}
for (const button of bannerControls.querySelectorAll('[data-banner-step]')) {
  button.addEventListener('click', () => moveBanner((activeBanner + Number(button.dataset.bannerStep) + bannerCount) % bannerCount));
}
bannerPause.addEventListener('click', () => {
  bannerPaused = !bannerPaused;
  updateBannerPause();
});
bannerTrack.addEventListener('scroll', syncBanner, { passive: true });
bannerTrack.addEventListener('scrollend', scheduleBanner);
bannerTrack.addEventListener('touchstart', () => clearTimeout(bannerTimer), { passive: true });
bannerTrack.addEventListener('touchend', scheduleBanner, { passive: true });
bannerTrack.addEventListener('touchcancel', scheduleBanner, { passive: true });
bannerTrack.addEventListener('focusin', scheduleBanner);
bannerTrack.addEventListener('focusout', () => setTimeout(scheduleBanner, 0));
bannerTrack.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  moveBanner(event.key === 'ArrowLeft' ? 0 : 1);
});
document.addEventListener('visibilitychange', scheduleBanner);
bannerControls.hidden = false;
updateBannerPause();

document.addEventListener('click',event => {
  if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if (landingSelection || !event.target.closest('[data-home-link]')) return;
  event.preventDefault();
  catalogReturn = null;
  setCatalogSelection('','','');
  if (location.hash !== '#top') location.hash = '#top';
  window.scrollTo({top:0,behavior:'instant'});
});

window.addEventListener('hashchange', syncProductRoute);
const initialProductData = byId('initialProductData');
if (initialProductData && initialProductId) {
  try {
    const item = JSON.parse(initialProductData.textContent);
    if (item.id === initialProductId) {
      catalog = {products:[item]};
      renderCart();
    }
  } catch {
    // The full catalog is still requested below.
  }
}
syncProductRoute();
loadPublishedCatalog().then(async () => {
  if (new URLSearchParams(location.search).get('configurator') === 'zodiac') {
    const notice = byId('zodiacConfigNotice');
    const model = catalog.products.find(item => isZodiacConfiguratorModel(item) && item.sku === '132-SYS-BRB') ??
      catalog.products.find(isZodiacConfiguratorModel);
    if (!matchMedia('(min-width: 1024px)').matches) {
      notice.textContent = 'Тестовый конфигуратор открыт для экранов шириной от 1024 px. Откройте ссылку на компьютере в широком окне.';
      notice.hidden = false;
    } else if (model) {
      openZodiacConfigurator(model);
    } else {
      notice.textContent = 'Конфигуратор временно недоступен. Обновите страницу, чтобы повторить загрузку каталога.';
      notice.hidden = false;
    }
  }

  productDataReady = true;
  const restore = reloadPage && reloadPage.hash === location.hash;
  if (restore) restoreCatalogAfterReload(reloadPage);
  if (initialProductId || location.hash.startsWith(productHash) || (!restore && location.hash.startsWith(catalogHash))) syncProductRoute();
  if (!restore) return;
  await document.fonts.ready;
  window.requestAnimationFrame(() => {
    if (location.hash !== reloadPage.hash) return;
    const top = reloadPage.catalogOffset === null ? reloadPage.top :
      window.scrollY + byId('catalog').getBoundingClientRect().top + reloadPage.catalogOffset;
    window.scrollTo({top,behavior:'instant'});
    history.scrollRestoration = 'auto';
  });
});
