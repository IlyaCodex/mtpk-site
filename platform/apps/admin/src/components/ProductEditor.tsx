'use client';

import Link from 'next/link';
import { useRef, useState, type ReactNode } from 'react';
import { api } from '@/lib/client-api';
import { plain, type ProductEntity, type StockPrice } from '@/lib/catalog';
import { cnyInput, rubOf, useCnyRate } from '@/lib/cny';
import { BlockList, type BlockData, type BlockSchemas } from './BlockList';
import { ProductCardFields, productCardBody, type Option, type ProductCardDraft, type SubOption } from './catalog-forms';
import { CnyHint, CurrencySwitch } from './currency-switch';
import { EditorContext } from './editor-context';
import { EditorHeader, type Crumb } from './EditorHeader';
import { GalleryField, type Photo } from './gallery-field';
import { PreviewPane, type Device } from './PreviewPane';
import { SchemaField } from './schema-form';
import { SeoFields } from './SeoFields';
import { SpecPanelsEditor, type SpecBlock } from './SpecPanelsEditor';
import { Label, RowsEditor, TextInput, type Row } from './text-fields';
import { toast } from './toast';
import { cx } from './ui';
import { usePageDraft, type EditablePage, type ExtraDraft } from './use-page-draft';
import { BuilderProvider } from './widgets';

type Hero = {
  type: 'productHero';
  breadcrumbs: { href?: string; label: string }[];
  media: { photos: Photo[]; banner?: string; caption?: string; thumbs: 'grid' | 'row' | 'scroll'; zoom: boolean; [k: string]: unknown };
  origin?: string;
  title: string;
  status?: string;
  /** надпись без цены: «Цена — по запросу» */
  price?: string;
  /** цена, ₽ */
  amount?: number;
  /** цена, ¥: рубли (amount) — по курсу юаня, до тысяч */
  amountCny?: number;
  amountFrom?: boolean;
  priceNote?: string;
  keyspecs: { num: string; label: string }[];
  actions: unknown[];
  facts: unknown[];
};

type Tab = 'card' | 'main' | 'spec' | 'sections' | 'seo';

/** Товар в каталоге: его карточка (в списках) и где он — правится вместе со страницей. */
export type CatalogProductProps = { product: ProductEntity; categories: Option[]; subcategories: SubOption[] };

const cardDraft = (p: ProductEntity): ProductCardDraft => ({
  categoryId: p.categoryId,
  subcategoryId: p.subcategoryId,
  name: p.name,
  nameNote: p.nameNote ?? '',
  path: p.page.path,
  cover: p.cover ?? '',
  coverAlt: p.coverAlt,
  badge: p.badge ?? '',
  origin: p.origin ?? '',
  caption: p.caption ?? '',
  label: p.label ?? '',
  linkText: p.linkText ?? '',
  warranty: p.warranty ?? '',
  specs: p.specs,
  listed: p.listed,
});
const OWN = new Set(['productHero', 'productSpec']);

/**
 * Карточка товара для менеджера: название, цена и наличие, фото, ключевые
 * параметры, характеристики таблицами, описание и прочие секции страницы,
 * SEO. Справа — предпросмотр страницы. Те же данные, что в общем редакторе
 * блоков, но разложенные по смыслу.
 */
export function ProductEditor({
  initial,
  schemas,
  siteUrl,
  crumbs,
  catalog,
  stockPrice,
}: {
  initial: EditablePage;
  schemas: BlockSchemas;
  siteUrl: string;
  crumbs: Crumb[];
  catalog?: CatalogProductProps;
  /** цена товара в «Наличии на складе» — страница показывает её */
  stockPrice?: StockPrice;
}) {
  const extra = useRef<ExtraDraft | null>(null);
  const { page, update, dirty: pageDirty, saving: pageSaving, save, rebase } = usePageDraft(initial, extra);
  const [tab, setTab] = useState<Tab>(catalog ? 'card' : 'main');
  const [device, setDevice] = useState<Device>('desktop');
  // «Настроить» у блока в предпросмотре — открыть его слева (в «Секциях страницы»)
  const [focus, setFocus] = useState<{ index: number; nonce: number }>();

  // карточка в каталоге — отдельные данные, но та же кнопка «Сохранить»
  const [card, setCard] = useState<ProductCardDraft | null>(() => (catalog ? cardDraft(catalog.product) : null));
  const [savedCard, setSavedCard] = useState(() => JSON.stringify(card));
  const [cardSaving, setCardSaving] = useState(false);
  const cardDirty = JSON.stringify(card) !== savedCard;
  const dirty = pageDirty || cardDirty;
  const saving = pageSaving || cardSaving;
  const saveAll = async () => {
    if (card && catalog && cardDirty) {
      setCardSaving(true);
      try {
        await api(`content/catalog/products/${catalog.product.id}`, { method: 'PUT', json: productCardBody(card) });
        setSavedCard(JSON.stringify(card));
      } catch (err) {
        toast.error(err);
        return;
      } finally {
        setCardSaving(false);
      }
      // адрес меняет сервер вместе с переносом товара — в черновике страницы он уже новый
      if (card.path !== page.path) {
        if (pageDirty) await save({ patch: { path: card.path }, quiet: true });
        else rebase({ path: card.path });
      } else if (pageDirty) await save({ quiet: true });
      toast.ok('Сохранено — сайт обновится в течение минуты');
      return;
    }
    if (pageDirty) await save();
  };
  extra.current = catalog ? { dirty: cardDirty, save: () => void saveAll() } : null;

  const heroAt = page.blocks.findIndex((b) => b.type === 'productHero');
  const specAt = page.blocks.findIndex((b) => b.type === 'productSpec');
  const hero = page.blocks[heroAt] as unknown as Hero;
  const spec = specAt >= 0 ? (page.blocks[specAt] as unknown as SpecBlock) : null;
  const setBlockAt = (i: number, b: unknown) => update({ blocks: page.blocks.map((x, j) => (j === i ? (b as BlockData) : x)) });
  const setHero = (patch: Partial<Hero>) => setBlockAt(heroAt, { ...hero, ...patch });
  const setMedia = (patch: Partial<Hero['media']>) => setHero({ media: { ...hero.media, ...patch } });

  // остальные секции страницы: карточка и характеристики остаются на своих местах
  const others = page.blocks.filter((b) => !OWN.has(b.type));
  const setOthers = (next: BlockData[]) => {
    const queue = [...next];
    const merged = page.blocks.flatMap((b) => (OWN.has(b.type) ? [b] : queue.length ? [queue.shift()!] : []));
    update({ blocks: [...merged, ...queue] });
  };

  const short = hero.breadcrumbs.at(-1)?.label ?? '';
  const setShort = (label: string) => setHero({ breadcrumbs: hero.breadcrumbs.map((c, i, all) => (i === all.length - 1 ? { ...c, label } : c)) });
  const heroSchema = schemas.productHero?.schema;
  const priceFields = <PriceFields hero={hero} setHero={setHero} stockPrice={stockPrice} />;

  const tabs: [Tab, string][] = [
    ...(catalog ? [['card', 'В каталоге'] as [Tab, string]] : []),
    ['main', 'Страница товара'],
    ['spec', `Описание и характеристики${spec ? ` (${spec.panels.length})` : ''}`],
    ['sections', `Секции страницы (${others.length})`],
    ['seo', 'SEO'],
  ];

  return (
    <BuilderProvider schemas={schemas}>
      <div className="-mx-8 -my-8">
        <EditorHeader
          crumbs={crumbs}
          title={plain(hero.title)}
          subtitle={<span className="font-mono">{page.path}</span>}
          status={page.status}
          updatedAt={page.updatedAt}
          siteHref={`${siteUrl}${page.path}`}
          dirty={dirty}
          saving={saving}
          onSave={() => void saveAll()}
        />

        <div className={cx('grid gap-6 px-8 py-6', device !== 'off' && '2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]')}>
          <div className="min-w-0">
            <div className="mb-4 flex flex-wrap gap-x-1 border-b border-slate-200">
              {tabs.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={cx(
                    '-mb-px border-b-2 px-3 py-2 text-sm whitespace-nowrap',
                    tab === id ? 'border-brand-600 font-medium text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <EditorContext.Provider value={{ pagePath: page.path }}>
              {tab === 'card' && card && catalog && (
                <div className="space-y-5">
                  <Section title="Цена" hint="На странице товара — крупно, рядом с наличием. То же поле — во вкладке «Страница товара».">
                    {priceFields}
                  </Section>
                  <ProductCardFields
                    draft={card}
                    set={(patch) => setCard((c) => (c ? { ...c, ...patch } : c))}
                    categories={catalog.categories}
                    subcategories={catalog.subcategories}
                  />
                </div>
              )}

              {tab === 'main' && (
                <div className="space-y-5">
                  <Section title="Название, наличие и цена">
                    <div className="space-y-4">
                      <label className="block">
                        <Label>Название товара</Label>
                        <TextInput value={hero.title} onChange={(title) => setHero({ title })} multiline />
                      </label>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <label className="block">
                          <Label hint="(в хлебных крошках)">Короткое название</Label>
                          <TextInput value={short} onChange={setShort} placeholder="Например: УИД-376" />
                        </label>
                        <label className="block">
                          <Label hint="(строка над названием)">Происхождение</Label>
                          <TextInput value={hero.origin} onChange={(origin) => setHero({ origin: origin || undefined })} placeholder="Например: Производство Россия" />
                        </label>
                      </div>
                      {priceFields}
                      <label className="block">
                        <Label>Наличие и срок</Label>
                        <TextInput value={hero.status} onChange={(status) => setHero({ status: status || undefined })} placeholder="Например: В наличии · отгрузка от 1 дня" />
                      </label>
                      <label className="block sm:w-1/2 sm:pr-2">
                        <Label>Публикация</Label>
                        <select className="field" value={page.status} onChange={(e) => update({ status: e.target.value as EditablePage['status'] })}>
                          <option value="published">На сайте</option>
                          <option value="draft">Черновик (на сайте не виден)</option>
                        </select>
                      </label>
                    </div>
                  </Section>

                  <Section title="Фото товара" hint="Первое фото — главное. Порядок меняется перетаскиванием, «Удалить» убирает фото со страницы товара. Под каждым фото — его описание (alt).">
                    {/* у части товаров (со старого сайта) у главного фото отдельное описание mainAlt — сайт выводит его вместо
                        alt первого фото; в галерее показываем действующее и при правке оставляем одно поле — alt фото */}
                    <GalleryField
                      value={typeof hero.media.mainAlt === 'string' ? hero.media.photos.map((p, i) => (i === 0 ? { ...p, alt: hero.media.mainAlt as string } : p)) : hero.media.photos}
                      onChange={(photos) => setMedia({ photos, mainAlt: undefined })}
                      min={1}
                    />
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <label className="block">
                        <Label>Миниатюры под фото</Label>
                        <select className="field" value={hero.media.thumbs} onChange={(e) => setMedia({ thumbs: e.target.value as Hero['media']['thumbs'] })}>
                          <option value="grid">Сеткой</option>
                          <option value="row">В один ряд во всю ширину</option>
                          <option value="scroll">Лентой с прокруткой</option>
                        </select>
                      </label>
                      <label className="flex items-end gap-2 pb-2 text-sm text-slate-700">
                        <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={hero.media.zoom} onChange={(e) => setMedia({ zoom: e.target.checked })} />
                        Открывать фото на весь экран
                      </label>
                      <label className="block">
                        <Label hint="необязательно">Плашка на фото</Label>
                        <TextInput value={hero.media.banner} onChange={(banner) => setMedia({ banner: banner || undefined })} />
                      </label>
                      <label className="block">
                        <Label hint="необязательно">Подпись под фото</Label>
                        <TextInput value={hero.media.caption} onChange={(caption) => setMedia({ caption: caption || undefined })} />
                      </label>
                    </div>
                  </Section>

                  <Section title="Ключевые параметры" hint="Крупно рядом с фото — 3–5 главных цифр">
                    <RowsEditor
                      rows={hero.keyspecs.map((k) => ({ label: k.label, num: k.num }))}
                      columns={[
                        { key: 'label', label: 'Параметр', placeholder: 'Например: Мощность установки' },
                        { key: 'num', label: 'Значение', placeholder: 'Например: 24,9 кВт' },
                      ]}
                      addLabel="Параметр"
                      empty="Ключевых параметров нет"
                      onChange={(rows: Row[]) => setHero({ keyspecs: rows.map((r) => ({ num: r.num ?? '', label: r.label ?? '' })) })}
                    />
                  </Section>

                  {heroSchema && (
                    <details className="rounded-xl border border-slate-200 bg-white shadow-xs">
                      <summary className="cursor-pointer px-5 py-3 text-sm font-semibold text-slate-800">Кнопки и факты под названием</summary>
                      <div className="space-y-4 border-t border-slate-100 px-5 py-4">
                        <SchemaField schema={heroSchema.properties!.actions} root={heroSchema} value={hero.actions} label="Кнопки" onChange={(actions) => setHero({ actions: actions as unknown[] })} />
                        <SchemaField schema={heroSchema.properties!.facts} root={heroSchema} value={hero.facts} label="Факты (доставка, гарантия…)" onChange={(facts) => setHero({ facts: facts as unknown[] })} />
                      </div>
                    </details>
                  )}
                </div>
              )}

              {tab === 'spec' &&
                (spec ? (
                  <>
                    <SpecPanelsEditor block={spec} onChange={(b) => setBlockAt(specAt, b)} />
                  </>
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">У этого товара нет блока характеристик.</p>
                ))}

              {tab === 'sections' && (
                <>
                  <p className="mb-3 text-sm text-slate-500">
                    {catalog ? (
                      <>
                        Секции этой страницы ниже характеристик. Формы заявки, преимущества и партнёры — общие для всех товаров категории: они правятся в{' '}
                        <Link className="text-brand-600 underline" href={`/catalog/categories/${catalog.product.categoryId}`}>
                          карточке категории
                        </Link>
                        .
                      </>
                    ) : (
                      'Всё, что на странице ниже карточки товара: описание, формы заявки, преимущества, партнёры.'
                    )}{' '}
                    В секциях со старого сайта тексты и картинки правятся во вкладке «Поля», вёрстка целиком — в «HTML».
                  </p>
                  <BlockList blocks={others} schemas={schemas} onChange={setOthers} focusRequest={focus} />
                </>
              )}

              {tab === 'seo' && <SeoFields page={page} update={update} pathNote={catalog ? 'Адрес товара меняется во вкладке «В каталоге» — вместе с местом в каталоге.' : undefined} />}
            </EditorContext.Provider>
          </div>

          <PreviewPane
            page={page}
            device={device}
            onDevice={setDevice}
            onUpdate={update}
            onFocusBlock={(index, type) => {
              if (type === 'productHero') return setTab('main');
              if (type === 'productSpec') return setTab('spec');
              setTab('sections');
              // номер среди «остальных» секций: шапка и характеристики — на своих вкладках
              setFocus({ index: page.blocks.slice(0, index).filter((b) => !OWN.has(b.type)).length, nonce: Date.now() });
            }}
          />
        </div>
      </div>
    </BuilderProvider>
  );
}

/** Цена как на сайте: «от 4 200 000 ₽». */
const priceText = (price: number, from?: boolean) => `${from ? 'от ' : ''}${price.toLocaleString('ru-RU')} ₽`;

/**
 * Цена товара: сумма в рублях (на странице — крупно, с «от» и пояснением, и в разметке для поисковиков);
 * пусто — надпись «Цена — по запросу». У позиции «Наличия на складе» с ценой страница показывает её.
 * Цену можно задать в юанях (переключатель ₽ / ¥): рубли — по курсу юаня, до тысяч; при смене курса —
 * пересчитываются сами (контент-сервис).
 */
function PriceFields({ hero, setHero, stockPrice }: { hero: Hero; setHero: (patch: Partial<Hero>) => void; stockPrice?: StockPrice }) {
  const cny = useCnyRate();
  const [inCny, setInCny] = useState(hero.amountCny !== undefined);
  // вставленное «4 200 000 ₽» — тоже цена: берём цифры до копеек
  const setAmount = (text: string) => {
    const amount = Number(text.split(/[.,]/)[0].replace(/\D/g, ''));
    setHero(amount > 0 ? { amount } : { amount: undefined, amountFrom: undefined });
  };
  // юани: рубли сразу по курсу (окончательно их посчитает сервис при сохранении)
  const setYuan = (text: string) => {
    const amountCny = cnyInput(text);
    setHero(amountCny ? { amountCny, amount: rubOf(amountCny, cny?.rate) ?? hero.amount } : { amountCny: undefined, amount: undefined, amountFrom: undefined });
  };
  // в юани: рублёвая цена уходит (вернётся, если юани так и не ввели); обратно в рубли после юаней —
  // остаётся последняя сумма по курсу, дальше она сама не меняется
  const rubBefore = useRef<Pick<Hero, 'amount' | 'amountFrom'> | null>(null);
  const switchCurrency = (toCny: boolean) => {
    setInCny(toCny);
    if (toCny) {
      if (hero.amountCny) return;
      rubBefore.current = { amount: hero.amount, amountFrom: hero.amountFrom };
      setHero({ amount: undefined, amountFrom: undefined });
    } else if (hero.amountCny) setHero({ amountCny: undefined });
    else if (rubBefore.current) setHero(rubBefore.current);
  };
  const note = hero.priceNote ? plain(hero.priceNote) : '';
  return (
    <div className="space-y-2">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-1 flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-slate-700">{inCny ? 'Цена, ¥' : 'Цена, ₽'}</span>
            <CurrencySwitch cny={inCny} onChange={switchCurrency} />
          </div>
          <div className="flex items-center gap-3">
            {inCny ? (
              <input className="field" inputMode="numeric" aria-label="Цена, ¥" value={hero.amountCny ?? ''} placeholder="Например: 141900" onChange={(e) => setYuan(e.target.value)} />
            ) : (
              <input className="field" inputMode="numeric" aria-label="Цена, ₽" value={hero.amount ?? ''} placeholder="Например: 4200000" onChange={(e) => setAmount(e.target.value)} />
            )}
            <label className={cx('inline-flex shrink-0 items-center gap-2 text-sm', hero.amount ? 'text-slate-700' : 'text-slate-400')}>
              <input type="checkbox" checked={Boolean(hero.amountFrom)} disabled={!hero.amount} onChange={(e) => setHero({ amountFrom: e.target.checked || undefined })} />
              «от»
            </label>
          </div>
          {inCny && <CnyHint rub={hero.amountCny ? hero.amount : undefined} rate={cny} />}
        </div>
        <label className="block">
          <Label hint="(рядом с ценой, необязательно)">Пояснение к цене</Label>
          <TextInput value={hero.priceNote} onChange={(priceNote) => setHero({ priceNote: priceNote || undefined })} placeholder="Например: базовая комплектация" />
        </label>
      </div>
      <p className="text-xs text-slate-500">
        {hero.amount
          ? `На сайте: ${priceText(hero.amount, hero.amountFrom)}${note ? ` ${note}` : ''} — на странице товара и в разметке цены для поисковиков; кнопка «Запросить цену» становится «Оставить заявку».`
          : hero.price
            ? `Пусто — на сайте «${plain(hero.price)}».`
            : 'Пусто — цены на странице нет.'}
      </p>
      {stockPrice && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Товар есть в «Наличии на складе» с ценой {priceText(stockPrice.price, stockPrice.priceFrom)}
          {stockPrice.priceNote ? ` ${stockPrice.priceNote}` : ''} — пока позиция на складе, страница показывает её. Цена склада меняется в разделе{' '}
          <Link className="underline" href="/stock">
            «Наличие на складе»
          </Link>
          .
        </p>
      )}
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
      <header className="border-b border-slate-100 px-5 py-3">
        <h2 className="text-sm font-semibold text-slate-800">{title}</h2>
        {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}
