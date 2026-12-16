import { CalculatorBoard, CalculatorCard, CalculatorActions } from './CalculatorResult.tsx';

/** Та же сетка, поля и результат, что у остальных вкладок T18. */
export function Induction({ active }: { active: boolean }) {
  return (
    <div id="calc-induction" role="tabpanel" aria-labelledby="calc-tab-induction" hidden={!active} className="calc__induction">
      <div id="uh-picker" className="calc__panel ym-hide-content">
        <div className="calc__form">
          <div className="calc__form-head">
            <h2 className="calc__h2">Исходные данные</h2>
            <button className="calc__link" type="button" id="uh-reset">
              Вернуть пример
            </button>
          </div>
          <p className="calc__notice">
            <span id="uh-example">Пример данных — замените своими.</span>
          </p>
          <div className="calc__selects">
            <label className="calc__select calc__select--wide">
              <span className="calc__label">Режим расчёта</span>
              <select id="uh-mode">
                <option value="power">Подбор по детали</option>
                <option value="reverse">По установке</option>
                <option value="depth">Глубина проникновения тока</option>
              </select>
            </label>
          </div>
          <form id="uh-form" noValidate>
            <div className="calc__selects">
              <label className="calc__select calc__select--wide" id="uh-machinebox" hidden>
                <span className="calc__label">Установка</span>
                <select name="machine" id="uh-machine" />
              </label>
              <label className="calc__select">
                <span className="calc__label">Операция</span>
                <select id="uh-task" name="task" />
              </label>
              <label className="calc__select">
                <span className="calc__label">Материал</span>
                <select id="uh-mat" name="mat" />
              </label>
            </div>
            <fieldset className="calc__group">
              <legend className="calc__legend">Деталь</legend>
              <div className="calc__fields">
                <label className="calc__select">
                  <span className="calc__label">Форма</span>
                  <select id="uh-shape" name="shape" />
                </label>
                <div className="calc__contents" id="uh-dims" />
                <div className="calc__contents" id="uh-densitybox" />
                <label id="uh-weigh" className="calc__check">
                  <input type="checkbox" name="measured" id="uh-measured" />
                  Указать точную массу
                </label>
                <div className="calc__contents" id="uh-weightfield" />
              </div>
            </fieldset>
            <fieldset className="calc__group">
              <legend className="calc__legend">Режим нагрева</legend>
              <div className="calc__fields" id="uh-clock" />
              <label className="calc__check">
                <input type="checkbox" name="rateMode" id="uh-rateMode" />
                Задать выпуск в штуках в час
              </label>
            </fieldset>
            <details className="calc__details" id="uh-extra">
              <summary>Условия подбора</summary>
              <div className="calc__fields">
                <label className="calc__select">
                  <span className="calc__label">Питание</span>
                  <select name="grid">
                    <option value="any">220 или 380 В</option>
                    <option value="220">220 В</option>
                    <option value="380">380 В</option>
                  </select>
                </label>
                <label className="calc__select" id="uh-opt-cool">
                  <span className="calc__label">Охлаждение</span>
                  <select name="cool">
                    <option value="any">Любое</option>
                    <option>встроенное</option>
                    <option>внешнее</option>
                  </select>
                </label>
                <div className="calc__contents" id="uh-conditions" />
                <label className="calc__check" id="uh-handbox">
                  <input type="checkbox" name="hand" id="uh-hand" />
                  Задать энтальпию
                </label>
                <div className="calc__contents" id="uh-hbox" />
              </div>
              <p className="uf-modelhint">
                Оставьте частоту пустой для автоматического подбора. Введённое значение ограничит список установок. Доля передачи показывает, какая
                часть выходной мощности нагревает металл.
              </p>
            </details>
            <details className="calc__details" id="uh-economy">
              <summary>Смена и стоимость электроэнергии</summary>
              <div className="calc__fields">
                <div id="uh-shiftbox" className="calc__contents" />
                <label className="calc__select">
                  <span className="calc__label">Расход энергии</span>
                  <select name="inputMethod" id="uh-method">
                    <option value="conversion">По КПД преобразователя</option>
                    <option value="meter">По счётчику</option>
                  </select>
                </label>
                <div id="uh-electric" className="calc__contents" />
              </div>
            </details>
            <details className="calc__details" id="uh-test">
              <summary>Пробный нагрев</summary>
              <div className="calc__fields" id="uh-trialinput" />
              <button type="button" data-action="trial" className="calc__link">
                Применить замер
              </button>
              <p id="uh-trialstatus" role="status" className="calc__facts" />
            </details>
          </form>
          <form id="uh-dform" hidden noValidate>
            <div className="calc__selects">
              <label className="calc__select">
                <span className="calc__label">Материал</span>
                <select id="uh-state" name="state" />
              </label>
              <label className="calc__select">
                <span className="calc__label">Рассчитать</span>
                <select id="uh-inverse" name="inverse">
                  <option value="0">Глубину по частоте</option>
                  <option value="1">Частоту по глубине</option>
                </select>
              </label>
            </div>
            <div id="uh-dinput" className="calc__fields" />
            <input
              id="uh-slide"
              className="calc__slider ym-disable-keys"
              type="range"
              min="0"
              max="300"
              step="1"
              aria-label="Частота от 1 до 1000 кГц"
            />
            <p className="uf-modelhint">
              Здесь рассчитывается проникновение тока. Для выбора частоты по глубине закалки перейдите в «Подбор по детали» и выберите «Поверхностная
              закалка».
            </p>
          </form>
          <noscript>Для расчёта включите JavaScript.</noscript>
        </div>
        <aside className="calc__result" aria-label="Результат расчёта">
          <div className="calc__result-head">
            <h2 className="calc__h2">Ваш расчёт</h2>
            <span className="calc__state" id="uh-badge">
              Пример
            </span>
          </div>
          <p id="uh-error" className="calc__invalid" role="alert" hidden />
          <div id="uh-answer">
            <CalculatorBoard sketch={<div id="uh-sketch" />}>
              <p className="calc__main-label" id="uh-label" />
              <p className="calc__main">
                <output id="uh-main" />
                <span className="calc__out-unit" id="uh-unit" />
              </p>
              <p id="uh-note" className="calc__note" />
            </CalculatorBoard>
            <CalculatorCard />
            <dl className="calc__metrics" id="uh-metrics" aria-live="polite" />
            <p className="calc__facts" id="uh-warning" hidden />
            <div className="uf-lead" id="uh-lead" hidden />
            <button type="button" className="calc__link" id="uh-auto" data-action="auto-frequency" hidden>
              Вернуться к автоматическому подбору
            </button>
            <details id="uh-frequency" className="calc__details" hidden>
              <summary id="uh-heading">Почему выбрана эта частота</summary>
              <div id="uh-reason" />
              <div id="uh-bars" className="uf-bars" />
              <div id="uh-comparison">
                <div className="uf-hint">Сдвиньте ползунок для сравнения. Выбранная частота и модель сохранятся.</div>
                <input id="uh-fslide" type="range" className="calc__slider ym-disable-keys" step="any" aria-label="Сравнить частоты" />
                <output id="uh-fstatus" className="calc__facts" />
                <div id="uh-difference" className="uf-diff" />
                <button type="button" data-action="return-point" className="calc__link" />
              </div>
              <div id="uh-meaning" className="uf-body" />
            </details>
            <details id="uh-compare" className="calc__details" hidden>
              <summary id="uh-count">Сравнить модели</summary>
              <div id="uh-offers" />
            </details>
            <button type="button" className="calc__link" id="uh-apply" hidden />
            <CalculatorActions />
            <div>
              <button type="button" className="calc__link calc__contact" data-action="ask">
                Обсудить расчёт с инженером →
              </button>
              <button type="button" className="calc__link calc__catalog" data-action="link">
                Скопировать ссылку
              </button>
            </div>
            <a className="calc__catalog" href="/products/induktsionnye-nagrevateli/">
              Нагреватели в каталоге →
            </a>
            <output id="uh-notice" className="calc__facts" role="status" />
            <textarea id="uh-copyfield" hidden readOnly aria-label="Ссылка на расчёт" className="ym-disable-keys" />
          </div>
        </aside>
        <dialog id="uh-dialog" className="calc__dialog" aria-labelledby="uh-dialogtitle">
          <div className="calc__form-head">
            <h2 className="calc__h2" id="uh-dialogtitle">
              Запрос инженеру
            </h2>
            <button type="button" data-action="close" className="calc__link">
              Закрыть
            </button>
          </div>
          <textarea id="uh-letter" rows={10} aria-label="Текст запроса" className="ym-disable-keys" />
          <div className="calc__actions">
            <button type="button" className="btn btn--primary" data-action="transfer">
              Перенести в форму заявки
            </button>
            <a className="calc__link ym-disable-tracklink" id="uh-mail" href="mailto:info@uralinduktor.ru">
              Открыть письмо
            </a>
          </div>
        </dialog>
      </div>
    </div>
  );
}
