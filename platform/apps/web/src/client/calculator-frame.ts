import { darkVars } from '@mtpk/content-kit/dark';
import frameCss from './calculator-frame.css';

/** У химии и шихты свои диалоги, обработчики и печать. Вкладка задаёт им
 * оформление сайта и высоту по содержимому без второй полосы прокрутки. */
export function bindCalculatorFrame(frame: HTMLIFrameElement, tool: 'chemistry' | 'metallurgy', init: (doc: Document) => void) {
  let doc: Document | undefined;
  const fit = () => {
    if (!doc?.body || !frame.clientWidth) return;
    const height = Math.ceil(doc.body.getBoundingClientRect().height);
    if (height && frame.style.height !== height + 'px') frame.style.height = height + 'px';
  };
  const observer = new ResizeObserver(fit);
  const theme = () => {
    if (!doc) return;
    const active = document.documentElement.dataset.theme || 'light';
    doc.documentElement.dataset.theme = active;
    // У исходных документов собственные таблицы стилей. Применяем те же
    // правила тёмной темы, что и при сборке шаблонов основного сайта.
    if (active !== 'dark' || doc.getElementById('lab-dark')) return;
    const sheets = [...doc.styleSheets].filter((s) => !s.href || new URL(s.href).origin === location.origin);
    const css = sheets.filter(s => s.ownerNode !== doc?.getElementById('lab-layout'))
      .flatMap(s => [...s.cssRules].map(r => r.cssText)).join('\n');
    const dark = doc.createElement('style');
    dark.id = 'lab-dark';
    dark.media = 'screen';
    dark.textContent = darkVars(css, { ownVars: true });
    doc.head.insertBefore(dark, doc.getElementById('lab-layout'));
  };
  new MutationObserver(theme).observe(document.documentElement, { attributeFilter: ['data-theme'] });

  // Высота документа может быть больше окна. Диалог должен быть виден
  // рядом с местом клика, даже при длинной таблице материалов.
  const placeDialog = () => {
    if (!doc?.querySelector('dialog[open]')) return;
    const bounds = frame.getBoundingClientRect();
    const top = Math.max(0, 76 - bounds.top);
    const bottom = Math.min(bounds.height, innerHeight - bounds.top);
    doc.documentElement.style.setProperty('--dialog-top', top + 'px');
    doc.documentElement.style.setProperty('--dialog-height', Math.max(200, bottom - top) + 'px');
  };
  window.addEventListener('resize', placeDialog);
  window.addEventListener('scroll', placeDialog, { passive: true });

  const connect = () => {
    const page = frame.contentDocument;
    if (!page?.body || page.URL === 'about:blank' || page === doc) return;
    doc = page;
    page.documentElement.dataset.lab = tool;
    const style = page.createElement('style');
    style.id = 'lab-layout';
    style.textContent = frameCss;
    page.head.append(style);
    theme();
    init(page);
    observer.disconnect();
    observer.observe(page.body);
    const dialogs = new MutationObserver(placeDialog);
    dialogs.observe(page.body, { subtree: true, attributeFilter: ['open'] });
    fit();
    frame.classList.add('calc-frame--ready');
  };
  frame.addEventListener('load', connect);
  if (frame.contentDocument?.readyState === 'complete') connect();
}
