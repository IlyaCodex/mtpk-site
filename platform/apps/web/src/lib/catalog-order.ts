import type { Block } from '@mtpk/content-model';
import { catalogRank } from '@mtpk/ui/rules';

// На /products/ разделы и выпадающий список приходят отдельными блоками CMS.
// Меняем только их собственные места, не сдвигая стили, скрипты и врезки.
function orderedSlots<T>(items: T[], slug: (item: T) => string | undefined): T[] {
  const slots = items.map((item) => ({ item, key: slug(item) }));
  const ordered = slots.filter(({ key }) => key).sort((a, b) => catalogRank(a.key!) - catalogRank(b.key!));
  let i = 0;
  return slots.map(({ item, key }) => key ? ordered[i++].item : item);
}

function orderSelect(html: string) {
  return html.replace(/<select\b[^>]*\bdata-cat-select\b[^>]*>[\s\S]*?<\/select>/gi, (select) => {
    const option = /<option\b[^>]*>[\s\S]*?<\/option>/gi;
    const sorted = orderedSlots(select.match(option) ?? [], (tag) => {
      const value = tag.match(/\bvalue=["']([^"']+)["']/i)?.[1];
      return value === 'all' ? undefined : value;
    });
    let i = 0;
    return select.replace(option, () => sorted[i++]);
  });
}

export function orderCatalog(blocks: Block[]): Block[] {
  const sections = orderedSlots(blocks, (b) => {
    if (b.type !== 'html') return;
    const start = b.html.match(/^\s*<section\b[^>]*>/i)?.[0];
    if (start?.includes('cat-index')) return start.match(/\bdata-cat=["']([^"']+)["']/i)?.[1];
  });
  return sections.map((b) => b.type === 'html' && b.html.includes('data-cat-select')
    ? { ...b, html: orderSelect(b.html) } : b);
}
