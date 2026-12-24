import {
  calculate,
  CALCULATORS,
  exampleValues,
  formatNumber,
  withCurrency,
  type CalcDef,
  type CalcField,
  type CalcId,
  type CalcOutput,
  type CalcValues,
} from '@mtpk/content-kit/calculators';
import type { CalculatorsBlock } from '@mtpk/content-model';
import type { RenderContext } from '../context.ts';
import { extra, Inline } from '../primitives/Html.tsx';
import { CalculatorBoard, CalculatorCard, CalculatorActions } from './CalculatorResult.tsx';
import { CalculatorSketch } from './CalculatorSketch.tsx';
import { Metal } from './Metal.tsx';
import { Induction } from './Induction.tsx';

// У этих инструментов есть собственный адрес в базе. Форму подключаем при первом выборе вкладки.
type ToolTab = { id: 'cooling' | 'ducts' | 'transformers' | 'chemistry'; hash: string; label: string; href: string };
type Tab = CalculatorsBlock['tabs'][number] | ToolTab;
const cooling: ToolTab = { id: 'cooling', hash: 'ohlazhdenie', label: 'Градирни и чиллеры', href: '/kalkulyatory/raschet-chillera/' };
const ducts: ToolTab = { id: 'ducts', hash: 'vozduhovody', label: 'Калькулятор воздуховодов', href: '/kalkulyatory/vozduhovody/' };
const transformers: ToolTab = { id: 'transformers', hash: 'transformatory', label: 'Трансформаторы', href: '/kalkulyatory/podbor-transformatora/' };
const chemistry: ToolTab = { id: 'chemistry', hash: 'himiya', label: 'Химический калькулятор', href: '/kalkulyatory/himicheskiy-kalkulyator/' };

const symbols = {
  metal: 'M3 7 12 2l9 5v10l-9 5-9-5z M3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
  cooling: 'M12 2v20M3.34 7l17.32 10M3.34 17l17.32-10M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4M20 13l-4 1 1 4M7 18l1-4-4-1M17 6l-1 4 4 1',
  melt: 'M13 2c1 6-6 7-4 12-2-1-3-3-3-5-5 8 1 13 6 13s9-4 7-11c-1 2-2 3-3 3 2-6-2-10-3-12Z',
  shot: 'M3 5h6l3 3-3 3H3zM6 11v8h3v-8M15 8h.2M18 5h.2M18 11h.2M21 2h.2M21 8h.2M21 14h.2',
  hts: 'm2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  induction: 'M3 5h4c4 0 4 14 0 14S3 5 9 5h6c6 0 6 14 2 14s-4-14 0-14h4M12 5c-3 0-3 14 0 14h9',
  ducts: 'M3 3h9a9 9 0 0 1 9 9v9h-7v-9a2 2 0 0 0-2-2H3zM7 3v7M14 17h7M13.5 10.5l5-5',
  transformers: 'M3 4h2a2 2 0 0 1 0 4 2 2 0 0 1 0 4 2 2 0 0 1 0 4 2 2 0 0 1 0 4H3M10 3v18m4-18v18M21 4h-2a2 2 0 0 0 0 4 2 2 0 0 0 0 4 2 2 0 0 0 0 4 2 2 0 0 0 0 4h2',
  chemistry: 'M9 3h6M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M7 15h10',
  metallurgy: 'M3 6l3 12h12l3-12-4 2H7zM3 6l4-3h10l4 3M9 18v3h6v-3M4 12h16',
};

function ToolSymbol({ id }: { id: keyof typeof symbols }) {
  return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={symbols[id]} /></svg>;
}

type Equipment = NonNullable<CalculatorsBlock['equipment']>[CalcId];

/** Модели по группам выбора (порядок — как пришли из каталога). */
function byGroup(items: Equipment): [string, { item: Equipment[number]; index: number }[]][] {
  const groups = new Map<string, { item: Equipment[number]; index: number }[]>();
  items.forEach((item, index) => groups.set(item.group, [...(groups.get(item.group) ?? []), { item, index }]));
  return [...groups];
}

function Unit({ field, currency, values }: { field: CalcField; currency: string; values: CalcValues }) {
  if (!field.units) return <span className="calc__unit">{withCurrency(field.unit, currency)}</span>;
  // единица зависит от выбора (база программы дроби): все варианты в разметке, скрипт показывает нужный
  const { select, by } = field.units;
  return (
    <span className="calc__unit" data-unit-select={select}>
      {Object.entries(by).map(([when, unit]) => (
        <span key={when} data-unit-when={when} hidden={values[select] !== when || undefined}>
          {unit}
        </span>
      ))}
    </span>
  );
}

function Field({ id, field, currency, values }: { id: CalcId; field: CalcField; currency: string; values: CalcValues }) {
  const inputId = `calc-${id}-${field.key}`;
  const off = field.when && values[field.when.select] !== field.when.is;
  return (
    <div
      className="calc__field"
      data-field={field.key}
      data-when={field.when ? `${field.when.select}:${field.when.is}` : undefined}
      hidden={off || undefined}
    >
      <label className="calc__label" htmlFor={inputId}>
        {field.label}
      </label>
      <span className="calc__input">
        <input
          id={inputId}
          name={field.key}
          type="number"
          inputMode="decimal"
          step="any"
          min={field.min}
          max={field.max}
          defaultValue={values[field.key] as number}
          aria-describedby={`${inputId}-error`}
          title={field.hint}
          required
        />
        <Unit field={field} currency={currency} values={values} />
      </span>
      <small className="calc__error" id={`${inputId}-error`} hidden>
        {/* пределы — до 4 знаков после запятой: у массы шихты минимум 0,0001 т, с тремя знаками он выглядел бы нулём */}
        Допустимо: <span>{formatNumber(field.min, 4)}</span> – <span>{formatNumber(field.max, 4)}</span>
        {field.integer && <span className="calc__error-int"> · целое число</span>}
      </small>
    </div>
  );
}

const Value = ({ out, results, currency }: { out: CalcOutput; results: Record<string, number> | null; currency: string }) => (
  <>
    <output data-out={out.key} data-digits={out.digits ?? 3}>
      {results ? formatNumber(results[out.key] ?? 0, out.digits ?? 3) : '—'}
    </output>
    {out.unit && <span className="calc__out-unit"> {withCurrency(out.unit, currency)}</span>}
  </>
);

function Panel({ def, block, ctx, active }: { def: CalcDef; block: CalculatorsBlock; ctx: RenderContext; active: boolean }) {
  const { id } = def;
  const currency = block.currency;
  const values = exampleValues(def, block.examples);
  const result = calculate(id, values);
  const results = result.ok ? result.values : null;
  const equipment = block.equipment?.[id] ?? [];
  const peak = Math.max(...def.chart.bars.map((b) => results?.[b.key] ?? 0), 0);
  return (
    <div
      className="calc__panel"
      id={`calc-${def.hash}`}
      role="tabpanel"
      aria-labelledby={`calc-tab-${def.hash}`}
      data-calc={id}
      hidden={!active || undefined}
    >
      <form className="calc__form" noValidate>
        <div className="calc__form-head">
          <h2 className="calc__h2">Исходные данные</h2>
          <button type="button" className="calc__link" data-calc-reset="">
            Вернуть пример
          </button>
        </div>
        <p className="calc__notice">
          <span data-notice="example">Пример данных — замените своими.</span>
          <span data-notice="model" hidden>
            Значения модели из каталога — уточните под ваш процесс.
          </span>
        </p>
        <div className="calc__selects">
          {equipment.length > 0 && (
            <div className="calc__select calc__select--wide">
              <label className="calc__label" htmlFor={`calc-${id}-model`}>
                {def.equipment.label}
              </label>
              <select id={`calc-${id}-model`} data-calc-equipment="">
                <option value="">{def.equipment.manual}</option>
                {byGroup(equipment).map(([group, items]) => (
                  <optgroup key={group} label={group}>
                    {items.map(({ item, index }) => (
                      <option key={index} value={index}>
                        {item.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          )}
          {def.selects.map((s) => (
            <label key={s.key} className="calc__select">
              <span className="calc__label">{s.label}</span>
              <select name={s.key} defaultValue={values[s.key] as string}>
                {s.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        {def.groups.map((g) => (
          <fieldset key={g.title} className="calc__group">
            <legend className="calc__legend">{g.title}</legend>
            <div className="calc__fields">
              {g.fields.map((f) => (
                <Field key={f.key} id={id} field={f} currency={currency} values={values} />
              ))}
            </div>
          </fieldset>
        ))}
        {/* паспортные строки моделей — здесь, чтобы их переводил словарь сайта; скрипт показывает строку выбранной */}
        {equipment.length > 0 && (
          <div hidden data-calc-facts-src="">
            {equipment.map((e, i) => (
              <span key={i} data-i={i} data-url={e.url}>
                {e.facts.join(' · ')}
              </span>
            ))}
          </div>
        )}
      </form>

      <aside className="calc__result" aria-label="Результат расчёта">
        <div className="calc__result-head">
          <h2 className="calc__h2">Ваш расчёт</h2>
          <span className="calc__state">
            <span data-state="example">Пример</span>
            <span data-state="own" hidden>
              Свои данные
            </span>
            <span data-state="model" hidden></span>
          </span>
        </div>
        <div className="calc__out" aria-live="polite">
          <CalculatorBoard sketch={<CalculatorSketch id={id} />}>
            <p className="calc__main-label">{def.main.label}</p>
            <p className="calc__main">
              <Value out={def.main} results={results} currency={currency} />
            </p>
            <p className="calc__note">
              {def.note.map((n, i) => (
                <span key={n.key}>
                  {i > 0 && (n.sep ?? ' · ')}
                  {n.label} <Value out={n} results={results} currency={currency} />
                </span>
              ))}
            </p>
          </CalculatorBoard>
          <CalculatorCard />
          <dl className="calc__metrics">
            {def.metrics.map((m) => (
              <div key={m.key} className="calc__metric">
                <dt>{m.label}</dt>
                <dd>
                  <Value out={m} results={results} currency={currency} />
                </dd>
              </div>
            ))}
          </dl>
          <div className="calc__chart">
            <h3 className="calc__h3">{def.chart.title}</h3>
            {def.chart.bars.map((b) => (
              <div key={b.key} className="calc__bar" data-bar={b.key}>
                <span className="calc__bar-label">{b.label}</span>
                <span className="calc__bar-value">
                  <Value out={b} results={results} currency={currency} />
                </span>
                <span className="calc__bar-track">
                  <i style={{ width: `${peak ? Math.round(((results?.[b.key] ?? 0) / peak) * 100) : 0}%` }}></i>
                </span>
              </div>
            ))}
          </div>
        </div>
        <p className="calc__invalid" data-calc-invalid="" hidden>
          Проверьте поля, отмеченные красным: расчёт появится, когда все значения будут в допустимых пределах.
        </p>
        <CalculatorActions />
        <a className="calc__contact" href={ctx.hasLeadgenBlock ? '#leadgen' : '/kontakty/'} data-calc-contact="">
          Обсудить расчёт с инженером <span aria-hidden="true">→</span>
        </a>
        <a className="calc__catalog" href={def.catalog.href}>
          {def.catalog.label} в каталоге <span aria-hidden="true">→</span>
        </a>
      </aside>
    </div>
  );
}

/**
 * Калькуляторы расчёта: вкладки с исходными данными и выбором модели из
 * каталога и «Ваш расчёт». Сервер выводит пример с готовым результатом; пересчёт, выбор модели, вкладки по адресу
 * #plavka / #drob / #hts / #induction, сохранение и печать — client/calculators.ts. Подписи и формулы — content-kit/calculators.ts.
 */
export function Calculators({ block, ctx }: { block: CalculatorsBlock; ctx: RenderContext }) {
  const tabs: Tab[] = block.tabs.length ? [...new Set(block.tabs)] : ['metal', 'melt', 'shot', 'hts', 'induction'];
  const standalone = tabs.length === 1 && tabs[0] === 'metal';
  const title = ctx.path === '/kalkulyatory/' && block.head.title === 'Калькуляторы расчёта'
    ? 'Инженерные калькуляторы' : block.head.title;
  const metal = tabs.indexOf('metal');
  if (!standalone && metal !== -1) {
    tabs.splice(metal + 1, 0, cooling);
    tabs.push(ducts, transformers, chemistry);
  }
  const props = extra(block.attrs, 'section');
  return (
    <section
      id={block.attrs?.id ?? 'kalkulyatory'}
      data-calculators=""
      data-currency={block.currency}
      {...props}
      className={['calc', props.className].filter(Boolean).join(' ')}
    >
      <div className="calc__inner">
        <nav className="breadcrumb" aria-label="Хлебные крошки">
          <a href="/">Главная</a> <span className="breadcrumb__sep">/</span>{' '}
          {standalone && (
            <>
              <a href="/kalkulyatory/">Инженерные калькуляторы</a>
              <span className="breadcrumb__sep">/</span>
            </>
          )}
          <Inline as="span" className="breadcrumb__current" html={title.replace(/<[^>]+>/g, '')} />
        </nav>
        <div className="calc__head">
          {block.head.eyebrow && <Inline as="span" className="calc__eyebrow" html={block.head.eyebrow} />}
          <Inline as="h1" className="calc__title" html={title} />
          {block.head.lead && !block.head.lead.includes('class="charge-link"') && <Inline as="p" className="calc__lead" html={block.head.lead} />}
        </div>
        {!standalone && (
          <div className="calc__nav">
            <div className="calc__tabs" role="tablist" aria-label="Калькуляторы">
              {tabs.map((tab, i) => {
                if (typeof tab === 'object') {
                  const { id, hash, label, href } = tab;
                  return (
                    <a
                      key={id}
                      role="tab"
                      className="calc__tab"
                      href={href}
                      id={`calc-tab-${hash}`}
                      aria-controls={`calc-${hash}`}
                      aria-selected={false}
                      tabIndex={-1}
                      data-tab={hash}
                      data-tool={id}
                    >
                      <ToolSymbol id={id} />
                      <span>{label}</span>
                    </a>
                  );
                }
                const id = tab;
                const def =
                  id === 'metal'
                    ? { hash: 'metalla', tab: 'Калькулятор металла' }
                    : id === 'induction'
                      ? { hash: 'induction', tab: 'Индукционный нагрев' }
                      : CALCULATORS[id];
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    className={`calc__tab${i === 0 ? ' is-active' : ''}`}
                    id={`calc-tab-${def.hash}`}
                    aria-controls={`calc-${def.hash}`}
                    aria-selected={i === 0}
                    tabIndex={i === 0 ? 0 : -1}
                    data-tab={def.hash}
                  >
                    <ToolSymbol id={id} />
                    <span>{def.tab}</span>
                  </button>
                );
              })}
            </div>
            {metal !== -1 && (
              <a href="/kalkulyatory/raschet-shihty/" className="calc__tab calc__charge" title="Расчёт шихты и присадок">
                <ToolSymbol id="metallurgy" />
                <span>Калькулятор металлурга</span>
                <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 13 13 3M4 3h9v9" /></svg>
              </a>
            )}
          </div>
        )}
        {tabs.map((tab, i) =>
          typeof tab === 'object' ? (
            <div
              key={tab.hash}
              className="calc__tool"
              role="tabpanel"
              aria-labelledby={`calc-tab-${tab.hash}`}
              id={`calc-${tab.hash}`}
              data-tool-panel={tab.hash}
              hidden
            />
          ) : tab === 'metal' ? (
            <Metal key={tab} active={i === 0} standalone={standalone} />
          ) : tab === 'induction' ? (
            <Induction key={tab} active={i === 0} />
          ) : (
            <Panel key={tab} def={CALCULATORS[tab]} block={block} ctx={ctx} active={i === 0} />
          ),
        )}
      </div>
      {!standalone && (
        <script
          type="application/json"
          className="calc__data"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({ equipment: block.equipment ?? {}, examples: block.examples }).replace(/</g, '\\u003c'),
          }}
        />
      )}
    </section>
  );
}
