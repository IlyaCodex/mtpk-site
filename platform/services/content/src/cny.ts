/**
 * Цены в юанях (админка «Курс юаня»): в карточке товара — productHero.amountCny, у позиции «Наличия» — priceCny.
 * Рубли (amount, price) считает сервис: при сохранении — по действующему курсу, при смене курса — заново.
 * Курс ЦБ РФ сервис берёт сам (index.ts: при запуске и раз в час); свой курс из админки главнее курса ЦБ.
 * Округление — до тысяч (content-model currency.ts).
 */
import { cnyRate, cnyToRub, parseCbrCny, type Block, type CnyRateSettings } from '@mtpk/content-model';
import type { Logger } from '@mtpk/shared';
import { Prisma, type Db } from './db.ts';
import type { ContentStore } from './store.ts';

/** Ежедневный файл курсов ЦБ РФ (windows-1251). */
const CBR_URL = 'https://www.cbr.ru/scripts/XML_daily.asp';
/** Запасной источник — тот же файл ЦБ в JSON. */
const CBR_JSON_URL = 'https://www.cbr-xml-daily.ru/daily_json.js';

export interface CnyDeps {
  db: Db;
  store: ContentStore;
  log: Logger;
  notifyWeb: (paths: string[] | 'all') => Promise<void>;
}

/** Курс юаня ЦБ РФ на последнюю опубликованную дату. */
export async function fetchCbrCny(): Promise<{ rate: number; date: string }> {
  try {
    const res = await fetch(CBR_URL, { signal: AbortSignal.timeout(20_000) });
    // нужные поля (дата, код валюты, номинал, курс) — латиница и цифры: кириллица файла не нужна
    const parsed = res.ok ? parseCbrCny(Buffer.from(await res.arrayBuffer()).toString('latin1')) : null;
    if (parsed) return parsed;
  } catch {
    /* сайт ЦБ не ответил — запасной источник */
  }
  const res = await fetch(CBR_JSON_URL, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`курс ЦБ недоступен: ${res.status}`);
  const data = (await res.json()) as { Date?: string; Valute?: { CNY?: { Nominal?: number; Value?: number } } };
  const cny = data.Valute?.CNY;
  const date = data.Date?.slice(0, 10) ?? '';
  if (!cny?.Value || cny.Value <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('в ответе ЦБ нет курса юаня');
  return { rate: Math.round((cny.Value / (cny.Nominal || 1)) * 10_000) / 10_000, date };
}

/** Рубли в карточках товара из цены в юанях. Курса нет — блоки как есть. */
export function withCnyPrices(blocks: Block[], rate: number | null): { blocks: Block[]; changed: boolean } {
  if (rate === null) return { blocks, changed: false };
  let changed = false;
  const out = blocks.map((b) => {
    if (b.type !== 'productHero' || !b.amountCny) return b;
    const amount = cnyToRub(b.amountCny, rate);
    if (b.amount === amount) return b;
    changed = true;
    return { ...b, amount };
  });
  return { blocks: changed ? out : blocks, changed };
}

/** Цена позиции склада в рублях: из юаней по курсу; без цены в юанях или без курса — как задана. */
export const stockRub = (price: number | null | undefined, priceCny: number | null | undefined, rate: number | null): number | null =>
  priceCny && rate !== null ? cnyToRub(priceCny, rate) : price || null;

/**
 * Пересчёт по действующему курсу всего, что задано в юанях: карточки товаров и позиции склада. Изменённое —
 * из кеша и сайту на перегенерацию (цена склада видна и на странице товара, и в блоках склада).
 */
export async function applyCnyRate({ db, store, log, notifyWeb }: CnyDeps): Promise<{ rate: number | null; pages: string[]; stock: number }> {
  const rate = cnyRate(await store.cnyRateSettings());
  if (rate === null) return { rate, pages: [], stock: 0 };
  const rows = await db.$queryRaw<{ id: number; path: string; blocks: unknown }[]>`SELECT id, path, blocks FROM content.pages WHERE blocks::text LIKE '%"amountCny"%'`;
  const pages: string[] = [];
  for (const row of rows) {
    const { blocks, changed } = withCnyPrices(row.blocks as Block[], rate);
    if (!changed) continue;
    // цена сменилась — страница изменилась (дата в карте сайта), но не «правка в админке»
    await db.page.update({ where: { id: row.id }, data: { blocks: blocks as Prisma.InputJsonValue, lastmodAt: new Date() } });
    pages.push(row.path);
  }
  const items = await db.stockItem.findMany({ where: { priceCny: { not: null } }, select: { id: true, url: true, price: true, priceCny: true } });
  const urls: string[] = [];
  let stock = 0;
  for (const it of items) {
    const price = stockRub(it.price, it.priceCny, rate);
    if (price === it.price) continue;
    // позицию могли пересохранить в админке за это время — тогда её цену уже посчитало сохранение
    const { count } = await db.stockItem.updateMany({ where: { id: it.id, priceCny: it.priceCny }, data: { price } });
    stock += count;
    if (count && it.url.startsWith('/products/')) urls.push(it.url);
  }
  if (pages.length || stock) {
    const paths = [...new Set([...pages, ...(stock ? [...(await store.stockPages()), ...urls] : [])])];
    await store.purge(paths);
    await notifyWeb(paths);
    log.info({ rate, pages: pages.length, stock }, 'цены в юанях пересчитаны по новому курсу');
  }
  return { rate, pages, stock };
}

/** Курс ЦБ — в настройку (и время проверки), затем пересчёт цен. Ошибка ЦБ — исключение, настройка не меняется. */
export async function refreshCnyRate(deps: CnyDeps): Promise<CnyRateSettings> {
  const cbr = await fetchCbrCny();
  const cur = await deps.store.cnyRateSettings();
  if (cur.cbr?.rate !== cbr.rate || cur.cbr?.date !== cbr.date) deps.log.info({ from: cur.cbr, to: cbr }, 'курс юаня ЦБ обновился');
  await deps.store.saveCnyRateSettings({ ...cur, cbr: { ...cbr, fetchedAt: new Date().toISOString() } });
  await applyCnyRate(deps);
  return deps.store.cnyRateSettings();
}
