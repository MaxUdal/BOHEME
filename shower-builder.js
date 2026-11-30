import {finishes,mountZodiacViewer} from './zodiac-viewer.js?v=9';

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

function connectionFor({mixer,upper,spout}) {
  const rules = compatibility.get(mixer?.kit);
  const mode = upperModes.get(upper?.kit);
  const rule = rules?.[mode];
  if (!mixer) return {};
  if (mode && !rule) return {blocked:true};
  if (spout && rules && !(mode ? rule.spout : Object.values(rules).some(row => row.spout))) {
    return {blocked:true};
  }
  if (mode && spout && !documentedSpouts.has(spout.kit)) return {blocked:true};
  return {cap:Boolean(rule?.cap),confirmed:Boolean(rule)};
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

const currency = new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:0});
const hasPrice = item => Number.isFinite(item.price) && item.price > 0 && Math.round(item.price) !== 1;
const price = item => hasPrice(item) ? currency.format(item.price) + ' / шт.' : 'Цена по запросу';

function productPhoto(item) {
  const frame = element('span',null,'showerPartPhoto');
  frame.append(element('span','Нет фото'));
  if (item.photo) {
    const img = element('img');
    img.src = item.photo;
    img.alt = '';
    img.loading = 'lazy';
    img.addEventListener('error',() => img.remove(),{once:true});
    frame.append(img);
  }
  return frame;
}

function runBuilder(colors) {
  const container = document.getElementById('showerSteps');
  const result = document.getElementById('showerResult');
  const list = document.getElementById('showerSelection');
  const sceneHost = document.getElementById('showerScene');
  let viewer;
  let color;
  let active = 'color';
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
    const parts = selected.upper || selected.hand || selected.spout || mixerIncludes('spout');
    const all = chosenItems();
    list.replaceChildren(...all.map(item => {
      const row = element('li');
      const link = element('a',item.name);
      link.href = './#product=' + encodeURIComponent(item.id);
      row.append(productPhoto(item),link,element('small','Арт. ' + item.sku));
      return row;
    }));
    viewer?.update({mixerModel:selected.mixer?.kit,upperModel:selected.upper?.kit,
      handModel:selected.hand?.kit,handMount:selected.hand?.mount,
      spoutModel:selected.spout?.kit,finishCode:color?.code || 'CR'});
    const missingPart = mixerIncludes('hand') ? 'Выберите верхний душ или излив.' :
      'Выберите верхний душ, ручную лейку или излив.';
    const connection = connectionFor(selected);
    const state = !parts ? missingPart :
      !selected.mixer ? 'Добавьте смеситель, чтобы собрать комплект.' :
      connection.cap ? 'Для этого сочетания нужна заглушка на выход «Туман». Проверьте её наличие перед заказом.' :
      connection.confirmed ? 'Выбранное подключение соответствует таблице совместимости.' :
      'Состав комплекта собран. Совместимость по подключению нужно уточнить перед заказом.';
    result.textContent = state + (all.length && all.every(hasPrice) ?
      ' Стоимость выбранных товаров — ' + currency.format(all.reduce((sum,item) => sum + item.price,0)) + '.' : '');
  }

  function choose(step,choice) {
    if (step === 'color') {
      if (color && color !== choice) for (const key of Object.keys(selected)) delete selected[key];
      color = choice;
    } else if (choice) {
      color = choice.color;
      selected[step] = choice;
    } else {
      delete selected[step];
    }
    for (const part of Object.keys(bundledParts)) {
      if (mixerIncludes(part)) delete selected[part];
    }
    render();
    container.querySelector('[data-step="' + step + '"]')?.focus({preventScroll:true});
  }

  function cardForChoice(step,choice,kit) {
    const card = element('button',null,'showerPart');
    card.type = 'button';
    const current = selected[step];
    const duplicate = choice?.items.some(item => Object.entries(selected).some(([key,selectedChoice]) =>
      key !== step && selectedChoice.items.some(product => product.id === item.id)));
    const next = {...selected,[step]:choice};
    if (step === 'mixer') {
      for (const part of Object.keys(bundledParts)) {
        if (choice?.items.some(item => bundledParts[part].test(item.name))) delete next[part];
      }
    }
    const blocked = choice && connectionFor(next).blocked;
    card.disabled = !choice || Boolean(duplicate || blocked);
    card.setAttribute('aria-pressed',String(Boolean(current && choice && current.kit === choice.kit &&
      current.mount === choice.mount && current.items[0].id === choice.items[0].id)));
    if (choice) {
      for (const item of choice.items) card.append(productPhoto(item));
      const caption = choice.items.length === 1 ? choice.items[0].sku : kit;
      card.append(element('strong',caption));
      card.append(element('small',choice.items.map(item => item.name).join(' + ')));
      if (!color) card.append(element('small',choice.color.label));
      if (duplicate) card.append(element('small','Уже выбрано в другой группе'));
      else if (blocked) card.append(element('small','С выбранными деталями нет сочетания в таблице'));
      else if (choice.items.length === 1) card.append(element('small',price(choice.items[0])));
      card.addEventListener('click',() => choose(step,choice));
    } else {
      card.append(element('strong',kit),element('small','Артикул недоступен в этой отделке или отсутствует в каталоге'));
    }
    return card;
  }

  function render() {
    const visibleSteps = steps.filter(step => !mixerIncludes(step.id));
    container.replaceChildren(...visibleSteps.map(step => {
      const section = element('section',null,'showerStep');
      const heading = element('h3');
      const choice = selected[step.id];
      const value = step.id === 'color' ? color?.label : choice?.items.map(item => item.sku).join(' + ');
      const button = element('button',step.label + (value ? ' · ' + value : ''),'showerStepToggle');
      button.type = 'button';
      button.dataset.step = step.id;
      button.setAttribute('aria-expanded',String(step.id === active));
      button.addEventListener('click',() => {
        active = active === step.id ? null : step.id;
        render();
        container.querySelector('[data-step="' + step.id + '"]')?.focus({preventScroll:true});
      });
      heading.append(button);
      section.append(heading);
      if (step.id !== active) return section;
      if (step.id === 'color') {
        const cards = element('div',null,'showerPartGrid');
        for (const item of colors) {
          const card = element('button',null,'showerPart');
          card.type = 'button';
          card.setAttribute('aria-pressed',String(color === item));
          const swatch = element('span',null,'showerSwatch');
          swatch.style.backgroundColor = '#' + finishes[item.code].toString(16).padStart(6,'0');
          card.append(swatch,element('strong',item.label));
          card.addEventListener('click',() => choose('color',item));
          cards.append(card);
        }
        section.append(cards);
        return section;
      }
      for (const group of groups[step.id]) {
        if (group.label) section.append(element('h4',group.label));
        const cards = element('div',null,'showerPartGrid');
        for (const kit of group.kits) {
          const choices = (color ? [color] : colors).flatMap(variant => resolveOptions(kit,variant,group.mount));
          if (!choices.length) cards.append(cardForChoice(step.id,null,kit));
          else for (const option of choices) cards.append(cardForChoice(step.id,option,kit));
        }
        const clear = element('button','Нет','showerPart');
        clear.type = 'button';
        clear.setAttribute('aria-pressed',String(!choice));
        clear.addEventListener('click',() => choose(step.id,null));
        cards.append(clear);
        section.append(cards);
      }
      if (step.id === 'hand') section.append(element('p','Шланг для лейки — металл. Штанга показана как вариант установки.'));
      return section;
    }));
    updatePreview();
  }

  try { viewer = mountZodiacViewer(sceneHost,{builder:true}); }
  catch { sceneHost.replaceChildren(element('p','3D недоступно в этом браузере. Фото выбранных товаров появятся ниже.')); }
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
