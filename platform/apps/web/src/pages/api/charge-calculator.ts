import type { NextApiRequest, NextApiResponse } from 'next';
import { getPage } from '@/lib/content';
import { clientModuleUrl } from '@/lib/assets';

// У расчёта шихты собственные стили, окна и печатные формы. Отдаём один
// документ из CMS без второй шапки сайта и без дублирования формы в React.
export default async function handler(_req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  try {
    const page = await getPage('/kalkulyatory/raschet-shihty/');
    if (!page?.bodyHtml) return res.status(404).send('Страница не найдена');
    const src = clientModuleUrl('charge-counter');
    const html = src ? page.bodyHtml.replace('</body>', `<script type="module" src="${src}"></script></body>`) : page.bodyHtml;
    return res.setHeader('Content-Type', 'text/html; charset=utf-8').send(html);
  } catch {
    return res.status(502).send('Не удалось загрузить калькулятор');
  }
}
