import {
  mats,
  tasks,
  shapes,
  init,
  machines,
  fmt,
  number,
  dims,
  prop,
  skin,
  depth,
  allowed,
  solve,
  checkModel,
  roles,
  trial,
  trialCriterion,
  trialFrequency,
  type HeatingInput,
  type HeatingResult,
  type Candidate,
  type Machine,
  type DepthInput,
  type DepthResult,
  type InputError,
  type OfferKind,
} from '@mtpk/content-kit/induction';
import { $, $$ } from './dom';

/** Четвёртая вкладка T18. Переключение вкладок и адрес страницы обслуживает calculators.ts. */
export function initInduction(host: HTMLElement) {
  type Mode = 'power' | 'depth' | 'reverse';
  type Controls = {
    form: HTMLFormElement;
    dform: HTMLFormElement;
    dialog: HTMLDialogElement;
    mail: HTMLAnchorElement;
    letter: HTMLTextAreaElement;
    copyfield: HTMLTextAreaElement;
    machine: HTMLSelectElement;
    state: HTMLSelectElement;
    method: HTMLSelectElement;
    measured: HTMLInputElement;
    rateMode: HTMLInputElement;
    hand: HTMLInputElement;
    slide: HTMLInputElement;
    fslide: HTMLInputElement;
    'p-freq': HTMLInputElement;
    extra: HTMLDetailsElement;
    test: HTMLDetailsElement;
    economy: HTMLDetailsElement;
  };
  function el<K extends string>(id: K): K extends keyof Controls ? Controls[K] : HTMLElement {
    return $('#uh-' + id, host)! as K extends keyof Controls ? Controls[K] : HTMLElement;
  }
  const form = el('form'),
    df = el('dform');
  const field = (key: string, parent = form) => parent.elements.namedItem(key) as HTMLInputElement;
  const base = 'https://uralinduktor.ru/products/induktsionnye-nagrevateli/';
  const src = { АВН: 'avn', АВЗ: 'vysokochastotnye', АВВ: 'sverhvysokochastotnye', ЛН: 'ruchnye' };
  const descriptions = {
    АВН: 'Среднечастотный нагреватель',
    АВЗ: 'Высокочастотный нагреватель',
    АВВ: 'Нагреватель для локальной обработки',
    ЛН: 'Ручная установка',
  };
  const icon = (line: string) =>
    `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${line}</svg>`;
  const arrow = icon('<path d="M6 18 18 6m-10 0h10v10"/>'),
    right = icon('<path d="M4 12h16m-6-6 6 6-6 6"/>'),
    note = icon('<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.6"/>');
  const pic: Record<string, string> = {
    square: '<path d="M2 11l10-6 9 2v9l-10 6-9-3zm0 0 9 2 10-6m-10 6v9"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="M7 11a5 5 0 0 1 4-4"/>',
    bar: '<ellipse cx="7" cy="14.6" rx="4" ry="6"/><path d="m5 9.4 10-5.2C21 2 24 14 19 16l-10 4"/>',
    tube: '<ellipse cx="8" cy="14.5" rx="5" ry="6.5"/><ellipse cx="8" cy="14.5" rx="2" ry="3.5"/><path d="m6 8.6 8-4.6C21 1 24 13 19 16l-9 4.4"/>',
    flat: '<path d="m2 14 12-8 8 4v4l-12 7-8-4zm0 0 8 4 12-8m-12 8v3"/>',
    mass: '<circle cx="12" cy="6.5" r="3.3"/><path d="m6 10-3 10h18l-3-10z"/>',
    skin: '<ellipse cx="7" cy="14" rx="5.5" ry="7"/><ellipse cx="7" cy="14" rx="3" ry="4"/><path d="m4.5 7.8 9-4C20 1 25 12 19 16l-9 4"/>',
    face: '<path d="m2 12 12-8 8 4v7l-12 7-8-4zm0 0 8 4 12-8m-12 8v6M2 15l8 4 12-8"/>',
  };
  let mode: Mode = 'power',
    s = init(),
    z = defDepth(),
    txt = '',
    choice: string | null = null,
    unedited = true;
  let result: HeatingResult | undefined, penetration: DepthResult | undefined, current: Candidate | undefined;
  let noticeTimer: ReturnType<typeof setTimeout>, liveTimer: ReturnType<typeof setTimeout>;
  const tpl: Record<string, string[]> = {
    shift: ['Рабочее время', 'ч'],
    tariff: ['Тариф', '₽/кВт·ч'],
    conversion: ['КПД преобразователя', '%'],
    meter: ['Измеренный расход на деталь', 'кВт·ч'],
    avg: ['Средняя мощность', 'кВт'],
    seconds: ['Фактическое время', 'с'],
    d: ['Диаметр', 'мм'],
    inside: ['Внутренний Ø', 'мм'],
    len: ['Длина зоны', 'мм'],
    width: ['Ширина', 'мм'],
    thick: ['Толщина', 'мм'],
    layer: ['Глубина закалки', 'мм'],
    warm: ['Слой для расчёта мощности', 'мм'],
    mass: ['Масса зоны', 'кг'],
    density: ['Плотность материала', 'кг/м³'],
    t0: ['Начальная', '°C'],
    t1: ['Конечная', '°C'],
    time: ['Время нагрева', 'с'],
    pause: ['Пауза после нагрева', 'с'],
    rate: ['Выпуск', 'шт./ч'],
    low: ['Передача от', '%'],
    high: ['До', '%'],
    margin: ['Запас', '%'],
    freq: ['Частота', 'кГц'],
    enthalpy: ['Прирост энтальпии', 'кДж/кг'],
    rho: ['Удельное сопротивление', 'мкОм·м'],
    mu: ['Магнитная проницаемость (относительная)', ''],
    delta: ['Глубина проникновения тока', 'мм'],
  };
  function inp(k: string, model: HeatingInput | DepthInput = s, lab = '', optional = false) {
    const [label, unit] = tpl[k],
      id = 'uh-' + (model === s ? 'p-' : 'd-') + k;
    return `<label for="${id}"><span>${lab || label}</span><span class="uh-num"><input id="${id}" name="${k}" type="text" autocomplete="off" spellcheck="false" inputmode="decimal" maxlength="18" ${optional ? 'placeholder="Авто"' : ''} value="${String(
      Reflect.get(model, k) ?? '',
    )
      .replace('.', ',')
      .replace(/[^\d ,\u00a0\u202f]/g, '')}"><span>${unit}</span></span></label>`;
  }
  function defDepth(): DepthInput {
    return { state: 'hot', freq: 20, delta: 3.56, mu: 1, rho: 1, inverse: false };
  }
  function options(map: Record<string, string | { name: string }>) {
    return Object.entries(map)
      .map(([k, v]) => `<option value="${k}">${typeof v === 'string' ? v : v.name}</option>`)
      .join('');
  }
  const hide = (n: HTMLElement, b: unknown) => {
    n.hidden = Boolean(b);
  };
  const choose = (id: Mode) => {
    const act = id !== 'depth';
    mode = id;
    hide(el('power'), !act);
    hide(el('depth'), act);
    for (const t of ['power', 'reverse', 'depth']) el(t + '-tab').setAttribute('aria-pressed', String(t === id));

    if (act) {
      el('power').setAttribute('aria-labelledby', 'uh-' + id + '-tab');
      sync();
    }
    el('reset').title = act ? 'Вернуть пример для выбранной операции' : 'Вернуть горячую сталь и 20 кГц';
    update();
  };
  el('machine').innerHTML = machines
    .map((m) => '<option value="' + m.key + '">' + m.name + (m.cool ? ' · ' + m.cool + ' охлаждение' : '') + ' · ' + fmt(m.p) + ' кВт</option>')
    .join('');
  el('task').innerHTML = options(tasks);
  el('mat').innerHTML = options(mats);
  el('state').innerHTML = options(prop);
  function sync() {
    hide(el('machinebox'), mode !== 'reverse');
    el('machine').value = s.machine;
    el('method').value = s.method;
    el('shiftbox').innerHTML = inp('shift') + inp('tariff', s, '', true).replace('Авто', 'Введите тариф');
    el('electric').innerHTML = inp(s.method === 'meter' ? 'meter' : 'conversion', s, '', true).replace('Авто', 'Укажите значение');
    el('explain').textContent =
      s.method === 'meter'
        ? 'Расход за всю серию разделите на число деталей. Замер относится к этой операции и этому оборудованию.'
        : 'Коэффициент полезного действия (КПД) от сети до выхода преобразователя берут из паспорта или измерений. Потери в индукторе учитываются отдельно.';
    el('trialinput').innerHTML = inp('avg') + inp('seconds');
    el('trialstatus').textContent = s.calibrated ? 'Доля передачи задана по опыту. Для другой детали повторите замер.' : '';
    field('task').value = s.task;
    field('mat').value = s.mat;
    el('example').textContent = unedited
      ? 'Показан пример. При смене операции загрузятся новые значения.'
      : 'Выберите другую операцию, чтобы загрузить её пример.';
    el('shapes').innerHTML = allowed(s.task)
      .map((x) => `<button type="button" aria-pressed="${s.shape === x}" data-shape="${x}">${icon(pic[x])}${shapes[x]}</button>`)
      .join('');
    el('dims').innerHTML = dims[s.shape]
      .map((k) => inp(k, s, k === 'd' && s.shape === 'tube' ? 'Наружный Ø' : k === 'width' && s.shape === 'square' ? 'Сторона' : ''))
      .join('');
    el('dims').className = 'uh-row uh-geometry ' + (dims[s.shape].length === 3 ? 'uh-thirds' : 'uh-pair');
    hide(el('weigh'), s.shape === 'mass');
    el('measured').checked = s.measured;
    el('weightfield').innerHTML = s.measured ? inp('mass', s, 'Масса по весам').replaceAll('uh-p-mass', 'uh-p-scale') : '';
    hide(el('weightfield'), !s.measured);
    if (s.shape === 'mass') el('weightfield').innerHTML = '';
    el('densitybox').innerHTML = inp('density');
    hide(el('densitybox'), s.mat !== 'own' || s.shape === 'mass');
    const surface = s.task === 'hard' && s.shape !== 'mass';
    el('hint').textContent = surface
      ? 'Укажите требуемую глубину закалки по чертежу. Для оценки мощности берём такую же толщину нагреваемого слоя. Её можно уточнить в условиях подбора.'
      : s.task === 'hard'
        ? 'Для расчёта частоты выберите вал или плоский слой и укажите глубину закалки.'
        : s.task === 'braze'
          ? 'Учитывайте обе стороны соединения.'
          : s.task === 'repair'
            ? 'Учитывайте только металл в зоне действия индуктора.'
            : '';
    hide(el('warmbox'), !surface);
    el('warmbox').innerHTML = surface
      ? inp('warm', s, '', true).replace('Авто', 'По глубине закалки') +
        '<p class="uh-sub">Если по опыту известна толщина нагреваемого слоя, введите её здесь. Это изменит массу и мощность. Требуемая глубина закалки сохранится.</p>'
      : '';
    el('temperatures').innerHTML = inp('t0') + inp('t1');
    el('clock').innerHTML = inp('time', s, mode === 'reverse' ? 'Целевое время' : 'Время нагрева') + inp(s.rateMode ? 'rate' : 'pause');
    el('rateMode').checked = s.rateMode;
    field('grid').value = s.grid;
    field('cool').value = s.cool;
    hide(el('opt-cool'), s.task !== 'repair');
    el('freqbox').innerHTML = inp('freq', s, 'Частота', true);
    el('etabox').innerHTML = inp('low') + inp('high') + inp('margin');
    el('hand').checked = s.hand || s.mat === 'own';
    el('hand').disabled = s.mat === 'own';
    el('hbox').innerHTML = inp('enthalpy');
    hide(el('hbox'), !el('hand').checked);
    hide(el('hhelp'), !el('hand').checked);
    if (s.mat === 'own' || s.hand || s.freq || (surface && s.warm)) el('extra').open = true;
  }
  function syncD() {
    el('state').value = z.state;
    $$('[data-inverse]', host).forEach((b) => b.setAttribute('aria-pressed', String(!!Number(b.dataset.inverse) === z.inverse)));
    el('dinput').innerHTML = inp(z.inverse ? 'delta' : 'freq', z);
    hide(el('slidebox'), z.inverse);
    el('dprops').innerHTML = inp('rho', z) + inp('mu', z);
  }
  function unit(n: number, u: string, p = 2) {
    return fmt(n, p) + ' ' + u;
  }
  function range(x: number, y: number, p = 1) {
    return Math.abs(x - y) < 1e-9 ? fmt(x, p) : fmt(x, p) + '–' + fmt(y, p);
  }
  const name = (m: Machine) => m.name + (m.cool ? ' · ' + m.cool + ' охлаждение' : '');
  const band = (m: Candidate) => m.band.join('–') + ' кГц';
  const voltage = (m: Machine) => m.v + ' В, ' + (m.v === 380 ? '3 фазы' : '1 фаза');
  const massName = (x: number) => (x < 0.1 ? unit(x * 1000, 'г', 3) : unit(x, 'кг', 3));
  const pwr = (a: number, b: number) => range(a, b, b < 1 ? 3 : 1) + ' кВт';
  const fmtD = (x: number) => fmt(x, x < 0.01 ? 5 : 3);
  function size(r: HeatingResult) {
    const { s: t, sh: k } = r;
    switch (k) {
      case 'square':
        return fmt(t.width) + ' × ' + fmt(t.width) + ' × ' + fmt(t.len) + ' мм';
      case 'ball':
        return 'Ø' + fmt(t.d) + ' мм';
      case 'mass':
        return 'Масса зоны ' + massName(r.mass);
      case 'bar':
        return 'Ø' + fmt(t.d) + ' × ' + fmt(t.len) + ' мм';
      case 'tube':
        return 'Ø' + fmt(t.d) + ' / Ø' + fmt(t.inside) + ' × ' + fmt(t.len) + ' мм';
      case 'flat':
        return [t.len, t.width, t.thick].map((n) => fmt(n)).join(' × ') + ' мм';
      case 'skin':
        return 'Ø' + fmt(t.d) + ' × ' + fmt(t.len) + ' мм · глубина закалки ' + fmt(t.layer) + ' мм';
      case 'face':
        return [t.len, t.width, t.thick].map((n) => fmt(n)).join(' × ') + ' мм · глубина закалки ' + fmt(t.layer) + ' мм';
    }
  }
  function modelText(m: Candidate) {
    return name(m) + ' · ' + unit(m.p, 'кВт', 1) + ' · ' + band(m) + ' · ' + voltage(m) + ' · включение ' + m.pv + ' %';
  }
  function tiny(m: Machine) {
    return m.p > 0 ? unit(m.p, 'кВт', 1) : '';
  }
  function shapeSvg(r: HeatingResult) {
    const { s: t, sh: k } = r;
    const flat = ['flat', 'face', 'square'].includes(k),
      ann = k === 'tube',
      shell = k === 'skin',
      generic = k === 'mass';
    const y = 74,
      x = 76,
      len = 236,
      end = x + len,
      ry = k === 'square' ? 31 : flat ? 22 : 34,
      rx = 15;
    const hue = t.t1 >= 800 ? '#ffc867' : t.t1 >= 450 ? '#f19b5a' : '#a2cad7';
    const helix = (front: boolean, i: number) => {
      const a = 133 + i * 28;
      return `M${a} 24 C${a + (front ? -24 : 24)} 24 ${a + (front ? -14 : 32)} 124 ${a + (front ? 13 : -15)} 124`;
    };
    function coil(front: boolean) {
      let paths = '';
      for (let i = front ? 0 : 1; i < 5; i++) paths += helix(front, i);
      paths += front ? 'M133 24L112 24Q103 24 103 16V6M258 124H278Q286 124 286 132V143' : '';
      return `<path d="${paths}" stroke="#673a24" stroke-width="10" fill="none"/><path d="${paths}" stroke="url(#uh-copper)" stroke-width="8" fill="none"/><path d="${paths}" transform="translate(-1 -1)" stroke="#ffce99" opacity=".7" stroke-width="1.4" fill="none"/>`;
    }
    const ix = ann ? (rx * t.inside) / t.d : shell ? rx * (1 - (2 * t.layer) / t.d) : 0,
      iy = (ix * ry) / rx;
    const ball = k === 'ball',
      sq = k === 'square';
    const metal = ball
      ? '<circle cx="189" cy="74" r="39" fill="url(#uh-ball)" stroke="#c4dbe1"/>'
      : sq
        ? '<path d="M68 44l24-12h210l-24 12z" fill="#a4bac1"/><path d="M68 44h210v62H68z" fill="url(#uh-steel)"/><path d="M68 44h210v62H68z" fill="url(#uh-warm)"/><path d="M278 44l24-12v62l-24 12z" fill="#829eac"/>'
        : flat
          ? `<path d="M52 67l25-18h238l-24 18z" fill="#79949e"/><path d="M52 67l25-18h238l-24 18z" fill="url(#uh-warm)"/><path d="M52 67h239v29H52z" fill="url(#uh-steel)"/><path d="M291 67l24-18v30l-24 17z" fill="#859eaa"/>${k === 'face' ? '<path d="M52 67h239v4H52z" fill="#ffae66"/>' : ''}`
          : `<ellipse cx="${x}" cy="74" rx="15" ry="34" fill="#afc2c9"/><path d="M${x} 40H${end}V108H${x}A15 34 0 0 1 ${x} 40" fill="url(#uh-steel)"/><path d="M${x} 40H${end}V108H${x}A15 34 0 0 1 ${x} 40" fill="url(#uh-warm)"/>
  <ellipse cx="${end}" cy="74" rx="15" ry="34" fill="${shell ? hue : '#829eac'}" stroke="#e6f3f9" stroke-width="1.2"/>
  ${ix ? `<ellipse cx="${end}" cy="74" rx="${ix}" ry="${iy}" fill="${ann ? '#0d2531' : '#7494a4'}" stroke="#5a7a87"/>` : ''}`;
    const mark = generic
      ? ''
      : ball
        ? '<g fill="#e0f0f3" font-size="14"><path d="M262 35h28m-28 78h28m-8 0V35m-4 6 4-6 4 6m-8 66 4 6 4-6" stroke="#85a8b8" fill="none"/><text x="295" y="79">Ø' +
          fmt(t.d) +
          ' мм</text></g>'
        : `<g stroke="#85a8b8" stroke-width="1" fill="none"><path d="M${sq ? 68 : flat ? 52 : 76} 107V144 M${sq ? 278 : flat ? 291 : 312} 111V144 M${sq ? 68 : flat ? 52 : 76} 137H${sq ? 278 : flat ? 291 : 312} M${sq ? 73 : flat ? 57 : 81} 134l-5 3 5 3 M${sq ? 273 : flat ? 286 : 307} 134l5 3-5 3"/><path d="M333 ${y - ry}h18m-18 ${2 * ry}h18M345 ${y - ry}v${2 * ry}m-3-5 3 5 3-5m-6 ${10 - 2 * ry} 3-5 3 5"/></g>
 <g font-size="12" fill="#e0f0f3" text-anchor="middle"><rect x="143" y="128" width="75" height="19" rx="2" fill="#143848"/><text x="180" y="141">${fmt(t.len)} мм</text><text transform="translate(364 74) rotate(-90)">${flat ? '' : 'Ø'}${fmt(sq ? t.width : flat ? t.thick : t.d)} мм</text></g>`;
    return `<svg class="uh-part" viewBox="0 0 386 152" role="img" aria-label="${generic ? 'Принцип нагрева в индукторе' : shapes[k] + ', ' + size(r)}. Эскиз без масштаба">
 <defs><radialGradient id="uh-ball" cx=".32" cy=".25" r=".78"><stop stop-color="#f9fcff"/><stop offset=".45" stop-color="${hue}"/><stop offset="1" stop-color="#415969"/></radialGradient><linearGradient id="uh-steel" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#4c707e"/><stop offset=".19" stop-color="#c2d7da"/><stop offset=".39" stop-color="#ebf5f3"/><stop offset=".7" stop-color="#728e98"/><stop offset="1" stop-color="#385563"/></linearGradient>
 <linearGradient id="uh-warm"><stop stop-color="${hue}" stop-opacity="0"/><stop offset=".5" stop-color="${hue}" stop-opacity=".96"/><stop offset="1" stop-color="${hue}" stop-opacity=".16"/></linearGradient>
 <linearGradient id="uh-copper" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#b46138"/><stop offset=".32" stop-color="#f29a58"/><stop offset=".48" stop-color="#ffcc82"/><stop offset=".86" stop-color="#ad5525"/><stop offset="1" stop-color="#7d3f23"/></linearGradient></defs>
 ${coil(false)}${metal}${coil(true)}${mark}</svg>`;
  }

  const tagMap = { min: 'Минимальная мощность', best: 'Рекомендуемая', both: 'Рекомендуемая · минимум по мощности', grow: 'Для роста выпуска' };
  const threshold = (x: number) => fmt(Math.ceil(x * 10 - 1e-8) / 10, 1);
  const span = (ab: number[], p = 1) => range(ab[0], ab[1], p);
  const times = (m: Candidate) => range(m.fast, m.slow, m.slow < 1 ? 3 : 1) + ' с';
  const budget = (r: HeatingResult) => (r.cost ? span(r.cost, 2) + ' ₽' : r.energy ? span(r.energy, 3) + ' кВт·ч' : '');
  const boiler = (m: Candidate) =>
    m.good
      ? ''
      : (m.feasible ? '* Выпуск указан только для времени в пределах 1–99 с. ' : '') +
        (m.short ? 'Расчётное время может быть меньше 1 с. Уточните возможность регулировки мощности. ' : '') +
        (m.long ? 'Время может превысить 99 с. Проверьте таймер и режим работы.' : '');
  const interval = (m: Candidate) => (m.good ? span(m.perShift, 0) + ' шт.' : m.feasible ? span(m.feasible, 0) + ' шт.*' : 'Вне диапазона таймера');
  function facts(r: HeatingResult, m: Candidate | null) {
    const lines = [
      ['По заданному циклу', unit(r.plan, 'шт.', 0) + ' за ' + unit(r.s.shift, 'ч')],
      ...(m
        ? [
            ['Нагрев на полной мощности', times(m)],
            ['За ' + fmt(r.s.shift) + ' ч на полной мощности', interval(m)],
          ]
        : []),
      ...(r.energy ? [['Из сети на деталь', span(r.energy, 4) + ' кВт·ч']] : []),
      ...(r.cost
        ? [
            ['На одну деталь', budget(r)],
            [
              'На смену по плану',
              span(
                r.cost.map((x) => x * r.plan),
                2,
              ) + ' ₽',
            ],
          ]
        : []),
    ];
    return lines;
  }
  function timeLine(t: number, m: Candidate, end: number) {
    const pct = (x: number) => ((100 * x) / end).toFixed(3) + '%';
    return `<div class="uh-axis" aria-hidden="true"><i class="uh-base" style="width:${pct(m.fast)}"></i><i class="uh-range" style="left:${pct(m.fast)};width:${pct(m.slow - m.fast)}"></i><b style="left:${pct(t)}"></b></div>`;
  }
  function noteOf(kind: OfferKind, m: Candidate, r: HeatingResult, best?: Candidate) {
    const t = r.s;
    if (!m.robust)
      return 'Для заданного времени нужна передача от ' + threshold(m.need) + ' %' + (t.margin ? ' с учётом запаса' : '') + '. Нужен пробный нагрев.';
    if (kind === 'grow' && best)
      return (
        'При передаче ' +
        fmt(t.low) +
        ' % за смену можно получить на ' +
        fmt(m.perShift[0] - best.perShift[0], 0) +
        ' шт. больше, чем на ' +
        best.name +
        '.'
      );
    if (kind === 'min') return 'Мощности хватает. Перед заказом проверьте, подходит ли частота для этой операции.';
    return 'Мощности хватает во всём диапазоне передачи. При ' + fmt(t.low) + ' % на нагрев потребуется ' + fmt(m.slow, m.slow < 1 ? 3 : 1) + ' с.';
  }
  function offers(r: HeatingResult) {
    const a = roles(r),
      t = r.s;
    if (!a.length) return '';
    const end = Math.max(t.time, ...a.map((o) => o.m.slow)) * 1.06;
    const best = a.find((o) => o.kind === 'best' || o.kind === 'both')?.m;
    const table = a
      .map(({ m, kind }) => {
        const good = kind === 'best' || kind === 'both';
        const note = noteOf(kind, m, r, best);
        const details = voltage(m) + (m.cool ? ' · ' + m.cool + ' охлаждение' : '') + (r.hasD && m.d.length ? ' · Ø' + m.d.join('–') + ' мм' : '');
        return `<article class="uh-option ${good ? 'uh-preferred' : m.robust ? '' : 'uh-conditional'}">
  <h3>${tagMap[kind]}</h3>
  <a class="uh-name" href="${m.url}" target="_blank" rel="noopener"><span>${m.name} ${arrow}<small>${tiny(m)} · ${band(m)}</small></span>
  <img alt="Серия ${m.fam}, типовой вид" width="112" height="84" src="${m.img}"></a>
  <small>${details}</small>${fxTag(m)}
  <div class="uh-gauge"><div>Нагрев <strong>${times(m)}</strong></div>${timeLine(t.time, m, end)}</div>
  <div class="uh-output"><span>За ${fmt(t.shift)} ч</span><strong>${interval(m)}</strong></div>
  <p>${note} ${boiler(m)}</p>
  <button type="button" class="uh-pick" data-quote="${m.key}" aria-label="Запросить цену на ${name(m)}">Запросить цену ${right}</button>
  </article>`;
      })
      .join('');
    let message = '';
    if (!best) message = 'При нижней границе передачи мощности для заданного времени не хватает. До заказа проверьте условия нагрева с инженером.';
    else if (!a.some((o) => o.kind === 'grow') && r.hasD && best.fam === 'АВН') {
      const next = machines.find((m) => m.fam === best.fam && m.p > best.p && m.d.length && m.d[0] > t.d);
      if (next)
        message =
          'Для ' +
          next.name +
          ' типовой диаметр начинается с ' +
          next.d[0] +
          ' мм. При Ø' +
          fmt(t.d) +
          ' мм эту модель рассматривают только после проверки индуктора.';
    }
    return `<p class="uh-caption">Вертикальная черта обозначает заданное время ${fmt(t.time)} с. Цветом показано расчётное время при передаче ${range(t.low, t.high, 2)} % на полной мощности.</p>
 <div class="uh-optiongrid" style="--items:${a.length}">${table}</div>
 <p class="uh-footnote">${message ? message + ' ' : ''}При расчёте выпуска учитываем паузу от ${fmt(r.pause, 3)} с и отводим на нагрев не более 80 % цикла. Выдержка и внеплановые остановки в расчёт не входят. На фото показан типовой вид серии.</p>`;
  }
  function detailsBlock(r: HeatingResult, m: Candidate | null) {
    const text = facts(r, m)
      .map(([l, v]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`)
      .join('');
    let comment = r.energy
      ? r.s.method === 'meter'
        ? 'Расход указан по вашему замеру.'
        : 'Расход по заданному КПД без вспомогательных систем.'
      : '';
    if (r.s.tariff !== null && !r.energy) comment = 'Чтобы посчитать стоимость, укажите КПД преобразователя или показание счётчика на деталь.';
    if (r.energy && r.s.tariff === null) comment += ' Для расчёта стоимости задайте тариф.';
    if (m && !m.good) comment += ' ' + boiler(m);
    return `<dl class="uh-facts">${text}</dl>${comment ? '<p class="uh-smallnote">' + comment + '</p>' : ''}`;
  }
  function selectedView(r: HeatingResult, m: Candidate) {
    const t = r.s,
      ok = !m.flaws.length;
    const advice = ok
      ? m.robust
        ? 'По мощности укладывается в заданное время.'
        : 'Для заданного времени нужна передача от ' + threshold(m.need) + ' %.'
      : m.flaws.join(' ');
    return `<div class="uh-unit">
 <div><p class="uh-cap">Проверка установки</p><h2><a href="${m.url}" target="_blank" rel="noopener">${m.name} ${arrow}</a></h2>
 <div class="uh-spec">${tiny(m)} <i></i> ${m.b.map((b) => b.join('–')).join(' или ')} кГц</div><p class="uh-sub">${voltage(m)}${m.cool ? ' · ' + m.cool + ' охлаждение' : ''}</p></div>
 <a class="uh-photo" target="_blank" rel="noopener" href="${m.url}"><img src="${m.img}" width="180" height="140" alt="Типовой вид серии ${m.fam}"><span>Пример серии ${m.fam}</span></a></div>
 <p class="uh-why ${ok && m.robust ? '' : 'uh-amber'}">${ok ? '' : 'Нужна проверка инженера. '}${advice}</p>
 <p class="uh-sub">За ${fmt(t.time)} с по балансу энергии можно нагреть ${span(m.cap, m.cap[1] < 0.1 ? 4 : 2)} кг${t.margin ? ' при запасе ' + fmt(t.margin) + ' %' : ''}. Это оценка для заданного материала, температур и доли передачи. Геометрию проверяют отдельно.</p>`;
  }
  function energyText(r: HeatingResult) {
    return (
      (r.energy
        ? 'Энергия из сети ' +
          span(r.energy, 4) +
          ' кВт·ч на деталь' +
          (r.s.method === 'meter' ? ' по счётчику.' : ' при КПД преобразователя ' + fmt(r.s.conversion) + ' %.')
        : '') +
      (r.cost
        ? ' Тариф ' +
          fmt(r.s.tariff!, 4) +
          ' ₽/кВт·ч. На деталь ' +
          budget(r) +
          ', на план смены ' +
          span(
            r.cost.map((v) => v * r.plan),
            2,
          ) +
          ' ₽.'
        : '')
    );
  }
  function forceMode() {
    if (mode === 'reverse') return;
    const preferred = mode === 'depth' ? s.machine : current?.key || s.machine;
    s.machine = preferred;
    choice = null;
  }

  // Справочные свойства для одной точки сравнения. Температурное поле не рассчитывается.
  function frequencyState(r: HeatingResult) {
    const state = r.mat.c ? (r.s.t1 >= 770 ? 'hot' : 'cold') : r.s.mat === 'own' ? 'custom' : r.s.mat;
    const reference = prop[state],
      custom = state === 'custom';
    const notes: Record<string, string> = {
      hot: 'Для горячей стали приняты удельное сопротивление 1 мкОм·м и относительная магнитная проницаемость 1. Это пример для одного состояния металла.',
      cold: 'Для сравнения взяты свойства стали при 20 °C. Реальная магнитная проницаемость зависит от поля и температуры.',
      ss: 'Для сравнения взяты свойства стали AISI 304 при 20 °C. При нагреве удельное сопротивление меняется.',
      cu: 'Для сравнения взяты свойства меди при 20 °C. У горячей меди ток проникает глубже.',
      al: 'Для сравнения взяты свойства алюминия при 20 °C. При нагреве сопротивление металла растёт.',
      custom: 'Для собственного материала показано изменение в процентах. Для расчёта в миллиметрах нужны сопротивление и магнитная проницаемость.',
    };
    return { state, custom, rho: reference.rho, mu: reference.mu, noteText: notes[state] };
  }
  const fxNum = (n: number) => fmt(n, Math.min(8, Math.max(2, Math.ceil(-Math.log10(n)) + 2)));
  const fxUnit = (n: number) => fxNum(n) + ' мм';
  const fxFreq = (f: number) => fmt(f, Math.abs(f * 1000 - Math.round(f * 1000)) < 1e-7 ? 3 : 7) + ' кГц';
  function frequencyAdvice(r: HeatingResult, m: Candidate | undefined, valid: boolean) {
    const { s: t, sh, op } = r,
      manual = !!t.freq,
      source = frequencyState(r);
    const descriptions: Record<string, string[]> = {
      bar: ['У прутка Ø' + fxNum(t.d) + ' мм от поверхности до оси ' + fxUnit(t.d / 2) + '.', 'сердцевину прутка', 'сердцевина прутка'],
      ball: ['У шара Ø' + fxNum(t.d) + ' мм до центра ' + fxUnit(t.d / 2) + '.', 'центр шара', 'центр шара'],
      square: [
        'В квадрате со стороной ' + fxUnit(t.width) + ' от середины грани до центра ' + fxUnit(t.width / 2) + '.',
        'центр сечения',
        'центр сечения',
      ],
      tube: [
        'При наружном диаметре ' +
          fxUnit(t.d) +
          ' и внутреннем ' +
          fxUnit(t.inside) +
          ' толщина стенки составляет ' +
          fxUnit((t.d - t.inside) / 2) +
          '.',
        'внутреннюю стенку',
        'внутренняя стенка',
      ],
      flat: [
        'Толщина пластины ' + fxUnit(t.thick) + '. При нагреве с двух сторон до середины сечения ' + fxUnit(t.thick / 2) + '.',
        'середину пластины',
        'середина пластины',
      ],
      mass: [
        'Известна масса зоны — ' + massName(r.mass) + '. Чтобы уточнить частоту, нужны форма и толщина сечения.',
        'внутреннюю часть детали',
        'внутренняя часть детали',
      ],
      skin: [
        'На валу Ø' + fxNum(t.d) + ' мм нужно закалить участок длиной ' + fxUnit(t.len) + ' на глубину ' + fxUnit(t.layer) + '.',
        'сердцевину вала',
        'сердцевина вала',
      ],
      face: [
        'С одной стороны пластины толщиной ' + fxUnit(t.thick) + ' нужно закалить поверхность на глубину ' + fxUnit(t.layer) + '.',
        'обратную сторону',
        'обратная сторона',
      ],
    };
    const geom = descriptions[sh];
    let goal,
      need = '',
      low = '',
      high = '',
      check = '',
      reason = '';
    const sec = fmt(t.time, 3) + ' с',
      T = fmt(t.t1, 2) + ' °C';
    if (op === 'forge' || op === 'through' || op === 'anneal') {
      goal =
        op === 'forge' ? 'Перед ковкой важно прогреть ' : op === 'anneal' ? 'Для отжига нужно прогреть ' : 'При сквозном нагреве нужно прогреть ';
      need = goal + geom[1] + '. Часть тепла поступает внутрь за счёт теплопроводности.';
      low =
        'Ток проникает глубже. У массивной детали перепад температур по сечению может уменьшиться. Для тонких сечений проверьте эффективность нагрева.';
      high = 'Тепло выделяется ближе к поверхности. За ' + sec + ' ' + geom[2] + ' может не успеть прогреться до ' + T + '.';
      check =
        op === 'anneal'
          ? 'Проверьте разброс температур по сечению до начала выдержки.'
          : 'Сравните температуру поверхности и ' +
            { bar: 'сердцевины', ball: 'центра', square: 'центра', tube: 'внутренней стенки', flat: 'середины пластины', mass: 'сердцевины' }[sh] +
            ' к концу нагрева.';
      reason = 'Нижний диапазон АВН помогает распределить тепло по сечению. На более высокой частоте нагрев сильнее сосредоточен у поверхности.';
    } else if (op === 'hard') {
      need =
        sh === 'mass'
          ? 'Для закалки важны глубина слоя и форма поверхности.'
          : sh === 'face'
            ? 'Важно ограничить нагрев обратной стороны пластины.'
            : 'Сердцевина должна нагреться меньше поверхности.';
      low = 'Ток проникает глубже. За то же время может сильнее прогреться металл под рабочим слоем.';
      high =
        'Энергия выделяется ближе к поверхности. За ' +
        sec +
        ' металл ' +
        (sh === 'mass' ? 'на нижней границе слоя' : 'на глубине ' + fxUnit(t.layer)) +
        ' может не успеть прогреться.';
      check = 'После охлаждения измерьте твёрдость от поверхности к сердцевине. Так проверяют фактическую глубину закалки.';
      reason = 'Проверяем требуемую глубину закалки и диапазон установки.';
    } else if (op === 'braze') {
      need = 'Для пайки обе стороны соединения должны прогреться до температуры растекания припоя.';
      low = 'Ток проникает глубже в металл. Это может помочь прогреть массивную часть соединения, но нагреется и больший объём.';
      high = 'Ток сосредоточен ближе к поверхности. Тонкая кромка может перегреться, пока массивная часть стыка ещё холодная.';
      check = 'Проверьте прогрев обеих деталей и заполнение зазора припоем. Ширина нагретой зоны зависит от формы индуктора.';
      reason =
        'Для местной пайки сравниваем АВВ и АВЗ. Более высокие частоты помогают нагреть тонкую кромку, а равномерность нагрева стыка зависит от расположения витков.';
    } else if (op === 'fit') {
      need = 'Для посадки важно равномерно расширить отверстие. При наружном нагреве тепло должно дойти до посадочной поверхности.';
      low = 'Ток проникает глубже в стенку. У толстого кольца это помогает уменьшить разницу температур между наружной и внутренней поверхностями.';
      high = 'Тепло выделяется ближе к наружной поверхности. Отверстие может расшириться меньше, чем ожидается по температуре снаружи.';
      check = 'Проверьте температуру по окружности и фактическое расширение отверстия к моменту сборки.';
      reason = 'Для нагрева под посадку сначала рассматриваем АВЗ. Если стенка толстая, стоит проверить и более низкие частоты серии АВН.';
    } else {
      need = 'Для демонтажа нужно нагреть выбранную часть узла, пока сопряжённая деталь остаётся холоднее.';
      low = 'Ток проникает глубже в деталь. При длительном нагреве тепло может перейти в соседние части соединения.';
      high = 'Ток сосредоточен у поверхности. При наружном нагреве посадочная поверхность может остаться холодной.';
      check = 'Проверьте доступ для ручного индуктора и разницу температур между деталями к моменту разборки.';
      reason =
        'Для работы на собранном узле в каталоге есть ручные установки ЛН. В пределах их диапазона частоту уточняют по толщине детали и времени нагрева.';
    }
    if (op === 'hard' && (!r.mat.c || r.mat.c < 0.35)) {
      need = 'Закаливаемость этой марки нужно подтвердить отдельно.';
      check = 'Проверьте, достижима ли требуемая твёрдость для этого материала. Глубина проникновения тока этого не показывает.';
    }
    if (sh === 'flat' || sh === 'face' || sh === 'square') check += ' Отдельно проверьте кромки и углы.';
    if (sh === 'mass' && op === 'hard' && (r.mat.c ?? 0) >= 0.35) need = 'Для закалки укажите размеры и требуемый слой на чертеже.';
    if (sh === 'tube' && op !== 'fit') check += ' Для тонкой стенки важна сторона, с которой расположен индуктор.';
    if (op === 'fit' && sh !== 'tube') {
      need = 'При сборке с натягом контролируют изменение посадочного размера. Для отверстия важна толщина стенки вокруг него.';
      low = 'Ток проникает глубже. Это помогает прогреть массивную деталь по сечению.';
      high = 'Ток сосредоточен ближе к поверхности. По температуре снаружи можно переоценить расширение всего сечения.';
      check = 'Для втулки или кольца выберите форму «Труба / кольцо» и укажите оба диаметра. Проверьте фактическое изменение посадочного размера.';
    }
    const scoped = valid && m !== undefined;
    let lead, heading;
    if (scoped) {
      const b = band(m);
      heading = 'Почему выбран диапазон ' + b;
      if (manual) {
        heading = 'Что изменится при частоте ' + fxFreq(t.freq);
        lead = 'Вы задали ' + fxFreq(t.freq) + '. Это значение входит в диапазон ' + b + ' установки ' + m.name + '.';
        lead += ' ' + fxReason(r, m);
      } else {
        if (fxAuto(m)) {
          heading = 'Почему для пробы мы предлагаем ' + fxFreq(m.point.f!);
          lead = fxExplain(r, m);
        } else {
          heading = 'Как уточнить частоту для детали';
          lead = fxReason(r, m);
          if (op === 'braze' || op === 'repair' || op === 'fit') lead += ' ' + reason;
        }
      }
    } else {
      heading = manual ? 'Как оценить частоту ' + fxFreq(t.freq) : 'Что важно при выборе частоты';
      lead = manual
        ? 'Частота ' +
          fxFreq(t.freq) +
          ' задана в условиях подбора. ' +
          (m && !m.b.some((b) => t.freq >= b[0] && t.freq <= b[1])
            ? 'Диапазон частот ' + m.name + ' — ' + m.b.map((a) => a.join('–')).join(' или ') + ' кГц.'
            : r.blocks.find((x) => x.includes('вне доступных'))
              ? 'В доступных исполнениях для этой задачи и сети такой частоты нет.'
              : 'Чтобы рекомендовать установку, нужно проверить и остальные ограничения.')
        : 'Текущие параметры не позволяют подтвердить установку. Проверьте ограничения в результате подбора.';
    }

    let hardware = '';
    if (scoped) {
      if (m.b.length > 1) {
        const other = m.b.find((b) => b[0] !== m.band[0]);
        hardware =
          'У ' +
          m.name +
          ' диапазон ' +
          other!.join('–') +
          ' кГц относится к другому исполнению.' +
          (m.point.f === 20 ? ' 20 кГц — общая граница двух версий. Исполнение уточняют по нагрузке.' : '');
      }
    } else if (!manual) hardware = 'Показан принцип выбора без привязки к модели.';
    let material = '';
    if (source.state === 'hot')
      material = 'Выше точки Кюри сталь теряет ферромагнитные свойства. Поэтому глубина проникновения тока меняется даже при постоянной частоте.';
    if (source.state === 'hot' && r.bulk && scoped && sh !== 'mass') {
      const active = fxStart(m),
        dep = skin(active, source.rho, source.mu);
      const levels: Record<string, number> = { bar: t.d / 2, square: t.width / 2, tube: (t.d - t.inside) / 2, ball: t.d / 2, flat: t.thick / 2 };
      const level = levels[sh];
      if (level > dep * 2)
        material =
          'Для горячей стали при ' +
          fxFreq(active) +
          ' расчётная глубина проникновения тока составляет около ' +
          fxUnit(dep) +
          '. Внутрь заготовки тепло поступает в том числе за счёт теплопроводности.';
      else material = 'Глубина проникновения сопоставима с размером сечения или больше него. Влияние формы нужно проверить на самой детали.';
      need = goal + geom[1] + '.';
    }

    if (t.mat === 'ss')
      material = 'Для аустенитной стали AISI 304 используем свойства слабомагнитного материала. После холодной деформации их стоит уточнить.';
    if (t.mat === 'own') material = 'Для вашей марки нужны электрические и магнитные свойства при рабочей температуре.';
    if (sh === 'mass' && scoped && !manual) heading = 'Что уточнить для выбора частоты';
    if (scoped && manual && op !== 'hard' && r.bulk)
      lead +=
        m.band[0] === 20
          ? ' Более высокая частота смещает нагрев к поверхности. Для сквозного нагрева стоит сравнить с исполнением 15–20 кГц.'
          : ' При пониженной частоте ток проникает глубже, что помогает прогреть всё сечение.';
    if (scoped && manual && op === 'hard' && sh !== 'mass') lead += ' На результат влияет и время нагрева.';
    if (scoped && fxAuto(m) && m.point.kind === 'case') {
      const f = m.point.f!,
        edge = f === m.band[0] || f === m.band[1];
      material =
        'Глубина проникновения тока показывает, где выделяется основная часть тепла. На глубину закалки также влияют мощность, время нагрева и охлаждение.';
      if (edge) material += ' Выбрана граница диапазона. Возможность работы вблизи неё проверьте под нагрузкой.';
      if (f > m.band[0])
        low =
          'При ' +
          fxFreq(m.band[0]) +
          ' ток проникает примерно на ' +
          fxUnit(skin(m.band[0], source.rho, source.mu)) +
          '. Металл под заданным слоем может нагреться сильнее.';
      if (f < m.band[1])
        high =
          'При ' +
          fxFreq(m.band[1]) +
          ' глубина проникновения тока составит около ' +
          fxUnit(skin(m.band[1], source.rho, source.mu)) +
          '. За ' +
          sec +
          ' поверхность может перегреться, пока металл на глубине ' +
          fxUnit(t.layer) +
          ' ещё недостаточно горячий.';
    }
    if (scoped && fxAuto(m) && m.point.f === m.b[0][0]) low += ' Для более низкой частоты потребуется другая установка.';
    if (scoped && fxAuto(m) && m.point.f === m.b[m.b.length - 1][1]) high += ' Для более высокой частоты потребуется другая установка.';
    if (scoped && manual && !r.bulk && op !== 'hard') lead += ' ' + reason;
    if (op === 'hard' && sh === 'mass' && (r.mat.c ?? 0) >= 0.35) check = 'Глубину закалки проверяют по твёрдости на образце после охлаждения.';
    if (sh === 'tube' && r.bulk) check += ' Это пояснение относится к наружному индуктору.';
    if (t.mat === 'cu' || t.mat === 'al')
      material =
        'У этого металла высокая электропроводность, поэтому ток сосредоточен близко к поверхности. Важны размеры сечения и зазор до индуктора.';
    return { source, geom: geom[0], op, heading, lead, detail: need, low, high, check, hardware, material };
  }

  // Отделяем оценку для пробного нагрева от заданного клиентом условия.
  function fxStart(m: Candidate) {
    return m.point?.f ?? m.band[0];
  }
  function fxAuto(m: Candidate) {
    return m?.point?.f != null && m.point.kind !== 'manual';
  }
  function fxLabel(m: Candidate) {
    return fxAuto(m) ? 'Для пробного нагрева' : m?.point?.kind === 'manual' ? 'Вы задали' : 'Частоту нужно уточнить';
  }
  function fxReason(r: HeatingResult, m: Candidate) {
    const p = m.point,
      t = r.s;
    if (p.kind === 'manual') {
      const auto = trialFrequency({ ...t, freq: 0 }, m);
      const criterion = trialCriterion({ ...t, freq: 0 });
      const flag =
        (criterion.type === 'case' && (t.freq < criterion.lo || t.freq > criterion.hi)) || (criterion.type === 'solid' && t.freq < criterion.lo);
      const base = flag
        ? 'Введённая частота выходит за расчётный ориентир для этой детали. Она использована только как фильтр по каталогу.'
        : 'Вы отобрали модели по частоте. Фактическая частота зависит от индуктора и детали.';
      return (
        base +
        (auto.f && Math.abs(auto.f - t.freq) > 0.000001
          ? ' Для ' + m.name + ' без фильтра ориентир для пробы — ' + fxFreq(auto.f) + ' (' + auto.band.join('–') + ' кГц).'
          : '')
      );
    }
    if (p.kind === 'case')
      return (
        'Цель — закалить слой ' +
        fxUnit(t.layer) +
        '. При этой частоте ток проникает в горячую сталь примерно на ' +
        fxUnit(skin(p.f!, prop.hot.rho, prop.hot.mu)) +
        '. Рабочую частоту уточняют с вашим индуктором.'
      );
    if (p.kind === 'solid')
      return (
        'При этой частоте ток проникает в горячую сталь примерно на ' +
        fxUnit(skin(p.f!, prop.hot.rho, prop.hot.mu)) +
        '. Прогрев ' +
        (r.sh === 'flat' ? 'середины пластины' : 'сердцевины') +
        ' за ' +
        fmt(t.time, 3) +
        ' с нужно проверить на образце.'
      );
    if (p.kind === 'seat')
      return 'Для стенки ' + fxUnit((t.d - t.inside) / 2) + ' сначала проверяют нижнюю границу диапазона. Контролируйте расширение отверстия.';
    if (r.op === 'braze') return 'Для выбора частоты нужны толщина обеих стенок, материалы, расположение шва и форма индуктора.';
    if (r.op === 'repair') return 'Уточните размеры посадки, доступ для индуктора и расположение соседних деталей.';
    const reasons: Record<string, string> = {
      mass:
        r.op === 'hard'
          ? 'Выберите поверхность вала или плоский слой и укажите требуемую глубину закалки.'
          : 'По массе можно оценить мощность. Для частоты укажите форму и размеры сечения.',
      ring: 'Для расчёта по стенке выберите «Труба / кольцо» и укажите оба диаметра.',
      properties: 'Нужны электрические и магнитные свойства металла при нагреве. Для сравнения используйте расчёт глубины проникновения тока.',
      tube: 'Для трубы важны толщина стенки и размеры индуктора. Уточните диаметр витков и длину намотки.',
      ball: 'Для шара нужно знать форму индуктора и распределение зазора по поверхности.',
      temperature: 'Для этой температуры уточните свойства стали в рабочем магнитном поле.',
      geometry: 'Размеры зоны малы относительно заданной глубины. Для проверки формы поля нужен чертёж детали.',
    };
    return reasons[p.reason ?? ''] || 'Проверьте частоту с индуктором на вашей детали.';
  }
  function fxExplain(r: HeatingResult, m: Candidate) {
    const p = m.point,
      t = r.s;
    if (p.kind === 'case') {
      const note = p.limited
        ? ' Из-за размеров зоны мы ограничили расчётную глубину проникновения тока.'
        : p.edge
          ? ' Расчётная точка выходит за границу этого исполнения. Для пробы выбрали ближайшую частоту, при которой глубина проникновения остаётся в пределах 1,2–2 требуемых глубин закалки.'
          : '';
      const sink = r.sh === 'face' ? 'Более холодные слои пластины отводят тепло.' : 'Холодная сердцевина отводит тепло.';
      return (
        sink +
        ' Для первой оценки принимаем глубину проникновения тока в 1,5 раза больше заданной глубины закалки. Получаем ' +
        fxUnit(t.layer) +
        ' × 1,5 ≈ ' +
        fxUnit(p.target!) +
        '. Для горячей стали это около ' +
        fmt(p.ideal!, 1) +
        ' кГц.' +
        note +
        ' При ' +
        fxFreq(p.f!) +
        ' ток проникает примерно на ' +
        fxUnit(skin(p.f!, prop.hot.rho, prop.hot.mu)) +
        '.'
      );
    }
    if (p.kind === 'solid') {
      const flat = r.sh === 'flat',
        square = r.sh === 'square';
      const dim = flat ? 'половину меньшего размера сечения пластины' : square ? 'четверть стороны квадрата' : 'четверть диаметра прутка';
      return (
        'Для охватывающего индуктора выбираем самую низкую частоту в доступном исполнении, при которой расчётная глубина проникновения тока не превышает ' +
        dim +
        ' (' +
        fxUnit(p.room!) +
        '). Так ток проникает глубже, а риск взаимного ослабления токов с противоположных сторон меньше.' +
        (p.f === m.band[0] ? ' Это нижняя граница выбранного исполнения. При проектировании линии можно рассмотреть и более низкую частоту.' : '')
      );
    }
    if (p.kind === 'seat')
      return 'При наружном нагреве кольца тепло должно пройти через стенку к отверстию. Для сравнения берём нижнюю частоту выбранной модели. При одинаковых свойствах металла здесь ток проникает глубже всего в пределах этого диапазона. Скорость расширения зависит и от теплопроводности.';
    return fxReason(r, m);
  }
  function fxLine(r: HeatingResult, m: Candidate) {
    if (!m || m.flaws?.length) return '';
    const p = m.point;
    if (p.kind === 'manual') return fxReason(r, m);
    if (!fxAuto(m)) return 'Частота требует уточнения. ' + fxReason(r, m);
    return 'Ориентир для пробного нагрева — около ' + fxFreq(p.f!) + '. Рабочую частоту проверяют под нагрузкой с индуктором.';
  }
  function fxTag(m: Candidate) {
    if (!m?.point?.f) return '';
    return '<small class="uh-candidate-f">' + (fxAuto(m) ? 'Для пробы ≈ ' : 'Задано ') + fxFreq(m.point.f!) + '</small>';
  }

  // График сравнивает крайние частоты выбранной версии. Ползунок не меняет подбор.
  const fxInside = (f: number, b: number[]) => f >= b[0] - 1e-9 && f <= b[1] + 1e-9;
  function comparisonPoint(f: number, model: Candidate, source: ReturnType<typeof frequencyState>) {
    const value = source.custom ? Math.sqrt(model.band[0] / f) * 100 : skin(f, source.rho, source.mu);
    return { f, value, label: source.custom ? fmt(value, 1) + ' %' : fxUnit(value) };
  }
  function fxCompare(r: HeatingResult, m: Candidate) {
    const source = frequencyState(r),
      a = m.band[0],
      b = m.band[1],
      min = m.b[0][0],
      max = m.b[m.b.length - 1][1];
    const start = fxStart(m);
    const one = comparisonPoint(a, m, source),
      two = comparisonPoint(b, m, source);
    const choice = fxAuto(m),
      mid = choice && start !== a && start !== b ? comparisonPoint(start, m, source) : null;
    const row = (point: ReturnType<typeof comparisonPoint>) => {
      const mark = choice && point.f === start;
      return (
        '<div class="uh-fline' +
        (mark ? ' uh-startline' : '') +
        '"><span>' +
        fxFreq(point.f) +
        '</span><span class="uh-trace"><i style="width:' +
        (100 * point.value) / scale.value +
        '%"></i></span><b>' +
        point.label +
        '</b></div>'
      );
    };
    const scale = comparisonPoint(min, m, source);
    const ab = fmt((1 - two.value / one.value) * 100, 1);
    const foot = source.custom
      ? 'За 100 % принята глубина при ' + fxFreq(a) + '.'
      : r.op === 'hard'
        ? 'Указанные миллиметры относятся к проникновению тока. Фактическую глубину закалки проверяют на образце.'
        : 'Оценка для плоской поверхности. Толщина прогретого слоя зависит и от времени нагрева.';
    const state = source.state === 'hot' ? 'Сталь выше точки Кюри' : source.custom ? 'Относительное изменение' : prop[source.state].name;
    return (
      '<div class="uh-fchart"><h3>Глубина проникновения тока</h3><p class="uh-fsource">' +
      state +
      '</p>' +
      row(one) +
      (mid ? row(mid) : '') +
      row(two) +
      '<p class="uh-fchange">При переходе с ' +
      fmt(a) +
      ' на ' +
      fxFreq(b) +
      ' глубина уменьшается на ' +
      ab +
      ' % при неизменных свойствах металла.</p>' +
      '<div class="uh-fdemo"><div class="uh-fbar"><label for="uh-fslide">Сравнить частоты</label><output id="uh-fread" for="uh-fslide"></output></div><div class="uh-fnow" aria-hidden="true"><i id="uh-fnowbar"></i></div>' +
      '<input type="range" id="uh-fslide" min="' +
      min +
      '" max="' +
      max +
      '" step="any" value="' +
      start +
      '" aria-describedby="uh-fstatus">' +
      '<div class="uh-fends"><span>' +
      fxFreq(min) +
      '</span><span>' +
      fxFreq(max) +
      '</span></div>' +
      '<p id="uh-fstatus"></p><p id="uh-fdelta"></p><button type="button" class="uh-link uh-restore" data-action="return-point" aria-controls="uh-fslide">Вернуть ' +
      fxFreq(start) +
      '</button><p class="uh-ftip">Ползунок не меняет выбранную модель и заявку.</p></div>' +
      '<p class="uh-ftip">' +
      foot +
      '</p><button type="button" class="uh-link" data-action="inspect-band">Изменить свойства металла ' +
      right +
      '</button></div>'
    );
  }
  function fxLive() {
    const input = el('fslide');
    if (!input || mode === 'depth' || !current || !result) return;
    const f = Number(input.value),
      m = current,
      ref = frequencyState(result),
      p = comparisonPoint(f, m, ref);
    const matched = m.b.filter((b) => fxInside(f, b));
    let remark = 'В пределах ' + band(m) + '.';
    if (matched.length > 1) remark = 'Общая граница двух исполнений. Версию уточняют по нагрузке.';
    else if (!fxInside(f, m.band))
      remark = matched.length ? 'Нужно другое исполнение ' + m.name + ' — ' + matched[0].join('–') + ' кГц.' : 'Вне диапазонов этой модели.';
    const delta = (100 * p.value) / comparisonPoint(+input.min, m, ref).value;
    el('fnowbar').style.width = delta + '%';
    el('fnowbar').classList.toggle('uh-altband', !fxInside(f, m.band));
    const val = fxFreq(f) + ' → ' + p.label;
    el('fread').textContent = val;
    const refF = fxStart(m),
      mult = Math.sqrt(refF / f);
    const restore = el('frequency').querySelector<HTMLButtonElement>('[data-action="return-point"]')!;
    restore.disabled = Math.abs(refF - f) < 1e-7;
    el('fdelta').textContent =
      Math.abs(refF - f) < 1e-7
        ? fxAuto(m)
          ? 'Начните сравнение с пробной частоты ' + fxFreq(refF) + '.'
          : 'Для сравнения с частотой ' + fxFreq(refF) + ' сдвиньте ползунок.'
        : 'По сравнению с ' +
          fxFreq(refF) +
          ' глубина проникновения ' +
          (mult > 1 ? 'больше' : 'меньше') +
          ' на ' +
          fmt(Math.abs(mult - 1) * 100, 2) +
          ' %.';

    input.setAttribute('aria-valuetext', fxFreq(f) + ', глубина ' + p.label);
    el('fstatus').textContent = remark;
    el('fstatus').classList.toggle('uh-altband', !fxInside(f, m.band));
  }
  function fxBlock(r: HeatingResult, m: Candidate | undefined, valid: boolean) {
    const box = el('frequency'),
      t = r.s;
    const matched = valid && m !== undefined;
    const k = frequencyAdvice(r, m, matched),
      suggested = matched && fxAuto(m);
    const link = suggested
      ? 'Почему выбрана эта частота'
      : matched && t.freq
        ? 'Что будет, если изменить частоту'
        : matched
          ? 'Как уточнить частоту'
          : 'Как частота влияет на нагрев';
    const title = k.heading;
    const summary = matched ? fxReason(r, m) : '';
    const point = matched
      ? '<div id="uh-point" class="uh-point ' +
        (suggested ? 'uh-auto' : '') +
        '"><span>' +
        fxLabel(m) +
        '</span>' +
        (m.point.f ? '<strong>' + (suggested ? '≈ ' : '') + fxFreq(m.point.f!) + '</strong>' : '') +
        '</div>'
      : '';
    const connection = matched ? 'Рабочая частота зависит от индуктора, зазора и детали. Её проверяют под нагрузкой.' : '';
    const badge = r.mat.name + ' · ' + (r.sh === 'mass' ? massName(r.mass) : size(r)) + ' · ' + tasks[r.op].toLowerCase();
    const narrative = k.lead;
    const chart = matched
      ? fxCompare(r, m)
      : '<div class="uh-fchart uh-relative"><h3>Что даёт изменение частоты</h3><p>При неизменных свойствах металла снижение частоты вдвое увеличивает глубину проникновения тока примерно на 41 %. При удвоении частоты глубина уменьшается примерно на 29 %.</p><p>Для выбора установки нужны подходящий диапазон, достаточная мощность и проверка индуктора на детали.</p><button class="uh-link" type="button" data-action="freq-field">К условиям подбора ' +
        right +
        '</button></div>';
    box.innerHTML =
      '<div class="uh-fcontext">' +
      badge +
      '</div><h2 id="uh-ftitle">' +
      title +
      '</h2>' +
      (matched ? '<p class="uh-modelband">' + m.name + ' · ' + band(m) + '</p>' : '') +
      '<div class="uh-flayout"><div class="uh-fcopy"><p class="uh-flead">' +
      k.geom +
      ' ' +
      k.detail +
      '</p>' +
      '<p>' +
      narrative.trim() +
      '</p>' +
      (k.material ? '<p>' + k.material + '</p>' : '') +
      '<dl class="uh-fpairs"><div><dt>Если частота ниже</dt><dd>' +
      k.low +
      '</dd></div><div><dt>Если частота выше</dt><dd>' +
      k.high +
      '</dd></div></dl>' +
      '<p class="uh-fcheck"><b>На пробной детали</b> ' +
      k.check +
      '</p></div>' +
      chart +
      '</div>' +
      '<div class="uh-fend"><p>' +
      k.hardware +
      ' ' +
      connection +
      '</p>' +
      (matched ? '<p>' + k.source.noteText + '</p>' : '') +
      '</div>' +
      '<div class="uh-footlinks"><button class="uh-link" type="button" data-action="to-answer">К результату подбора ↑</button>' +
      (matched ? '<button class="uh-link" type="button" data-action="freq-field">Задать частоту для подбора ' + right + '</button>' : '') +
      '</div>';
    hide(box, false);
    fxLive();
    const reset = t.freq
      ? '<button type="button" class="uh-link uh-autofreq" data-action="auto-frequency">Вернуть автоматический подбор частоты</button>'
      : '';
    return {
      html:
        '<div class="uh-fquick">' +
        point +
        (summary ? '<p>' + summary + '</p>' : '') +
        '<button type="button" class="uh-link" data-action="frequency" aria-controls="uh-frequency">' +
        link +
        ' ' +
        right +
        '</button>' +
        reset +
        '</div>',
      info: k,
    };
  }
  function fxDepthPair(d: DepthResult) {
    const row = (f: number, caption: string) =>
      '<div><dt>' + caption + ' · ' + fxFreq(f) + '</dt><dd>' + fxUnit(skin(f, d.rho, d.mu)) + '</dd></div>';
    if (d.freq < 0.02 || d.freq > 2500)
      return '<p class="uh-sub">При неизменных свойствах металла увеличение частоты в четыре раза уменьшает глубину проникновения тока вдвое.</p>';
    return (
      '<dl class="uh-facts uh-decompare">' +
      row(d.freq / 2, 'Вдвое ниже') +
      row(d.freq * 2, 'Вдвое выше') +
      '</dl><p class="uh-sub">Сравнение при тех же свойствах металла. Эти частоты могут выходить за диапазон конкретной установки.</p>'
    );
  }

  function fxPaper(r: HeatingResult, m: Candidate) {
    const k = frequencyAdvice(r, m, true);
    return (
      '\n\n' +
      (fxAuto(m) ? k.lead + ' ' : '') +
      k.detail +
      '\nПри более низкой частоте\n' +
      k.low +
      '\nПри более высокой частоте\n' +
      k.high +
      '\n' +
      k.check
    );
  }

  function clearMessages() {
    clearTimeout(noticeTimer);
    el('notice').textContent = '';
    hide(el('fallback'), true);
  }
  function announcement(message: string) {
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => {
      el('live').textContent = message;
    }, 350);
  }
  function report(m: HTMLFormElement, id: string, message: InputError | HeatingResult | DepthResult): message is InputError {
    const box = el(id + 'Error'),
      panel = id === 'power' ? el('answer') : el('danswer');
    for (const x of m.querySelectorAll('[aria-invalid]')) {
      x.removeAttribute('aria-invalid');
      x.removeAttribute('aria-describedby');
    }
    hide(box, !('error' in message));
    box.textContent = '';
    if (!('error' in message)) return false;
    const field = m.querySelector('[name="' + message.key + '"]') || m.querySelector('input');
    field?.setAttribute('aria-invalid', 'true');
    field?.setAttribute('aria-describedby', box.id);
    const details = field?.closest('details');
    if (details) details.open = true;
    box.textContent = (tpl[message.key]?.[0] || 'Параметры') + ' · ' + message.error;
    panel.innerHTML = `<div class="uh-empty">${note}<h2>Проверьте исходные данные</h2><p>${box.textContent}</p></div>`;
    hide(el('frequency'), true);
    hide(el('compare'), true);
    hide(el('tools'), true);
    txt = '';
    el('paper').textContent = '';
    if (id === 'power') {
      el('plannote').textContent = '';
      el('geomass').textContent = '';
      el('dutynote').textContent = '';
      el('settingstext').textContent = '';
    }
    return true;
  }
  function lineup(r: HeatingResult) {
    const candidates = r.choices;
    if (!candidates.length) {
      hide(el('compare'), true);
      return;
    }
    el('offers').innerHTML = offers(r);
    el('showall').textContent = 'Все подходящие исполнения (' + candidates.length + ')';
    hide(el('all'), false);
    const entries = candidates.map(
      (
        m,
      ) => `<tr><th scope="row"><a href="${m.url}" target="_blank" rel="noopener">${m.name} ${arrow}</a>${m.cool ? `<small>${m.cool} охлаждение</small>` : ''}</th>
 <td data-caption="Выход">${tiny(m)}</td><td data-caption="Частота">${band(m)}${fxTag(m)}</td><td data-caption="Сеть">${voltage(m)}</td><td data-caption="Нагрев">${range(m.fast, m.slow, m.slow < 1 ? 3 : 1)} с</td><td data-caption="За смену">${interval(m)}</td><td data-caption="Передача">${m.robust ? 'При ' + range(r.s.low, r.s.high, 2) + ' %' : 'От ' + fmt(Math.ceil(m.need * 10 - 1e-8) / 10, 1) + ' % передачи'}</td>
 <td><button class="uh-pick" data-model="${m.key}" aria-pressed="${m.key === current?.key}">${m.key === current?.key ? 'Выбрана' : 'Выбрать'}</button></td></tr>`,
    );
    el('combody').innerHTML =
      `<p>Звёздочкой отмечен выпуск в пределах штатного таймера 1–99 с. Время указано для нагрева на полной выходной мощности при передаче ${range(r.s.low, r.s.high, 2)} % без пауз и запаса. Распределение температуры по сечению и выдержка могут увеличить время цикла.</p>
 <table><thead><tr><th>Установка</th><th>Выходная мощность</th><th>Частота</th><th>Питание</th><th>Нагрев</th><th>За смену</th><th>Передача в металл</th><th>Выбор</th></tr></thead><tbody>${entries.join('')}</tbody></table>`;
    hide(el('compare'), false);
  }
  function output() {
    const r = solve(s);
    if (report(form, 'power', r)) {
      result = undefined;
      current = undefined;
      return;
    }
    result = r;
    hide(el('tools'), false);
    const t = r.s;
    const reverse = mode === 'reverse';
    current = reverse
      ? checkModel(r, machines.find((m) => m.key === s.machine) || machines[0])
      : r.choices.find((i) => i.key === choice) || r.choices[0];
    const m = current;
    const validChoice = !!m && !m.flaws.length;
    el('plannote').textContent = unit(t.shift, 'ч') + ' · ' + unit(r.plan, 'шт.', 0);
    const eff = range(t.low, t.high, 2) + ' %',
      cycle = fmt(r.full, 2) + ' с',
      pv = fmt(r.pv, 1) + ' %';
    const power = pwr(r.lo, r.hi);
    const sizeNote = size(r);
    const shapeText = r.sh === 'mass' ? 'Введена масса зоны' : shapes[r.sh] + ' · ' + sizeNote;
    const thermal = unit(r.q, 'кДж', r.q < 1 ? 4 : 1);
    el('geomass').textContent = r.geo ? 'По размерам ' + massName(r.geo) : '';
    el('settingstext').textContent =
      eff +
      ' · ' +
      (t.grid === 'any' ? 'любая сеть' : t.grid + ' В') +
      (t.margin ? ' · +' + fmt(t.margin) + ' %' : '') +
      (t.freq ? ' · ' + fxFreq(t.freq) : '');
    el('dutynote').textContent =
      'Цикл ' + cycle + ' · ' + (t.rateMode ? 'пауза ' + fmt(r.pause, 2) + ' с' : 'выпуск ' + fmt(r.rate, 2) + ' шт./ч') + ' · включение ' + pv;
    const bandView = m ? band(m) : '';
    const warnList = [...r.warnings];
    if (validChoice && m.p > r.hi * 3) warnList.unshift('Нагрузка мала для этой установки. Проверьте работу на пониженной мощности.');

    if (r.sh === 'mass' && r.op === 'hard') warnList.push('Учитывайте массу только нагреваемой оболочки.');

    const bound = m ? threshold(m.need) : '';
    const more =
      m && !validChoice
        ? m.flaws.join(' ')
        : m
          ? m.robust
            ? 'Расчётной мощности достаточно при передаче в металл ' + eff + '.'
            : 'Нужна передача от ' + bound + ' %. Проверьте на образце.'
          : '';
    const timeNote = validChoice
      ? 'На полной мощности нагрев займёт ориентировочно ' + range(m.fast, m.slow, m.slow < 1 ? 3 : 1) + ' с без выдержки.'
      : '';
    const why = m
      ? m.robust
        ? 'При передаче ' + fmt(t.low) + '\u00a0% расчётное время на полной мощности — ' + fmt(m.slow, m.slow < 1 ? 3 : 1) + '\u00a0с.'
        : more
      : '';
    const tags = m
      ? [
          voltage(m),
          'Продолжительность включения ' + m.pv + '\u00a0%',
          ...(m.d.length && r.hasD ? ['Типовой Ø\u00a0' + m.d.join('–') + '\u00a0мм'] : []),
          ...(m.cool ? [m.cool + ' охлаждение'] : []),
        ]
      : [];
    const altern = r.choices.find((x) => x.key !== m?.key && x.p < m?.p && !x.robust);
    if (validChoice && altern && m.robust && m.fam === altern.fam)
      warnList.unshift(
        'Для ' +
          altern.name +
          ' при нагреве за ' +
          fmt(t.time) +
          ' с потребуется передача от ' +
          threshold(altern.need) +
          ' %' +
          (t.margin ? ' с учётом запаса' : '') +
          '.',
      );
    const fx = fxBlock(r, m, validChoice);
    const view = r.choices.length
      ? `<button class="uh-link" data-action="compare">${'Сравнить варианты (' + r.choices.length + ')'} ${right}</button>`
      : '';
    const bandbutton =
      validChoice && !fx.info.source.custom
        ? `<button class="uh-link" data-action="band">Глубина проникновения при ${fxFreq(fxStart(m))} ${right}</button>`
        : '';
    const showM = reverse
      ? selectedView(r, m)
      : m
        ? `<div class="uh-unit">
   <div><p class="uh-cap">${m === r.choices[0] ? (m.robust ? (t.freq ? 'По заданной частоте и мощности' : m.point.f ? 'Рекомендуемая установка' : 'По расчётной мощности') : 'Только при подтверждении режима') : 'Выбрано для сравнения'}</p>
   <h2><a href="${m.url}" target="_blank" rel="noopener">${m.name} ${arrow}</a></h2>
   <div class="uh-spec">${tiny(m)} <i></i> ${bandView}</div>
   <p class="uh-sub">${tags.join(' · ')}</p>
   <p class="uh-why ${m.robust ? '' : 'uh-amber'}">${why}</p></div>
   <a class="uh-photo" target="_blank" rel="noopener" href="${m.url}"><img src="${m.img}" width="180" height="140" alt="${descriptions[m.fam]} серии ${m.fam}, типовой вид"><span>Пример серии ${m.fam}</span></a></div>`
        : `<div class="uh-no"><h2>Нужен индивидуальный подбор</h2>${r.blocks.map((x) => '<p>' + x + '</p>').join('')}
 ${r.pv > 80 + 1e-6 ? '<button class="uh-link" data-action="pause">Добавить паузу для включения 80 % ' + right + '</button>' : ''}
 <a class="uh-link" href="${r.bulk ? 'https://uralinduktor.ru/products/tiristornye-preobrazovateli-chastoty/dlya-induktsionnyh-nagrevateley/' : base}" target="_blank" rel="noopener">${r.bulk ? 'Источники для линий нагрева' : 'Каталог нагревателей'} ${arrow}</a></div>`;
    const prev = el('answer').querySelector<HTMLDetailsElement>('.uh-breakdown')?.open;
    const steps = [
      ['Заготовка', shapeText],
      ...(r.op === 'hard' && r.sh !== 'mass' ? [['Нагреваемый слой для расчёта мощности', fxUnit(t.warm || t.layer)]] : []),
      ...(validChoice && m.point.f ? [[fxLabel(m), fxFreq(m.point.f!)]] : []),
      ['Расчётная плотность', r.geo ? fmt(r.density) + ' кг/м³' : 'Не используется'],
      ['Масса зоны', massName(r.mass) + (t.measured ? ' · по весам' : r.sh === 'mass' ? ' · введена' : ' · по размерам')],
      ['Изменение температуры', fmt(t.t1 - t.t0, 2) + ' °C'],
      ['Теплота на 1 кг', unit(r.dh, 'кДж/кг', 3) + (r.byHand ? ' · введена' : '')],
      ['Энергия в металле', thermal + ' (' + unit(r.q / 3600, 'кВт·ч', r.q < 3.6 ? 6 : 3) + ')'],
      ['В нагреваемой зоне', unit(r.pMetal, 'кВт', r.pMetal < 1 ? 4 : 2)],
      ['На выходе без запаса', pwr(r.pMin, r.pMax)],
      ['Запас при подборе', fmt(t.margin) + ' %'],
      ['Требуется на выходе', power],
      ['Выпуск за час', fmt(r.rate, 2) + ' шт. · ' + unit(r.rate * r.mass, 'кг', 2) + ' металла'],
      ['Доля времени под нагрузкой', pv],
      ['Рабочее время за смену', unit(t.shift, 'ч')],
      ['По плану', unit(r.plan, 'шт.', 0)],
      ['Энергия на выходе', span(r.atOutput, 4) + ' кВт·ч'],
      ...(r.energy ? [['Энергия из сети на деталь', span(r.energy, 4) + ' кВт·ч']] : []),
      ...(validChoice
        ? [
            ['При полной мощности', range(m.fast, m.slow, m.slow < 1 ? 3 : 1) + ' с на нагрев'],
            ['Передача для выбранной модели', 'от ' + bound + ' % с учётом запаса'],
          ]
        : []),
    ];
    el('answer').innerHTML = `<div class="uh-board">
   <div class="uh-art">${shapeSvg(r)}<div class="uh-partnote">${r.sh === 'mass' ? 'Условный эскиз' : 'Эскиз без масштаба'}<span class="uh-size"> · ${r.sh === 'mass' ? massName(r.mass) : sizeNote}</span></div></div>
   <div class="uh-mainvalue"><p>${reverse ? 'Время по балансу энергии' : 'Требуется на выходе' + (t.margin ? ' с запасом' : '')}</p><strong>${reverse ? times(m) : power}</strong><p>${massName(r.mass)} · ${fmt(t.t0)} → ${fmt(t.t1)} °C</p><p>${reverse ? tiny(m) + ' · цель ' + fmt(t.time) + ' с' : fmt(t.time) + ' с нагрева · ' + fmt(r.rate, 2) + ' шт./ч'}</p></div>
   </div><div class="uh-result">${showM}${fx.html}${detailsBlock(r, validChoice ? m : null)}
   <div class="uh-links">${view}${bandbutton}</div>
   <button class="uh-primary" data-action="ask">${validChoice ? 'Запросить коммерческое предложение' : 'Запросить подбор у инженера'} ${right}</button>
   <div class="uh-advice">${note}<div>${warnList.map((x) => '<p>' + x + '</p>').join('')}</div></div>
   <details class="uh-breakdown" ${prev ? 'open' : ''}><summary>Как получен результат</summary>
   <dl>${steps.map(([title, value]) => '<div><dt>' + title + '</dt><dd>' + value + '</dd></div>').join('')}</dl>
   <p>Для расчёта выходной мощности делим ${thermal} на ${fmt(t.time)} с и на долю передачи в металл (${eff}). ${t.margin ? 'Затем добавляем ' + fmt(t.margin) + ' % запаса. ' : ''}Потребляемая из сети мощность рассчитывается отдельно.</p>
   ${validChoice ? '<p>Для серии ' + m.fam + ' выбран диапазон ' + bandView + '. Рабочую частоту внутри диапазона определяет нагрузка на индуктор.' + (m.b.length > 1 ? ' Диапазоны 15–20 и 20–50 кГц относятся к разным аппаратным версиям.' : '') + '</p>' : ''}
   </details></div>`;
    lineup(r);
    txt = [
      'Операция — ' + tasks[t.task].toLowerCase() + '.',
      'Материал — ' +
        (t.mat === 'own' ? 'по своим данным' : r.mat.name.toLowerCase().replace('aisi', 'AISI')) +
        '. ' +
        (r.sh === 'mass' ? '' : shapeText + '. ') +
        (r.op === 'hard' && r.sh !== 'mass' ? 'Для мощности принят слой ' + fxUnit(t.warm || t.layer) + '. ' : '') +
        'Масса зоны ' +
        massName(r.mass) +
        '.' +
        (t.mat === 'own' && r.geo ? ' Плотность ' + fmt(r.density) + ' кг/м³.' : ''),
      'Температура ' +
        fmt(t.t0) +
        ' → ' +
        fmt(t.t1) +
        ' °C. Нагрев ' +
        fmt(t.time) +
        ' с, пауза ' +
        fmt(r.pause, 2) +
        ' с. ' +
        fmt(r.rate, 2) +
        ' шт./ч. Доля времени под нагрузкой ' +
        pv +
        '.',
      'Передача в металл ' +
        eff +
        ', запас ' +
        fmt(t.margin) +
        ' %. ' +
        (t.grid === 'any' ? 'Ограничений по сети не задано.' : 'Сеть ' + t.grid + ' В.') +
        (t.freq ? ' Заданная частота ' + fmt(t.freq, 5) + ' кГц.' : '') +
        (r.manual ? ' Охлаждение ' + (t.cool === 'any' ? 'любое' : t.cool) + '.' : ''),
      'Прирост энтальпии ' +
        unit(r.dh, 'кДж/кг', 3) +
        (r.byHand ? ' (введён вручную)' : '') +
        '. ' +
        thermal +
        ' на деталь. Полезная мощность ' +
        unit(r.pMetal, 'кВт', 3) +
        '. Требуется на выходе преобразователя ' +
        power +
        '.',
      m ? 'Для проверки — ' + modelText(m) + '. ' + timeNote + ' ' + more + ' ' + m.url : r.blocks.join(' '),
      validChoice ? fxLine(r, m) : '',
      'План за ' +
        unit(t.shift, 'ч') +
        ' — ' +
        unit(r.plan, 'шт.', 0) +
        '.' +
        (validChoice ? ' На полной мощности с паузой по циклу — ' + interval(m) + '.' : ''),
      ...(reverse ? ['Расчётная масса за ' + unit(t.time, 'с') + ' по энергии — ' + span(m.cap, 4) + ' кг.'] : []),
      energyText(r),
      ...(validChoice && !m.good ? [boiler(m)] : []),
      ...warnList,
    ]
      .filter(Boolean)
      .join('\n');
    announcement(
      power +
        '. ' +
        (m ? m.name + ' ' + more + (validChoice && m.point?.f ? ' ' + fxLabel(m) + ' ' + fxFreq(m.point.f!) + '.' : '') : r.blocks.join(' ')),
    );
  }
  function plot(z: DepthResult) {
    const x = (i: number) => 52 + i * 118,
      y = (i: number) => 175 - 141 * Math.exp(-i);
    const coords = Array.from({ length: 91 }, (_, k) => x(k / 30).toFixed(2) + ',' + y(k / 30).toFixed(2)).join(' ');
    return `<svg class="uh-curve" viewBox="0 0 440 226" role="img" aria-label="Плотность тока в процентах от поверхностной. На глубине ${fmtD(z.delta)} мм остаётся 37 процентов.">
 <defs><linearGradient id="uh-fade" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#f3ab60" stop-opacity=".4"/><stop offset="1" stop-color="#f8ca89" stop-opacity=".02"/></linearGradient></defs>
 <g font-size="12" fill="#c6dde6"><text x="12" y="14">Плотность тока, %</text><text x="405" y="218" text-anchor="end">Глубина, мм</text>
 ${[0, 1, 2, 3].map((i) => `<path d="M${x(i)} 30V175" stroke="#487181"/><text x="${x(i)}" text-anchor="middle" y="194">${fmtD(i * z.delta)}</text>`).join('')}
 ${[0, 37, 100].map((i) => `<path d="M52 ${175 - i * 1.41}H406" stroke="#487181"/><text y="${179 - i * 1.41}" x="43" text-anchor="end">${i}</text>`).join('')}</g>
 <polygon fill="url(#uh-fade)" points="52,175 ${coords} 406,175"/><polyline fill="none" points="${coords}" stroke="#ffb66f" stroke-width="3"/><path d="M170 175V${y(1)}H52" fill="none" stroke-dasharray="4 4" stroke="white"/>
 <circle cx="170" cy="${y(1)}" r="4.5" fill="#ffb66f" stroke="white"/><text fill="white" x="184" y="112" font-size="14" font-weight="600">δ = ${fmtD(z.delta)} мм</text></svg>`;
  }
  function depthOutput() {
    hide(el('frequency'), true);
    const d = depth(z);
    const model = prop[z.state];
    el('dhelp').textContent =
      (z.state === 'custom'
        ? 'Введите свойства материала при расчётной температуре.'
        : z.state === 'cold'
          ? 'У холодной стали проницаемость зависит от магнитного поля. Значение 40 дано для примера.'
          : z.state === 'hot'
            ? 'Для горячей стали выше точки Кюри в примере приняты удельное сопротивление 1 мкОм·м и относительная магнитная проницаемость 1.'
            : 'В расчёте используются свойства металла при выбранной температуре. Для другой температуры задайте соответствующие значения.') +
      (z.state === 'custom' ? '' : ' Значения можно изменить.');
    if (report(df, 'depth', d)) {
      penetration = undefined;
      return;
    }
    penetration = d;
    hide(el('compare'), true);
    hide(el('tools'), false);
    if (!d.inverse) {
      el('slide').value = String(Math.max(0, Math.min(300, Math.round(100 * Math.log10(d.freq)))));
      el('slide').setAttribute('aria-valuetext', fmt(d.freq, 5) + ' кГц');
      hide(el('slidebox'), d.freq < 1 || d.freq > 1000);
    }
    const inRange = !!d.matches.length;
    const explain = `На глубине ${fmtD(d.delta)} мм плотность тока падает до 37 % от поверхностной. По расчёту в этом слое выделяется около 86 % мощности.`;
    const ftxt = fmt(d.freq, d.freq < 0.01 ? 8 : 4) + ' кГц';
    const isEdited = +d.rho !== model.rho || +d.mu !== model.mu;
    const propName = isEdited ? 'Параметры заданы вручную' : model.name;
    const useFreq = Math.round(d.freq * 1e7) / 1e7;
    el('danswer').innerHTML =
      `<div class="uh-board uh-graph"><div class="uh-mainvalue"><p>${d.inverse ? 'Расчётная частота' : 'Глубина проникновения тока'}</p><strong>${d.inverse ? ftxt : fmtD(d.delta) + ' мм'}</strong><p>${d.inverse ? 'Для глубины ' + fmtD(d.delta) + ' мм' : 'При частоте ' + ftxt}</p></div>${plot(d)}</div>
 <div class="uh-result"><h2>${inRange ? 'Серии с этой частотой' : 'Проверьте диапазон частот'}</h2>
 <p>${inRange ? 'Подходят по диапазону частот. Для проверки мощности и назначения перенесите частоту в подбор.' : 'Среди 25 исполнений такой частоты нет. Передайте задачу инженеру для подбора специального исполнения.'}</p>
 ${fxDepthPair(d)}
 <div class="uh-families">${d.matches.map((f) => `<a href="${base + src[f]}/" target="_blank" rel="noopener">${f} ${arrow}</a>`).join('')}</div>
 ${inRange ? `<button type="button" class="uh-primary" data-apply="${useFreq}">Учесть ${ftxt} при подборе ${right}</button>` : '<button class="uh-primary" data-action="ask">Подготовить запрос ' + right + '</button>'}
 ${inRange ? '<p class="uh-sub uh-transfer">Материал для подбора — ' + mats[s.mat].name.toLowerCase().replace('aisi', 'AISI') + '. Переносится только частота.</p>' : ''}
 <div class="uh-advice">${note}<div><p>${explain}</p><p>Это оценка распределения тока. Она не определяет толщину закалённого слоя. Для малых сечений, кромок и отверстий модель приближённая.</p></div></div></div>`;
    txt = [
      propName + '. Удельное сопротивление ' + fmt(d.rho, 7) + ' мкОм·м. Относительная магнитная проницаемость ' + fmt(d.mu, 5) + '.',
      'Частота ' + ftxt + '. Глубина проникновения тока ' + fmtD(d.delta) + ' мм. ' + explain,
      inRange ? 'По частоте доступны серии ' + d.matches.join(', ') + '.' : 'Нужна индивидуальная проверка частоты.',
      'Расчёт не определяет глубину закалки.',
    ].join('\n');
    announcement('Частота ' + ftxt + '. Глубина проникновения тока ' + fmtD(d.delta) + ' мм.');
  }
  function update() {
    clearMessages();
    if (mode !== 'depth') output();
    else depthOutput();
    el('paper').textContent = txt
      ? txt +
        (mode !== 'depth' && current && result && !current.flaws.length ? fxPaper(result, current) : '') +
        '\n\nПредварительная оценка.\nУралИндуктор · info@uralinduktor.ru · +7 (351) 211-65-97'
      : '';
  }

  function got(n: string) {
    const node = el(n);
    node.focus({ preventScroll: true });
    node.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  function readMode(id: Mode) {
    const param = new URLSearchParams(),
      state = id === 'depth' ? z : s;
    param.set('view', id);
    for (const [k, v] of Object.entries(state)) {
      if (['avg', 'seconds'].includes(k)) continue;
      if (typeof v === 'boolean') param.set(k, v ? '1' : '0');
      else if (Number.isFinite(number(v))) param.set(k, String(number(v)));
      else if (['task', 'mat', 'shape', 'grid', 'cool', 'state', 'method', 'machine'].includes(k)) param.set(k, String(v));
    }
    if (id === 'power' && current) param.set('model', current.key);
    const link = new URL(location.href);
    link.search = '';
    link.hash = 'uh?' + param.toString();
    return link.href;
  }
  function restore() {
    if (!location.hash.startsWith('#uh?')) return;
    const q = new URLSearchParams(location.hash.slice(4)),
      view = q.get('view'),
      id: Mode = view === 'depth' || view === 'reverse' ? view : 'power';
    const task = q.get('task') ?? 'forge';
    const valid: Record<string, string[]> = {
      machine: machines.map((m) => m.key),
      method: ['conversion', 'meter'],
      task: Object.keys(tasks),
      mat: Object.keys(mats),
      shape: Object.keys(shapes),
      grid: ['any', '220', '380'],
      cool: ['any', 'встроенное', 'внешнее'],
      state: Object.keys(prop),
    };
    function read<T extends HeatingInput | DepthInput>(v: T): T {
      for (const key of Object.keys(v)) {
        const u = q.get(key);
        if (u == null) continue;
        if (Object.hasOwn(valid, key)) {
          if (valid[key].includes(u)) Reflect.set(v, key, u);
        } else if (typeof Reflect.get(v, key) === 'boolean') Reflect.set(v, key, u === '1');
        else if (Number.isFinite(number(u)) && number(u) < 1e9) Reflect.set(v, key, number(u));
      }
      return v;
    }
    if (id === 'depth') {
      z = read(defDepth());
      syncD();
    } else {
      s = read(init(Object.hasOwn(tasks, task) ? task : 'forge'));
      if (!allowed(s.task).includes(s.shape)) s.shape = init(s.task).shape;
      unedited = q.size <= 2;
      choice = q.get('model');
      sync();
    }
    choose(id);
    if (id !== 'depth' && q.get('part') === 'frequency' && !el('frequency').hidden)
      requestAnimationFrame(() => {
        if (location.hash.startsWith('#uh?') && !el('frequency').hidden) got('frequency');
      });
  }
  function invalidate() {
    choice = null;
    unedited = false;
    el('example').textContent = 'При смене операции загрузится новый пример.';
  }
  function touch() {
    if (location.hash.startsWith('#uh?')) history.replaceState(history.state, '', location.pathname + location.search + '#induction');
  }
  function changePower(e: { target: EventTarget | null }) {
    const a = e.target as HTMLInputElement,
      k = a.name === 'inputMethod' ? 'method' : a.name;
    if (!k || ['avg', 'seconds'].includes(k)) return;
    el('trialstatus').textContent = '';
    if (
      s.calibrated &&
      [
        'grid',
        'cool',
        'time',
        'task',
        'mat',
        'd',
        'width',
        'inside',
        'len',
        'layer',
        'warm',
        'thick',
        'mass',
        'measured',
        'density',
        'enthalpy',
        'hand',
        't0',
        't1',
        'machine',
        'freq',
      ].includes(k)
    ) {
      s.low = s.prevLow ?? 45;
      s.high = s.prevHigh ?? 60;
      s.calibrated = false;
      field('low').value = String(s.low).replace('.', ',');
      field('high').value = String(s.high).replace('.', ',');
      el('trialstatus').textContent = 'Параметры изменились. Для нового режима долю нужно подтвердить заново.';
    }
    if (['low', 'high'].includes(k)) s.calibrated = false;
    if (s.meter !== '' && !['tariff', 'shift', 'meter', 'method', 'pause'].includes(k)) {
      s.meter = '';
      if (field('meter')) field('meter').value = '';
    }
    touch();
    invalidate();
    if (k === 'task') {
      const keep = mode === 'reverse' ? s.machine : null;
      s = init(a.value);
      if (keep) s.machine = keep;
      unedited = true;
      el('extra').open = false;
      el('test').open = false;
      sync();
    } else if (k === 'measured' || k === 'hand' || k === 'rateMode') {
      if (k === 'rateMode' && result) {
        if (a.checked) s.rate = Math.floor(result.rate * 1e8 + 1e-7) / 1e8;
        else s.pause = Math.ceil(result.pause * 1e7 - 1e-8) / 1e7;
      }
      if (k === 'measured' && a.checked && result?.geo) s.mass = Number(result.geo.toFixed(6));
      if (k === 'hand' && a.checked && result?.dh) s.enthalpy = Number(result.dh.toFixed(5));
      s[k] = a.checked;
      sync();
      if (a.checked && k === 'measured') el('p-scale')?.focus();
    } else {
      s[k] = a.value;
      if (k === 'method') {
        s.conversion = '';
        s.meter = '';
        sync();
      } else if (k === 'mat') {
        s.hand = false;
        s.measured = false;
        if (s.mat === 'own') {
          s.enthalpy = '';
          s.density = '';
        }
        sync();
      } else if (['t0', 't1'].includes(k) && (s.hand || s.mat === 'own')) {
        s.enthalpy = '';
        field('enthalpy').value = '';
      } else if (s.measured && (dims[s.shape].includes(k) || k === 'warm') && k !== 'mass') {
        s.measured = false;
        el('measured').checked = false;
        hide(el('weightfield'), true);
      }
    }
    update();
  }
  function changeD(e: Event) {
    const a = e.target as HTMLInputElement,
      k = a.name;
    touch();
    if (a === el('slide')) {
      z.freq = Number((10 ** (Number(a.value) / 100)).toFixed(3));
      field('freq', df).value = String(z.freq).replace('.', ',');
    } else if (k === 'state') {
      z.state = a.value;
      if (z.state !== 'custom') {
        z.rho = prop[z.state].rho;
        z.mu = prop[z.state].mu;
      }
      syncD();
    } else if (k) {
      if (k === 'delta' || k === 'freq' || k === 'rho' || k === 'mu') z[k] = a.value;
      if (['rho', 'mu'].includes(k)) {
        z.state = 'custom';
        el('state').value = 'custom';
      }
    }
    update();
  }
  form.addEventListener('input', changePower);
  df.addEventListener('input', changeD);
  [form, df].forEach((f) =>
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      update();
      if (f === form ? !result : !penetration) {
        f.querySelector<HTMLElement>('[aria-invalid]')?.focus();
        return;
      }
      got(f === form ? 'answer' : 'danswer');
    }),
  );
  function refreshMail() {
    el('mail').href =
      'mailto:info@uralinduktor.ru?subject=' +
      encodeURIComponent('Подбор индукционного нагревателя') +
      '&body=' +
      encodeURIComponent(el('letter').value.replace(/\r?\n/g, '\r\n'));
  }
  const lead = document.querySelector<HTMLTextAreaElement>('#leadgen textarea[name="task"]');
  const launch = $('[data-action="transfer"]', host)!;
  let lastRequest = '';
  function ask(quote = '') {
    el('letter').value =
      'Здравствуйте! ' +
      (quote
        ? 'Прошу проверить, подходит ли ' + quote + ' для моей детали, и рассчитать стоимость комплекта с индуктором.'
        : 'Прошу подобрать установку с индуктором и рассчитать стоимость комплекта.') +
      '\n\n' +
      txt +
      '\n\nУточните, пожалуйста, исполнение и срок поставки.\nПредприятие и контакт для ответа — ';
    hide(launch, !lead);
    if (lead) {
      el('dialognote').textContent = 'Проверьте расчёт. Перенесите его в описание задачи на сайте или откройте письмо. Отправку подтверждаете вы.';
      el('mail').className = 'uh-bare';
      el('letter').value = el('letter').value.replace('\nПредприятие и контакт для ответа — ', '');
    }
    refreshMail();
    el('letterstatus').textContent = '';
    el('dialog').showModal();
  }
  el('letter').addEventListener('input', refreshMail);
  async function copy(kind: string) {
    const letter = kind === 'letter',
      box = el(letter ? 'letterstatus' : 'notice');
    const v = letter ? el('letter').value : kind === 'link' ? readMode(mode) : txt;
    const fallback = letter ? el('letter') : el('copyfield');
    try {
      await navigator.clipboard.writeText(v);
    } catch {
      if (!letter) {
        hide(el('fallback'), false);
        fallback.value = v;
      }
      fallback.focus();
      fallback.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch {}
      if (!ok) {
        box.textContent = 'Скопируйте выделенный текст.';
        return;
      }
      if (!letter) hide(el('fallback'), true);
    }
    const messages: Record<string, string> = {
      letter: 'Текст скопирован',
      copy: 'Расчёт скопирован',
      link:
        location.protocol === 'file:'
          ? 'Ссылка скопирована для этого компьютера'
          : location.hostname === '127.0.0.1'
            ? 'Локальная ссылка скопирована'
            : 'Ссылка скопирована',
    };
    box.textContent = messages[kind];
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => {
      box.textContent = '';
    }, 4500);
  }
  el('frequency').addEventListener('input', (e) => {
    if (e.target instanceof HTMLInputElement && e.target.id === 'uh-fslide') {
      e.target.value = String(Number(e.target.value).toFixed(1));
      fxLive();
    }
  });
  el('frequency').addEventListener('keydown', (e) => {
    const a = e.target;
    if (!(a instanceof HTMLInputElement) || a.id !== 'uh-fslide') return;
    const delta = { ArrowUp: 1, ArrowRight: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!delta) return;
    e.preventDefault();
    a.value = String((+a.value + delta * (e.shiftKey ? 0.1 : 1)).toFixed(1));
    fxLive();
  });
  host.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('button') : null;
    if (!b || b.getAttribute('type') === 'submit') return;
    const a = b.dataset.action;
    if (a === 'frequency') {
      got('frequency');
      return;
    }
    if (a === 'auto-frequency') {
      const input = el('p-freq');
      input.value = '';
      changePower({ target: input });
      got('answer');
      return;
    }
    if (a === 'return-point' && current) {
      const input = el('fslide');
      input.value = String(fxStart(current));
      fxLive();
      input.focus({ preventScroll: true });
      return;
    }
    if (a === 'to-answer') {
      got('answer');
      return;
    }
    if (a === 'freq-field') {
      el('extra').open = true;
      const input = el('p-freq');
      input.focus({ preventScroll: true });
      input.scrollIntoView({ block: 'center' });
      return;
    }
    if (a === 'ask') return ask(mode !== 'depth' && current && !current.flaws?.length ? name(current) : '');
    if (a === 'transfer' && lead) {
      const v = el('letter').value.trim();
      if (!v) {
        el('letterstatus').textContent = 'Введите текст запроса.';
        return;
      }
      const last = lead.value;
      if (last && last !== lastRequest && last !== v) {
        if (!window.confirm('В описании уже есть текст. Заменить его новым расчётом?')) return;
      }
      if (lead.maxLength > 0 && v.length > lead.maxLength) {
        el('letterstatus').textContent = 'Сократите запрос до ' + lead.maxLength + ' символов или отправьте по почте.';
        return;
      }
      lastRequest = v;
      lead.value = v;
      lead.dispatchEvent(new Event('input', { bubbles: true }));
      el('dialog').close();
      lead.focus({ preventScroll: true });
      lead.scrollIntoView({ block: 'center' });
      return;
    }
    if (a === 'trial') {
      const r = solve(s);
      const status = el('trialstatus');
      if ('error' in r) {
        status.textContent = 'Сначала исправьте параметры детали и режима.';
        return;
      }
      const t = trial(r, field('avg').value, field('seconds').value);
      if ('error' in t) {
        status.textContent = (t.key === 'avg' ? 'Мощность. ' : t.key === 'seconds' ? 'Время. ' : '') + t.error;
        return;
      }
      if (!s.calibrated) {
        s.prevLow = s.low;
        s.prevHigh = s.high;
      }
      s.calibrated = true;
      s.low = s.high = t.transfer;
      field('low').value = field('high').value = String(s.low).replace('.', ',');
      touch();
      invalidate();
      update();
      status.textContent = 'Принято ' + fmt(s.low, 4) + ' %. Результат этого опыта применим только к тем же условиям.';
      return;
    }
    if (b.dataset.quote && result) {
      const hold = txt;
      const row = result.choices.find((m) => m.key === b.dataset.quote);
      if (!row) return;
      const text = [
        ...hold.split('\n').slice(0, 4),
        modelText(row) + '. ' + row.url,
        fxLine(result, row),
        'Нагрев при полной мощности ' +
          times(row) +
          '. За ' +
          unit(result.s.shift, 'ч') +
          ' — ' +
          interval(row) +
          '. План ' +
          unit(result.plan, 'шт.', 0) +
          '.',
        row.robust ? '' : 'Требуется передача от ' + threshold(row.need) + ' %.',
        boiler(row),
        energyText(result),
      ]
        .filter(Boolean)
        .join('\n');
      txt = text;
      ask(name(row));
      txt = hold;
      return;
    }
    if (a === 'close') return el('dialog').close();
    if (a && ['copy', 'link', 'letter'].includes(a)) return copy(a);
    if (a === 'print') return window.print();
    if (a === 'compare') {
      got('compare');
      return;
    }
    touch();
    if (b === el('reset')) {
      if (mode !== 'depth') {
        s = init(s.task);
        el('economy').open = false;
        choice = null;
        unedited = true;
        el('extra').open = false;
        sync();
      } else {
        z = defDepth();
        syncD();
      }
    } else if (b.dataset.shape) {
      if (s.shape === b.dataset.shape) return;
      invalidate();
      if (b.dataset.shape === 'mass' && result?.mass) s.mass = Number(result.mass.toFixed(7));
      s.shape = b.dataset.shape;
      s.measured = false;
      s.meter = '';
      s.warm = '';
      if (s.calibrated) {
        s.low = s.prevLow ?? 45;
        s.high = s.prevHigh ?? 60;
        s.calibrated = false;
      }
      sync();
      $('[data-shape="' + s.shape + '"]', host)!.focus({ preventScroll: true });
    } else if (b.classList.contains('uh-mode')) {
      if (b === el('reverse-tab')) forceMode();
      return choose(b === el('power-tab') ? 'power' : b === el('depth-tab') ? 'depth' : 'reverse');
    } else if (b.dataset.inverse) {
      const rev = b.dataset.inverse === '1';
      if (rev === z.inverse) return;
      if (penetration) {
        z.delta = Number(penetration.delta.toFixed(8));
        z.freq = Number(penetration.freq.toFixed(8));
      }
      z.inverse = rev;
      syncD();
    } else if (b.dataset.model) {
      choice = b.dataset.model;
      choose('power');
      got('answer');
      return;
    } else if ((a === 'band' || a === 'inspect-band') && result && current) {
      const ref = frequencyState(result);
      z = defDepth();
      z.freq = a === 'inspect-band' ? Number(el('fslide').value) : fxStart(current);
      z.state = ref.state;
      z.rho = ref.custom ? '' : ref.rho;
      z.mu = ref.custom ? '' : ref.mu;
      syncD();
      choose('depth');
      got('depth-tab');
      return;
    } else if (a === 'pause' && result) {
      s.rateMode = false;
      s.pause = Math.ceil(result.s.time * 25 - 1e-8) / 100;
      invalidate();
      sync();
    } else if (b.dataset.apply) {
      if (s.calibrated) {
        s.low = s.prevLow;
        s.high = s.prevHigh;
        s.calibrated = false;
      }
      s.meter = '';
      s.freq = Number(b.dataset.apply);
      invalidate();
      sync();
      choose('power');
      el('extra').open = true;
      got('power-tab');
      return;
    } else return;
    update();
  });
  sync();
  syncD();
  hide($('.uh-tabs', host)!, false);
  choose('power');
  return restore;
}
