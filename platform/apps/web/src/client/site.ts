/**
 * Общий клиентский модуль — подключается на всех страницах: шапка и
 * мобильное меню, поиск (грузится по клику), формы заявок, «Запросить цену»,
 * скролл к форме, маска телефона, сравнение, согласие на cookie и аналитика,
 * кнопка «Наверх», переключатель светлой и тёмной темы.
 * Модули отдельных блоков (галерея, просмотр фото, оглавление, фильтр
 * каталога) страница подключает только там, где эти блоки есть.
 */
import { initCompare } from './compare';
import { initConsent } from './consent';
import { ready } from './dom';
import { initForms } from './forms';
import { watchIntro } from './foundry-intro';
import { initHeadingFit } from './heading-fit';
import { initHeader } from './header';
import { initPage, scrollToForm } from './page';
import { chooseRequest } from './request-modes';
import { initTheme } from './theme';
import { initToTop } from './to-top';
import { initTransformerSizes } from './transformer-sizes';

ready(() => {
  if (location.pathname.startsWith('/products/transformatory/')) initTransformerSizes();
  initHeader();
  initHeadingFit();
  initPage();
  initForms();
  if (location.hash === '#request-call') {
    const call = document.querySelector<HTMLElement>('.header-call');
    const form = document.querySelector<HTMLFormElement>('form#request-call');
    if (call && form) {
      chooseRequest(form, call);
      // При переходе с другой страницы браузер сам ставит якорь у верхнего края.
      // Дожидаемся этого перехода, сохраняя фокус, если посетитель уже начал ввод.
      const onArrival = () => requestAnimationFrame(() => {
        if (location.hash !== '#request-call' || document.activeElement !== document.body && document.activeElement !== form) return;
        if (form.dataset.requestForm === 'call') scrollToForm(form, call);
      });
      if (document.readyState === 'complete') onArrival();
      else window.addEventListener('load', onArrival, { once: true });
    }
  }
  initCompare();
  initConsent();
  initToTop();
  initTheme();
  // главная: появление блоков при прокрутке, витрина «Оборудования» (модули грузятся только ей)
  if (document.querySelector('main > .hero--home')) {
    const film = document.querySelector<HTMLElement>('[data-foundry-film]');
    if (film) {
      const intro = watchIntro(film);
      void import('./foundry-story').then((m) => m.initStory(film, intro)).catch((error) => {
        intro.stop();
        throw error;
      });
    }
    void import('./reveal').then((m) => m.initReveal());
    void import('./showcase').then((m) => m.initShowcase());
  }
  const factory = document.querySelector<HTMLElement>('[data-factory-hero]');
  if (factory) void import('./factory-hero').then((m) => m.initFactoryHero(factory));
  const transformers = document.querySelector<HTMLElement>('.ui-transformers');
  if (transformers && !transformers.closest('[data-tool-panel]')) void import('./transformers').then((m) => m.initTransformers(transformers));
  // снег на всём сайте («Праздники»): холст стоит на странице, модуль грузится только в его окне
  const snow = document.querySelector<HTMLCanvasElement>('canvas.site-snow');
  if (snow && Date.now() >= Number(snow.dataset.from) && Date.now() < Number(snow.dataset.to)) {
    void import('./snow').then((m) => m.initSnow(snow));
  }
  // вошли в админку — панель администратора (модуль грузится только им)
  if (/(?:^|;\s*)mtpk_bar=1/.test(document.cookie)) void import('./admin-bar').then((m) => m.mountAdminBar());
  // Автономные инструменты загружаются только на своих страницах.
  const chemistry = document.querySelector<HTMLElement>('.chem-tool');
  if (chemistry && !chemistry.closest('[data-tool-panel]')) void import('./chemistry').then((m) => m.initChemistry(chemistry));
  const ducts = document.querySelector<HTMLElement>('.duct-tool');
  if (ducts && !ducts.closest('[data-tool-panel]')) void import('./ducts').then((m) => m.initDucts(ducts));
  const cooling = document.querySelector<HTMLElement>('.cool-tool');
  if (cooling && !cooling.closest('[data-tool-panel]')) void import('./cooling').then((m) => m.initCooling(cooling));
  const cable = document.querySelector<HTMLElement>('.wire-tool');
  if (cable && !cable.closest('[data-tool-panel]')) void import('./cable').then((m) => m.initCable(cable));
  // справочник режимов термообработки (Практикум): поиск, фильтр, пример расчёта — модуль только этой статьи
  const guide = document.querySelector<HTMLElement>('.ui-thermal-guide');
  if (guide) void import('./thermal-guide').then((m) => m.initThermalGuide(guide));
  // статьи об индукторах (Практикум): проверка размерной цепи зазора, цели Метрики по ссылкам — модуль только им
  const lesson = document.querySelector<HTMLElement>('.ui-education');
  if (lesson?.querySelector('[data-gap-calculator], [data-inductor-event]')) void import('./inductor-guide').then((m) => m.initInductorGuide(lesson));
  // «История электромагнитной индукции» (Практикум): опыт Фарадея по кнопкам, цели Метрики — модуль только этой статьи
  const history = document.querySelector<HTMLElement>('.ui-history');
  if (history) void import('./history-article').then((m) => m.initHistoryArticle(history));
});
