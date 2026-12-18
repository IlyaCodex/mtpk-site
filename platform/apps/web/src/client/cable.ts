/** В файл попадают только разметка калькулятора, его стили, модуль и выбранные параметры. */
import { Cable } from '@mtpk/content-kit/cable';
import { calculationCounter } from './calculation-counter';
declare const __CABLE_SCRIPT__: string;
declare const __CABLE_SHEET__: string;

type Control = HTMLInputElement & {
  add(option: HTMLOptionElement): void;
  open: boolean;
  hiddenPassport: Record<string, string>;
  linked: boolean;
  rho: HTMLInputElement;
  alpha: HTMLInputElement;
  params: HTMLDivElement;
};
export function initCable(host: HTMLElement) {
  const recordCalculation = calculationCounter(host, 'cable');
  const $ = (id: string) => host.querySelector<Control>('#' + id)!;
  const all = (s: string, root: ParentNode = host) => [...root.querySelectorAll<Control>(s)];
  const put = (id: string, value: any) => {
    $(id).textContent = value;
  };
  const show = (id: string, on: any) => {
    $(id).hidden = !on;
  };
  const output = (id: string, value: any) => {
    put(id, value);
    show(id, !!value);
  };
  const el = <T extends keyof HTMLElementTagNameMap>(tag: T, txt?: unknown, cls?: string) => {
    const e = document.createElement(tag);
    if (txt != null) e.textContent = String(txt);
    if (cls) e.className = cls;
    return e;
  };
  const selected = (name: string) => host.querySelector<Control>('input[name="' + name + '"]:checked')!.value;
  const assignRadio = (name: string, v: any) => all('input[name="' + name + '"]').forEach((e) => (e.checked = e.value === v));
  const pristine = host.cloneNode(true) as HTMLElement;
  if (host.closest('[data-tool-panel]')) {
    const title = pristine.querySelector('.calc__tool-title');
    if (title) {
      const h1 = document.createElement('h1');
      h1.textContent = title.textContent;
      title.replaceWith(h1);
    }
    for (const link of host.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) {
      link.addEventListener('click', (event) => {
        const target = host.querySelector(link.hash);
        if (!target) return;
        event.preventDefault();
        target.scrollIntoView({ block: 'start' });
      });
    }
  }
  const saved = JSON.parse(document.getElementById('snapshot')?.textContent || 'null');
  const example = {
    engineering: false,
    kind: 'tri',
    mat: 'cu',
    method: 'rho',
    parallel: '1',
    xBasis: 'group',
    u: '400',
    i: '63',
    l: '75',
    s: '16',
    t: '20',
    r: '',
    cos: '1',
    x: '',
    h: '',
    rate: '',
    rows: [
      { s: '10', mat: 'cu' },
      { s: '25', mat: 'cu' },
    ],
  };
  let engineering = false,
    latest: any = null;
  const formatters: Record<string, Intl.NumberFormat> = {};
  function num(number: any, places = 3) {
    const n = Math.abs(number);
    if (!n) return '0';
    if (n >= 1e8 || n < 0.00001) return number.toExponential(3).replace('.', ',').replace('e+', 'e');
    const decimals = Math.max(places, 2 - Math.floor(Math.log10(n)));
    const key = Math.min(10, decimals);
    if (!formatters[key]) formatters[key] = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: key });
    return formatters[key].format(Number(number.toPrecision(14)));
  }
  function exact(n: any) {
    return String(n).replace('.', ',');
  }
  function unit(n: any, suffix: string, places = 3) {
    return num(n, places) + '\u00a0' + suffix;
  }
  function delta(n: any) {
    return n === 0 ? '0' : (n > 0 ? '+' : '−') + num(Math.abs(n), 2);
  }
  const materialName = (m: any) => m.name + (m.grade ? ' ' + m.grade : '');
  const mName = (p: any) => materialName(Cable.metal[p.mat]);
  const shortName = (p: any) => (p.mat === 'inox' ? 'Сталь AISI 304' : mName(p));
  const isCustom = (k: any) => k === 'custom';
  const directMetal = (k: any) => basicMetal(k) || isCustom(k);
  const coefficient = (m: any) => (m.alpha == null ? '—' : m.grade === 'AISI 304' ? num(m.alpha, 8) : exact(m.alpha));
  const propertyText = (m: any) =>
    'ρ при 20 °C = ' +
    exact(m.rho) +
    ' Ом·мм²/м' +
    (m.alpha == null ? '' : ', α ' + (m.grade === 'AISI 304' ? '≈ ' : '= ') + coefficient(m) + ' 1/°C') +
    '.';
  const cName = (p: any) => Cable.circuits[p.kind as keyof typeof Cable.circuits].name;
  const rType = (p: any) =>
    p.method === 'ref' ? 'Паспортное R при 20 °C' : p.method === 'hot' ? 'Паспортное R при температуре жилы' : 'По материалу и сечению';
  const assumedX = (p: any) => p.ac && p.x == null;
  const basicMetal = (k: any) => k === 'cu' || k === 'al';
  for (const [code, entry] of Object.entries(Cable.metal)) if (!directMetal(code)) $('otherMetal').add(new Option(materialName(entry), code));
  const material = () => (selected('mat') === 'other' ? $('otherMetal').value : selected('mat'));
  const side = (p: any) => (p.tri ? 'на фазу' : p.ac ? 'на каждую сторону' : 'на полюс');
  const unitCount = (p: any) => p.parallel + ' × ' + unit(p.s, 'мм²', 5) + ' ' + side(p);
  const pathText = (p: any) =>
    unitCount(p) +
    '. ' +
    (p.tri ? 'Ток нейтрали равен нулю.' : 'Учтены прямой и обратный пути.') +
    (p.parallel > 1 ? ' Ток делится поровну между одинаковыми ветвями.' : '');
  const xName = (p: any) => (p.xBasis === 'branch' ? 'X ветви' : 'X группы');
  const fields = ['u', 'i', 'l', 's', 'parallel', 't', 'r', 'cos', 'x', 'h', 'rate', 'rho', 'alpha'];
  function config() {
    const kind = selected('kind'),
      mat = material(),
      method = engineering && !isCustom(mat) ? $('method').value : 'rho';
    const ac = kind !== 'dc',
      hasR = method !== 'rho',
      hasX = engineering && ac && $('x').value.trim() !== '';
    return { kind, mat, method, ac, hasR, hasX };
  }
  function setup() {
    const { kind, mat, method, ac, hasR, hasX } = config();
    const custom = isCustom(mat),
      t = engineering ? Number($('t').value.replace(',', '.')) : 20;
    const m = Cable.properties({ mat, t: Number.isFinite(t) && t <= 120 ? t : 20 });
    $('engineer').setAttribute('aria-pressed', String(engineering));
    $('simple').setAttribute('aria-pressed', String(!engineering));
    put('uName', kind === 'tri' ? 'Напряжение между фазами' : ac ? 'Напряжение сети' : 'Напряжение источника');
    put(
      'iName',
      engineering
        ? kind === 'tri'
          ? 'Общий ток фазы'
          : 'Общий ток линии'
        : kind === 'tri'
          ? 'Линейный ток'
          : ac
            ? 'Действующий ток'
            : 'Ток нагрузки',
    );
    put(
      'circuitHint',
      kind === 'tri'
        ? 'Укажите номинальное напряжение между фазами и линейный ток до разделения на ветви. Нагрузка симметричная.'
        : ac
          ? 'Введите номинальное напряжение между проводами питания и полный действующий ток линии.'
          : 'Укажите номинальное напряжение источника и полный ток. Обратный путь уже учтён.',
    );
    show('otherWrap', !directMetal(mat));
    show('customFields', custom);
    show('alphaWrap', engineering);
    show('alphaHint', engineering);
    if (custom) $('method').value = 'rho';
    $('method').disabled = custom;
    put('toMetals', custom ? 'Сравнить свой материал с 12 другими ↓' : 'Сравнить 12 материалов при одном сечении ↓');
    const info =
      mat === 'fe'
        ? 'Магнитные свойства железа могут существенно изменить результат на переменном токе.'
        : mat === 'brass'
          ? 'Отожжённая латунь. Диапазон поправки от 0 до 100 °C.'
          : mat === 'bronze'
            ? 'Оловянная бронза. Диапазон поправки от 0 до 100 °C.'
            : mat === 'inox'
              ? 'Для AISI 304 используем линейную интерполяцию по справочным точкам от 20 до 120 °C.'
              : 'Свойства сплавов могут отличаться.';
    output(
      'materialInfo',
      basicMetal(mat)
        ? 'Латунь, бронза и нержавеющая сталь есть в списке «Другой». Для своего удельного сопротивления выберите «Задать ρ».'
        : custom
          ? ''
          : method === 'hot'
            ? 'Сопротивление берётся из паспорта без температурной поправки.'
            : (hasR ? 'Для пересчёта паспортного R принято α ≈ ' + coefficient(m) + ' 1/°C. ' : propertyText(m) + ' ') + info,
    );
    put('parallelName', kind === 'tri' ? 'Кабелей на фазу' : ac ? 'Кабелей на каждую сторону' : 'Кабелей на полюс');
    put(
      'pHint',
      'От 1 до 99. ' +
        (kind === 'tri'
          ? 'Одинаковое число ветвей во всех трёх фазах.'
          : ac
            ? 'Для прямого и обратного пути число жил одинаково.'
            : 'На обоих полюсах одинаковое число жил.') +
        ' Сечение задаётся для одной жилы.',
    );
    output(
      'sharing',
      Number($('parallel').value.replace(',', '.')) > 1
        ? 'Принято равное деление тока. Нужны одинаковые материал, сечение, длина, температура и условия контакта.' +
            (ac ? ' На переменном токе важны симметрия прокладки и взаимное влияние фаз.' : '')
        : '',
    );
    put(
      'acHint',
      $('xBasis').value === 'branch'
        ? 'X одной ветви делится на число кабелей. Так можно считать только при пренебрежимо малом взаимном влиянии.'
        : 'Введите эквивалентное X всей группы на одну фазу или одну сторону с учётом прокладки. Для одного кабеля это X жилы. Сопротивление петли не подходит.',
    );
    put('compareTitle', engineering ? 'Сравнение сечений и числа кабелей' : 'Сравнение сечений');
    show('advanced', engineering);
    show('rWrap', hasR);
    show('acControls', ac);
    show('passportHint', hasR || hasX);
    put('rName', method === 'ref' ? 'R при 20 °C' : 'Паспортное R');
    put(
      'rHint',
      method === 'rho'
        ? custom
          ? 'Для своего материала R рассчитывается по введённому ρ и сечению. Диапазон ввода от −50 до +120 °C.'
          : 'Температура жилы от ' +
            (m.range?.[0] ?? '−50') +
            ' до +' +
            (m.range?.[1] ?? 120) +
            ' °C. Сопротивление оценим по сечению с поправкой на температуру.'
        : method === 'ref'
          ? 'Введите паспортное сопротивление постоянному току при 20 °C. Пересчитаем его на температуру жилы от ' +
            (m.range?.[0] ?? '−50') +
            ' до +' +
            (m.range?.[1] ?? 120) +
            ' °C.'
          : 'Укажите R при введённой температуре жилы от −50 до +120 °C для ' +
            (ac ? 'переменного тока вашей частоты.' : 'постоянного тока.') +
            ' Повторной поправки на нагрев нет.',
    );
  }
  function read(input: any, field: any, optional = false) {
    try {
      return Cable.parse(field, input.value, optional);
    } catch (err) {
      input.setAttribute('aria-invalid', 'true');
      throw err;
    }
  }
  function readMaterial(p: any, rho: any, alpha: any) {
    p.rho = read(rho, 'rho');
    p.alpha = engineering ? read(alpha, 'alpha', true) : null;
    if (p.t !== 20 && p.alpha === null) {
      alpha.setAttribute('aria-invalid', 'true');
      throw new Error('При температуре, отличной от 20 °C, укажите коэффициент α своего материала.');
    }
    if (1 + (p.alpha ?? 0) * (p.t - 20) <= 0) {
      alpha.setAttribute('aria-invalid', 'true');
      throw new Error('Проверьте коэффициент α и температуру. Сопротивление должно оставаться положительным.');
    }
  }
  function mainResult() {
    metalInput = null;
    const { kind, mat, method, ac, hasR } = config();
    const p: Record<string, any> = {
      kind,
      mat,
      method,
      parallel: engineering ? read($('parallel'), 'parallel') : 1,
      xBasis: engineering && ac ? $('xBasis').value : 'group',
    };
    for (const k of ['u', 'i', 'l', 's']) p[k] = read($(k), k);
    p.t = engineering ? read($('t'), 't') : 20;
    if (isCustom(mat)) readMaterial(p, $('rho'), $('alpha'));
    p.r = hasR ? read($('r'), 'r') : null;
    p.cos = engineering && ac ? read($('cos'), 'cos') : 1;
    p.x = engineering && ac ? read($('x'), 'x', true) : null;
    p.h = read($('h'), 'h', true);
    p.rate = read($('rate'), 'rate', true);
    if (p.h === null && p.rate !== null) {
      $('h').setAttribute('aria-invalid', 'true');
      throw new Error('Для расчёта стоимости укажите время работы или очистите тариф.');
    }
    metalInput = p;
    return Cable.solve(p as Parameters<typeof Cable.solve>[0]);
  }
  function modelText(p: any) {
    let txt = 'При ' + unit(p.t, '°C', 6) + ' сопротивление жилы по материалу и сечению составляет ' + unit(p.rKm, 'Ом/км', 5) + '. ';
    if (p.method === 'ref')
      txt = 'Паспортное R при 20 °C равно ' + unit(p.r20, 'Ом/км', 6) + '. При ' + unit(p.t, '°C', 6) + ' получаем ' + unit(p.rKm, 'Ом/км', 6) + '. ';
    if (p.method === 'hot') txt = 'Паспортное R при ' + unit(p.t, '°C', 6) + ' взято без пересчёта, ' + unit(p.rKm, 'Ом/км', 6) + '. ';
    if (p.ac) txt += 'Принято cos φ = ' + exact(p.c) + '. ' + (p.method !== 'hot' ? 'Использована оценка R по постоянному току. ' : '');
    if (p.ac && p.x != null)
      txt +=
        xName(p) +
        ' = ' +
        unit(p.x, 'Ом/км', 6) +
        '. ' +
        (p.parallel > 1 && p.xBasis === 'branch' ? 'Приняты независимые ветви без взаимного влияния.' : '');
    if (isCustom(p.mat)) txt += ' По вашим данным ' + propertyText(p);
    else if (!basicMetal(p.mat) && p.method !== 'hot')
      txt += ' Справочная оценка для материала «' + mName(p) + '».' + (p.mat === 'fe' && p.ac ? ' Магнитные эффекты железа не учтены.' : '');
    return txt.trim();
  }
  function reasonX(p: any) {
    return assumedX(p)
      ? 'Реактивное сопротивление X неизвестно и в расчёт не входит. ' +
          (p.c === 1
            ? engineering
              ? 'Для уточнения введите паспортное X.'
              : 'Уточнить его можно в инженерном режиме.'
            : 'При отстающем токе падение напряжения может быть занижено.')
      : '';
  }
  function metrics(p: any) {
    const rows = [
      ['Рабочие жилы', p.cores + ' × ' + unit(p.l, 'м', 5)],
      ['Активное сопротивление жилы при ' + unit(p.t, '°C', 5), unit(p.rKm, 'Ом/км', 6)],
      ['Сопротивление одной жилы на трассе', unit(p.leg, 'Ом', 7)],
    ];
    if (p.parallel > 1)
      rows.push(
        ['Сечение ' + side(p), unit(p.crossSection, 'мм²')],
        ['Ток в одной жиле', unit(p.branchI, 'А', 5)],
        ['Сопротивление группы ' + side(p), unit(p.equivalent, 'Ом', 7)],
        ['Тепловыделение одной жилы', unit(p.coreLoss, 'Вт')],
        ['Потери одного комплекта из ' + p.n + ' жил', unit(p.branchHeat, 'Вт')],
      );
    if (!p.tri) rows.push(['Активное сопротивление петли', unit(2 * p.equivalent, 'Ом', 7)]);
    if (p.ac) {
      rows.push(
        ['Индуктивное сопротивление ' + side(p), assumedX(p) ? 'не учтено' : unit(p.xl, 'Ом', 7)],
        ['Продольная оценка падения', unit(p.a, 'В', 5)],
        ['Поправка на поперечную составляющую', unit(p.extra, 'В', 6)],
      );
    }
    if (p.tri)
      rows.push(
        ['Фазное напряжение в начале', unit(p.phase, 'В')],
        ['Фазное напряжение у нагрузки', unit(p.phaseEnd, 'В')],
        ['Падение на фазу', unit(p.phaseDrop, 'В', 4)],
      );
    rows.push(['Тепловыделение всех жил', unit(p.heat, 'Вт', 3)], ['Мощность на электрическом входе нагрузки', unit(p.inputKW, 'кВт', 4)]);
    return rows;
  }
  function display(p: any) {
    const route =
      shortName(p) + ' · ' + (p.parallel > 1 ? p.parallel + ' × (' + p.n + ' × ' + unit(p.s, 'мм²', 5) + ')' : p.n + ' × ' + unit(p.s, 'мм²', 5));
    put('supply', unit(p.u, 'В', 4));
    put('receiver', unit(p.end, 'В', 2));
    put('distance', unit(p.l, 'м', 5));
    put('cableKey', route);
    show('third', p.tri);
    const mainWire = $('scheme').querySelector('.harness')!;
    const count = p.parallel <= 3 ? p.parallel : 1;
    $('scheme').dataset.count = String(count);
    all('.copyWire', $('scheme')).forEach((node) => node.remove());
    for (let j = 1; j < count; j++) {
      const copy = mainWire!.cloneNode(true) as SVGElement;
      copy.querySelector('[id]')!.removeAttribute('id');
      copy.classList.add('copyWire');
      mainWire!.after(copy);
    }
    $('scheme').classList.toggle('aluminium', !['cu', 'au', 'brass', 'bronze'].includes(p.mat));
    $('scheme').classList.toggle('gold', p.mat === 'au' || p.mat === 'brass');
    $('scheme').classList.toggle('parallel', p.parallel > 1);
    $('scheme').classList.toggle('two', !p.tri);
    $('scheme').setAttribute(
      'aria-label',
      cName(p) + '. ' + route + '. Длина ' + unit(p.l, 'м') + '. Напряжение в начале ' + unit(p.u, 'В') + ', у нагрузки ' + unit(p.end, 'В', 2) + '.',
    );
    put('deltaTitle', p.tri ? 'Падение линейного напряжения' : 'Падение напряжения');
    put('volts', unit(p.drop, 'В', 3));
    put('percent', unit(p.pct, '%', 2));
    put('watts', unit(p.heat, 'Вт', 2));
    put('per', unit(p.per, 'Вт/м', 3));
    show('parallelResult', p.parallel > 1);
    put('branchI', unit(p.branchI, 'А', 4));
    put('totalS', unit(p.crossSection, 'мм²', 4));
    put('totalLabel', 'Сечение ' + side(p));
    output(
      'distribution',
      p.parallel > 1
        ? 'На один комплект из ' +
            p.n +
            ' жил приходится ' +
            unit(p.branchHeat, 'Вт', 2) +
            '. Ток делится поровну по условию расчёта. Реальное распределение нужно проверить отдельно.' +
            (p.parallel > 3 ? ' На рисунке показан один из ' + p.parallel + ' комплектов.' : '')
        : '',
    );
    show('period', p.energy !== null);
    if (p.energy !== null) {
      put('energyLabel', 'Потери за ' + unit(p.h, 'ч', 5));
      put('energy', unit(p.energy, 'кВт·ч'));
      show('costWrap', p.cost !== null);
      put('cost', p.cost == null ? '' : unit(p.cost, '₽', 2));
    }
    put(
      'meaning',
      p.i === 0
        ? 'Ток равен нулю. В этой модели падения напряжения и нагрева от тока нет.'
        : 'Рабочих жил в расчёте — ' + p.cores + '. Вместе они выделяют ' + unit(p.heat, 'Вт', 2) + ' тепла по всей трассе.',
    );
    put('assume', modelText(p));
    output('missing', reasonX(p));
    $('ledger').replaceChildren();
    for (const [label, value] of metrics(p)) {
      const item = el('div');
      item.append(el('dt', label), el('dd', value));
      $('ledger').append(item);
    }
  }

  const labels: Record<string, string> = { s: 'Сечение, мм²', mat: 'Материал', parallel: 'Кабелей', r: 'R, Ом/км', x: 'X, Ом/км' };
  const stats = ['Падение, В', 'Падение, %', 'Потери, Вт', 'Потери, Вт/м', 'Разница, Вт'];
  let demoRows = true;
  function columns() {
    const { hasR, hasX, method } = config();
    labels.r = method === 'ref' ? 'R при 20 °C, Ом/км' : 'R при t, Ом/км';
    labels.x = $('xBasis').value === 'branch' ? 'X ветви, Ом/км' : 'X группы, Ом/км';
    return ['s', 'mat', ...(engineering ? ['parallel'] : []), ...(hasR ? ['r'] : []), ...(hasX ? ['x'] : [])];
  }
  function rowState(row: any) {
    const data: Record<string, any> = Object.fromEntries(all('.edit', row).map((inp) => [inp.dataset.field, inp.value]));
    if (engineering) data.linked = row.linked;
    if (isCustom(data.mat)) {
      data.rho = row.rho.value.trim();
      if (engineering) data.alpha = row.alpha.value.trim();
      delete data.r;
    }
    return data;
  }
  function rows() {
    return all('.variant', $('others'));
  }
  function addRow(raw: Record<string, any> = {}) {
    const row = el('div', null, 'line variant') as unknown as Control;
    row.hiddenPassport = { r: raw.r ?? '', x: raw.x ?? '', parallel: raw.parallel, rho: raw.rho, alpha: raw.alpha };
    row.linked = raw.linked ?? true;
    for (const key of columns()) {
      const lab = el('label', null, 'editable');
      const inp = el(key === 'mat' ? 'select' : 'input', null, 'edit') as Control;
      inp.dataset.field = key;
      if (key === 'mat') {
        for (const [v, obj] of Object.entries(Cable.metal))
          inp.add(new Option(v === 'inox' ? 'Сталь 304' : v === 'custom' ? 'Задать ρ' : obj.name, v));
        inp.value = raw.mat || material();
      } else {
        inp.inputMode = key === 'parallel' ? 'numeric' : 'decimal';
        inp.autocomplete = 'off';
        inp.value = key === 'parallel' && row.linked ? $('parallel').value : (raw[key] ?? '');
        inp.placeholder = key === 'parallel' ? 'шт.' : key === 's' ? 'мм²' : 'Ом/км';
      }
      lab.append(el('span', labels[key]), inp);
      row.append(lab);
    }
    const remove = el('button', null, 'remove');
    remove.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 6h14M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></svg>';
    remove.title = 'Удалить вариант';
    remove.addEventListener('click', () => {
      demoRows = false;
      const next = (row.nextElementSibling || row.previousElementSibling)?.querySelector<HTMLElement>('.remove');
      row.remove();
      render();
      (next || $('add')).focus();
    });
    row.append(remove);
    row.params = el('div', null, 'full fields manual rowMaterial');
    row.params.hidden = true;
    for (const key of ['rho', 'alpha']) {
      const lab = el('label'),
        box = el('span', null, 'box'),
        inp = el('input');
      inp.inputMode = 'decimal';
      inp.autocomplete = 'off';
      inp.dataset.field = key;
      inp.value = raw[key] ?? (!raw.mat && isCustom(material()) ? $(key).value : '');
      inp.placeholder = key === 'rho' ? 'Например, 0,05' : 'Нужен при t ≠ 20 °C';
      box.append(inp, el('i', key === 'rho' ? 'Ом·мм²/м' : '1/°C'));
      lab.append(el('span', key === 'rho' ? 'Удельное сопротивление ρ при 20 °C' : 'Температурный коэффициент α'), box);
      if (key === 'alpha') lab.hidden = !engineering;
      row.params.append(lab);
      row[key as 'alpha' | 'rho'] = inp;
    }
    row.params.append(el('p', 'Значения действуют только для этого варианта. Сопротивление R рассчитывается по ρ и сечению.', 'full hint'));
    row.append(row.params);
    $('others').append(row);
    return row;
  }
  function buildRows(list: any) {
    const keys = columns(),
      count = keys.length - 2;
    $('lines').dataset.structure = keys.join('') + config().method;
    $('lines').classList.toggle('multi', count > 0);
    $('lines').style.setProperty(
      '--grid',
      '.94fr minmax(116px,1.39fr) ' +
        (engineering ? '.72fr ' : '') +
        '1fr '.repeat(count - (engineering ? 1 : 0)) +
        '1fr .95fr 1.17fr 1fr 1.04fr 38px',
    );
    $('columns').replaceChildren(...keys.map((k) => el('span', labels[k])), ...stats.map((s) => el('span', s, 'num')));
    $('others').replaceChildren();
    list.forEach((item: any) => addRow(item));
  }
  function syncRows() {
    const { method, hasX, hasR } = config();
    if ($('lines').dataset.structure === columns().join('') + method) return;
    if (demoRows) buildRows(hasR || hasX ? [] : example.rows);
    else
      buildRows(rows().map((row) => ({ ...row.hiddenPassport, linked: row.linked, rho: row.rho.value, alpha: row.alpha.value, ...rowState(row) })));
  }
  function compareModel(p: any, row: any) {
    const spec = { ...p, mat: row.querySelector('select').value, rho: null, alpha: null };
    const custom = isCustom(spec.mat);
    row.params.hidden = !custom;
    const passport = row.querySelector('[data-field=r]');
    if (passport) {
      passport.disabled = custom;
      passport.placeholder = custom ? 'По ρ' : 'Ом/км';
    }
    if (custom) {
      spec.method = 'rho';
      spec.r = null;
      readMaterial(spec, row.rho, row.alpha);
    }
    for (const inp of all('.edit', row)) {
      const k = inp.dataset.field!;
      if (!inp.disabled && k !== 'mat') spec[k] = read(inp, k);
    }
    return Cable.solve(spec);
  }
  function resultCells(row: any, p: any, base: any, max: any, err?: Error) {
    all('.val,.wide', row).forEach((e) => e.remove());
    const values = p ? [num(p.drop), num(p.pct, 2), num(p.heat, 2), num(p.per), base === p ? '0' : delta(p.heat - base.heat)] : Array(5).fill('—');
    values.forEach((value, j) => {
      const cell = el('span', null, 'val ' + ['firstVal', '', 'loss', '', 'difference'][j]);
      cell.append(el('small', stats[j]), value);
      if (j === 2 && p && max > 0) {
        const bar = el('i', null, 'bar');
        bar.style.width = (100 * p.heat) / max + '%';
        cell.append(bar);
      }
      row.append(cell);
    });
    if (err) row.append(el('p', err, 'wide fault'));
    if (row !== $('base')) {
      const mat = row.querySelector('select').value;
      if (Cable.metal[mat].grade) row.append(el('p', mName({ mat }) + (mat === 'brass' ? ' в отожжённом состоянии' : ''), 'wide grade'));
    }
    if (p && isCustom(p.mat) && p === base) row.append(el('p', propertyText(p), 'wide grade'));
    if (p && p.parallel > 1) row.append(el('p', unitCount(p) + ' · ' + unit(p.branchI, 'А', 4) + ' в каждой жиле', 'wide byCable'));
    if (p && p.energy !== null)
      row.append(el('p', 'За ' + unit(p.h, 'ч') + ' — ' + unit(p.energy, 'кВт·ч') + (p.cost == null ? '' : ' · ' + unit(p.cost, '₽', 2)), 'wide'));
  }
  function comparison(p: any) {
    const keys = columns();
    const base = $('base');
    base.replaceChildren();
    for (const k of keys) {
      const cell = el('span');
      cell.append(el('em', labels[k]), k === 'mat' ? mName(p) : exact(p[k]));
      if (k === 's') cell.append(el('small', 'Исходное'));
      base.append(cell);
    }
    base.classList.toggle('parts', keys.length > 2);
    let max = p.heat;
    const items = rows().map((row, idx) => {
      const pos = idx + 1;
      row.classList.toggle('parts', keys.length > 2);
      all('.edit', row).forEach((inp) => inp.setAttribute('aria-label', labels[inp.dataset.field!] + ', вариант ' + pos));
      row.rho.setAttribute('aria-label', 'Удельное сопротивление при 20 °C, Ом·мм²/м, вариант ' + pos);
      row.alpha.setAttribute('aria-label', 'Температурный коэффициент, 1/°C, вариант ' + pos);
      row.querySelector('.remove')!.setAttribute('aria-label', 'Удалить вариант ' + pos);
      try {
        const value = compareModel(p, row);
        max = Math.max(max, value.heat);
        return { row, value };
      } catch (error: any) {
        return { row, err: error.message };
      }
    });
    resultCells(base, p, p, max);
    for (const item of items) resultCells(item.row, item.value, p, max, item.err);
    const conditions = unit(p.i, 'А', 5) + ', ' + unit(p.l, 'м', 5) + ', ' + unit(p.t, '°C', 5);
    const manual = [...(keys.includes('r') ? ['R жилы'] : []), ...(keys.includes('x') ? [xName(p)] : [])];
    put(
      'compareHint',
      'Общие условия — ' +
        conditions +
        '. Разница в ваттах указана относительно исходного варианта. ' +
        (engineering ? 'Число кабелей ' + side(p) + ' можно менять в каждой строке. Ток между ними делится поровну. ' : '') +
        (manual.length ? 'Введите для каждого варианта собственные значения ' + manual.join(' и ') + '.' : ''),
    );
    const first = items.find((item) => item.value)?.value;
    let summary = 'Полосы под числами показывают соотношение потерь. Минус означает снижение потерь при том же токе.';
    if (first && p.heat && first.heat !== p.heat) {
      const change = first.heat - p.heat;
      const label = mName(first) + ' ' + (engineering ? unitCount(first) : unit(first.s, 'мм²', 5));
      summary =
        label +
        ' — потери на ' +
        unit(Math.abs(change), 'Вт', 2) +
        ' (' +
        unit((100 * Math.abs(change)) / p.heat, '%', 2) +
        ') ' +
        (change < 0 ? 'меньше' : 'больше') +
        ', чем у исходного варианта.' +
        (first.cost != null ? ' Разница за период ' + delta(first.cost - p.cost) + ' ₽.' : '');
    } else if (!items.length) summary = 'Чтобы сравнить кабели, нажмите «Добавить вариант». Для одиночного расчёта этого не требуется.';
    else if (!p.i) summary = 'Ток равен нулю, поэтому потери равны нулю для всех сечений.';
    put('compareText', summary);
    const invalid = items.some((item) => item.err);
    if (items.length >= 12) put('compareText', summary + ' Можно сравнить до 12 вариантов с исходным.');
    output('compareError', invalid ? 'Для сохранения и печати заполните или удалите строки с ошибками.' : '');
    return invalid ? null : [p, ...items.map((item) => item.value)];
  }
  function render() {
    latest = null;
    put('saveStatus', '');
    all('[aria-invalid]').forEach((input) => input.removeAttribute('aria-invalid'));
    const eco = !!($('h').value.trim() || $('rate').value.trim());
    put('ecoMark', eco ? 'включено' : '');
    setup();
    syncRows();
    let value;
    try {
      value = mainResult();
    } catch (err: any) {
      output('error', err.message);
      put('invalidText', err.message);
      put('compareHint', 'После исправления исходных данных сравнение обновится.');
      output('compareError', '');
      if ($('h').hasAttribute('aria-invalid') || $('rate').hasAttribute('aria-invalid')) $('economy').open = true;
    }
    show('valid', !!value);
    show('invalid', !value);
    show('compareContent', !!value);
    drawMetals();
    if (value) {
      output('error', '');
      display(value);
      latest = comparison(value);
    }
    $('add').disabled = !value || rows().length >= 12;
    $('add').title = rows().length >= 12 ? 'До 12 дополнительных вариантов' : 'Добавить сечение для сравнения';
    for (const id of ['save', 'csv', 'print']) $(id).disabled = !latest;
    recordCalculation(Boolean(latest));
  }

  let metalItems: any[] = [],
    metalInput: any = null;
  const metalHeaders = ['Материал', 'ρ при 20 °C,\nОм·мм²/м', 'α, 1/°C', 'Падение, В', 'Падение, %', 'Потери, Вт', 'На метр, Вт/м'];
  function metalValues(item: any) {
    const { m, p } = item;
    return [
      materialName(m),
      isCustom(item.mat) ? exact(m.rho) : num(m.rho, 7),
      coefficient(m),
      ...(p ? [num(p.drop), num(p.pct, 3), num(p.heat, 2), num(p.per)] : ['—', '—', '—', '—']),
    ];
  }
  function drawMetals() {
    const data = metalInput;
    const grid = $('metalGrid');
    grid.replaceChildren();
    metalItems = [];
    put('metalStatus', '');
    $('metalCsv').disabled = !data;
    if (!data) {
      put('metalBasis', 'Сначала заполните исходные данные и исправьте поля с ошибками.');
      return;
    }
    const ac = data.kind !== 'dc';
    const line = unitCount({ ...data, tri: data.kind === 'tri', ac });
    put(
      'metalBasis',
      cName(data) +
        ', ' +
        unit(data.u, 'В') +
        ', ' +
        unit(data.i, 'А') +
        ', ' +
        unit(data.l, 'м') +
        ', ' +
        line +
        ', ' +
        unit(data.t, '°C') +
        '. ' +
        'Для всех материалов R рассчитано по сечению и температуре. Паспортные данные основного варианта здесь не используются.' +
        (ac ? ' Принято cos φ = ' + exact(data.cos) + '. Вклад X, поверхностный эффект и магнитные свойства не учтены.' : '') +
        (data.parallel > 1 ? ' Ток в ветвях одинаков.' : ''),
    );
    for (const mat of Object.keys(Cable.metal)) {
      if (isCustom(mat) && !isCustom(data.mat)) continue;
      const spec = { ...data, method: 'rho', r: null, mat, x: null, xBasis: 'group' };
      const m = Cable.properties(spec);
      let p = null,
        issue = Cable.rangeError(m, data.t)
          ? 'Температура вне справочного диапазона для ' + m.grade + ' (от ' + m.range![0] + ' до ' + m.range![1] + ' °C).'
          : '';
      if (!issue) {
        try {
          p = Cable.solve(spec);
        } catch (error: any) {
          if (!/напряжени/i.test(error.message)) throw error;
          issue = 'При заданном токе напряжения для этого материала недостаточно.';
        }
      }
      metalItems.push({ m, p, mat, issue });
    }
    metalItems.sort((a, b) => a.m.rho - b.m.rho);
    const max = Math.max(...metalItems.map((o) => o.p?.heat || 0));
    const head = el('div', null, 'metalLine metalHead');
    for (const label of metalHeaders) head.append(el('span', label));
    grid.append(head);
    for (const item of metalItems) {
      const row = el('div', null, 'metalLine' + (item.mat === data.mat ? ' chosen' : ''));
      row.dataset.metal = item.mat;
      const values = metalValues(item);
      values.forEach((v, i) => {
        const cell = el('span', null, i === 0 ? 'metalName' : '');
        if (i === 0) {
          cell.append(el('i', item.m.symbol || item.mat[0].toUpperCase() + item.mat.slice(1), 'symbol ' + item.mat), el('b', v));
        } else {
          cell.append(el('small', metalHeaders[i]), el('b', v));
          if (i === 5 && max > 0 && item.p) {
            const bar = el('i', null, 'metalBar');
            bar.style.width = (item.p.heat / max) * 100 + '%';
            cell.append(bar);
          }
        }
        row.append(cell);
      });
      if (!item.p) row.append(el('p', item.issue, 'full note'));
      grid.append(row);
    }
  }
  $('toMetals').addEventListener('click', () => {
    $('metals').open = true;
    $('metals').querySelector('summary')!.focus({ preventScroll: true });
    $('metals').scrollIntoView({ block: 'start' });
  });
  $('metalCsv').addEventListener('click', () => {
    if (!metalInput) return;
    const p = metalInput;
    const arr = [
      [
        'Материал',
        'Цепь',
        'Напряжение, В',
        'Общий ток, А',
        'Длина в одну сторону, м',
        'Кабелей на фазу или сторону',
        'Сечение жилы, мм²',
        'Температура, °C',
        'cos φ',
        'ρ при 20 °C, Ом·мм²/м',
        'α, 1/°C',
        'Падение, В',
        'Падение, %',
        'Потери, Вт',
        'Потери на метр, Вт/м',
        'У нагрузки, В',
        'Условия',
      ],
    ];
    for (const item of metalItems) {
      const o = item.p;
      arr.push([
        materialName(item.m),
        cName(p),
        p.u,
        p.i,
        p.l,
        p.parallel,
        p.s,
        p.t,
        p.kind === 'dc' ? null : p.cos,
        item.m.rho,
        item.m.alpha,
        o?.drop,
        o?.pct,
        o?.heat,
        o?.per,
        o?.end,
        o
          ? 'По свойствам материала, без X. При параллельной прокладке принято равное деление тока. ' +
            (item.mat === 'brass'
              ? 'Отожжённая латунь.'
              : item.mat === 'inox'
                ? 'Средний коэффициент по справочным точкам.'
                : item.mat === 'custom'
                  ? 'Данные пользователя.'
                  : '')
          : item.issue,
      ]);
    }
    sendFile(csvText(arr), false, 'Сравнение материалов при одинаковом сечении.csv');
    put('metalStatus', 'Сравнение материалов передано браузеру в формате CSV.');
  });

  function snapshot() {
    const { kind, mat, method, ac, hasR } = config();
    const state: Record<string, any> = {
      engineering,
      kind,
      mat,
      method,
      demoRows,
      rows: rows().map(rowState),
      metalsOpen: $('metals').open,
      xBasis: engineering && ac ? $('xBasis').value : 'group',
    };
    for (const k of fields) state[k] = $(k).value.trim();
    if (!engineering) {
      state.t = '20';
      state.parallel = '1';
    }
    if (!engineering || !ac) {
      state.cos = '1';
      state.x = '';
    }
    if (!hasR) state.r = '';
    if (!isCustom(mat)) state.rho = '';
    if (!isCustom(mat) || !engineering) state.alpha = '';
    return state;
  }
  function asHtml() {
    const script = typeof __CABLE_SCRIPT__ === 'string' ? __CABLE_SCRIPT__ : document.getElementById('wire-logic')!.textContent!;
    const sheet = typeof __CABLE_SHEET__ === 'string' ? __CABLE_SHEET__ : document.getElementById('wire-sheet')!.textContent!;
    const data = JSON.stringify(snapshot()).replaceAll('<', '\\u003c');
    const copy = pristine.cloneNode(true) as HTMLElement;
    copy.querySelector('.crumbs')?.remove();
    return (
      '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Расчёт потерь в кабеле | УралИндуктор</title><style id="wire-sheet">' +
      sheet +
      '</style></head><body style="margin:0">' +
      copy.outerHTML +
      '<script id="snapshot" type="application/json">' +
      data +
      '</script><script id="wire-logic">' +
      script.replace(/<\/script/gi, '<\\/script') +
      '</script></body></html>'
    );
  }
  function asCsv(data: any) {
    const head = [
      'Вариант',
      'Режим',
      'Цепь',
      'Напряжение в начале линии, В',
      'Вид напряжения',
      'Общий ток до разветвления, А',
      'Длина в одну сторону, м',
      'Материал',
      'Сечение одной жилы, мм²',
      'Рабочих жил',
      'Температура жилы, °C',
      'Метод R',
      'R при 20 °C, Ом/км',
      'R при температуре жилы, Ом/км',
      'Активное сопротивление жилы на трассе, Ом',
      'cos φ нагрузки',
      'X, Ом/км',
      'Учёт X',
      'Продольная составляющая, В',
      'Поправка на поперечную составляющую, В',
      'Падение напряжения, В',
      'Падение напряжения, %',
      'У нагрузки, В',
      'Фазное в начале, В',
      'Фазное у нагрузки, В',
      'Падение на фазу, В',
      'Суммарные потери и тепловыделение, Вт',
      'Тепловыделение на метр трассы, Вт/м',
      'Изменение потерь к исходному, Вт',
      'Активная мощность на входе нагрузки, кВт',
      'Время, ч',
      'Тариф, руб./кВт·ч',
      'Энергия потерь, кВт·ч',
      'Стоимость потерь, руб.',
      'Допущения',
      'Область применения',
      'Кабелей на фазу или сторону',
      'Ток одной жилы, А',
      'Суммарное сечение на фазу или сторону, мм²',
      'Эквивалентное R на трассе, Ом',
      'К чему относится X',
      'Эквивалентное X, Ом/км',
      'Потери одной жилы, Вт',
      'Потери комплекта жил, Вт',
      'ρ при 20 °C, Ом·мм²/м',
      'Температурный коэффициент α, 1/°C',
    ];
    const records = data.map((p: any, idx: any) => [
      idx ? 'Вариант ' + idx : 'Исходный',
      engineering ? 'Инженерный' : 'Простой',
      cName(p),
      p.u,
      p.tri ? 'Между фазами' : p.ac ? 'Между проводами' : 'Между полюсами',
      p.i,
      p.l,
      mName(p),
      p.s,
      p.cores,
      p.t,
      rType(p),
      p.r20,
      p.rKm,
      p.leg,
      p.ac ? p.c : null,
      p.x,
      p.ac ? (assumedX(p) ? 'Неизвестно, вклад пропущен' : 'Введено пользователем') : 'Не применяется',
      p.ac ? p.a : null,
      p.ac ? p.extra : null,
      p.drop,
      p.pct,
      p.end,
      p.phase,
      p.phaseEnd,
      p.phaseDrop,
      p.heat,
      p.per,
      p.heat - data[0].heat,
      p.inputKW,
      p.h,
      p.rate,
      p.energy,
      p.cost,
      pathText(p) + ' ' + modelText(p) + ' ' + reasonX(p),
      'Оценка при заданном токе. Вт/м не определяют температуру. Допустимый ток, защиту и короткое замыкание проверяет проектировщик.',
      p.parallel,
      p.branchI,
      p.crossSection,
      p.equivalent,
      p.xEqKm == null ? '' : xName(p),
      p.xEqKm,
      p.coreLoss,
      p.branchHeat,
      p.rho,
      p.alpha,
    ]);
    return csvText([head, ...records]);
  }
  function csvText(data: any) {
    const cell = (v: any) =>
      v == null ? '' : typeof v === 'number' ? String(+v.toPrecision(14)).replace('.', ',') : '"' + v.replaceAll('"', '""') + '"';
    return '\uFEFF' + data.map((row: any) => row.map(cell).join(';')).join('\r\n') + '\r\n';
  }
  function download(type: string) {
    if (!latest) return;
    const html = type === 'html';
    const payload = html ? asHtml() : asCsv(latest);
    sendFile(payload, html, html ? 'Расчёт потерь в кабеле.html' : 'Сравнение потерь в кабеле.csv');
    put(
      'saveStatus',
      html
        ? 'Файл расчёта передан браузеру. Откройте его из загрузок для продолжения работы.'
        : 'Таблица CSV передана браузеру. Разделитель столбцов — точка с запятой.',
    );
  }
  function sendFile(payload: any, html: any, name: string) {
    const blob = new Blob([payload], { type: (html ? 'text/html' : 'text/csv') + ';charset=utf-8' });
    const link = el('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function printLayout() {
    if (!host.isConnected) return;
    $('printPage')?.remove();
    const sheet = el('article');
    sheet.id = 'printPage';
    host.append(sheet);
    sheet.append(el('strong', 'УралИндуктор'), el('h1', 'Падение напряжения и потери в кабеле'));
    if (!latest) {
      sheet.append(el('p', 'Расчёт не завершён. Исправьте значения в полях и строках сравнения.'));
      return;
    }
    const p = latest[0];
    const add = (tag: keyof HTMLElementTagNameMap, text: string, cls?: string) => sheet.append(el(tag, text, cls));
    add(
      'p',
      cName(p) +
        '. ' +
        (p.tri ? 'Между фазами ' : p.ac ? 'Между проводами ' : 'Между полюсами ') +
        unit(p.u, 'В', 5) +
        ', ток ' +
        unit(p.i, 'А', 5) +
        ', длина в одну сторону ' +
        unit(p.l, 'м', 5) +
        '. ' +
        pathText(p),
    );
    add('p', mName(p) + ' ' + unit(p.s, 'мм²', 5) + '. ' + modelText(p) + ' ' + reasonX(p), 'fine');
    add('h2', 'Исходный вариант');
    add(
      'p',
      'Падение напряжения ' +
        unit(p.drop, 'В', 4) +
        ' (' +
        unit(p.pct, '%', 3) +
        '). У нагрузки ' +
        unit(p.end, 'В', 4) +
        '. Потери и тепловыделение ' +
        unit(p.heat, 'Вт', 3) +
        ', на метр трассы ' +
        unit(p.per, 'Вт/м', 4) +
        '.',
    );
    const summary = el('dl', null, 'printDetail');
    for (const [name, val] of metrics(p)) {
      const item = el('div');
      item.append(el('dt', name), el('dd', val));
      summary.append(item);
    }
    sheet.append(summary);
    add('h2', 'Сравнение при одинаковом токе');
    add(
      'p',
      'В первой строке исходный вариант. N — число кабелей ' +
        side(p) +
        '. Указано сечение одной жилы. R относится к одной жиле.' +
        (p.x === null
          ? ' Значение X в расчёт не входит.'
          : p.xBasis === 'branch'
            ? ' X относится к независимой ветви. Взаимное влияние не учтено.'
            : ' X относится ко всей группе одной фазы или стороны.') +
        ' Для параллельных ветвей принято равное деление тока.',
      'fine',
    );
    function table(titles: any, items: any) {
      const grid = el('table'),
        head = grid.createTHead().insertRow(),
        body = grid.createTBody();
      titles.forEach((label: string) => head.append(el('th', label)));
      items.forEach((values: any) => {
        const tr = body.insertRow();
        values.forEach((v: any) => tr.append(el('td', v)));
      });
      sheet.append(grid);
    }
    table(
      ['Материал', 'N × мм²', 'Ток жилы, А', 'R, Ом/км', 'X, Ом/км', 'Падение, В', 'Падение, %', 'Потери, Вт', 'Тепло, Вт/м'],
      latest.map((o: any, j: number) => [
        isCustom(o.mat) ? 'Свой ' + (j ? '№ ' + j : '(исх.)') : shortName(o),
        o.parallel + ' × ' + exact(o.s),
        num(o.branchI, 4),
        num(o.rKm, 6),
        o.x === null ? '—' : exact(o.x),
        num(o.drop),
        num(o.pct),
        num(o.heat),
        num(o.per),
      ]),
    );
    latest.forEach((o: any, j: number) => {
      if (j && isCustom(o.mat)) add('p', 'Свой материал № ' + j + '. ' + propertyText(o), 'fine');
    });
    if (p.energy != null) {
      add('h2', 'Энергия потерь за ' + unit(p.h, 'ч', 6) + (p.rate === null ? '' : ' при тарифе ' + unit(p.rate, '₽/кВт·ч', 6)));
      table(
        ['Материал', 'N × мм²', 'Энергия, кВт·ч', 'Стоимость, ₽'],
        latest.map((o: any, j: number) => [
          isCustom(o.mat) ? 'Свой ' + (j ? '№ ' + j : '(исх.)') : shortName(o),
          o.parallel + ' × ' + exact(o.s),
          num(o.energy),
          o.cost == null ? '—' : num(o.cost, 2),
        ]),
      );
    }
    const block = el('div', null, 'printGroup');
    block.append(
      el('h2', 'Границы расчёта'),
      el(
        'p',
        'Указана электрическая мощность на входе нагрузки. Гармоники и контакты не учтены. Вт/м характеризуют тепловыделение. Температура задаётся отдельно. Проектировщик проверяет распределение токов, взаимный нагрев, допустимый ток, защиту и короткое замыкание. Свойства металлов и сплавов приведены для сравнения.',
        'fine',
      ),
    );
    sheet.append(block);
    if ($('metals').open && metalItems.length) {
      add('h2', 'Справочное сравнение металлов и сплавов', 'metalPrint');
      const title = sheet.lastElementChild!;
      add('p', $('metalBasis').textContent, 'fine');
      table(
        metalHeaders,
        metalItems.map((item) => [shortName(item), ...metalValues(item).slice(1)]),
      );
      sheet.lastElementChild!.className = 'printMaterials';
      const excluded = metalItems.filter((item) => !item.p);
      const limits = excluded.filter((item) => Cable.rangeError(item.m, p.t)).map(shortName);
      const low = excluded.filter((item) => !Cable.rangeError(item.m, p.t)).map(shortName);
      if (limits.length) add('p', 'Вне диапазона температур — ' + limits.join(', ') + '.', 'fine');
      if (low.length) add('p', 'Недостаточно напряжения — ' + low.join(', ') + '.', 'fine');
      add('p', $('metalNote').textContent.replace('Если расчёт невозможен, причина указана в строке. ', ''), 'fine');
      const group = el('div', null, 'printGroup');
      group.append(...[...sheet.children].slice([...sheet.children].indexOf(title)));
      sheet.append(group);
    }
  }
  window.addEventListener('beforeprint', printLayout);
  window.addEventListener('afterprint', () => $('printPage')?.remove());
  $('save').addEventListener('click', () => download('html'));
  $('csv').addEventListener('click', () => download('csv'));
  $('print').addEventListener('click', () => {
    if (latest) {
      printLayout();
      window.print();
    }
  });

  function load(state: any) {
    engineering = state.engineering;
    demoRows = state === example || state.demoRows === true;
    assignRadio('kind', state.kind);
    assignRadio('mat', directMetal(state.mat) ? state.mat : 'other');
    $('otherMetal').value = directMetal(state.mat) ? 'ag' : state.mat;
    $('xBasis').value = state.xBasis ?? 'group';
    $('metals').open = !!state.metalsOpen;
    $('method').value = state.method;
    for (const k of fields) $(k).value = state[k] ?? '';
    $('economy').open = state.h !== '' || state.rate !== '';
    $('breakdown').open = false;
    buildRows(state.rows);
    output('notice', '');
    render();
  }
  function clearInputs(list: any) {
    let changed = false;
    for (const input of list) {
      if (input && input.value !== '') {
        input.value = '';
        changed = true;
      }
    }
    if (changed) output('notice', 'После изменения условий введите паспортные данные заново.');
  }
  function clearEvery(key: any) {
    for (const row of rows()) row.hiddenPassport[key] = '';
    clearInputs([$(key), ...all('.variant [data-field="' + key + '"]')]);
  }
  $('calc').addEventListener('input', (event) => {
    const input = event.target as Control;
    output('notice', '');
    if (input.name === 'kind') {
      clearEvery('x');
      if ($('method').value === 'hot') clearEvery('r');
    }
    if (input.name === 'mat' || input.id === 's' || input.id === 'otherMetal') {
      clearInputs([$('r'), $('x')]);
      if (isCustom(material()) && $('method').value !== 'rho') {
        clearEvery('r');
        output('notice', 'Для своего материала расчёт переключён на удельное сопротивление. Паспортные R очищены.');
      }
    }
    if (['rho', 'alpha'].includes(input.id)) clearInputs([$('x')]);
    if (input.id === 'xBasis') clearEvery('x');
    if (input.id === 'parallel') {
      const grouped = $('xBasis').value === 'group';
      if (grouped) clearInputs([$('x')]);
      for (const row of rows()) {
        if (!row.linked) continue;
        const inp = row.querySelector<HTMLInputElement>('[data-field=parallel]');
        if (inp) inp.value = input.value;
        if (grouped) {
          row.hiddenPassport.x = '';
          clearInputs([row.querySelector('[data-field=x]')]);
        }
      }
    }
    if (input.id === 'method' || (input.id === 't' && $('method').value === 'hot')) clearEvery('r');
    render();
  });
  $('others').addEventListener('input', (event) => {
    demoRows = false;
    const inp = event.target as Control;
    if (['mat', 's', 'rho', 'alpha'].includes(inp.dataset.field!)) {
      const hidden = inp.closest<Control>('.variant')!.hiddenPassport;
      hidden.r = '';
      hidden.x = '';
      clearInputs(all('[data-field="r"],[data-field="x"]', inp.closest<Control>('.variant')!));
    }
    if (inp.dataset.field === 'parallel') {
      const row = inp.closest<Control>('.variant')!;
      row.linked = false;
      if ($('xBasis').value === 'group') {
        row.hiddenPassport.x = '';
        clearInputs([row.querySelector('[data-field=x]')]);
      }
    }
    render();
  });
  $('add').addEventListener('click', () => {
    if (rows().length >= 12) return;
    demoRows = false;
    const row = addRow();
    render();
    row.querySelector('input')!.focus();
  });
  function mode(next: any) {
    if (engineering === next) return;
    engineering = next;
    output('notice', '');
    if (!next) {
      output('notice', 'Инженерные параметры временно отключены. В файл войдут данные активного режима.');
    }
    render();
  }
  $('simple').addEventListener('click', () => mode(false));
  $('engineer').addEventListener('click', () => mode(true));
  $('reset').addEventListener('click', () => load(example));
  all('input').forEach((inp) => (inp.autocomplete = 'off'));
  load(saved || example);
  if (saved) output('notice', 'Открыт сохранённый расчёт. После правок сохраните новый файл.');
}
if (typeof __CABLE_SCRIPT__ === 'undefined' && document.getElementById('wire-logic')) {
  const savedForm = document.querySelector<HTMLElement>('.wire-tool');
  if (savedForm) initCable(savedForm);
}
