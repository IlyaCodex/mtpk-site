import { renderToStaticMarkup } from 'react-dom/server';
import { buttonDesignHtml } from '@mtpk/content-kit/design';
import { activeNavFor } from '@mtpk/content-kit/page-meta';
import type { SiteSettings, SnowWindow } from '@mtpk/content-model';
import { CookieConsent } from '@/components/CookieConsent';
import { CoreAssets } from '@/components/SiteHead';
import { SiteSnow } from '@/components/SiteSnow';
import { SiteScripts } from '@/components/SiteScripts';
import { Drawer } from '@/components/layout/Drawer';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { clientModuleUrl, templateCssUrl } from './assets';
import { THEME_INIT } from './theme';
import { BUILD_VERSION } from './versions';

/** Места в документе под общие шапку и подвал сайта. */
const HEADER_SLOT = /<site-header\b[^>]*>\s*<\/site-header>/i;
const FOOTER_SLOT = /<site-footer\b[^>]*>\s*<\/site-footer>/i;

/** Документ (статья Практикума) с местами <site-header>/<site-footer> — в общем каркасе сайта. */
export const hasSiteChrome = (html: string) => HEADER_SLOT.test(html) || FOOTER_SLOT.test(html);

/**
 * Стили и скрипты статьи — файлы в S3 по постоянным адресам: к адресу — версия сборки сайта,
 * после выкладки браузер и шлюз берут их заново (с ней меняется и тёмная тема статьи).
 */
const DOC_ASSET = /(<(?:link|script)\b[^>]*?\b(?:href|src)=["'])(\/praktikum\/[^"'?#]+\.(?:css|js))(["'])/gi;

/** Свои ссылки статьи на значок (остались от прежнего сайта): значок — общий, из CoreAssets. */
const ICON_LINK = /<link\b[^>]*\brel=["']?(?:shortcut\s+)?(?:icon|apple-touch-icon)(?=["'\s/>])[^>]*>[^\S\n]*\n?/gi;

const escapeAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Вставка перед первым совпадением (или перед запасной позицией). */
function insertBefore(html: string, re: RegExp, fallback: RegExp, chunk: string): string {
  const m = re.exec(html) ?? fallback.exec(html);
  return m ? html.slice(0, m.index) + chunk + html.slice(m.index) : chunk + html;
}

/**
 * Статья Практикума — целый HTML-документ своей вёрстки — в том же каркасе,
 * что все страницы сайта: на месте <site-header></site-header> — шапка
 * (компонент Header с переключателем темы), на месте
 * <site-footer></site-footer> — подвал, мобильное меню и плашка cookie; в <head> — значок
 * компании и общие стили до стилей статьи (core.css) и после них (core-end.css); в конце
 * <body> — общий модуль сайта и счётчики (SiteScripts); на <html> — оформление
 * кнопок из настроек. Пункты меню, контакты и подвал правятся в админке
 * «Шапка, меню, контакты» — и сразу меняются везде. snow — снег на всём сайте
 * («Праздники»): его холст — вместе с подвалом.
 */
export function withSiteChrome(html: string, settings: SiteSettings, path: string, snow: SnowWindow | null = null): string {
  if (!hasSiteChrome(html)) return html;
  const site = clientModuleUrl('site');
  const modules = site ? [site] : [];
  const coreEnd = clientModuleUrl('core-end.css');

  const header = renderToStaticMarkup(<Header settings={settings} activeNav={activeNavFor(path)} />);
  const footer = renderToStaticMarkup(
    <>
      <Footer settings={settings} />
      <Drawer settings={settings} />
      <CookieConsent />
      <SiteSnow snow={snow} />
    </>,
  );
  const scripts = renderToStaticMarkup(<SiteScripts modules={modules} legacy={[]} />);
  const head = renderToStaticMarkup(<CoreAssets modules={modules} />);

  let out = html
    .replace(HEADER_SLOT, () => header)
    .replace(FOOTER_SLOT, () => footer)
    .replace(ICON_LINK, '')
    // У калькуляторов общие со страницами раздела шаблоны с хешем и тёмной темой.
    .replace(/(<link\b[^>]*?\bhref=["'])(\/css\/tpl\/[a-z0-9-]+\.css)(["'])/gi,
      (_m, open: string, url: string, close: string) => open + templateCssUrl(url) + close)
    .replace(DOC_ASSET, (_m, open: string, url: string, close: string) => `${open}${url}?v=${BUILD_VERSION}${close}`);
  // выбранная тёмная тема — до стилей, чтобы статья не мигнула светлой (lib/theme.ts); цвета стилей
  // статьи в тёмной теме — от медиасервиса (content-kit/src/dark.ts)
  // общие стили — до стилей статьи, «после» — последними, как у страниц сайта (SiteHead)
  out = insertBefore(out, /<link\b[^>]*rel=["']?stylesheet[^>]*>/i, /<\/head>/i, `<script>${THEME_INIT}</script>${head}`);
  if (coreEnd) out = insertBefore(out, /<\/head>/i, /<body\b/i, `<link rel="stylesheet" href="${coreEnd}">`);
  out = insertBefore(out, /<\/body>/i, /$/, scripts);

  // оформление кнопок из настроек сайта — атрибутами и переменными на <html> (как в _document)
  const design = buttonDesignHtml(settings.design);
  const attrs = Object.keys(design.attrs).map((k) => ` ${k}`).join('');
  const vars = Object.entries(design.vars).map(([k, v]) => `${k}:${v}`).join(';');
  if (attrs || vars) out = out.replace(/<html\b([^>]*)>/i, (_m, rest: string) => `<html${rest}${attrs}${vars ? ` style="${escapeAttr(vars)}"` : ''}>`);
  return out;
}
