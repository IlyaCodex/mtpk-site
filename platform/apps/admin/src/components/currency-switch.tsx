'use client';

import Link from 'next/link';
import { rateSource, type CnyRate } from '@/lib/cny';
import { cx } from './ui';

/** Валюта ввода цены: рубли или юани (рубли тогда считаются по курсу юаня). */
export function CurrencySwitch({ cny, onChange, disabled }: { cny: boolean; onChange: (cny: boolean) => void; disabled?: boolean }) {
  const item = (on: boolean, label: string, title: string) => (
    <button
      type="button"
      title={title}
      aria-pressed={cny === on}
      disabled={disabled}
      onClick={() => cny !== on && onChange(on)}
      className={cx('h-6 min-w-8 rounded-md px-2 text-xs font-semibold transition', cny === on ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800')}
    >
      {label}
    </button>
  );
  return (
    <span className="inline-flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5" role="group" aria-label="Валюта цены">
      {item(false, '₽', 'Цена в рублях')}
      {item(true, '¥', 'Цена в юанях — рубли по курсу юаня, до тысяч')}
    </span>
  );
}

/** Подпись под ценой в юанях: сколько это в рублях и по какому курсу. */
export function CnyHint({ rub, rate }: { rub: number | undefined | null; rate: CnyRate | null | undefined }) {
  if (rate === undefined) return <span className="mt-1 block text-xs text-slate-500">Курс юаня загружается…</span>;
  if (!rate?.rate) {
    return (
      <span className="mt-1 block rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-800">
        Курса юаня пока нет — рубли посчитаются, когда сервис получит курс ЦБ, или задайте свой курс в разделе{' '}
        <Link className="underline" href="/cny-rate">
          «Курс юаня»
        </Link>
        .
      </span>
    );
  }
  return (
    <span className="mt-1 block text-xs text-slate-500">
      {rub ? <b className="font-semibold text-slate-800">= {rub.toLocaleString('ru-RU')} ₽</b> : 'Введите цену в юанях'} — {rateSource(rate)}, до тысяч; при смене курса
      рубли пересчитываются сами (
      <Link className="underline" href="/cny-rate">
        «Курс юаня»
      </Link>
      )
    </span>
  );
}
