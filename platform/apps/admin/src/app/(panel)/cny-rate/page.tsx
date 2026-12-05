import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { serviceJson } from '@/lib/services';
import { CnyRateEditor, type CnyState } from './CnyRateEditor';

export const metadata: Metadata = { title: 'Курс юаня' };

export default async function CnyRatePage() {
  const user = await requireUser('content');
  const state = await serviceJson<CnyState>('content', 'cny-rate', { user });
  return (
    <>
      <PageHeader
        title="Курс юаня"
        description="Цену товара и позиции «Наличия на складе» можно задать в юанях — переключатель ₽ / ¥ у цены. На сайте она в рублях по курсу юаня, округлённая до тысяч. Курс ЦБ РФ сервис берёт сам раз в час; сменился курс — цены пересчитываются, страницы сайта обновляются в течение минуты."
      />
      <CnyRateEditor initial={state} />
    </>
  );
}
