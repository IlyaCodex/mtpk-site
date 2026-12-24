/** Не ждём загрузки модуля подбора. До запуска скриптов браузер уже
 * может изменить или восстановить выбранное исполнение. */
export function initTransformerSizes() {
  const select = document.querySelector<HTMLSelectElement>('select[data-tx-size]');
  const table = select?.closest('table');
  if (!select || !table) return;

  const sync = () => {
    const option = select.selectedOptions[0];
    for (const field of ['dimensions', 'weight', 'oil']) {
      const output = table.querySelector(`[data-tx-value="${field}"]`);
      if (output) output.textContent = option?.dataset[field] || '—';
    }
  };
  const options = Array.from(select.options);
  const params = new URLSearchParams(location.search);
  const power = params.get('power');
  const series = params.get('ref')?.split(':')[0];
  const initial = options.find(o => o.defaultSelected) ?? options[0];
  if (power && select.selectedOptions[0] === initial) {
    const match = options.find(o => o.dataset.kva === power && (!series || o.dataset.series?.split(' ').includes(series)));
    if (match) select.value = match.value;
  }
  sync();
  select.addEventListener('input', sync);
  select.addEventListener('change', sync);
  window.addEventListener('pageshow', sync);
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-tx-size-key]')) {
    link.addEventListener('click', () => {
      const match = options.find(o => o.value === link.dataset.txSizeKey);
      if (!match) return;
      select.value = match.value;
      sync();
    });
  }
}
