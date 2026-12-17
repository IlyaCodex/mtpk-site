// Пиктограммы Solar (480 Design, CC BY 4.0) из набора сайта.
const icons = {
  compare:
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M2 12C2 7.28595 2 4.92893 3.46447 3.46447C4.92893 2 7.28595 2 12 2C16.714 2 19.0711 2 20.5355 3.46447C22 4.92893 22 7.28595 22 12C22 16.714 22 19.0711 20.5355 20.5355C19.0711 22 16.714 22 12 22C7.28595 22 4.92893 22 3.46447 20.5355C2 19.0711 2 16.714 2 12Z"/><path d="M7 18V9"/><path d="M12 18V6"/><path d="M17 18V13"/></g>',
  formula:
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M17 7.82959L18.6965 9.35641C20.239 10.7447 21.0103 11.4389 21.0103 12.3296C21.0103 13.2203 20.239 13.9145 18.6965 15.3028L17 16.8296"/><path d="M13.9868 5L12 12.4149L10.0132 19.8297"/><path d="M7.00005 7.82959L5.30358 9.35641C3.76102 10.7447 2.98975 11.4389 2.98975 12.3296C2.98975 13.2203 3.76102 13.9145 5.30358 15.3028L7.00005 16.8296"/></g>',
  method:
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M3 8C3 5.17157 3 3.75736 3.87868 2.87868C4.75736 2 6.17157 2 9 2H15C17.8284 2 19.2426 2 20.1213 2.87868C21 3.75736 21 5.17157 21 8V16C21 18.8284 21 20.2426 20.1213 21.1213C19.2426 22 17.8284 22 15 22H9C6.17157 22 4.75736 22 3.87868 21.1213C3 20.2426 3 18.8284 3 16V8Z"/><path d="M8 2.5V22"/><path d="M2 12H4"/><path d="M2 16H4"/><path d="M2 8H4"/><path d="M11.5 6.5H16.5"/><path d="M11.5 10H16.5"/></g>',
  help: '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><path d="M10.125 8.875C10.125 7.83947 10.9645 7 12 7C13.0355 7 13.875 7.83947 13.875 8.875C13.875 9.56245 13.505 10.1635 12.9534 10.4899C12.478 10.7711 12 11.1977 12 11.75V13"/><path stroke-linejoin="round" d="M12 16H12.0001"/></g>',
  link: '<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M6 18L18 6M18 15V6H9"/>',
};

function coolingIcon(name: keyof typeof icons) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = icons[name];
  return svg;
}

// Схематичные виды установок для переключателя. Фотографии серий остаются в галерее.
const silhouettes = {
  tower: `
    <path fill="#9bb0ba" opacity=".23" d="M1 47l25-9 49 9-27 12z"/>
    <path fill="#405766" d="M6 44l22-7 42 7-21 11-43-8z"/>
    <path fill="#5f7582" d="M26 14l22 4v34l-22-5z"/>
    <path fill="#afbec6" d="M48 18l21-6v31l-21 9z"/>
    <path fill="#8098a6" d="M26 23l22 5v21l-22-5z"/>
    <path fill="#8ccb68" d="M5 10l22-7 42 8-21 8z"/>
    <path fill="#5eac44" d="M5 10l43 9v17L26 31V17L5 13z"/>
    <path fill="#3c862f" d="M48 19l21-8v16l-21 9z"/>
    <path stroke="#d7f0bc" d="M6 11l42 9 20-8"/>
    <g fill="#405766" stroke="#d5dde2" stroke-width="2">
      <ellipse cx="27" cy="8" rx="8" ry="3"/>
      <ellipse cx="47" cy="12" rx="8" ry="3"/>
    </g>
    <path stroke="#344958" stroke-width="2.8" d="M7 13v31m16-27v30m23-12v16m22-24v16"/>
    <path stroke="#b5c5ce" stroke-width="4" d="M13 16v8l5 3v15m-4-10h8"/>
    <path fill="#80c15a" d="M5 10l21 5v11L5 21z"/>
    <path fill="#18567c" d="M8 40l6-3 10 2v6l-7 3-9-2z"/>
    <circle cx="10" cy="43" r="4" fill="#287199"/><circle cx="10" cy="43" r="2.4" fill="#154768"/>
    <path stroke="#607988" d="M28 34l16 3m-16 0 16 3m-16 0 16 3"/>`,
  chiller: `
    <path fill="#9bb0ba" opacity=".25" d="M5 46l23-9 43 9-27 12z"/>
    <path fill="#334e60" d="M13 40l30 7 19-8v6l-19 10-30-7z"/>
    <path fill="#ecf1f3" stroke="#97aeb9" d="M10 10l20-7 34 7-20 8z"/>
    <path fill="#d0dce2" stroke="#819daa" d="M10 10l34 8v34l-34-8z"/>
    <path fill="#90a6b3" stroke="#718a98" d="M44 18l20-8v33l-20 9z"/>
    <path fill="#f2f6f7" d="M12 12l18 4v30l-18-4z"/>
    <path stroke="#849ba8" d="M31 16v32m2-27 8 2m-8 1 8 2m-8 1 8 2m-8 1 8 2m-8 1 8 2m-8 1 8 2m-8 1 8 2m-8 1 8 2"/>
    <path fill="#355266" d="M15 22l12 3v7l-12-3z"/><path fill="#79c98b" d="M17 24l7 1.6v3L17 27z"/>
    <path stroke="#607b8b" stroke-width="1.6" d="M16 17h1m3 1h1m3 1h1m-10 18 12 3m-12 0 12 3"/>
    <path fill="#536e80" d="M47 21l14-6v24l-14 7z"/>
    <path stroke="#a9bec8" stroke-width="1.4" d="M48 24l12-5m-12 9 12-5m-12 9 12-5m-12 9 12-5m-12 9 12-5"/>
    <ellipse cx="37" cy="10" rx="11" ry="3.6" fill="#607b89" stroke="#a5b7c1" stroke-width="1.6"/>`,
};

/** Сохраняем поля, ссылки и тексты из блока в базе. Переносим узлы один раз, до первого расчёта. */
export function arrangeCooling(host: HTMLElement) {
  const get = (s: string) => host.querySelector<HTMLElement>(s)!;
  const div = (cls: string) => {
    const el = document.createElement('div');
    el.className = cls;
    return el;
  };
  const fold = (cls: string, title: string, ...body: HTMLElement[]) => {
    const details = document.createElement('details');
    details.className = cls;
    const summary = document.createElement('summary');
    summary.textContent = title;
    details.append(summary, ...body);
    return details;
  };

  get('#initial').textContent = 'Параметры охлаждения';
  get('#reset').replaceChildren(get('#reset svg'), 'Сбросить');
  get('.settings>.split').after(get('#equipment'), get('#modes'));
  for (const [kind, illustration] of Object.entries(silhouettes)) {
    const button = get('[data-equipment="' + kind + '"]');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 76 60');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = illustration;
    button.querySelector('img')!.replaceWith(svg);
  }

  const help = fold('field-help', 'Как заполнить', get('#lead'), get('#modeHint'), get('#conditionsInfo'), get('#simpleHelp'));
  help.querySelector('summary')!.prepend(coolingIcon('help'));
  const options = div('settings-options');
  options.append(get('#engineering'), help);
  get('#technical').before(options);
  get('.toolbar').remove();

  const product = div('cooling-product');
  get('#result').append(product);
  product.append(get('#picked'), get('#fig'));
  get('#facts').after(get('#cardPrompt'));
  get('#cardPrompt').replaceChildren('Карточка модели', coolingIcon('link'));
  get('#pickModel').parentElement!.replaceWith(get('#pickModel'));
  const temperatures = div('temperatures');
  temperatures.append(get('#fig .warm'), get('#fig .cool'), div('temperature-drop'));
  get('#fig figcaption').remove();
  get('#primary').setAttribute('aria-live', 'polite');
  get('#primary p').id = 'explanation';
  get('#math').prepend(get('#explanation'));
  get('#primary').append(div('load-detail'), temperatures);
  const guidance = fold('guidance', '', get('#pickNote'));
  product.after(guidance, get('#average'), get('#electric'));
  get('#board').append(get('#single'));

  const tools = get('#modelTools');
  const method = fold('method-guide', 'Методика и примеры', get('#method'));
  tools.append(get('#breakdown'), method, get('#loadProject'));
  get('#loadProject').replaceChildren(get('#loadProject svg'), 'Загрузить проект');
  get('#workbench').append(tools);
  get('.strip').remove();
  get('#comparison>summary').replaceChildren(coolingIcon('compare'), document.createElement('span'));
  get('#breakdown>summary').prepend(coolingIcon('formula'));
  method.querySelector('summary')!.prepend(coolingIcon('method'));
  for (const item of tools.querySelectorAll(':scope > details')) item.setAttribute('name', 'cooling-tools');
}
