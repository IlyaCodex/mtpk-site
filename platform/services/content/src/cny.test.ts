import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Block } from '@mtpk/content-model';
import { stockRub, withCnyPrices } from './cny.ts';

const hero = (extra: Record<string, unknown>) =>
  ({ type: 'productHero', breadcrumbs: [], media: { photos: [{ src: '/img/a.jpg', alt: '' }], thumbs: 'grid', zoom: true }, title: 'Печь', keyspecs: [], actions: [], facts: [], ...extra }) as Block;

test('карточка товара: рубли из юаней по курсу, до тысяч', () => {
  const { blocks, changed } = withCnyPrices([hero({ amountCny: 141_900, amount: 1_000_000 }), { type: 'spacer', size: 'm' } as unknown as Block], 11.2288);
  assert.equal(changed, true);
  assert.equal((blocks[0] as { amount?: number }).amount, 1_593_000);
  assert.deepEqual(blocks[1], { type: 'spacer', size: 'm' });
});

test('карточка товара: без юаней, без курса или уже по курсу — как есть', () => {
  const rub = [hero({ amount: 2_000_000 })];
  assert.equal(withCnyPrices(rub, 11.2288).blocks, rub);
  const cny = [hero({ amountCny: 141_900, amount: 1_593_000 })];
  assert.equal(withCnyPrices(cny, 11.2288).changed, false);
  assert.equal(withCnyPrices(cny, null).changed, false);
});

test('позиция склада: юани главнее рублей; без курса — рубли как заданы', () => {
  assert.equal(stockRub(1_000_000, 141_900, 11.2288), 1_593_000);
  assert.equal(stockRub(1_250_000, null, 11.2288), 1_250_000);
  assert.equal(stockRub(1_250_000, 141_900, null), 1_250_000);
  assert.equal(stockRub(0, null, 11.2288), null);
});
