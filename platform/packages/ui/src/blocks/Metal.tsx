/** Форма из редакции 6 на первой вкладке T18 и на отдельной странице со справочником. */
export function Metal({ active, standalone }: { active: boolean; standalone: boolean }) {
  return (
    <div
      id="calc-metalla"
      className="metal ym-hide-content"
      data-metal=""
      hidden={!active}
      role={standalone ? undefined : 'tabpanel'}
      aria-labelledby={standalone ? undefined : 'calc-tab-metalla'}
    >
      <nav className="metal-links" aria-label="Разделы калькулятора металла">
        {!standalone && <a href="/kalkulyatory/metalla/">Открыть отдельно</a>}
        <a href="#directory">Разделы справочника</a>
        <a href="/kalkulyatory/metalla/sortament/">Сортамент по ГОСТ</a>
      </nav>
      <div data-metal-status="" role="status">
        Загружаем справочник марок…
      </div>
      <div className="navtabs" role="tablist" aria-label="Инструменты">
        <button role="tab" id="tabcalc" data-tab="calc" aria-controls="calcpanel" aria-selected="true">
          Расчёт металла
        </button>
        <button role="tab" id="tablibrary" data-tab="library" aria-controls="librarypanel" aria-selected="false" tabIndex={-1}>
          Справочник марок
        </button>
        <button role="tab" id="tabcompare" data-tab="compare" aria-controls="comparepanel" aria-selected="false" tabIndex={-1}>
          Сравнение<span id="comparecount"></span>
        </button>
      </div>
      <section id="searchbox" className="searchbox" aria-label="Поиск материала">
        <div className="searchrow">
          <label>
            <span className="label">Металл, сплав или марка</span>
            <input type="search" id="search" autoComplete="off" placeholder="Бронза, 40Х, АД31, AISI 304, ГОСТ 1050" aria-describedby="searchhelp" />
          </label>
          <button id="resetsearch">Все марки</button>
        </div>
        <p className="help" id="searchhelp">
          Ищите по группе, марке, обозначению или номеру ГОСТ. По запросу «медь» появятся также латуни и бронзы.
        </p>
        <div className="chips" id="groups" aria-label="Группы материалов"></div>
        <div id="searchresults" className="searchresults" hidden>
          <div className="resulthead">
            <strong id="found" role="status" aria-live="polite"></strong>
            <button id="closesearch">Свернуть</button>
          </div>
          <ul id="resultlist" className="resultlist"></ul>
          <p id="nosearch" className="help" hidden>
            Совпадений в нашей базе нет. Проверьте написание или выберите группу. Это не означает, что такой марки не существует.
          </p>
          <button id="moresearch" className="more">
            Показать ещё
          </button>
        </div>
      </section>
      <section id="calcpanel" role="tabpanel" aria-labelledby="tabcalc">
        <div className="calculator">
          <div className="editor">
            <div className="selected" id="selected"></div>
            <h2>Исходные данные</h2>
            <div className="row">
              <label>
                <span className="fieldlabel">Форма изделия</span>
                <select id="shape"></select>
              </label>
              <label>
                <span className="fieldlabel">Что рассчитать</span>
                <select id="mode"></select>
              </label>
            </div>
            <div className="row" id="targetrow" hidden>
              <label>
                <span className="fieldlabel" id="targetlabel">
                  Известная масса партии
                </span>
                <span className="num">
                  <input id="target" inputMode="decimal" defaultValue="10" aria-labelledby="targetlabel" />
                  <span>кг</span>
                </span>
              </label>
            </div>
            <div className="row single">
              <label>
                <span className="fieldlabel">Основание расчёта</span>
                <select id="basis"></select>
              </label>
            </div>
            <div id="normpicker" className="normpicker" hidden>
              <div className="row">
                <label>
                  <span className="fieldlabel">Стандарт</span>
                  <select id="standard"></select>
                </label>
                <label>
                  <span className="fieldlabel">Серия / вид профиля</span>
                  <select id="series"></select>
                </label>
              </div>
              <label className="normfilter">
                <span className="fieldlabel">Найти размер в серии</span>
                <input type="search" id="normsearch" placeholder="Например: 20П, 50×50×4" />
              </label>
              <label className="normfilter">
                <span className="fieldlabel">Типоразмер</span>
                <select id="designation"></select>
              </label>
              <p className="help" id="normfound"></p>
              <p className="help" id="normsource"></p>
            </div>
            <div className="fields" id="fields"></div>
            <p className="shape-note" id="shapenote"></p>
            <div className="row">
              <label>
                <span className="fieldlabel">Количество изделий</span>
                <span className="num">
                  <input id="count" inputMode="numeric" defaultValue="1" />
                  <span>шт.</span>
                </span>
              </label>
              <label>
                <span className="fieldlabel">Цена за килограмм · необязательно</span>
                <span className="num">
                  <input id="price" inputMode="decimal" placeholder="Не задана" />
                  <span>₽/кг</span>
                </span>
              </label>
            </div>
            <div className="density">
              <div className="row single">
                <label>
                  <span className="fieldlabel">Расчётная плотность материала</span>
                  <span className="num">
                    <input id="density" inputMode="decimal" defaultValue="7850" />
                    <span>кг/м³</span>
                  </span>
                </label>
              </div>
              <p id="densitynote" className="help"></p>
              <button id="resetdensity">Вернуть справочное значение</button>
            </div>
            <div className="error" id="error" role="alert" hidden></div>
            <div className="tools">
              <button id="resetcalc">Вернуть пример</button>
            </div>
          </div>
          <div className="answer" id="result-panel">
            <div className="visual-deck">
              <div className="board">
                <div className="viewtabs" aria-label="Вид детали">
                  <button data-view="3d" aria-pressed="true">
                    3D-деталь
                  </button>
                  <button data-view="section" aria-pressed="false">
                    Сечение
                  </button>
                </div>
                <div id="model3d"></div>
                <div id="drawing" hidden></div>
                <div className="modeltools" id="modeltools">
                  <button id="modelhome">Изометрия</button>
                  <button id="modelfront">Торец</button>
                </div>
                <p id="modelstatus" className="board-caption"></p>
                <p id="boardcaption" className="board-caption"></p>
              </div>
              <aside className="formula" aria-label="Визуализация химического состава">
                <div className="eyebrow">Химический состав</div>
                <strong id="formulaGrade"></strong>
                <div id="formulaLine" className="formula-line"></div>
                <div id="formulaTiles"></div>
                <p id="formulaNote"></p>
                <button id="showChem" type="button">
                  Все данные о составе ↓
                </button>
              </aside>
            </div>
            <div className="result">
              <div id="resultcontent" aria-live="polite">
                <p id="resultlabel" className="result-label">
                  Масса партии
                </p>
                <div id="mainresult" className="main-result"></div>
                <p id="subresult" className="sub-result"></p>
                <dl id="metrics" className="metrics"></dl>
                <p id="method" className="method"></p>
              </div>
              <div id="errorresult" hidden>
                <h2>Проверьте исходные данные</h2>
                <p className="help">Причина указана под полями. Результат появится после исправления.</p>
              </div>
              <div className="tools">
                <button className="primary" data-save="">
                  В спецификацию
                </button>
                <button data-print="">Печать расчёта / PDF</button>
                <button id="share">Ссылка на расчёт</button>
              </div>
              <p className="help">
                <span id="pricewarn" hidden>
                  В ссылку на расчёт входит указанная цена.{' '}
                </span>
                Спецификация сохраняется в этом браузере. Фактическую массу партии определяют взвешиванием.
              </p>
            </div>
          </div>
        </div>
        <section id="making" tabIndex={-1} aria-label="Как получают выбранный металл"></section>
        <section className="materialcard" id="materialcard" aria-label="Карточка выбранной марки"></section>
      </section>
      <section id="librarypanel" role="tabpanel" aria-labelledby="tablibrary" hidden>
        <h2>Справочник металлов и сплавов</h2>
        <p id="librarycount" className="catalog-hint"></p>
        <div className="librarygrid">
          <div>
            <div className="listing" id="listing"></div>
            <button id="morelibrary" className="more">
              Показать ещё 30 марок
            </button>
          </div>
          <section className="materialcard stickycard" id="librarycard" aria-label="Сведения о выбранной марке"></section>
        </div>
      </section>
      <section id="comparepanel" role="tabpanel" aria-labelledby="tabcompare" hidden>
        <h2>Сравнение марок</h2>
        <p className="catalog-hint">До четырёх материалов рядом. Добавляйте их из карточек справочника.</p>
        <div id="compareempty" className="compare-empty">
          Выберите материалы в справочнике и нажмите «Добавить в сравнение».
        </div>
        <div id="comparedata" hidden>
          <div className="tablewrap">
            <table id="comparetable" className="comparetable"></table>
          </div>
          <p className="help">
            Пометка «Нет данных» означает, что для этой марки в справочнике нет значения. Составы для разных видов продукции и стандартов могут
            отличаться. Таблица не подтверждает взаимозаменяемость.
          </p>
        </div>
      </section>
      <section id="basket" className="basket">
        <div className="baskethead">
          <h2>Спецификация металла</h2>
          <div className="tools">
            <button id="exportcsv">Скачать CSV</button>
            <button data-print="">Печать списка / PDF</button>
            <button id="clearbasket">Очистить</button>
          </div>
        </div>
        <p id="basketempty" className="help">
          Добавьте результаты расчётов, чтобы получить общую массу нескольких деталей.
        </p>
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Изделие и размеры</th>
                <th>Шт.</th>
                <th>Масса, кг</th>
                <th>Поверхность, м²</th>
                <th>Стоимость, ₽</th>
                <th>
                  <span className="help">Действие</span>
                </th>
              </tr>
            </thead>
            <tbody id="basketbody"></tbody>
          </table>
        </div>
        <p id="baskettotal" className="total"></p>
      </section>
      {standalone && (
        <section className="reference" id="methodology">
          <h2>Как рассчитывается масса металла</h2>
          <p>
            Масса зависит от объёма детали и плотности материала. Размеры в калькуляторе задаются в миллиметрах, масса получается в килограммах. Для
            партии результат умножается на количество изделий.
          </p>
          <p>
            Для круга площадь сечения равна πD²/4, для квадратного прутка — a², для прямоугольного — b × h. У круглой трубы из площади наружного круга
            вычитается площадь внутреннего: πt(D − t). Объём призматической детали — площадь её сечения, умноженная на длину.
          </p>
          <details>
            <summary>Почему результат может отличаться от фактической массы?</summary>
            <p>
              Размеры проката имеют допуски. В режиме произвольных размеров фасонный профиль рассчитывается без радиусов. В режиме ГОСТ используется
              табличная масса выбранного типоразмера. Припуски, покрытие, окалина, внутренние дефекты и отходы также меняют массу. Для приёмки партии
              используют документы и фактическое взвешивание.
            </p>
          </details>
          <details>
            <summary>Как найти размер по известной массе?</summary>
            <p>
              Выберите форму и режим поиска размера. Введите массу партии, количество и остальные размеры. Искомое поле заполнится результатом. Если
              при заданных условиях решения нет, калькулятор объяснит причину. Для подсчёта количества из массы результат округляется вниз до целых
              изделий, без учёта резки.
            </p>
          </details>
          <details>
            <summary>Где посмотреть состав и зарубежный аналог марки?</summary>
            <p>
              Введите название марки или группу в строке поиска. В карточке есть сведения о составе и применении. Для 96 марок указаны также
              зарубежные обозначения или варианты для поиска. Перед заменой материала сопоставьте стандарты, вид продукции, состояние поставки и
              механические свойства с требованиями чертежа.
            </p>
          </details>
          <details>
            <summary>Что означает плотность «по группе»?</summary>
            <p>
              Если для марки нет отдельного значения, калькулятор берёт справочную плотность группы материалов. Для более точного расчёта введите
              плотность из документа на материал.
            </p>
          </details>
          <details>
            <summary>Какие материалы есть в справочнике?</summary>
            <p>
              В справочнике 829 записей. Из них 454 относятся к сталям, включая 111 нержавеющих марок. Ещё 228 записей относятся к алюминию и его
              сплавам, 65 — к меди, латуням и бронзам, 54 — к никелевым сплавам, 23 — к титану и его сплавам, 5 — к чугунам. Для части марок
              перечислены основные компоненты. Полные требования приведены в стандарте.
            </p>
          </details>
          <details>
            <summary>Можно ли заменить одну марку другой?</summary>
            <p>
              Сначала сравните допустимые пределы по каждому элементу. Например, при 0,10 % железа латунь Л63 укладывается в свой допуск, но превышает
              предел C27200. Затем проверьте свойства и состояние поставки.{' '}
              <a href="/kalkulyatory/metalla/spravochnik/brass/#brass-л63">Сравнить Л63 и C27200</a>.
            </p>
          </details>
        </section>
      )}
      <section className="reference-nav" id="directory">
        <h2>Справочник металлов и сплавов</h2>
        <p className="help">
          Нормы состава, применение и международные сопоставления доступны также на отдельных страницах — без запуска калькулятора.
        </p>
        <div className="reference-links">
          <a href="/kalkulyatory/metalla/spravochnik/steel/">
            Стали<small>Марок: 343 · состав, применение и сопоставления</small>
          </a>
          <a href="/kalkulyatory/metalla/spravochnik/stainless/">
            Нержавеющие стали<small>Марок: 111 · состав, применение и сопоставления</small>
          </a>
          <a href="/kalkulyatory/metalla/spravochnik/aluminium/">
            Алюминий и сплавы<small>Марок: 228 · состав, применение и сопоставления</small>
          </a>
          <a href="/kalkulyatory/metalla/spravochnik/copper/">
            Медь<small>Марок: 12 · состав, применение и сопоставления</small>
          </a>
          <a href="/kalkulyatory/metalla/spravochnik/brass/">
            Латуни<small>Марок: 29 · состав, применение и сопоставления</small>
          </a>
          <a href="/kalkulyatory/metalla/spravochnik/bronze/">
            Бронзы<small>Марок: 24 · состав, применение и сопоставления</small>
          </a>
          <a href="/kalkulyatory/metalla/spravochnik/titanium/">
            Титан<small>Марок: 23 · состав и применение</small>
          </a>
          <a href="/kalkulyatory/metalla/spravochnik/nickel/">
            Никелевые сплавы<small>Марок: 54 · состав и применение</small>
          </a>
          <a href="/kalkulyatory/metalla/spravochnik/castiron/">
            Чугуны<small>Марок: 5 · состав, применение и сопоставления</small>
          </a>
          <a href="/kalkulyatory/metalla/sortament/">
            Сортамент по ГОСТ<small>2880 размеров · 8 стандартов</small>
          </a>
        </div>
      </section>
      <noscript>
        <p>Для расчёта включите JavaScript. Справочник марок и таблицы сортамента доступны по ссылкам выше и при отключённом JavaScript.</p>
      </noscript>
      <section id="printarea" aria-label="Версия для печати"></section>
      <div id="notice" role="status" hidden></div>
      <dialog id="linkdialog">
        <h2>Ссылка на расчёт</h2>
        <p className="help">Если вы указали цену, она входит в ссылку.</p>
        <input id="linkvalue" readOnly aria-label="Ссылка на расчёт" />
        <button id="closelink">Закрыть</button>
      </dialog>
    </div>
  );
}
