import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildCompareIndex } from '@mtpk/content-kit';
import { createLogger } from '@mtpk/shared';
import { ContentStore } from './store.ts';

test('сравнение каталога по частям совпадает с полной выборкой и пропускает скрытые товары', async () => {
  const rows = Array.from({ length: 72 }, (_, i) => {
    const id = 2 * i + 1;
    const path = `/products/test/${id}/`;
    const specs = Array.from({ length: 6 }, (_, j) => `<tr><td>Размер ${j}</td><td>${id + j}</td></tr>`).join('');
    const html = i % 4 === 0
      ? '<div>Подбор без характеристик товара</div>'
      : `<div><nav class="breadcrumb"><a href="/products/test/">Товары</a></nav><section class="phero"><h1>Модель ${id}</h1></section><section class="cdoc"><table>${specs}</table></section></div>`;
    return { id, path, html, blocks: [{ type: 'html', html }] };
  });
  const hidden = [3, 47, 51];
  const calls: number[] = [];
  const db = {
    page: {
      async findMany({ where, orderBy, take }: { where: { id?: { gt: number } }; orderBy: { id: string }; take: number }) {
        assert.equal(orderBy.id, 'asc');
        assert(take > 0 && take < rows.length);
        const after = where.id?.gt ?? 0;
        if (calls.length) assert(after > calls[calls.length - 1]!);
        calls.push(after);
        return rows.filter((r) => r.id > after).slice(0, take);
      },
    },
  };
  const cache = {
    async wrap(key: string, _ttl: number, load: () => Promise<unknown>) {
      if (key === 'catalog') return { categories: [], subcategories: [], products: [] };
      if (key === 'hidden-pages') return { ids: hidden, paths: [] };
      return load();
    },
  };
  type Args = ConstructorParameters<typeof ContentStore>;
  const store = new ContentStore(db as unknown as Args[0], cache as Args[1], '', 60, createLogger('test', 'silent'));
  const expected = buildCompareIndex(rows.filter((r) => !hidden.includes(r.id)).map((r) => ({ path: r.path, body: r.html })));
  assert.deepEqual(expected.sections, ['/products/test/']);
  assert.deepEqual(await store.compare(), { index: expected.index, sections: expected.sections });
  assert(calls.length > 1);
});
