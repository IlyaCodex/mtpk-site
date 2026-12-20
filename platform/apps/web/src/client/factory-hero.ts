import { $, $$ } from './dom';

/** «О заводе»: в HTML уже есть первый кадр. Меняем только фон и подпись. */
export function initFactoryHero(root: HTMLElement): void {
  const slides = $$<HTMLImageElement>('.oc-hero__bg', root);
  const controls = $('.oc-film__controls', root);
  const caption = $('.oc-film__caption', root);
  const number = $('.oc-film__number', root);
  const play = $<HTMLButtonElement>('[data-film-play]', root);
  if (slides.length < 2 || !controls || !caption || !number || !play) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let playing = !reduced.matches;
  let visible = false;
  let timer: number | undefined;
  let current = 0;
  let target = 0;

  function schedule(): void {
    window.clearTimeout(timer);
    if (playing && visible && !document.hidden) timer = window.setTimeout(() => change(1), 8000);
  }

  const setPlaying = (on: boolean): void => {
    playing = on;
    play.setAttribute('aria-label', on ? 'Приостановить смену кадров' : 'Включить смену кадров');
    play.classList.toggle('is-playing', on);
    caption.setAttribute('aria-live', on ? 'off' : 'polite');
    schedule();
  };

  // Пока следующий снимок не готов, оставляем текущий. Быстрые нажатия не меняют порядок кадров.
  const change = async (step: number): Promise<void> => {
    window.clearTimeout(timer);
    target = (target + step + slides.length) % slides.length;
    const index = target;
    const image = slides[index];
    try {
      await image.decode();
    } catch {
      if (!image.naturalWidth) {
        if (index === target) schedule();
        return;
      }
    }
    if (index !== target) return;
    slides[current].classList.remove('is-current');
    image.classList.add('is-current');
    current = index;
    number.textContent = String(index + 1).padStart(2, '0');
    caption.textContent = image.dataset.caption ?? '';
    schedule();
  };

  function move(step: number): void {
    setPlaying(false);
    void change(step);
  }

  play.addEventListener('click', () => setPlaying(!playing));
  $('[data-film-prev]', root)?.addEventListener('click', () => move(-1));
  $('[data-film-next]', root)?.addEventListener('click', () => move(1));
  controls.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    move(event.key === 'ArrowRight' ? 1 : -1);
  });

  let touch: Touch | undefined;
  root.addEventListener('touchstart', (event) => {
    touch = event.touches.length === 1 ? event.touches[0] : undefined;
  }, { passive: true });
  root.addEventListener('touchend', (event) => {
    if (!touch) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - touch.clientX;
    const dy = end.clientY - touch.clientY;
    touch = undefined;
    if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 2)) move(dx < 0 ? 1 : -1);
  }, { passive: true });

  reduced.addEventListener('change', () => setPlaying(!reduced.matches));
  document.addEventListener('visibilitychange', schedule);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(root);
  setPlaying(playing);
  controls.hidden = false;
}
