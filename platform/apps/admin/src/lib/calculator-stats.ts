import { calculatorNames, type CalculatorId } from '@mtpk/shared/contracts';

export type DailyCount = { day: string; calculator: CalculatorId; count: number };
export const intervals = { day: 'Дни', week: 'Недели', month: 'Месяцы' };
export type Interval = keyof typeof intervals;

const ids = Object.keys(calculatorNames) as CalculatorId[];
const key = (date: Date) => date.toISOString().slice(0, 10);

// Работаем только с календарными датами Екатеринбурга. UTC здесь нужен,
// чтобы часовой пояс компьютера и переходы на летнее время не сдвигали дату.
export function periodStart(day: string, unit: Interval, offset = 0) {
  const d = new Date(day + 'T00:00:00Z');
  if (unit === 'month') d.setUTCMonth(d.getUTCMonth() + offset, 1);
  else d.setUTCDate(d.getUTCDate() + (unit === 'week' ? 7 * offset - (d.getUTCDay() + 6) % 7 : offset));
  return key(d);
}

export function calculatorStats(rows: DailyCount[], today: string) {
  const week = periodStart(today, 'week');
  const month = periodStart(today, 'month');
  const empty = () => ({ day: 0, week: 0, month: 0, total: 0 });
  const totals = empty();
  const tools = new Map(ids.map(id => [id, empty()]));
  let first = today;
  for (const { day, calculator, count } of rows) {
    const tool = tools.get(calculator);
    if (!tool || day > today) continue;
    if (day < first) first = day;
    for (const item of [tool, totals]) {
      if (day === today) item.day += count;
      if (day >= week) item.week += count;
      if (day >= month) item.month += count;
      item.total += count;
    }
  }
  return { first, totals, tools: Array.from(tools, ([id, counts]) => ({ id, ...counts })) };
}

export function history(rows: DailyCount[], today: string, unit: Interval, filter: CalculatorId | 'all') {
  const start = periodStart(calculatorStats(rows, today).first, unit);
  const buckets = new Map<string, number>();
  for (const row of rows) {
    if (row.day > today || (filter !== 'all' && row.calculator !== filter)) continue;
    const day = periodStart(row.day, unit);
    buckets.set(day, (buckets.get(day) ?? 0) + row.count);
  }
  const result = [];
  for (let day = start; day <= today; day = periodStart(day, unit, 1)) {
    const end = periodStart(periodStart(day, unit, 1), 'day', -1);
    result.push({ day, end: end > today ? today : end, count: buckets.get(day) ?? 0 });
  }
  return result;
}
