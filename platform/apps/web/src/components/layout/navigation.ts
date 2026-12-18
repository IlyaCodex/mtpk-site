import { catalogOrder, isPriorityCategory } from '@mtpk/ui/rules';

export const utilities = ['/praktikum/', '/kalkulyatory/'];

export function navigationOrder<T extends { href?: string }>(items: T[]) {
  const rank = (item: T) => utilities.indexOf(item.href ?? '');
  return [...items].sort((a, b) => rank(a) - rank(b));
}

// В обеих версиях меню выносим первые направления в начало первой группы.
// Остальные ссылки остаются в своих группах в порядке из настроек сайта.
export function catalogGroups<T extends { links: { href: string }[] }>(groups: T[]): T[] {
  const first = groups.flatMap((group) => group.links).filter((link) => isPriorityCategory(link.href));
  if (!first.length) return groups;
  return groups.map((group, i) => {
    const links = group.links.filter((link) => !first.includes(link));
    if (i) return { ...group, links };
    const heading = 'title' in group ? { title: 'Основное оборудование' } : { label: 'Основное оборудование' };
    return { ...group, ...heading, links: [...catalogOrder(first), ...links] };
  }).filter((group) => group.links.length);
}
