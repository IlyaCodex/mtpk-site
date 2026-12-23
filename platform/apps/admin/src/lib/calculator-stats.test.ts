import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculatorStats, history, periodStart, type DailyCount } from './calculator-stats.ts';

const rows: DailyCount[] = [
  { day: '2026-12-27', calculator: 'metal', count: 1 },
  { day: '2026-12-28', calculator: 'melt', count: 3 },
  { day: '2027-01-01', calculator: 'metal', count: 7 },
  { day: '2027-01-03', calculator: 'metal', count: 2 },
  { day: '2027-01-03', calculator: 'induction', count: 6 },
];
const today = '2027-01-03';

test('химия и шихта имеют независимые ряды, расчёты металла не смешиваются с шихтой', () => {
  const counts: DailyCount[] = [
    ...rows,
    { day: '2026-12-29', calculator: 'chemistry', count: 2 },
    { day: today, calculator: 'chemistry', count: 1 },
    { day: today, calculator: 'metallurgy', count: 4 },
  ];
  const { tools } = calculatorStats(counts, today);
  assert.deepEqual(tools.find(t => t.id === 'chemistry'), { id: 'chemistry', day: 1, week: 3, month: 1, total: 3 });
  assert.equal(tools.find(t => t.id === 'metal')?.total, 10);
  for (const period of ['day', 'week', 'month'] as const) {
    assert.equal(history(counts, today, period, 'metallurgy').at(-1)?.count, 4);
  }
});

test('неделя с понедельника пересекает Новый год, месяц и день считаются отдельно', () => {
  const { totals, tools } = calculatorStats(rows, today);
  assert.deepEqual(totals, { day: 8, week: 18, month: 15, total: 19 });
  assert.deepEqual(tools.find(t => t.id === 'metal'), { id: 'metal', day: 2, week: 9, month: 9, total: 10 });
  assert.equal(tools.find(t => t.id === 'cooling')?.total, 0);
  assert.deepEqual(history(rows, today, 'week', 'all').map(p => p.count), [1, 18]);
  assert.deepEqual(history(rows, today, 'month', 'all').map(p => p.count), [4, 15]);
  assert.deepEqual(history(rows, today, 'day', 'metal').map(p => p.count), [1, 0, 0, 0, 0, 7, 0, 2]);
  assert.equal(periodStart('2028-03-31', 'month', -1), '2028-02-01');
  assert.equal(periodStart('2028-03-01', 'day', -1), '2028-02-29');
});

test('до запуска нет фиктивной истории, текущий период обрывается сегодня', () => {
  assert.deepEqual(history([], today, 'day', 'all'), [{ day: today, end: today, count: 0 }]);
  const first: DailyCount[] = [{ day: '2026-12-18', calculator: 'metal', count: 0 }];
  assert.deepEqual(history(first, '2026-12-22', 'week', 'hts'), [
    { day: '2026-12-14', end: '2026-12-20', count: 0 },
    { day: '2026-12-21', end: '2026-12-22', count: 0 },
  ]);
});
