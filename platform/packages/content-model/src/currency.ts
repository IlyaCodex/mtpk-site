import { z } from 'zod';

/**
 * Цены в юанях: в карточке товара («Цена, ¥» — productHero.amountCny) и у позиции «Наличия на складе» (priceCny)
 * цену можно задать в юанях — рубли на сайте считаются по курсу юаня и округляются до тысяч
 * (1 593 367,22 ₽ → 1 593 000 ₽). Курс — ЦБ РФ на дату (контент-сервис берёт его сам и при смене пересчитывает
 * цены) или свой, если указан в админке «Курс юаня». Хранится отдельной настройкой (content.settings, ключ cny-rate).
 */

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'дата — ГГГГ-ММ-ДД');

export const cnyRateSettings = z.object({
  /** курс ЦБ РФ: ₽ за 1 юань на дату date (ГГГГ-ММ-ДД), получен в fetchedAt (ISO) */
  cbr: z.object({ rate: z.number().positive(), date: isoDate, fetchedAt: z.string() }).nullable().default(null),
  /** свой курс вместо курса ЦБ (₽ за 1 юань); null — курс ЦБ */
  manual: z.number().positive().max(1000).nullable().default(null),
});
export type CnyRateSettings = z.infer<typeof cnyRateSettings>;
export const DEFAULT_CNY_RATE: CnyRateSettings = { cbr: null, manual: null };

/** Действующий курс: свой, иначе ЦБ; нет ни того, ни другого — null (рубли не пересчитываются). */
export const cnyRate = (s: Pick<CnyRateSettings, 'cbr' | 'manual'>): number | null => s.manual ?? s.cbr?.rate ?? null;

/** Шаг округления рублей. */
export const RUB_STEP = 1000;

/** Цена в рублях из цены в юанях: по курсу, до тысяч по правилам округления (не меньше 1 000 ₽). */
export function cnyToRub(cny: number, rate: number): number {
  return Math.max(RUB_STEP, Math.round((cny * rate) / RUB_STEP) * RUB_STEP);
}

/** Курс для подписей: «11,2345 ₽». */
export const rateText = (rate: number): string => `${rate.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} ₽`;

/** Курс ЦБ на дату из ежедневного файла ЦБ РФ (XML_daily.asp): юань — CharCode CNY, курс — Value / Nominal. */
export function parseCbrCny(xml: string): { rate: number; date: string } | null {
  const date = xml.match(/<ValCurs\b[^>]*\bDate="(\d{2})\.(\d{2})\.(\d{4})"/);
  const valute = [...xml.matchAll(/<Valute\b[^>]*>([\s\S]*?)<\/Valute>/g)].map((m) => m[1]!).find((v) => /<CharCode>\s*CNY\s*<\/CharCode>/.test(v));
  if (!date || !valute) return null;
  const num = (tag: string) => Number(valute.match(new RegExp(`<${tag}>\\s*([\\d\\s,.]+?)\\s*</${tag}>`))?.[1]?.replace(/\s/g, '').replace(',', '.'));
  const nominal = num('Nominal') || 1;
  const value = num('Value');
  if (!Number.isFinite(value) || value <= 0) return null;
  return { rate: Math.round((value / nominal) * 10_000) / 10_000, date: `${date[3]}-${date[2]}-${date[1]}` };
}
