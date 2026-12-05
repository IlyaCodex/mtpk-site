'use client';

import Link from 'next/link';
import { useState } from 'react';
import { rateText } from '@mtpk/content-model';
import { Icon } from '@/components/icons';
import { toast } from '@/components/toast';
import { Badge, Button, Card, cx } from '@/components/ui';
import { api } from '@/lib/client-api';
import { dateRu, rateSource, type CnyRate } from '@/lib/cny';

/** Ответ контент-сервиса /admin/v1/cny-rate: курс и всё, что задано в юанях. */
export type CnyState = CnyRate & {
  pages: { id: number; productId: number | null; path: string; title: string; amountCny: number; amount: number | null }[];
  stock: { url: string; title: string; priceCny: number; price: number | null; hidden: boolean }[];
};

const rub = (n: number | null) => (n ? `${n.toLocaleString('ru-RU')} ₽` : '—');
const yuan = (n: number) => `${n.toLocaleString('ru-RU')} ¥`;
/** Время проверки — по Екатеринбургу, как режим работы на сайте. */
const when = (iso: string) =>
  new Date(iso).toLocaleString('ru-RU', { timeZone: 'Asia/Yekaterinburg', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Курс юаня: курс ЦБ (обновляется сам), свой курс вместо него и список цен в юанях с рублями по курсу. */
export function CnyRateEditor({ initial }: { initial: CnyState }) {
  const [state, setState] = useState(initial);
  const [manual, setManual] = useState(initial.manual !== null ? String(initial.manual).replace('.', ',') : '');
  const [busy, setBusy] = useState<'refresh' | 'save' | null>(null);
  const typed = Number(manual.replace(/\s/g, '').replace(',', '.'));
  const manualValid = manual.trim() !== '' && Number.isFinite(typed) && typed > 0 && typed <= 1000;

  async function run(kind: 'refresh' | 'save', call: () => Promise<CnyState>, done: string) {
    setBusy(kind);
    try {
      const next = await call();
      setState(next);
      setManual(next.manual !== null ? String(next.manual).replace('.', ',') : '');
      toast.ok(done);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(null);
    }
  }
  const refresh = () => run('refresh', () => api<CnyState>('content/cny-rate/refresh', { method: 'POST' }), 'Курс ЦБ проверен, цены в юанях пересчитаны');
  const saveManual = (value: number | null) =>
    run(
      'save',
      () => api<CnyState>('content/cny-rate', { method: 'PUT', json: { manual: value } }),
      value === null ? 'Цены считаются по курсу ЦБ' : 'Свой курс сохранён, цены в юанях пересчитаны',
    );

  const count = state.pages.length + state.stock.length;
  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Действующий курс">
          <div className="text-3xl font-semibold text-slate-900 tabular-nums">{state.rate ? rateText(state.rate) : '—'}</div>
          <p className="mt-1 text-sm text-slate-500">{state.rate ? `за 1 юань: ${rateSource(state)}` : 'Курса нет: сервис ещё не получил курс ЦБ, свой не задан'}</p>
          <p className="mt-3 text-xs text-slate-500">Рубли округляются до тысяч: 1 593 367 ₽ → 1 593 000 ₽, 1 593 500 ₽ → 1 594 000 ₽.</p>
        </Card>

        <Card
          title="Курс ЦБ РФ"
          actions={
            <Button size="sm" onClick={refresh} disabled={busy !== null}>
              <Icon name="activity" className="h-4 w-4" />
              {busy === 'refresh' ? 'Проверяю…' : 'Обновить сейчас'}
            </Button>
          }
        >
          {state.cbr ? (
            <>
              <div className="text-xl font-semibold text-slate-900 tabular-nums">{rateText(state.cbr.rate)}</div>
              <p className="mt-1 text-sm text-slate-500">на {dateRu(state.cbr.date)}</p>
              <p className="mt-3 text-xs text-slate-500">Проверен {when(state.cbr.fetchedAt)} (время ЕКБ). Сервис проверяет курс сам раз в час.</p>
            </>
          ) : (
            <p className="text-sm text-slate-500">Курс ЦБ ещё не получен — нажмите «Обновить сейчас».</p>
          )}
        </Card>

        <Card title="Свой курс" actions={state.manual !== null ? <Badge tone="amber">действует вместо ЦБ</Badge> : undefined}>
          <div className="flex items-center gap-2">
            <input
              className="field"
              inputMode="decimal"
              aria-label="Свой курс, ₽ за 1 юань"
              placeholder={state.cbr ? String(state.cbr.rate).replace('.', ',') : 'Например: 12,5'}
              value={manual}
              onChange={(e) => setManual(e.target.value)}
            />
            <span className="shrink-0 text-sm text-slate-500">₽ за ¥</span>
          </div>
          {manual.trim() !== '' && !manualValid && <p className="mt-1 text-xs text-red-600">Курс — число больше нуля, например 12,5</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="primary" onClick={() => saveManual(Math.round(typed * 10_000) / 10_000)} disabled={!manualValid || busy !== null || typed === state.manual}>
              Применить
            </Button>
            {state.manual !== null && (
              <Button size="sm" onClick={() => saveManual(null)} disabled={busy !== null}>
                Вернуть курс ЦБ
              </Button>
            )}
          </div>
          <p className="mt-3 text-xs text-slate-500">Необязательно: пока свой курс задан, цены считаются по нему, а не по курсу ЦБ.</p>
        </Card>
      </div>

      <Card title={`Цены в юанях${count ? ` · ${count}` : ''}`}>
        {count === 0 ? (
          <p className="text-sm text-slate-500">
            Пока нет. Цену в юанях задают в карточке товара («Каталог продукции» → товар → цена, переключатель ₽ / ¥) и у позиции в разделе{' '}
            <Link className="underline" href="/stock">
              «Наличие на складе»
            </Link>
            . На сайте она будет в рублях по курсу.
          </p>
        ) : (
          <div className="-mx-5 -my-5 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-5 py-2 font-medium">Где</th>
                  <th className="px-5 py-2 font-medium">Позиция</th>
                  <th className="px-5 py-2 text-right font-medium">В юанях</th>
                  <th className="px-5 py-2 text-right font-medium">На сайте</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.pages.map((p) => (
                  <tr key={`p${p.id}`}>
                    <td className="px-5 py-2.5 whitespace-nowrap text-slate-500">Карточка товара</td>
                    <td className="px-5 py-2.5">
                      <Link className="font-medium text-slate-900 hover:text-brand-600" href={p.productId ? `/catalog/products/${p.productId}` : `/pages/${p.id}`}>
                        {p.title}
                      </Link>
                      <div className="font-mono text-xs text-slate-400">{p.path}</div>
                    </td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap tabular-nums">{yuan(p.amountCny)}</td>
                    <td className="px-5 py-2.5 text-right font-semibold whitespace-nowrap tabular-nums">{rub(p.amount)}</td>
                  </tr>
                ))}
                {state.stock.map((s, i) => (
                  <tr key={`s${i}`} className={cx(s.hidden && 'text-slate-400')}>
                    <td className="px-5 py-2.5 whitespace-nowrap text-slate-500">Наличие на складе</td>
                    <td className="px-5 py-2.5">
                      <Link className="font-medium text-slate-900 hover:text-brand-600" href="/stock">
                        {s.title}
                      </Link>
                      {s.hidden && (
                        <span className="ml-2">
                          <Badge>скрыта на сайте</Badge>
                        </span>
                      )}
                      {s.url && <div className="font-mono text-xs text-slate-400">{s.url}</div>}
                    </td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap tabular-nums">{yuan(s.priceCny)}</td>
                    <td className="px-5 py-2.5 text-right font-semibold whitespace-nowrap tabular-nums">{rub(s.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
