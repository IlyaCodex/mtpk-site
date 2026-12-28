import { calculationQueue } from './calculation-counter';

// Интерфейс сообщает об успешном результате, в том числе при отложенном
// подборе. Загрузка проекта, примера и переключение экранов не дают разрешения.
const actions = [
  'info16', 'fullRun', 'open20', 'calc20', 'solve18', 'launch22', 'pro22',
  'useEstimate', 'useList', 'fromShelf', 'treatCalc', 'start21', 'preview16',
].map(key => `[data-ui="${key}"]`).join(',');
const run = actions + ',#solve22,[data-eco31],[data-opt31="run"],[data-act26="run"]';

export function initChargeCounter(doc: Document) {
  const queue = calculationQueue('metallurgy');
  let pending = false;
  let timeout: number | undefined;
  function begin() {
    queue(false);
    pending = true;
    // В «Экономичной шихте» расчёт запускается через 310 мс после ввода.
    window.clearTimeout(timeout);
    timeout = window.setTimeout(() => { pending = false; }, 1000);
  }
  doc.addEventListener('input', event => {
    const el = event.target as Element | null;
    if (event.isTrusted && el?.matches('input:not([type="search"]):not([type="file"]),select,textarea')) begin();
  }, true);
  doc.addEventListener('click', event => {
    if (!event.isTrusted) return;
    const button = (event.target as Element | null)?.closest('button');
    if (!button) return;
    pending = false;
    if (button.matches(run)) begin();
  }, true);
  doc.addEventListener('charge:calculated', () => {
    if (!pending) return;
    pending = false;
    queue(true);
  });
}
