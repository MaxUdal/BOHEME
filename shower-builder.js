import unoMixerModels from './uno-mixer-models.js?v=1';
import {finishes,mountZodiacViewer} from './zodiac-viewer.js?v=40';

const steps = [
  {id:'color',label:'Цвет'},
  {id:'upper',label:'Верхний душ'},
  {id:'hand',label:'Ручная лейка'},
  {id:'spout',label:'Излив'},
  {id:'mixer',label:'Смеситель'},
];

function element(tag,text,className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function finishOf(item) {
  const code = item.color?.trim().match(/^([A-Z]+)(?=\s|$)/i)?.[1]?.toUpperCase();
  return Object.hasOwn(finishes,code) ? code : null;
}

const groups = {
  upper:[
    {label:'Из стены',kits:['419','419-2','421-TOP','422-TOP','423-TOP','427-TOP']},
    {label:'Потолочный',kits:['428','429','430','629-QUBIC-SET','629-UNO-SET']},
  ],
  hand:[
    {label:'К стене',mount:'wall',kits:['422-SET','423-SET','427-SET']},
    {label:'На штанге',mount:'rail',kits:['422-SET','423-SET','427-SET']},
  ],
  spout:[{kits:['625','625-2','625-30']}],
  mixer:[
    {label:'Zodiac SYS',kits:['130-SYS','131-SYS','132-SYS','133-SYS']},
    {label:'Обычные',kits:['154','135-2','135-3','124-3','124-4','124-5','154-4','154-5','627',
      '624-2 + 627','624-3 + 627','624-4 + 627']},
    {label:'Термостатические',kits:['134-2','134-3','124-T-3','124-T-4','124-T-5','627-T-CTRL + 627-T',
      '624-2 + 627-T-CTRL + 627-T','624-3 + 627-T-CTRL + 627-T','624-4 + 627-T-CTRL + 627-T']},
  ],
};

const upperModes = new Map([['419-2',2],['428',2],['429',3],['430',3]]);
const documentedSpouts = new Set(['625','625-2']);
const compatibility = new Map([
  ...['134-3','135-3','124-3','124-T-3','130-SYS','131-SYS','132-SYS','133-SYS']
    .map(kit => [kit,{2:{spout:false}}]),
  ...['124-4','124-T-4'].map(kit => [kit,{2:{spout:true,cap:true},3:{spout:false}}]),
  ['124-5',{2:{spout:true,cap:true},3:{spout:true}}],
  ['124-T-5',{3:{spout:true}}],
]);

const mixerPositions = new Map([
  ...['154-4','154-5','627','627-T-CTRL + 627-T'].map(kit => [kit,1]),
  ...['154','134-2','135-2'].map(kit => [kit,2]),
  ...['134-3','135-3','130-SYS','131-SYS','132-SYS','133-SYS'].map(kit => [kit,3]),
]);

function componentPositions({upper,hand,spout}) {
  return (upper ? upperModes.get(upper.kit) ?? 1 : 0) + Number(Boolean(hand)) + Number(Boolean(spout));
}

function connectionFor(selection) {
  const {mixer,upper,hand,spout} = selection;
  if (!mixer) return {};
  const kit = mixer.kit;
  const positions = componentPositions(selection);
  const capacity = mixerPositions.get(kit) ?? Number(kit.match(/^(?:124(?:-T)?|624)-([2-5])(?:$| \+)/)?.[1]);
  const sys = /^13[0-3]-SYS$/.test(kit);
  const mode = upperModes.get(upper?.kit);
  const rules = compatibility.get(kit);
  const rule = rules?.[mode];
  const cap = Boolean(rule?.cap && spout && hand);
  const builtIn = sys ? 1 : kit === '154' ? 2 : 0;
  const unused = Number(cap && kit === '124-5');
  if (!positions || positions + builtIn + unused !== capacity ||
      (sys && hand) || (mode && rules && !rule) ||
      (spout && rule && (!rule.spout || !documentedSpouts.has(spout.kit)))) {
    return {blocked:true};
  }
  return {cap,confirmed:Boolean(rule)};
}

function modelOf(item,code) {
  return item.sku.trim().toUpperCase().replace(new RegExp('-'+code+'(?:\\.\\d+)?$'),'')
    .replace(/^(624|625)\/([234])$/,'$1-$2');
}

function indexParts(products) {
  const colors = new Map();
  for (const item of products) {
    if (item.brand !== 'Boheme' || !item.sku) continue;
    const code = finishOf(item);
    if (!code) continue;
    const model = modelOf(item,code);
    if (!Object.values(groups).some(sections => sections.some(section =>
      section.kits.some(kit => kit.split(' + ').includes(model))))) continue;
    if (!colors.has(code)) colors.set(code,{code,label:item.color,models:new Map()});
    const index = colors.get(code).models;
    if (!index.has(model)) index.set(model,[]);
    index.get(model).push(item);
  }
  return [...colors.values()];
}

function resolveOptions(kit,color,mount) {
  const models = kit.split(' + ');
  const choices = models.map(model => color.models.get(model) || []);
  const items = choices.map(list => list[0]);
  if (items.some(item => !item)) return [];
  // A single model can have several catalog variants of the same finish.
  return models.length === 1 ? choices[0].map(item => ({items:[item],color,mount,kit})) :
    [{items,color,mount,kit}];
}

function recolorChoice(choice,color) {
  const items = choice.items.map(item => {
    const model = modelOf(item,choice.color.code);
    const candidates = color.models.get(model) ?? [];
    const suffix = item.sku.trim().match(/\.\d+$/)?.[0] ?? '';
    return candidates.find(candidate => (candidate.sku.trim().match(/\.\d+$/)?.[0] ?? '') === suffix);
  });
  return items.every(Boolean) ? {...choice,color,items} : null;
}

const currency = new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:0});
const hasPrice = item => Number.isFinite(item.price) && item.price > 0 && Math.round(item.price) !== 1;
const price = item => hasPrice(item) ? currency.format(item.price) + ' / шт.' : 'Цена по запросу';

function productPhoto(item) {
  const frame = element('span',null,'showerPartPhoto');
  const fallback = element('span','Нет фото');
  fallback.hidden = Boolean(item.photo);
  frame.append(fallback);
  if (item.photo) {
    const img = element('img');
    img.alt = '';
    img.loading = 'lazy';
    img.addEventListener('error',() => {
      img.remove();
      fallback.hidden = false;
    },{once:true});
    img.src = item.photo;
    frame.append(img);
  }
  return frame;
}

function runBuilder(colors) {
  const container = document.getElementById('showerSteps');
  const result = document.getElementById('showerResult');
  const list = document.getElementById('showerSelection');
  const selectionPanel = document.getElementById('showerSelectionPanel');
  const offerButton = document.getElementById('showerOfferButton');
  const offerStatus = document.getElementById('showerOfferStatus');
  let offerBusy = false;
  const sceneHost = document.getElementById('showerScene');
  let viewer;
  let color;
  let active = 'color';
  let colorMessage = '';
  const selected = {};

  function chosenItems() {
    return Object.values(selected).flatMap(choice => choice.items);
  }

  const bundledParts = {
    spout: /\+\s*излив(?![\p{L}\p{N}])/iu,
    hand: /\+\s*шланг(?![\p{L}\p{N}])/iu,
  };

  function mixerIncludes(step) {
    return selected.mixer?.items.some(item => bundledParts[step]?.test(item.name));
  }

  function updatePreview() {
    const positions = componentPositions(selected);
    const all = chosenItems();
    selectionPanel.hidden = all.length === 0;
    list.replaceChildren(...all.map(item => {
      const row = element('li');
      const link = element('a',item.name);
      link.href = (document.body.hasAttribute('data-product-pages') && catalogProductPath(item)) || './#product=' + encodeURIComponent(item.id);
      row.append(productPhoto(item),link,element('small','Арт. ' + item.sku),
        element('strong',price(item),'showerSelectionPrice'));
      return row;
    }));
    viewer?.update({mixerModel:selected.mixer?.kit,upperModel:selected.upper?.kit,
      handModel:selected.hand?.kit,handMount:selected.hand?.mount,
      spoutModel:selected.spout?.kit,finishCode:color?.code || 'CR',
      bundledHand:mixerIncludes('hand'),bundledSpout:mixerIncludes('spout')});
    const connection = connectionFor(selected);
    const state = !positions ? '' :
      !selected.mixer ? 'Требуемое число позиций: ' + positions + '. Выберите смеситель.' :
      connection.cap ? 'Для этого сочетания нужна заглушка на выход «Туман».' :
      'Состав комплекта собран.';
    const total = all.length && all.every(hasPrice) ?
      'Стоимость выбранных товаров — ' + currency.format(all.reduce((sum,item) => sum + item.price,0)) + '.' : '';
    result.textContent = [state,total].filter(Boolean).join(' ');
    result.hidden = !result.textContent;
    offerButton.hidden = !viewer || !selected.mixer;
    offerButton.disabled = offerBusy;
    if (positions && selected.mixer) {
      result.append(element('strong','Перед заказом уточните совместимость комплекта','showerOrderNotice'));
    }
  }

  function focusStep(step) {
    const button = container.querySelector('[data-step="' + step + '"]');
    if (!button) return;
    button.focus({preventScroll:true});
    const {top,bottom} = button.getBoundingClientRect();
    if (top < 12 || bottom > window.innerHeight) {
      window.scrollBy(0,top-12);
    }
  }

  function choose(step,choice) {
    colorMessage = '';
    if (step === 'color') {
      const updated = {};
      const missing = [];
      for (const [key,current] of Object.entries(selected)) {
        const replacement = recolorChoice(current,choice);
        if (replacement) updated[key] = replacement;
        else missing.push(current.items.map(item => item.sku).join(' + '));
      }
      if (missing.length) {
        colorMessage = 'В отделке «' + choice.label + '» недоступны выбранные позиции: ' + missing.join(', ') + '.';
      } else if (connectionFor(updated).blocked) {
        colorMessage = 'В отделке «' + choice.label + '» нет совместимого варианта выбранного комплекта.';
      } else {
        Object.assign(selected,updated);
        color = choice;
      }
    } else if (choice) {
      color = choice.color;
      selected[step] = choice;
    } else {
      delete selected[step];
    }
    if (connectionFor(selected).blocked) delete selected.mixer;
    render();
    focusStep(step);
  }

  function cardForChoice(step,choice,kit) {
    const card = element('button',null,'showerPart');
    card.type = 'button';
    const current = selected[step];
    const compactHand = step === 'hand';
    if (compactHand) card.className += ' showerHandCard';
    const duplicate = choice?.items.some(item => Object.entries(selected).some(([key,selectedChoice]) =>
      key !== step && selectedChoice.items.some(product => product.id === item.id)));
    card.disabled = !choice || Boolean(duplicate);
    card.setAttribute('aria-pressed',String(Boolean(current && choice && current.kit === choice.kit &&
      current.mount === choice.mount && current.items[0].id === choice.items[0].id)));
    if (choice) {
      const photos = choice.items.length > 1 ? element('span',null,'showerKitPhotos') : card;
      for (const item of choice.items) {
        const photo = productPhoto(item);
        if (compactHand && choice.mount === 'rail' && item.photo) {
          photo.className += ' showerHandRail';
        }
        photos.append(photo);
      }
      if (photos !== card) card.append(photos);
      const caption = choice.items.length === 1 ? choice.items[0].sku : kit;
      card.append(element('strong',caption));
      const description = choice.items.map(item => item.name).join(' + ');
      if (compactHand) card.title = description;
      else card.append(element('small',description));
      if (!color) card.append(element('small',choice.color.label));
      if (duplicate) card.append(element('small','Уже выбрано в другой группе'));
      else {
        const cost = choice.items.length === 1 ? price(choice.items[0]) :
          choice.items.every(hasPrice) ? currency.format(choice.items.reduce((sum,item) => sum + item.price,0)) :
          'Цена по запросу';
        card.append(element('strong',cost,'showerPartPrice'));
      }
      card.addEventListener('click',() => choose(step,choice));
    } else {
      const message = 'Артикул недоступен в этой отделке или отсутствует в каталоге';
      if (compactHand) {
        card.title = message;
        card.append(element('span','—','showerHandPlaceholder'),element('strong',kit),element('small','Недоступно'));
      } else card.append(element('strong',kit),element('small',message));
    }
    return card;
  }

  function render() {
    const mixerAvailable = Boolean(selected.mixer || selected.upper || selected.hand || selected.spout);
    if (!mixerAvailable && active === 'mixer') active = null;
    const visibleSteps = steps.filter(step => !mixerIncludes(step.id));
    container.replaceChildren(...visibleSteps.map(step => {
      const section = element('section',null,'showerStep');
      const heading = element('h3');
      const choice = selected[step.id];
      const value = step.id === 'color' ? color?.label : choice?.items.map(item => item.sku).join(' + ');
      const button = element('button',step.label + (value ? ' · ' + value : ''),'showerStepToggle');
      button.type = 'button';
      button.dataset.step = step.id;
      button.disabled = step.id === 'mixer' && !mixerAvailable;
      if (button.disabled) button.title = 'Сначала выберите верхний душ, ручную лейку или излив.';
      button.setAttribute('aria-expanded',String(step.id === active));
      button.addEventListener('click',() => {
        active = active === step.id ? null : step.id;
        render();
        focusStep(step.id);
      });
      heading.append(button);
      section.append(heading);
      if (step.id !== active) return section;
      if (step.id === 'color') {
        if (colorMessage) {
          const message = element('p',colorMessage,'showerBuilderResult');
          message.setAttribute('role','status');
          section.append(message);
        }
        const cards = element('div',null,'showerPartGrid');
        for (const item of colors) {
          const card = element('button',null,'showerPart');
          card.type = 'button';
          card.setAttribute('aria-pressed',String(color === item));
          const swatch = element('span',null,'showerSwatch');
          swatch.dataset.finish = item.code;
          swatch.style.setProperty('--swatch-color','#' + finishes[item.code].toString(16).padStart(6,'0'));
          card.append(swatch,element('strong',item.label));
          card.addEventListener('click',() => choose('color',item));
          cards.append(card);
        }
        section.append(cards);
        return section;
      }
      let matchingMixers = 0;
      for (const group of groups[step.id]) {
        const cards = element('div',null,step.id === 'hand' ? 'showerPartGrid showerHandGrid' : 'showerPartGrid');
        for (const kit of group.kits) {
          const choices = (color ? [color] : colors).flatMap(variant => resolveOptions(kit,variant,group.mount));
          if (step.id === 'mixer') {
            for (const option of choices) {
              if (connectionFor({...selected,mixer:option}).blocked) continue;
              cards.append(cardForChoice(step.id,option,kit));
              matchingMixers++;
            }
          } else if (!choices.length) cards.append(cardForChoice(step.id,null,kit));
          else for (const option of choices) cards.append(cardForChoice(step.id,option,kit));
        }
        if (step.id === 'mixer' && !cards.childElementCount) continue;
        if (group.label) section.append(element('h4',group.label));
        section.append(cards);
      }
      if (choice) {
        const clear = element('button','Сбросить выбор','outline showerStepSkip');
        clear.type = 'button';
        clear.addEventListener('click',() => choose(step.id,null));
        section.append(clear);
      }
      if (step.id === 'mixer' && !matchingMixers) {
        section.append(element('p','Для выбранного комплекта в этой отделке подходящих смесителей нет.'));
      }
      if (step.id === 'hand') section.append(element('p','Шланг для лейки: металл. Штанга показана на схеме монтажа.'));
      return section;
    }));
    updatePreview();
  }

  try { viewer = mountZodiacViewer(sceneHost,{builder:true,unoMixerModels,actions:document.getElementById('showerSceneActions')}); }
  catch { sceneHost.replaceChildren(element('p','3D недоступно в этом браузере. Фото выбранных товаров появятся ниже.')); }
  offerButton.addEventListener('click',async () => {
    if (offerBusy || !viewer || !selected.mixer) return;
    offerBusy = true;
    offerButton.disabled = true;
    offerStatus.textContent = '';
    try {
      const image = viewer.capture();
      const products = chosenItems();
      const items = products.map(item => ({
        sku:item.sku,
        name:item.name,
        price:price(item),
        availability:item.inStock ? 'В наличии' :
          item.expectedStock ? 'Ожидается ' + item.expectedStock : 'Уточняйте наличие',
      }));
      const finish = color?.label;
      const total = products.every(hasPrice) ?
        'Итого — ' + currency.format(products.reduce((sum,item) => sum + item.price,0)) :
        'Итоговая стоимость — по запросу';
      const note = connectionFor(selected).cap ?
        'Для этого сочетания нужна заглушка на выход «Туман». Перед заказом уточните совместимость комплекта.' :
        'Перед заказом уточните совместимость комплекта.';
      const {makeShowerOffer} = await import('./shower-offer.js?v=5');
      const url = URL.createObjectURL(await makeShowerOffer({image,items,finish,total,note}));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Коммерческое предложение.pdf';
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url),30_000);
    } catch {
      offerStatus.textContent = 'Не удалось создать PDF. Попробуйте ещё раз.';
    } finally {
      offerBusy = false;
      offerButton.disabled = false;
    }
  });
  const wallFinish = document.getElementById('showerWallFinish');
  const wallStatus = document.getElementById('showerWallStatus');
  wallFinish.disabled = !viewer;
  wallFinish.addEventListener('change',async () => {
    const choice = wallFinish.value;
    wallStatus.textContent = '';
    try {
      await viewer.setWallFinish(choice);
    } catch {
      if (wallFinish.value === choice) {
        wallFinish.value = '';
        await viewer.setWallFinish('');
        wallStatus.textContent = 'Не удалось загрузить текстуру. Попробуйте выбрать её ещё раз.';
      }
    }
  });
  render();
}

const load = document.getElementById('showerLoad');
try {
  const response = await fetch('./catalog-2026-09-11.json');
  if (!response.ok) throw new Error('catalog unavailable');
  const colors = indexParts((await response.json()).products);
  if (!colors.length) throw new Error('no eligible products');
  document.getElementById('showerLayout').hidden = false;
  load.hidden = true;
  runBuilder(colors);
} catch {
  document.getElementById('showerLayout').hidden = true;
  load.hidden = false;
  load.textContent = 'Не удалось открыть каталог. Обновите страницу и попробуйте ещё раз.';
}
