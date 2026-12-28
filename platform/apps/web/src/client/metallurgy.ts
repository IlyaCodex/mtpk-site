import { bindCalculatorFrame } from './calculator-frame';
import { initChargeCounter } from './charge-counter';

export function initMetallurgy(root: HTMLElement) {
  const frame = document.createElement('iframe');
  frame.title = 'Расчёт шихты и присадок';
  const example = /^#metallurg:([-a-z0-9]+)$/i.exec(location.hash)?.[1];
  frame.src = '/kalkulyatory/raschet-shihty/?embed=1' + (example ? '#' + example : '');
  bindCalculatorFrame(frame, 'metallurgy', (doc) => {
    initChargeCounter(doc);
    const group = doc.getElementById('switch26');
    const level = doc.getElementById('level');
    if (group && level) group.append(level);
    const notes = doc.querySelector('.notes');
    if (notes) {
      const help = doc.createElement('details');
      const title = doc.createElement('summary');
      title.textContent = notes.querySelector('h2')?.textContent || 'Как пользоваться расчётом';
      help.className = 'charge-guide';
      notes.replaceWith(help);
      help.append(title, notes);
    }
  });
  root.append(frame);
}
