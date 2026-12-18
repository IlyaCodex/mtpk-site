import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalogGroups, navigationOrder } from '../components/layout/navigation';
import { orderCatalog } from './catalog-order';

const blast = 'drobemetnoe-oborudovanie';
const furnace = 'induktsionnye-plavilnye-pechi';
const cooling = 'sistemy-ohlazhdeniya';
const hts = 'linii-dlya-holodnotverdeyushhih-smesej-hts';
const source = ['other', cooling, furnace, 'extra', hts, blast];
const expected = [blast, furnace, cooling, hts, 'other', 'extra'];

test('Порядок разделов и фильтра совпадает, остальные блоки не сдвигаются', () => {
  const html = (s: string) => ({ type: 'html' as const, html: s });
  const section = (slug: string) => html(`<section class="cat-index" data-cat="${slug}"></section>`);
  const select = (slugs: string[]) => html(`<select data-cat-select>${['all', ...slugs].map(s => `<option value="${s}">${s}</option>`).join('')}</select>`);
  const page = (slugs: string[]) => [select(slugs), section(slugs[0]), html('<aside>Текст</aside>'), ...slugs.slice(1).map(section)];
  assert.deepEqual(orderCatalog(page(source)), page(expected));
});

test('В обоих меню ХТС переносится в первую группу без повтора', () => {
  const link = (slug: string) => ({ href: '/products/' + slug + '/' });
  for (const title of [{ title: 'Техника' }, { label: 'Техника' }]) {
    const groups = catalogGroups([{ ...title, links: [cooling, 'other', furnace, blast].map(link) }, { ...title, links: [hts, 'extra'].map(link) }]);
    assert.deepEqual(groups[0].links, expected.slice(0, 5).map(link));
    assert.deepEqual(groups[1].links, [link('extra')]);
  }
});

test('Практикум и инженерные калькуляторы идут за обычными ссылками', () => {
  const inputs = ['/kalkulyatory/', '/contacts/', '/praktikum/', '/reviews/'].map(href => ({ href }));
  assert.deepEqual(navigationOrder(inputs), [inputs[1], inputs[3], inputs[2], inputs[0]]);
});
