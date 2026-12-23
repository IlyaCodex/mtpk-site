import type { CalculatorId } from '@mtpk/shared/contracts';

/** Начальный пример, восстановление ссылки и смена вкладки не считаются.
 * Обработчик формы вызывает report только при расчёте. Разрешение на него
 * действует в пределах текущего пользовательского события. */
export function calculationCounter(host: HTMLElement, calculator: CalculatorId, buttons = '') {
  let editing = false;
  const begin = (event: Event) => {
    if (!event.isTrusted || !(event.target instanceof Element)) return;
    if (event.type === 'change' && !event.target.matches('select')) return;
    if (event.type === 'click' && (!buttons || !event.target.closest(buttons))) return;
    editing = true;
    window.setTimeout(() => { editing = false; }, 0);
  };
  host.addEventListener('input', begin, true);
  host.addEventListener('change', begin, true);
  if (buttons) host.addEventListener('click', begin, true);

  const queue = calculationQueue(calculator);
  return function report(valid: boolean) {
    if (editing) queue(valid);
  };
}

/** Один итог после серии правок. Никакие поля расчёта на сервер не передаются. */
export function calculationQueue(calculator: CalculatorId) {
  let timer: number | undefined;

  function cancel() {
    window.clearTimeout(timer);
    timer = undefined;
    window.removeEventListener('pagehide', send);
    document.removeEventListener('visibilitychange', onVisibility);
  }
  function onVisibility() {
    if (document.hidden) send();
  }
  function send() {
    if (timer === undefined) return;
    cancel();
    void fetch('/api/calculations', {
      method: 'POST', mode: 'same-origin', credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ calculator }), keepalive: true,
    }).catch(() => { /* Сбой статистики не влияет на расчёт. */ });
  }
  return function report(valid: boolean) {
    if (window.top !== window || !/^https?:$/.test(location.protocol)) return;
    cancel();
    if (!valid) return;
    timer = window.setTimeout(send, 1200);
    window.addEventListener('pagehide', send);
    document.addEventListener('visibilitychange', onVisibility);
  };
}
