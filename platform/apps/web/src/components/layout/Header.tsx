import { Fragment } from 'react';
import type { NavItem, SiteSettings } from '@mtpk/content-model';
import { ContactLink } from './ContactLink';
import { ClockIcon, MAIL_SVG, MaxLogo, MenuIcon, SearchIcon, TelegramLogo, ThemeIcons } from './icons';
import { catalogGroups, navigationOrder, utilities } from './navigation';
import { HEADER_LOGO, Logo } from './Logo';

/**
 * Шапка сайта — одна на все страницы, включая статьи Практикума: строка контактов, логотип,
 * главное меню с мегаменю, поиск, переключатель светлой и тёмной темы, мобильное меню и
 * ссылка на обратный звонок. Контакты и пункты меню — из настроек сайта.
 */
export function Header({ settings, activeNav }: { settings: SiteSettings; activeNav?: string }) {
  const { contacts } = settings;
  return (
    // класс is-scrolled при прокрутке ставит клиентский модуль (header.ts)
    <div className="header-shell header-shell--compact">
      <div className="header-top">
        <div className="container header-top__inner">
          <span className="contact-hours" aria-label="Режим работы">
            <ClockIcon />
            {contacts.hours.startsWith('Режим работы ')
              ? <><span className="contact-hours__prefix">Режим работы</span>{contacts.hours.slice('Режим работы '.length)}</>
              : contacts.hours}
          </span>
          <div className="header-contacts">
            {contacts.phones.map((phone) => (
              <Fragment key={phone.href}>
                <span className="contact-sep" />
                <ContactLink
                  href={phone.href}
                  className={phone.local ? 'contact-link contact-link--phone contact-link--phone-local' : 'contact-link contact-link--phone'}
                  aria-label={phone.label}
                  text={phone.text}
                />
              </Fragment>
            ))}
            <span className="contact-sep" />
            <ContactLink href={`mailto:${contacts.email}`} className="contact-link" aria-label="Написать на email" icon={MAIL_SVG} text={contacts.email} />
            <span className="contact-sep" />
            <div className="messengers" aria-label="Связь в мессенджерах">
              <a href={contacts.telegram} className="msg-icon" aria-label="Написать в Telegram" title="Telegram">
                <TelegramLogo />
              </a>
              <a href={contacts.max} className="msg-icon" aria-label="Написать в MAX" title="MAX">
                <MaxLogo id="maxGrad-header" size={240} />
              </a>
            </div>
          </div>
        </div>
      </div>

      <header className="header">
        <div className="container header__inner">
          <a href="/" className="header__brand" aria-label="УралИндуктор · МТПК — на главную">
            <Logo
              src={HEADER_LOGO}
              alt="УралИндуктор · производство и поставка оборудования для металлургии"
              width="184"
              height="48"
              fetchPriority="high"
              decoding="async"
            />
          </a>
          <nav className="nav" aria-label="Главная навигация">
            {navigationOrder(settings.nav).map((item) => (
              <NavEntry key={item.key} item={item} active={item.key === activeNav} />
            ))}
          </nav>
          <div className="header__actions">
            <button className="icon-btn" aria-label="Поиск" data-search-open="">
              <SearchIcon />
            </button>
            {/* состояние (aria-pressed, подсказка) ставит client/theme.ts */}
            <button type="button" className="icon-btn theme-toggle" aria-label="Тёмная тема" aria-pressed="false" title="Тёмная тема" data-theme-toggle="">
              <ThemeIcons />
            </button>
            <a className="header-call" href="/#request-call" data-request-mode="call" data-source="Шапка: быстрый звонок">
              Заказать звонок
              <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 16 16 4M5 4h11v11" />
              </svg>
            </a>
            <button className="nav-toggle" aria-label="Открыть меню" aria-expanded="false" data-nav-toggle="">
              <span className="nav-toggle__bar" />
              <span className="nav-toggle__bar" />
              <span className="nav-toggle__bar" />
            </button>
          </div>
        </div>
      </header>
    </div>
  );
}

/** Пункт главного меню; у «Каталога» и «Услуг» — выпадающее мегаменю. */
function NavEntry({ item, active }: { item: NavItem; active: boolean }) {
  const className = active ? 'nav__link is-active' : 'nav__link';
  if (utilities.includes(item.href)) {
    const calc = item.href === '/kalkulyatory/';
    return (
      <div className="nav__item">
        <a href={item.href} className={className + ' nav__link--tool'} aria-current={active ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {calc ? <path d="M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm2 5h8M8 11h.1m3.9 0h.1m3.9 0h.1M8 15h.1m3.9 0h.1m3.9 0v3M8 18h.1m3.9 0h.1" /> :
              <path d="M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2Zm0 0v15" />}
          </svg>
          {calc ? 'Инженерные калькуляторы' : item.label}
        </a>
      </div>
    );
  }
  if (!item.mega) {
    return (
      <div className="nav__item">
        <a href={item.href} className={className}>
          {item.label}
        </a>
      </div>
    );
  }
  const { feature } = item.mega;
  const columns = item.href === '/products/' ? catalogGroups(item.mega.columns) : item.mega.columns;
  return (
    <div className="nav__item">
      <a href={item.href} className={className}>
        {`${item.label} `}
        <span className="nav__chevron" />
      </a>
      <div className="megamenu">
        <div className="megamenu__inner">
          {feature && (
            <div className="megamenu__feature">
              <div>
                <div className="megamenu__feature-eyebrow">{feature.eyebrow}</div>
                <div className="megamenu__feature-title">{feature.title}</div>
                <p className="megamenu__feature-text">{feature.text}</p>
              </div>
              <a href={feature.link.href} className="megamenu__feature-link">
                {feature.link.label}
              </a>
            </div>
          )}
          {columns.map((col) => (
            <div className="megamenu__col" key={col.title}>
              <div className="megamenu__col-title">{col.title}</div>
              <ul className="megamenu__list">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <a className="megamenu__link" href={link.href}>
                      <span className="megamenu__link-icon">
                        <MenuIcon paths={link.icon} strokeWidth={1.7} />
                      </span>
                      <span className="megamenu__link-body">
                        <span className="megamenu__link-title">{link.title}</span>
                        <span className="megamenu__link-desc">{link.desc}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
