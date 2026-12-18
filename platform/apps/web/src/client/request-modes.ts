import { $, $$ } from './dom';

type Mode = 'project' | 'call' | 'offer';
const MODE_FIELDS = ['name', 'email', 'task', 'file'] as const;
const handlers = new WeakMap<HTMLFormElement, (mode: Mode, source?: string) => void>();

/** Стандартные режимы одной формы. Скрытые поля отключаем, чтобы данные другого обращения
 * не попадали в FormData и его проверки валидности. Введённые значения при этом сохраняются. */
export function initRequestModes(form: HTMLFormElement) {
  const group = $('.request-modes', form);
  const submit = $<HTMLButtonElement>('button[type="submit"]', form);
  const title = $('.form__title', form);
  const source = $<HTMLInputElement>('.js-form-source', form);
  const fileLabel = $('input[type="file"]', form)?.closest('.form__field')?.querySelector('.form__label');
  if (!group || !submit || !title || !source || !fileLabel || handlers.has(form)) return;
  const options = $$<HTMLButtonElement>('[data-mode]', group);
  const original = {
    name: form.dataset.form ?? '',
    source: source.value,
    title: title.textContent,
    file: fileLabel.textContent,
    submit: Array.from(submit.childNodes),
  };
  const callSource = $('.leadgen-call [data-request-mode="call"], .cat-hero [data-request-mode="call"]')?.dataset.source;
  const offerSource = $('[data-request-mode="offer"]')?.dataset.source;
  const fields = MODE_FIELDS.map((name) => $<HTMLInputElement | HTMLTextAreaElement>('[name="' + name + '"]', form));
  const select = (mode: Mode, requestedSource?: string) => {
    if (form.getAttribute('aria-busy') === 'true') return;
    const call = mode === 'call';
    const offer = mode === 'offer';
    const name = requestedSource || (call ? callSource || 'Шапка: быстрый звонок' : offer ? offerSource || 'Лучшее предложение' : original.name);
    if (form.dataset.requestForm === mode && form.dataset.form === name) return;
    form.dataset.requestForm = mode;
    form.dataset.form = name;
    source.value = mode === 'project' ? original.source : name + ' · ' + location.pathname;
    for (const field of fields) {
      if (!field) continue;
      const hide = call || (offer && field.name !== 'file');
      field.disabled = hide;
      const item = field.closest<HTMLElement>('.form__field');
      if (item) item.hidden = hide;
    }
    title.textContent = call ? 'Заказать обратный звонок' : offer ? 'Сравнение коммерческих предложений' : original.title;
    fileLabel.textContent = offer ? 'Коммерческое предложение для сравнения' : original.file;
    if (mode === 'project') submit.replaceChildren(...original.submit);
    else submit.textContent = call ? 'Перезвоните мне →' : 'Отправить КП на сравнение →';
    const status = $('.js-form-status', form);
    if (status) {
      status.hidden = true;
      status.style.display = 'none';
      status.textContent = '';
    }
    for (const btn of options) btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode));
  };
  for (const btn of options) {
    btn.addEventListener('click', () => select(btn.dataset.mode as Mode));
  }
  handlers.set(form, select);
  group.hidden = false;
  const link = $<HTMLAnchorElement>('.header-call');
  const anchor = form.closest('.leadgen')?.id;
  if (link && anchor) link.setAttribute('href', '#' + anchor);
}

export function chooseRequest(form: HTMLFormElement, link?: HTMLElement) {
  const mode = link?.dataset.requestMode;
  handlers.get(form)?.(mode === 'call' || mode === 'offer' ? mode : 'project', link?.dataset.source);
}
