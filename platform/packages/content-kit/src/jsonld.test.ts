import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildNewsArticleSchema, buildPageJsonLd, buildProductSchema } from './jsonld.ts';

test('Серия трансформаторов без цены не становится единичным товаром из-за шаблона карточки', () => {
  const body = '<section class="phero"><h1 class="phero__title">Трансформаторы S11-M</h1></section>';
  const page = { path: '/products/transformatory/s11/', title: 'S11-M', description: null };
  const hasProduct = (data: string[]) => data.some((value) => JSON.parse(value)['@type'] === 'Product');
  assert.equal(hasProduct(buildPageJsonLd(body, page)), false);
  assert.equal(hasProduct(buildPageJsonLd(body, { ...page, path: '/products/example/model/' })), true);
  assert.equal(hasProduct(buildPageJsonLd(body, page, undefined, undefined, { price: 250000 })), true);
});

const NEWS = `<section><h1 class="legal-hero__title">МТПК УралИндуктор отметили Юбилей!</h1>
<p>Новости · 03.06.2024</p><img src="/img/news/yubilej.png" alt="" srcset="/img/news/yubilej.png?w=480 480w"></section>`;

test('новость: NewsArticle с заголовком, фото, датами и компанией как автором', () => {
  const json = buildPageJsonLd(NEWS, {
    path: '/news/yubilej/',
    title: 'Юбилей',
    description: 'Отметили юбилей',
    publishedAt: '2024-06-03T07:00:00.000Z',
    modifiedAt: '2026-10-02T10:00:00.000Z',
  }).map((s) => JSON.parse(s));
  const news = json.find((x) => x['@type'] === 'NewsArticle');
  assert.ok(news, 'есть NewsArticle');
  assert.equal(news.headline, 'МТПК УралИндуктор отметили Юбилей!');
  assert.deepEqual(news.image, ['https://uralinduktor.ru/img/news/yubilej.png']);
  assert.equal(news.datePublished, '2024-06-03T07:00:00.000Z');
  assert.equal(news.dateModified, '2026-10-02T10:00:00.000Z');
  assert.deepEqual(news.author, { '@id': 'https://uralinduktor.ru/#organization' });
  assert.equal(news.mainEntityOfPage, 'https://uralinduktor.ru/news/yubilej/');
});

test('список новостей и другие разделы — без NewsArticle', () => {
  for (const path of ['/news/', '/kontakty/', '/news/a/b/']) {
    const types = buildPageJsonLd(NEWS, { path, title: 't', description: null }).map((s) => JSON.parse(s)['@type']);
    assert.ok(!types.includes('NewsArticle'), path);
  }
});

test('дата правки не раньше публикации; длинный заголовок — до 110 знаков', () => {
  const long = `<h1>${'Очень длинный заголовок новости '.repeat(6)}</h1>`;
  const news = JSON.parse(buildNewsArticleSchema(long, null, 'https://uralinduktor.ru/news/x/', { published: '2025-05-15', modified: '2025-01-01' })!);
  assert.equal(news.dateModified, '2025-05-15');
  assert.ok(news.headline.length <= 110);
  assert.ok(news.headline.endsWith('…'));
});

test('товар: image — только свои фото; без фото поле не заполняется (общая картинка сайта — не товар)', () => {
  const url = 'https://uralinduktor.ru/products/zapchasti/drobemetnoe/bolty/';
  const withPhoto = JSON.parse(buildProductSchema('<div class="product-overview"><h1>Болты</h1><div class="product-photo" data-zoom="/img/zp/bolty.png?v=2"></div></div>', null, url)!);
  assert.deepEqual(withPhoto.image, ['https://uralinduktor.ru/img/zp/bolty.png']);
  const noPhoto = JSON.parse(buildProductSchema('<div class="product-overview"><h1>Каретка тельфера</h1></div>', null, url)!);
  assert.equal(noPhoto['@type'], 'Product');
  assert.equal(noPhoto.image, undefined);
});

test('крошки пакетов 09.10.2026 (nav.crumbs, nav.uc-breadcrumbs): цепочка до текущей страницы', () => {
  const magnets = `<article class="ui-magnets"><nav class="crumbs" aria-label="Хлебные крошки"><a href="/">Главная</a><span aria-hidden="true">/</span><a href="/products/">Каталог</a><span aria-hidden="true">/</span><span>Доп оборудование</span><span aria-hidden="true">/</span><span>Грузоподъёмные электромагниты</span></nav><h1>Грузоподъёмные электромагниты</h1></article>`;
  const crumbs = JSON.parse(buildPageJsonLd(magnets, { path: '/products/gruzopodemnye-elektromagnity/', title: 'Электромагниты', description: null })[0]!);
  assert.equal(crumbs['@type'], 'BreadcrumbList');
  assert.deepEqual(
    crumbs.itemListElement.map((i: { name: string; item: string }) => [i.name, i.item]),
    [
      ['Главная', 'https://uralinduktor.ru/'],
      ['Каталог', 'https://uralinduktor.ru/products/'],
      ['Грузоподъёмные электромагниты', 'https://uralinduktor.ru/products/gruzopodemnye-elektromagnity/'],
    ],
  );
  const tigli = `<article class="uc"><nav class="uc-breadcrumbs" aria-label="Хлебные крошки"><a href="/">Главная</a> / <a href="/products/">Каталог</a> / <a href="/products/zapchasti/">Запчасти</a> / <span aria-current="page">Тигли</span></nav></article>`;
  const list = JSON.parse(buildPageJsonLd(tigli, { path: '/products/zapchasti/tigli/', title: 'Тигли', description: null })[0]!);
  assert.equal(list.itemListElement.length, 4);
  assert.equal(list.itemListElement[3].item, 'https://uralinduktor.ru/products/zapchasti/tigli/');
});

test('«О заводе»: крошки из видимых (не из title) и AboutPage со ссылкой на организацию; на других страницах AboutPage нет', () => {
  const hero = '<section class="oc-hero"><div class="container"><nav class="oc-crumb" aria-label="Хлебные крошки"><a href="/">Главная</a> / <span>О&nbsp;заводе</span></nav><h1>О&nbsp;заводе <em>«УралИндуктор»</em></h1></div></section>';
  const page = { path: '/o-company/', title: 'Завод УралИндуктор — производитель промышленного оборудования', description: 'Завод УралИндуктор: печи.' };
  const json = buildPageJsonLd(hero, page).map((s) => JSON.parse(s));
  const crumbs = json.find((x) => x['@type'] === 'BreadcrumbList');
  assert.deepEqual(
    crumbs.itemListElement.map((i: { name: string; item: string }) => [i.name, i.item]),
    [
      ['Главная', 'https://uralinduktor.ru/'],
      ['О заводе', 'https://uralinduktor.ru/o-company/'],
    ],
  );
  const about = json.find((x) => x['@type'] === 'AboutPage');
  assert.ok(about, 'есть AboutPage');
  assert.equal(about.url, 'https://uralinduktor.ru/o-company/');
  assert.equal(about.name, page.title);
  assert.equal(about.description, page.description);
  assert.deepEqual(about.about, { '@id': 'https://uralinduktor.ru/#organization' });
  assert.deepEqual(about.mainEntity, { '@id': 'https://uralinduktor.ru/#organization' });
  const other = buildPageJsonLd(hero, { ...page, path: '/kontakty/' }).map((s) => JSON.parse(s)['@type']);
  assert.ok(!other.includes('AboutPage'));
});

test('товар со склада с ценой: offers — AggregateOffer (наименьшая цена, рубли, число позиций, в наличии); без цены — без offers', () => {
  const html = '<section class="phero"><div class="phero__main"><img src="/img/p.webp"></div><h1 class="phero__title">Индукционная печь УИ-0.15Т-160</h1></section>';
  const url = 'https://uralinduktor.ru/products/induktsionnye-plavilnye-pechi/po-stali/ui-0-15t-160/';
  const withPrice = JSON.parse(buildProductSchema(html, null, url, undefined, { price: 1250000, priceFrom: false, offers: 1 })!);
  assert.deepEqual(withPrice.offers, { '@type': 'AggregateOffer', lowPrice: '1250000', priceCurrency: 'RUB', offerCount: '1', availability: 'https://schema.org/InStock' });
  const range = JSON.parse(buildProductSchema(html, null, url, undefined, { price: 1099000, maxPrice: 1400000, priceFrom: true, offers: 3 })!);
  assert.equal(range.offers.lowPrice, '1099000');
  assert.equal(range.offers.highPrice, '1400000');
  assert.equal(range.offers.offerCount, '3');
  assert.equal(JSON.parse(buildProductSchema(html, null, url)!).offers, undefined);
  // страница запчасти цену со склада не показывает — и в разметке её нет
  const spare = '<div class="product-overview"><h1>Конденсатор ЭЭВП</h1></div>';
  assert.equal(JSON.parse(buildProductSchema(spare, null, url, undefined, { price: 50000, priceFrom: false, offers: 1 })!).offers, undefined);
});

test('цена из карточки товара: Offer (с «от» — AggregateOffer) без отметки наличия; цена склада — главнее', () => {
  const html = '<section class="phero"><div class="phero__main"><img src="/img/p.webp"></div><h1 class="phero__title">Дробемётная установка УИД-3500</h1></section>';
  const url = 'https://uralinduktor.ru/products/drobemetnoe-oborudovanie/s-vrashchayushchimsya-stolom/uid-3500/';
  const own = JSON.parse(buildProductSchema(html, null, url, undefined, undefined, { price: 2099000 })!);
  assert.deepEqual(own.offers, { '@type': 'Offer', price: '2099000', priceCurrency: 'RUB', url });
  const from = JSON.parse(buildProductSchema(html, null, url, undefined, undefined, { price: 2099000, priceFrom: true })!);
  assert.deepEqual(from.offers, { '@type': 'AggregateOffer', lowPrice: '2099000', priceCurrency: 'RUB', offerCount: '1' });
  const both = JSON.parse(buildProductSchema(html, null, url, undefined, { price: 1990000, priceFrom: false, offers: 1 }, { price: 2099000 })!);
  assert.equal(both.offers.lowPrice, '1990000');
  assert.equal(both.offers.availability, 'https://schema.org/InStock');
  const spare = '<div class="product-overview"><h1>Конденсатор ЭЭВП</h1></div>';
  assert.equal(JSON.parse(buildProductSchema(spare, null, url, undefined, undefined, { price: 50000 })!).offers, undefined);
});
