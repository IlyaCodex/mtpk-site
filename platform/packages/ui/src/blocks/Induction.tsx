/** Подбор нагревателя (T18). Три режима используют собственные формы, отдельно от .calc__panel. */
export function Induction({ active }: { active: boolean }) {
  return (
    <div className="calc__induction" id="calc-induction" role="tabpanel" aria-labelledby="calc-tab-induction" hidden={!active}>
      <div className="uhp" id="uh-picker">
        <div className="uh-intro">
          <h2>Подбор индукционного нагревателя</h2>
          <p>Укажите материал и размеры детали. Сравните установки по мощности, частоте нагрева и выпуску за смену.</p>
        </div>
        <noscript>Для расчёта включите JavaScript. Ниже доступны описание метода и ссылки на серии оборудования.</noscript>
        <div className="uh-tabs" hidden>
          <div className="uh-tabgroup" role="group" aria-label="Режим расчёта">
            <button type="button" id="uh-power-tab" className="uh-mode" aria-pressed="true" aria-controls="uh-power">
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M13.5 2 4 14h7l-1 8 10-12h-7z" />
              </svg>
              <span>Подбор по детали</span>
            </button>
            <button type="button" id="uh-reverse-tab" className="uh-mode" aria-pressed="false" aria-controls="uh-power">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                <rect x="4" y="3" width="16" height="17" rx="2" />
                <path d="M8 21v2m8-2v2M7 8h10m-9 5h2m3 0h3" />
              </svg>
              <span>По установке</span>
            </button>
            <button type="button" id="uh-depth-tab" className="uh-mode" aria-pressed="false" aria-controls="uh-depth">
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M2 7c5 0 5-5 10-1s6 1 10 0M2 13c5 0 5-5 10-1s6 1 10 0M2 19c5 0 5-5 10-1s6 1 10 0" />
              </svg>
              <span>
                <span className="uh-long">Глубина проникновения тока</span>
                <span className="uh-short">Ток и частота</span>
              </span>
            </button>
          </div>
          <button className="uh-bare uh-reset" type="button" id="uh-reset" aria-label="Вернуть пример" title="Вернуть пример">
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 12a9 9 0 1 1 2 6M3 4v8h7" />
            </svg>
            <span>Сбросить</span>
          </button>
        </div>
        <div id="uh-power" className="uh-sheet" hidden role="region" aria-labelledby="uh-power-tab">
          <form className="uh-editor" id="uh-form" noValidate>
            <div className="uh-row uh-pair">
              <label>
                Операция<select name="task" id="uh-task"></select>
              </label>
              <label>
                Материал<select name="mat" id="uh-mat"></select>
              </label>
            </div>
            <div id="uh-example" className="uh-note"></div>
            <div className="uh-row" id="uh-machinebox" hidden>
              <label>
                Проверить установку<select id="uh-machine" name="machine"></select>
              </label>
              <p className="uh-sub">Время нагрева рассчитаем по мощности модели. Укажите целевое время для сравнения и оценки предельной массы.</p>
            </div>
            <div className="uh-linehead">
              <h2>Зона нагрева</h2>
            </div>
            <div className="uh-shapes" id="uh-shapes" role="group" aria-label="Форма заготовки"></div>
            <div className="uh-row uh-geometry" id="uh-dims"></div>
            <div className="uh-weigh" id="uh-weigh">
              <label className="uh-check">
                <input type="checkbox" name="measured" id="uh-measured" />
                Указать точную массу
              </label>
              <div className="uh-measured" id="uh-weightfield"></div>
              <span id="uh-geomass" className="uh-sub"></span>
            </div>
            <div className="uh-row" id="uh-densitybox" hidden></div>
            <div id="uh-hint" className="uh-sub"></div>
            <div className="uh-linehead">
              <h2>Режим нагрева</h2>
            </div>
            <div className="uh-row uh-pair" id="uh-temperatures"></div>
            <div className="uh-row uh-pair" id="uh-clock"></div>
            <div className="uh-changer">
              <label className="uh-check">
                <input type="checkbox" id="uh-rateMode" name="rateMode" />
                Задать выпуск в штуках в час
              </label>
            </div>
            <div id="uh-dutynote" className="uh-note"></div>
            <details className="uh-extra" id="uh-economy">
              <summary>
                Смена и электроэнергия <span id="uh-plannote"></span>
              </summary>
              <div className="uh-props">
                <div id="uh-shiftbox" className="uh-row uh-pair"></div>
                <p className="uh-sub">
                  Укажите рабочее время без перерывов. Пауза после нагрева уже входит в цикл. Для расчёта затрат нужен коэффициент полезного действия
                  (КПД) или показания счётчика.
                </p>
                <label>
                  Как определить расход из сети
                  <select name="inputMethod" id="uh-method">
                    <option value="conversion">По КПД преобразователя</option>
                    <option value="meter">По счётчику на одну деталь</option>
                  </select>
                </label>
                <div id="uh-electric" className="uh-row"></div>
                <p className="uh-sub" id="uh-explain"></p>
              </div>
            </details>
            <details className="uh-extra" id="uh-extra">
              <summary>
                Условия подбора <span id="uh-settingstext"></span>
              </summary>
              <div className="uh-props">
                <div className="uh-row uh-pair">
                  <label>
                    Доступная сеть
                    <select name="grid">
                      <option value="any">220 или 380 В</option>
                      <option value="380">380 В · 3 фазы</option>
                      <option value="220">220 В · 1 фаза</option>
                    </select>
                  </label>
                  <label id="uh-opt-cool" hidden>
                    Охлаждение
                    <select name="cool">
                      <option value="any">Любое</option>
                      <option>встроенное</option>
                      <option>внешнее</option>
                    </select>
                  </label>
                  <div id="uh-freqbox"></div>
                </div>
                <p className="uh-sub">Для автоматического подбора оставьте поле частоты пустым. Введённое значение служит фильтром по каталогу.</p>
                <div id="uh-warmbox" hidden></div>
                <div className="uh-row uh-thirds" id="uh-etabox"></div>
                <p className="uh-sub">
                  Передача в металл — доля выходной мощности преобразователя, которая идёт на нагрев выбранной зоны. Для стали в примерах приняты
                  45–60 %. Если доля известна, укажите одно число в обоих полях.
                </p>
                <details id="uh-test" className="uh-test">
                  <summary>Есть результаты пробного нагрева?</summary>
                  <p className="uh-sub">
                    Для этой же детали, индуктора и температур укажите измеренные значения за один нагрев. Нужна средняя выходная мощность под
                    нагрузкой.
                  </p>
                  <div id="uh-trialinput" className="uh-row uh-pair"></div>
                  <button type="button" className="uh-pick" data-action="trial">
                    Рассчитать долю и применить
                  </button>
                  <p className="uh-sub" id="uh-trialstatus" role="status"></p>
                </details>
                <label className="uh-check" id="uh-handbox">
                  <input name="hand" id="uh-hand" type="checkbox" />
                  Ввести свой прирост энтальпии
                </label>
                <div className="uh-row" id="uh-hbox" hidden></div>
                <p id="uh-hhelp" className="uh-sub" hidden>
                  Укажите теплоту нагрева 1 кг материала между заданными температурами в твёрдом состоянии.
                </p>
              </div>
            </details>
            <p id="uh-powerError" className="uh-fault" role="alert" hidden></p>
            <button className="uh-primary uh-run" type="submit">
              Показать результат{' '}
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 4v16m-6-6 6 6 6-6" />
              </svg>
            </button>
            <p className="uh-automatic">Результат обновляется при изменении значений.</p>
          </form>
          <section id="uh-answer" className="uh-answer" tabIndex={-1} aria-label="Результат подбора"></section>
        </div>
        <div id="uh-depth" className="uh-sheet" role="region" aria-labelledby="uh-depth-tab" hidden>
          <form className="uh-editor" id="uh-dform" noValidate>
            <h2>Глубина проникновения тока</h2>
            <p className="uh-muted">
              Выберите состояние металла и задайте частоту. В обратном расчёте можно найти частоту для заданной глубины проникновения тока.
            </p>
            <div className="uh-switch" role="group" aria-label="Направление расчёта">
              <button type="button" data-inverse="0" aria-pressed="true">
                Найти глубину
              </button>
              <button type="button" data-inverse="1" aria-pressed="false">
                Найти частоту
              </button>
            </div>
            <div className="uh-row">
              <label>
                Материал и состояние<select name="state" id="uh-state"></select>
              </label>
            </div>
            <div className="uh-row" id="uh-dinput"></div>
            <div id="uh-slidebox">
              <input type="range" id="uh-slide" min="0" max="300" step="1" aria-label="Частота от 1 до 1000 кГц" />
              <div className="uh-ticks">
                <span>1</span>
                <span>10</span>
                <span>100</span>
                <span>1 000 кГц</span>
              </div>
            </div>
            <div className="uh-row uh-pair" id="uh-dprops"></div>
            <p className="uh-sub" id="uh-dhelp"></p>
            <p className="uh-fault" id="uh-depthError" role="alert" hidden></p>
            <button type="submit" className="uh-primary uh-run">
              Показать результат{' '}
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 4v16m-6-6 6 6 6-6" />
              </svg>
            </button>
            <p className="uh-automatic">Ползунок меняет частоту по логарифмической шкале.</p>
          </form>
          <section id="uh-danswer" className="uh-answer" aria-label="Результат расчёта глубины" tabIndex={-1}></section>
        </div>
        <section id="uh-frequency" className="uh-frequency" tabIndex={-1} aria-labelledby="uh-ftitle" hidden></section>
        <div className="uh-live" id="uh-live" role="status" aria-live="polite"></div>
        <div className="uh-tools" id="uh-tools" hidden>
          <button type="button" data-action="copy">
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="8" y="8" width="13" height="13" rx="2" />
              <path d="M15 4V3H3v12h1" />
            </svg>
            Скопировать расчёт
          </button>
          <button type="button" data-action="link">
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M10 14l4-4M8 12l-3 3a4 4 0 0 0 6 6l4-4M16 12l3-3a4 4 0 0 0-6-6L9 7" />
            </svg>
            Ссылка на расчёт
          </button>
          <button type="button" data-action="print">
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="8" width="18" height="10" rx="2" />
              <path d="M7 8V3h10v5M7 16h10v6H7zM17 12h1" />
            </svg>
            Печать
          </button>
          <output id="uh-notice" aria-live="polite"></output>
        </div>
        <div id="uh-fallback" hidden>
          <label>
            Скопируйте выделенный текст<textarea id="uh-copyfield" readOnly rows={5}></textarea>
          </label>
        </div>
        <div id="uh-paper"></div>
        <section id="uh-compare" className="uh-compare" hidden tabIndex={-1}>
          <h2>Сравнение установок</h2>
          <div id="uh-offers"></div>
          <details id="uh-all">
            <summary id="uh-showall">Все варианты</summary>
            <div id="uh-combody"></div>
          </details>
        </section>
        <section className="uh-guide">
          <h2>Как проверить выбор установки</h2>
          <div className="uh-list">
            <details>
              <summary>Как читать результаты подбора?</summary>
              <p>
                «Минимальная мощность» показывает младший вариант, который проходит отбор хотя бы при верхней границе передачи энергии. Для него
                указано, какая доля мощности должна попасть в металл. «Рекомендуемая» покрывает расчёт во всём заданном диапазоне. Если это одна
                установка, показываем её один раз.
              </p>
              <p>
                «Для роста выпуска» — более мощная модель той же серии с таким же питанием, частотным диапазоном и типом охлаждения. Она появляется,
                когда при нижней границе передачи получается больше полных циклов за смену, чем у основной модели и по плану. Ускорение нагрева нужно
                проверить на детали. Для тонкого слоя или сложного контура может измениться распределение температуры.
              </p>
              <p>
                В режиме «По установке» выберите модель и задайте деталь. Калькулятор покажет время при полной мощности и массу, которую можно нагреть
                за заданный срок по энергетическому балансу. Допустимые габариты и фактическая загрузка индуктора требуют отдельной проверки.
              </p>
            </details>
            <details>
              <summary>Как посчитать выпуск и затраты на электроэнергию?</summary>
              <p>
                Выпуск по плану рассчитан по заданному времени нагрева и паузе. Для сравнения моделей берём время на полной мощности. Если указанной
                паузы мало, увеличиваем её до четверти времени нагрева, чтобы доля времени под нагрузкой за цикл оставалась в пределах 80 %. В смену
                засчитываем только полные циклы, включая последнюю паузу.
              </p>
              <p>
                Для оценки затрат задайте тариф за киловатт-час и коэффициент полезного действия (КПД) преобразователя от сети до его выхода. Расход
                из сети равен энергии в металле, делённой на долю передачи в металл и на КПД преобразователя. Например, 90 % в формуле соответствует
                0,90. Холодильная станция, вспомогательные механизмы и холостой ход в этот расчёт не входят.
              </p>
              <p>
                При наличии счётчика разделите расход за серию на число обработанных деталей и укажите результат. Он относится к измеренному режиму и
                включает только подключённых к этому счётчику потребителей.
              </p>
            </details>
            <details>
              <summary>Как рассчитывается мощность индукционного нагрева?</summary>
              <p>
                Сначала определяем массу металла в зоне нагрева. Для прутка берём объём цилиндра, для втулки вычитаем объём отверстия. Для квадратного
                прутка умножаем площадь сечения на длину участка, для шара считаем полный объём по диаметру. При поверхностной закалке считаем
                наружный слой вала или слой с одной стороны пластины. Если известна фактическая масса нагреваемой части, её можно ввести напрямую.
              </p>
              <p>
                Масса в килограммах, умноженная на прирост удельной энтальпии в кДж/кг, даёт энергию в кДж. Делим её на время нагрева в секундах и
                получаем полезную мощность в кВт. Затем делим на долю передачи энергии в металл. Например, при 60 % используем 0,60. Для отбора
                установки к полученному значению добавляем выбранный запас.
              </p>
              <p>
                В расчёте для углеродистых сталей использована интерполяция теплосодержания по температуре и номинальному содержанию углерода. Для
                нержавеющей стали, меди и алюминия учтена зависимость теплоёмкости от температуры. Выдержка и плавление в оценку не входят.
              </p>
              <p>
                В примерах из каталога результат может отличаться из-за принятых свойств металла и округления массы. Если известна удельная теплота
                нагрева конкретной марки между двумя температурами, откройте «Условия подбора» и выберите «Ввести свой прирост энтальпии».
              </p>
            </details>
            <details>
              <summary>Почему на нагрев уходит 80 секунд, а выпуск составляет 36 деталей в час?</summary>
              <p>
                На одном посту к 80 секундам нагрева добавляем 20 секунд на смену заготовки. Цикл занимает 100 секунд. За час получается 36 деталей
                без учёта других остановок. Продолжительность включения (ПВ) в этом примере равна 80 %. Период оценки ПВ и условия охлаждения сверяют
                с паспортом установки.
              </p>
              <p>
                На линии с несколькими заготовками в индукторе такт выдачи может быть короче времени прогрева. Для таких линий нужен{' '}
                <a href="/products/tiristornye-preobrazovateli-chastoty/dlya-induktsionnyh-nagrevateley/">
                  подбор источника питания по производительности
                </a>
                .
              </p>
            </details>
            <details>
              <summary>Как рассчитать частоту для индукционной закалки вала?</summary>
              <p>
                Возьмём вал из стали 45 диаметром 55 мм. По чертежу нужно закалить участок длиной 40 мм на глубину 1,8 мм. Для первой пробы
                ориентируемся на глубину проникновения тока в горячей стали около 2,7 мм. Она в 1,5 раза больше заданной глубины закалки. Это
                допущение для первой оценки, которое учитывает отвод тепла в сердцевину. При принятых свойствах стали получаем около 35 кГц.
              </p>
              <p>
                Установка УИ-30АВЗ имеет рабочий диапазон 30–80 кГц. Проверяем, можно ли с выбранным индуктором работать вблизи 35 кГц. Фактическая
                частота зависит от нагрузки и меняется в процессе нагрева. Глубину закалки подтверждают после охлаждения по распределению твёрдости.
              </p>
              <p>
                В поле «Глубина закалки» укажите значение по чертежу. Для расчёта мощности по умолчанию принимаем такую же толщину нагреваемого слоя.
                Если технолог определил её по результатам опыта, внесите значение в поле «Слой для расчёта мощности» в разделе «Условия подбора».
              </p>
            </details>
            <details>
              <summary>Что изменится, если повысить или понизить частоту нагрева?</summary>
              <p>
                При повышении частоты ток сосредоточивается ближе к поверхности. При снижении он проникает глубже. Например, при переходе с 20 на 80
                кГц глубина проникновения уменьшается вдвое, если температура, удельное сопротивление и магнитная проницаемость металла остаются
                прежними.
              </p>
              <p>
                Для ковки важно, чтобы сердцевина прогрелась к моменту деформации. Для закалки шейки вала важны глубина упрочнённого слоя и твёрдость
                после охлаждения. При пайке нужно прогреть обе стороны стыка. Во всех трёх случаях время нагрева и форма индуктора влияют на
                распределение температуры.
              </p>
              <p>
                В результате подбора можно сравнить частоты для выбранной установки. Ползунок показывает, как меняется глубина проникновения тока.
                Чтобы отобрать модели по заданной частоте, введите её в поле «Частота» в разделе «Условия подбора».
              </p>
            </details>
            <details>
              <summary>Какую частоту выбрать для ковки, закалки и пайки?</summary>
              <p>
                Для глубокого прогрева рассматривают <a href="/products/induktsionnye-nagrevateli/avn/">АВН</a>. УИ-60АВН работает в диапазоне 15–20
                кГц. Для старших моделей предусмотрены отдельные версии 15–20 и 20–50 кГц. Частота зависит от нагрузки и индуктора.
              </p>
              <p>
                Для поверхностной закалки рассматривают <a href="/products/induktsionnye-nagrevateli/vysokochastotnye/">АВЗ</a>, для небольших зон и
                пайки — <a href="/products/induktsionnye-nagrevateli/sverhvysokochastotnye/">АВВ</a>. Если индуктор нужно поднести к собранному узлу,
                сравните <a href="/products/induktsionnye-nagrevateli/ruchnye/">ручные установки ЛН</a>.
              </p>
              <p>
                Для оценки глубины проникновения тока в массивном проводнике с плоской поверхностью используем δ = √(ρ / (π · f · μ₀ · μᵣ)). Здесь ρ —
                удельное сопротивление в Ом·м, f — частота в герцах, μ₀ — магнитная постоянная, μᵣ — относительная магнитная проницаемость. На глубине
                δ плотность тока составляет примерно 37 % поверхностной. Закалённый слой зависит ещё и от времени, температуры и охлаждения.{' '}
                <a href="/products/induktsionnye-nagrevateli/kak-vybrat-chastotu-induktsionnogo-nagreva/">Подробнее о выборе частоты</a>.
              </p>
            </details>
            <details>
              <summary>Что означает предложенная модель?</summary>
              <p>
                Калькулятор сравнивает 25 исполнений четырёх серий по задаче, сети, диапазону частот, типовым диаметрам круглых деталей и номинальной
                выходной мощности преобразователя. Кандидаты, которые покрывают весь заданный диапазон передачи, идут первыми. Внутри этой группы
                сначала учитываем назначение серии, затем выбираем ближайшую достаточную мощность.
              </p>
              <p>
                При автоматическом подборе для закалки проверяем, позволяет ли диапазон установки получить расчётную глубину проникновения тока. Для
                заданной глубины закалки до 1,5 мм в первую очередь рассматриваем АВВ, от 1,5 до 3 мм включительно — АВЗ, свыше 3 мм — АВН. Если
                подходящей частоты в серии нет, проверяем другие серии.
              </p>
              <p>
                По одной массе детали частоту определить нельзя. Для пайки нужны размеры и материалы обеих частей стыка, для демонтажа — чертёж узла и
                расположение индуктора. В этих случаях калькулятор помогает предварительно оценить мощность.
              </p>
              <p>
                Для подтверждения модели пришлите чертёж с размерами зоны, марку материала, исходную и конечную температуру, время нагрева и требуемый
                выпуск. Для ковки укажите допустимый перепад температуры по сечению. Для закалки добавьте требуемые твёрдость и глубину слоя.{' '}
                <a href="/products/induktsionnye-nagrevateli/ispytaniya-i-pnr/">Как проходят испытания</a>.
              </p>
            </details>
          </div>
        </section>
        <dialog id="uh-dialog" aria-labelledby="uh-dialogtitle">
          <div className="uh-dialoghead">
            <h2 id="uh-dialogtitle">Запрос коммерческого предложения</h2>
            <button type="button" data-action="close" aria-label="Закрыть">
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 5l14 14M5 19 19 5" />
              </svg>
            </button>
          </div>
          <p id="uh-dialognote">Проверьте расчёт. К письму можно приложить чертёж в почтовой программе. Письмо отправляете вы.</p>
          <label>
            Текст запроса<textarea id="uh-letter" rows={10}></textarea>
          </label>
          <div className="uh-msgbtn">
            <button type="button" className="uh-primary" data-action="transfer" hidden>
              Перенести в форму заявки
            </button>
            <a className="uh-primary" id="uh-mail" href="mailto:info@uralinduktor.ru">
              Открыть письмо{' '}
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="2" y="5" width="20" height="14" rx="2" />
                <path d="m3 6 9 7 9-7" />
              </svg>
            </a>
            <button type="button" className="uh-bare" data-action="letter">
              Скопировать текст
            </button>
          </div>
          <div className="uh-contact">
            <a href="mailto:info@uralinduktor.ru">info@uralinduktor.ru</a>
            <a href="tel:+73512116597">+7 (351) 211-65-97</a>
          </div>
          <output id="uh-letterstatus" role="status"></output>
        </dialog>
      </div>
    </div>
  );
}
