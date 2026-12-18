import type { GetStaticPaths, GetStaticProps } from 'next';
import { heroPreload } from '@mtpk/content-kit/hero-css';
import { activeNavFor } from '@mtpk/content-kit/page-meta';
import { activeHoliday, nextHolidayChange, snowWindow, type Block } from '@mtpk/content-model';
import { Blocks, buildRenderContext, FOUNDRY_COVER, holidayImageHints, preloadHints } from '@mtpk/ui';
import { CookieConsent } from '@/components/CookieConsent';
import { SiteSnow } from '@/components/SiteSnow';
import { Viewport } from '@/components/Viewport';
import { Drawer } from '@/components/layout/Drawer';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { orderCatalog } from '@/lib/catalog-order';
import { getHolidays, getPage, getSettings, getSiteData } from '@/lib/content';
import { heroImage } from '@/lib/hero';
import { legacyScripts, pageModules, type SitePageProps } from '@/lib/page-props';
import { pageOgImage } from '@/lib/seo';
import { slugToPath } from '@/lib/site';

/** Страница уходит в браузер чистым HTML: без React-рантайма и без копии данных. */
export const config = { unstable_runtimeJS: false };

// У инструментов без обложки есть отдельные иллюстрации для превью ссылки.
const calculatorCovers: Record<string, string> = {
  '/kalkulyatory/vozduhovody/': '/img/kalkulyatory/air/share.png',
  '/kalkulyatory/raschet-chillera/': '/img/kalkulyatory/cooling-3/share.png',
};

// Страницы генерируются при первом запросе и кешируются (ISR); контент-сервис
// сообщает об изменениях через /api/revalidate. Час — страховка.
export const getStaticPaths: GetStaticPaths = async () => ({ paths: [], fallback: 'blocking' });

export const getStaticProps: GetStaticProps<SitePageProps> = async ({ params }) => {
  const path = slugToPath(params?.slug as string[] | undefined);
  const home = path === '/';
  // «Праздники» — всем страницам: снег на сайте (у главной ещё и праздничная обложка)
  const [page, settings, site, holidays] = await Promise.all([getPage(path), getSettings(), getSiteData(), getHolidays()]);
  if (!page || page.kind !== 'page') return { notFound: true, revalidate: 60 };
  const source = page.blocks as Block[];
  const blocks = path === '/products/' ? orderCatalog(source) : source;
  // главная в дни праздника — праздничная обложка (раздел «Праздники»): баннер предзагружается вместо фото обложки
  const now = Date.now();
  const hasFilm = home && blocks.some((b) => b.type === 'homeHero');
  const holiday = hasFilm ? activeHoliday(holidays, now) : null;
  // Сначала только один адаптивный постер. Видео запускается после появления обложки в видимой области.
  const hero = hasFilm ? null : await heroImage(blocks, page.cssTemplates, page.externalStyles);
  const preload = holiday ? holidayImageHints(holiday.image) : hasFilm ? FOUNDRY_COVER
    : !hero && page.preloadImage ? preloadHints(page.preloadImage, blocks) : null;
  // перегенерировать к ближайшей смене праздника (основной сигнал — от контент-сервиса в ту же минуту)
  const change = home ? nextHolidayChange(holidays, now) : null;
  const revalidate = change ? Math.min(3600, Math.max(15, Math.ceil((change - now) / 1000) + 5)) : 3600;
  return {
    props: {
      path,
      blocks,
      settings,
      site,
      activeNav: activeNavFor(path) ?? null,
      home,
      holiday,
      snow: snowWindow(holidays, now),
      head: {
        path: page.path,
        title: page.title,
        description: page.description,
        noindex: page.noindex,
        preloadImage: hero ? null : (preload?.href ?? page.preloadImage),
        preloadHero: hero ? heroPreload(hero) : null,
        // превью ссылки — фото товара, статьи или обложки; у главной — общая картинка сайта
        ogImage: home ? null : pageOgImage(page.jsonLd, calculatorCovers[path] ?? hero),
        preloadSrcSet: preload?.srcSet ?? null,
        preloadSizes: preload?.sizes ?? null,
        jsonLd: page.jsonLd,
        cssTemplates: page.cssTemplates,
        externalStyles: page.externalStyles,
        inlineStyles: page.inlineStyles,
      },
      modules: pageModules(blocks, holiday),
      legacy: legacyScripts(page.features),
    },
    revalidate,
  };
};

/** Любая страница сайта: шапка, блоки страницы (React-компоненты @mtpk/ui), подвал. */
export default function SitePage({ path, blocks, settings, site, activeNav, holiday, snow }: SitePageProps) {
  return (
    <>
      <Viewport />
      <Header settings={settings} activeNav={activeNav ?? undefined} />
      <main>
        <Blocks blocks={blocks} ctx={buildRenderContext(path, blocks, site, holiday)} />
      </main>
      <Footer settings={settings} />
      <Drawer settings={settings} />
      <CookieConsent />
      <SiteSnow snow={snow} />
    </>
  );
}
