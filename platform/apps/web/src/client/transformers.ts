import { appendAnalytics, getMarketing } from '@mtpk/ui/browser/marketing';
import { $ } from './dom';

/**
 * Опросный лист Tianhua собирает выбранную конфигурацию в одно описание.
 * В заявке оставляем только поля штатной формы, одно вложение и метки сайта.
 */
export function transformerRequest(fields: FormData, task: string, id: string, file?: File): FormData {
  const request = new FormData();
  for (const key of ['phone', 'name', 'email', 'consent', 'form_ts', 'source', 'hp_token']) {
    const value = fields.get(key);
    if (typeof value === 'string') request.set(key, value);
  }
  request.set('task', task);
  request.set('request_id', id);
  if (file) request.set('file', file, file.name);
  return request;
}

export function initTransformers(root: HTMLElement): void {
  // Скрипт пакета из CMS отвечает за таблицы и расчёты. Отправка идёт через форму сайта.
  const form = $<HTMLFormElement>('#buyer-request', root);
  if (form) {
    Object.assign(form, {
      async prepareRequest(fields: FormData, task: string, id: string, file?: File) {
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
