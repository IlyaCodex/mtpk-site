import { appendAnalytics, getMarketing } from '@mtpk/ui/browser/marketing';
import { transferCalculation } from './calculator-card';
import { $, $$ } from './dom';

/**
 * Опросный лист Tianhua собирает выбранную конфигурацию в одно описание.
 * В заявке оставляем только поля штатной формы, вложения и метки сайта.
 */
export function transformerRequest(fields: FormData, task: string, id: string, file?: File | File[]): FormData {
  const request = new FormData();
  for (const key of ['phone', 'name', 'email', 'consent', 'form_ts', 'source', 'hp_token']) {
    const value = fields.get(key);
    if (typeof value === 'string') request.set(key, value);
  }
  request.set('task', task);
  request.set('request_id', id);
  const files = Array.isArray(file) ? file : file ? [file] : [];
  const batch = files.length > 1 || /\.dwg$/i.test(files[0]?.name ?? '');
  request.set('attachment_count', String(files.length));
  for (const item of files) request.append(batch ? 'files[]' : 'file', item, item.name);
  return request;
}

/** Переносим только доступные для сравнения номиналы. Таблицу и проверку
 * сочетания напряжений и мощности предоставляет скрипт расчёта Tianhua. */
function syncAnnualSelection(root: HTMLElement): void {
  const calculator = window as Window & {
    setAnnual29?: (family: string, kva: string, kv: string, confirmed: boolean) => void;
  };
  const form = $<HTMLFormElement>('#quick-lookup', root);
  if (!form || !calculator.setAnnual29 || !form.matches(':valid')) return;
  const field = (name: string) => $<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`, form)?.value.trim().replace(',', '.') ?? '';
  const power = field('power');
  const hv = field('hv');
  const lv = field('lv');
  if (!power || (lv && Number(lv) !== 400)) return;
  const family = field('family') || $<HTMLSelectElement>('#loss-family', root)?.value;
  if (family) calculator.setAnnual29(family, power, hv || '10', Boolean(hv));
}

const calculatorHash = '#transformatory';
const legacyTarget = /^#(lookup|start|plate31|live30|loss-compare)$/;

function calculatorAddress(hash: string, search: string): string {
  const suffix = hash === '#lookup' ? '' : ':' + hash.slice(1);
  return '/kalkulyatory/' + search + calculatorHash + suffix;
}

/** У прежних ссылок из каталога и сохранённых подборов могут быть параметры в адресе. */
function redirectLegacyTool(): void {
  if (!legacyTarget.test(location.hash) || document.getElementById(location.hash.slice(1))) return;
  location.replace(calculatorAddress(location.hash, location.search));
}

/** Вкладки подбора. Прямые ссылки на сам расчёт и на его поля тоже открывают нужный режим. */
function initToolTabs(root: HTMLElement): void {
  const tabs = $$<HTMLAnchorElement>('.tx-tabs a', root);
  const panels = $$<HTMLElement>('.tx-engineering[data-tool]', root);
  if (!tabs.length || tabs.length !== panels.length) return;
  const embedded = Boolean(root.closest('[data-tool-panel]'));
  const address = (id: string) => embedded ? calculatorHash + (id === 'lookup' ? '' : ':' + id) : '#' + id;
  const show = (panel: HTMLElement) => {
    panels.forEach((item, index) => {
      item.hidden = item !== panel;
      tabs[index]?.setAttribute('aria-current', item === panel ? 'true' : 'false');
    });
  };
  const follow = (scroll: boolean) => {
    if (!root.isConnected) return;
    const [tab, key] = location.hash.split(':');
    if (embedded && tab !== calculatorHash) return;
    const target = document.getElementById(embedded ? key || 'lookup' : location.hash.slice(1));
    const panel = target?.closest<HTMLElement>('[data-tool]');
    if (!target || !panel || !panels.includes(panel)) return;
    show(panel);
    for (const detail of $$<HTMLDetailsElement>('details', panel)) {
      if (detail.contains(target)) detail.open = true;
    }
    if (scroll) {
      const section = target.id === panel.dataset.tool ? $('.tx-tools', root) : target;
      section?.scrollIntoView({ block: 'start' });
    }
  };
  show(panels[0]!);
  follow(Boolean(location.hash && location.hash !== calculatorHash));
  for (const [index, tab] of tabs.entries()) {
    const id = panels[index]!.dataset.tool!;
    tab.href = address(id);
    tab.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      if (id === 'loss-compare' && !panels[0]!.hidden) syncAnnualSelection(root);
      show(panels[index]!);
      history.replaceState(history.state, '', tab.hash);
    });
  }
  // Ссылки на поля и результаты создаются в том числе после изменения номинала.
  if (embedded) root.addEventListener('click', (event) => {
    if (event.defaultPrevented || !(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link || link.closest('.tx-tabs')) return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target || !root.contains(target)) return;
    event.preventDefault();
    const next = address(target.id);
    if (location.hash === next) follow(true);
    else location.hash = next;
  });
  window.addEventListener('hashchange', () => follow(true));
}

/** Иллюстрация и подпись повторяют выбор без подстановки номинала в пустое поле. */
function initTransformerPreview(root: HTMLElement): void {
  const form = $<HTMLFormElement>('#quick-lookup', root);
  const preview = $('.tx-preview', root);
  const caption = $('.tx-preview__name', preview ?? root);
  if (!form || !preview || !caption) return;
  const type = $<HTMLSelectElement>('select[name="family"]', form);
  const power = $<HTMLInputElement>('input[name="power"]', form);
  const preset = new URLSearchParams(location.search).get('family');
  if (type && !type.value && (preset === 'oil' || preset === 'dry')) {
    type.value = preset;
    type.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const sync = () => {
    const family = type?.value || preview.dataset.familyDefault || '';
    const name = family === 'oil' ? 'Масляный' : family === 'dry' ? 'Сухой' : 'Масляные и сухие';
    const value = power?.value.trim();
    preview.dataset.family = family;
    caption.textContent = value && power?.validity.valid ? name + ' · ' + value + ' кВА' : name;
  };
  sync();
  for (const event of ['change', 'click', 'input', 'reset']) {
    root.addEventListener(event, () => requestAnimationFrame(sync));
  }
}

/** Справочные размеры задаются для типа и мощности, не для отдельной серии. */
function initTransformerSizes(): void {
  const select = $<HTMLSelectElement>('select[data-tx-size]');
  const table = select?.closest('table');
  if (!select || !table) return;
  const choose = (key: string) => {
    const option = Array.from(select.options).find((o) => o.value === key);
    if (!option) return;
    select.value = key;
    for (const field of ['dimensions', 'weight', 'oil']) {
      const output = $(`[data-tx-value="${field}"]`, table);
      if (output) output.textContent = option.dataset[field] ?? '—';
    }
  };
  select.addEventListener('change', () => choose(select.value));
  for (const link of $$<HTMLAnchorElement>('a[data-tx-size-key]')) {
    link.addEventListener('click', () => choose(link.dataset.txSizeKey!));
  }
  const url = new URL(location.href);
  const power = url.searchParams.get('power');
  if (power) {
    const series = url.searchParams.get('ref')?.split(':')[0];
    const option = Array.from(select.options).find((o) =>
      o.dataset.kva === power && (!series || o.dataset.series?.split(' ').includes(series)));
    if (option) choose(option.value);
  }
}

/** Заявка с расчёта заполняет общую форму, в том числе при открытии отдельным адресом. */
function initTransformerLeads(root: HTMLElement): void {
  if (!document.querySelector('#leadgen textarea[name="task"]')) return;
  const step = $<HTMLFormElement>('#first-step[action="#leadgen"]', root);
  step?.addEventListener('submit', (event) => {
    if (event.defaultPrevented) return;
    event.preventDefault();
    const task = $('input[name="start"]:checked', step)?.closest('label')?.textContent?.trim();
    const kw = new FormData(step).get('kw');
    const label = $('#kw-label', step)?.textContent?.trim().replace(/,\s*кВт$/, '');
    transferCalculation(['Подбор трансформатора', task, kw && label ? label + ' — ' + kw + ' кВт' : ''].filter(Boolean).join('\n'));
  });
  root.addEventListener('click', (event) => {
    if (event.defaultPrevented || !(event.target instanceof Element) || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
    const link = event.target.closest<HTMLAnchorElement>('a[href$="#leadgen"]');
    if (!link || link.origin !== location.origin || link.pathname !== location.pathname) return;
    event.preventDefault();
    event.stopPropagation();
    const params = new URL(link.href).searchParams;
    const db = (window as Window & { tianhuaSelectionIndex?: { tables: { key: string; rows: string[][] }[] } }).tianhuaSelectionIndex;
    const models = (params.get('pair30') || params.get('ref') || '').split('|').map((ref) => {
      const [key, index] = ref.split(':');
      return db?.tables.find((t) => t.key === key)?.rows[Number(index)]?.[0];
    }).filter(Boolean);
    const family = params.get('product');
    const equipment = family === 'maslyanye' ? 'Масляный трансформатор' : family === 'suhie' ? 'Сухой трансформатор' : family === 'ktp' ? 'КТП' : 'Трансформатор';
    const lines = ['Прошу подготовить предложение.', models.join(' / ') || params.get('equipment') || equipment];
    for (const [key, label, unit] of [['power', 'Мощность', 'кВА'], ['hv', 'Высшее напряжение', 'кВ'], ['lv', 'Низшее напряжение', 'В']] as const) {
      const value = params.get(key);
      if (value) lines.push(label + ' — ' + value + ' ' + unit);
    }
    if (link.id === 'next30') {
      const task = $<HTMLTextAreaElement>('#words30', root)?.value.trim();
      if (task) lines.push(task);
    }
    transferCalculation(lines.join('\n'));
  });
}

export function initTransformers(root: HTMLElement): void {
  if (location.pathname.startsWith('/products/transformatory/')) {
    initTransformerSizes();
    for (const link of $$<HTMLAnchorElement>('a[href^="/products/transformatory/#"]', root)) {
      if (legacyTarget.test(link.hash)) link.href = calculatorAddress(link.hash, link.search);
    }
    redirectLegacyTool();
    window.addEventListener('hashchange', redirectLegacyTool);
  }
  initToolTabs(root);
  initTransformerPreview(root);
  if (root.matches('.eng-tool')) initTransformerLeads(root);
  // Скрипт пакета из CMS отвечает за таблицы и расчёты. Отправка идёт через форму сайта.
  const form = $<HTMLFormElement>('#buyer-request', root);
  if (form) {
    Object.assign(form, {
      async prepareRequest(fields: FormData, task: string, id: string, file?: File | File[]) {
        const payload = transformerRequest(fields, task, id, file);
        for (const [k, v] of Object.entries(getMarketing())) if (v) payload.append(k, v);
        await appendAnalytics(payload).catch(() => undefined);
        return payload;
      },
    });
  }

  window.addEventListener('ural:tianhua', (event) => {
    const name = (event as CustomEvent).detail?.event;
    if (typeof name !== 'string' || !/^tianhua_[a-z0-9_]+$/.test(name)) return;
    document.dispatchEvent(new CustomEvent('ui-praktikum-event', { detail: { name } }));
  });
}

/** На отдельной странице скрипт расчёта подключает CMS. Во вкладке нужен только
 * её скомпилированный модуль, после установки полей в документ. */
export async function initTransformerCalculator(root: HTMLElement): Promise<void> {
  const src = root.dataset.txModule;
  if (!src || !/^\/js\/page\/[a-f0-9]{12}\.js$/.test(src)) throw new Error('Нет модуля подбора');
  // Поля доступны только после загрузки таблиц и восстановления параметров.
  root.inert = true;
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Не загружен модуль подбора'));
    root.append(script);
  });
  if (!root.isConnected) throw new Error('Вкладка закрыта при загрузке');
  root.inert = false;
  initTransformers(root);
}
