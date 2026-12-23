/**
 * Контракты HTTP API между сервисами и сайтом. Модуль можно
 * импортировать откуда угодно (в том числе из Next.js) без серверных зависимостей.
 */

/** Единственное поле события расчёта — ключ из этого списка. */
export const calculatorNames = {
  metal: 'Металл',
  cooling: 'Градирни и чиллеры',
  melt: 'Плавка',
  shot: 'Расход дроби',
  hts: 'Смеси ХТС',
  induction: 'Индукционный нагрев',
  ducts: 'Воздуховоды',
  chemistry: 'Химический калькулятор',
  metallurgy: 'Калькулятор металлурга',
  cable: 'Падение напряжения в кабеле',
} as const;
export type CalculatorId = keyof typeof calculatorNames;

/** Страница, готовая к выводу. Содержимое — блоки (@mtpk/content-model), у документов — HTML. */
export interface PageDto {
  path: string;
  /** page — страница сайта в общем каркасе; document — готовый HTML-документ целиком (Практикум) */
  kind: 'page' | 'document';
  template: string;
  title: string;
  description: string | null;
  noindex: boolean;
  /** Содержимое страницы: блоки (тип Block из @mtpk/content-model). */
  blocks: unknown[];
  /** Только для kind=document: готовый HTML-документ целиком. */
  bodyHtml?: string;
  /** Общие шаблонные CSS (/css/tpl/*.css), подключаются <link> в порядке массива. */
  cssTemplates: string[];
  /** Крупные page-специфичные стили, вынесенные во внешние файлы. */
  externalStyles: string[];
  /** Мелкие page-специфичные стили — CSS для inline-блоков <style> (по одному на элемент). */
  inlineStyles: string[];
  /** LCP-картинка: preload с fetchpriority=high. */
  preloadImage: string | null;
  /** JSON-LD (строки JSON) в порядке вывода: BreadcrumbList, FAQPage, Product, Article. */
  jsonLd: string[];
  /**
   * Клиентские скрипты для блоков «HTML как есть» (галерея, фильтр, проекты…)
   * — см. content-kit/features. У типизированных блоков поведение встроено в
   * React-компоненты.
   */
  features: string[];
  searchable: boolean;
  searchWeight: number;
  searchImage: string | null;
  publishedAt: string | null;
  modifiedAt: string | null;
  lastmodAt: string;
}

export interface PageListItem {
  path: string;
  kind: 'page' | 'document';
  template: string;
  noindex: boolean;
  lastmodAt: string;
}

/**
 * Цена товара со склада (позиции «Наличия» с ценой, ведущие на страницу товара): наименьшая цена,
 * наибольшая — если позиций с разной ценой несколько, «от», пояснение («с НДС»), число таких позиций.
 */
export interface StockOfferDto {
  price: number;
  maxPrice?: number;
  priceFrom: boolean;
  priceNote?: string;
  offers: number;
}

/** Данные для блоков страницы: склад и разделы со сравнением. */
export interface SiteDataDto {
  /** slug товара → срок отгрузки (если задан) и цена со склада (если у позиции есть цена) */
  stock: Record<string, { shipping?: string; offer?: StockOfferDto }>;
  compareSections: string[];
}

export interface RedirectDto {
  from: string;
  to: string;
  code: number;
}

/** Элемент /data/stock.json — формат 1:1 со старым build-stock.mjs. */
export interface StockItemDto {
  url: string;
  slug: string;
  title: string;
  category: string;
  image: string | null;
  qty?: number;
  shipping?: string;
  specs?: [string, string][];
  [extra: string]: unknown;
}

export interface SearchHit {
  url: string;
  title: string;
  /** Фрагмент текста с подсветкой <mark>…</mark> (HTML). */
  excerpt: string;
  image: string | null;
}

export interface SearchResponse {
  query: string;
  total: number;
  results: SearchHit[];
}

/** Ответ на заявку — контракт forms.js (receipt = request_id формы). */
export interface LeadResponse {
  attachmentsAccepted?: number;
  ok: boolean;
  message: string;
  receipt?: string;
  delivery?: 'delivered' | 'queued';
}
