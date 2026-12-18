import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ActiveHoliday, Block, HomeHeroBlock } from '@mtpk/content-model';
import { buildRenderContext } from './context.ts';
import { renderBlocksToHtml } from './server.ts';

const home: HomeHeroBlock = {
  type: 'homeHero',
  imageLabel: 'Производство',
  eyebrow: 'УралИндуктор',
  title: 'Оборудование <em>для литейных цехов</em>',
  subtitle: 'Производство и поставка',
  actions: [],
  links: [{ href: '/products/', label: 'Каталог' }],
  steps: [{ title: 'Подбор', href: '/kalkulyatory/' }],
  quickCard: { badge: 'Позвоните мне', title: 'Консультация', subtitle: 'Подбор модели', formName: 'Звонок с главной' },
};
const site = { stock: {}, compareSections: [] };
const page = (blocks: Block[], holiday: ActiveHoliday | null = null) =>
  renderBlocksToHtml(blocks, buildRenderContext('/', blocks, site, holiday));
const forms = (s: string) => (s.match(/<form\b/g) ?? []).length;

test('обложка ХТС отдаёт текст и ссылки в HTML до загрузки плеера', () => {
  const html = page([home]);
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  assert.ok(html.includes(home.title));
  assert.ok(html.includes(home.subtitle));
  assert.match(html, /href="\/products\/"/);
  assert.match(html, /href="\/kalkulyatory\/"/);
  assert.match(html, /<img[^>]*class="foundry-film__cover"[^>]*srcSet=[^>]*fetchPriority="high"/i);
  assert.match(html, /<video\b[^>]*preload="none"/);
  assert.doesNotMatch(html, /<video[^>]*\ssrc=|<source\b|<img[^>]*\ssrc="[^"]*\/(?:line|inside|outside)(?:-sm)?\.webp"/);
  assert.deepEqual(Array.from(html.matchAll(/data-start="([^"]+)"/g), (m) => Number(m[1])), [0, 5.5, 8.5, 12.5, 19, 21.75]);
  assert.match(html, /<dialog id="foundry-story"/);
  const story = html.match(/<dialog id="foundry-story"[\s\S]*?<\/dialog>/)?.[0] ?? '';
  assert.equal((story.match(/<button\b/g) ?? []).length, 1);
  assert.doesNotMatch(story, /data-story-(play|sound|seek|time)|foundry-story__bottom|<input\b/);
  assert.match(story, /data-story-stage="" aria-live="polite"/);
  assert.match(html, /data-skip-story=""[^>]*>Пропустить/);
  assert.match(html, /data-portrait="\/motion\/foundry-v1\/metal-portrait\.mp4"/);
  assert.match(html, /data-lite="\/motion\/foundry-v1\/metal-lite\.mp4"/);
  assert.match(html, /data-portrait-lite="\/motion\/foundry-v1\/metal-portrait-lite\.mp4"/);
  assert.doesNotMatch(html, /<video\b[^>]*autoplay/i);
  assert.equal((html.match(/data-still="/g) ?? []).length, 6);
  assert.doesNotMatch(html, /data-tour|data-reel|data-play-film|data-expand-film|Узлы линии ХТС|Съёмка плавки/);
});

test('панорама цеха и полноэкранная история используют отдельные источники и общую обложку', () => {
  const html = page([home]);
  assert.match(html, /class="hero-hall__scene" aria-hidden="true"/);
  assert.match(html, /<video[^>]*loop=""[^>]*data-hall-loop="\/motion\/foundry-v1\/hall\.mp4"/);
  assert.match(html, /data-hall-small="\/motion\/foundry-v1\/hall-sm\.mp4"/);
  assert.match(html, /data-hall-hi="\/motion\/foundry-v1\/hall-hi\.mp4"/);
  assert.doesNotMatch(html, /data-hall-toggle|data-by-stage|По этапам/);
  assert.match(html, /data-film-hi="\/motion\/foundry-v1\/metal-hi\.mp4"/);
  assert.match(html, /data-hall-back=""[^>]*hidden=""/);
  assert.match(html, /data-story-cover=""[^>]*data-film="\/motion\/foundry-v1\/metal\.mp4"/);
  assert.match(html, /data-open-story=""[^>]*aria-controls="foundry-story"/);
  assert.match(html, /От цеха до отливки/);
  assert.equal(Array.from(html.matchAll(/<img\b[^>]*\ssrc="\/motion\/foundry-v1\/cover\.webp"/g)).length, 1);
  assert.equal(Array.from(html.matchAll(/<video [^>]*preload="none"/g)).length, 2);
  assert.doesNotMatch(html, /<video[^>]*\ssrc=/);
});

test('длинное описание CMS читается до и после панорамы, ссылка в тексте остаётся целой', () => {
  const title = 'Подбираем плавильные печи, комплектуем литейный участок и запускаем оборудование.';
  const rest = 'Инженеры уточняют технические требования к печи и подбирают оборудование для литейного цеха. Обслуживаем оборудование других производителей и поставляем комплектующие.';
  const html = page([{ ...home, subtitle: title + ' ' + rest }]);
  assert.ok(html.includes(title + '</p>'));
  assert.ok(html.includes('class="motion-hero__detail">' + rest + '</p>'));
  const markup = title + ' <a href="/products/">' + rest + '</a>';
  const rich = page([{ ...home, subtitle: markup }]);
  assert.ok(rich.includes(markup));
  assert.doesNotMatch(rich, /class="motion-hero__detail"/);
});

test('фильтр главной сохраняет в HTML категории CMS, их порядок и прямую ссылку на ХТС', () => {
  const items = [
    { href: '/products/termicheskie-pechi/', title: 'Термические печи', alt: '' },
    { href: '/products/future-section/', title: 'Новая категория', alt: '' },
    { href: '/products/linii-dlya-holodnotverdeyushhih-smesej-hts/', title: 'Линии для ХТС', alt: '' },
    { href: '/products/zapchasti/', title: 'Запчасти', alt: '' },
    { href: '/products/drobemetnoe-oborudovanie/', title: 'Дробемёты', alt: '' },
  ];
  const block = { type: 'catalogCards', design: 'home', source: 'categories', items } as const;
  const html = page([home, block]);
  const cards = html.match(/<a [^>]*class="equip-card"[^>]*>/g) ?? [];
  assert.deepEqual(cards.map((card) => card.match(/href="([^"]+)"/)?.[1]), items.map((item) => item.href));
  assert.deepEqual(cards.map((card) => card.match(/data-equipment-group="([^"]+)"/)?.[1]), ['heat', undefined, 'casting', 'shop', 'cleaning']);
  assert.ok(cards.every((card) => !card.includes('hidden')));
  assert.match(html, /<div [^>]*hidden=""[^>]*data-equipment-tools=""/);
  assert.ok(html.includes('class="equip__hts" href="' + items[2]!.href + '"'));
  assert.doesNotMatch(page([home, { ...block, items: items.slice(0, 2) }]), /data-equipment-tools|class="equip__hts"/);
  const subpage = renderBlocksToHtml([block], buildRenderContext('/products/', [block], site, null));
  assert.doesNotMatch(subpage, /data-equipment-|class="equip__hts"/);
});

test('у стержневых машин исправляется только прежний дубликат фото ЛВМ на главной', () => {
  const href = '/products/sterzhnevye-mashiny/';
  const item = { href, title: 'Стержневые машины', image: '/img/home-cat-8.jpg?v=2', alt: 'Стержневая машина' };
  const block = { type: 'catalogCards', design: 'home', source: 'categories', items: [item] } as const;
  const html = page([{ ...block, items: [{ ...item, imageAttrs: { srcset: '/old.jpg 1x' } }] }]);
  assert.match(html, /\/img\/sterzh\/dvuhpozitsionnaya-vertikalnaya-goryachie-yashchiki\.jpg/);
  assert.match(html, /alt="Стержневая машина"/);
  assert.doesNotMatch(html, /home-cat-8|old\.jpg/);
  assert.match(page([{ ...block, items: [{ ...item, image: '/img/upload/new.jpg' }] }]), /\/img\/upload\/new\.jpg/);
  assert.match(page([{ ...block, items: [{ ...item, href: '/products/oborudovanie-lvm/' }] }]), /home-cat-8\.jpg/);
  assert.match(page([{ ...block, design: 'teaser', items: [item] }]), /home-cat-8\.jpg/);
});

test('праздник сохраняет H1 и заменяет экран с фильмом', () => {
  const html = page([home, { type: 'leadgen' }], {
    id: 'example', name: 'Праздник', eyebrow: 'Коллегам', title: 'С праздником!', text: 'Поздравляем!',
    signature: '', image: '/img/banner.jpg', imagePosition: '50% 50%', effect: 'none',
  });
  assert.ok(html.includes(home.title));
  assert.ok(html.includes('С праздником!'));
  assert.doesNotMatch(html, /data-foundry-film|\/motion\//);
  assert.equal(forms(html), 1);
});

test('шапка, быстрый звонок, сравнение КП и подбор используют одну форму с исходными названиями', () => {
  const html = page([home, { type: 'catalogCta' }, { type: 'leadgen', attrs: { id: 'selection' } }, { type: 'bestOffer' }]);
  assert.equal(forms(html), 1);
  assert.equal((html.match(/ id="request-call"/g) ?? []).length, 1);
  assert.equal((html.match(/href="#selection" data-request-mode="offer"/g) ?? []).length, 2);
  assert.match(html, /href="#selection" data-request-mode="call" data-source="Звонок с главной"/);
  assert.match(html, /<h2[^>]*>Консультация<\/h2>/);
  assert.deepEqual(Array.from(html.matchAll(/data-mode="([^"]+)"/g), (m) => m[1]), ['project', 'call', 'offer']);
  for (const name of ['name', 'phone', 'email', 'task', 'file', 'consent', 'source']) {
    assert.equal((html.match(new RegExp(' name="' + name + '"', 'g')) ?? []).length, 1, name);
  }
});

test('если на странице нет формы подбора, остаётся самостоятельная форма предложения', () => {
  for (const block of [{ type: 'bestOffer' }, { type: 'catalogCta' }] as const) {
    const html = page([block]);
    assert.equal(forms(html), 1);
    assert.doesNotMatch(html, /data-request-mode=|data-request-form=/);
    assert.match(html, /name="phone"/);
  }
});
