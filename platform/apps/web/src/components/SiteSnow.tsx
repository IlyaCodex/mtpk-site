import type { SnowWindow } from '@mtpk/content-model';

/**
 * Снег на всех страницах (админка «Праздники» → «Снег на всём сайте»): прозрачный холст поверх
 * страницы, сквозь него щёлкается. Рисует общий модуль сайта (client/snow.ts) — только в окне
 * data-from…data-to (мс UTC) по часам браузера: страница могла собраться раньше начала периода.
 * Без скрипта и вне окна холст не виден.
 */
export function SiteSnow({ snow }: { snow: SnowWindow | null }) {
  if (!snow) return null;
  return <canvas className="site-snow" data-from={snow.start} data-to={snow.end} aria-hidden="true" />;
}
