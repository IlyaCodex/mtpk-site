'use client';

import { useState } from 'react';
import { calculatorNames, type CalculatorId } from '@mtpk/shared/contracts';
import { calculatorStats, history, intervals, type DailyCount, type Interval } from '../../lib/calculator-stats';

const fmt = (n: number) => n.toLocaleString('ru-RU');
const date = (key: string) => key.split('-').reverse().join('.');
const metrics = { day: 'Сегодня', week: 'С понедельника', month: 'С начала месяца', total: 'Всего' };
const columns = { day: 'Сегодня', week: 'Неделя', month: 'Месяц', total: 'Всего' };
const keys = Object.keys(metrics) as (keyof typeof metrics)[];
const size = 10;

export function CalculatorStats({ rows, today }: { rows: DailyCount[]; today: string }) {
  const [unit, setUnit] = useState<Interval>('day');
  const [tool, setTool] = useState<CalculatorId | 'all'>('all');
  const [offset, setOffset] = useState(0);
  const { first, totals, tools } = calculatorStats(rows, today);
  const series = history(rows, today, unit, tool);
  const last = series.length - offset;
  const points = series.slice(Math.max(0, last - size), last);
  const peak = Math.max(1, ...points.map(p => p.count));
  const control = 'rounded-md border border-slate-200 px-2.5 py-1 text-xs hover:bg-slate-50 disabled:opacity-40';
  return (
    <div className="@container space-y-4 text-sm tabular-nums text-slate-700">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {keys.map(k => (
          <div key={k} className="rounded-xl bg-brand-50 px-4 py-3">
            <div className="text-xs text-brand-700">{metrics[k]}</div>
            <div className="mt-1 text-2xl font-semibold text-brand-900">{fmt(totals[k])}</div>
          </div>
        ))}
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-5 @min-[960px]:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="min-w-0 overflow-x-auto">
          <table className="w-full text-right text-[11px] @min-[420px]:text-xs">
            <thead className="text-slate-500">
              <tr><th scope="col" className="py-2 text-left font-medium">Калькулятор</th>
                {keys.map(k => <th scope="col" className="px-1 font-medium @min-[420px]:px-2" key={k} title={metrics[k]}>{columns[k]}</th>)}
              </tr>
            </thead>
            <tbody>
              {tools.map(row => (
                <tr key={row.id} className={tool === row.id ? 'bg-brand-50' : 'border-t border-slate-100'}>
                  <th scope="row" className="text-left font-medium">
                    <button type="button" aria-pressed={tool === row.id} className="py-2 text-left text-brand-700 hover:underline"
                      onClick={() => { setTool(tool === row.id ? 'all' : row.id); setOffset(0); }}>{calculatorNames[row.id]}</button>
                  </th>
                  {keys.map(k => <td key={k} className="px-1 @min-[420px]:px-2">{fmt(row[k])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select aria-label="Калькулятор на графике" value={tool} className="max-w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
              onChange={e => { setTool(e.target.value as typeof tool); setOffset(0); }}>
              <option value="all">Все калькуляторы</option>
              {tools.map(({ id }) => <option key={id} value={id}>{calculatorNames[id]}</option>)}
            </select>
            <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs" role="group" aria-label="Группировка расчётов">
              {(Object.keys(intervals) as Interval[]).map(k => (
                <button type="button" key={k} aria-pressed={unit === k}
                  className="rounded-md px-2.5 py-1.5 text-slate-500 aria-pressed:bg-white aria-pressed:text-brand-800 aria-pressed:shadow-xs"
                  onClick={() => { setUnit(k); setOffset(0); }}>{intervals[k]}</button>
              ))}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500" aria-live="polite">
              {date(points[0]!.day < first ? first : points[0]!.day)} – {date(points.at(-1)!.end)} · Расчётов за период {fmt(points.reduce((s,p) => s + p.count, 0))}
            </span>
            <div className="flex gap-1">
              <button type="button" className={control} disabled={last <= size} onClick={() => setOffset(offset + size)}>Раньше</button>
              <button type="button" className={control} disabled={!offset} onClick={() => setOffset(offset - size)}>Позже</button>
            </div>
          </div>
          <div className="overflow-x-auto" dir="rtl">
            <ol dir="ltr" className="mt-5 flex w-max min-w-full items-end gap-1 text-center text-xs">
              {points.map(({ day, end, count }) => {
                const start = day < first ? first : day;
                const label = unit === 'month' ? date(day).slice(3) : date(start).slice(0, 5);
                const title = (start === end ? date(start) : date(start) + ' – ' + date(end)) + ' · ' + fmt(count);
                return (
                  <li key={day} title={title} aria-label={title} className="min-w-11 max-w-24 flex-1">
                    <div className="font-medium text-brand-800">{fmt(count)}</div>
                    <div className="mt-1 border-b border-slate-200">
                      <div className="mx-auto w-3/5 max-w-10 rounded-t bg-brand-600" style={{ height: count ? Math.max(3, 136 * count / peak) : 0 }} />
                    </div>
                    <div className="mt-2 text-slate-500">{label}</div>
                  </li>
                );
              })}
            </ol>
          </div>
          {!points.some(p => p.count) && <p className="mt-4 text-xs text-slate-500">За этот период расчётов пока нет.</p>}
        </div>
      </div>
      <p className="border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-500">
        Учёт с {date(first)} по времени Екатеринбурга. Один расчёт фиксируется после 1,2 секунды без правок при корректном результате.
        Просмотр примеров и ошибки ввода не учитываются. Неделя начинается в понедельник.
      </p>
    </div>
  );
}
