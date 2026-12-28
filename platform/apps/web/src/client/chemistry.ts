import { calculationQueue } from './calculation-counter';
import { bindCalculatorFrame } from './calculator-frame';

/** У документа редакции 18 печать открывается после успешного вычисления.
 * Водный модуль делает это асинхронно, когда получен ответ от PHREEQC. */
function chemistryCounter(doc: Document) {
  const print = doc.querySelector<HTMLButtonElement>('#print');
  if (!print) return;
  const queue = calculationQueue('chemistry');
  let waiting = false;
  const begin = (event: Event) => {
    if (!event.isTrusted) return;
    const target = event.target as Element | null;
    if (event.type === 'click') {
      if (!target?.closest('#runW, #runO, #go18, #swap18, #toWater, #toOrganic')) {
        if (target?.closest('button')) waiting = false;
        return;
      }
    } else if (!target?.matches('input:not([type="search"]), select, textarea')) return;
    queue(false);
    waiting = true;
  };
  doc.addEventListener('input', begin, true);
  doc.addEventListener('click', begin, true);
  const observer = new MutationObserver(() => {
    if (!waiting || print.disabled) return;
    waiting = false;
    queue(true);
  });
  observer.observe(print, { attributes: true, attributeFilter: ['disabled'] });
  // В этих режимах печать может оставаться доступной между двумя
  // успешными расчётами. Следим за обновлением самого ответа.
  for (const result of doc.querySelectorAll('#composition, #reaction, #out18, #aAnswer')) {
    observer.observe(result, { childList: true, subtree: true });
  }
}

/** У автономного расчёта свой документ со своими стилями, диалогами и печатью. */
export function initChemistry(root: HTMLElement) {
  const frame = root.querySelector<HTMLIFrameElement>('iframe[data-chemistry]');
  if (!frame) return;
  const resources = root.querySelector('.chem-links');
  if (resources) frame.after(resources);
  bindCalculatorFrame(frame, 'chemistry', (doc) => {
    const print = doc.getElementById('print');
    if (print) doc.querySelector('.nav18')?.append(print);
    chemistryCounter(doc);
  });
}
