import { calculationQueue } from './calculation-counter';

// Интерфейс сообщает об успешном результате, в том числе при отложенном
// подборе. Загрузка проекта, примера и переключение экранов не дают разрешения.
const queue = calculationQueue('metallurgy');
const actions = [
  'info16', 'fullRun', 'open20', 'calc20', 'solve18', 'launch22', 'pro22',
  'useEstimate', 'useList', 'fromShelf', 'treatCalc', 'start21', 'preview16',
].map(key => `[data-ui="${key}"]`).join(',');
const run = actions + ',#solve22,[data-eco31],[data-opt31="run"],[data-act26="run"]';
let pending = false;
let timeout: number | undefined;
function begin() {
  queue(false);
  pending = true;
  // В «Экономичной шихте» расчёт запускается через 310 мс после ввода.
  window.clearTimeout(timeout);
  timeout = window.setTimeout(() => { pending = false; }, 1000);
}
document.addEventListener('input', event => {
  const el = event.target;
  if (event.isTrusted && el instanceof Element && el.matches('input:not([type="search"]):not([type="file"]),select,textarea')) begin();
}, true);
document.addEventListener('click', event => {
  if (!event.isTrusted || !(event.target instanceof Element)) return;
  const button = event.target.closest('button');
  if (!button) return;
  pending = false;
  if (button.matches(run)) begin();
}, true);
document.addEventListener('charge:calculated', () => {
  if (!pending) return;
  pending = false;
  queue(true);
});
